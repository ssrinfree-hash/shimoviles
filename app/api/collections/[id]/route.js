import { NextResponse } from 'next/server';
import { getDb, countsForVideos, serializeVideo } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Публичная страница подборки (ссылкой можно поделиться)
export async function GET(req, { params }) {
  const { id } = await params;
  const db = getDb();
  const col = db.prepare(`
    SELECT c.*, u.username AS owner_name FROM collections c
    JOIN users u ON u.id = c.user_id WHERE c.id = ?
  `).get(Number(id));
  if (!col) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const rows = db.prepare(`
    SELECT v.* FROM collection_items ci JOIN videos v ON v.id = ci.video_id
    WHERE ci.collection_id = ? AND v.is_active = 1
    ORDER BY ci.added_at DESC
  `).all(col.id);
  const ids = rows.map((r) => r.id);
  const { likes, comments } = countsForVideos(db, ids);
  const videos = rows.map((r) => serializeVideo(r, { likes: likes[r.id], comments: comments[r.id] }));
  return NextResponse.json({
    collection: { id: col.id, title: col.title, description: col.description, owner: col.owner_name, createdAt: col.created_at },
    videos
  });
}

export async function DELETE(req, { params }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = getDb();
  const col = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(id));
  if (!col) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (col.user_id !== user.id && !user.is_admin) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  db.prepare('DELETE FROM collection_items WHERE collection_id = ?').run(col.id);
  db.prepare('DELETE FROM collections WHERE id = ?').run(col.id);
  return NextResponse.json({ ok: true });
}
