'use client';

// Верхняя навигация + новогодняя гирлянда
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const GARLAND = Array.from({ length: 16 }, (_, i) => i);

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // На странице встраивания навигации нет — iframe-режим чистый
  if (pathname && pathname.startsWith('/embed')) return null;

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
      <div className="garland" aria-hidden="true">
        {GARLAND.map((i) => (
          <i key={i} />
        ))}
      </div>
      <a href="/" className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={34} height={34} />
        <span>ShiMoviles</span>
        <span className="jp">アニメ</span>
        <span className="brand-flake" aria-hidden="true">❄</span>
      </a>
      <div className="nav-links">
        <a href="/feed" className={pathname === '/feed' ? 'active' : ''}>Смотреть</a>
        {user && <a href="/profile" className={pathname === '/profile' ? 'active' : ''}>Профиль</a>}
        {user && user.is_admin === 1 && <a href="/admin" className={pathname === '/admin' ? 'active' : ''}>Админ</a>}
        {loaded && !user && <a href="/" className="btn small-btn festive">Войти</a>}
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
