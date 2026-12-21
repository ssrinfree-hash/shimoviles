'use client';

// Админ-панель: видео (добавить/удалить/продвинуть), пользователи (блок/права),
// модерация комментариев, статистика.
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { fmtDuration } from '@/lib/format';

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState('videos');
  const [me, setMe] = useState(null);
  const [ready, setReady] = useState(false);

  // видео
  const [videos, setVideos] = useState([]);
  const [vq, setVq] = useState('');
  // форма добавления: одиночное или массовое
  const [addMode, setAddMode] = useState('single'); // 'single' | 'bulk'
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [voice, setVoice] = useState('Русская озвучка');
  const [description, setDescription] = useState('');
  const [bulkLinks, setBulkLinks] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);
  // пользователи
  const [users, setUsers] = useState([]);
  // комментарии
  const [comments, setComments] = useState([]);
  // статистика
  const [stats, setStats] = useState(null);
  // модалка редактирования
  const [edit, setEdit] = useState(null);

  useEffect(() => {
    fetch('/api/me')
      .then((r) => r.json())
      .then((d) => {
        if (!d.user) {
          router.push('/');
        } else if (d.user.is_admin !== 1) {
          router.push('/feed');
        } else {
          setMe(d.user);
          setReady(true);
        }
      });
  }, [router]);

  const loadVideos = useCallback(async (q = '') => {
    const res = await fetch(`/api/admin/videos${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    if (res.ok) setVideos((await res.json()).videos);
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await fetch('/api/admin/users');
    if (res.ok) setUsers((await res.json()).users);
  }, []);

  const loadComments = useCallback(async () => {
    const res = await fetch('/api/admin/comments');
    if (res.ok) setComments((await res.json()).comments);
  }, []);

  const loadStats = useCallback(async () => {
    const res = await fetch('/api/admin/stats');
    if (res.ok) setStats((await res.json()).stats);
  }, []);

  useEffect(() => {
    if (!ready) return;
    loadVideos();
    loadStats();
  }, [ready, loadVideos, loadStats]);

  useEffect(() => {
    if (!ready) return;
    if (tab === 'users') loadUsers();
    if (tab === 'comments') loadComments();
    if (tab === 'stats') loadStats();
  }, [tab, ready, loadUsers, loadComments, loadStats]);

  async function addVideo(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/videos', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url, title, voice, description })
    });
    const d = await res.json();
    if (res.ok) {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Видео добавлено в каталог' }));
      setUrl('');
      setTitle('');
      setDescription('');
      loadVideos();
      loadStats();
    } else {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
    }
  }

  async function patchVideo(id, body) {
    const res = await fetch(`/api/admin/videos/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.ok) loadVideos();
    else {
      const d = await res.json();
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
    }
  }

  async function deleteVideo(id) {
    if (!confirm('Удалить видео вместе с комментариями и реакциями?')) return;
    const res = await fetch(`/api/admin/videos/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setVideos((prev) => prev.filter((v) => v.id !== id));
      loadStats();
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Видео удалено' }));
    }
  }

  async function patchUser(id, body) {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await res.json();
    if (res.ok) loadUsers();
    else window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
  }

  async function deleteUser(id) {
    if (!confirm('Удалить пользователя и весь его контент?')) return;
    const res = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== id));
      loadStats();
    } else window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
  }

  async function deleteComment(id) {
    const res = await fetch(`/api/admin/comments/${id}`, { method: 'DELETE' });
    if (res.ok) setComments((prev) => prev.filter((c) => c.id !== id));
  }

  async function saveEdit(e) {
    e.preventDefault();
    await patchVideo(edit.id, { title: edit.title, voice: edit.voice, description: edit.description });
    setEdit(null);
  }

  // Массовое добавление: список ссылок, по одной в строке (или «Название | ссылка»)
  async function addBulk(e) {
    e.preventDefault();
    if (!bulkLinks.trim() || bulkBusy) return;
    setBulkBusy(true);
    setBulkResult(null);
    try {
      const res = await fetch('/api/admin/videos/bulk', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ links: bulkLinks, voice })
      });
      const d = await res.json();
      if (res.ok) {
        setBulkResult(d);
        loadVideos(vq);
        loadStats();
        window.dispatchEvent(new CustomEvent('sm-toast', {
          detail: `Добавлено: ${d.addedCount} · пропущено: ${d.skippedCount} · ошибок: ${d.errorCount}`
        }));
        if (d.addedCount > 0) setBulkLinks('');
      } else {
        window.dispatchEvent(new CustomEvent('sm-toast', { detail: d.error || 'Ошибка' }));
      }
    } finally {
      setBulkBusy(false);
    }
  }

  if (!ready) return <main className="page"><div className="spinner" /></main>;

  return (
    <main className="page">
      <h1>⚙ Админ-панель ShiMoviles</h1>
      <div className="auth-tabs admin-tabs">
        <button className={tab === 'videos' ? 'active' : ''} onClick={() => setTab('videos')}>Видео</button>
        <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>Пользователи</button>
        <button className={tab === 'comments' ? 'active' : ''} onClick={() => setTab('comments')}>Комментарии</button>
        <button className={tab === 'stats' ? 'active' : ''} onClick={() => setTab('stats')}>Статистика</button>
      </div>

      {tab === 'videos' && (
        <>
          <section className="admin-card">
            <h2>➕ Добавить видео</h2>
            <p className="muted small">
              Прямая ссылка на mp4 или m3u8 (например, из облачного хранилища). Источник для пользователей
              скрыт — стриминг идёт через наш прокси. Длительность новых mp4 определяется автоматически.
            </p>
            <div className="auth-tabs admin-addtabs">
              <button type="button" className={addMode === 'single' ? 'active' : ''} onClick={() => setAddMode('single')}>Одиночно</button>
              <button type="button" className={addMode === 'bulk' ? 'active' : ''} onClick={() => setAddMode('bulk')}>Массово</button>
            </div>
            {addMode === 'single' ? (
              <form onSubmit={addVideo} className="admin-form">
                <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/file/…mp4?mode=dl" required />
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название (рус.)" required />
                <select value={voice} onChange={(e) => setVoice(e.target.value)} aria-label="Озвучка">
                  <option>Русская озвучка</option>
                  <option>Без озвучки</option>
                </select>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Описание (необязательно)" rows={2} />
                <button className="btn primary" type="submit">Добавить</button>
              </form>
            ) : (
              <form onSubmit={addBulk} className="admin-form">
                <textarea
                  className="bulk-links"
                  value={bulkLinks}
                  onChange={(e) => setBulkLinks(e.target.value)}
                  placeholder={'https://…/file/…mp4?mode=dl\nhttps://…/file/…mp4?mode=dl\nhttps://…/file/…mp4?mode=dl'}
                  rows={7}
                  required
                />
                <p className="muted tiny">
                  По одной ссылке в строке, до 200 за раз. Необязательно: «Название | ссылка». Дубликаты
                  пропускаются, названия без указания станут «Аниме-трейлер #N».
                </p>
                <select value={voice} onChange={(e) => setVoice(e.target.value)} aria-label="Озвучка для всех">
                  <option>Русская озвучка</option>
                  <option>Без озвучки</option>
                </select>
                <button className="btn primary" type="submit" disabled={bulkBusy}>
                  {bulkBusy ? 'Добавляю…' : 'Добавить пачку'}
                </button>
              </form>
            )}
            {addMode === 'bulk' && bulkResult && (
              <div className="bulk-result">
                <p>
                  ✅ Добавлено: <b>{bulkResult.addedCount}</b> · ⏭ Пропущено: <b>{bulkResult.skippedCount}</b> ·
                  ⚠️ Ошибок: <b>{bulkResult.errorCount}</b>
                </p>
                {bulkResult.added.length > 0 && (
                  <p className="muted small">Новые: {bulkResult.added.map((v) => `«${v.title}»`).join(', ')}</p>
                )}
                {bulkResult.skipped.length > 0 && (
                  <p className="muted small">Пропущены (дубликат): {bulkResult.skipped.map((s) => s.line).join('; ')}</p>
                )}
                {bulkResult.errors.length > 0 && (
                  <p className="small" style={{ color: '#ff8fb0' }}>
                    Ошибки: {bulkResult.errors.map((s) => `${s.line} — ${s.error}`).join('; ')}
                  </p>
                )}
              </div>
            )}
          </section>
          <section className="admin-card">
            <h2>🎬 Каталог ({videos.length})</h2>
            <div className="admin-search">
              <input value={vq} onChange={(e) => { setVq(e.target.value); loadVideos(e.target.value); }} placeholder="Поиск по названию…" />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>ID</th><th>Название</th><th>⏱</th><th>👁</th><th>💬</th><th>Действия</th></tr>
                </thead>
                <tbody>
                  {videos.map((v) => (
                    <tr key={v.id}>
                      <td>{v.id}</td>
                      <td className="admin-title-cell">
                        {v.isBoosted && <span className="boost-chip">ТОП</span>}
                        {v.title}
                      </td>
                      <td>{v.duration > 0 ? fmtDuration(v.duration) : '—'}</td>
                      <td>{v.views}</td>
                      <td>{v.comments}</td>
                      <td className="admin-actions">
                        <button className="btn small-btn" onClick={() => patchVideo(v.id, { is_boosted: !v.isBoosted })}>
                          {v.isBoosted ? 'Снять ТОП' : 'Продвинуть'}
                        </button>
                        <button className="btn small-btn ghost" onClick={() => setEdit({ id: v.id, title: v.title, voice: v.voice, description: v.description })}>✎</button>
                        <button className="btn small-btn danger" onClick={() => deleteVideo(v.id)}>🗑</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'users' && (
        <section className="admin-card">
          <h2>👥 Пользователи ({users.length})</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>ID</th><th>Ник</th><th>Email</th><th>👁</th><th>💬</th><th>Статус</th><th>Действия</th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.is_blocked ? 'row-blocked' : ''}>
                    <td>{u.id}</td>
                    <td>{u.username}</td>
                    <td className="admin-email">{u.email}</td>
                    <td>{u.watched}</td>
                    <td>{u.comments}</td>
                    <td>
                      {u.is_admin ? <span className="chip admin-chip">админ</span> : ''}
                      {u.is_blocked ? <span className="chip blocked-chip">заблокирован</span> : ''}
                    </td>
                    <td className="admin-actions">
                      <button className="btn small-btn" onClick={() => patchUser(u.id, { is_blocked: !u.is_blocked })}>
                        {u.is_blocked ? 'Разблокировать' : 'Заблокировать'}
                      </button>
                      <button className="btn small-btn ghost" onClick={() => patchUser(u.id, { is_admin: !u.is_admin })}>
                        {u.is_admin ? 'Снять админа' : 'Сделать админом'}
                      </button>
                      <button className="btn small-btn danger" onClick={() => deleteUser(u.id)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'comments' && (
        <section className="admin-card">
          <h2>💬 Модерация комментариев</h2>
          {comments.length === 0 && <p className="muted">Комментариев нет.</p>}
          <div className="admin-comments">
            {comments.map((c) => (
              <div className="admin-comment" key={c.id}>
                <div className="comment-meta">
                  <b>{c.username}</b>
                  <span className="muted tiny">→ «{c.video_title}» · {c.created_at}</span>
                  <button className="link-danger" onClick={() => deleteComment(c.id)}>удалить</button>
                </div>
                <p>{c.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'stats' && stats && (
        <section className="admin-card">
          <h2>📊 Статистика</h2>
          <div className="stat-grid">
            <div className="stat-card"><b>{stats.users}</b><span>пользователей</span></div>
            <div className="stat-card"><b>{stats.blocked}</b><span>заблокировано</span></div>
            <div className="stat-card"><b>{stats.videos}</b><span>видео в каталоге</span></div>
            <div className="stat-card"><b>{stats.views.toLocaleString('ru-RU')}</b><span>просмотров всего</span></div>
            <div className="stat-card"><b>{stats.reactions}</b><span>эмоций</span></div>
            <div className="stat-card"><b>{stats.comments}</b><span>комментариев</span></div>
            <div className="stat-card"><b>{stats.collections}</b><span>подборок</span></div>
          </div>
        </section>
      )}

      {edit && (
        <div className="modal-overlay" onClick={() => setEdit(null)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={saveEdit}>
            <h3>Редактировать видео</h3>
            <label><span>Название</span>
              <input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            </label>
            <label><span>Озвучка</span>
              <select value={edit.voice} onChange={(e) => setEdit({ ...edit, voice: e.target.value })}>
                <option>Русская озвучка</option>
                <option>Без озвучки</option>
              </select>
            </label>
            <label><span>Описание</span>
              <textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} rows={3} />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Отмена</button>
              <button type="submit" className="btn primary">Сохранить</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
