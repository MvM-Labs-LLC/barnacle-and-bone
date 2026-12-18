// Shared auth helpers for Pages Functions (no route handlers exported here).
// Password hashing: Web Crypto PBKDF2-SHA256, 100,000 iterations (Workers' maximum),
// 16-byte random per-user salt, constant-time comparison.

export const ROLES = ['owner', 'customer'];
export const PBKDF2_ITERATIONS = 100000;
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const RESET_TTL_MS = 30 * 60 * 1000;
export const SESSION_TTL_MS = { owner: 12 * 60 * 60 * 1000, customer: 7 * 24 * 60 * 60 * 1000 };

const DEFAULT_OWNER_EMAIL = 'bbones.reservations@gmail.com';
const KNOWN_ORIGINS = [
  'https://barnacle-and-bone.pages.dev',
  'https://preview-v1.barnacle-and-bone.pages.dev',
  'http://localhost:8788',

  'http://127.0.0.1:8788'
];
const TOKEN_RE = /^[A-Za-z0-9_-]{40,64}$/;
const encoder = new TextEncoder();
const DUMMY_SALT = new Uint8Array(16);

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }, headers)
  });
}


export async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : {};
  } catch {
    return {};
  }
}

// Blocks cross-site form/fetch posts (CSRF) on state-changing endpoints.
export function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  return !!origin && origin === new URL(request.url).origin;
}

export function ownerEmail(env) {

  return String(env.OWNER_EMAIL || DEFAULT_OWNER_EMAIL).toLowerCase();
}

export function normalizeEmail(value) {
  return String(value == null ? '' : value).trim().toLowerCase().slice(0, 254);
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function cleanText(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

export function passwordIssues(password) {

  const p = typeof password === 'string' ? password : '';
  const issues = [];
  if (p.length < 10) issues.push('at least 10 characters');
  if (!/[A-Z]/.test(p)) issues.push('one uppercase letter');
  if (!/[0-9]/.test(p)) issues.push('one number');
  if (!/[^A-Za-z0-9\s]/.test(p)) issues.push('one symbol');
  if (p.length > 128) issues.push('at most 128 characters');
  return issues;
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}


function fromBase64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function randomToken(byteLength = 32) {
  return toBase64(crypto.getRandomValues(new Uint8Array(byteLength)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isValidToken(token) {
  return typeof token === 'string' && TOKEN_RE.test(token);
}


export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// Constant-time comparison of two arbitrary strings (hashes both to equal length first).
export async function safeEqualText(a, b) {
  const [x, y] = await Promise.all([

    crypto.subtle.digest('SHA-256', encoder.encode(String(a))),
    crypto.subtle.digest('SHA-256', encoder.encode(String(b)))
  ]);
  return timingSafeEqual(new Uint8Array(x), new Uint8Array(y));
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return { hash: `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toBase64(hash)}`, salt: toBase64(salt) };

}

export async function verifyPassword(password, storedHash, saltB64) {
  try {
    const [scheme, iterStr, hashB64] = String(storedHash).split('$');
    const iterations = parseInt(iterStr, 10);
    if (scheme !== 'pbkdf2_sha256' || !iterations || iterations > PBKDF2_ITERATIONS) return false;
    const expected = fromBase64(hashB64);
    const actual = await derive(password, fromBase64(saltB64), iterations);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// Spend the same PBKDF2 time when the account doesn't exist (limits user enumeration by timing).

export async function dummyVerify(password) {
  await derive(password || 'x', DUMMY_SALT, PBKDF2_ITERATIONS);
}

export function cookieName(role) {
  return role === 'owner' ? 'bb_owner_sid' : 'bb_customer_sid';
}

export function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1 && part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}


export function sessionCookie(role, token, maxAgeSeconds) {
  return `${cookieName(role)}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookie(role) {
  return `${cookieName(role)}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export async function createSession(env, user) {
  const token = randomToken(32);
  const now = Date.now();
  const ttl = SESSION_TTL_MS[user.role] || SESSION_TTL_MS.customer;
  await env.DB
    .prepare('INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), user.id, now, now + ttl)

    .run();
  return { token, expiresAt: now + ttl, maxAge: Math.floor(ttl / 1000) };
}

export async function getSessionUser(request, env, role) {
  if (!env.DB || !ROLES.includes(role)) return null;
  const token = readCookie(request, cookieName(role));
  if (!isValidToken(token)) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB
    .prepare(
      'SELECT u.id, u.email, u.name, u.role, s.expires_at FROM auth_sessions s ' +
      'JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.role = ? AND s.expires_at > ?'
    )
    .bind(tokenHash, role, Date.now())
    .first();

  return row ? { id: row.id, email: row.email, name: row.name, role: row.role, expiresAt: row.expires_at, tokenHash } : null;
}

export function publicUser(user, expiresAt) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, expiresAt: expiresAt || null };
}

export function siteOrigin(request, env) {
  const origin = new URL(request.url).origin;
  if (KNOWN_ORIGINS.includes(origin) || origin === env.SITE_ORIGIN) return origin;
  return env.SITE_ORIGIN || KNOWN_ORIGINS[0];
}

export async function sendEmail(env, { to, subject, text, replyTo }) {
  if (!env.RESEND_API_KEY) return 'pending_provider';
  try {

    const payload = {
      from: env.RESEND_FROM || 'Barnacle & Bone <onboarding@resend.dev>',
      to: [to],
      subject,
      text
    };
    if (replyTo) payload.reply_to = replyTo;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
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
