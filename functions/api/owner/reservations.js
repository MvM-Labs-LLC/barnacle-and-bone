// GET /api/owner/reservations — booked reservations grouped by slot_date.
// Full guest contact details require either an owner email/password session cookie
// or a verified Google ID token for OWNER_EMAIL (Authorization: Bearer <id_token>).
// Otherwise (e.g. demo sign-in) guest PII is masked.
import { getSessionUser } from '../../_shared/auth.js';

const SLOT_TIMES = ['11:30 AM', '12:30 PM', '1:30 PM', '5:00 PM', '6:00 PM', '7:00 PM', '8:00 PM'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}


function todayIso(tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

async function isVerifiedGoogleOwner(request, env) {
  const match = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!match || !env.GOOGLE_CLIENT_ID) return false;

  try {
    const res = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(match[1]));
    if (!res.ok) return false;
    const info = await res.json();
    const owner = String(env.OWNER_EMAIL || 'bbones.reservations@gmail.com').toLowerCase();
    return info.aud === env.GOOGLE_CLIENT_ID &&
      String(info.email || '').toLowerCase() === owner &&
      (info.email_verified === 'true' || info.email_verified === true) &&
      Number(info.exp) * 1000 > Date.now();
  } catch {
    return false;
  }
}

function maskName(name) {
  const parts = String(name || '').trim().split(/\s+/);

  return parts[0] + (parts[1] ? ` ${parts[1][0]}.` : '');
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: 'D1 binding "DB" is not configured.' }, 503);

  const url = new URL(request.url);
  const tz = env.RESTAURANT_TZ || 'America/New_York';
  const fromParam = url.searchParams.get('from') || '';
  const from = /^\d{4}-\d{2}-\d{2}$/.test(fromParam) ? fromParam : todayIso(tz);
  const days = Math.min(60, Math.max(1, parseInt(url.searchParams.get('days'), 10) || 14));
  const to = addDays(from, days - 1);

  let verified = false;
  try {

    verified = !!(await getSessionUser(request, env, 'owner')) || await isVerifiedGoogleOwner(request, env);
  } catch (err) {
    console.error('Owner verification failed:', err);
  }

  try {
    const { results } = await env.DB
      .prepare(
        'SELECT confirmation_code, slot_date, slot_time, guest_name, guest_email, guest_phone, party_size, seating_area, notes, status, created_at ' +
        "FROM reservations WHERE status = 'confirmed' AND slot_date BETWEEN ? AND ? ORDER BY slot_date, created_at"
      )
      .bind(from, to)
      .all();

    const groups = new Map();
    for (const r of results || []) {

      if (!groups.has(r.slot_date)) groups.set(r.slot_date, []);
      groups.get(r.slot_date).push({
        confirmationCode: r.confirmation_code,
        time: r.slot_time,
        guestName: verified ? r.guest_name : maskName(r.guest_name),
        guestEmail: verified ? r.guest_email : null,
        guestPhone: verified ? r.guest_phone : null,
        partySize: r.party_size,
        seatingArea: r.seating_area,
        notes: verified ? r.notes : null,
        status: r.status,
        createdAt: r.created_at
      });
    }

    const dayList = [...groups.keys()].sort().map((date) => {

      const reservations = groups.get(date).sort((a, b) => SLOT_TIMES.indexOf(a.time) - SLOT_TIMES.indexOf(b.time));
      const dow = new Date(date + 'T12:00:00Z').getUTCDay();
      return {
        date,
        dayName: DAY_NAMES[dow],
        isDoubleDay: dow === 2 || dow === 3,
        count: reservations.length,
        covers: reservations.reduce((sum, r) => sum + (Number(r.partySize) || 0), 0),
        reservations
      };
    });

    return json({ from, to, masked: !verified, total: (results || []).length, days: dayList });
  } catch (err) {
    console.error('GET /api/owner/reservations failed:', err);
    return json({ error: 'Could not load reservations.' }, 500);

  }
}
