'use client';

// Встраиваемый плеер: водяной знак ShiMoviles + ссылка на сервис.
// Работает внутри iframe на сторонних сайтах.
import { useState } from 'react';
import Player from './Player';
import { fmtDuration } from '@/lib/format';

export default function EmbedClient({ video }) {
  const [duration, setDuration] = useState(video.duration || 0);

  return (
    <div className="embed-box">
      <div className="video-frame static">
        <Player
          src={video.src}
          type={video.type}
          active
          autoPlay
          startMuted
          onDuration={(s) => setDuration((d) => (d > 0 ? d : Math.round(s)))}
        />
      </div>
      <div className="embed-bar">
        <a className="embed-brand" href="/" target="_blank" rel="noopener noreferrer" title="Смотреть на ShiMoviles">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="ShiMoviles" width={22} height={22} />
          <span>ShiMoviles</span>
        </a>
        <div className="embed-meta">
          <b className="embed-title">{video.title}</b>
          <span className="muted tiny">
            {video.voice}
            {duration > 0 && <> · ⏱ {fmtDuration(duration)}</>}
          </span>
        </div>
        <a className="btn small-btn" href={`/video/${video.id}`} target="_blank" rel="noopener noreferrer">
          Смотреть целиком
        </a>
      </div>
    </div>
  );
}
