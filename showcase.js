/* =========================================================================
   DELLOQ STUDIO — PANORAMIC LANDSCAPE SCROLLYTELLING
   - Vertical page scroll smoothly pans the real landscape sideways
   - Touch swipe & mouse drag pan sideways directly like a tablet
   - Chapter pills & prev/next buttons jump smoothly to viewpoints
   ========================================================================= */

(function () {
  const track = document.getElementById('showcase-track');
  const stage = document.getElementById('showcase-stage');
  const strip = document.getElementById('pano-strip');
  const sun = document.getElementById('pano-sun');
  const pillsEl = document.getElementById('showcase-pills');
  const stepNumEl = document.getElementById('showcase-step-num');
  const titleEl = document.getElementById('showcase-title');
  const descEl = document.getElementById('showcase-desc');
  const progressFill = document.getElementById('showcase-progress-fill');
  const prevBtn = document.getElementById('pano-prev');
  const nextBtn = document.getElementById('pano-next');

  if (!track || !stage || !strip) return;

  const CHAPTERS = [
    { id: '01', name: 'Displacement mapping', desc: 'Flat cliffs become cracked rock.' },
    { id: '02', name: 'Fractal trees', desc: 'Branches that split into smaller branches.' },
    { id: '03', name: 'Alpha masking', desc: 'Leaves, ferns and vines cut out of flat cards.' },
    { id: '04', name: 'Procedural textures', desc: 'Wood grain, bark and moss.' },
    { id: '05', name: 'Soft shadows (PCSS)', desc: 'The railing shades the deck.' },
    { id: '06', name: 'Ambient occlusion (GTAO)', desc: 'Darker where things meet.' },
    { id: '07', name: 'Planar reflection', desc: 'The pool becomes a mirror.' },
    { id: '08', name: 'Flow map', desc: 'The water moves.' },
    { id: '09', name: 'Particle system', desc: 'Mist and spray under the falls.' },
    { id: '10', name: 'Volumetric lighting', desc: 'Haze and light shafts.' },
    { id: '11', name: 'Emissive + bloom', desc: 'The lanterns glow.' }
  ];

  let pillButtons = [];
  if (pillsEl) {
    pillsEl.innerHTML = CHAPTERS.map((c, i) => `
      <button type="button" class="layer-pill" data-chapter="${i}">${c.id} ${c.name}</button>
    `).join('');
    pillButtons = Array.from(pillsEl.querySelectorAll('.layer-pill'));
  }

  let targetP = 0;
  let currentP = 0;
  let activeIdx = -1;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartP = 0;
  let manualOverride = false;
  let manualTimer = null;

  function getMaxPanPx() {
    return Math.max(0, strip.scrollWidth - stage.clientWidth);
  }

  function clamp01(v) {
    return Math.min(1, Math.max(0, v));
  }

  function scrollToProgress(p) {
    const rect = track.getBoundingClientRect();
    const startY = window.scrollY + rect.top;
    const maxScroll = Math.max(1, track.offsetHeight - stage.offsetHeight);
    window.scrollTo({ top: startY + clamp01(p) * maxScroll, behavior: 'smooth' });
  }

  if (pillsEl) {
    pillsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chapter]');
      if (!btn) return;
      const idx = Number(btn.dataset.chapter);
      scrollToProgress(idx / (CHAPTERS.length - 1));
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      const next = Math.max(0, (activeIdx < 0 ? 0 : activeIdx) - 1);
      scrollToProgress(next / (CHAPTERS.length - 1));
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      const next = Math.min(CHAPTERS.length - 1, (activeIdx < 0 ? 0 : activeIdx) + 1);
      scrollToProgress(next / (CHAPTERS.length - 1));
    });
  }

  // Vertical page scroll maps cleanly to horizontal pan (0 -> 1)
  function onScroll() {
    if (isDragging || manualOverride) return;
    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(1, track.offsetHeight - stage.offsetHeight);
    targetP = clamp01(-rect.top / maxScroll);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Tablet-style drag & touch swipe sideways
  function beginDrag(clientX) {
    isDragging = true;
    dragStartX = clientX;
    dragStartP = targetP;
    clearTimeout(manualTimer);
    manualOverride = true;
  }

  function moveDrag(clientX) {
    if (!isDragging) return;
    const maxPan = Math.max(300, getMaxPanPx());
    const dx = clientX - dragStartX;
    targetP = clamp01(dragStartP - dx / maxPan);
  }

  function endDrag() {
    if (!isDragging) return;
    isDragging = false;
    // Sync vertical scroll position smoothly to where the user swiped
    const rect = track.getBoundingClientRect();
    const startY = window.scrollY + rect.top;
    const maxScroll = Math.max(1, track.offsetHeight - stage.offsetHeight);
    if (rect.top <= 0 && rect.bottom >= stage.offsetHeight) {
      window.scrollTo({ top: startY + targetP * maxScroll, behavior: 'auto' });
    }
    manualTimer = setTimeout(() => { manualOverride = false; }, 120);
  }

  stage.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    beginDrag(e.clientX);
  });
  window.addEventListener('mousemove', (e) => moveDrag(e.clientX));
  window.addEventListener('mouseup', endDrag);

  stage.addEventListener('touchstart', (e) => {
    if (e.target.closest('button') || e.touches.length !== 1) return;
    beginDrag(e.touches[0].clientX);
  }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (!isDragging || e.touches.length !== 1) return;
    moveDrag(e.touches[0].clientX);
  }, { passive: true });
  stage.addEventListener('touchend', endDrag);

  // Horizontal wheel / trackpad gesture support
  stage.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
      e.preventDefault();
      const maxPan = Math.max(300, getMaxPanPx());
      targetP = clamp01(targetP + e.deltaX / maxPan);
    }
  }, { passive: false });

  function updateHUD(p) {
    progressFill.style.width = `${(p * 100).toFixed(1)}%`;
    const idx = Math.min(CHAPTERS.length - 1, Math.floor(p * CHAPTERS.length));
    if (idx !== activeIdx) {
      activeIdx = idx;
      const ch = CHAPTERS[idx];
      if (stepNumEl) stepNumEl.textContent = `${ch.id} / ${CHAPTERS.length}`;
      titleEl.textContent = ch.name;
      descEl.textContent = ch.desc;
      pillButtons.forEach((b, i) => b.classList.toggle('active', i === idx));
    }
  }

  function render() {
    currentP += (targetP - currentP) * 0.085;
    const maxPan = getMaxPanPx();
    const x = -currentP * maxPan;
    strip.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

    // Subtle live atmospheric response across the 11 chapters
    const contrast = 1.02 + Math.min(1, currentP * 2.2) * 0.1;
    const saturate = 1.0 + Math.sin(currentP * Math.PI) * 0.14;
    const bright = 0.96 + (currentP > 0.72 ? (currentP - 0.72) * 0.35 : 0);
    strip.style.filter = `contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) brightness(${bright.toFixed(3)})`;

    // Subtle parallax shift on sunset glow overlay
    if (sun) {
      const sunX = (0.5 - currentP) * 14;
      sun.style.transform = `translate3d(${sunX.toFixed(2)}%, 0, 0)`;
      sun.style.opacity = (0.55 + currentP * 0.45).toFixed(2);
    }

    updateHUD(currentP);
    requestAnimationFrame(render);
  }

  render();
})();
