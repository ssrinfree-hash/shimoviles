'use client';

// Лента в стиле коротких видео: вертикальный скролл-снап, 16:9,
// просмотренное исключается из ленты, популярное — в начале.
import { useState, useEffect, useRef, useCallback } from 'react';
import Player from './Player';
import Reactions from './Reactions';
import Comments from './Comments';
import ShareButton from './ShareButton';
import AddToCollection from './AddToCollection';
import EmbedButton from './EmbedButton';
import { fmtDuration } from '@/lib/format';

export default function Feed() {
  const [videos, setVideos] = useState([]);
  const [authed, setAuthed] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [current, setCurrent] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const [error, setError] = useState(null);
  const containerRef = useRef(null);
  const itemRefs = useRef([]);
  const offsetRef = useRef(0);
  const loadingRef = useRef(false);
  const currentRef = useRef(0);

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const res = await fetch(`/api/videos?offset=${offsetRef.current}&limit=6`);
      if (!res.ok) {
        setError('Не удалось загрузить ленту');
        return;
      }
      const data = await res.json();
      setAuthed(!!data.authed);
      setVideos((prev) => [...prev, ...data.videos]);
      offsetRef.current = data.next;
      setHasMore(data.hasMore);
      if (!data.hasMore && data.videos.length === 0 && offsetRef.current === 0) setExhausted(true);
      if (!data.hasMore && data.videos.length === 0 && offsetRef.current > 0) setExhausted(true);
    } finally {
      loadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    loadMore();
  }, [loadMore]);

  // определяем текущее видео через IntersectionObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container || videos.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && e.intersectionRatio >= 0.55) {
            const idx = Number(e.target.dataset.index);
            if (Number.isInteger(idx)) {
              setCurrent(idx);
              currentRef.current = idx;
              setCommentsOpen(false);
            }
          }
        }
      },
      { root: container, threshold: [0.55] }
    );
    itemRefs.current.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [videos.length]);

  // подгрузка при приближении к концу
  useEffect(() => {
    if (hasMore && videos.length > 0 && current >= videos.length - 2) loadMore();
  }, [current, videos.length, hasMore, loadMore]);

  const scrollTo = useCallback((idx) => {
    const container = containerRef.current;
    const el = itemRefs.current[idx];
    if (container && el) container.scrollTo({ top: el.offsetTop, behavior: 'smooth' });
  }, []);

  const next = useCallback(() => {
    if (currentRef.current < videos.length - 1) scrollTo(currentRef.current + 1);
    else if (hasMore) loadMore();
  }, [videos.length, hasMore, scrollTo, loadMore]);

  const prev = useCallback(() => {
    if (currentRef.current > 0) scrollTo(currentRef.current - 1);
  }, [scrollTo]);

  // клавиатура: стрелки вверх/вниз
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  // просмотр засчитан (>=3 сек)
  const markWatched = useCallback((id) => {
    fetch(`/api/videos/${id}/view`, { method: 'POST' }).catch(() => {});
  }, []);

  // длительность из метаданных плеера: показываем сразу и сохраняем в БД,
  // если она ещё не была определена из заголовков файла
  const handleDuration = useCallback((id, seconds) => {
    setVideos((prev) => prev.map((v) => (v.id === id && !(v.duration > 0) ? { ...v, duration: Math.round(seconds) } : v)));
    fetch(`/api/videos/${id}/duration`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ seconds })
    }).catch(() => {});
  }, []);

  function updateReaction(videoId, likes, myReaction) {
    setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, likes, myReaction } : v)));
  }

  function updateCommentCount(videoId, delta) {
    setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, comments: Math.max(0, (v.comments || 0) + delta) } : v)));
  }

  if (error) {
    return <div className="feed-msg"><p>{error}</p><button className="btn" onClick={loadMore}>Повторить</button></div>;
  }

  if (exhausted && videos.length === 0) {
    return (
      <div className="feed-msg">
        <h2>Ты посмотрел всё! 🎉</h2>
        <p className="muted">Просмотренные видео не показываются в ленте снова.</p>
        <p className="muted small">Пересмотреть можно в профиле — там вся история и подборки.</p>
        <a className="btn" href="/profile">Открыть профиль</a>
      </div>
    );
  }

  if (videos.length === 0) {
    return <div className="feed-msg"><div className="spinner" /></div>;
  }

  const v = videos[current];

  return (
    <div className="feed-wrap">
      <div className="feed-scroll" ref={containerRef}>
        {videos.map((video, i) => (
          <div className="feed-item" data-index={i} key={video.id} ref={(el) => (itemRefs.current[i] = el)}>
            <div className="video-frame">
              <Player
                src={video.src}
                type={video.type}
                active={i === current}
                autoPlay={i === current}
                startMuted={false}
                onWatched={() => markWatched(video.id)}
                onEnded={next}
                onError={() => {}}
                onDuration={(s) => handleDuration(video.id, s)}
              />
              {/* описание и действия под видео */}
              <div className="video-info">
                <h3 className="video-title">{video.isBoosted && <span className="boost-chip">ТОП</span>}{video.title}</h3>
                <p className="muted small">
                  {video.voice && <span className="voice-chip">{video.voice}</span>}
                  {video.duration > 0 && <>⏱ {fmtDuration(video.duration)} · </>}
                  👁 {video.views.toLocaleString('ru-RU')} · 💬 {video.comments || 0}
                </p>
                <Reactions
                  videoId={video.id}
                  likes={video.likes}
                  myReaction={video.myReaction}
                  authed={authed}
                  horizontal
                  onChange={(likes, my) => updateReaction(video.id, likes, my)}
                />
                <div className="info-actions">
                  <button className="icon-btn" onClick={() => setCommentsOpen(!commentsOpen)} title="Комментарии">
                    💬<span className="share-label">{video.comments || 0}</span>
                  </button>
                  <AddToCollection videoId={video.id} authed={authed} />
                  <EmbedButton videoId={video.id} title={video.title} />
                  <ShareButton path={`/video/${video.id}`} title={video.title} />
                </div>
                {video.description && <p className="video-desc small muted">{video.description}</p>}
              </div>
            </div>
          </div>
        ))}
        {hasMore && <div className="feed-item feed-loading"><div className="spinner" /></div>}
        {!hasMore && (
          <div className="feed-item feed-msg">
            <h2>Это всё! 🎉</h2>
            <p className="muted">Ты досмотрел ленту до конца. Пересмотреть — в профиле.</p>
            <a className="btn" href="/profile">В профиль</a>
          </div>
        )}
      </div>

      {/* стрелки навигации на десктопе */}
      <div className="feed-nav">
        <button onClick={prev} disabled={current === 0} aria-label="Предыдущее">↑</button>
        <button onClick={next} disabled={!hasMore && current >= videos.length - 1} aria-label="Следующее">↓</button>
      </div>

      {v && (
        <Comments
          videoId={v.id}
          authed={authed}
          open={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          onCountChange={(d) => updateCommentCount(v.id, d)}
        />
      )}
    </div>
  );
}
