// Повторная отправка кода: без капчи, но с жёсткими лимитами (кулдаун 45 сек,
// максимум писем в час на адрес и на IP) — сама выдача кода живёт в register/route.
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { canonicalEmail } from '@/lib/email-code';
import { issueCode } from '../register/route';

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const email = canonicalEmail(body.email);
  if (!email) {
    return NextResponse.json({ error: 'Некорректный email' }, { status: 400 });
  }
  const db = getDb();
  const row = db.prepare('SELECT username, pass_hash FROM email_codes WHERE email = ?').get(email);
  if (!row) {
    return NextResponse.json({ error: 'Сначала запроси код на форме регистрации' }, { status: 404 });
  }
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const issued = await issueCode(email, row.username, row.pass_hash, ip);
  if (!issued.ok) {
    return NextResponse.json({ error: issued.error }, { status: issued.status });
  }
  return NextResponse.json({ ok: true });
}
