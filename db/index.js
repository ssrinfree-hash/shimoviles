// Слой базы данных: SQLite (node:sqlite, без нативных зависимостей)
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import SEED from './seed-data.js';
import { scheduleDurationBackfill } from '@/lib/mp4-duration';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'shimoviles.db');

let _db = null;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    if (!salt || !hash) return false;
    const candidate = scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function getDb() {
  if (!_db) _db = init();
  return _db;
}

function init() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL,
      password TEXT NOT NULL,
      is_admin INTEGER DEFAULT 0,
      is_blocked INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      voice TEXT DEFAULT 'Русская озвучка',
      source_url TEXT NOT NULL,
      src_type TEXT DEFAULT 'mp4',
      duration INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      is_boosted INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS watch_history (
      user_id INTEGER NOT NULL,
      video_id INTEGER NOT NULL,
      watched_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, video_id)
    );
    CREATE TABLE IF NOT EXISTS collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS collection_items (
      collection_id INTEGER NOT NULL,
      video_id INTEGER NOT NULL,
      added_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (collection_id, video_id)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reactions (
      user_id INTEGER NOT NULL,
      video_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      PRIMARY KEY (user_id, video_id)
    );
    CREATE TABLE IF NOT EXISTS email_codes (
      email TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      pass_hash TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER DEFAULT 0,
      sends INTEGER DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      last_ip TEXT DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_email_codes_created ON email_codes(created_at);
    CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_id);
    CREATE INDEX IF NOT EXISTS idx_reactions_video ON reactions(video_id);
    CREATE INDEX IF NOT EXISTS idx_history_video ON watch_history(video_id);
    CREATE INDEX IF NOT EXISTS idx_videos_pop ON videos(is_active, is_boosted, views);
  `);
  migrate(db);
  seed(db);
  fixRawVoiceLabels(db);
  scheduleDurationBackfill(db);
  return db;
}

// Миграции для баз, созданных старыми версиями схемы
function migrate(db) {
  const cols = db.prepare('PRAGMA table_info(videos)').all().map((c) => c.name);
  if (!cols.includes('duration')) {
    db.exec('ALTER TABLE videos ADD COLUMN duration INTEGER DEFAULT 0');
  }
  // email-коды: страховка для баз, где таблица могла создаться без last_ip
  const ecCols = db.prepare("PRAGMA table_info(email_codes)").all().map((c) => c.name);
  if (ecCols.length && !ecCols.includes('last_ip')) {
    db.exec("ALTER TABLE email_codes ADD COLUMN last_ip TEXT DEFAULT ''");
  }
}

// У сырых трейлеров (каталожные номера 138–152) русской озвучки нет —
// честная метка «Оригинал». Затрагиваем только заводские значения,
// правки администратора не трогаем.
function fixRawVoiceLabels(db) {
  db.prepare(`
    UPDATE videos SET
      voice = 'Без озвучки',
      description = 'Аниме-трейлер без озвучки — голосовой дорожки нет, трейлер не озвучивался. Смотри бесплатно на ShiMoviles.'
    WHERE CAST(slug AS INTEGER) BETWEEN 138 AND 152
      AND (voice IN ('Русская озвучка', 'Оригинал')
           OR description IN ('Аниме-трейлер в русской озвучке. Смотри бесплатно на ShiMoviles.',
                              'Аниме-трейлер в оригинале (без русской озвучки). Смотри бесплатно на ShiMoviles.'))
  `).run();
}

function seed(db) {
  const row = db.prepare('SELECT COUNT(*) AS c FROM videos').get();
  if (row.c === 0) {
    const ins = db.prepare(
      'INSERT OR IGNORE INTO videos (slug, title, description, voice, source_url, duration) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const v of SEED) {
      // У трейлеров 138–152 озвучки нет — голосовой дорожки в файле нет
      const raw = parseInt(v.slug, 10) >= 138;
      ins.run(
        v.slug,
        v.title,
        raw ? 'Аниме-трейлер без озвучки — голосовой дорожки нет, трейлер не озвучивался. Смотри бесплатно на ShiMoviles.' : 'Аниме-трейлер в русской озвучке. Смотри бесплатно на ShiMoviles.',
        raw ? 'Без озвучки' : 'Русская озвучка',
        v.url,
        v.d || 0
      );
    }
  }
  // Гарантированный админ-аккаунт: env — источник истины.
  // Вход разрешён и по email, и по нику admin.
  const email = String(process.env.ADMIN_EMAIL || 'admin@shimoviles.ru').toLowerCase();
  const pass = process.env.ADMIN_PASSWORD || 'qf?fY,Wx5l;4nd;';
  const exists = db.prepare('SELECT id, username FROM users WHERE email = ?').get(email);
  if (!exists) {
    db.prepare('INSERT INTO users (email, username, password, is_admin) VALUES (?, ?, ?, 1)')
      .run(email, 'admin', hashPassword(pass));
  } else {
    if (exists.username !== 'admin') {
      db.prepare('UPDATE users SET username = ? WHERE id = ?').run('admin', exists.id);
    }
    if (process.env.ADMIN_PASSWORD) {
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(pass), exists.id);
    }
  }
}

// Агрегаты по батчу видео: реакции и счётчики комментариев
export function countsForVideos(db, ids) {
  const likes = {};
  const comments = {};
  if (!ids.length) return { likes, comments };
  const ph = ids.map(() => '?').join(',');
  const rs = db.prepare(`SELECT video_id, type, COUNT(*) AS c FROM reactions WHERE video_id IN (${ph}) GROUP BY video_id, type`).all(...ids);
  for (const r of rs) {
    likes[r.video_id] = likes[r.video_id] || { like: 0, love: 0, wow: 0, fire: 0, sad: 0, total: 0 };
    likes[r.video_id][r.type] = r.c;
    likes[r.video_id].total += r.c;
  }
  const cs = db.prepare(`SELECT video_id, COUNT(*) AS c FROM comments WHERE video_id IN (${ph}) GROUP BY video_id`).all(...ids);
  for (const c of cs) comments[c.video_id] = c.c;
  for (const id of ids) {
    if (!likes[id]) likes[id] = { like: 0, love: 0, wow: 0, fire: 0, sad: 0, total: 0 };
    if (!comments[id]) comments[id] = 0;
  }
  return { likes, comments };
}

export function serializeVideo(row, extra = {}) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    voice: row.voice,
    src: `/api/v/${row.id}`,
    type: row.src_type || 'mp4',
    duration: row.duration || 0,
    views: row.views,
    isBoosted: !!row.is_boosted,
    createdAt: row.created_at,
    ...extra
  };
}
