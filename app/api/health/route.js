import { NextResponse } from 'next/server';
import { getDb } from '@/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getDb();
  db.prepare('SELECT 1').get();
  return NextResponse.json({ ok: true, service: 'shimoviles', time: new Date().toISOString() });
}
