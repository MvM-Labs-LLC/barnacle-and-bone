/* ==========================================================================
   Barnacle & Bone — Short Non-Skippable Fish Crossing Intro (~2.7s)
   Articulated deep-sea fish swims across the viewport with wake & bubbles,
   then parts the curtain cleanly into the live site.
   ========================================================================== */
(function () {
  const SESSION_KEY = 'bb_intro_seen_v1';

  function runFishIntro(forceReplay) {
    if (!forceReplay && sessionStorage.getItem(SESSION_KEY) === '1') {
      const existing = document.getElementById('fish-intro-overlay');
      if (existing) existing.remove();
      document.body.classList.remove('intro-active');
      return;
    }

    let overlay = document.getElementById('fish-intro-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'fish-intro-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML =
        '<canvas id="fish-intro-canvas"></canvas>' +
        '<div class="intro-brand-reveal" id="intro-brand-reveal">' +
        '  <div class="intro-brand-kicker">Pier 14 · Salt Harbor</div>' +
        '  <div class="intro-brand-title">Barnacle &amp; Bone</div>' +
        '</div>';
      document.body.appendChild(overlay);
    }

    document.body.classList.add('intro-active');
    const canvas = document.getElementById('fish-intro-canvas');
    const brandReveal = document.getElementById('intro-brand-reveal');
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const DURATION = 2650; // ~2.65s non-skippable crossing
    const startTime = performance.now();
    const bubbles = [];
    const wakePoints = [];

    function easeInOutSine(t) {
      return -(Math.cos(Math.PI * t) - 1) / 2;
    }

    function drawFish(cx, cy, angle, swimPhase, scale) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      const tailWag = Math.sin(swimPhase) * 18;
      const bodyFlex = Math.sin(swimPhase - 0.7) * 7;

      // Caudal (tail) fin
      ctx.beginPath();
      ctx.moveTo(-64, bodyFlex * 0.45);
      ctx.quadraticCurveTo(-92, -32 + tailWag, -118, -42 + tailWag * 1.15);
      ctx.quadraticCurveTo(-96, tailWag * 0.5, -92, tailWag * 0.35);
      ctx.quadraticCurveTo(-96, 12 + tailWag * 0.5, -116, 40 + tailWag * 1.15);
      ctx.quadraticCurveTo(-90, 28 + tailWag, -64, bodyFlex * 0.45);
      ctx.closePath();
      const tailGrad = ctx.createLinearGradient(-118, 0, -60, 0);
      tailGrad.addColorStop(0, 'rgba(110, 231, 216, 0.9)');
      tailGrad.addColorStop(1, '#145a86');
      ctx.fillStyle = tailGrad;
      ctx.fill();

      // Dorsal fin
      ctx.beginPath();
      ctx.moveTo(-16, -24 + bodyFlex * 0.25);
      ctx.quadraticCurveTo(-8, -56 + bodyFlex * 0.4, 24, -27);
      ctx.closePath();
      ctx.fillStyle = 'rgba(217, 164, 91, 0.75)';
      ctx.fill();

      // Main streamlined fish body
      ctx.beginPath();
      ctx.moveTo(86, 0);
      ctx.bezierCurveTo(64, -34, 6, -40 + bodyFlex * 0.3, -68, bodyFlex * 0.45);
      ctx.bezierCurveTo(6, 38 + bodyFlex * 0.3, 64, 30, 86, 0);
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(-70, -34, 86, 34);
      bodyGrad.addColorStop(0, '#0c3f66');
      bodyGrad.addColorStop(0.45, '#1d7aa3');
      bodyGrad.addColorStop(0.82, '#6ee7d8');
      bodyGrad.addColorStop(1, '#f3ece1');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Subtle dorsal bioluminescent rim
      ctx.beginPath();
      ctx.moveTo(82, -2);
      ctx.bezierCurveTo(56, -29, 8, -33 + bodyFlex * 0.25, -62, bodyFlex * 0.4);
      ctx.strokeStyle = 'rgba(243, 236, 225, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Lateral brass stripe
      ctx.beginPath();
      ctx.moveTo(48, 2);
      ctx.quadraticCurveTo(0, -4 + bodyFlex * 0.2, -52, bodyFlex * 0.35);
      ctx.strokeStyle = 'rgba(217, 164, 91, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Pectoral fin
      ctx.beginPath();
      ctx.moveTo(22, 10);
      ctx.quadraticCurveTo(2, 34 + Math.sin(swimPhase * 0.8) * 5, -18, 22);
      ctx.closePath();
      ctx.fillStyle = 'rgba(110, 231, 216, 0.55)';
      ctx.fill();

      // Gill curve & bright eye
      ctx.beginPath();
      ctx.arc(42, 0, 14, Math.PI * 0.72, Math.PI * 1.28);
      ctx.strokeStyle = 'rgba(3, 13, 24, 0.48)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(58, -6, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#030d18';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(59.4, -7.2, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = '#f3ece1';
      ctx.fill();

      ctx.restore();
    }

    function frame(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / DURATION);
      const eased = easeInOutSine(t);

      ctx.clearRect(0, 0, width, height);

      // Subtle moving caustic beams inside the curtain
      const beamGrad = ctx.createRadialGradient(
        width * (0.2 + eased * 0.65),
        height * 0.45,
        20,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.7
      );
      beamGrad.addColorStop(0, 'rgba(110, 231, 216, 0.14)');
      beamGrad.addColorStop(1, 'rgba(3, 13, 24, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, width, height);

      // Fish trajectory: graceful S-curve from off-screen left to off-screen right
      const startX = -170;
      const endX = width + 190;
      const fx = startX + (endX - startX) * eased;
      const ampY = Math.min(72, height * 0.12);
      const fy = height * 0.48 + Math.sin(eased * Math.PI * 2.2) * ampY;

      // Tangent angle along path
      const nextEased = Math.min(1, eased + 0.01);
      const nfx = startX + (endX - startX) * nextEased;
      const nfy = height * 0.48 + Math.sin(nextEased * Math.PI * 2.2) * ampY;
      const angle = Math.atan2(nfy - fy, nfx - fx);

      // Record wake trail behind tail
      wakePoints.push({ x: fx - Math.cos(angle) * 76, y: fy - Math.sin(angle) * 76, alpha: 0.62 });
      if (wakePoints.length > 44) wakePoints.shift();

      // Spawn bubbles from wake
      if (Math.random() < 0.55) {
        bubbles.push({
          x: fx - Math.cos(angle) * 72 + (Math.random() - 0.5) * 18,
          y: fy - Math.sin(angle) * 72 + (Math.random() - 0.5) * 18,
          r: 1.8 + Math.random() * 4.2,
          vy: -0.7 - Math.random() * 1.3,
          vx: (Math.random() - 0.5) * 0.6,
          alpha: 0.55 + Math.random() * 0.3
        });
      }

      // Draw luminous water wake ribbon
      if (wakePoints.length > 2) {
        for (let i = 1; i < wakePoints.length; i++) {
          const p0 = wakePoints[i - 1];
          const p1 = wakePoints[i];
          const ratio = i / wakePoints.length;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = `rgba(110, 231, 216, ${(ratio * 0.38).toFixed(3)})`;
          ctx.lineWidth = ratio * 20;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // Draw rising bubbles
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.x += b.vx;
        b.y += b.vy;
        b.alpha -= 0.011;
        if (b.alpha <= 0) {
          bubbles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(175, 245, 238, ${b.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Draw fish scaled responsively for mobile & desktop
      const scale = Math.min(1.18, Math.max(0.68, width / 1150));
      drawFish(fx, fy, angle, elapsed * 0.018, scale);

      // Reveal wordmark as the fish crosses mid-screen
      if (t > 0.34 && brandReveal && !brandReveal.classList.contains('is-visible')) {
        brandReveal.classList.add('is-visible');
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        sessionStorage.setItem(SESSION_KEY, '1');
        overlay.classList.add('is-revealing');
        document.body.classList.remove('intro-active');
        setTimeout(() => {
          overlay.remove();
        }, 700);
      }
    }

    requestAnimationFrame(frame);
  }

  // Expose replay helper for showcase footer button
  window.replayFishIntro = function () {
    runFishIntro(true);
  };

  if (document.getElementById('fish-intro-overlay')) {
    runFishIntro(false);
  }
})();
