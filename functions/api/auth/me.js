// GET /api/auth/me?role=owner|customer — current email/password session
import { json, ROLES, getSessionUser, publicUser } from '../../_shared/auth.js';

export async function onRequestGet({ request, env }) {
  const role = new URL(request.url).searchParams.get('role');
  if (!ROLES.includes(role)) return json({ error: 'Unknown role.' }, 400);
  if (!env.DB) return json({ error: 'Sign-in is not configured yet.' }, 503);

  const user = await getSessionUser(request, env, role);
  if (!user) return json({ user: null }, 401);
  return json({ user: publicUser(user, user.expiresAt) });
}
