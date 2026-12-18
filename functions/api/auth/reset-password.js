// POST /api/auth/reset-password — { token, password }
// Single-use token; success revokes every session for that user and clears any lock.
import {
  json, readJson, sameOrigin, isValidToken, passwordIssues, sha256Hex, hashPassword
} from '../../_shared/auth.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site request blocked.' }, 403);
  if (!env.DB) return json({ error: 'Password reset is not configured yet.' }, 503);

  const body = await readJson(request);
  const token = typeof body.token === 'string' ? body.token : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidToken(token)) return json({ error: 'This reset link is invalid or has expired. Request a new one.' }, 400);
  const issues = passwordIssues(password);

  if (issues.length) return json({ error: 'Password needs ' + issues.join(', ') + '.' }, 400);

  // Claim the token atomically so it can only ever be used once.
  const claim = await env.DB
    .prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ? AND used = 0 AND expires_at > ? RETURNING user_id')
    .bind(await sha256Hex(token), Date.now())
    .first();
  if (!claim) return json({ error: 'This reset link is invalid or has expired. Request a new one.' }, 400);

  const { hash, salt } = await hashPassword(password);
  await env.DB.batch([
    env.DB
      .prepare('UPDATE users SET password_hash = ?, password_salt = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?')
      .bind(hash, salt, claim.user_id),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(claim.user_id),
    env.DB.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').bind(claim.user_id)

  ]);

  const user = await env.DB.prepare('SELECT role FROM users WHERE id = ?').bind(claim.user_id).first();
  return json({ ok: true, role: user ? user.role : null, message: 'Password updated. Sign in with your new password.' });
}
