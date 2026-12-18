/* ==========================================================================
   Barnacle & Bone — Shared UI, Live Menu, Interactive Map, Calendar Slots,
   Loyalty Customer View & Owner Dashboard Controller
   ========================================================================== */
(function () {
  const Store = window.BarnacleStore;
  const Auth = window.BarnacleAuth;
  const EMAIL = (window.BARNACLE_CONFIG && window.BARNACLE_CONFIG.RESERVATIONS_EMAIL) || 'bbones.reservations@gmail.com';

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

  // 3. Dynamic Menu Page (menu.html) — synced live with Owner 86'd toggles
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
        return (
          `<div class="menu-category ${hidden ? 'is-hidden' : ''}" data-menu-category="${cat.id}">` +
          `  <div class="menu-cat-header"><h2>${cat.title}</h2><span class="menu-cat-note">${cat.note}</span></div>` +
          `  <div class="menu-items-grid">` +
          items.map((item) => {
            const tagsHtml = (item.tags || []).map((t) =>
              `<span class="tag ${t === 'BOAT' ? 'tag-boat' : ''}">${t}</span>`
            ).join('');
            const badge86 = !item.available ? '<span class="tag tag-86">86\'D TODAY</span>' : '';
            return (
              `<article class="menu-item ${item.available ? '' : 'is-86d'}">` +
              `  <div class="menu-item-head">` +
              `    <span class="menu-item-name">${item.name}</span>` +
              `    <span class="menu-item-price">$${item.price}</span>` +
              `  </div>` +
              `  <p class="menu-item-desc">${item.desc}</p>` +
              `  <div class="menu-tags">${badge86}${tagsHtml}</div>` +
              `</article>`
            );
          }).join('') +
          `  </div></div>`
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

    renderMenu();
  }

  // 4. Contact Page — Interactive Dockside Map, Live Hours & General Inquiry Form (contact.html)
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

  // Live Operating Hours on Contact Page
  const liveHoursList = document.getElementById('live-hours-list');
  if (liveHoursList && Store) {
    const state = Store.getState();
    liveHoursList.innerHTML = state.hours.map((h) => {
      const val = h.isOpen
        ? `${h.open} – ${h.close}`
        : '<span style="color:#ffb4a1;font-weight:700;">Closed Today</span>';
      return `<li><span class="info-label">${h.day}</span><span class="info-val">${val}</span></li>`;
    }).join('');
  }

  // General Inquiry Form on Contact Page (matches Reservations confirmation box + Email Dock Desk mailto)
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
        `General Inquiry (${code})\n` +
        `From: ${name} (${email})\n` +
        `Topic: ${topic}\n` +
        `Message:\n${msg}`
      );

      inquiryConfirm.innerHTML =
        `<div class="eyebrow" style="margin-bottom:8px;">Inquiry Routed to Dock Desk</div>` +
        `<div class="confirmation-code">${code}</div>` +
        `<p style="margin:10px 0 12px;color:var(--driftwood);">Thanks, <strong>${name}</strong> — your note regarding <strong>${topic}</strong> has been prepared for our dock desk at <strong>${EMAIL}</strong>.</p>` +
        `<p class="muted" style="font-size:0.88rem;margin:0 0 14px;">Click below to open your email client pre-addressed to <strong>${EMAIL}</strong>, or send another message.</p>` +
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

  // 5. Reservations Page — Sample Week Calendar, Slot Picker & Customer Loyalty View
  const weekStrip = document.getElementById('sample-week-strip');
  const slotsGrid = document.getElementById('sample-slots-grid');
  const calInput = document.getElementById('res-calendar-input');
  const hiddenDate = document.getElementById('res-date');
  const hiddenTime = document.getElementById('res-time');
  const dayLabel = document.getElementById('selected-day-label');

  if (weekStrip && slotsGrid && Store) {
    const sampleWeek = Store.getSampleWeek();
    let selectedIso = sampleWeek[0].iso;
    let selectedSlot = sampleWeek[0].slots[4].time; // 6:00 PM default

    if (calInput) {
      calInput.min = sampleWeek[0].iso;
      calInput.value = selectedIso;
    }

    function renderWeekAndSlots() {
      weekStrip.innerHTML = sampleWeek.map((d) => {
        const active = d.iso === selectedIso ? 'is-selected' : '';
        const bonus = d.isDoubleDay ? '<span class="d-bonus">2x PTS</span>' : '<span class="d-bonus" style="opacity:0.55;">1x</span>';
        return (
          `<button type="button" class="day-card-btn ${active}" data-day-iso="${d.iso}">` +
          `  <span class="d-short">${d.shortDay}</span>` +
          `  <span class="d-date">${d.label}</span>` +
          `  ${bonus}` +
          `</button>`
        );
      }).join('');

      weekStrip.querySelectorAll('[data-day-iso]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedIso = btn.getAttribute('data-day-iso');
          if (calInput) calInput.value = selectedIso;
          renderWeekAndSlots();
        });
      });

      const dayObj = sampleWeek.find((d) => d.iso === selectedIso) || {
        iso: selectedIso,
        dayName: new Date(selectedIso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }),
        label: selectedIso,
        isDoubleDay: [2, 3].includes(new Date(selectedIso + 'T12:00:00').getDay()),
        slots: sampleWeek[0].slots
      };

      if (dayLabel) {
        dayLabel.textContent = `${dayObj.dayName}, ${dayObj.label}` + (dayObj.isDoubleDay ? ' (2x Double Points Day!)' : '');
      }
      if (hiddenDate) hiddenDate.value = selectedIso;
      if (hiddenTime) hiddenTime.value = selectedSlot;

      slotsGrid.innerHTML = dayObj.slots.map((s) => {
        const sel = s.time === selectedSlot ? 'is-selected' : '';
        return (
          `<button type="button" class="slot-btn ${sel}" data-slot-time="${s.time}">` +
          `  <span>${s.time}</span>` +
          `  <span class="slot-seats">${s.seatsLeft} tables left</span>` +
          `</button>`
        );
      }).join('');

      slotsGrid.querySelectorAll('[data-slot-time]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedSlot = btn.getAttribute('data-slot-time');
          renderWeekAndSlots();
        });
      });
    }

    if (calInput) {
      calInput.addEventListener('change', () => {
        if (calInput.value) {
          selectedIso = calInput.value;
          renderWeekAndSlots();
        }
      });
    }

    renderWeekAndSlots();
  }

  // Reservation Form Submit
  const resForm = document.getElementById('reservation-form');
  const resConfirm = document.getElementById('reservation-confirmation');
  if (resForm && resConfirm && Store) {
    resForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(resForm);
      const name = String(data.get('name') || '').trim();
      const email = String(data.get('email') || '').trim();
      const phone = String(data.get('phone') || '').trim();
      const date = String(data.get('date') || '');
      const time = String(data.get('time') || '');
      const guests = String(data.get('guests') || '');
      const seating = String(data.get('seating') || '');
      const notes = String(data.get('notes') || '').trim();
      const code = 'BB-' + Math.floor(1000 + Math.random() * 9000);

      Store.addAppointment({
        code, name, email, phone, date,
        dayName: new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }),
        time, guests, seating, notes, status: 'Confirmed'
      });

      if (typeof renderCustomerView === 'function') renderCustomerView();

      const subject = encodeURIComponent(`Barnacle & Bone Reservation Request (${code}) — ${name}`);
      const body = encodeURIComponent(
        `Reservation Request (${code})\n` +
        `Guest: ${name} (${email}, ${phone})\n` +
        `Date & Time: ${date} at ${time}\n` +
        `Party Size: ${guests}\n` +
        `Seating: ${seating}\n` +
        `Notes: ${notes || 'None'}`
      );

      resConfirm.innerHTML =
        `<div class="eyebrow" style="margin-bottom:8px;">Table Reservation Logged</div>` +
        `<div class="confirmation-code">${code}</div>` +
        `<p style="margin:10px 0 12px;color:var(--driftwood);">Thanks, <strong>${name}</strong> — your table for <strong>${guests}</strong> on <strong>${date}</strong> at <strong>${time}</strong> (${seating}) is saved.</p>` +
        `<p class="muted" style="font-size:0.88rem;margin:0 0 14px;">Requests route to our dock desk at <strong>${EMAIL}</strong> and show immediately in your signed-in Customer Account.</p>` +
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
          resConfirm.classList.remove('is-visible');
        });
      }
    });
  }

  // Customer Sign-In & Loyalty View (reservations.html)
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
      earner = { name: customer.name, email: customer.email, points: 135, visits: 5, spent: 105 };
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
      a.email.toLowerCase() === customer.email.toLowerCase() || customer.provider === 'demo-google'
    ).slice(0, 5);

    apptList.innerHTML = myAppts.length
      ? myAppts.map((a) => (
          `<div class="appt-card">` +
          `  <div style="display:flex;justify-content:space-between;align-items:baseline;">` +
          `    <strong style="color:var(--brass-bright);">${a.date} · ${a.time}</strong>` +
          `    <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--seafoam);">${a.code}</span>` +
          `  </div>` +
          `  <span style="font-size:0.86rem;color:var(--driftwood);">${a.guests} · ${a.seating}</span>` +
          `</div>`
        )).join('')
      : '<p class="muted" style="font-size:0.86rem;margin:0;">No upcoming appointments yet — book one on the left!</p>';
  }

  if (document.getElementById('customer-signed-out') && Auth) {
    Auth.initGoogleButton('google-customer-btn', 'customer', renderCustomerView);

    const demoCustBtn = document.getElementById('demo-customer-signin-btn');
    if (demoCustBtn) {
      demoCustBtn.addEventListener('click', () => {
        Auth.signInDemoCustomer();
        renderCustomerView();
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
  }

  // 6. Owner Dashboard (owner.html)
  const ownerGate = document.getElementById('owner-auth-gate');
  const ownerWorkspace = document.getElementById('owner-workspace');
  if (ownerGate && ownerWorkspace && Auth && Store) {
    function renderOwnerPanels() {
      const state = Store.getState();

      // Panel 1: Menu Toggles
      const menuList = document.getElementById('owner-menu-list');
      if (menuList) {
        menuList.innerHTML = state.menu.map((item) => (
          `<div class="owner-row">` +
          `  <div>` +
          `    <strong style="color:var(--driftwood);">${item.name}</strong> ` +
          `    <span style="font-family:var(--font-mono);color:var(--brass-bright);margin-left:8px;">$${item.price}</span>` +
          `    <span class="muted" style="font-size:0.78rem;display:block;text-transform:uppercase;">${item.category}</span>` +
          `  </div>` +
          `  <button type="button" class="toggle-btn ${item.available ? 'is-on' : 'is-off'}" data-toggle-item="${item.id}">` +
          `    ${item.available ? 'AVAILABLE' : '86\'D TODAY'}` +
          `  </button>` +
          `</div>`
        )).join('');

        menuList.querySelectorAll('[data-toggle-item]').forEach((btn) => {
          btn.addEventListener('click', () => {
            Store.toggleMenuItem(btn.getAttribute('data-toggle-item'));
            renderOwnerPanels();
          });
        });
      }

      // Panel 2: Operating Hours
      const hoursList = document.getElementById('owner-hours-list');
      if (hoursList) {
        hoursList.innerHTML = state.hours.map((h) => (
          `<div class="owner-row">` +
          `  <strong style="min-width:105px;color:var(--driftwood);">${h.day}</strong>` +
          `  <div class="hours-edit-inputs">` +
          `    <input type="text" value="${h.open}" data-hour-open="${h.day}" aria-label="${h.day} open time">` +
          `    <span class="muted">to</span>` +
          `    <input type="text" value="${h.close}" data-hour-close="${h.day}" aria-label="${h.day} close time">` +
          `    <button type="button" class="toggle-btn ${h.isOpen ? 'is-on' : 'is-off'}" data-hour-toggle="${h.day}">` +
          `      ${h.isOpen ? 'OPEN' : 'CLOSED'}` +
          `    </button>` +
          `  </div>` +
          `</div>`
        )).join('');

        hoursList.querySelectorAll('[data-hour-toggle]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const d = btn.getAttribute('data-hour-toggle');
            const cur = Store.getState().hours.find((x) => x.day === d);
            if (cur) Store.updateDayHours(d, { isOpen: !cur.isOpen });
            renderOwnerPanels();
          });
        });
        hoursList.querySelectorAll('[data-hour-open]').forEach((inp) => {
          inp.addEventListener('change', () => Store.updateDayHours(inp.getAttribute('data-hour-open'), { open: inp.value }));
        });
        hoursList.querySelectorAll('[data-hour-close]').forEach((inp) => {
          inp.addEventListener('change', () => Store.updateDayHours(inp.getAttribute('data-hour-close'), { close: inp.value }));
        });
      }

      // Panel 3: Top Loyalty Earners
      const earnersList = document.getElementById('owner-earners-list');
      if (earnersList) {
        const sorted = [...state.earners].sort((a, b) => b.points - a.points);
        earnersList.innerHTML = sorted.map((u, idx) => {
          const l = Store.calcLoyalty(u.points);
          return (
            `<div class="owner-row">` +
            `  <div>` +
            `    <span style="font-family:var(--font-mono);color:var(--brass-bright);margin-right:10px;">#${idx + 1}</span>` +
            `    <strong style="color:var(--driftwood);">${u.name}</strong>` +
            `    <span class="muted" style="font-size:0.8rem;display:block;margin-left:28px;">${u.email} · ${u.visits} visits · $${u.spent} spent</span>` +
            `  </div>` +
            `  <div style="text-align:right;font-family:var(--font-mono);">` +
            `    <strong style="color:var(--seafoam);display:block;font-size:1rem;">${l.pts} pts</strong>` +
            `    <span style="font-size:0.74rem;color:var(--brass-bright);">$${l.creditDollars} redeemable credit</span>` +
            `  </div>` +
            `</div>`
          );
        }).join('');
      }
    }

    function refreshOwnerAuth() {
      const owner = Auth.getOwner();
      if (!owner) {
        ownerGate.style.display = 'block';
        ownerWorkspace.style.display = 'none';
      } else {
        ownerGate.style.display = 'none';
        ownerWorkspace.style.display = 'block';
        document.getElementById('owner-identity').textContent = `${owner.name} · ${owner.email}`;
        renderOwnerPanels();
      }
    }

    Auth.initGoogleButton('google-owner-btn', 'owner', refreshOwnerAuth);

    document.getElementById('demo-owner-signin-btn')?.addEventListener('click', () => {
      Auth.signInDemoOwner();
      refreshOwnerAuth();
    });

    document.getElementById('owner-signout-btn')?.addEventListener('click', () => {
      Auth.signOutOwner();
      refreshOwnerAuth();
    });

    document.getElementById('owner-reset-menu-btn')?.addEventListener('click', () => {
      Store.resetAllMenuAvailable();
      renderOwnerPanels();
    });

    document.getElementById('owner-bonus-demo-btn')?.addEventListener('click', () => {
      Store.awardPoints('alex.rivera@example.com', 50, true);
      renderOwnerPanels();
    });

    document.querySelectorAll('[data-owner-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.getAttribute('data-owner-tab');
        document.querySelectorAll('[data-owner-tab]').forEach((b) => b.classList.remove('is-active'));
        tabBtn.classList.add('is-active');
        document.querySelectorAll('[data-owner-panel]').forEach((p) => {
          p.style.display = p.getAttribute('data-owner-panel') === target ? 'block' : 'none';
        });
      });
    });

    refreshOwnerAuth();
  }
})();
