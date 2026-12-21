// Форматирование длительности видео: 95 -> "1:35", 3700 -> "1:01:40"
export function fmtDuration(s) {
  const t = Math.round(Number(s));
  if (!Number.isFinite(t) || t <= 0) return '';
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = t % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return h > 0 ? `${h}:${mm}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
}
