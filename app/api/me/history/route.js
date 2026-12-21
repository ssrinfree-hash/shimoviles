import { NextResponse } from 'next/server';
import { getDb, countsForVideos, serializeVideo } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// История просмотров пользователя (можно пересматривать из профиля)
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = getDb();
  const rows = db.prepare(`
    SELECT v.*, h.watched_at AS watched_at
    FROM watch_history h JOIN videos v ON v.id = h.video_id
    WHERE h.user_id = ? AND v.is_active = 1
    ORDER BY h.watched_at DESC
    LIMIT 300
  `).all(user.id);
  const ids = rows.map((r) => r.id);
  const { likes, comments } = countsForVideos(db, ids);
  const videos = rows.map((r) => serializeVideo(r, {
    likes: likes[r.id], comments: comments[r.id], watchedAt: r.watched_at
  }));
  return NextResponse.json({ videos });
}

// Сбросить историю просмотров: всё снова появится в ленте
export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = getDb();
  db.prepare('DELETE FROM watch_history WHERE user_id = ?').run(user.id);
  return NextResponse.json({ ok: true });
}
