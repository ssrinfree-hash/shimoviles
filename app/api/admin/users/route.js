import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const db = getDb();
  const rows = db.prepare(`
    SELECT u.id, u.email, u.username, u.is_admin, u.is_blocked, u.created_at,
      (SELECT COUNT(*) FROM comments c WHERE c.user_id = u.id) AS comments,
      (SELECT COUNT(*) FROM watch_history w WHERE w.user_id = u.id) AS watched
    FROM users u ORDER BY u.id ASC LIMIT 500
  `).all();
  return NextResponse.json({ users: rows });
}
