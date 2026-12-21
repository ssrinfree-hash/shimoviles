import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Редактирование / продвижение / деактивация
export async function PATCH(req, { params }) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const db = getDb();
  const video = db.prepare('SELECT id FROM videos WHERE id = ?').get(Number(id));
  if (!video) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const sets = [];
  const vals = [];
  if (typeof body.title === 'string' && body.title.trim()) {
    sets.push('title = ?');
    vals.push(body.title.trim().slice(0, 200));
  }
  if (typeof body.description === 'string') {
    sets.push('description = ?');
    vals.push(body.description.trim().slice(0, 1000));
  }
  if (typeof body.voice === 'string') {
    sets.push('voice = ?');
    vals.push(body.voice.trim().slice(0, 80));
  }
  if (body.is_boosted === 0 || body.is_boosted === 1 || body.is_boosted === true || body.is_boosted === false) {
    sets.push('is_boosted = ?');
    vals.push(body.is_boosted === 1 || body.is_boosted === true ? 1 : 0);
  }
  if (body.is_active === 0 || body.is_active === 1 || body.is_active === true || body.is_active === false) {
    sets.push('is_active = ?');
    vals.push(body.is_active === 1 || body.is_active === true ? 1 : 0);
  }
  if (!sets.length) return NextResponse.json({ error: 'Нет полей для изменения' }, { status: 400 });
  db.prepare(`UPDATE videos SET ${sets.join(', ')} WHERE id = ?`).run(...vals, video.id);
  const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(video.id);
  return NextResponse.json({ ok: true, video: row });
}

// Полное удаление видео со всеми связями
export async function DELETE(req, { params }) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const db = getDb();
  const video = db.prepare('SELECT id FROM videos WHERE id = ?').get(Number(id));
  if (!video) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  db.prepare('DELETE FROM comments WHERE video_id = ?').run(video.id);
  db.prepare('DELETE FROM reactions WHERE video_id = ?').run(video.id);
  db.prepare('DELETE FROM watch_history WHERE video_id = ?').run(video.id);
  db.prepare('DELETE FROM collection_items WHERE video_id = ?').run(video.id);
  db.prepare('DELETE FROM videos WHERE id = ?').run(video.id);
  return NextResponse.json({ ok: true });
}
