import { NextResponse } from 'next/server';
import { makeChallenge } from '@/lib/captcha';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json(makeChallenge());
  } catch {
    return NextResponse.json({ error: 'Капча временно недоступна' }, { status: 503 });
  }
}
