import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/db';
import AuthPanel from '@/components/AuthPanel';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await getSessionUser();
  const db = getDb();
  const totalVideos = db.prepare('SELECT COUNT(*) AS c FROM videos WHERE is_active = 1').get().c;
  const dubbed = db.prepare("SELECT COUNT(*) AS c FROM videos WHERE is_active = 1 AND voice = 'Русская озвучка'").get().c;
  const totalViews = db.prepare('SELECT COALESCE(SUM(views),0) AS c FROM videos').get().c;

  return (
    <main className="landing">
      <div className="hero-bg" aria-hidden="true" />
      <div className="petals" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i /><i />
      </div>
      <div className="jp-deco" aria-hidden="true">アニメトレーラー<br />シモヴィレス</div>
      <div className="landing-inner">
        <section className="hero-text">
          <div className="hero-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Логотип ShiMoviles" />
          </div>
          <h1>
            <span className="grad">ShiMoviles</span>
            <br />аниме-трейлеры<br />в русской озвучке
          </h1>
          <p className="lead">
            Листай ленту как в коротких видео: трейлер за трейлером. {dubbed} трейлеров с русской озвучкой
            и {totalVideos - dubbed} в оригинале — без озвучки, честно помечены. Просто смотри.
          </p>
          <div className="hero-stats">
            <div><b>{totalVideos}</b><span>трейлеров</span></div>
            <div><b>{dubbed}</b><span>в озвучке</span></div>
            <div><b>{totalViews.toLocaleString('ru-RU')}</b><span>просмотров</span></div>
          </div>
          {user ? (
            <div className="hero-cta">
              <p className="welcome">Привет, <b>{user.username}</b>! 👋</p>
              <div className="cta-buttons">
                <a className="btn big" href="/profile">👤 Профиль</a>
                <a className="btn big primary" href="/feed">▶ Смотреть</a>
              </div>
              <p className="muted small">Две главные кнопки: профиль с историей и подборками — и лента трейлеров.</p>
            </div>
          ) : (
            <div className="hero-auth">
              <AuthPanel />
            </div>
          )}
        </section>
        <section className="hero-art" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mascot.png" alt="" className="hero-mascot" />
          <div className="hero-badge">смотри бесплатно · без рекламы</div>
        </section>
      </div>
    </main>
  );
}
