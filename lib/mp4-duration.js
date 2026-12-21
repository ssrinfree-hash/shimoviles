// Извлечение длительности mp4 из заголовков mvhd через Range-запросы:
// скачиваем только первые 128 КБ (и при необходимости последние 256 КБ),
// сам файл целиком не грузится. Используется для автоскана каталога
// на старте сервера и для видео, добавленных админом.

const HEAD = 131072;
const TAIL = 262144;

async function fetchRange(url, start, end) {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
    signal: AbortSignal.timeout(20000),
    redirect: 'follow'
  });
  if (!res.ok && res.status !== 206) return null;
  const m = (res.headers.get('content-range') || '').match(/\/(\d+)\s*$/);
  const total = m ? parseInt(m[1], 10) : 0;
  const buf = Buffer.from(await res.arrayBuffer());
  return { buf, total };
}

function parseMvhd(buf) {
  const i = buf.indexOf(Buffer.from('mvhd', 'ascii'));
  if (i < 0 || i + 36 > buf.length) return null;
  const version = buf[i + 4];
  let timescale;
  let duration;
  try {
    if (version === 1) {
      timescale = buf.readUInt32BE(i + 24);
      duration = Number(buf.readBigUInt64BE(i + 28));
    } else {
      timescale = buf.readUInt32BE(i + 16);
      duration = buf.readUInt32BE(i + 20);
    }
  } catch {
    return null;
  }
  if (!timescale || !duration || duration === 0xffffffff) return null;
  const sec = Math.round(duration / timescale);
  return sec > 0 && sec < 36000 ? sec : null;
}

export async function getMp4Duration(url) {
  try {
    const head = await fetchRange(url, 0, HEAD - 1);
    if (!head) return null;
    const d = parseMvhd(head.buf);
    if (d) return d;
    const total = head.total;
    if (total > head.buf.length) {
      const take = Math.min(TAIL, total - head.buf.length);
      const tail = await fetchRange(url, total - take, total - 1);
      if (tail) {
        return parseMvhd(tail.buf) || parseMvhd(Buffer.concat([head.buf, tail.buf]));
      }
    }
    return null;
  } catch {
    return null;
  }
}

// Фоновый доскан видео без известной длительности (после старта сервера).
// Выполняется один раз на процесс, идёт бережно: пауза между запросами.
let started = false;

export function scheduleDurationBackfill(db) {
  if (started) return;
  started = true;
  const run = async () => {
    try {
      for (let round = 0; round < 3; round++) {
        const rows = db
          .prepare("SELECT id, source_url FROM videos WHERE duration = 0 AND is_active = 1 AND src_type = 'mp4'")
          .all();
        if (!rows.length) return;
        for (const r of rows) {
          const sec = await getMp4Duration(r.source_url);
          if (sec) {
            db.prepare('UPDATE videos SET duration = ? WHERE id = ? AND duration = 0').run(sec, r.id);
          }
          await new Promise((res) => setTimeout(res, 150));
        }
      }
    } catch {
      // фоновая задача: молча останавливаемся
    }
  };
  setTimeout(() => {
    run();
  }, 5000);
}
