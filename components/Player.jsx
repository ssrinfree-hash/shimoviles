'use client';

// Собственный плеер ShiMoviles: кастомные контролы, водяной знак, жесты,
// поддержка HLS (hls.js) и прогрессивного mp4 через наш прокси-стриминг.
import { useRef, useState, useEffect, useCallback } from 'react';

function fmt(s) {
  if (!Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${ss < 10 ? '0' : ''}${ss}`;
}

export default function Player({
  src,
  type = 'mp4',
  active = true,
  autoPlay = false,
  startMuted = false,
  onWatched,
  onEnded,
  onError,
  onDuration
}) {
  const boxRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const watchedRef = useRef(false);
  const lastTap = useRef({ t: 0, side: '' });
  const hideTimer = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(startMuted);
  const [autoMuted, setAutoMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const [showUI, setShowUI] = useState(true);
  const [ripple, setRipple] = useState(null); // {dir, key}

  // ----- источник (HLS или mp4) -----
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    let cancelled = false;
    watchedRef.current = false;
    setProgress(0);
    setDuration(0);
    setBuffering(true);

    async function attach() {
      if (type === 'hls' && !video.canPlayType('application/vnd.apple.mpegurl')) {
        const Hls = (await import('hls.js')).default;
        if (cancelled) return;
        if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
          hlsRef.current = hls;
          hls.loadSource(src);
          hls.attachMedia(video);
          return;
        }
      }
      video.src = src;
    }
    attach();
    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [src, type]);

  // ----- воспроизведение активного видео -----
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (active) {
      if (autoPlay) {
        const p = video.play();
        if (p) {
          p.then(() => setAutoMuted(false)).catch(() => {
            video.muted = true;
            setMuted(true);
            setAutoMuted(true);
            video.play().catch(() => {});
          });
        }
      }
    } else {
      video.pause();
    }
  }, [active, autoPlay]);

  // ----- события video -----
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => {
      if (video.duration) setProgress(video.currentTime / video.duration);
      if (!watchedRef.current && video.currentTime >= 3) {
        watchedRef.current = true;
        onWatched && onWatched();
      }
    };
    const onMeta = () => {
      setDuration(video.duration || 0);
      if (onDuration && Number.isFinite(video.duration) && video.duration > 0) {
        onDuration(video.duration);
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onWait = () => setBuffering(true);
    const onPlaying = () => setBuffering(false);
    const onEnd = () => {
      setPlaying(false);
      onEnded && onEnded();
    };
    const onErr = () => {
      setBuffering(false);
      onError && onError();
    };
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('waiting', onWait);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('ended', onEnd);
    video.addEventListener('error', onErr);
    return () => {
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('waiting', onWait);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('ended', onEnd);
      video.removeEventListener('error', onErr);
    };
  }, [onWatched, onEnded, onError, onDuration]);

  // ----- автоскрытие контролов -----
  const pokeUI = useCallback(() => {
    setShowUI(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused) setShowUI(false);
    }, 2600);
  }, []);

  useEffect(() => {
    pokeUI();
    return () => hideTimer.current && clearTimeout(hideTimer.current);
  }, [pokeUI]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    pokeUI();
  }, [pokeUI]);

  const seekBy = useCallback((delta) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.min(Math.max(0, video.currentTime + delta), Math.max(0, video.duration - 0.2));
    setRipple({ dir: delta > 0 ? '+' : '−', key: Date.now() });
    setTimeout(() => setRipple(null), 550);
    pokeUI();
  }, [pokeUI]);

  // тап: одиночный — play/pause, двойной по краям — ±10 сек
  const onPointer = (e) => {
    const rect = boxRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const side = x < rect.width / 3 ? 'left' : x > (rect.width * 2) / 3 ? 'right' : 'center';
    const now = Date.now();
    const prev = lastTap.current;
    if (now - prev.t < 300 && prev.side === side && side !== 'center') {
      lastTap.current = { t: 0, side: '' };
      seekBy(side === 'left' ? -10 : 10);
      return;
    }
    lastTap.current = { t: now, side };
    setTimeout(() => {
      if (lastTap.current.t === now) {
        lastTap.current = { t: 0, side: '' };
        togglePlay();
      }
    }, 301);
  };

  const onKey = (e) => {
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowRight') seekBy(10);
    else if (e.key === 'ArrowLeft') seekBy(-10);
    else if (e.key === 'm') {
      const v = videoRef.current;
      if (v) {
        v.muted = !v.muted;
        setMuted(v.muted);
        setAutoMuted(false);
      }
    }
  };

  const toggleFullscreen = () => {
    const el = boxRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen && el.requestFullscreen();
  };

  const unmute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    setAutoMuted(false);
  };

  return (
    <div
      className="player-box"
      ref={boxRef}
      tabIndex={0}
      onPointerDown={onPointer}
      onMouseMove={pokeUI}
      onKeyDown={onKey}
      role="region"
      aria-label="Плеер ShiMoviles"
    >
      <video
        ref={videoRef}
        playsInline
        preload="metadata"
        muted={muted}
        loop={false}
      />

      {/* Водяной знак ShiMoviles — слева сверху, не мешает просмотру */}
      <div className={`watermark ${showUI ? '' : 'dim'}`}>
        <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true">
          <defs>
            <linearGradient id="wm-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ff3d81" />
              <stop offset="1" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#wm-g)" />
          <path d="M26 20 L46 32 L26 44 Z" fill="#fff" />
        </svg>
        <span>ShiMoviles</span>
      </div>

      {/* рипл от двойного тапа */}
      {ripple && (
        <div className="seek-ripple" key={ripple.key}>
          <span>{ripple.dir}10 сек</span>
        </div>
      )}

      {buffering && <div className="spinner" aria-label="Загрузка" />}

      {autoMuted && (
        <button className="unmute-hint" onClick={unmute}>
          🔇 Нажми для звука
        </button>
      )}

      {/* контролы */}
      <div className={`controls ${showUI ? '' : 'hidden'}`}>
        <div className="progress-row">
          <input
            type="range"
            min="0"
            max="1000"
            value={Math.round(progress * 1000)}
            onChange={(e) => {
              const video = videoRef.current;
              if (video && Number.isFinite(video.duration)) {
                video.currentTime = (Number(e.target.value) / 1000) * video.duration;
              }
              pokeUI();
            }}
            aria-label="Позиция"
          />
        </div>
        <div className="controls-row">
          <button onClick={togglePlay} aria-label={playing ? 'Пауза' : 'Играть'}>
            {playing ? '⏸' : '▶'}
          </button>
          <span className="time">{fmt(progress * duration)} / {fmt(duration)}</span>
          <button
            aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            onClick={() => {
              const v = videoRef.current;
              if (v) {
                v.muted = !v.muted;
                setMuted(v.muted);
                setAutoMuted(false);
              }
            }}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <span className="flex-grow" />
          <button onClick={toggleFullscreen} aria-label="На весь экран">⛶</button>
        </div>
      </div>
    </div>
  );
}
