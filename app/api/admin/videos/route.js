import { NextResponse } from 'next/server';
import { getDb, countsForVideos, serializeVideo } from '@/db';
import { requireAdmin } from '@/lib/auth';
import { getMp4Duration } from '@/lib/mp4-duration';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const db = getDb();
  let rows;
  if (q) {
    rows = db.prepare("SELECT * FROM videos WHERE lower(title) LIKE ? ORDER BY id DESC LIMIT 200").all(`%${q}%`);
  } else {
    rows = db.prepare('SELECT * FROM videos ORDER BY id DESC LIMIT 200').all();
  }
  const ids = rows.map((r) => r.id);
  const { likes, comments } = countsForVideos(db, ids);
  return NextResponse.json({
    videos: rows.map((r) => serializeVideo(r, { likes: likes[r.id], comments: comments[r.id] }))
  });
}

// Добавление видео: админ вставляет ссылку (onlysq cloud или другой прямой источник)
export async function POST(req) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const url = String(body.url || '').trim();
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim().slice(0, 1000);
  const voice = String(body.voice || 'Русская озвучка').trim().slice(0, 80);
  if (!/^https?:\/\/.+/i.test(url)) {
    return NextResponse.json({ error: 'Некорректная ссылка на видео' }, { status: 400 });
  }
  if (!title) return NextResponse.json({ error: 'Укажите название' }, { status: 400 });
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: 'Некорректная ссылка' }, { status: 400 });
  }
  const isHls = /\.m3u8(\?|$)/i.test(parsed.pathname + parsed.search);
  const db = getDb();
  const slug = `adm_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
  const res = db.prepare(
    'INSERT INTO videos (slug, title, description, voice, source_url, src_type) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(slug, title, description || 'Аниме-трейлер в русской озвучке', voice || 'Русская озвучка', url, isHls ? 'hls' : 'mp4');
  const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(Number(res.lastInsertRowid));
  // Длительность для нового mp4 определяем в фоне из заголовков файла
  if (!isHls) {
    getMp4Duration(url)
      .then((sec) => {
        if (sec) db.prepare('UPDATE videos SET duration = ? WHERE id = ? AND duration = 0').run(sec, row.id);
      })
      .catch(() => {});
  }
  return NextResponse.json({ video: serializeVideo(row, { likes: { total: 0 }, comments: 0 }) });
}
