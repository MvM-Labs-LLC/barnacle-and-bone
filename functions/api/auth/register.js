// POST /api/auth/register — customer sign-up, or one-time owner bootstrap
// Body: { name, email, password, role: 'customer' | 'owner', setupToken? }
import {
  json, readJson, sameOrigin, ownerEmail, normalizeEmail, isEmail, cleanText, passwordIssues,
  hashPassword, safeEqualText, createSession, sessionCookie, publicUser
} from '../../_shared/auth.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site request blocked.' }, 403);
  if (!env.DB) return json({ error: 'Sign-up is not configured yet.' }, 503);

  const body = await readJson(request);
  const role = body.role === 'owner' ? 'owner' : 'customer';
  const name = cleanText(body.name, 80);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';


  const errors = [];
  if (name.length < 2) errors.push('Enter your name.');
  if (!isEmail(email)) errors.push('Enter a valid email address.');
  const issues = passwordIssues(password);
  if (issues.length) errors.push('Password needs ' + issues.join(', ') + '.');
  if (errors.length) return json({ error: errors.join(' '), errors }, 400);

  if (role === 'owner') {
    if (!env.OWNER_SETUP_TOKEN) {
      return json({ error: 'Owner setup is disabled. Set the OWNER_SETUP_TOKEN secret to enable first-time setup.' }, 403);
    }
    if (email !== ownerEmail(env)) {
      return json({ error: `Only ${ownerEmail(env)} can be registered as the owner.` }, 403);
    }
    if (!(await safeEqualText(String(body.setupToken || ''), env.OWNER_SETUP_TOKEN))) {

      return json({ error: 'Invalid owner setup token.' }, 403);
    }
    const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner'").first();
    if (existing && existing.n > 0) {
      return json({ error: 'The owner login already exists. Sign in, or use Forgot password.' }, 409);
    }
  }

  const { hash, salt } = await hashPassword(password);
  const user = { id: crypto.randomUUID(), email, name, role };

  try {
    await env.DB
      .prepare('INSERT INTO users (id, email, role, name, password_hash, password_salt, failed_attempts, locked_until) VALUES (?, ?, ?, ?, ?, ?, 0, NULL)')
      .bind(user.id, user.email, user.role, user.name, hash, salt)
      .run();

  } catch (err) {
    if (String(err && err.message).includes('UNIQUE')) {
      return json({ error: 'An account with this email already exists. Sign in or reset your password.' }, 409);
    }
    console.error('Register insert failed:', err);
    return json({ error: 'Could not create the account. Please try again.' }, 500);
  }

  const session = await createSession(env, user);
  return json(
    { ok: true, user: publicUser(user, session.expiresAt) },
    201,
    { 'Set-Cookie': sessionCookie(role, session.token, session.maxAge) }
  );
}
