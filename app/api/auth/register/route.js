import { NextResponse } from 'next/server';
import { getDb, hashPassword } from '@/db';
import { setSession } from '@/lib/auth';
import { verifyChallenge } from '@/lib/captcha';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const username = String(body.username || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (username.length < 2 || username.length > 30) {
    return NextResponse.json({ error: 'Имя: от 2 до 30 символов' }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'Некорректный email' }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: 'Пароль: минимум 6 символов' }, { status: 400 });
  }
  if (!verifyChallenge(body.captchaToken, body.captchaSelected)) {
    return NextResponse.json({ error: 'Капча не пройдена. Попробуйте снова.' }, { status: 400 });
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) {
    return NextResponse.json({ error: 'Этот email уже зарегистрирован' }, { status: 409 });
  }
  // Ник уникален — по нему тоже можно входить
  const nickTaken = db.prepare('SELECT id FROM users WHERE lower(username) = lower(?)').get(username);
  if (nickTaken) {
    return NextResponse.json({ error: 'Этот ник уже занят — выбери другой' }, { status: 409 });
  }
  const res = db.prepare('INSERT INTO users (email, username, password) VALUES (?, ?, ?)')
    .run(email, username, hashPassword(password));
  const uid = Number(res.lastInsertRowid);
  await setSession(uid, false);
  return NextResponse.json({ user: { id: uid, email, username, is_admin: 0 } });
}
