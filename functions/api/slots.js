// GET /api/slots — upcoming 7-day availability from D1, auto-seeding missing dates
const SLOT_TIMES = ['11:30 AM', '12:30 PM', '1:30 PM', '5:00 PM', '6:00 PM', '7:00 PM', '8:00 PM'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function todayParts(tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'

  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

function upcomingWeek(tz) {
  const { y, m, d } = todayParts(tz);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    const dow = dt.getUTCDay();
    return {
      iso: dt.toISOString().slice(0, 10),
      dayName: DAY_NAMES[dow],
      shortDay: SHORT_DAYS[dow],
      label: `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`,
      isDoubleDay: dow === 2 || dow === 3

    };
  });
}

function clampInt(value, fallback, min, max) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export async function onRequestGet(context) {
  const { env } = context;
  if (!env.DB) return json({ error: 'D1 binding "DB" is not configured.' }, 503);

  const tz = env.RESTAURANT_TZ || 'America/New_York';
  const tablesPerSlot = clampInt(env.DEFAULT_TABLES_PER_SLOT, 6, 1, 50);
  const week = upcomingWeek(tz);

  const first = week[0].iso;
  const last = week[week.length - 1].iso;

  try {
    const counts = await env.DB
      .prepare('SELECT slot_date, COUNT(*) AS n FROM slot_inventory WHERE slot_date BETWEEN ? AND ? GROUP BY slot_date')
      .bind(first, last)
      .all();
    const have = new Map((counts.results || []).map((r) => [r.slot_date, Number(r.n)]));

    const insert = env.DB.prepare(
      'INSERT OR IGNORE INTO slot_inventory (slot_date, slot_time, seats_left, is_double_day) VALUES (?, ?, ?, ?)'
    );
    const seed = [];
    for (const day of week) {
      if ((have.get(day.iso) || 0) < SLOT_TIMES.length) {

        for (const time of SLOT_TIMES) seed.push(insert.bind(day.iso, time, tablesPerSlot, day.isDoubleDay ? 1 : 0));
      }
    }
    if (seed.length) await env.DB.batch(seed);

    const { results } = await env.DB
      .prepare('SELECT slot_date, slot_time, seats_left FROM slot_inventory WHERE slot_date BETWEEN ? AND ?')
      .bind(first, last)
      .all();

    const seats = new Map((results || []).map((r) => [`${r.slot_date}|${r.slot_time}`, Number(r.seats_left)]));
    const days = week.map((day) => ({
      ...day,
      slots: SLOT_TIMES.map((time) => ({ time, seatsLeft: seats.get(`${day.iso}|${time}`) ?? 0 }))
    }));


    return json({ source: 'd1', timezone: tz, days });
  } catch (err) {
    console.error('GET /api/slots failed:', err);
    return json({ error: 'Could not load availability.' }, 500);
  }
}
