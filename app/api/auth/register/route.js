// Верификация email кодом при регистрации: создание -> письмо с 6-значным кодом.
// Капча остаётся обязательной. Аккаунт создаётся только после ввода кода.
import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { getDb, hashPassword } from '@/db';
import { verifyChallenge } from '@/lib/captcha';
import { sendVerificationCode } from '@/lib/mailer';
import { canonicalEmail, hashCode } from '@/lib/email-code';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_TTL = 10 * 60; // секунд
const SEND_LIMIT_HOUR = 6; // максимум писем на один email в час
const RESEND_COOLDOWN = 45; // секунд между отправками

export async function issueCode(email, username, passHash, ip) {
  const db = getDb();
  const now = Math.floor(Date.now() / 1000);

  // анти-спам: сколько писем уже ушло на этот email за последний час
  const hourAgo = now - 3600;
  const row = db.prepare('SELECT * FROM email_codes WHERE email = ?').get(email);
  if (row && row.updated_at > now - RESEND_COOLDOWN) {
    return { ok: false, status: 429, error: `Код уже отправлен — подожди ${Math.ceil((row.updated_at + RESEND_COOLDOWN - now))} сек. перед повторной отправкой` };
  }
  if (row && row.sends >= SEND_LIMIT_HOUR && row.created_at > hourAgo) {
    return { ok: false, status: 429, error: 'Слишком много писем на эту почту. Попробуй позже.' };
  }
  // лимит по IP против рассылок на чужие адреса
  const ipRow = db.prepare(
    "SELECT COUNT(*) AS c FROM email_codes WHERE last_ip = ? AND updated_at > ?"
  ).get(ip || '', hourAgo);
  if ((ipRow?.c || 0) >= 12) {
    return { ok: false, status: 429, error: 'Слишком много попыток. Попробуй позже.' };
  }

  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const codeHash = hashCode(code, email);
  const expiresAt = now + CODE_TTL;

  db.prepare(`
    INSERT INTO email_codes (email, username, pass_hash, code_hash, attempts, sends, created_at, updated_at, expires_at, last_ip)
    VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      username = excluded.username,
      pass_hash = excluded.pass_hash,
      code_hash = excluded.code_hash,
      attempts = 0,
      sends = email_codes.sends + 1,
      created_at = CASE WHEN email_codes.created_at > ? THEN email_codes.created_at ELSE excluded.created_at END,
      updated_at = excluded.updated_at,
      expires_at = excluded.expires_at,
      last_ip = excluded.last_ip
  `).run(email, username, passHash, codeHash, now, now, expiresAt, ip || '', hourAgo);

  // мусор за последние сутки подчищаем
  db.prepare('DELETE FROM email_codes WHERE updated_at < ?').run(now - 86400);

  const r = await sendVerificationCode(email, code, username);
  if (!r.ok) {
    // письмо не ушло — pending остаётся, но лимит считает его; вернём ошибку
    return { ok: false, status: 502, error: r.error };
  }
  console.log(`[register] код отправлен на ${email} через ${r.provider}`);
  return { ok: true };
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const username = String(body.username || '').trim();
  const email = canonicalEmail(body.email);
  const password = String(body.password || '');
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();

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

  const issued = await issueCode(email, username, hashPassword(password), ip);
  if (!issued.ok) {
    return NextResponse.json({ error: issued.error }, { status: issued.status });
  }
  return NextResponse.json({ ok: true, needsCode: true, email });
}
