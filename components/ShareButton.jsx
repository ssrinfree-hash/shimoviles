'use client';

// Поделиться видео или подборкой
export default function ShareButton({ path, title, className = '' }) {
  async function share() {
    const url = `${window.location.origin}${path}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: title || 'ShiMoviles', url });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: 'Ссылка скопирована!' }));
    } catch {
      window.dispatchEvent(new CustomEvent('sm-toast', { detail: url }));
    }
  }
  return (
    <button className={`icon-btn share-btn ${className}`} onClick={share} title="Поделиться" aria-label="Поделиться">
      ↗ <span className="share-label">Поделиться</span>
    </button>
  );
}
