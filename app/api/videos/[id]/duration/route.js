import { NextResponse } from 'next/server';
import { getDb } from '@/db';

export const dynamic = 'force-dynamic';

// Клиент сообщает длительность из метаданных плеера. Заполняем только
// неизвестные значения — подтверждённые из заголовков не перезаписываем.
export async function POST(req, { params }) {
  const { id } = await params;
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
  }
  const sec = Math.round(Number(body && body.seconds));
  if (!Number.isFinite(sec) || sec < 1 || sec > 4 * 3600) {
    return NextResponse.json({ error: 'Некорректная длительность' }, { status: 400 });
  }
  const db = getDb();
  const v = db.prepare('SELECT id, duration FROM videos WHERE id = ? AND is_active = 1').get(Number(id));
  if (!v) return NextResponse.json({ error: 'Видео не найдено' }, { status: 404 });
  if (v.duration > 0) {
    return NextResponse.json({ ok: true, duration: v.duration, known: true });
  }
  db.prepare('UPDATE videos SET duration = ? WHERE id = ?').run(sec, Number(id));
  return NextResponse.json({ ok: true, duration: sec });
}
