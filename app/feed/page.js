import Feed from '@/components/Feed';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Смотреть — ShiMoviles' };

export default function FeedPage() {
  return (
    <main className="feed-page">
      <Feed />
    </main>
  );
}
