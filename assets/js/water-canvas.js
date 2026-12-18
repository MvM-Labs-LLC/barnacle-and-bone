/* ==========================================================================
   Barnacle & Bone — Interactive Deep-Sea Water Surface Canvas
   60fps caustic light ribbons, interactive mouse/touch ripples, scroll depth
   ========================================================================== */
(function () {
  const canvas = document.getElementById('ocean-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let time = 0;
  let scrollRatio = 0;
  let pointerX = -999;
  let pointerY = -999;
  let lastPointerRipple = 0;

  const ripples = [];
  const motes = [];
  const MOTE_COUNT = 38;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initMotes() {
    motes.length = 0;
    for (let i = 0; i < MOTE_COUNT; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.08 - Math.random() * 0.22,
        alpha: 0.14 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function spawnRipple(x, y, maxRadius, strength) {
    if (ripples.length > 26) ripples.shift();
    ripples.push({
      x,
      y,
      radius: 8,
      maxRadius: maxRadius || 160,
      alpha: strength || 0.42,
      speed: 1.55 + Math.random() * 0.7
    });
  }

  function updateScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollRatio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  }

  window.addEventListener('resize', () => {
    resize();
    initMotes();
  }, { passive: true });

  window.addEventListener('scroll', updateScroll, { passive: true });

  window.addEventListener('pointermove', (e) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    const now = performance.now();
    if (now - lastPointerRipple > 95) {
      spawnRipple(pointerX, pointerY, 95, 0.22);
      lastPointerRipple = now;
    }
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    spawnRipple(e.clientX, e.clientY, 210, 0.48);
    setTimeout(() => spawnRipple(e.clientX, e.clientY, 150, 0.30), 110);
  }, { passive: true });

  function drawOcean() {
    // 1. Bathymetric deep sea gradient that deepens with scroll
    const topL = Math.round(18 - scrollRatio * 8);
    const midL = Math.round(12 - scrollRatio * 5);
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, `hsl(210, 74%, ${topL}%)`);
    bg.addColorStop(0.52, `hsl(212, 76%, ${midL}%)`);
    bg.addColorStop(1, '#020a14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 2. Subtle sun-shaft caustic glow near top-center / pointer
    const shaftX = pointerX > 0 ? width * 0.5 + (pointerX - width * 0.5) * 0.14 : width * 0.54;
    const shaft = ctx.createRadialGradient(shaftX, -height * 0.1, 30, shaftX, height * 0.22, Math.max(width, height) * 0.85);
    shaft.addColorStop(0, 'rgba(72, 184, 214, 0.18)');
    shaft.addColorStop(0.45, 'rgba(18, 92, 146, 0.08)');
    shaft.addColorStop(1, 'rgba(3, 13, 24, 0)');
    ctx.fillStyle = shaft;
    ctx.fillRect(0, 0, width, height);

    // 3. Organic drifting caustic water ribbons
    const bandCount = 6;
    for (let b = 0; b < bandCount; b++) {
      ctx.beginPath();
      const baseY = (height / (bandCount + 1)) * (b + 1) - scrollRatio * 48;
      const amp = 18 + b * 6;
      const freq = 0.0024 + b * 0.00055;
      const speed = (b % 2 === 0 ? 1 : -1) * (0.45 + b * 0.12);

      for (let x = -20; x <= width + 20; x += 28) {
        const wave =
          Math.sin(x * freq + time * speed + b * 1.4) * amp +
          Math.cos(x * freq * 1.7 - time * speed * 0.7) * (amp * 0.45);
        const y = baseY + wave;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.strokeStyle = b % 2 === 0
        ? 'rgba(110, 231, 216, 0.055)'
        : 'rgba(92, 178, 232, 0.05)';
      ctx.lineWidth = 22 + b * 5;
      ctx.stroke();
    }

    // 4. Floating deep-sea plankton/light motes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      if (!prefersReduced) {
        m.x += m.vx + Math.sin(time * 0.6 + m.phase) * 0.12;
        m.y += m.vy;
        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;
      }
      const shimmer = 0.65 + 0.35 * Math.sin(time * 1.8 + m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(138, 234, 224, ${(m.alpha * shimmer).toFixed(3)})`;
      ctx.fill();
    }

    // 5. Interactive expanding water ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.radius += rp.speed;
      const progress = rp.radius / rp.maxRadius;
      if (progress >= 1) {
        ripples.splice(i, 1);
        continue;
      }
      const fade = (1 - progress) * rp.alpha;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(110, 231, 216, ${fade.toFixed(3)})`;
      ctx.lineWidth = 1.6 * (1 - progress * 0.6);
      ctx.stroke();

      if (rp.radius > 16) {
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(217, 164, 91, ${(fade * 0.45).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }

    if (!prefersReduced) {
      time += 0.014;
    }
    requestAnimationFrame(drawOcean);
  }

  resize();
  initMotes();
  updateScroll();
  // Seed one gentle ambient ripple on load
  spawnRipple(width * 0.62, height * 0.38, 220, 0.24);
  requestAnimationFrame(drawOcean);
})();
