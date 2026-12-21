import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = getDb();
  const rows = db.prepare(`
    SELECT c.*, COUNT(ci.video_id) AS items,
           (SELECT video_id FROM collection_items ci2 WHERE ci2.collection_id = c.id ORDER BY ci2.added_at DESC LIMIT 1) AS cover
    FROM collections c
    LEFT JOIN collection_items ci ON ci.collection_id = c.id
    WHERE c.user_id = ?
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `).all(user.id);
  return NextResponse.json({ collections: rows });
}

export async function POST(req) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim().slice(0, 500);
  if (title.length < 1 || title.length > 80) {
    return NextResponse.json({ error: 'Название подборки: от 1 до 80 символов' }, { status: 400 });
  }
  const db = getDb();
  const res = db.prepare('INSERT INTO collections (user_id, title, description) VALUES (?, ?, ?)')
    .run(user.id, title, description);
  const row = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(res.lastInsertRowid));
  return NextResponse.json({ collection: { ...row, items: 0, cover: null } });
}
