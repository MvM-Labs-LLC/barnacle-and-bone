// POST /api/reservations — atomic seat decrement + insert, optional Resend notification
const SLOT_TIMES = ['11:30 AM', '12:30 PM', '1:30 PM', '5:00 PM', '6:00 PM', '7:00 PM', '8:00 PM'];
const SEATING = [
  'Dockside Pilings Deck (Open Air)',
  'Zinc Raw Bar Counter',
  'Sheltered Boat-House (Indoor)',
  'First Available'
];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars, no 0/O/1/I

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}


function clean(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

function bookableDates(tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const y = get('year');
  const m = get('month');
  const d = get('day');
  return new Set(Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10)));
}


function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'BB-' + Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function validate(body, dates) {
  const data = {
    date: clean(body.date, 10),
    time: clean(body.time, 10),
    name: clean(body.name, 100),
    email: clean(body.email, 254).toLowerCase(),
    phone: clean(body.phone, 30),
    partySize: parseInt(body.partySize, 10),
    seating: clean(body.seating, 80) || 'First Available',
    notes: clean(body.notes, 500)
  };

  const errors = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !dates.has(data.date)) errors.push('Pick a date within the next 7 days.');
  if (!SLOT_TIMES.includes(data.time)) errors.push('Pick one of the listed time slots.');
  if (data.name.length < 2) errors.push('Enter your full name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.push('Enter a valid email address.');
  if (data.phone.replace(/\D/g, '').length < 7) errors.push('Enter a valid phone number.');
  if (!Number.isInteger(data.partySize) || data.partySize < 1 || data.partySize > 20) errors.push('Party size must be between 1 and 20.');
  if (!SEATING.includes(data.seating)) errors.push('Pick a seating preference from the list.');
  return { data, errors };
}

async function sendNotification(env, r) {
  if (!env.RESEND_API_KEY) return 'pending_provider';
  const text = [
    `New reservation ${r.confirmationCode}`,
    '',

    `Guest: ${r.guestName}`,
    `Email: ${r.guestEmail}`,
    `Phone: ${r.guestPhone}`,
    `Date & time: ${r.date} at ${r.time}`,
    `Party size: ${r.partySize}`,
    `Seating: ${r.seatingArea}`,
    `Notes: ${r.notes || 'None'}`,
    '',
    'Booked via barnacle-and-bone.pages.dev'
  ].join('\n');

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,

        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: env.RESEND_FROM || 'Barnacle & Bone Reservations <onboarding@resend.dev>',
        to: [env.NOTIFY_EMAIL || 'bbones.reservations@gmail.com'],
        reply_to: r.guestEmail,
        subject: `New reservation ${r.confirmationCode} — ${r.guestName}, ${r.date} ${r.time}`,
        text
      })
    });
    if (!res.ok) {
      console.error('Resend error', res.status, await res.text().catch(() => ''));
      return 'failed';
    }
    return 'sent';
  } catch (err) {

    console.error('Resend request failed:', err);
    return 'failed';
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: 'Booking system is not configured.' }, 503);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Send the booking as JSON.' }, 400);
  }


  const { data, errors } = validate(body || {}, bookableDates(env.RESTAURANT_TZ || 'America/New_York'));
  if (errors.length) return json({ error: errors.join(' '), errors }, 400);

  // Atomic: only succeeds when a table is still free
  const upd = await env.DB
    .prepare('UPDATE slot_inventory SET seats_left = seats_left - 1 WHERE slot_date = ? AND slot_time = ? AND seats_left > 0')
    .bind(data.date, data.time)
    .run();

  if (!upd.meta || upd.meta.changes !== 1) {
    const row = await env.DB
      .prepare('SELECT seats_left FROM slot_inventory WHERE slot_date = ? AND slot_time = ?')
      .bind(data.date, data.time)
      .first();
    if (!row) return json({ error: 'That date and time is not open for online booking yet. Refresh availability and try again.' }, 400);
    return json({ error: 'That time slot is fully booked. Please pick another time.', code: 'SLOT_FULL' }, 409);

  }

  const reservation = {
    id: crypto.randomUUID(),
    confirmationCode: makeCode(),
    date: data.date,
    time: data.time,
    guestName: data.name,
    guestEmail: data.email,
    guestPhone: data.phone,
    partySize: data.partySize,
    seatingArea: data.seating,
    notes: data.notes,
    status: 'confirmed',
    createdAt: new Date().toISOString()
  };


  try {
    await env.DB
      .prepare(
        'INSERT INTO reservations (id, confirmation_code, slot_date, slot_time, guest_name, guest_email, guest_phone, party_size, seating_area, notes, status, created_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        reservation.id, reservation.confirmationCode, reservation.date, reservation.time,
        reservation.guestName, reservation.guestEmail, reservation.guestPhone, reservation.partySize,
        reservation.seatingArea, reservation.notes || null, reservation.status, reservation.createdAt
      )
      .run();
  } catch (err) {
    console.error('Reservation insert failed, releasing seat:', err);
    try {

      await env.DB
        .prepare('UPDATE slot_inventory SET seats_left = seats_left + 1 WHERE slot_date = ? AND slot_time = ?')
        .bind(data.date, data.time)
        .run();
    } catch (restoreErr) {
      console.error('Seat release failed:', restoreErr);
    }
    return json({ error: 'Your booking could not be saved. Please try again.' }, 500);
  }

  const emailStatus = await sendNotification(env, reservation);

  return json({
    ok: true,
    confirmationCode: reservation.confirmationCode,
    emailStatus,

    reservation: {
      confirmationCode: reservation.confirmationCode,
      date: reservation.date,
      time: reservation.time,
      partySize: reservation.partySize,
      seatingArea: reservation.seatingArea,
      status: reservation.status
    }
  }, 201);
}
