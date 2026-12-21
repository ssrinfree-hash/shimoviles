import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function DELETE(req, { params }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const db = getDb();
  const c = db.prepare('SELECT * FROM comments WHERE id = ?').get(Number(id));
  if (!c) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (c.user_id !== user.id && !user.is_admin) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  db.prepare('DELETE FROM comments WHERE id = ?').run(c.id);
  return NextResponse.json({ ok: true });
}
