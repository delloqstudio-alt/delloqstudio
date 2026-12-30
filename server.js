/* =========================================================================
   DELLOQ STUDIO — PUBLIC SITE SERVER ONLY
   - Serves public website (blocks server.js, Dockerfile, .sql, dotfiles)
   - POST /api/contact -> forwards inquiry to Supabase (write-only)
   - NO admin routes or admin pages exist on the public site.

   Secret Environment Variables (set ONLY in Render Dashboard, never in GitHub):
     SUPABASE_URL = your Supabase Project URL
     SUPABASE_KEY = your Supabase publishable or service key
   ========================================================================= */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 80;
const ROOT = __dirname;
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8'
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

async function handleContact(req, res) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return sendJson(res, 500, { error: 'Server database environment variables are not configured.' });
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
      headers: {
        'apikey': SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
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
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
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
