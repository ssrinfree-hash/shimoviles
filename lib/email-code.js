// Общие утилиты email-верификации: канонизация адреса и хеширование кода.
import { createHash } from 'node:crypto';

// Плюс-адресация (user+tag@host -> user@host) и регистр приводим к канону,
// чтобы нельзя было обойти лимиты и «занятый email» разными написаниями.
export function canonicalEmail(raw) {
  const e = String(raw || '').trim().toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 1) return e;
  let local = e.slice(0, at);
  const host = e.slice(at + 1);
  const plus = local.indexOf('+');
  if (plus > 0) local = local.slice(0, plus);
  return `${local}@${host}`;
}

export function hashCode(code, email) {
  const secret = process.env.AUTH_SECRET || 'shimoviles-dev-secret';
  return createHash('sha256').update(`${secret}:${email.toLowerCase()}:${code}`).digest('hex');
}
