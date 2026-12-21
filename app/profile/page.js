'use client';

// Профиль: история просмотров (можно пересмотреть) + свои подборки
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ShareButton from '@/components/ShareButton';
import { fmtDuration } from '@/lib/format';

export default function ProfilePage() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [history, setHistory] = useState([]);
  const [collections, setCollections] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [openCol, setOpenCol] = useState(null); // {collection, videos}
  const [ready, setReady] = useState(false);

  const loadAll = useCallback(async () => {
    const res = await fetch('/api/me');
    const data = await res.json();
    if (!data.user) {
      router.push('/');
      return;
    }
    setMe(data);
    const [h, c] = await Promise.all([
      fetch('/api/me/history').then((r) => r.json()),
      fetch('/api/me/collections').then((r) => r.json())
    ]);
    setHistory(h.videos || []);
    setCollections(c.collections || []);
    setReady(true);
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function createCollection(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch('/api/me/collections', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: newTitle.trim(), description: newDesc.trim() })
    });
    const d = await res.json();
    if (res.ok) {
      setCollections((prev) => [d.collection, ...prev]);
      setNewTitle('');
      setNewDesc('');
    } else {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
    }
  }

  async function deleteCollection(id) {
    if (!confirm('Удалить подборку?')) return;
    const res = await fetch(`/api/collections/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setCollections((prev) => prev.filter((c) => c.id !== id));
      if (openCol && openCol.collection.id === id) setOpenCol(null);
    }
  }

  async function openCollection(col) {
    const res = await fetch(`/api/collections/${col.id}`);
    const d = await res.json();
    if (res.ok) setOpenCol(d);
  }

  async function removeFromCollection(colId, videoId) {
    const res = await fetch(`/api/collections/${colId}/items?videoId=${videoId}`, { method: 'DELETE' });
    if (res.ok) {
      setOpenCol((prev) => (prev ? { ...prev, videos: prev.videos.filter((v) => v.id !== videoId) } : prev));
      loadAll();
    }
  }

  async function resetHistory() {
    if (!confirm('Сбросить историю? Все видео снова появятся в ленте.')) return;
    await fetch('/api/me/history', { method: 'DELETE' });
    setHistory([]);
    window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'История сброшена — лента обновилась' }));
  }

  if (!ready) return <main className="page"><div className="spinner" /></main>;

  return (
    <main className="page">
      <section className="profile-head">
        <div className="profile-ava">{me.user.username[0].toUpperCase()}</div>
        <div>
          <h1>{me.user.username}</h1>
          <p className="muted small">{me.user.email}</p>
          <div className="chips">
            <span className="chip">👁 Просмотрено: {me.stats.watched}</span>
            <span className="chip">📂 Подборок: {me.stats.collections}</span>
            {me.user.is_admin === 1 && <span className="chip admin-chip">⚙ Администратор</span>}
          </div>
        </div>
        <button className="btn ghost" onClick={resetHistory}>Сбросить историю</button>
      </section>

      <section>
        <h2>🎞 История просмотров</h2>
        <p className="muted small">Просмотренные видео не показываются в ленте повторно — но ты всегда можешь вернуться к ним здесь.</p>
        {history.length === 0 && <p className="muted">Пока ничего не просмотрено. <a href="/feed">Начни смотреть!</a></p>}
        <div className="hscroll">
          {history.map((v) => (
            <a className="hist-card" href={`/video/${v.id}`} key={v.id}>
              <span className="hist-play">▶</span>
              <b>{v.title}</b>
              <span className="muted tiny">
                👁 {v.views.toLocaleString('ru-RU')} · {v.voice}
                {v.duration > 0 && <> · ⏱ {fmtDuration(v.duration)}</>}
              </span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <h2>📂 Мои подборки</h2>
        <p className="muted small">Собирай трейлеры в тематические подборки и делись ссылкой на них.</p>
        <form className="col-create" onSubmit={createCollection}>
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Название подборки" maxLength={80} />
          <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Описание (необязательно)" maxLength={500} />
          <button className="btn" type="submit">Создать</button>
        </form>
        {collections.length === 0 && <p className="muted">Подборок пока нет. Создай первую!</p>}
        <div className="col-grid">
          {collections.map((c) => (
            <div className="col-card" key={c.id}>
              <div className="col-cover">📂</div>
              <b>{c.title}</b>
              {c.description && <p className="muted tiny">{c.description}</p>}
              <span className="muted tiny">{c.items || 0} видео</span>
              <div className="col-actions">
                <button className="btn small-btn" onClick={() => openCollection(c)}>Открыть</button>
                <ShareButton path={`/c/${c.id}`} title={c.title} />
                <button className="icon-btn danger" onClick={() => deleteCollection(c.id)} title="Удалить">🗑</button>
              </div>
            </div>
          ))}
        </div>
        {openCol && (
          <div className="modal-overlay" onClick={() => setOpenCol(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="comments-head">
                <h3>{openCol.collection.title}</h3>
                <button className="icon-btn" onClick={() => setOpenCol(null)}>✕</button>
              </div>
              <p className="muted small">Подборка от {openCol.collection.owner} · {openCol.videos.length} видео</p>
              {openCol.videos.length === 0 && <p className="muted">В подборке пока пусто — добавляй видео из ленты кнопкой «В подборку».</p>}
              <div className="col-items">
                {openCol.videos.map((v) => (
                  <div className="col-item" key={v.id}>
                    <a href={`/video/${v.id}`}>{v.title}</a>
                    <span className="muted tiny">
                      👁 {v.views.toLocaleString('ru-RU')}
                      {v.duration > 0 && <> · ⏱ {fmtDuration(v.duration)}</>}
                    </span>
                    <button className="link-danger" onClick={() => removeFromCollection(openCol.collection.id, v.id)}>убрать</button>
                  </div>
                ))}
              </div>
              <ShareButton path={`/c/${openCol.collection.id}`} title={openCol.collection.title} className="full" />
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
