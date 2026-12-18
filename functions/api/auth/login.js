// POST /api/auth/login — { email, password, role }
// 5 consecutive failures per email/role => 15-minute lock (HTTP 429 + unlock time).
import {
  json, readJson, sameOrigin, ROLES, normalizeEmail, verifyPassword, dummyVerify,
  createSession, sessionCookie, publicUser, MAX_FAILED_ATTEMPTS, LOCK_MS
} from '../../_shared/auth.js';

const GENERIC_FAILURE = 'Incorrect email or password.';

function lockedResponse(lockedUntil, now) {
  const retryAfter = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
  const iso = new Date(lockedUntil).toISOString();
  return json(
    {
      error: `Too many failed attempts. This account is locked until ${iso}.`,
      lockedUntil: iso,

      retryAfterSeconds: retryAfter
    },
    429,
    { 'Retry-After': String(retryAfter) }
  );
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site request blocked.' }, 403);
  if (!env.DB) return json({ error: 'Sign-in is not configured yet.' }, 503);

  const body = await readJson(request);
  const role = body.role;
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!ROLES.includes(role) || !email || !password || password.length > 128) {

    return json({ error: 'Enter your email and password.' }, 400);
  }

  const now = Date.now();
  const user = await env.DB
    .prepare('SELECT id, email, name, role, password_hash, password_salt, failed_attempts, locked_until FROM users WHERE email = ? AND role = ?')
    .bind(email, role)
    .first();

  if (!user) {
    await dummyVerify(password);
    return json({ error: GENERIC_FAILURE }, 401);
  }

  if (user.locked_until && user.locked_until > now) return lockedResponse(user.locked_until, now);


  // An expired lock starts a fresh run of attempts.
  if (user.locked_until) {
    await env.DB.prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?').bind(user.id).run();
  }

  const valid = await verifyPassword(password, user.password_hash, user.password_salt);
  if (!valid) {
    const row = await env.DB
      .prepare(
        'UPDATE users SET failed_attempts = failed_attempts + 1, ' +
        'locked_until = CASE WHEN failed_attempts + 1 >= ? THEN ? ELSE NULL END ' +
        'WHERE id = ? RETURNING failed_attempts, locked_until'
      )
      .bind(MAX_FAILED_ATTEMPTS, now + LOCK_MS, user.id)
      .first();
    if (row && row.locked_until) return lockedResponse(row.locked_until, now);

    return json({ error: GENERIC_FAILURE }, 401);
  }

  await env.DB.batch([
    env.DB.prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND expires_at <= ?').bind(user.id, now)
  ]);

  const session = await createSession(env, user);
  return json(
    { ok: true, user: publicUser(user, session.expiresAt) },
    200,
    { 'Set-Cookie': sessionCookie(user.role, session.token, session.maxAge) }
  );
}
