import { NextResponse } from 'next/server';
import { getDb, verifyPassword } from '@/db';
import { setSession } from '@/lib/auth';

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  // Вход по email или по нику (например, admin). Регистр ника не важен.
  const raw = String(body.login || body.email || '').trim();
  const email = raw.toLowerCase();
  const password = String(body.password || '');
  if (!raw || !password) {
    return NextResponse.json({ error: 'Введите логин и пароль' }, { status: 400 });
  }
  const db = getDb();
  // SQLite lower() понимает только ASCII, поэтому ник сравним в JS
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) user = db.prepare('SELECT * FROM users WHERE username = ?').get(raw);
  if (!user) {
    const candidates = db.prepare('SELECT * FROM users WHERE lower(username) = ?').all(email);
    user = candidates.find((c) => c.username.toLowerCase() === raw.toLowerCase()) || null;
  }
  if (!user || !verifyPassword(password, user.password)) {
    return NextResponse.json({ error: 'Неверный логин или пароль' }, { status: 401 });
  }
  if (user.is_blocked) {
    return NextResponse.json({ error: 'Аккаунт заблокирован администратором' }, { status: 403 });
  }
  await setSession(user.id, user.is_admin);
  return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, is_admin: user.is_admin } });
}
