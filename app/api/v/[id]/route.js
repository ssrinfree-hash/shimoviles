// Потоковый прокси-стриминг: отдаёт видео нашим клиентам, не раскрывая источник.
// Поддерживает HTTP Range (перемотка), HLS-плейлисты (src_type='hls') и сегменты HLS.
// Байты передаются потоком без буферизации всего файла в памяти.

export const dynamic = 'force-dynamic';

import { getDb } from '@/db';

const srcCache = new Map(); // id -> { source_url, src_type }

function getVideo(id) {
  if (srcCache.has(id)) return srcCache.get(id);
  const db = getDb();
  const row = db.prepare('SELECT id, source_url, src_type FROM videos WHERE id = ? AND is_active = 1').get(id);
  if (row) {
    if (srcCache.size > 10000) srcCache.clear();
    srcCache.set(id, row);
  }
  return row || null;
}

export async function GET(req, { params }) {
  const { id } = await params;
  const vid = Number(id);
  if (!Number.isInteger(vid) || vid <= 0) {
    return new Response('bad request', { status: 400 });
  }
  const video = getVideo(vid);
  if (!video) return new Response('not found', { status: 404 });

  // HLS-плейлист: переписываем ссылки на сегменты на наш прокси
  const segParam = new URL(req.url).searchParams.get('seg');
  if (video.src_type === 'hls' && !segParam) {
    let res;
    try {
      res = await fetch(video.source_url, { cache: 'no-store' });
    } catch {
      return new Response('upstream unavailable', { status: 502 });
    }
    if (!res.ok) return new Response('upstream error', { status: 502 });
    const base = new URL(video.source_url);
    const text = (await res.text()).split('\n').map((line) => {
      const t = line.trim();
      if (!t || t.startsWith('#')) return line;
      try {
        const abs = new URL(t, base).toString();
        return `/api/v/${vid}?seg=${Buffer.from(abs).toString('base64url')}`;
      } catch {
        return line;
      }
    }).join('\n');
    return new Response(text, {
      headers: {
        'content-type': 'application/vnd.apple.mpegurl',
        'cache-control': 'public, max-age=30',
        'access-control-allow-origin': '*'
      }
    });
  }

  let targetUrl = video.source_url;
  if (segParam) {
    // Сегмент HLS: разрешаем только origin источника этого видео
    let decoded;
    try {
      decoded = Buffer.from(segParam, 'base64url').toString();
    } catch {
      return new Response('bad request', { status: 400 });
    }
    let parsed;
    try {
      parsed = new URL(decoded);
    } catch {
      return new Response('bad request', { status: 400 });
    }
    if (parsed.origin !== new URL(video.source_url).origin) {
      return new Response('forbidden', { status: 403 });
    }
    targetUrl = decoded;
  }

  const fwdHeaders = {};
  const range = req.headers.get('range');
  if (range) fwdHeaders.Range = range;

  const ac = new AbortController();
  const onAbort = () => ac.abort();
  req.signal.addEventListener('abort', onAbort);

  let upstream;
  try {
    upstream = await fetch(targetUrl, { headers: fwdHeaders, signal: ac.signal, cache: 'no-store', redirect: 'follow' });
  } catch {
    return new Response('upstream unavailable', { status: 502 });
  }
  if (!upstream.ok && upstream.status !== 206) {
    req.signal.removeEventListener('abort', onAbort);
    return new Response('upstream error', { status: upstream.status === 404 ? 404 : 502 });
  }

  const out = new Headers();
  for (const h of ['content-length', 'content-range']) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  out.set('content-type', segParam ? 'video/mp2t' : 'video/mp4');
  out.set('accept-ranges', 'bytes');
  out.set('cache-control', 'public, max-age=604800, immutable');
  out.set('x-content-type-options', 'nosniff');
  out.set('access-control-allow-origin', '*');

  req.signal.removeEventListener('abort', onAbort);
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
