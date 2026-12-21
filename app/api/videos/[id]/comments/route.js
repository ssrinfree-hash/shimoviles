import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const { id } = await params;
  const db = getDb();
  const user = await getSessionUser();
  const rows = db.prepare(`
    SELECT c.id, c.text, c.created_at, c.user_id, u.username
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.video_id = ?
    ORDER BY c.created_at DESC, c.id DESC
    LIMIT 200
  `).all(Number(id));
  const me = user ? user.id : -1;
  return NextResponse.json({
    comments: rows.map((r) => ({ ...r, mine: r.user_id === me }))
  });
}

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
  const text = String(body.text || '').trim().slice(0, 500);
  if (!text) return NextResponse.json({ error: 'Комментарий не может быть пустым' }, { status: 400 });
  const db = getDb();
  const video = db.prepare('SELECT id FROM videos WHERE id = ? AND is_active = 1').get(Number(id));
  if (!video) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const res = db.prepare('INSERT INTO comments (video_id, user_id, text) VALUES (?, ?, ?)').run(video.id, user.id, text);
  return NextResponse.json({
    comment: { id: Number(res.lastInsertRowid), text, created_at: new Date().toISOString(), user_id: user.id, username: user.username, mine: true }
  });
}
