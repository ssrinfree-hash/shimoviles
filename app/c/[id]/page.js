import { notFound } from 'next/navigation';
import { getDb, countsForVideos, serializeVideo } from '@/db';
import ShareButton from '@/components/ShareButton';
import { fmtDuration } from '@/lib/format';

export const dynamic = 'force-dynamic';

// Публичная страница подборки — ссылка для шеринга
export default async function CollectionPage({ params }) {
  const { id } = await params;
  const db = getDb();
  const col = db.prepare(`
    SELECT c.*, u.username AS owner_name FROM collections c
    JOIN users u ON u.id = c.user_id WHERE c.id = ?
  `).get(Number(id));
  if (!col) notFound();

  const rows = db.prepare(`
    SELECT v.* FROM collection_items ci JOIN videos v ON v.id = ci.video_id
    WHERE ci.collection_id = ? AND v.is_active = 1
    ORDER BY ci.added_at DESC
  `).all(col.id);
  const ids = rows.map((r) => r.id);
  const { likes, comments } = countsForVideos(db, ids);
  const videos = rows.map((r) => serializeVideo(r, { likes: likes[r.id], comments: comments[r.id] }));

  return (
    <main className="page">
      <section className="collection-head">
        <h1>📂 {col.title}</h1>
        {col.description && <p className="muted">{col.description}</p>}
        <p className="muted small">Подборка пользователя <b>{col.owner_name}</b> · {videos.length} видео</p>
        <ShareButton path={`/c/${col.id}`} title={col.title} />
      </section>
      {videos.length === 0 && <p className="muted">В подборке пока пусто.</p>}
      <div className="col-list">
        {videos.map((v, i) => (
          <a className="col-row" href={`/video/${v.id}`} key={v.id}>
            <span className="col-num">{i + 1}</span>
            <span className="col-row-main">
              <b>{v.title}</b>
              <span className="muted tiny">
                {v.voice} · {v.duration > 0 && <>⏱ {fmtDuration(v.duration)} · </>}👁 {v.views.toLocaleString('ru-RU')} · 💬 {v.comments || 0}
              </span>
            </span>
            <span className="hist-play">▶</span>
          </a>
        ))}
      </div>
    </main>
  );
}
