import { notFound } from 'next/navigation';
import { getDb, countsForVideos } from '@/db';
import { getSessionUser } from '@/lib/auth';
import VideoPageClient from '@/components/VideoPageClient';

export const dynamic = 'force-dynamic';

export default async function VideoPage({ params }) {
  const { id } = await params;
  const db = getDb();
  const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(Number(id));
  if (!row || !row.is_active) notFound();

  const user = await getSessionUser();
  const { likes, comments } = countsForVideos(db, [row.id]);
  let myReaction = null;
  if (user) {
    const r = db.prepare('SELECT type FROM reactions WHERE user_id = ? AND video_id = ?').get(user.id, row.id);
    myReaction = r ? r.type : null;
  }

  return (
    <main className="page">
      <VideoPageClient
        video={{
          id: row.id,
          title: row.title,
          description: row.description,
          voice: row.voice,
          src: `/api/v/${row.id}`,
          type: row.src_type || 'mp4',
          views: row.views,
          isBoosted: !!row.is_boosted,
          likes: likes[row.id],
          comments: comments[row.id],
          myReaction
        }}
        authed={!!user}
      />
    </main>
  );
}
