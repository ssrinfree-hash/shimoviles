// Слой базы данных: SQLite (node:sqlite, без нативных зависимостей)
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import SEED from './seed-data.js';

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
    CREATE INDEX IF NOT EXISTS idx_comments_video ON comments(video_id);
    CREATE INDEX IF NOT EXISTS idx_reactions_video ON reactions(video_id);
    CREATE INDEX IF NOT EXISTS idx_history_video ON watch_history(video_id);
    CREATE INDEX IF NOT EXISTS idx_videos_pop ON videos(is_active, is_boosted, views);
  `);
  seed(db);
  return db;
}

function seed(db) {
  const row = db.prepare('SELECT COUNT(*) AS c FROM videos').get();
  if (row.c === 0) {
    const ins = db.prepare(
      'INSERT OR IGNORE INTO videos (slug, title, description, voice, source_url) VALUES (?, ?, ?, ?, ?)'
    );
    for (const v of SEED) {
      ins.run(v.slug, v.title, 'Аниме-трейлер в русской озвучке. Смотри бесплатно на ShiMoviles.', 'Русская озвучка', v.url);
    }
  }
  // Гарантированный админ-аккаунт (данные из переменных окружения)
  const email = String(process.env.ADMIN_EMAIL || 'admin@shimoviles.ru').toLowerCase();
  const pass = process.env.ADMIN_PASSWORD || 'ShiMv-2026-Admin';
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (!exists) {
    db.prepare('INSERT INTO users (email, username, password, is_admin) VALUES (?, ?, ?, 1)')
      .run(email, 'Admin', hashPassword(pass));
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
    views: row.views,
    isBoosted: !!row.is_boosted,
    createdAt: row.created_at,
    ...extra
  };
}
