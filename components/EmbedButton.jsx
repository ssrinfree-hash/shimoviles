'use client';

// Кнопка «Встроить»: код iframe для вставки видео на сторонний сайт
import { useState } from 'react';

export default function EmbedButton({ videoId, title, className = '' }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  function code(origin) {
    return `<iframe src="${origin}/embed/${videoId}" width="560" height="315" style="border:0;border-radius:16px" allow="autoplay; fullscreen; encrypted-media" allowfullscreen title="${title || 'ShiMoviles'}"></iframe>`;
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code(window.location.origin));
      setCopied(true);
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Код встраивания скопирован!' }));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Скопируйте код вручную' }));
    }
  }

  return (
    <span className={`atc-wrap ${className}`}>
      <button className="icon-btn" onClick={() => setOpen(!open)} title="Встроить на свой сайт" aria-label="Встроить">
        ⧉<span className="share-label">Встроить</span>
      </button>
      {open && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="modal embed-modal" role="dialog" aria-label="Код встраивания">
            <div className="comments-head">
              <h3>⧉ Встроить на сайт</h3>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Закрыть">✕</button>
            </div>
            <p className="muted small">
              Вставьте этот код в страницу своего сайта — плеер ShiMoviles с водяным знаком будет работать прямо у вас.
            </p>
            <textarea className="embed-code" readOnly value={code('<ваш-домен-ShiMoviles>')} rows={3} onFocus={(e) => e.target.select()} />
            <p className="muted tiny">Замените <code>{'<ваш-домен-ShiMoviles>'}</code> на адрес сайта, либо скопируйте готовый код с текущим доменом.</p>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setOpen(false)}>Закрыть</button>
              <button className="btn primary" onClick={copyCode}>{copied ? '✓ Скопировано' : 'Скопировать код'}</button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
