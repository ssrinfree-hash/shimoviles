'use client';

// Комментарии: панель справа (десктоп) или снизу (мобильные)
import { useState, useEffect, useRef, useCallback } from 'react';

export default function Comments({ videoId, authed, open, onClose, onCountChange }) {
  const [list, setList] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/videos/${videoId}/comments`);
      const data = await res.json();
      setList(data.comments || []);
    } finally {
      setLoading(false);
    }
  }, [videoId, open]);

  useEffect(() => {
    load();
  }, [load]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/videos/${videoId}/comments`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (res.ok) {
        setList((prev) => [data.comment, ...prev]);
        setText('');
        onCountChange && onCountChange(1);
      } else {
        window.dispatchEvent(new CustomEvent('sm-toast', { detail: data.error || 'Не удалось отправить' }));
      }
    } finally {
      setSending(false);
    }
  }

  async function remove(id) {
    const res = await fetch(`/api/comments/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setList((prev) => prev.filter((c) => c.id !== id));
      onCountChange && onCountChange(-1);
    }
  }

  if (!open) return null;

  return (
    <div className="comments-panel">
      <div className="comments-head">
        <h3>Комментарии</h3>
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
      </div>
      <div className="comments-list" ref={listRef}>
        {loading && <p className="muted small">Загрузка…</p>}
        {!loading && list.length === 0 && <p className="muted small">Пока никто не написал. Будь первым!</p>}
        {list.map((c) => (
          <div className="comment" key={c.id}>
            <div className="comment-ava">{(c.username || '?')[0].toUpperCase()}</div>
            <div className="comment-body">
              <div className="comment-meta">
                <b>{c.username}</b>
                <span className="muted small">
                  {new Date(c.created_at.includes('T') ? c.created_at : c.created_at.replace(' ', 'T') + 'Z')
                    .toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
                {c.mine && (
                  <button className="link-danger" onClick={() => remove(c.id)}>удалить</button>
                )}
              </div>
              <p>{c.text}</p>
            </div>
          </div>
        ))}
      </div>
      {authed ? (
        <form className="comment-form" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Написать комментарий…"
            maxLength={500}
          />
          <button type="submit" disabled={sending || !text.trim()}>➤</button>
        </form>
      ) : (
        <p className="muted small comment-login-hint">
          <a href="/">Войдите в аккаунт</a>, чтобы комментировать
        </p>
      )}
    </div>
  );
}
