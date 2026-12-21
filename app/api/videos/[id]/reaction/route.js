import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const TYPES = ['like', 'love', 'wow', 'fire', 'sad'];

function countsFor(db, videoId, uid) {
  const rows = db.prepare('SELECT type, COUNT(*) AS c FROM reactions WHERE video_id = ? GROUP BY type').all(videoId);
  const summary = { like: 0, love: 0, wow: 0, fire: 0, sad: 0, total: 0 };
  for (const r of rows) {
    summary[r.type] = r.c;
    summary.total += r.c;
  }
  let my = null;
  if (uid) {
    const r = db.prepare('SELECT type FROM reactions WHERE user_id = ? AND video_id = ?').get(uid, videoId);
    my = r ? r.type : null;
  }
  return { summary, my };
}

// Поставить/сменить эмоцию: {type: 'like'|'love'|'wow'|'fire'|'sad'|null}
export async function POST(req, { params }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход в аккаунт' }, { status: 401 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const type = body.type === null ? null : String(body.type);
  if (type !== null && !TYPES.includes(type)) {
    return NextResponse.json({ error: 'Неизвестная эмоция' }, { status: 400 });
  }
  const db = getDb();
  const video = db.prepare('SELECT id FROM videos WHERE id = ? AND is_active = 1').get(Number(id));
  if (!video) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (type === null) {
    db.prepare('DELETE FROM reactions WHERE user_id = ? AND video_id = ?').run(user.id, video.id);
  } else {
    db.prepare(`
      INSERT INTO reactions (user_id, video_id, type) VALUES (?, ?, ?)
      ON CONFLICT(user_id, video_id) DO UPDATE SET type = excluded.type
    `).run(user.id, video.id, type);
  }
  const { summary, my } = countsFor(db, video.id, user.id);
  return NextResponse.json({ likes: summary, myReaction: my });
}

export async function GET(req, { params }) {
  const { id } = await params;
  const user = await getSessionUser();
  const db = getDb();
  const { summary, my } = countsFor(db, Number(id), user ? user.id : null);
  return NextResponse.json({ likes: summary, myReaction: my });
}
