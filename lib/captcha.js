// Капча в стиле reCAPTCHA, но аниме: сетка 3×3 из аниме-иллюстраций (генерируются
// Agnes Image и хранятся в облачном хранилище). Нужно найти все изображения
// заданной категории. Ответ шифруется AES-256-GCM — клиент не может подсмотреть,
// URL тайлов тоже зашифрован: категория не видна в адресе картинки.
import { randomBytes, randomInt } from 'node:crypto';
import { encryptToken, decryptToken } from './captcha-token.js';
import TILES from './captcha-data.js';

export const CAPTCHA_CATEGORIES = [
  { id: 'devushka', label: 'аниме-девушки' },
  { id: 'chibikot', label: 'чибикотики' },
  { id: 'katana', label: 'катаны' },
  { id: 'sakura', label: 'ветки сакуры' },
  { id: 'gorod', label: 'аниме-города' },
  { id: 'syuriken', label: 'сюрикены' },
  { id: 'onigiri', label: 'онигири' },
  { id: 'torii', label: 'ворота тории' },
  { id: 'drakon', label: 'аниме-дракончики' },
  { id: 'zhezly', label: 'волшебные жезлы' }
];

const CAPTCHA_TTL = 6 * 60 * 1000;
const GRID = 9;

// Счётчик тайлов по категориям — из карты загруженных изображений
let countsCache = null;
function imageCounts() {
  if (countsCache) return countsCache;
  const counts = {};
  for (const c of CAPTCHA_CATEGORIES) counts[c.id] = 0;
  for (const key of Object.keys(TILES.tiles || {})) {
    const cat = key.slice(0, key.lastIndexOf('-'));
    if (cat in counts) counts[cat] += 1;
  }
  countsCache = counts;
  return counts;
}

// Непрозрачный URL тайла: /api/cimg/<зашифрованный-ключ>
function tileUrl(key) {
  return `/api/cimg/${encryptToken({ k: key, exp: Date.now() + 3600 * 1000 })}`;
}

function pickImage(catId, counts, excludeSet) {
  const n = counts[catId] || 0;
  if (n === 0) return null;
  // ключи тайлов нумеруются с нуля: <категория>-0 … <категория>-(n-1)
  for (let i = 0; i < 40; i++) {
    const idx = randomInt(0, n);
    const key = `${catId}-${idx}`;
    if (!excludeSet.has(key)) {
      excludeSet.add(key);
      return tileUrl(key);
    }
  }
  return tileUrl(`${catId}-0`);
}

export function makeChallenge() {
  const counts = imageCounts();
  const available = CAPTCHA_CATEGORIES.filter((c) => (counts[c.id] || 0) > 0);
  if (available.length === 0) {
    // изображения ещё не собраны — честная ошибка, капча не выдаётся
    throw new Error('captcha images not ready');
  }
  const pool = available;
  const target = pool[randomInt(0, pool.length)];
  const correctCount = randomInt(2, 4); // 2-3 правильных плитки
  const indexes = [...Array(GRID).keys()];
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
  const token = encryptToken({ cat: target.id, correct, exp: Date.now() + CAPTCHA_TTL, nonce: randomBytes(8).toString('hex') });
  return {
    question: `Выберите все изображения: ${target.label}`,
    tiles,
    token
  };
}

export function verifyChallenge(token, selected) {
  const data = decryptToken(token);
  if (!data || !Array.isArray(data.correct)) return false;
  if (Date.now() > data.exp) return false;
  if (!Array.isArray(selected)) return false;
  const want = [...data.correct].sort().join(',');
  const got = [...new Set(selected.map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n < GRID).sort().join(',');
  return want === got;
}
