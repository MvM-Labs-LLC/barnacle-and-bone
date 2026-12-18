/* ==========================================================================
   Barnacle & Bone — Shared UI, Live Menu, Interactive Map, Live D1 Slots,
   Loyalty Customer View, Email/Password Auth & Owner Dashboard (V4)
   ========================================================================== */
(function () {
  const Store = window.BarnacleStore;
  const Auth = window.BarnacleAuth;
  const CONFIG = window.BARNACLE_CONFIG || {};
  const EMAIL = CONFIG.RESERVATIONS_EMAIL || 'bbones.reservations@gmail.com';
  const OWNER_EMAIL = CONFIG.OWNER_EMAIL || EMAIL;
  const DOCK_PHONE = '(508) 555-0148';

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

  }

  function price(p) {
    return Store ? Store.formatPrice(p) : String(p);
  }

  async function fetchJson(url, options) {
    const opts = Object.assign({}, options || {});
    opts.headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
    const res = await fetch(url, opts);
    let data = null;
    if ((res.headers.get('content-type') || '').includes('application/json')) {
      try { data = await res.json(); } catch { data = null; }
    }
    return { res, data };
  }


  function dayNameFor(iso) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' });
  }

  // 1. Mobile Navigation Toggle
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

  // 2. Replay Fish Intro Button
  const replayBtn = document.getElementById('replay-intro-btn');
  if (replayBtn && typeof window.replayFishIntro === 'function') {
    replayBtn.addEventListener('click', () => window.replayFishIntro());
  }

  // 3. Dynamic Menu Page (menu.html) — synced live with Owner Menu Editor
  const menuRoot = document.getElementById('dynamic-menu-root');
  if (menuRoot && Store) {
    const CAT_META = [
      { id: 'raw-bar', title: 'Raw Bar', note: 'Shucked to order · Crushed harbor ice' },

      { id: 'starters', title: 'Dockside Starters', note: 'Budget-friendly shareables' },
      { id: 'steam-pots', title: 'Steam Pots & Boils', note: 'Poured hot · Bibs & crackers included' },
      { id: 'mains', title: 'Off-the-Boat Mains', note: 'Cast iron, fryer & hardwood grill' },
      { id: 'handhelds', title: 'Handhelds & Baskets', note: 'Served with boardwalk fries & slaw' },
      { id: 'sides', title: 'Sides', note: 'Built for the table' },
      { id: 'drinks', title: 'Drinks & Buckets', note: 'Cold pours & galvanized ice' }
    ];

    let activeFilter = 'all';

    function renderMenu() {
      const state = Store.getState();
      const countEl = document.getElementById('menu-visible-count');
      let visibleTotal = 0;
      let soldOutCount = 0;


      menuRoot.innerHTML = CAT_META.map((cat) => {
        const items = state.menu.filter((m) => m.category === cat.id);
        const hidden = activeFilter !== 'all' && activeFilter !== cat.id;
        if (!hidden) {
          visibleTotal += items.length;
          soldOutCount += items.filter((i) => !i.available).length;
        }
        const itemsHtml = items.length
          ? items.map((item) => {
              const tagsHtml = (item.tags || []).map((t) =>
                `<span class="tag ${t === 'BOAT' ? 'tag-boat' : ''}">${esc(t)}</span>`
              ).join('');
              const badge86 = !item.available ? '<span class="tag tag-86">86\'D TODAY</span>' : '';
              return (
                `<article class="menu-item ${item.available ? '' : 'is-86d'}">` +
                `  <div class="menu-item-head">` +

                `    <span class="menu-item-name">${esc(item.name)}</span>` +
                `    <span class="menu-item-price">$${price(item.price)}</span>` +
                `  </div>` +
                (item.desc ? `  <p class="menu-item-desc">${esc(item.desc)}</p>` : '') +
                `  <div class="menu-tags">${badge86}${tagsHtml}</div>` +
                `</article>`
              );
            }).join('')
          : '<p class="muted" style="margin:0;">Nothing on the board in this section today.</p>';
        return (
          `<div class="menu-category ${hidden ? 'is-hidden' : ''}" data-menu-category="${cat.id}">` +
          `  <div class="menu-cat-header"><h2>${cat.title}</h2><span class="menu-cat-note">${cat.note}</span></div>` +
          `  <div class="menu-items-grid">${itemsHtml}</div>` +
          `</div>`
        );
      }).join('');


      if (countEl) {
        countEl.textContent = `Showing ${visibleTotal} dockside selections` + (soldOutCount ? ` (${soldOutCount} marked 86'd by Owner)` : '');
      }
    }

    document.querySelectorAll('[data-menu-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-menu-filter') || 'all';
        document.querySelectorAll('[data-menu-filter]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderMenu();
      });
    });

    window.addEventListener('storage', (e) => {

      if (!e.key || e.key === Store.STORAGE_KEY) renderMenu();
    });

    renderMenu();
  }

  // 4. Contact Page — Interactive Dockside Map, Live Hours & Inquiry Form
  const mapDetailTitle = document.getElementById('map-pin-title');
  if (mapDetailTitle) {
    const PINS = {
      deck: {
        title: 'Pilings Sunset Deck (Pier 14 East)',
        desc: 'Open-air cedar picnic tables suspended right over the harbor water with patio heaters after dusk.',
        meta: 'SEATING · WALK-INS & RESERVATIONS'
      },
      rawbar: {

        title: 'Zinc Raw Bar Counter',
        desc: '12 stools facing the ice shucking well — $13 half-dozen oysters & cold-water clams cracked to order.',
        meta: 'FIRST-COME BAR · 12 STOOLS'
      },
      boathouse: {
        title: 'Sheltered Boat-House Dining',
        desc: 'Weather-protected timber dining room with harbor windows, open galley pass, and family boil tables.',
        meta: 'INDOOR · HEATED YEAR-ROUND'
      },
      slips: {
        title: 'Transient Boat Slips 1–8 (North Pilings)',
        desc: 'Complimentary 2-hour dine-and-dock mooring for vessels up to 36 ft LOA (7 ft depth at mean low water).',
        meta: 'HAIL VHF CHANNEL 68'
      },
      parking: {
        title: 'Harborfront Public Parking (Lot P)',

        desc: 'Free 3-hour guest parking steps from the Pier 14 timber boardwalk entrance on 412 Harborfront Way.',
        meta: 'FREE GUEST PARKING · 45 SPACES'
      }
    };

    function selectPin(key) {
      const info = PINS[key];
      if (!info) return;
      mapDetailTitle.textContent = info.title;
      document.getElementById('map-pin-desc').textContent = info.desc;
      document.getElementById('map-pin-meta').textContent = info.meta;
    }

    document.querySelectorAll('[data-map-pin]').forEach((pin) => {
      pin.addEventListener('click', () => selectPin(pin.getAttribute('data-map-pin')));
      pin.addEventListener('keydown', (e) => {

        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectPin(pin.getAttribute('data-map-pin'));
        }
      });
    });
  }

  const liveHoursList = document.getElementById('live-hours-list');
  if (liveHoursList && Store) {
    const state = Store.getState();
    liveHoursList.innerHTML = state.hours.map((h) => {
      const val = h.isOpen
        ? `${esc(h.open)} – ${esc(h.close)}`
        : '<span style="color:#ffb4a1;font-weight:700;">Closed Today</span>';
      return `<li><span class="info-label">${esc(h.day)}</span><span class="info-val">${val}</span></li>`;

    }).join('');
  }

  const inquiryForm = document.getElementById('inquiry-form');
  const inquiryConfirm = document.getElementById('inquiry-confirmation');
  if (inquiryForm && inquiryConfirm) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(inquiryForm);
      const name = String(data.get('inq_name') || '').trim();
      const email = String(data.get('inq_email') || '').trim();
      const topic = String(data.get('inq_topic') || 'General Inquiry');
      const msg = String(data.get('inq_msg') || '').trim();
      const code = 'INQ-' + Math.floor(1000 + Math.random() * 9000);

      const subject = encodeURIComponent(`Barnacle & Bone Inquiry (${code}) — ${topic} from ${name}`);

      const body = encodeURIComponent(
        `General Inquiry (${code})\nFrom: ${name} (${email})\nTopic: ${topic}\nMessage:\n${msg}`
      );

      inquiryConfirm.innerHTML =
        `<div class="eyebrow" style="margin-bottom:8px;">Inquiry Routed to Dock Desk</div>` +
        `<div class="confirmation-code">${code}</div>` +
        `<p style="margin:10px 0 12px;color:var(--driftwood);">Thanks, <strong>${esc(name)}</strong> — your note regarding <strong>${esc(topic)}</strong> has been prepared for our dock desk at <strong>${esc(EMAIL)}</strong>.</p>` +
        `<p class="muted" style="font-size:0.88rem;margin:0 0 14px;">Click below to open your email client pre-addressed to <strong>${esc(EMAIL)}</strong>, or send another message.</p>` +
        `<div style="display:flex;flex-wrap:wrap;gap:10px;">` +
        `  <a class="btn btn-primary" href="mailto:${EMAIL}?subject=${subject}&body=${body}">Email Dock Desk</a>` +
        `  <button type="button" class="btn btn-ghost" id="reset-inq-btn">Send Another Inquiry</button>` +
        `</div>`;

      inquiryConfirm.classList.add('is-visible');
      inquiryConfirm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });


      const resetInqBtn = document.getElementById('reset-inq-btn');
      if (resetInqBtn) {
        resetInqBtn.addEventListener('click', () => {
          inquiryForm.reset();
          inquiryConfirm.classList.remove('is-visible');
        });
      }
    });
  }

  // 5. Reservations Page — Live D1 Slots (GET /api/slots) with local fallback
  const weekStrip = document.getElementById('sample-week-strip');
  const slotsGrid = document.getElementById('sample-slots-grid');
  const calInput = document.getElementById('res-calendar-input');
  const hiddenDate = document.getElementById('res-date');

  const hiddenTime = document.getElementById('res-time');
  const dayLabel = document.getElementById('selected-day-label');
  const slotStatus = document.getElementById('res-slot-status');

  let resWeek = [];
  let liveSlots = false;
  let selectedIso = null;
  let selectedSlot = null;
  let renderSlots = function () {};
  let loadLiveSlots = async function () {};

  function setSlotStatus(msg, tone) {
    if (!slotStatus) return;
    slotStatus.textContent = msg || '';
    slotStatus.dataset.tone = tone || '';
  }


  if (weekStrip && slotsGrid && Store) {
    resWeek = Store.getSampleWeek();
    selectedIso = resWeek[0].iso;

    const syncCalendarBounds = () => {
      if (!calInput || !resWeek.length) return;
      calInput.min = resWeek[0].iso;
      calInput.max = resWeek[resWeek.length - 1].iso;
      calInput.value = selectedIso;
    };

    const chooseSlot = (day) => {
      const open = day.slots.filter((s) => Number(s.seatsLeft) > 0);
      const keep = open.find((s) => s.time === selectedSlot);
      if (keep) return keep.time;

      const six = open.find((s) => s.time === '6:00 PM');
      return (six || open[0] || {}).time || null;
    };

    renderSlots = function () {
      const day = resWeek.find((d) => d.iso === selectedIso) || resWeek[0];
      if (!day) return;
      selectedIso = day.iso;
      selectedSlot = chooseSlot(day);

      weekStrip.innerHTML = resWeek.map((d) => {
        const active = d.iso === selectedIso;
        const anyOpen = d.slots.some((s) => Number(s.seatsLeft) > 0);
        const bonus = !anyOpen
          ? '<span class="d-bonus" style="color:var(--coral);">FULL</span>'
          : (d.isDoubleDay ? '<span class="d-bonus">2x PTS</span>' : '<span class="d-bonus" style="opacity:0.55;">1x</span>');

        return (
          `<button type="button" class="day-card-btn ${active ? 'is-selected' : ''}" data-day-iso="${esc(d.iso)}" role="radio" aria-checked="${active ? 'true' : 'false'}">` +
          `  <span class="d-short">${esc(d.shortDay)}</span>` +
          `  <span class="d-date">${esc(d.label)}</span>` +
          `  ${bonus}` +
          `</button>`
        );
      }).join('');

      if (dayLabel) {
        dayLabel.textContent = `${day.dayName}, ${day.label}` + (day.isDoubleDay ? ' (2x Double Points Day!)' : '');
      }
      if (hiddenDate) hiddenDate.value = selectedIso;
      if (hiddenTime) hiddenTime.value = selectedSlot || '';
      if (calInput) calInput.value = selectedIso;


      slotsGrid.innerHTML = day.slots.map((s) => {
        const full = Number(s.seatsLeft) <= 0;
        const sel = !full && s.time === selectedSlot;
        const seats = full ? 'Fully booked' : `${s.seatsLeft} ${Number(s.seatsLeft) === 1 ? 'table' : 'tables'} left`;
        return (
          `<button type="button" class="slot-btn ${sel ? 'is-selected' : ''} ${full ? 'is-full' : ''}" data-slot-time="${esc(s.time)}" aria-pressed="${sel ? 'true' : 'false'}"${full ? ' disabled' : ''}>` +
          `  <span>${esc(s.time)}</span>` +
          `  <span class="slot-seats">${seats}</span>` +
          `</button>`
        );
      }).join('') + (selectedSlot ? '' : '<p class="muted" style="grid-column:1/-1;margin:6px 0 0;font-size:0.86rem;">Every slot is booked for this day — try another date.</p>');
    };

    weekStrip.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-day-iso]');
      if (!btn) return;

      selectedIso = btn.getAttribute('data-day-iso');
      renderSlots();
    });

    slotsGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-slot-time]');
      if (!btn || btn.disabled) return;
      selectedSlot = btn.getAttribute('data-slot-time');
      renderSlots();
    });

    if (calInput) {
      calInput.addEventListener('change', () => {
        if (!calInput.value) return;
        if (resWeek.some((d) => d.iso === calInput.value)) {
          selectedIso = calInput.value;

          renderSlots();
        } else {
          setSlotStatus(`Online booking covers the next 7 days — call ${DOCK_PHONE} for later dates.`, 'warn');
          calInput.value = selectedIso;
        }
      });
    }

    loadLiveSlots = async function () {
      try {
        const { res, data } = await fetchJson('/api/slots', { cache: 'no-store' });
        if (!res.ok || !data || !Array.isArray(data.days) || !data.days.length) throw new Error('unavailable');
        resWeek = data.days;
        liveSlots = true;
        setSlotStatus('Live availability — updated ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 'ok');
      } catch {

        liveSlots = false;
        setSlotStatus('Demo availability (live booking system offline) — requests are saved on this device only.', 'warn');
      }
      syncCalendarBounds();
      renderSlots();
    };

    syncCalendarBounds();
    renderSlots();
    loadLiveSlots();
  }

  // Reservation Form Submit — POST /api/reservations (local fallback in demo mode)
  const resForm = document.getElementById('reservation-form');
  const resConfirm = document.getElementById('reservation-confirmation');
  const resError = document.getElementById('reservation-error');

  const resSubmit = document.getElementById('res-submit-btn') || (resForm && resForm.querySelector('[type="submit"]'));

  function showResError(msg) {
    if (!resError) {
      if (msg) window.alert(msg);
      return;
    }
    resError.textContent = msg || '';
    resError.hidden = !msg;
  }

  function showConfirmation(b, outcome) {
    const subject = encodeURIComponent(`Barnacle & Bone Reservation (${outcome.code}) — ${b.name}`);
    const body = encodeURIComponent(
      `Reservation (${outcome.code})\n` +
      `Guest: ${b.name} (${b.email}, ${b.phone})\n` +

      `Date & Time: ${b.date} at ${b.time}\n` +
      `Party Size: ${b.guests}\nSeating: ${b.seating}\nNotes: ${b.notes || 'None'}`
    );

    let heading = 'Table Confirmed';
    let note;
    if (outcome.mode === 'live' && outcome.emailStatus === 'sent') {
      note = `Your table is held in our booking system and the dock desk at <strong>${esc(EMAIL)}</strong> has been notified.`;
    } else if (outcome.mode === 'live') {
      note = `Your table is held in our booking system. Email alerts to the dock desk aren't switched on yet — use the button below if you want to send them a note too.`;
    } else {
      heading = 'Request Saved (Demo Mode)';
      note = `The live booking system is offline, so this request is saved <strong>on this device only</strong> and has not reached the restaurant. Click <strong>Email Dock Desk</strong> to send it, or call ${DOCK_PHONE}.`;
    }

    resConfirm.innerHTML =

      `<div class="eyebrow" style="margin-bottom:8px;">${heading}</div>` +
      `<div class="confirmation-code">${esc(outcome.code)}</div>` +
      `<p style="margin:10px 0 12px;color:var(--driftwood);">Thanks, <strong>${esc(b.name)}</strong> — table for <strong>${esc(b.guests)}</strong> on <strong>${esc(b.date)}</strong> at <strong>${esc(b.time)}</strong> (${esc(b.seating)}).</p>` +
      `<p class="muted" style="font-size:0.88rem;margin:0 0 14px;">${note}</p>` +
      `<div style="display:flex;flex-wrap:wrap;gap:10px;">` +
      `  <a class="btn btn-primary" href="mailto:${EMAIL}?subject=${subject}&body=${body}">Email Dock Desk</a>` +
      `  <button type="button" class="btn btn-ghost" id="reset-res-btn">Book Another Table</button>` +
      `</div>`;

    resConfirm.classList.add('is-visible');
    resConfirm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    const resetBtn = document.getElementById('reset-res-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        resForm.reset();

        showResError('');
        resConfirm.classList.remove('is-visible');
        renderSlots();
      });
    }
  }

  if (resForm && resConfirm && Store) {
    let submitting = false;

    resForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitting) return;
      showResError('');

      const fd = new FormData(resForm);

      const b = {
        name: String(fd.get('name') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        date: String(fd.get('date') || ''),
        time: String(fd.get('time') || ''),
        guests: String(fd.get('guests') || ''),
        seating: String(fd.get('seating') || ''),
        notes: String(fd.get('notes') || '').trim()
      };
      if (!b.date || !b.time) {
        showResError('Pick an open date and time slot first.');
        return;
      }

      submitting = true;

      const originalLabel = resSubmit ? resSubmit.textContent : '';
      if (resSubmit) {
        resSubmit.disabled = true;
        resSubmit.textContent = 'Booking…';
      }

      try {
        let outcome;
        if (liveSlots) {
          let res;
          let data;
          try {
            ({ res, data } = await fetchJson('/api/reservations', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({

                date: b.date,
                time: b.time,
                name: b.name,
                email: b.email,
                phone: b.phone,
                partySize: parseInt(b.guests, 10) || 2,
                seating: b.seating,
                notes: b.notes
              })
            }));
          } catch {
            showResError(`We couldn't reach the booking desk. Please try again or call ${DOCK_PHONE}.`);
            return;
          }
          if (res.status === 409) {
            showResError((data && data.error) || 'That slot just filled up — please pick another time.');

            await loadLiveSlots();
            return;
          }
          if (!res.ok || !data || !data.ok) {
            showResError((data && data.error) || `Booking failed (HTTP ${res.status}). Please try again or call ${DOCK_PHONE}.`);
            return;
          }
          outcome = { code: data.confirmationCode, mode: 'live', emailStatus: data.emailStatus };
        } else {
          outcome = { code: 'BB-' + Math.floor(1000 + Math.random() * 9000), mode: 'local', emailStatus: 'not_sent' };
        }

        Store.addAppointment({
          code: outcome.code,
          name: b.name, email: b.email, phone: b.phone,
          date: b.date, dayName: dayNameFor(b.date), time: b.time,

          guests: b.guests, seating: b.seating, notes: b.notes,
          status: outcome.mode === 'live' ? 'Confirmed' : 'Requested (demo)',
          source: outcome.mode
        });
        renderCustomerView();
        showConfirmation(b, outcome);
        if (outcome.mode === 'live') loadLiveSlots();
      } finally {
        submitting = false;
        if (resSubmit) {
          resSubmit.disabled = false;
          resSubmit.textContent = originalLabel;
        }
      }
    });
  }


  // 6. Email / Password Auth — shared helpers (owner.html + account.html)
  function renderPwRules(input) {
    const list = document.getElementById(input.id + '-rules');
    if (!list || !Auth) return;
    const pw = input.value || '';
    list.innerHTML = Auth.PASSWORD_RULES.map((rule) => {
      const met = rule.test(pw);
      return `<li class="${met ? 'is-met' : ''}">${met ? '✓' : '•'} ${esc(rule.label)}</li>`;
    }).join('');
  }

  document.querySelectorAll('input[data-pw-policy]').forEach((input) => {
    input.addEventListener('input', () => renderPwRules(input));
    renderPwRules(input);
  });


  function setBusy(form, busy, label) {
    const btn = form.querySelector('[type="submit"]');
    if (!btn) return;
    if (busy) {
      btn.dataset.label = btn.textContent;
      btn.textContent = label || 'Working…';
      btn.disabled = true;
    } else {
      btn.textContent = btn.dataset.label || btn.textContent;
      btn.disabled = false;
    }
  }

  function authErrorText(r) {
    if (r && r.status === 429 && r.lockedUntil) {

      const until = new Date(r.lockedUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      return `Too many failed attempts — this account is locked for 15 minutes (until ${until}). Try again then, or reset your password.`;
    }
    return (r && r.error) || 'Something went wrong. Please try again.';
  }

  function wirePasswordAuth(role, onSignedIn, showErr) {
    if (!Auth) return;

    const loginForm = document.getElementById(role + '-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showErr('');
        const fd = new FormData(loginForm);
        setBusy(loginForm, true, 'Signing in…');

        const r = await Auth.loginWithPassword(String(fd.get('email') || ''), String(fd.get('password') || ''), role);
        setBusy(loginForm, false);
        const pw = loginForm.querySelector('[name="password"]');
        if (pw) pw.value = '';
        if (r.ok) {
          loginForm.reset();
          onSignedIn();
        } else {
          showErr(authErrorText(r));
        }
      });
    }

    const signupForm = document.getElementById(role === 'owner' ? 'owner-setup-form' : 'customer-signup-form');
    if (signupForm) {
      signupForm.addEventListener('submit', async (e) => {

        e.preventDefault();
        showErr('');
        const fd = new FormData(signupForm);
        const password = String(fd.get('password') || '');
        const issues = Auth.passwordIssues(password);
        if (issues.length) {
          showErr('Password needs ' + issues.join(', ') + '.');
          return;
        }
        if (password !== String(fd.get('confirm') || '')) {
          showErr('Passwords do not match.');
          return;
        }
        setBusy(signupForm, true, 'Creating account…');
        const r = await Auth.register({
          name: String(fd.get('name') || ''),

          email: String(fd.get('email') || ''),
          password,
          role,
          setupToken: String(fd.get('setupToken') || '')
        });
        setBusy(signupForm, false);
        if (r.ok) {
          signupForm.reset();
          signupForm.querySelectorAll('input[data-pw-policy]').forEach(renderPwRules);
          onSignedIn();
        } else {
          showErr(authErrorText(r));
        }
      });
    }
  }


  // Forgot / Reset password dialog
  const authDialog = document.getElementById('auth-dialog');
  if (authDialog && Auth) {
    const role = authDialog.getAttribute('data-auth-role') === 'owner' ? 'owner' : 'customer';
    const forgotForm = document.getElementById('forgot-form');
    const resetForm = document.getElementById('reset-form');
    const forgotStatus = document.getElementById('forgot-status');
    const resetStatus = document.getElementById('reset-status');
    let resetToken = null;

    const setStatus = (el, msg, tone) => {
      if (!el) return;
      el.textContent = msg || '';
      el.dataset.tone = tone || '';
    };


    const openDialog = (view) => {
      forgotForm.hidden = view !== 'forgot';
      resetForm.hidden = view !== 'reset';
      setStatus(forgotStatus, '');
      setStatus(resetStatus, '');
      if (typeof authDialog.showModal === 'function') {
        if (!authDialog.open) authDialog.showModal();
      } else {
        authDialog.setAttribute('open', '');
      }
      const first = (view === 'forgot' ? forgotForm : resetForm).querySelector('input');
      if (first) first.focus();
    };

    const closeDialog = () => {

      if (typeof authDialog.close === 'function' && authDialog.open) authDialog.close();
      else authDialog.removeAttribute('open');
    };

    document.querySelectorAll('[data-open-forgot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const loginEmail = document.querySelector(`#${role}-login-form [name="email"]`);
        const forgotEmail = forgotForm.querySelector('[name="email"]');
        if (loginEmail && forgotEmail && loginEmail.value) forgotEmail.value = loginEmail.value;
        openDialog('forgot');
      });
    });
    authDialog.querySelectorAll('[data-close-dialog]').forEach((btn) => btn.addEventListener('click', closeDialog));

    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      setStatus(forgotStatus, '');
      const email = String(new FormData(forgotForm).get('email') || '');
      setBusy(forgotForm, true, 'Sending…');
      const r = await Auth.requestPasswordReset(email, role);
      setBusy(forgotForm, false);
      if (r.ok) setStatus(forgotStatus, r.message || 'If an account exists, a reset link is on its way.', 'ok');
      else setStatus(forgotStatus, authErrorText(r), 'error');
    });

    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setStatus(resetStatus, '');
      const fd = new FormData(resetForm);
      const password = String(fd.get('password') || '');
      const issues = Auth.passwordIssues(password);
      if (issues.length) {

        setStatus(resetStatus, 'Password needs ' + issues.join(', ') + '.', 'error');
        return;
      }
      if (password !== String(fd.get('confirm') || '')) {
        setStatus(resetStatus, 'Passwords do not match.', 'error');
        return;
      }
      if (!resetToken) {
        setStatus(resetStatus, 'This reset link is missing its token. Request a new one.', 'error');
        return;
      }
      setBusy(resetForm, true, 'Saving…');
      const r = await Auth.resetPassword(resetToken, password);
      setBusy(resetForm, false);
      if (r.ok) {
        resetToken = null;

        resetForm.reset();
        resetForm.querySelectorAll('input[data-pw-policy]').forEach(renderPwRules);
        setStatus(resetStatus, r.message || 'Password updated. Sign in with your new password.', 'ok');
        setTimeout(() => {
          closeDialog();
          const loginEmail = document.querySelector(`#${role}-login-form [name="email"]`);
          if (loginEmail) loginEmail.focus();
        }, 1800);
      } else {
        setStatus(resetStatus, authErrorText(r), 'error');
      }
    });

    // Reset links arrive as /owner#reset=TOKEN&role=owner or /account#reset=TOKEN&role=customer
    const match = window.location.hash.match(/reset=([A-Za-z0-9_-]+)/);
    if (match) {

      resetToken = match[1];
      history.replaceState(null, '', window.location.pathname + window.location.search);
      openDialog('reset');
    }
  }

  // 7. Customer Sign-In & Loyalty View (reservations.html + account.html)
  function renderCustomerView() {
    const signedOutEl = document.getElementById('customer-signed-out');
    const signedInEl = document.getElementById('customer-signed-in');
    if (!signedOutEl || !signedInEl || !Auth || !Store) return;

    const customer = Auth.getCustomer();
    if (!customer) {
      signedOutEl.style.display = 'block';
      signedInEl.style.display = 'none';

      return;
    }

    signedOutEl.style.display = 'none';
    signedInEl.style.display = 'block';

    const state = Store.getState();
    let earner = state.earners.find((e) => e.email.toLowerCase() === customer.email.toLowerCase());
    if (!earner) {
      earner = { name: customer.name, email: customer.email, points: customer.provider === 'demo-google' ? 135 : 0, visits: 0, spent: 0 };
    }
    const loyalty = Store.calcLoyalty(earner.points);

    document.getElementById('cust-name').textContent = customer.name;
    document.getElementById('cust-email').textContent = customer.email;
    document.getElementById('cust-points').textContent = String(loyalty.pts);

    document.getElementById('cust-credit').textContent = '$' + loyalty.creditDollars;
    document.getElementById('cust-progress-text').textContent = `${loyalty.remainder} / 50 pts toward next $5 credit (${loyalty.toNext} pts to go)`;
    document.getElementById('cust-meter-fill').style.width = loyalty.progressPct + '%';
    document.getElementById('cust-multiplier-badge').textContent = Store.isTodayDoublePoints()
      ? '2x DOUBLE POINTS TODAY!'
      : '2x Every Tue & Wed';

    const apptList = document.getElementById('cust-appointments-list');
    const myAppts = state.appointments.filter((a) =>
      String(a.email || '').toLowerCase() === customer.email.toLowerCase() || customer.provider === 'demo-google'
    ).slice(0, 5);

    apptList.innerHTML = myAppts.length
      ? myAppts.map((a) => (
          `<div class="appt-card">` +
          `  <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">` +

          `    <strong style="color:var(--brass-bright);">${esc(a.date)} · ${esc(a.time)}</strong>` +
          `    <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--seafoam);">${esc(a.code)}</span>` +
          `  </div>` +
          `  <span style="font-size:0.86rem;color:var(--driftwood);">${esc(a.guests)} · ${esc(a.seating)}</span>` +
          (a.status && a.status !== 'Confirmed' ? `<span class="muted" style="display:block;font-size:0.78rem;">${esc(a.status)}</span>` : '') +
          `</div>`
        )).join('')
      : '<p class="muted" style="font-size:0.86rem;margin:0;">No upcoming appointments yet — <a href="reservations.html" style="color:var(--seafoam);text-decoration:underline;">book a table</a>.</p>';
  }

  if (document.getElementById('customer-signed-out') && Auth) {
    const custErr = document.getElementById('customer-auth-error');
    const showCustErr = (msg) => {
      if (!custErr) return;
      custErr.textContent = msg || '';
      custErr.hidden = !msg;

    };
    const onCustomerSignedIn = () => {
      showCustErr('');
      renderCustomerView();
    };

    Auth.initGoogleButton('google-customer-btn', 'customer', onCustomerSignedIn, showCustErr);
    wirePasswordAuth('customer', onCustomerSignedIn, showCustErr);

    document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-auth-mode');
        document.querySelectorAll('[data-auth-mode]').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');

        });
        const login = document.getElementById('customer-login-form');
        const signup = document.getElementById('customer-signup-form');
        if (login) login.hidden = mode !== 'login';
        if (signup) signup.hidden = mode !== 'signup';
        showCustErr('');
      });
    });

    const demoCustBtn = document.getElementById('demo-customer-signin-btn');
    if (demoCustBtn) {
      demoCustBtn.addEventListener('click', () => {
        Auth.signInDemoCustomer();
        onCustomerSignedIn();
      });
    }


    const custSignOut = document.getElementById('cust-signout-btn');
    if (custSignOut) {
      custSignOut.addEventListener('click', () => {
        Auth.signOutCustomer();
        renderCustomerView();
      });
    }

    const simReg = document.getElementById('sim-regular-spend');
    if (simReg) {
      simReg.addEventListener('click', () => {
        const c = Auth.getCustomer();
        if (c) { Store.awardPoints(c.email, 40, false); renderCustomerView(); }
      });
    }


    const simDbl = document.getElementById('sim-double-spend');
    if (simDbl) {
      simDbl.addEventListener('click', () => {
        const c = Auth.getCustomer();
        if (c) { Store.awardPoints(c.email, 40, true); renderCustomerView(); }
      });
    }

    renderCustomerView();
    Auth.restoreSession('customer').then(renderCustomerView);
  }

  // 8. Owner Dashboard (owner.html)
  const ownerGate = document.getElementById('owner-auth-gate');
  const ownerWorkspace = document.getElementById('owner-workspace');

  if (ownerGate && ownerWorkspace && Auth && Store) {
    const menuList = document.getElementById('owner-menu-list');
    const addForm = document.getElementById('owner-add-item-form');
    const menuMsg = document.getElementById('owner-menu-msg');
    const ownerErr = document.getElementById('owner-auth-error');
    const resList = document.getElementById('owner-reservations-list');
    const resStatus = document.getElementById('owner-res-status');
    const CATS = Store.MENU_CATEGORIES;
    const PROVIDER_LABEL = { google: ' (Google verified)', password: ' (Email sign-in)' };
    let editingId = null;
    let flashTimer = null;

    const catLabel = (id) => (CATS.find((c) => c.id === id) || { label: id }).label;
    const catOptions = (selected) => CATS.map((c) =>
      `<option value="${c.id}"${c.id === selected ? ' selected' : ''}>${esc(c.label)}</option>`
    ).join('');


    function flash(msg, tone) {
      if (!menuMsg) return;
      menuMsg.textContent = msg;
      menuMsg.dataset.tone = tone || 'ok';
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => { menuMsg.textContent = ''; }, 4000);
    }

    function showOwnerErr(msg) {
      if (!ownerErr) return;
      ownerErr.textContent = msg || '';
      ownerErr.hidden = !msg;
    }

    function displayRow(item) {

      return (
        `<div class="owner-row owner-menu-row" data-item-id="${esc(item.id)}">` +
        `  <button type="button" class="owner-item-main" data-action="edit" aria-label="Edit ${esc(item.name)}">` +
        `    <strong>${esc(item.name)}</strong>` +
        `    <span class="owner-item-price">$${price(item.price)}</span>` +
        `    <span class="owner-item-cat">${esc(catLabel(item.category))}</span>` +
        (item.desc ? `    <span class="owner-item-desc">${esc(item.desc)}</span>` : '') +
        `  </button>` +
        `  <div class="owner-item-actions">` +
        `    <button type="button" class="toggle-btn ${item.available ? 'is-on' : 'is-off'}" data-action="toggle">${item.available ? 'AVAILABLE' : '86\'D TODAY'}</button>` +
        `    <button type="button" class="filter-pill" data-action="edit">Edit</button>` +
        `    <button type="button" class="filter-pill owner-danger-btn" data-action="delete">Delete</button>` +
        `  </div>` +
        `</div>`
      );
    }


    function editorRow(item) {
      const id = esc(item.id);
      return (
        `<div class="owner-row owner-menu-row is-editing" data-item-id="${id}">` +
        `  <div class="owner-item-editor form-grid">` +
        `    <div class="field"><label for="ed-${id}-name">Name</label><input id="ed-${id}-name" type="text" data-field="name" maxlength="80" required value="${esc(item.name)}"></div>` +
        `    <div class="field"><label for="ed-${id}-price">Price ($)</label><input id="ed-${id}-price" type="number" data-field="price" min="0" max="999" step="0.01" required value="${esc(item.price)}"></div>` +
        `    <div class="field"><label for="ed-${id}-category">Category</label><select id="ed-${id}-category" data-field="category">${catOptions(item.category)}</select></div>` +
        `    <div class="field field-full"><label for="ed-${id}-desc">Description</label><textarea id="ed-${id}-desc" data-field="desc" rows="2" maxlength="240">${esc(item.desc)}</textarea></div>` +
        `  </div>` +
        `  <div class="owner-item-actions">` +
        `    <button type="button" class="toggle-btn ${item.available ? 'is-on' : 'is-off'}" data-action="toggle">${item.available ? 'AVAILABLE' : '86\'D TODAY'}</button>` +
        `    <button type="button" class="btn btn-primary btn-small" data-action="done">Save &amp; Close</button>` +
        `    <button type="button" class="filter-pill owner-danger-btn" data-action="delete">Delete</button>` +
        `  </div>` +

        `</div>`
      );
    }

    function renderMenuPanel() {
      if (!menuList) return;
      const state = Store.getState();
      const countEl = document.getElementById('owner-menu-count');
      if (countEl) {
        countEl.textContent = `${state.menu.length} items · ${state.menu.filter((m) => !m.available).length} 86'd`;
      }
      if (editingId && !state.menu.some((m) => m.id === editingId)) editingId = null;
      menuList.innerHTML = state.menu.length
        ? state.menu.map((item) => (item.id === editingId ? editorRow(item) : displayRow(item))).join('')
        : '<p class="muted" style="margin:0;">No menu items — add one above or click Reset Default Menu.</p>';
      if (editingId) {

        const first = menuList.querySelector('.is-editing [data-field="name"]');
        if (first) first.focus();
      }
    }

    function saveRow(row) {
      const id = row.getAttribute('data-item-id');
      const patch = {};
      row.querySelectorAll('[data-field]').forEach((el) => { patch[el.getAttribute('data-field')] = el.value; });
      try {
        Store.updateMenuItem(id, patch);
        return true;
      } catch (err) {
        flash(err.message, 'error');
        return false;
      }

    }

    if (menuList) {
      menuList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const row = btn.closest('[data-item-id]');
        const id = row && row.getAttribute('data-item-id');
        if (!id) return;
        const action = btn.getAttribute('data-action');

        if (action === 'toggle') {
          if (row.classList.contains('is-editing') && !saveRow(row)) return;
          Store.toggleMenuItem(id);
          renderMenuPanel();
        } else if (action === 'edit') {

          editingId = id;
          renderMenuPanel();
        } else if (action === 'done') {
          if (saveRow(row)) {
            editingId = null;
            renderMenuPanel();
            flash('Saved — live on the Menu page.');
          }
        } else if (action === 'delete') {
          const item = Store.getState().menu.find((m) => m.id === id);
          const name = item ? item.name : 'this item';
          if (!window.confirm(`Delete "${name}" from the menu?\n\nThis can't be undone (Reset Default Menu restores the original 30 items).`)) return;
          Store.deleteMenuItem(id);
          if (editingId === id) editingId = null;
          renderMenuPanel();
          flash(`Deleted "${name}".`);

        }
      });

      menuList.addEventListener('change', (e) => {
        const input = e.target.closest('[data-field]');
        if (!input) return;
        const row = input.closest('[data-item-id]');
        try {
          Store.updateMenuItem(row.getAttribute('data-item-id'), { [input.getAttribute('data-field')]: input.value });
          input.classList.remove('is-invalid');
          flash('Saved.');
        } catch (err) {
          input.classList.add('is-invalid');
          flash(err.message, 'error');
        }
      });


      menuList.addEventListener('keydown', (e) => {
        const row = e.target.closest('.is-editing');
        if (!row) return;
        if (e.key === 'Escape' || (e.key === 'Enter' && e.target.matches('input[data-field]'))) {
          e.preventDefault();
          const done = row.querySelector('[data-action="done"]');
          if (done) done.click();
        }
      });
    }

    if (addForm) {
      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(addForm);

        try {
          const item = Store.addMenuItem({
            name: fd.get('name'),
            price: fd.get('price'),
            desc: fd.get('desc'),
            category: fd.get('category'),
            available: fd.get('availability') !== '86'
          });
          addForm.reset();
          renderMenuPanel();
          flash(`Added "${item.name}" to ${catLabel(item.category)}.`);
        } catch (err) {
          flash(err.message, 'error');
        }
      });
    }


    function renderHoursPanel() {
      const hoursList = document.getElementById('owner-hours-list');
      if (!hoursList) return;
      const state = Store.getState();
      hoursList.innerHTML = state.hours.map((h) => (
        `<div class="owner-row">` +
        `  <strong style="min-width:105px;color:var(--driftwood);">${esc(h.day)}</strong>` +
        `  <div class="hours-edit-inputs">` +
        `    <input type="text" value="${esc(h.open)}" data-hour-open="${esc(h.day)}" aria-label="${esc(h.day)} open time">` +
        `    <span class="muted">to</span>` +
        `    <input type="text" value="${esc(h.close)}" data-hour-close="${esc(h.day)}" aria-label="${esc(h.day)} close time">` +
        `    <button type="button" class="toggle-btn ${h.isOpen ? 'is-on' : 'is-off'}" data-hour-toggle="${esc(h.day)}">${h.isOpen ? 'OPEN' : 'CLOSED'}</button>` +
        `  </div>` +
        `</div>`
      )).join('');


      hoursList.querySelectorAll('[data-hour-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const d = btn.getAttribute('data-hour-toggle');
          const cur = Store.getState().hours.find((x) => x.day === d);
          if (cur) Store.updateDayHours(d, { isOpen: !cur.isOpen });
          renderHoursPanel();
        });
      });
      hoursList.querySelectorAll('[data-hour-open]').forEach((inp) => {
        inp.addEventListener('change', () => Store.updateDayHours(inp.getAttribute('data-hour-open'), { open: inp.value.trim().slice(0, 20) }));
      });
      hoursList.querySelectorAll('[data-hour-close]').forEach((inp) => {
        inp.addEventListener('change', () => Store.updateDayHours(inp.getAttribute('data-hour-close'), { close: inp.value.trim().slice(0, 20) }));
      });
    }


    function renderEarnersPanel() {
      const earnersList = document.getElementById('owner-earners-list');
      if (!earnersList) return;
      const sorted = [...Store.getState().earners].sort((a, b) => b.points - a.points);
      earnersList.innerHTML = sorted.map((u, idx) => {
        const l = Store.calcLoyalty(u.points);
        return (
          `<div class="owner-row">` +
          `  <div>` +
          `    <span style="font-family:var(--font-mono);color:var(--brass-bright);margin-right:10px;">#${idx + 1}</span>` +
          `    <strong style="color:var(--driftwood);">${esc(u.name)}</strong>` +
          `    <span class="muted" style="font-size:0.8rem;display:block;margin-left:28px;">${esc(u.email)} · ${u.visits} visits · $${u.spent} spent</span>` +
          `  </div>` +
          `  <div style="text-align:right;font-family:var(--font-mono);">` +
          `    <strong style="color:var(--seafoam);display:block;font-size:1rem;">${l.pts} pts</strong>` +

          `    <span style="font-size:0.74rem;color:var(--brass-bright);">$${l.creditDollars} redeemable credit</span>` +
          `  </div>` +
          `</div>`
        );
      }).join('');
    }

    function localReservationDays() {
      const groups = {};
      Store.getState().appointments.forEach((a) => {
        (groups[a.date] = groups[a.date] || []).push({
          confirmationCode: a.code,
          time: a.time,
          guestName: a.name,
          guestEmail: a.email,
          guestPhone: a.phone,

          partySize: parseInt(a.guests, 10) || null,
          seatingArea: a.seating,
          notes: a.notes,
          status: a.status
        });
      });
      const order = Store.SLOT_TIMES;
      return Object.keys(groups).sort().map((date) => {
        const reservations = groups[date].sort((x, y) => order.indexOf(x.time) - order.indexOf(y.time));
        return {
          date,
          dayName: dayNameFor(date),
          count: reservations.length,
          covers: reservations.reduce((sum, r) => sum + (r.partySize || 0), 0),
          reservations
        };

      });
    }

    function renderReservationDays(days) {
      if (!resList) return;
      if (!days.length) {
        resList.innerHTML = '<p class="muted" style="margin:0;">No upcoming reservations on the books yet.</p>';
        return;
      }
      resList.innerHTML = days.map((day) => (
        `<section class="owner-res-day">` +
        `  <div class="owner-res-day-head">` +
        `    <h3>${esc(day.dayName)} · ${esc(day.date)}</h3>` +
        `    <span class="owner-res-day-meta">${day.count} booking${day.count === 1 ? '' : 's'} · ${day.covers} guests</span>` +
        `  </div>` +
        `  <div class="owner-res-list">` +

        day.reservations.map((r) => (
          `<div class="owner-res-card">` +
          `  <span class="owner-res-time">${esc(r.time)}</span>` +
          `  <div>` +
          `    <strong style="color:var(--driftwood);">${esc(r.guestName)}</strong>` +
          `    <span class="owner-res-meta">Party of ${r.partySize || '?'} · ${esc(r.seatingArea)}</span>` +
          (r.guestEmail || r.guestPhone ? `    <span class="owner-res-meta">${esc(r.guestEmail || '')}${r.guestEmail && r.guestPhone ? ' · ' : ''}${esc(r.guestPhone || '')}</span>` : '') +
          (r.notes ? `    <span class="owner-res-meta owner-res-notes">“${esc(r.notes)}”</span>` : '') +
          `  </div>` +
          `  <span class="owner-res-code">${esc(r.confirmationCode)}</span>` +
          `</div>`
        )).join('') +
        `  </div>` +
        `</section>`
      )).join('');
    }


    async function loadOwnerReservations() {
      if (!resList) return;
      if (resStatus) resStatus.textContent = 'Loading reservations…';
      try {
        const { res, data } = await fetchJson('/api/owner/reservations', {
          headers: Auth.getOwnerAuthHeaders(),
          credentials: 'same-origin',
          cache: 'no-store'
        });
        if (!res.ok || !data || !Array.isArray(data.days)) throw new Error((data && data.error) || 'HTTP ' + res.status);
        renderReservationDays(data.days);
        if (resStatus) {
          resStatus.textContent = data.masked
            ? `Live from D1 · ${data.total} booking(s) · guest contact details hidden — sign in with Google or email as ${OWNER_EMAIL} to see them.`
            : `Live from D1 · ${data.total} booking(s) · updated ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

        }
      } catch {
        renderReservationDays(localReservationDays());
        if (resStatus) resStatus.textContent = 'Booking API unavailable — showing bookings saved on this device (demo data).';
      }
    }

    function renderOwnerPanels() {
      renderMenuPanel();
      renderHoursPanel();
      renderEarnersPanel();
    }

    function refreshOwnerAuth() {
      const owner = Auth.getOwner();
      if (!owner) {

        ownerGate.style.display = 'block';
        ownerWorkspace.style.display = 'none';
      } else {
        showOwnerErr('');
        ownerGate.style.display = 'none';
        ownerWorkspace.style.display = 'block';
        document.getElementById('owner-identity').textContent =
          `${owner.name} · ${owner.email}` + (PROVIDER_LABEL[owner.provider] || ' (Demo)');
        renderOwnerPanels();
        const activeTab = document.querySelector('[data-owner-tab].is-active');
        if (activeTab && activeTab.getAttribute('data-owner-tab') === 'reservations') loadOwnerReservations();
      }
    }

    Auth.initGoogleButton('google-owner-btn', 'owner', refreshOwnerAuth, showOwnerErr);
    wirePasswordAuth('owner', refreshOwnerAuth, showOwnerErr);


    document.getElementById('demo-owner-signin-btn')?.addEventListener('click', () => {
      Auth.signInDemoOwner();
      refreshOwnerAuth();
    });

    document.getElementById('owner-signout-btn')?.addEventListener('click', () => {
      Auth.signOutOwner();
      editingId = null;
      refreshOwnerAuth();
    });

    document.getElementById('owner-reset-menu-btn')?.addEventListener('click', () => {
      Store.resetAllMenuAvailable();
      renderMenuPanel();
      flash('All items marked AVAILABLE.');

    });

    document.getElementById('owner-reset-default-menu-btn')?.addEventListener('click', () => {
      if (!window.confirm('Restore the original 30-item default menu?\n\nThis removes every added item and undoes all edits and 86\'d marks.')) return;
      Store.resetDefaultMenu();
      editingId = null;
      renderMenuPanel();
      flash('Default menu restored.');
    });

    document.getElementById('owner-bonus-demo-btn')?.addEventListener('click', () => {
      Store.awardPoints('alex.rivera@example.com', 50, true);
      renderEarnersPanel();
    });

    document.getElementById('owner-res-refresh-btn')?.addEventListener('click', loadOwnerReservations);


    document.querySelectorAll('[data-owner-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.getAttribute('data-owner-tab');
        document.querySelectorAll('[data-owner-tab]').forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-selected', 'false');
        });
        tabBtn.classList.add('is-active');
        tabBtn.setAttribute('aria-selected', 'true');
        document.querySelectorAll('[data-owner-panel]').forEach((p) => {
          p.style.display = p.getAttribute('data-owner-panel') === target ? 'block' : 'none';
        });
        if (target === 'reservations') loadOwnerReservations();
      });
    });


    refreshOwnerAuth();
    Auth.restoreSession('owner').then(refreshOwnerAuth);
  }
})();
