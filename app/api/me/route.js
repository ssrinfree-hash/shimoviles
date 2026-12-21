import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ user: null });
  const db = getDb();
  const watched = db.prepare('SELECT COUNT(*) AS c FROM watch_history WHERE user_id = ?').get(user.id).c;
  const collections = db.prepare('SELECT COUNT(*) AS c FROM collections WHERE user_id = ?').get(user.id).c;
  return NextResponse.json({
    user: { id: user.id, email: user.email, username: user.username, is_admin: user.is_admin, created_at: user.created_at },
    stats: { watched, collections }
  });
}
