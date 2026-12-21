'use client';

// Капча: сетка 3×3 из реальных фотографий, отметь все фото нужной категории
import { useState, useEffect } from 'react';

export default function Captcha({ token, setToken, selected, setSelected, refreshKey }) {
  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  async function load() {
    setLoading(true);
    setFailed(false);
    setSelected([]);
    try {
      const res = await fetch('/api/captcha');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setChallenge(data);
      setToken(data.token);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  function toggle(i) {
    if (selected.includes(i)) setSelected(selected.filter((x) => x !== i));
    else setSelected([...selected, i]);
  }

  return (
    <div className="captcha">
      <div className="captcha-head">
        <span>{challenge ? challenge.question : 'Проверка, что ты человек…'}</span>
        <button type="button" className="icon-btn" onClick={load} title="Обновить">↻</button>
      </div>
      {loading && <div className="captcha-grid loading"><div className="spinner" /></div>}
      {!loading && failed && <p className="small link-danger">Капча не загрузилась. Обновите.</p>}
      {!loading && challenge && (
        <div className="captcha-grid">
          {challenge.tiles.map((src, i) => (
            <button
              type="button"
              key={`${src}-${i}`}
              className={`captcha-tile ${selected.includes(i) ? 'selected' : ''}`}
              onClick={() => toggle(i)}
              aria-label={`Плитка ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" />
              {selected.includes(i) && <span className="tick">✓</span>}
            </button>
          ))}
        </div>
      )}
      <p className="muted tiny">Отметьте все подходящие изображения и продолжите</p>
    </div>
  );
}
