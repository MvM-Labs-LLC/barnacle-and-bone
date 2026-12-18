/* ==========================================================================
   Barnacle & Bone — Navigation, Menu Filters, Reservations & Contact Forms
   ========================================================================== */
(function () {
  // Mobile Navigation Toggle
  const menuBtn = document.getElementById('mobile-menu-btn');
  const navLinks = document.getElementById('nav-links');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Replay Intro Button
  const replayBtn = document.getElementById('replay-intro-btn');
  if (replayBtn && typeof window.replayFishIntro === 'function') {
    replayBtn.addEventListener('click', () => {
      window.replayFishIntro();
    });
  }

  // Menu Category Filters (menu.html)
  const filterButtons = document.querySelectorAll('[data-menu-filter]');
  const menuSections = document.querySelectorAll('[data-menu-category]');
  const menuCountEl = document.getElementById('menu-visible-count');

  function updateMenuFilter(selected) {
    let visibleItems = 0;
    menuSections.forEach((sec) => {
      const cat = sec.getAttribute('data-menu-category');
      const show = selected === 'all' || cat === selected;
      sec.classList.toggle('is-hidden', !show);
      if (show) {
        visibleItems += sec.querySelectorAll('.menu-item').length;
      }
    });
    if (menuCountEl) {
      menuCountEl.textContent = `Showing ${visibleItems} dockside selections`;
    }
  }

  if (filterButtons.length > 0) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selected = btn.getAttribute('data-menu-filter');
        filterButtons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        updateMenuFilter(selected);
      });
    });
    updateMenuFilter('all');
  }

  // Reservation Form (contact.html#reservations)
  const resDateInput = document.getElementById('res-date');
  if (resDateInput) {
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86400000);
    const fmt = (d) => d.toISOString().split('T')[0];
    resDateInput.min = fmt(today);
    resDateInput.value = fmt(tomorrow);
  }

  const resForm = document.getElementById('reservation-form');
  const resConfirm = document.getElementById('reservation-confirmation');
  if (resForm && resConfirm) {
    resForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(resForm);
      const name = String(data.get('name') || '').trim();
      const email = String(data.get('email') || '').trim();
      const date = String(data.get('date') || '');
      const time = String(data.get('time') || '');
      const guests = String(data.get('guests') || '');
      const seating = String(data.get('seating') || '');
      const notes = String(data.get('notes') || '').trim();

      const code = 'BB-' + Math.floor(1000 + Math.random() * 9000);
      const subject = encodeURIComponent(`Barnacle & Bone Reservation Request (${code}) — ${name}`);
      const body = encodeURIComponent(
        `Reservation Request (${code})\n` +
        `Guest: ${name} (${email})\n` +
        `Date & Time: ${date} at ${time}\n` +
        `Party Size: ${guests}\n` +
        `Seating: ${seating}\n` +
        `Notes: ${notes || 'None'}`
      );

      resConfirm.innerHTML =
        `<div class="eyebrow" style="margin-bottom:8px;">Table Request Logged</div>` +
        `<div class="confirmation-code">${code}</div>` +
        `<p style="margin:10px 0 12px;color:var(--driftwood);">Thanks, <strong>${name}</strong> — your request for <strong>${guests}</strong> on <strong>${date}</strong> at <strong>${time}</strong> (${seating}) is ready.</p>` +
        `<p class="muted" style="font-size:0.88rem;margin:0 0 14px;">In this showcase template, requests confirm immediately on screen and can also be forwarded directly to our dock desk at <strong>bbones.reservations@gmail.com</strong>.</p>` +
        `<div style="display:flex;flex-wrap:wrap;gap:10px;">` +
        `  <a class="btn btn-primary" href="mailto:bbones.reservations@gmail.com?subject=${subject}&body=${body}">Email Dock Desk</a>` +
        `  <button type="button" class="btn btn-ghost" id="reset-res-btn">Book Another Table</button>` +
        `</div>`;

      resConfirm.classList.add('is-visible');
      resConfirm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      const resetBtn = document.getElementById('reset-res-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          resForm.reset();
          if (resDateInput) {
            const tomorrow = new Date(Date.now() + 86400000);
            resDateInput.value = tomorrow.toISOString().split('T')[0];
          }
          resConfirm.classList.remove('is-visible');
        });
      }
    });
  }

  // General Inquiry Form (contact.html)
  const inquiryForm = document.getElementById('inquiry-form');
  const inquiryConfirm = document.getElementById('inquiry-confirmation');
  if (inquiryForm && inquiryConfirm) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(inquiryForm);
      const name = String(data.get('inq_name') || '').trim();
      const topic = String(data.get('inq_topic') || 'General Question');
      inquiryConfirm.innerHTML =
        `<div class="eyebrow" style="margin-bottom:6px;">Message Received</div>` +
        `<p style="margin:0;color:var(--driftwood);">Thanks, <strong>${name}</strong>. Your note regarding <strong>${topic}</strong> has been queued for <strong>bbones.reservations@gmail.com</strong>.</p>`;
      inquiryConfirm.classList.add('is-visible');
      inquiryForm.reset();
    });
  }
})();
