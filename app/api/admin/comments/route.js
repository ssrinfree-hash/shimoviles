import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const db = getDb();
  const rows = db.prepare(`
    SELECT c.id, c.text, c.created_at, u.username, u.email, v.title AS video_title, v.id AS video_id
    FROM comments c
    JOIN users u ON u.id = c.user_id
    JOIN videos v ON v.id = c.video_id
    ORDER BY c.created_at DESC, c.id DESC
    LIMIT 150
  `).all();
  return NextResponse.json({ comments: rows });
}
