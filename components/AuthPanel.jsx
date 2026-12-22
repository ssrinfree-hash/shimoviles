'use client';

// Авторизация: вход и регистрация с капчей + подтверждение email кодом из письма
import { useState, useEffect, useRef } from 'react';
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

  // шаг «введите код из письма»
  const [step, setStep] = useState('form'); // form | code
  const [pendingEmail, setPendingEmail] = useState('');
  const [code, setCode] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [shake, setShake] = useState(false);
  const codeRef = useRef(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeRef.current && codeRef.current.focus();
  }, [step]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload =
        tab === 'login'
          ? { login: email, password }
          : { username, email, password, captchaToken, captchaSelected };
      const res = await fetch(tab === 'login' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        if (data.needsCode) {
          setPendingEmail(email.trim().toLowerCase());
          setStep('code');
          setResendIn(45);
        } else {
          router.push('/feed');
          router.refresh();
        }
      } else {
        setError(data.error || 'Что-то пошло не так');
        if (tab === 'register') setCaptchaKey((k) => k + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    if (code.length !== 6 || busy) return;
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: pendingEmail, code })
      });
      const data = await res.json();
      if (res.ok) {
        router.push('/feed');
        router.refresh();
      } else {
        setError(data.error || 'Код не подошёл');
        setShake(true);
        setTimeout(() => setShake(false), 500);
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resendIn > 0 || busy) return;
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/resend-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: pendingEmail })
      });
      const data = await res.json();
      if (res.ok) {
        setResendIn(45);
        window.dispatchEvent(new CustomEvent('sm-toast', { detail: '❄ Новый код отправлен на почту' }));
      } else {
        setError(data.error || 'Не удалось отправить код');
      }
    } finally {
      setBusy(false);
    }
  }

  function backToForm() {
    setStep('form');
    setCode('');
    setError('');
    setCaptchaKey((k) => k + 1);
  }

  const masked = pendingEmail
    ? pendingEmail.replace(/^(.{2}).*(@.*)$/, '$1•••$2')
    : '';

  // ---- Шаг 2: ввод кода из письма ----
  if (step === 'code') {
    return (
      <div className="auth-panel">
        <div className="code-step-head">
          <span className="code-flake" aria-hidden="true">❄</span>
          <h3>Подтверди почту</h3>
          <p className="muted small">
            Отправили 6-значный код на <b>{masked}</b>. Введи его сюда — и аккаунт твой.
          </p>
        </div>
        <form onSubmit={verify} className={shake ? 'shake' : ''}>
          <input
            ref={codeRef}
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            maxLength={6}
            required
            aria-label="Код из письма"
          />
          {error && <p className="error-msg">{error}</p>}
          <button className="btn primary full" type="submit" disabled={busy || code.length !== 6}>
            {busy ? 'Проверяем…' : '🎁 Создать аккаунт'}
          </button>
          <div className="code-links">
            <button type="button" className="resend-btn" onClick={resend} disabled={resendIn > 0 || busy}>
              {resendIn > 0 ? `Отправить ещё раз (${resendIn}с)` : 'Отправить код ещё раз'}
            </button>
            <button type="button" className="link-danger" onClick={backToForm}>← изменить данные</button>
          </div>
        </form>
        <p className="muted tiny center">Не пришло письмо? Проверь папку «Спам» — иногда Дед Мороз путает адреса.</p>
      </div>
    );
  }

  // ---- Шаг 1: форма входа / регистрации ----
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
        <button className="btn primary full" type="submit" disabled={busy}>
          {busy ? 'Секунду…' : tab === 'login' ? 'Войти и смотреть' : '✉ Отправить код на почту'}
        </button>
      </form>
      <p className="muted tiny center">
        {tab === 'register' ? (
          <>Подтвердим почту кодом из письма — так честнее. Смотреть можно и <a href="/feed">без аккаунта</a>.</>
        ) : (
          <>Смотреть можно и <a href="/feed">без аккаунта</a> — но просмотры и комментарии засчитываются только зарегистрированным.</>
        )}
      </p>
    </div>
  );
}
