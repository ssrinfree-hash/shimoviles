import { NextResponse } from 'next/server';
import { getDb, countsForVideos, serializeVideo } from '@/db';
import { getSessionUser, getSeenIds } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Лента: популярное сначала, продвинутые админом в топе, просмотренные исключаются
export async function GET(req) {
  const url = new URL(req.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '6', 10) || 6, 1), 10);
  const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10) || 0, 0);
  const db = getDb();
  const user = await getSessionUser();

  let exclude = user
    ? db.prepare('SELECT video_id FROM watch_history WHERE user_id = ?').all(user.id).map((r) => r.video_id)
    : await getSeenIds();

  const ORDER = 'ORDER BY is_boosted DESC, views DESC, created_at DESC, id DESC';
  let rows;
  if (exclude.length > 0) {
    const ph = exclude.map(() => '?').join(',');
    rows = db.prepare(
      `SELECT * FROM videos WHERE is_active = 1 AND id NOT IN (${ph}) ${ORDER} LIMIT ? OFFSET ?`
    ).all(...exclude, limit, offset);
  } else {
    rows = db.prepare(`SELECT * FROM videos WHERE is_active = 1 ${ORDER} LIMIT ? OFFSET ?`).all(limit, offset);
  }

  const ids = rows.map((r) => r.id);
  const { likes, comments } = countsForVideos(db, ids);
  const my = {};
  if (user && ids.length) {
    const ph = ids.map(() => '?').join(',');
    const rs = db.prepare(`SELECT video_id, type FROM reactions WHERE user_id = ? AND video_id IN (${ph})`)
      .all(user.id, ...ids);
    for (const r of rs) my[r.video_id] = r.type;
  }
  const videos = rows.map((r) => serializeVideo(r, {
    likes: likes[r.id], comments: comments[r.id], myReaction: my[r.id] || null
  }));
  return NextResponse.json({
    videos,
    next: offset + rows.length,
    hasMore: rows.length === limit,
    authed: !!user
  });
}
