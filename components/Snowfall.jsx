'use client';

// Новогодний снег: canvas-оверлей поверх всего интерфейса.
// Три слоя глубины, мягкий дрейф и порывы ветра, мерцание ближних снежинок.
// Уважает prefers-reduced-motion, ставится на паузу в фоновой вкладке,
// не показывается на странице встраивания (чистый iframe).
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const PALETTE = [
  [255, 255, 255],
  [228, 240, 255],
  [212, 228, 255]
];

export default function Snowfall() {
  const pathname = usePathname();
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/embed')) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined; // без движения снег не рисуем вовсе

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let running = true;
    let t = 0;
    const flakes = [];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // плотность — от площади, с потолком, чтобы не задыхалось на 4k
    function targetCount() {
      return Math.min(150, Math.round((W * H) / 11000));
    }

    function spawn(initial) {
      const layer = Math.random() < 0.55 ? 0 : Math.random() < 0.65 ? 1 : 2; // дальний/средний/ближний
      const size = [1.4, 2.4, 3.8][layer] * (0.75 + Math.random() * 0.5);
      const [r, g, b] = PALETTE[(Math.random() * PALETTE.length) | 0];
      return {
        x: Math.random() * W,
        y: initial ? Math.random() * H : -8,
        size,
        layer,
        speed: [14, 26, 44][layer] * (0.8 + Math.random() * 0.45), // px/сек
        sway: 8 + Math.random() * 22,
        swaySpeed: 0.3 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        alpha: [0.35, 0.55, 0.8][layer] * (0.8 + Math.random() * 0.25),
        color: `${r},${g},${b}`,
        twinkle: layer === 2 && Math.random() < 0.35
      };
    }

    resize();
    for (let i = 0; i < targetCount(); i++) flakes.push(spawn(true));

    function draw() {
      t += 1 / 60;
      ctx.clearRect(0, 0, W, H);
      const gust = Math.sin(t * 0.11) * 14 + Math.sin(t * 0.043 + 2) * 22; // медленные порывы ветра
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed / 60;
        f.x += (Math.sin(t * f.swaySpeed + f.phase) * f.sway + gust * (f.layer + 1) * 0.4) / 60;
        if (f.y > H + 10 || f.x < -20 || f.x > W + 20) {
          flakes[i] = spawn(false);
          continue;
        }
        let alpha = f.alpha;
        if (f.twinkle) alpha *= 0.65 + 0.35 * Math.sin(t * 2.2 + f.phase * 3);
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${f.color},${alpha.toFixed(3)})`;
        ctx.fill();
      }
      if (running) raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);

    // подгоняем плотность при ресайзе
    let resizeTimer = null;
    const onResize = () => {
      resize();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const want = targetCount();
        while (flakes.length > want) flakes.pop();
        while (flakes.length < want) flakes.push(spawn(true));
      }, 200);
    };
    const onVis = () => {
      running = !document.hidden;
      if (running) {
        t = 0;
        raf = requestAnimationFrame(draw);
      } else {
        cancelAnimationFrame(raf);
      }
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [pathname]);

  if (pathname && pathname.startsWith('/embed')) return null;

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
}
