'use client';

// Верхняя навигация
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    fetch('/api/me')
      .then((r) => r.json())
      .then((d) => {
        if (alive) {
          setUser(d.user);
          setLoaded(true);
        }
      })
      .catch(() => setLoaded(true));
    return () => {
      alive = false;
    };
  }, [pathname]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/');
    router.refresh();
  }

  return (
    <nav className="navbar">
      <a href="/" className="brand">
        <svg viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">
          <defs>
            <linearGradient id="nv-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ff3d81" />
              <stop offset="1" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#nv-g)" />
          <path d="M26 20 L46 32 L26 44 Z" fill="#fff" />
        </svg>
        <span>ShiMoviles</span>
        <span className="jp">アニメ</span>
      </a>
      <div className="nav-links">
        <a href="/feed" className={pathname === '/feed' ? 'active' : ''}>Смотреть</a>
        {user && <a href="/profile" className={pathname === '/profile' ? 'active' : ''}>Профиль</a>}
        {user && user.is_admin === 1 && <a href="/admin" className={pathname === '/admin' ? 'active' : ''}>Админ</a>}
        {loaded && !user && <a href="/" className="btn small-btn">Войти</a>}
        {loaded && user && (
          <>
            <span className="user-chip" title={user.email}>{user.username}</span>
            <button className="icon-btn" onClick={logout} title="Выйти">⎋</button>
          </>
        )}
      </div>
    </nav>
  );
}
