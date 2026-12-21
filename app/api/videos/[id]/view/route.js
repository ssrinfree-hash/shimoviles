import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser, appendSeenId } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Просмотр засчитывается только авторизованным пользователям.
// Анонимам факт просмотра запоминается в cookie, чтобы видео не повторялось в ленте.
export async function POST(req, { params }) {
  const { id } = await params;
  const vid = Number(id);
  const db = getDb();
  const video = db.prepare('SELECT id FROM videos WHERE id = ? AND is_active = 1').get(vid);
  if (!video) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const user = await getSessionUser();
  let counted = false;
  if (user) {
    const prev = db.prepare('SELECT watched_at FROM watch_history WHERE user_id = ? AND video_id = ?').get(user.id, vid);
    db.prepare(`
      INSERT INTO watch_history (user_id, video_id, watched_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(user_id, video_id) DO UPDATE SET watched_at = datetime('now')
    `).run(user.id, vid);
    let shouldCount = true;
    if (prev) {
      const ts = Date.parse(prev.watched_at.replace(' ', 'T') + 'Z');
      if (!Number.isNaN(ts) && Date.now() - ts < 20 * 60 * 1000) shouldCount = false;
    }
    if (shouldCount) {
      db.prepare('UPDATE videos SET views = views + 1 WHERE id = ?').run(vid);
      counted = true;
    }
  }
  await appendSeenId(vid);
  return NextResponse.json({ ok: true, counted, authed: !!user });
}
