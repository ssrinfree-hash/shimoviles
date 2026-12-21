// Сессии: HMAC-подписанный httpOnly cookie, без внешних зависимостей
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { getDb } from '@/db';

const SECRET = process.env.AUTH_SECRET || 'shimoviles-dev-secret';
export const SESSION_COOKIE = 'sm_session';
export const SEEN_COOKIE = 'sm_seen';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 дней
// Secure-куки: в проде по умолчанию; для локального теста по http — COOKIE_SECURE=0
const SECURE_COOKIES = process.env.COOKIE_SECURE
  ? process.env.COOKIE_SECURE === '1'
  : process.env.NODE_ENV === 'production';

function sign(body) {
  return createHmac('sha256', SECRET).update(body).digest('base64url');
}

export function createToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function readToken(token) {
  if (!token) return null;
  const i = token.lastIndexOf('.');
  if (i < 1) return null;
  const body = token.slice(0, i);
  const sig = token.slice(i + 1);
  const expected = sign(body);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!payload.uid || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setSession(uid, isAdmin) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createToken({ uid, adm: isAdmin ? 1 : 0, exp: Date.now() + MAX_AGE * 1000 }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: SECURE_COOKIES,
    path: '/',
    maxAge: MAX_AGE
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

// { uid, adm } | null — без обращения к БД
export async function getSession() {
  const jar = await cookies();
  return readToken(jar.get(SESSION_COOKIE)?.value);
}

// Полный пользователь из БД; заблокированные считаются неавторизованными
export async function getSessionUser() {
  const payload = await getSession();
  if (!payload) return null;
  const db = getDb();
  const user = db
    .prepare('SELECT id, email, username, is_admin, is_blocked, created_at FROM users WHERE id = ?')
    .get(payload.uid);
  if (!user || user.is_blocked) return null;
  return user;
}

export async function requireAdmin() {
  const user = await getSessionUser();
  return user && user.is_admin ? user : null;
}

// ---- cookie просмотренных для анонимов ----
export async function getSeenIds() {
  const jar = await cookies();
  try {
    const raw = jar.get(SEEN_COOKIE)?.value;
    const arr = raw ? JSON.parse(Buffer.from(raw, 'base64url').toString()) : [];
    return Array.isArray(arr) ? arr.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

export async function appendSeenId(id) {
  const jar = await cookies();
  let ids = await getSeenIds();
  if (!ids.includes(id)) ids.push(id);
  if (ids.length > 500) ids = ids.slice(ids.length - 500);
  jar.set(SEEN_COOKIE, Buffer.from(JSON.stringify(ids)).toString('base64url'), {
    httpOnly: true,
    sameSite: 'lax',
    secure: SECURE_COOKIES,
    path: '/',
    maxAge: 60 * 60 * 24 * 90
  });
}
