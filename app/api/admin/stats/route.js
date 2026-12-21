import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const db = getDb();
  const users = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const videos = db.prepare('SELECT COUNT(*) AS c FROM videos WHERE is_active = 1').get().c;
  const comments = db.prepare('SELECT COUNT(*) AS c FROM comments').get().c;
  const views = db.prepare('SELECT COALESCE(SUM(views), 0) AS c FROM videos').get().c;
  const reactions = db.prepare('SELECT COUNT(*) AS c FROM reactions').get().c;
  const collections = db.prepare('SELECT COUNT(*) AS c FROM collections').get().c;
  const blocked = db.prepare('SELECT COUNT(*) AS c FROM users WHERE is_blocked = 1').get().c;
  return NextResponse.json({ stats: { users, videos, comments, views, reactions, collections, blocked } });
}
