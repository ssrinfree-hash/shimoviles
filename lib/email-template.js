// Новогодний HTML-шаблон письма с кодом подтверждения.
// Только inline-стили (почтовые клиенты режут <style>), без внешних картинок
// — так письмо не помечается как спам и одинаково выглядит везде.

const C = {
  bg: '#07070c',
  card: '#12121a',
  cardLine: '#26263a',
  text: '#f5f5f7',
  muted: '#a1a1ad',
  red: '#ff375f',
  redDeep: '#d92d4d',
  green: '#30d158',
  gold: '#ffd60a'
};

const F = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// Снежинки-декор по углам карточки (юникод — рендерится всюду)
function flake(size, opacity, top, bottom, left, right) {
  const pos = {};
  if (top !== undefined) pos.top = top;
  if (bottom !== undefined) pos.bottom = bottom;
  if (left !== undefined) pos.left = left;
  if (right !== undefined) pos.right = right;
  const style = Object.entries({
    position: 'absolute',
    'font-size': size + 'px',
    color: '#ffffff',
    opacity,
    'line-height': '1',
    ...pos
  })
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  return `<span style="${style}">&#10052;</span>`;
}

function codeBox(ch) {
  return `<td style="padding:0 4px">
    <div style="width:52px;height:64px;background:#0c0c14;border:1px solid ${C.cardLine};
      border-top-color:#3a3a52;border-radius:14px;display:inline-block;line-height:62px;
      text-align:center;font-family:${F};font-size:30px;font-weight:700;color:${C.text};
      letter-spacing:0">&nbsp;${ch}&nbsp;</div>
  </td>`;
}

export function renderCodeEmail({ code, username }) {
  const digits = String(code).split('');
  const name = username ? escapeHtml(username) : 'друг';
  const year = new Date().getFullYear();

  const html = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Код подтверждения ShiMoviles</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${F};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Код подтверждения: ${code}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg};padding:32px 12px;">
<tr><td align="center">

  <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;">
    <tr><td align="center" style="padding:0 0 18px">
      <span style="font-family:${F};font-size:24px;font-weight:800;color:${C.text};letter-spacing:.4px">
        Shi<span style="color:${C.red}">Moviles</span>
        <span style="font-size:13px;font-weight:600;color:${C.muted};letter-spacing:2px">&nbsp;アニメ</span>
      </span>
    </td></tr>

    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
        style="background:${C.card};border:1px solid ${C.cardLine};border-top-color:#33334a;border-radius:24px;">
        <tr><td style="height:6px;background:linear-gradient(90deg,${C.red},${C.redDeep} 40%,${C.green} 70%,${C.gold});border-radius:24px 24px 0 0;font-size:0;line-height:6px;">&nbsp;</td></tr>
        <tr><td style="position:relative;padding:34px 34px 30px;background:${C.card};border-radius:0 0 24px 24px;">

          ${flake(26, 0.35, '10px', undefined, '14px', undefined)}
          ${flake(16, 0.22, undefined, '16px', undefined, '18px')}

          <p style="margin:0 0 6px;font-family:${F};font-size:15px;color:${C.green};font-weight:700;letter-spacing:1.2px;text-transform:uppercase">
            &#10024; Новогодняя регистрация
          </p>
          <h1 style="margin:0 0 10px;font-family:${F};font-size:26px;font-weight:800;color:${C.text};letter-spacing:.2px">
            Привет, ${name}!
          </h1>
          <p style="margin:0 0 22px;font-family:${F};font-size:15px;line-height:1.6;color:${C.muted}">
            Чтобы закончить регистрацию на ShiMoviles, введи этот код на сайте.
            Код живёт <b style="color:${C.text}">10 минут</b> — успей до боя курантов &#127876;
          </p>

          <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
            <tr>${digits.map(codeBox).join('')}</tr>
          </table>

          <div style="background:#0c0c14;border:1px solid ${C.cardLine};border-radius:14px;padding:14px 16px;margin:0 0 22px;">
            <p style="margin:0;font-family:${F};font-size:13px;line-height:1.65;color:${C.muted}">
              &#10052;&nbsp; Если код не подходит или истёк — на экране ввода есть кнопка
              «Отправить код ещё раз».<br>
              &#127877;&nbsp; Ты не запрашивал код? Просто игнорируй письмо — аккаунт без кода не создаётся.
            </p>
          </div>

          <p style="margin:0;font-family:${F};font-size:12px;line-height:1.6;color:${C.muted}">
            Это автоматическое письмо ShiMoviles — сервиса аниме-трейлеров в русской озвучке.<br>
            Отвечать на него не нужно.
          </p>
        </td></tr>
      </table>
    </td></tr>

    <tr><td align="center" style="padding:18px 0 0">
      <p style="margin:0;font-family:${F};font-size:12px;color:${C.muted}">
        © ${year} ShiMoviles &#10052; С наступающим!
      </p>
    </td></tr>
  </table>

</td></tr>
</table>
</body></html>`;

  const text = [
    'Привет, ' + (username || 'друг') + '!',
    '',
    'Код подтверждения регистрации на ShiMoviles: ' + code,
    'Код действует 10 минут.',
    '',
    'Если ты не запрашивал код — просто проигнорируй это письмо, аккаунт не будет создан.',
    '',
    'ShiMoviles — аниме-трейлеры в русской озвучке'
  ].join('\n');

  return { html, text, subject: `${code} — код подтверждения ShiMoviles` };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
