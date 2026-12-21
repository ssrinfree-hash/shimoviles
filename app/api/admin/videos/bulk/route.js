import { NextResponse } from 'next/server';
import { getDb, serializeVideo } from '@/db';
import { requireAdmin } from '@/lib/auth';
import { getMp4Duration } from '@/lib/mp4-duration';

export const dynamic = 'force-dynamic';

const MAX_LINES = 200;

// Массовое добавление: админ вставляет список ссылок (по одной в строке).
// Поддерживается и формат «Название | ссылка». Дубликаты (в каталоге и внутри
// пачки) пропускаются, битые строки попадают в отчёт об ошибках, названия
// без явного указания генерируются автоматически: «Аниме-трейлер #N».
export async function POST(req) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const voice = String(body.voice || 'Русская озвучка').trim().slice(0, 80) || 'Русская озвучка';
  const description = String(body.description || '').trim().slice(0, 1000);
  const defaultDesc = description || (voice === 'Без озвучки'
    ? 'Аниме-трейлер без озвучки — голосовой дорожки нет, трейлер не озвучивался. Смотри бесплатно на ShiMoviles.'
    : 'Аниме-трейлер в русской озвучке. Смотри бесплатно на ShiMoviles.');

  const lines = String(body.links || '').split(/\r?\n/);
  const db = getDb();

  // следующий номер для авто-названий: максимум по «… #N» в каталоге + 1
  let nextNum = 1;
  for (const r of db.prepare('SELECT title FROM videos').all()) {
    const m = /#(\d+)\s*$/.exec(r.title || '');
    if (m) nextNum = Math.max(nextNum, Number(m[1]) + 1);
  }
  const existing = new Set(db.prepare('SELECT source_url FROM videos').all().map((r) => r.source_url));

  const added = [];
  const skipped = [];
  const errors = [];
  const seen = new Set();
  let count = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (++count > MAX_LINES) {
      errors.push({ line: raw.trim().slice(0, 90), error: `Лимит ${MAX_LINES} ссылок за раз` });
      continue;
    }
    let title = '';
    let url = line;
    const bar = line.indexOf('|');
    if (bar > 0) {
      title = line.slice(0, bar).trim().slice(0, 120);
      url = line.slice(bar + 1).trim();
    }
    if (!/^https?:\/\/.+/i.test(url)) {
      errors.push({ line: url.slice(0, 90), error: 'Некорректная ссылка' });
      continue;
    }
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      errors.push({ line: url.slice(0, 90), error: 'Некорректная ссылка' });
      continue;
    }
    if (existing.has(url) || seen.has(url)) {
      skipped.push({ line: url.slice(0, 90), reason: 'уже есть в каталоге' });
      continue;
    }
    seen.add(url);
    const isHls = /\.m3u8(\?|$)/i.test(parsed.pathname + parsed.search);
    const slug = `adm_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}_${added.length}`;
    const finalTitle = title || `Аниме-трейлер #${nextNum++}`;
    const res = db.prepare(
      'INSERT INTO videos (slug, title, description, voice, source_url, src_type) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(slug, finalTitle, defaultDesc, voice, url, isHls ? 'hls' : 'mp4');
    const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(Number(res.lastInsertRowid));
    // Длительность для mp4 определяем в фоне из заголовков файла
    if (!isHls) {
      getMp4Duration(url)
        .then((sec) => {
          if (sec) db.prepare('UPDATE videos SET duration = ? WHERE id = ? AND duration = 0').run(sec, row.id);
        })
        .catch(() => {});
    }
    added.push(serializeVideo(row, { likes: { total: 0 }, comments: 0 }));
  }

  return NextResponse.json({
    addedCount: added.length,
    skippedCount: skipped.length,
    errorCount: errors.length,
    added,
    skipped,
    errors
  });
}
