import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Блокировка/разблокировка, выдача прав админа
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
  const uid = Number(id);
  if (uid === admin.id) {
    return NextResponse.json({ error: 'Нельзя изменить собственный аккаунт' }, { status: 400 });
  }
  const db = getDb();
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(uid);
  if (!target) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (body.is_blocked === true || body.is_blocked === false) {
    db.prepare('UPDATE users SET is_blocked = ? WHERE id = ?').run(body.is_blocked ? 1 : 0, uid);
  }
  if (body.is_admin === true || body.is_admin === false) {
    db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(body.is_admin ? 1 : 0, uid);
  }
  const row = db.prepare('SELECT id, email, username, is_admin, is_blocked, created_at FROM users WHERE id = ?').get(uid);
  return NextResponse.json({ ok: true, user: row });
}

// Удаление пользователя и всего его контента
export async function DELETE(req, { params }) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const uid = Number(id);
  if (uid === admin.id) {
    return NextResponse.json({ error: 'Нельзя удалить собственный аккаунт' }, { status: 400 });
  }
  const db = getDb();
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(uid);
  if (!target) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  db.prepare('DELETE FROM comments WHERE user_id = ?').run(uid);
  db.prepare('DELETE FROM reactions WHERE user_id = ?').run(uid);
  db.prepare('DELETE FROM watch_history WHERE user_id = ?').run(uid);
  const cols = db.prepare('SELECT id FROM collections WHERE user_id = ?').all(uid);
  for (const c of cols) db.prepare('DELETE FROM collection_items WHERE collection_id = ?').run(c.id);
  db.prepare('DELETE FROM collections WHERE user_id = ?').run(uid);
  db.prepare('DELETE FROM users WHERE id = ?').run(uid);
  return NextResponse.json({ ok: true });
}
