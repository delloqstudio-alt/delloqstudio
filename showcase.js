/* =========================================================================
   DELLOQ STUDIO — 11-LAYER REAL-TIME WEBGL SCROLLYTELLING SANCTUARY
   Requires Three.js (global THREE) loaded before this script.
   Layers unlocked progressively on scroll:
     1. Displacement mapping: flat cliffs become cracked rock
     2. Fractal trees: branches that split into smaller branches
     3. Alpha masking: leaves, ferns and vines cut out of flat cards
     4. Procedural textures: wood grain, bark and moss
     5. Soft shadows (PCSS): the railing shades the deck
     6. Ambient occlusion (GTAO): darker where things meet
     7. Planar reflection: the pool becomes a mirror
     8. Flow map: the water moves
     9. Particle system: mist and spray under the falls
    10. Volumetric lighting: haze and light shafts
    11. Emissive + bloom: the lanterns glow
   ========================================================================= */

(function () {
  const track = document.getElementById('showcase-track');
  const stage = document.getElementById('showcase-stage');
  const canvas = document.getElementById('showcase-canvas');
  const pillsEl = document.getElementById('showcase-pills');
  const stepNumEl = document.getElementById('showcase-step-num');
  const titleEl = document.getElementById('showcase-title');
  const descEl = document.getElementById('showcase-desc');
  const progressFill = document.getElementById('showcase-progress-fill');

  if (!track || !stage || !canvas) return;

  const CHAPTERS = [
    { id: '01', name: 'Displacement mapping', desc: 'Flat cliffs become cracked rock.' },
    { id: '02', name: 'Fractal trees', desc: 'Branches that split into smaller branches.' },
    { id: '03', name: 'Alpha masking', desc: 'Leaves, ferns and vines cut out of flat cards.' },
    { id: '04', name: 'Procedural textures', desc: 'Wood grain, bark and moss generated in code.' },
    { id: '05', name: 'Soft shadows (PCSS)', desc: 'The railing shades the deck with soft penumbra.' },
    { id: '06', name: 'Ambient occlusion (GTAO)', desc: 'Darker crevice shading where surfaces meet.' },
    { id: '07', name: 'Planar reflection', desc: 'The pool becomes a live mirror of the canyon.' },
    { id: '08', name: 'Flow map', desc: 'Animated flow vectors move the water and falls.' },
    { id: '09', name: 'Particle system', desc: 'Mist and spray drift under the waterfall.' },
    { id: '10', name: 'Volumetric lighting', desc: 'Canyon haze and angled light shafts.' },
    { id: '11', name: 'Emissive + bloom', desc: 'The lanterns ignite with warm optical glow.' }
  ];

  // Build chapter jump pills
  pillsEl.innerHTML = CHAPTERS.map((c, i) => `
    <button type="button" class="layer-pill" data-chapter="${i}">${c.id} ${c.name}</button>
  `).join('');
  const pillButtons = Array.from(pillsEl.querySelectorAll('.layer-pill'));

  function scrollToChapter(idx) {
    const rect = track.getBoundingClientRect();
    const scrollStart = window.scrollY + rect.top;
    const maxScroll = Math.max(1, track.offsetHeight - stage.offsetHeight);
    const targetP = idx / (CHAPTERS.length - 1);
    window.scrollTo({ top: scrollStart + targetP * maxScroll, behavior: 'smooth' });
  }

  pillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-chapter]');
    if (!btn) return;
    scrollToChapter(Number(btn.dataset.chapter));
  });

  if (typeof THREE === 'undefined') {
    const fb = document.createElement('div');
    fb.className = 'showcase-fallback';
    fb.textContent = 'WebGL 3D showcase requires Three.js to load.';
    stage.appendChild(fb);
    return;
  }

  // Deterministic pseudo-random helper so every cliff & tree looks intentional
  let seed = 42;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function valueNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves = 4) {
    let v = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
      v += valueNoise(x * freq, y * freq) * amp;
      freq *= 2.02;
      amp *= 0.5;
    }
    return v;
  }

  // -----------------------------------------------------------------------
  // PROCEDURAL TEXTURE GENERATORS
  // -----------------------------------------------------------------------
  function createRockTextures(size = 256) {
    const heightCanvas = document.createElement('canvas');
    heightCanvas.width = size;
    heightCanvas.height = size;
    const hctx = heightCanvas.getContext('2d');
    const hImg = hctx.createImageData(size, size);

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext('2d');
    const cImg = cctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const n = fbm(u * 6.5, v * 5.0, 5);
        const strata = Math.sin(v * 26.0 + n * 5.0) * 0.5 + 0.5;
        const crack = Math.abs(fbm(u * 12.0 + 3.1, v * 12.0 + 1.7, 3) - 0.5);
        const crackCut = crack < 0.045 ? (crack / 0.045) : 1.0;
        const h = Math.max(0, Math.min(1, (n * 0.65 + strata * 0.35) * (0.45 + 0.55 * crackCut)));

        const idx = (y * size + x) * 4;
        const hv = Math.round(h * 255);
        hImg.data[idx] = hv;
        hImg.data[idx + 1] = hv;
        hImg.data[idx + 2] = hv;
        hImg.data[idx + 3] = 255;

        // Subtle moss tint on upward-facing crevices
        const mossMask = Math.max(0, Math.min(1, (fbm(u * 9 + 11, v * 9 + 5, 3) - 0.48) * 3.8));
        const r = 34 + h * 48 - mossMask * 14;
        const g = 32 + h * 46 + mossMask * 24;
        const b = 44 + h * 50 - mossMask * 18;
        cImg.data[idx] = Math.max(0, Math.min(255, r));
        cImg.data[idx + 1] = Math.max(0, Math.min(255, g));
        cImg.data[idx + 2] = Math.max(0, Math.min(255, b));
        cImg.data[idx + 3] = 255;
      }
    }
    hctx.putImageData(hImg, 0, 0);
    cctx.putImageData(cImg, 0, 0);

    const dispTex = new THREE.CanvasTexture(heightCanvas);
    dispTex.wrapS = dispTex.wrapT = THREE.RepeatWrapping;
    dispTex.repeat.set(1.5, 1.2);

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.wrapS = colorTex.wrapT = THREE.RepeatWrapping;
    colorTex.repeat.set(1.5, 1.2);
    colorTex.encoding = THREE.sRGBEncoding;

    return { dispTex, colorTex, heightCanvas };
  }

  function createWoodTexture(size = 256) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const planks = 6;
    const plankH = size / planks;

    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const baseTone = 70 + (hash2(p, 2.3) - 0.5) * 20;
      for (let y = 0; y < plankH; y++) {
        for (let x = 0; x < size; x++) {
          const grain = Math.sin((y * 0.65) + fbm(x * 0.025 + p * 4, y * 0.09, 3) * 7.0) * 0.5 + 0.5;
          const seam = (y < 2 || y > plankH - 2) ? 0.35 : 1.0;
          const r = (baseTone + grain * 32) * seam;
          const g = (baseTone * 0.62 + grain * 20) * seam;
          const b = (baseTone * 0.42 + grain * 10) * seam;
          ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
          ctx.fillRect(x, y0 + y, 1, 1);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 2.0);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBarkTexture(size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const ridge = Math.abs(fbm(u * 14.0, v * 3.5, 4) - 0.5) * 2.0;
        const moss = Math.max(0, (fbm(u * 7 + 5, v * 7 + 1, 3) - 0.58) * 3.0);
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.min(255, 42 + ridge * 38 - moss * 12);
        img.data[idx + 1] = Math.min(255, 32 + ridge * 30 + moss * 34);
        img.data[idx + 2] = Math.min(255, 28 + ridge * 24 - moss * 10);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createLeafCardTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Draw organic cluster of alpha-cutout leaves
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const dist = 16 + rand() * 68;
      const lx = 128 + Math.cos(angle) * dist;
      const ly = 128 + Math.sin(angle) * dist;
      const rx = 18 + rand() * 20;
      const ry = 8 + rand() * 10;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle + (rand() - 0.5) * 0.6);
      const grad = ctx.createLinearGradient(-rx, 0, rx, 0);
      const hue = 115 + Math.floor(rand() * 40);
      const light = 22 + Math.floor(rand() * 20);
      grad.addColorStop(0, `hsl(${hue}, 38%, ${light - 6}%)`);
      grad.addColorStop(1, `hsl(${hue}, 44%, ${light + 12}%)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createVineCardTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 256);

    ctx.strokeStyle = '#3b643d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.bezierCurveTo(42, 70, 86, 150, 62, 250);
    ctx.stroke();

    for (let y = 18; y < 245; y += 18) {
      const side = (y / 18) % 2 === 0 ? 1 : -1;
      const cx = 64 + Math.sin(y * 0.03) * 14;
      ctx.save();
      ctx.translate(cx + side * 12, y);
      ctx.rotate(side * 0.55);
      ctx.fillStyle = y % 36 === 0 ? '#4d8251' : '#35603c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSoftRadialTexture(stops) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([pos, col]) => g.addColorStop(pos, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // -----------------------------------------------------------------------
  // THREE.JS RENDERER, SCENE, CAMERAS & LIGHTING
  // -----------------------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (err) {
    const fb = document.createElement('div');
    fb.className = 'showcase-fallback';
    fb.textContent = 'WebGL is unavailable on this browser/device.';
    stage.appendChild(fb);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#09080f');
  scene.fog = new THREE.FogExp2('#100c1a', 0.02);

  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 120);
  const mirrorCamera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 120);

  const reflectionTarget = new THREE.WebGLRenderTarget(512, 512, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat
  });

    // Bright ambient baseline so scenery is immediately visible at scroll 0
    const hemiLight = new THREE.HemisphereLight('#b59be0', '#2b2038', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffe1c4', 2.0);
  keyLight.position.set(11, 16, 9);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 42;
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 14;
  keyLight.shadow.camera.bottom = -14;
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.radius = 4.5; // soft penumbra feel
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#ff2e9a', 0.55);
  rimLight.position.set(-10, 6, -12);
  scene.add(rimLight);

  // Subtle sky dome gradient
  const skyGeo = new THREE.SphereGeometry(58, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#090612') },
      uMid: { value: new THREE.Color('#1d102a') },
      uHor: { value: new THREE.Color('#3a1834') }
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y * 0.5 + 0.5;
        vec3 col = mix(uHor, uMid, smoothstep(0.45, 0.65, h));
        col = mix(col, uTop, smoothstep(0.65, 0.95, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Generate textures once
  const { dispTex, colorTex: rockColorTex, heightCanvas } = createRockTextures(256);
  const woodTex = createWoodTexture(256);
  const barkTex = createBarkTexture(128);
  const leafTex = createLeafCardTexture();
  const vineTex = createVineCardTexture();
  const mistTex = createSoftRadialTexture([
    [0, 'rgba(235, 224, 255, 0.34)'],
    [0.5, 'rgba(180, 140, 215, 0.14)'],
    [1, 'rgba(20, 12, 32, 0)']
  ]);
  const bloomTex = createSoftRadialTexture([
    [0, 'rgba(255, 232, 180, 0.95)'],
    [0.25, 'rgba(255, 138, 30, 0.55)'],
    [0.6, 'rgba(255, 46, 154, 0.16)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);
  const aoTex = createSoftRadialTexture([
    [0, 'rgba(0, 0, 0, 0.72)'],
    [0.6, 'rgba(0, 0, 0, 0.25)'],
    [1, 'rgba(0, 0, 0, 0)']
  ]);

  // -----------------------------------------------------------------------
  // LAYER 1: DISPLACED CRACKED CLIFFS (flat -> cracked rock)
  // -----------------------------------------------------------------------
  const cliffUniforms = {
    uDisplace: { value: 0 },
    uTexMix: { value: 0 },
    uAo: { value: 0 },
    uDispMap: { value: dispTex },
    uRockColor: { value: rockColorTex },
    uLightDir: { value: new THREE.Vector3(11, 16, 9).normalize() },
    uFogColor: { value: new THREE.Color('#100c1a') },
    uFogDensity: { value: 0.02 }
  };

  const cliffMat = new THREE.ShaderMaterial({
    uniforms: cliffUniforms,
    vertexShader: `
      uniform float uDisplace;
      uniform sampler2D uDispMap;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying float vHeight;
      varying float vDist;
      void main() {
        vUv = uv;
        float h = texture2D(uDispMap, uv * vec2(1.8, 1.4)).r;
        vHeight = h;
        vec3 displaced = position + normal * (h - 0.3) * 2.25 * uDisplace;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTexMix;
      uniform float uAo;
      uniform sampler2D uRockColor;
      uniform vec3 uLightDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying float vHeight;
      varying float vDist;
      void main() {
        vec3 clay = vec3(0.24, 0.23, 0.29);
        vec3 rock = texture2D(uRockColor, vUv * vec2(1.8, 1.4)).rgb;
        vec3 base = mix(clay, rock * 1.45, uTexMix);
        float diff = max(dot(normalize(vNormalW), normalize(uLightDir)), 0.0);
        float rim = pow(1.0 - max(vNormalW.z, 0.0), 2.5) * 0.25;
        float aoFactor = mix(1.0, 0.45 + 0.55 * smoothstep(0.05, 0.85, vHeight), uAo);
        vec3 col = base * (0.34 + 0.78 * diff) * aoFactor + vec3(0.38, 0.08, 0.22) * rim;
        float fogF = 1.0 - exp(-pow(vDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  function makeCliff(w, h, d, x, y, z, ry) {
    const geo = new THREE.BoxGeometry(w, h, d, 24, 24, 8);
    const mesh = new THREE.Mesh(geo, cliffMat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  }

  // Rear waterfall canyon wall + side cliffs
  makeCliff(15, 11.5, 4.5, 0, 4.7, -12.5, 0);
  makeCliff(9.5, 9.5, 5, -9.2, 3.8, -8.5, 0.48);
  makeCliff(9.5, 9.8, 5, 9.4, 4.0, -8.2, -0.5);
  makeCliff(6, 5.2, 4, -8.4, 1.5, -2.5, 0.75);
  makeCliff(6.5, 5.8, 4, 8.8, 1.8, -2.8, -0.7);

  // -----------------------------------------------------------------------
  // LAYER 2 & 3: FRACTAL TREES + ALPHA-MASKED LEAVES, FERNS & VINES
  // -----------------------------------------------------------------------
  const barkClayMat = new THREE.MeshStandardMaterial({ color: '#3b3744', roughness: 0.9 });
  const barkTexMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
  const leafCardMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78
  });
  const vineCardMat = new THREE.MeshStandardMaterial({
    map: vineTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.8
  });

  const treeGroups = [];
  const foliageCards = [];

  function buildFractalBranch(parent, length, radius, depth, maxDepth, branchList, cardList) {
    const segGeo = new THREE.CylinderGeometry(radius * 0.68, radius, length, 6);
    segGeo.translate(0, length / 2, 0);
    const mesh = new THREE.Mesh(segGeo, barkClayMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    branchList.push({ mesh, depth });

    if (depth >= maxDepth) {
      // Attach alpha-masked leaf cards at branch tips
      for (let i = 0; i < 3; i++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), leafCardMat);
        card.position.set((rand() - 0.5) * 0.5, length + (rand() - 0.3) * 0.4, (rand() - 0.5) * 0.5);
        card.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
        card.castShadow = true;
        parent.add(card);
        cardList.push(card);
      }
      return;
    }

    const children = depth === 0 ? 3 : 2;
    for (let i = 0; i < children; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0, length * (0.78 + rand() * 0.18), 0);
      const yaw = (i / children) * Math.PI * 2 + (rand() - 0.5) * 0.9;
      const pitch = 0.42 + rand() * 0.38;
      pivot.rotation.set(pitch, yaw, (rand() - 0.5) * 0.25);
      parent.add(pivot);
      buildFractalBranch(pivot, length * (0.68 + rand() * 0.12), radius * 0.66, depth + 1, maxDepth, branchList, cardList);
    }
  }

  function addFractalTree(x, y, z, len, rad, scale = 1) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.scale.setScalar(scale);
    scene.add(grp);
    const branches = [];
    buildFractalBranch(grp, len, rad, 0, 3, branches, foliageCards);
    treeGroups.push({ grp, branches });
  }

  addFractalTree(-6.8, 4.0, -7.2, 2.2, 0.26, 1.05);
  addFractalTree(6.9, 4.2, -6.9, 2.1, 0.25, 1.0);
  addFractalTree(-4.2, 9.6, -11.4, 2.3, 0.24, 0.95);
  addFractalTree(4.6, 9.8, -11.2, 2.1, 0.23, 0.9);

  // Hanging alpha-masked vines on cliff edges
  const vineGroup = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.2 + rand() * 1.8), vineCardMat);
    const x = -6.5 + i * 1.2 + (rand() - 0.5) * 0.5;
    if (Math.abs(x) < 1.9) continue; // keep waterfall open
    v.position.set(x, 7.6 + rand() * 1.8, -10.1 + rand() * 0.35);
    v.rotation.y = (rand() - 0.5) * 0.5;
    vineGroup.add(v);
    foliageCards.push(v);
  }
  scene.add(vineGroup);

  // -----------------------------------------------------------------------
  // LAYER 4, 5, 6: WOODEN DECK, RAILING (SOFT SHADOWS) & AMBIENT OCCLUSION
  // -----------------------------------------------------------------------
  const deckGroup = new THREE.Group();
  scene.add(deckGroup);

  const deckClayMat = new THREE.MeshStandardMaterial({ color: '#474352', roughness: 0.78 });
  const deckWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.05 });

  const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.36, 4.2), deckClayMat);
  deckMesh.position.set(0, 0.55, 5.2);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  deckGroup.add(deckMesh);

  // Railing posts + horizontal bars (cast soft shadows onto the wooden deck!)
  const railingParts = [];
  const postPositions = [-4.6, -2.3, 0, 2.3, 4.6];
  postPositions.forEach(px => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.18), deckClayMat);
    post.position.set(px, 1.42, 3.35);
    post.castShadow = true;
    post.receiveShadow = true;
    deckGroup.add(post);
    railingParts.push(post);
  });

  // Top & mid rail bars
  [2.06, 1.38].forEach(ry => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.11, 0.14), deckClayMat);
    bar.position.set(0, ry, 3.35);
    bar.castShadow = true;
    bar.receiveShadow = true;
    deckGroup.add(bar);
    railingParts.push(bar);
  });

  // Ambient occlusion contact shadow decals where railing meets deck & cliffs meet water
  const aoDecals = [];
  postPositions.forEach(px => {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0, depthWrite: false })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(px, 0.74, 3.35);
    deckGroup.add(decal);
    aoDecals.push(decal);
  });
  const baseSeamAo = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 1.2),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0, depthWrite: false })
  );
  baseSeamAo.rotation.x = -Math.PI / 2;
  baseSeamAo.position.set(0, 0.735, 3.4);
  deckGroup.add(baseSeamAo);
  aoDecals.push(baseSeamAo);

  // -----------------------------------------------------------------------
  // LAYER 7 & 8: PLANAR REFLECTION POOL + FLOW MAP WATERFALL
  // -----------------------------------------------------------------------
  const waterUniforms = {
    uTime: { value: 0 },
    uReflectMix: { value: 0 },
    uFlowMix: { value: 0 },
    uReflTex: { value: reflectionTarget.texture }
  };

  const poolMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      varying vec4 vScreenPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vScreenPos = projectionMatrix * mv;
        gl_Position = vScreenPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uReflectMix;
      uniform float uFlowMix;
      uniform sampler2D uReflTex;
      varying vec4 vScreenPos;
      varying vec2 vUv;

      float wave(vec2 p, float t) {
        return sin(p.x * 16.0 + t * 1.4) * cos(p.y * 14.0 - t * 1.1) * 0.5 +
               sin(p.x * 28.0 - t * 2.1 + p.y * 12.0) * 0.25;
      }

      void main() {
        vec2 ndc = (vScreenPos.xy / vScreenPos.w) * 0.5 + 0.5;
        vec2 rUv = vec2(ndc.x, 1.0 - ndc.y);

        vec2 center = vec2(0.5, 0.08);
        vec2 flowDir = normalize(vUv - center + 0.0001);
        float w = wave(vUv - flowDir * uTime * 0.14, uTime);
        float ripple = w * 0.018 * uFlowMix;

        vec3 reflCol = texture2D(uReflTex, clamp(rUv + vec2(ripple, ripple * 0.65), 0.01, 0.99)).rgb;
        vec3 deepCol = vec3(0.04, 0.06, 0.11);
        vec3 crest = vec3(0.52, 0.65, 0.85) * smoothstep(0.32, 0.72, w) * 0.24 * uFlowMix;
        vec3 col = mix(deepCol, reflCol * 0.92, uReflectMix * 0.86) + crest;

        // Soft foam ring near waterfall plunge point
        float dFall = length((vUv - vec2(0.5, 0.1)) * vec2(1.0, 2.2));
        float foam = (1.0 - smoothstep(0.04, 0.26, dFall)) * (0.45 + 0.55 * sin(uTime * 3.0 + dFall * 22.0));
        col += vec3(0.75, 0.72, 0.9) * foam * 0.45 * uFlowMix;

        gl_FragColor = vec4(col, 0.96);
      }
    `
  });

  const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), poolMat);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.set(0, 0, -2);
  poolMesh.receiveShadow = true;
  scene.add(poolMesh);

  // Waterfall ribbon with scrolling flow-map shader
  const fallUniforms = {
    uTime: { value: 0 },
    uFlowMix: { value: 0 }
  };
  const fallMat = new THREE.ShaderMaterial({
    uniforms: fallUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlowMix;
      varying vec2 vUv;
      void main() {
        float speed = uFlowMix > 0.01 ? uTime * 1.65 : 0.0;
        float streak1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + speed) * 0.9) * 0.5 + 0.5;
        float streak2 = sin(vUv.x * 48.0 - speed * 0.6 + vUv.y * 14.0 + speed * 2.1) * 0.5 + 0.5;
        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float alpha = edge * (0.45 + 0.4 * streak1 * streak2);
        vec3 waterCol = mix(vec3(0.32, 0.42, 0.68), vec3(0.92, 0.90, 1.0), streak1 * 0.65 + (1.0 - vUv.y) * 0.35);
        gl_FragColor = vec4(waterCol, alpha * (0.28 + 0.68 * uFlowMix));
      }
    `
  });

  const waterfallMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 10.6), fallMat);
  waterfallMesh.position.set(0, 5.2, -10.05);
  scene.add(waterfallMesh);

  // -----------------------------------------------------------------------
  // LAYER 9: PARTICLE SYSTEM (MIST & SPRAY UNDER THE FALLS)
  // -----------------------------------------------------------------------
  const mistCount = 260;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistSpeeds = new Float32Array(mistCount);
  const mistOffsets = new Float32Array(mistCount);

  for (let i = 0; i < mistCount; i++) {
    mistPositions[i * 3] = (rand() - 0.5) * 5.2;
    mistPositions[i * 3 + 1] = rand() * 3.2;
    mistPositions[i * 3 + 2] = -9.6 + rand() * 3.2;
    mistSpeeds[i] = 0.4 + rand() * 0.9;
    mistOffsets[i] = rand() * Math.PI * 2;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));

  const mistMat = new THREE.PointsMaterial({
    map: mistTex,
    size: 2.8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const mistSystem = new THREE.Points(mistGeo, mistMat);
  scene.add(mistSystem);

  // -----------------------------------------------------------------------
  // LAYER 10: VOLUMETRIC LIGHTING (HAZE + ANGLED LIGHT SHAFTS)
  // -----------------------------------------------------------------------
  const shafts = [];
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color('#ffb885') }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float side = sin(vUv.x * 3.14159);
        float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float a = pow(side, 1.8) * vertical * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `
  });

  [
    { x: -1.8, y: 6.2, z: -5.5, w: 3.4, h: 15, rz: -0.46 },
    { x: 1.4, y: 6.5, z: -4.2, w: 4.2, h: 16, rz: -0.42 },
    { x: 4.2, y: 5.8, z: -3.2, w: 2.8, h: 14, rz: -0.48 }
  ].forEach(cfg => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), shaftMat);
    s.position.set(cfg.x, cfg.y, cfg.z);
    s.rotation.z = cfg.rz;
    s.rotation.y = 0.22;
    scene.add(s);
    shafts.push(s);
  });

  // -----------------------------------------------------------------------
  // LAYER 11: EMISSIVE + BLOOM LANTERNS
  // -----------------------------------------------------------------------
  const lanterns = [];
  const lanternCoords = [
    [-4.6, 2.38, 3.35],
    [0, 2.38, 3.35],
    [4.6, 2.38, 3.35]
  ];

  lanternCoords.forEach(([x, y, z], idx) => {
    const lGroup = new THREE.Group();
    lGroup.position.set(x, y, z);

    const coreMat = new THREE.MeshStandardMaterial({
      color: '#463732',
      emissive: new THREE.Color('#ff8a1e'),
      emissiveIntensity: 0,
      roughness: 0.45
    });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.36), coreMat);
    lGroup.add(core);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.16, 4), deckClayMat);
    cap.position.y = 0.3;
    cap.rotation.y = Math.PI / 4;
    lGroup.add(cap);

    const bloomMat = new THREE.SpriteMaterial({
      map: bloomTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Sprite(bloomMat);
    halo.scale.set(2.8, 2.8, 1);
    lGroup.add(halo);

    const light = new THREE.PointLight(idx === 1 ? '#ff2e9a' : '#ff9a2e', 0, 11, 2);
    lGroup.add(light);

    deckGroup.add(lGroup);
    lanterns.push({ coreMat, bloomMat, halo, light, phase: idx * 1.9 });
  });

  // -----------------------------------------------------------------------
  // SCROLL PROGRESS, CAMERA ORBIT & ANIMATION LOOP
  // -----------------------------------------------------------------------
  let targetProgress = 0;
  let currentProgress = 0;
  let activeChapter = -1;
  let pointerX = 0;
  let pointerY = 0;
  let dragYaw = 0;
  let isDragging = false;
  let lastDragX = 0;

  function updateScrollTarget() {
    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(1, track.offsetHeight - stage.offsetHeight);
    targetProgress = Math.min(1, Math.max(0, -rect.top / maxScroll));
  }
  window.addEventListener('scroll', updateScrollTarget, { passive: true });
  updateScrollTarget();

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    pointerX = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointerY = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (isDragging) {
      dragYaw += (e.clientX - lastDragX) * 0.004;
      dragYaw = Math.max(-0.55, Math.min(0.55, dragYaw));
      lastDragX = e.clientX;
    }
  });
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.layer-pill')) return;
    isDragging = true;
    lastDragX = e.clientX;
  });
  window.addEventListener('pointerup', () => { isDragging = false; });

  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function smoothRange(p, a, b) {
    const t = clamp01((p - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    mirrorCamera.aspect = w / h;
    mirrorCamera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function updateHUD(p) {
    const idx = Math.min(CHAPTERS.length - 1, Math.floor(p * CHAPTERS.length));
    progressFill.style.width = `${(p * 100).toFixed(1)}%`;
    if (idx !== activeChapter) {
      activeChapter = idx;
      const ch = CHAPTERS[idx];
      stepNumEl.textContent = `${ch.id} / 11`;
      titleEl.textContent = ch.name;
      descEl.textContent = ch.desc;
      pillButtons.forEach((btn, i) => {
        btn.classList.toggle('active', i === idx);
        btn.classList.toggle('unlocked', i <= idx);
      });
    }
  }

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    currentProgress += (targetProgress - currentProgress) * 0.085;
    const p = currentProgress;
    updateHUD(p);

    // Map scroll progress (0..1) into 11 smooth activation envelopes
    const s = 1 / 11;
    const l1 = smoothRange(p, 0.0, s * 0.9);          // Displacement mapping
    const l2 = smoothRange(p, s * 0.9, s * 2.0);      // Fractal trees
    const l3 = smoothRange(p, s * 1.9, s * 3.0);      // Alpha masking
    const l4 = smoothRange(p, s * 2.9, s * 4.0);      // Procedural textures
    const l5 = smoothRange(p, s * 3.9, s * 5.0);      // Soft shadows (PCSS)
    const l6 = smoothRange(p, s * 4.9, s * 6.0);      // Ambient occlusion (GTAO)
    const l7 = smoothRange(p, s * 5.9, s * 7.0);      // Planar reflection
    const l8 = smoothRange(p, s * 6.9, s * 8.0);      // Flow map
    const l9 = smoothRange(p, s * 7.9, s * 9.0);      // Particle system
    const l10 = smoothRange(p, s * 8.9, s * 10.0);    // Volumetric lighting
    const l11 = smoothRange(p, s * 9.8, 0.98);        // Emissive + bloom

    // 1. Cliffs displace flat -> cracked rock (slight relief visible immediately)
    cliffUniforms.uDisplace.value = Math.max(0.18, l1);
    cliffUniforms.uTexMix.value = l4;
    cliffUniforms.uAo.value = l6;

    // 2. Fractal trees grow outward by branch depth
    treeGroups.forEach(tg => {
      tg.branches.forEach(({ mesh, depth }) => {
        const localGrow = smoothRange(l2, depth * 0.16, depth * 0.16 + 0.45);
        mesh.scale.set(localGrow, localGrow, localGrow);
        mesh.visible = localGrow > 0.01;
        mesh.material = l4 > 0.5 ? barkTexMat : barkClayMat;
      });
    });

    // 3. Alpha-masked foliage & hanging vines sway gently
    foliageCards.forEach((card, i) => {
      card.scale.setScalar(l3);
      card.visible = l3 > 0.01;
      card.rotation.z = Math.sin(t * 1.1 + i * 0.8) * 0.06 * l3;
    });

    // 4. Procedural wood texture on deck & railing
    const targetDeckMat = l4 > 0.5 ? deckWoodMat : deckClayMat;
    if (deckMesh.material !== targetDeckMat) {
      deckMesh.material = targetDeckMat;
      railingParts.forEach(r => { r.material = targetDeckMat; });
    }

    // 5. Soft shadow intensity on the deck
    keyLight.intensity = 1.4 + l5 * 0.9;
    keyLight.shadow.radius = 2.0 + l5 * 4.0;

    // 6. Ambient occlusion contact decals
    aoDecals.forEach(d => { d.material.opacity = l6 * 0.88; });

    // 7 & 8. Planar reflection & flow map
    waterUniforms.uTime.value = t;
    waterUniforms.uReflectMix.value = l7;
    waterUniforms.uFlowMix.value = l8;
    fallUniforms.uTime.value = t;
    fallUniforms.uFlowMix.value = l8;

    // 9. Particle system mist & spray under falls
    mistMat.opacity = l9 * 0.82;
    if (l9 > 0.01) {
      const posArr = mistGeo.attributes.position.array;
      for (let i = 0; i < mistCount; i++) {
        let y = posArr[i * 3 + 1] + mistSpeeds[i] * 0.014;
        let x = posArr[i * 3] + Math.sin(t + mistOffsets[i]) * 0.008;
        if (y > 3.6) {
          y = 0.05;
          x = (hash2(i, t) - 0.5) * 4.2;
        }
        posArr[i * 3] = x;
        posArr[i * 3 + 1] = y;
      }
      mistGeo.attributes.position.needsUpdate = true;
    }

    // 10. Volumetric lighting shafts & canyon haze
    shaftMat.uniforms.uOpacity.value = l10 * 0.24;
    const fogVal = 0.015 + l10 * 0.022;
    scene.fog.density = fogVal;
    cliffUniforms.uFogDensity.value = fogVal;

    // 11. Emissive lanterns + optical bloom halos
    lanterns.forEach(lt => {
      const flicker = 0.92 + Math.sin(t * 4.5 + lt.phase) * 0.08;
      lt.coreMat.emissiveIntensity = l11 * 3.2 * flicker;
      lt.bloomMat.opacity = l11 * 0.85 * flicker;
      lt.halo.scale.setScalar(2.4 + l11 * 1.1 * flicker);
      lt.light.intensity = l11 * 4.2 * flicker;
    });

    // Cinematic camera framing smoothly drifting across scroll + gentle pointer/drag orbit
    const angle = dragYaw + pointerX * 0.09 + Math.sin(p * Math.PI) * 0.14;
    const camDist = 11.4 - p * 1.4;
    const camY = 3.55 - p * 0.65 + pointerY * -0.35;
    camera.position.set(Math.sin(angle) * camDist, camY, Math.cos(angle) * camDist);
    camera.lookAt(0, 2.55 - p * 0.35, -3.5);

    // Mirror camera render pass for true planar reflection
    if (l7 > 0.02) {
      poolMesh.visible = false;
      mirrorCamera.position.copy(camera.position);
      mirrorCamera.position.y = -camera.position.y;
      mirrorCamera.lookAt(0, -(2.55 - p * 0.35), -3.5);
      renderer.setRenderTarget(reflectionTarget);
      renderer.render(scene, mirrorCamera);
      renderer.setRenderTarget(null);
      poolMesh.visible = true;
    }

    renderer.render(scene, camera);
  }

  animate();
})();
