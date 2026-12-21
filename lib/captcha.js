// Капча в стиле reCAPTCHA: сетка 3x3 из реальных фотографий, нужно найти все фото заданной категории
// Ответ шифруется AES-256-GCM (клиент не может подсмотреть правильные плитки)
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SECRET = process.env.AUTH_SECRET || 'shimoviles-dev-secret';
const KEY = createHash('sha256').update(`${SECRET}::captcha`).digest();

export const CAPTCHA_CATEGORIES = [
  { id: 'svetofor', label: 'светофоры' },
  { id: 'kot', label: 'кошек' },
  { id: 'sobaka', label: 'собак' },
  { id: 'velosiped', label: 'велосипеды' },
  { id: 'most', label: 'мосты' },
  { id: 'gora', label: 'горы' },
  { id: 'plyazh', label: 'пляжи и море' },
  { id: 'poezd', label: 'поезда' },
  { id: 'tsvetok', label: 'цветы' },
  { id: 'avtobus', label: 'автобусы' }
];

const CAPTCHA_TTL = 6 * 60 * 1000;
const GRID = 9;

let countsCache = null;
function imageCounts() {
  if (countsCache) return countsCache;
  const base = path.join(process.cwd(), 'public', 'captcha');
  const counts = {};
  for (const c of CAPTCHA_CATEGORIES) {
    const dir = path.join(base, c.id);
    let n = 0;
    try {
      n = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length;
    } catch {}
    counts[c.id] = n;
  }
  countsCache = counts;
  return counts;
}

function encrypt(obj) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(obj)), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64url');
}

function decrypt(token) {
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

function pickImage(catId, counts, excludeSet) {
  const n = counts[catId] || 0;
  if (n === 0) return null;
  for (let i = 0; i < 30; i++) {
    const idx = randomInt(1, n + 1);
    const key = `${catId}/${idx}`;
    if (!excludeSet.has(key)) {
      excludeSet.add(key);
      return `/captcha/${catId}/${idx}.jpg`;
    }
  }
  return `/captcha/${catId}/1.jpg`;
}

export function makeChallenge() {
  const counts = imageCounts();
  const available = CAPTCHA_CATEGORIES.filter((c) => (counts[c.id] || 0) > 0);
  const pool = available.length >= 4 ? available : CAPTCHA_CATEGORIES;
  const target = pool[randomInt(0, pool.length)];
  const correctCount = randomInt(2, 4); // 2-3 правильных плитки
  const indexes = [...Array(GRID).keys()];
  // перемешиваем индексы
  for (let i = indexes.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
  }
  const correct = indexes.slice(0, correctCount);
  const others = indexes.slice(correctCount);
  const used = new Set();
  const tiles = new Array(GRID).fill(null);
  for (const idx of correct) tiles[idx] = pickImage(target.id, counts, used);
  const others2 = pool.filter((c) => c.id !== target.id);
  for (const idx of others) {
    const cat = others2[randomInt(0, others2.length)];
    tiles[idx] = pickImage(cat.id, counts, used) || pickImage(target.id, counts, used);
  }
  const token = encrypt({ cat: target.id, correct, exp: Date.now() + CAPTCHA_TTL, nonce: randomBytes(8).toString('hex') });
  return {
    question: `Выберите все изображения: ${target.label}`,
    tiles,
    token
  };
}

export function verifyChallenge(token, selected) {
  const data = decrypt(token);
  if (!data || !Array.isArray(data.correct)) return false;
  if (Date.now() > data.exp) return false;
  if (!Array.isArray(selected)) return false;
  const want = [...data.correct].sort().join(',');
  const got = [...new Set(selected.map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n < GRID).sort().join(',');
  return want === got;
}
