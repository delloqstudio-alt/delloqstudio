/* =========================================================================
   DELLOQ STUDIO — PUBLIC SITE SERVER ONLY
   - Serves public website (blocks server.js, Dockerfile, .sql, dotfiles)
   - POST /api/contact -> forwards inquiry to Supabase (write-only)
   - GET *.html -> logs anonymous page view to Supabase (fire-and-forget)
   - NO admin routes or admin pages exist on the public site.

   Secret Environment Variables (set ONLY in Render Dashboard, never in GitHub):
     SUPABASE_URL = your Supabase Project URL
     SUPABASE_KEY = your Supabase publishable or service key
     ANALYTICS_SALT = (optional) random string for daily visitor hashing
   ========================================================================= */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 80;
const ROOT = __dirname;
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';
const ANALYTICS_SALT = process.env.ANALYTICS_SALT || SUPABASE_URL || 'delloq-analytics';

// Simple in-memory rate limit for contact submissions (max 6 / 10 min per IP)
const contactHits = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 6;

function isRateLimited(ip) {
  const now = Date.now();
  const key = ip || 'unknown';
  const entry = contactHits.get(key) || [];
  const fresh = entry.filter((t) => now - t < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX) {
    contactHits.set(key, fresh);
    return true;
  }
  fresh.push(now);
  contactHits.set(key, fresh);
  if (contactHits.size > 5000) {
    for (const [k, times] of contactHits.entries()) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) contactHits.delete(k);
    }
  }
  return false;
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.json': 'application/json; charset=utf-8'
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function getSupabaseHeaders() {
  const sbHeaders = {
    'apikey': SUPABASE_KEY,
    'Content-Type': 'application/json',
    'Prefer': 'return=minimal'
  };
  if (SUPABASE_KEY.startsWith('eyJ')) {
    sbHeaders['Authorization'] = `Bearer ${SUPABASE_KEY}`;
  }
  return sbHeaders;
}

function detectDevice(ua) {
  if (!ua) return 'desktop';
  if (/bot|crawl|spider|slurp|mediapartners|facebookexternalhit|linkedinbot|whatsapp|preview|headless|uptime|pingdom|curl|wget|python-requests/i.test(ua)) {
    return 'bot';
  }
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'mobile';
  return 'desktop';
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '';
}

async function logPageView(req, pagePath) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;

  const ua = String(req.headers['user-agent'] || '').trim().slice(0, 500) || null;
  const referrer = String(req.headers['referer'] || '').trim().slice(0, 500) || null;
  const country = String(
    req.headers['cf-ipcountry'] ||
    req.headers['x-vercel-ip-country'] ||
    req.headers['x-country-code'] ||
    ''
  ).trim().slice(0, 10) || null;
  const device = detectDevice(ua || '');
  const ip = getClientIp(req);
  const utcDay = new Date().toISOString().slice(0, 10);
  const visitor_hash = crypto
    .createHash('sha256')
    .update(`${utcDay}|${ip}|${ua || ''}|${ANALYTICS_SALT}`)
    .digest('hex')
    .slice(0, 32);

  try {
    const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/page_views`, {
      method: 'POST',
      headers: getSupabaseHeaders(),
      body: JSON.stringify({
        path: String(pagePath || '/').slice(0, 500),
        referrer,
        visitor_hash,
        device,
        user_agent: ua,
        country
      })
    });
    if (!sbRes.ok) {
      const errText = await sbRes.text();
      console.error('Supabase page_view insert error:', sbRes.status, errText);
    }
  } catch (err) {
    console.error('Page view log error:', err.message || err);
  }
}

async function handleContact(req, res) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return sendJson(res, 500, { error: 'Server database environment variables are not configured.' });
  }

  if (isRateLimited(getClientIp(req))) {
    return sendJson(res, 429, { error: 'Too many requests. Please try again in a few minutes.' });
  }

  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20000) {
      return sendJson(res, 413, { error: 'Request too large.' });
    }
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON body.' });
  }

  // Honeypot anti-bot trap: silently accept if filled
  if (payload.website && String(payload.website).trim() !== '') {
    return sendJson(res, 201, { ok: true });
  }

  const name = String(payload.name || '').trim().slice(0, 200);
  const company = String(payload.company || '').trim().slice(0, 200) || null;
  const email = String(payload.email || '').trim().slice(0, 254);
  const budget = String(payload.budget || '').trim().slice(0, 100) || null;
  const service = String(payload.service || '').trim().slice(0, 120) || null;
  const message = String(payload.message || '').trim().slice(0, 5000);

  if (!name || !email || !message) {
    return sendJson(res, 400, { error: 'Name, email, and message are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { error: 'Invalid email address.' });
  }

  try {
    const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/contact_inquiries`, {
      method: 'POST',
      headers: getSupabaseHeaders(),
      body: JSON.stringify({ name, company, email, budget, service, message })
    });

    if (!sbRes.ok) {
      const errText = await sbRes.text();
      console.error('Supabase insert error:', sbRes.status, errText);
      return sendJson(res, 502, { error: 'Could not save inquiry.' });
    }
    return sendJson(res, 201, { ok: true });
  } catch (err) {
    console.error('Proxy error:', err);
    return sendJson(res, 502, { error: 'Database connection error.' });
  }
}

function serveStatic(req, res) {
  const cleanUrl = (req.url || '/').split('?')[0];
  let relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  relPath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');

  if (
    relPath.startsWith('.') ||
    relPath === 'server.js' ||
    relPath === 'Dockerfile' ||
    relPath.endsWith('.sql')
  ) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  const filePath = path.join(ROOT, relPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME[ext] || 'application/octet-stream'
    });
    fs.createReadStream(filePath).pipe(res);

    if (req.method === 'GET' && ext === '.html') {
      logPageView(req, cleanUrl);
    }
  });
}

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0];
  if (req.method === 'POST' && pathname === '/api/contact') return handleContact(req, res);
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res);
  res.writeHead(405);
  res.end('Method Not Allowed');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Delloq public server listening on port ${PORT}`);
});
