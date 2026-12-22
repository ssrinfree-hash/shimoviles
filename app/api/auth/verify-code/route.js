// Ввод кода из письма: проверка и создание аккаунта.
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { getDb } from '@/db';
import { setSession } from '@/lib/auth';
import { canonicalEmail, hashCode } from '@/lib/email-code';

const MAX_ATTEMPTS = 6;

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const email = canonicalEmail(body.email);
  const code = String(body.code || '').replace(/\D/g, '');
  if (!email || code.length !== 6) {
    return NextResponse.json({ error: 'Код состоит из 6 цифр' }, { status: 400 });
  }

  const db = getDb();
  const now = Math.floor(Date.now() / 1000);
  const row = db.prepare('SELECT * FROM email_codes WHERE email = ?').get(email);
  if (!row) {
    return NextResponse.json({ error: 'Сначала запроси код на форме регистрации' }, { status: 404 });
  }
  if (row.expires_at < now) {
    return NextResponse.json({ error: 'Код истёк — отправь новый и попробуй снова' }, { status: 400 });
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: 'Слишком много неверных попыток — запроси новый код' }, { status: 429 });
  }

  const given = Buffer.from(hashCode(code, email));
  const stored = Buffer.from(row.code_hash);
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
    db.prepare('UPDATE email_codes SET attempts = attempts + 1, updated_at = ? WHERE email = ?').run(now, email);
    const left = Math.max(0, MAX_ATTEMPTS - row.attempts - 1);
    return NextResponse.json({ error: `Неверный код. Осталось попыток: ${left}` }, { status: 400 });
  }

  // гонка: пока ждали код, email/ник могли занять — перепроверяем
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) {
    db.prepare('DELETE FROM email_codes WHERE email = ?').run(email);
    return NextResponse.json({ error: 'Этот email уже зарегистрирован' }, { status: 409 });
  }
  const nickTaken = db.prepare('SELECT id FROM users WHERE lower(username) = lower(?)').get(row.username);
  if (nickTaken) {
    return NextResponse.json({ error: 'Ник уже занят — запроси новый код с другим ником' }, { status: 409 });
  }

  // pass_hash в email_codes уже в финальном формате salt:hash (scrypt) — кладём как есть
  const res = db.prepare('INSERT INTO users (email, username, password) VALUES (?, ?, ?)')
    .run(email, row.username, row.pass_hash);
  const uid = Number(res.lastInsertRowid);
  db.prepare('DELETE FROM email_codes WHERE email = ?').run(email);
  await setSession(uid, false);
  return NextResponse.json({ user: { id: uid, email, username: row.username, is_admin: 0 } });
}
