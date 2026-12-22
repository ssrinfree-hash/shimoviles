// Отправка почты: основной канал — mailpal.com (SMTP), запасной — quiet-mail.com.
// Все креды только из переменных окружения, в коде ничего не храним.
import nodemailer from 'nodemailer';

const FROM_NAME = process.env.MAIL_FROM_NAME || 'ShiMoviles';

function providers() {
  const list = [];
  if (process.env.MAILPAL_SMTP_USER && process.env.MAILPAL_SMTP_PASS) {
    list.push({
      name: 'mailpal',
      host: process.env.MAILPAL_SMTP_HOST || 'smtp.mailpal.com',
      port: Number(process.env.MAILPAL_SMTP_PORT || 465),
      user: process.env.MAILPAL_SMTP_USER,
      pass: process.env.MAILPAL_SMTP_PASS
    });
  }
  if (process.env.QUIET_SMTP_USER && process.env.QUIET_SMTP_PASS && process.env.QUIET_SMTP_HOST) {
    list.push({
      name: 'quiet',
      host: process.env.QUIET_SMTP_HOST,
      port: Number(process.env.QUIET_SMTP_PORT || 465),
      user: process.env.QUIET_SMTP_USER,
      pass: process.env.QUIET_SMTP_PASS,
      // хост может быть IP (SPF-запись) — тогда проверка имени сертификата не пройдёт
      tlsReject: process.env.QUIET_SMTP_INSECURE === '0' ? true : false
    });
  }
  return list;
}

async function sendVia(p, { to, subject, html, text }) {
  const transporter = nodemailer.createTransport({
    host: p.host,
    port: p.port,
    secure: p.port === 465,
    auth: { user: p.user, pass: p.pass },
    tls: { rejectUnauthorized: p.tlsReject !== false },
    // короткие таймауты: не держим запрос регистрации надолго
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
  const list = providers();
  if (!list.length) {
    return { ok: false, error: 'Почтовый сервис не настроен — напишите администратору' };
  }
  const errors = [];
  for (const p of list) {
    try {
      await sendVia(p, { to: email, subject, html, text });
      return { ok: true, provider: p.name };
    } catch (e) {
      errors.push(`${p.name}: ${String(e && e.message ? e.message : e).slice(0, 140)}`);
    }
  }
  console.error('[mailer] все каналы недоступны:', errors.join(' | '));
  return { ok: false, error: 'Не удалось отправить письмо. Попробуйте ещё раз через минуту.' };
}
