'use client';

// «В подборку»: выбор своей подборки или создание новой на лету
import { useState, useEffect } from 'react';

export default function AddToCollection({ videoId, authed }) {
  const [open, setOpen] = useState(false);
  const [collections, setCollections] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (open && authed && !loaded) {
      fetch('/api/me/collections')
        .then((r) => r.json())
        .then((d) => setCollections(d.collections || []))
        .finally(() => setLoaded(true));
    }
  }, [open, authed, loaded]);

  if (!authed) {
    return (
      <button
        className="icon-btn"
        title="В подборку"
        onClick={() => window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Войдите в аккаунт, чтобы собирать подборки' }))}
      >
        ＋<span className="share-label">В подборку</span>
      </button>
    );
  }

  async function addTo(id) {
    const res = await fetch(`/api/collections/${id}/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ videoId })
    });
    if (res.ok) {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Добавлено в подборку' }));
      setOpen(false);
    } else {
      const d = await res.json();
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
    }
  }

  async function createAndAdd(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch('/api/me/collections', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: newTitle.trim() })
    });
    const d = await res.json();
    if (res.ok) {
      await addTo(d.collection.id);
      setNewTitle('');
      setLoaded(false);
    } else {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
    }
  }

  return (
    <span className="atc-wrap">
      <button className="icon-btn" onClick={() => setOpen(!open)} title="В подборку">
        ＋<span className="share-label">В подборку</span>
      </button>
      {open && (
        <div className="atc-pop">
          <p className="small muted">Мои подборки</p>
          {collections.length === 0 && <p className="small muted">Пока нет ни одной</p>}
          {collections.map((c) => (
            <button key={c.id} className="atc-item" onClick={() => addTo(c.id)}>
              {c.title} <span className="muted small">({c.items})</span>
            </button>
          ))}
          <form onSubmit={createAndAdd} className="atc-new">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Новая подборка…"
              maxLength={80}
            />
            <button type="submit">Создать</button>
          </form>
        </div>
      )}
    </span>
  );
}
