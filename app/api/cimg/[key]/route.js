import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import TILES from '@/lib/captcha-data';
import { decryptToken } from '@/lib/captcha-token';

export const dynamic = 'force-dynamic';

// Прокси тайлов капчи: ключ зашифрован (категория не видна в URL), источник
// не раскрывается. Сначала локальная копия из репозитория, затем облако.
export async function GET(req, { params }) {
  const { key } = await params;
  const data = decryptToken(key);
  const real = data && (TILES.tiles || {})[data.k];
  if (!real) return new NextResponse(null, { status: 404 });

  const headers = {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'public, max-age=86400'
  };

  try {
    const local = path.join(process.cwd(), 'public', 'captcha-img', `${data.k}.jpg`);
    if (fs.existsSync(local)) {
      return new NextResponse(fs.readFileSync(local), { headers });
    }
  } catch {}

  try {
    const upstream = await fetch(real, { signal: AbortSignal.timeout(15000) });
    if (!upstream.ok) return new NextResponse(null, { status: 502 });
    const buf = Buffer.from(await upstream.arrayBuffer());
    return new NextResponse(buf, { headers });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
