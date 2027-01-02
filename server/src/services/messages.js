const crypto = require('crypto');
const { env } = require('../config/env');
const { TEXTS } = require('../i18n/notifications');
const { cityName } = require('../i18n/cities');
const { TYPES } = require('../models/notifications');
const { escapeHtml } = require('./mailer');

const site = (link = '/') => `${env.publicUrl}${link}`;

const formatWhen = (date, language) =>
  new Intl.DateTimeFormat(`${language}-IN`, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(date));

const formatMoney = (rupees, language) => `₹${Number(rupees).toLocaleString(`${language}-IN`)}`;

/** The stored facts as text in one language. */
function readable(params, language) {
  return {
    ...params,
    from: cityName(params.from, language),
    to: cityName(params.to, language),
    when: params.when && formatWhen(params.when, language),
    before: params.before && formatWhen(params.before, language),
    refund: params.refund !== undefined && formatMoney(params.refund, language),
    total: params.total !== undefined && formatMoney(params.total, language),
    seats: (params.passengers || []).map((p) => p.seat).join(', '),
  };
}

/** The title and sentence of a notification. Falls back to English. */
function describe({ type, params }, language = 'en') {
  if (type === 'offer') {
    const own = params.texts?.[language];
    return own?.title ? own : params.texts.en;
  }
  const lang = TEXTS[language] ? language : 'en';
  const [title, body] = TEXTS[lang][type] || TEXTS.en[type];
  const values = readable(params, lang);
  const fill = (text) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] || '');
  return { title: fill(title), body: fill(body) };
}

/* Stopping offers from an email works without a login, so the link carries a signature. */
const sign = (userId) =>
  crypto.createHmac('sha256', env.jwtSecret).update(`stop-offers:${userId}`).digest('base64url');

const stopOffersToken = (userId) => `${userId}.${sign(userId)}`;

function readStopOffersToken(token) {
  const [userId = '', given = ''] = String(token || '').split('.');
  const expected = Buffer.from(sign(userId));
  const received = Buffer.from(given);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received) ? userId : null;
}

/** Everything an email needs: subject, plain text, HTML and headers. */
function buildEmail(notification, user) {
  const language = TEXTS[user.language] ? user.language : 'en';
  const words = { ...TEXTS.en.email, ...TEXTS[language].email };
  const { type, params } = notification;
  const { title, body } = describe(notification, language);
  const values = readable(params, language);
  const isOffer = type === 'offer';

  const rows = [
    ['reference', params.reference],
    ['route', params.from && `${values.from} - ${values.to}`],
    ['bus', params.operator && `${params.operator}, ${params.busNumber}`],
    ['boarding', params.boarding && `${params.boarding}, ${values.when}`],
    ['before', values.before],
    ['dropping', params.dropping],
    ['passengers', (params.passengers || []).map((p) => `${p.name} (${p.seat})`).join(', ')],
    ['total', type === 'booking_confirmed' && values.total],
    ['refund', values.refund],
    ['note', params.note],
  ].filter(([, value]) => value);

  const button = {
    url: site(notification.link),
    text: words[isOffer ? 'openOffer' : params.reference ? 'openTicket' : 'openSite'],
  };
  const settings = site('/notifications/settings');
  const stop = isOffer && site(`/stop-offers?token=${stopOffersToken(user._id)}`);
  const hello = words.hello.replace('{name}', user.name);

  const text = [
    hello,
    '',
    body,
    '',
    ...rows.map(([key, value]) => `${words[key]}: ${value}`),
    ...(rows.length ? [''] : []),
    `${button.text}: ${button.url}`,
    '',
    words.why,
    `${words.settings}: ${settings}`,
    ...(stop ? [`${words.unsubscribe}: ${stop}`] : []),
  ].join('\n');

  const cell = 'padding:8px 0;border-bottom:1px solid #eceaf2;vertical-align:top';
  const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:24px 12px;background:#f3f3f8;color:#241c2e;font:16px/1.5 'Nirmala UI','Noto Sans',Arial,sans-serif">
<div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden">
<div style="background:#c4162f;color:#ffffff;padding:16px 24px;font-size:22px;font-weight:bold">ReddBus</div>
<div style="padding:24px">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25">${escapeHtml(title)}</h1>
<p style="margin:0 0 8px">${escapeHtml(hello)}</p>
<p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(body)}</p>
${rows.length ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 20px">${rows
    .map(([key, value]) => `<tr><td style="${cell};color:#625a70;padding-right:16px">${escapeHtml(words[key])}</td><td style="${cell};font-weight:bold">${escapeHtml(value)}</td></tr>`)
    .join('')}</table>` : ''}
<a href="${escapeHtml(button.url)}" style="display:inline-block;background:#c4162f;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:9px">${escapeHtml(button.text)}</a>
</div>
<div style="padding:16px 24px;border-top:1px solid #eceaf2;color:#625a70;font-size:13px">${escapeHtml(words.why)}<br>
<a href="${escapeHtml(settings)}" style="color:#625a70">${escapeHtml(words.settings)}</a>${
    stop ? ` &nbsp; <a href="${escapeHtml(stop)}" style="color:#625a70">${escapeHtml(words.unsubscribe)}</a>` : ''
  }</div></div></body></html>`;

  // Mail programs show their own unsubscribe button for these headers.
  const headers = stop && {
    'List-Unsubscribe': `<${site(`/api/notifications/stop-offers?token=${stopOffersToken(user._id)}`)}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
  return { subject: title, text, html, headers: headers || undefined };
}

const topicOf = (type) => TYPES[type];

module.exports = { describe, buildEmail, topicOf, stopOffersToken, readStopOffersToken };
