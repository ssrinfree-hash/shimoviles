'use client';

// Всплывающие уведомления (sm-toast через window events)
import { useState, useEffect } from 'react';

export default function Toaster() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const onToast = (e) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, text: e.detail }]);
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
    };
    window.addEventListener('sm-toast', onToast);
    return () => window.removeEventListener('sm-toast', onToast);
  }, []);

  return (
    <div className="toaster">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>{t.text}</div>
      ))}
    </div>
  );
}
