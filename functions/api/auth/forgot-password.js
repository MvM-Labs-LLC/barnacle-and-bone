// POST /api/auth/forgot-password — { email, role }
// Always answers the same way (no account enumeration); the lookup and email run in the background.
// Owner reset links go to OWNER_EMAIL (bbones.reservations@gmail.com); customer links go to the customer.
import {
  json, readJson, sameOrigin, ROLES, normalizeEmail, isEmail, ownerEmail, randomToken, sha256Hex,
  siteOrigin, sendEmail, RESET_TTL_MS
} from '../../_shared/auth.js';

const GENERIC = { ok: true, message: 'If an account exists for that email, a reset link is on its way. It expires in 30 minutes.' };

async function issueReset(request, env, email, role) {
  const user = await env.DB.prepare('SELECT id, email, name FROM users WHERE email = ? AND role = ?').bind(email, role).first();
  if (!user) return;

  const now = Date.now();
  const recent = await env.DB

    .prepare('SELECT COUNT(*) AS n FROM password_resets WHERE user_id = ? AND created_at > ?')
    .bind(user.id, now - 60 * 1000)
    .first();
  if (recent && recent.n > 0) return; // at most one email per minute per account

  const token = randomToken(32);
  await env.DB.batch([
    env.DB.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').bind(user.id),
    env.DB
      .prepare('INSERT INTO password_resets (token_hash, user_id, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)')
      .bind(await sha256Hex(token), user.id, now + RESET_TTL_MS, now)
  ]);

  const page = role === 'owner' ? 'owner' : 'account';
  const link = `${siteOrigin(request, env)}/${page}#reset=${token}&role=${role}`;
  const to = role === 'owner' ? ownerEmail(env) : user.email;

  const status = await sendEmail(env, {
    to,
    subject: `Reset your Barnacle & Bone ${role === 'owner' ? 'owner ' : ''}password`,
    text: [
      `Hi ${user.name},`,
      '',
      `Someone (hopefully you) asked to reset the ${role} password for ${user.email} on Barnacle & Bone.`,
      '',
      'Reset link (single use, valid for 30 minutes):',
      link,
      '',
      "If you didn't ask for this, ignore this email. Your password stays the same."
    ].join('\n')
  });
  if (status !== 'sent') console.error('Password reset email not sent:', status);
}


export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request)) return json({ error: 'Cross-site request blocked.' }, 403);
  if (!env.DB) return json({ error: 'Password reset is not configured yet.' }, 503);
  if (!env.RESEND_API_KEY) {
    return json({
      ok: false,
      delivery: 'pending_provider',
      error: `Password reset email isn't switched on yet. Contact ${ownerEmail(env)} or call (508) 555-0148.`
    }, 503);
  }

  const body = await readJson(request);
  const role = body.role;
  const email = normalizeEmail(body.email);

  if (!ROLES.includes(role) || !isEmail(email)) return json({ error: 'Enter a valid email address.' }, 400);

  context.waitUntil(
    issueReset(request, env, email, role).catch((err) => console.error('forgot-password failed:', err))
  );
  return json(GENERIC);
}
