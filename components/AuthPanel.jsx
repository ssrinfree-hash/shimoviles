'use client';

// Авторизация: вход и регистрация с капчей из реальных фото
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Captcha from './Captcha';

export default function AuthPanel() {
  const router = useRouter();
  const [tab, setTab] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaSelected, setCaptchaSelected] = useState([]);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const url = tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        tab === 'login'
          ? { login: email, password }
          : { username, email, password, captchaToken, captchaSelected };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        router.push('/feed');
        router.refresh();
      } else {
        setError(data.error || 'Что-то пошло не так');
        if (tab === 'register') setCaptchaKey((k) => k + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-panel">
      <div className="auth-tabs">
        <button className={tab === 'login' ? 'active' : ''} onClick={() => setTab('login')}>Вход</button>
        <button className={tab === 'register' ? 'active' : ''} onClick={() => setTab('register')}>Регистрация</button>
      </div>
      <form onSubmit={submit}>
        {tab === 'register' && (
          <label>
            <span>Ник</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="АнимеНиндзя" maxLength={30} required />
          </label>
        )}
        <label>
          <span>{tab === 'login' ? 'Email или ник' : 'Email'}</span>
          <input
            type={tab === 'login' ? 'text' : 'email'}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={tab === 'login' ? 'admin' : 'you@example.com'}
            required
          />
        </label>
        <label>
          <span>Пароль</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" minLength={6} required />
        </label>
        {tab === 'register' && (
          <Captcha token={captchaToken} setToken={setCaptchaToken} selected={captchaSelected} setSelected={setCaptchaSelected} refreshKey={captchaKey} />
        )}
        {error && <p className="error-msg">{error}</p>}
        <button className="btn full" type="submit" disabled={busy}>
          {busy ? 'Секунду…' : tab === 'login' ? 'Войти и смотреть' : 'Создать аккаунт'}
        </button>
      </form>
      <p className="muted tiny center">
        Подтверждение почты не нужно. Смотреть можно и <a href="/feed">без аккаунта</a> — но просмотры и
        комментарии засчитываются только зарегистрированным.
      </p>
    </div>
  );
}
