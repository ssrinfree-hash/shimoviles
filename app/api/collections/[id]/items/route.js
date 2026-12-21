import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Добавить/убрать видео в подборке (только владелец)
export async function POST(req, { params }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const videoId = Number(body.videoId);
  if (!Number.isInteger(videoId)) {
    return NextResponse.json({ error: 'Некорректное видео' }, { status: 400 });
  }
  const db = getDb();
  const col = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(id));
  if (!col) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (col.user_id !== user.id) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const video = db.prepare('SELECT id FROM videos WHERE id = ? AND is_active = 1').get(videoId);
  if (!video) return NextResponse.json({ error: 'Видео не найдено' }, { status: 404 });
  db.prepare('INSERT OR IGNORE INTO collection_items (collection_id, video_id) VALUES (?, ?)').run(col.id, videoId);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, { params }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const videoId = Number(new URL(req.url).searchParams.get('videoId'));
  const db = getDb();
  const col = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(id));
  if (!col) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (col.user_id !== user.id && !user.is_admin) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  db.prepare('DELETE FROM collection_items WHERE collection_id = ? AND video_id = ?').run(col.id, videoId);
  return NextResponse.json({ ok: true });
}
