import { notFound } from 'next/navigation';
import { getDb } from '@/db';
import EmbedClient from '@/components/EmbedClient';

export const dynamic = 'force-dynamic';

// Страница для встраивания на сторонние сайты (iframe):
// только плеер с водяным знаком и ссылка на сервис — без навбара.
export default async function EmbedPage({ params }) {
  const { id } = await params;
  const db = getDb();
  const row = db.prepare('SELECT * FROM videos WHERE id = ? AND is_active = 1').get(Number(id));
  if (!row) notFound();

  return (
    <main className="embed-page">
      <EmbedClient
        video={{
          id: row.id,
          title: row.title,
          voice: row.voice,
          src: `/api/v/${row.id}`,
          type: row.src_type || 'mp4',
          duration: row.duration || 0,
          views: row.views
        }}
      />
    </main>
  );
}
