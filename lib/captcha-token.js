// AES-256-GCM шифрование для капчи: токены ответов и непрозрачные URL тайлов.
// Секрет общий с сессиями (AUTH_SECRET), дериват ключа отдельный ('::captcha').
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const SECRET = process.env.AUTH_SECRET || 'shimoviles-dev-secret';
const KEY = createHash('sha256').update(`${SECRET}::captcha`).digest();

export function encryptToken(obj) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(obj)), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64url');
}

export function decryptToken(token) {
  try {
    const raw = Buffer.from(String(token), 'base64url');
    if (raw.length < 30) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', KEY, iv);
    decipher.setAuthTag(tag);
    const dec = Buffer.concat([decipher.update(data), decipher.final()]).toString();
    return JSON.parse(dec);
  } catch {
    return null;
  }
}
