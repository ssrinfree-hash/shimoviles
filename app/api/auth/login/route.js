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
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) {
    return NextResponse.json({ error: 'Введите email и пароль' }, { status: 400 });
  }
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password)) {
    return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
  }
  if (user.is_blocked) {
    return NextResponse.json({ error: 'Аккаунт заблокирован администратором' }, { status: 403 });
  }
  await setSession(user.id, user.is_admin);
  return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, is_admin: user.is_admin } });
}
