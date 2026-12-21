'use client';

// Страница одного видео (для шеринга): плеер + эмоции + комментарии
import { useState } from 'react';
import Player from '@/components/Player';
import Reactions from '@/components/Reactions';
import Comments from '@/components/Comments';
import ShareButton from '@/components/ShareButton';
import AddToCollection from '@/components/AddToCollection';
import EmbedButton from '@/components/EmbedButton';
import { fmtDuration } from '@/lib/format';

export default function VideoPageClient({ video, authed, commentsOpenDefault = true }) {
  const [likes, setLikes] = useState(video.likes);
  const [myReaction, setMyReaction] = useState(video.myReaction);
  const [commentCount, setCommentCount] = useState(video.comments);
  const [duration, setDuration] = useState(video.duration || 0);
  const [commentsOpen, setCommentsOpen] = useState(commentsOpenDefault);

  function markWatched() {
    fetch(`/api/videos/${video.id}/view`, { method: 'POST' }).catch(() => {});
  }

  return (
    <div className="video-page">
      <div className="video-frame static">
        <Player
          src={video.src}
          type={video.type}
          active
          autoPlay
          startMuted
          onWatched={markWatched}
          onDuration={(s) => setDuration((d) => (d > 0 ? d : Math.round(s)))}
        />
      </div>
      <div className="video-page-info">
        <h1 className="video-title">
          {video.isBoosted && <span className="boost-chip">ТОП</span>}
          {video.title}
        </h1>
        <p className="muted small">
          {video.voice && <span className="voice-chip">{video.voice}</span>}
          {duration > 0 && <>⏱ {fmtDuration(duration)} · </>}
          👁 {video.views.toLocaleString('ru-RU')} просмотров · 💬 {commentCount}
        </p>
        {video.description && <p className="muted">{video.description}</p>}
        <div className="video-actions-row">
          <Reactions
            videoId={video.id}
            likes={likes}
            myReaction={myReaction}
            authed={authed}
            horizontal
            onChange={(l, m) => {
              setLikes(l);
              setMyReaction(m);
            }}
          />
          <AddToCollection videoId={video.id} authed={authed} />
          <EmbedButton videoId={video.id} title={video.title} />
          <button className="icon-btn" onClick={() => setCommentsOpen(!commentsOpen)}>
            💬<span className="share-label">{commentCount}</span>
          </button>
          <ShareButton path={`/video/${video.id}`} title={video.title} />
        </div>
        <Comments
          videoId={video.id}
          authed={authed}
          open={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          onCountChange={(d) => setCommentCount(Math.max(0, commentCount + d))}
        />
      </div>
    </div>
  );
}
