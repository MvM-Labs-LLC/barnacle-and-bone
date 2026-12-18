// POST /api/auth/logout — { role }
import {
  json, readJson, sameOrigin, ROLES, cookieName, readCookie, isValidToken, sha256Hex, clearSessionCookie
} from '../../_shared/auth.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site request blocked.' }, 403);

  const body = await readJson(request);
  const role = ROLES.includes(body.role) ? body.role : 'customer';
  const token = readCookie(request, cookieName(role));

  if (env.DB && isValidToken(token)) {
    await env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  }


  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(role) });
}
