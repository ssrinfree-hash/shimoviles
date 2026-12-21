import { NextResponse } from 'next/server';
import { getDb, countsForVideos, serializeVideo } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const { id } = await params;
  const db = getDb();
  const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(Number(id));
  if (!row || (!row.is_active && !(await getSessionUser())?.is_admin)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const { likes, comments } = countsForVideos(db, [row.id]);
  const user = await getSessionUser();
  let myReaction = null;
  if (user) {
    const r = db.prepare('SELECT type FROM reactions WHERE user_id = ? AND video_id = ?').get(user.id, row.id);
    myReaction = r ? r.type : null;
  }
  return NextResponse.json({ video: serializeVideo(row, { likes: likes[row.id], comments: comments[row.id], myReaction }) });
}
