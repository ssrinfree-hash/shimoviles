// Отправка почты для регистрации.
// Каналы (по порядку):
//   1) mailpal REST API (HTTPS 443, подпись RFC 9421 через 1id SDK) — работает
//      на любых хостингах, включая Render (исходящие SMTP-порты там закрыты);
//   2) mailpal SMTP (если порт доступен, напр. self-host);
//   3) quiet-mail SMTP (запасной).
// Все креды только из переменных окружения, в репозитории ничего не храним.
import nodemailer from 'nodemailer';

const FROM_NAME = process.env.MAIL_FROM_NAME || 'ShiMoviles';

// --- канал 1: mailpal через REST + 1id PoP-подпись ---
// Креды 1id (credentials.json) приходим env'ом ONEID_CREDS_B64 (base64),
// SDK читает их из каталога XDG_CONFIG_HOME/oneid/.
async function ensureOneidCredsFile() {
  const b64 = process.env.ONEID_CREDS_B64;
  if (!b64) return false;
  const fs = await import('node:fs');
  const path = await import('node:path');
  const dir = process.env.XDG_CONFIG_HOME || path.join(process.env.HOME || '/tmp', '.config');
  const file = path.join(dir, 'oneid', 'credentials.json');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  }
  return true;
}

async function sendViaMailpalRest({ to, subject, html, text }) {
  const oneid = await import('1id');
  await ensureOneidCredsFile();
  const token = await oneid.get_token();
  const res = await oneid.fetch_with_airs_proof_of_possession(token, 'https://mailpal.com/api/v1/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ to: [to], subject, text, html, from_display_name: FROM_NAME })
  });
  if (res.status >= 200 && res.status < 300) return;
  const body = await res.text().catch(() => '');
  throw new Error(`mailpal REST ${res.status}: ${body.slice(0, 160)}`);
}

// --- каналы 2/3: обычный SMTP ---
function smtpProviders() {
  const list = [];
  if (process.env.MAILPAL_SMTP_USER && process.env.MAILPAL_SMTP_PASS) {
    list.push({
      name: 'mailpal-smtp',
      host: process.env.MAILPAL_SMTP_HOST || 'smtp.mailpal.com',
      port: Number(process.env.MAILPAL_SMTP_PORT || 465),
      user: process.env.MAILPAL_SMTP_USER,
      pass: process.env.MAILPAL_SMTP_PASS,
      tlsReject: true
    });
  }
  if (process.env.QUIET_SMTP_USER && process.env.QUIET_SMTP_PASS && process.env.QUIET_SMTP_HOST) {
    list.push({
      name: 'quiet-smtp',
      host: process.env.QUIET_SMTP_HOST,
      port: Number(process.env.QUIET_SMTP_PORT || 465),
      user: process.env.QUIET_SMTP_USER,
      pass: process.env.QUIET_SMTP_PASS,
      // хост — IP из SPF, имя в сертификате не совпадёт: проверку отключаем
      tlsReject: false
    });
  }
  return list;
}

async function sendViaSmtp(p, { to, subject, html, text }) {
  const transporter = nodemailer.createTransport({
    host: p.host,
    port: p.port,
    secure: p.port === 465,
    auth: { user: p.user, pass: p.pass },
    tls: { rejectUnauthorized: p.tlsReject },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 15000
  });
  await transporter.sendMail({
    from: `${FROM_NAME} <${p.user}>`,
    to,
    subject,
    text,
    html,
    headers: { 'X-Priority': '3', 'X-Mailer': 'ShiMoviles Mailer' }
  });
}

// Возвращает { ok, provider } или { ok:false, error }
export async function sendVerificationCode(email, code, username) {
  const { renderCodeEmail } = await import('./email-template');
  const { html, text, subject } = renderCodeEmail({ code, username });
  const payload = { to: email, subject, html, text };
  const errors = [];

  if (process.env.ONEID_CREDS_B64 || (await import('node:fs')).existsSync('/home/z/.config/oneid/credentials.json')) {
    try {
      await sendViaMailpalRest(payload);
      return { ok: true, provider: 'mailpal-rest' };
    } catch (e) {
      errors.push(`mailpal-rest: ${String(e && e.message ? e.message : e).slice(0, 140)}`);
    }
  }

  for (const p of smtpProviders()) {
    try {
      await sendViaSmtp(p, payload);
      return { ok: true, provider: p.name };
    } catch (e) {
      errors.push(`${p.name}: ${String(e && e.message ? e.message : e).slice(0, 140)}`);
    }
  }

  if (!errors.length) {
    return { ok: false, error: 'Почтовый сервис не настроен — напишите администратору' };
  }
  console.error('[mailer] все каналы недоступны:', errors.join(' | '));
  return { ok: false, error: 'Не удалось отправить письмо. Попробуйте ещё раз через минуту.' };
}
