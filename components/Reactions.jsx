'use client';

// Эмоции к видео: 👍 😍 😮 🔥 😢 — одна эмоция от пользователя на видео, можно сменить
import { useState } from 'react';

const EMOJI = [
  { type: 'like', icon: '👍', label: 'Класс' },
  { type: 'love', icon: '😍', label: 'Обожаю' },
  { type: 'wow', icon: '😮', label: 'Вау' },
  { type: 'fire', icon: '🔥', label: 'Огонь' },
  { type: 'sad', icon: '😢', label: 'Слеза' }
];

export default function Reactions({ videoId, likes, myReaction, authed, onChange, horizontal = false }) {
  const [busy, setBusy] = useState(false);
  const summary = likes || { like: 0, love: 0, wow: 0, fire: 0, sad: 0, total: 0 };

  async function react(type) {
    if (!authed) {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Войдите в аккаунт, чтобы ставить эмоции' }));
      return;
    }
    if (busy) return;
    setBusy(true);
    const next = myReaction === type ? null : type;
    try {
      const res = await fetch(`/api/videos/${videoId}/reaction`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: next })
      });
      const data = await res.json();
      if (res.ok) onChange && onChange(data.likes, data.myReaction);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`reactions ${horizontal ? 'horizontal' : ''}`}>
      {EMOJI.map((e) => (
        <button
          key={e.type}
          className={`react-btn ${myReaction === e.type ? 'active' : ''}`}
          onClick={() => react(e.type)}
          title={e.label}
          aria-label={`${e.label}: ${summary[e.type] || 0}`}
        >
          <span className="react-icon">{e.icon}</span>
          <span className="react-count">{summary[e.type] || 0}</span>
        </button>
      ))}
    </div>
  );
}
