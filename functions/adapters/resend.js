'use strict';
// Mail through Resend (the cost model's pick). The mail port every module uses is ctx.mail.send({uid, template, url, expiresAt}).
// Docs: https://resend.com/docs/api-reference/emails/send-email  (POST https://api.resend.com/emails, Bearer key, body from/to/subject/html/text,
//       optional Idempotency-Key <=256 chars valid 24 h, answer {id})   errors: https://resend.com/docs/api-reference/errors
// Status: built, not tested live. Switch on: secrets RESEND_API_KEY, MAIL_FROM ("Wrenna <hello@your-verified-domain>"), flag adapters.resend.enabled.
// Ops alerts (sendOps) go to OPS_ALERT_EMAIL, the CEO's own address (a secret, never in the repo); fixed wording, facts are short plain lines.
// The address is read from the sign-in record (ctx.auth.email) at send time; it is never stored, logged or put in a Firestore doc.
// Sent: account mail (export link) and the daily brief, which a person switches on themselves. No marketing, no tracking pixels.
// The wording is fixed here; the variables are the export link and the brief's counts (never titles, names or amounts).
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const http = require('../lib/http');
const base = require('./base');
const { NAME } = require('../config/brand');

const SECRETS = ['RESEND_API_KEY', 'MAIL_FROM'];
const URL_OK = /^https:\/\/[^\s<>"']{10,2000}$/;
const { escHtml: esc } = require('../lib/html');
const count = (n, one, many) => (n > 0 ? `${Math.floor(n)} ${n === 1 ? one : many}` : '');
const TEMPLATES = {
  brief: ({ counts = {} }) => {
    const line = [count(counts.tasks, 'task is due', 'tasks are due'), count(counts.bills, 'bill is due soon', 'bills are due soon')].filter(Boolean).join(' and ') || 'Nothing is due';
    return { subject: 'Your day', text: `${line} today.\n\nOpen ${NAME} to see your day. To stop this email, press "Stop email" on the Daily brief card.`,
      html: `<p>${esc(line)} today.</p><p>Open ${NAME} to see your day. To stop this email, press &quot;Stop email&quot; on the Daily brief card.</p>` };
  },
  export: ({ url, expiresAt, now }) => {
    const days = Math.max(1, Math.round((expiresAt - now) / 86400000)) || 7;
    return { subject: `Your ${NAME} data export is ready`,
      text: `Your export is ready. Download it here (the link works for ${days} days):\n\n${url}\n\nIf you did not ask for this, change your password and ignore this email.`,
      html: `<p>Your export is ready. The link works for ${days} days.</p><p><a href="${esc(url)}">Download your data</a></p><p>If you did not ask for this, change your password and ignore this email.</p>` };
  },
};
const special = (r) => {
  const name = r.json && r.json.name;
  if (r.status === 429 && /quota/.test(name || '')) return 'mail.outOfCredit';                    // daily_quota_exceeded, monthly_quota_exceeded
  if (r.status === 403 && name === 'validation_error') return 'mail.badRequest';                 // unverified sending domain: our setup, not the key
  if (r.status === 409 && name === 'concurrent_idempotent_requests') return 'mail.rateLimited';
  if (r.status === 409 && name === 'invalid_idempotent_request') return 'mail.badRequest';
  if (r.status === 422 || (r.status === 400 && name === 'validation_error')) return 'mail.badRequest';
  if (r.status === 401 || (r.status === 403 && /api_key/.test(name || ''))) return 'mail.badKey';
  if (r.ok && !(r.json && typeof r.json.id === 'string')) return 'mail.malformed';
  return null;
};
async function send(ctx, { uid, template, url, expiresAt, counts, day }) {
  await base.requireOn(ctx, 'resend', 'mail', SECRETS);
  const tpl = TEMPLATES[template]; if (!tpl || (template === 'export' && !URL_OK.test(String(url || '')))) fail('input.invalid');
  const to = await ctx.auth.email(uid); if (!to) fail('mail.badRequest');                         // no address on the account: nothing to send to
  const m = tpl({ now: ctx.now(), url, expiresAt: expiresAt || ctx.now() + 7 * 86400000, counts });
  const r = await http.call(ctx, { url: 'https://api.resend.com/emails', method: 'POST', timeoutMs: 15000, retries: 1, retryOn: [500, 503],
    headers: { authorization: `Bearer ${ctx.secret('RESEND_API_KEY')}`, 'idempotency-key': `${template}-${sha256(`${uid}|${url || day}`).slice(0, 40)}` },
    json: { from: ctx.secret('MAIL_FROM'), to, subject: m.subject, text: m.text, html: m.html } });
  base.check(ctx, 'mail', 'resend', r, special);
  ctx.log.info('mail.sent', { uid, outcome: 'ok', code: template });
  return { id: r.json.id };
}
// Ops alerts to the CEO (ops/alert.js). Each fact line is cut to 160 plain characters (letters, digits, spaces and . , : ; % $ ( ) / + = - _ #);
// at most 12 lines. No link is sent: the runbook is named by its path in the repo.
const OPS_TITLES = { 'ai.spend': 'AI spend', 'firestore.reads': 'Firestore reads are unusually high', 'firestore.writes': 'Firestore writes are unusually high',
  backup: 'Daily backup', uptime: 'A check failed', errors: 'Error reports', 'waitlist.cap': 'The waitlist reached its daily cap', deletion: 'Account deletions are late' };
const plain = (s) => String(s == null ? '' : s).replace(/[^A-Za-z0-9 .,:;%$()/+=_#-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
async function sendOps(ctx, { kind, facts = [], recovered = false }) {
  await base.requireOn(ctx, 'resend', 'mail', [...SECRETS, 'OPS_ALERT_EMAIL']);
  const title = OPS_TITLES[kind]; if (!title) fail('input.invalid');
  const to = ctx.secret('OPS_ALERT_EMAIL'); if (!/^[^\s@<>"]{1,64}@[^\s@<>"]{3,190}$/.test(to)) fail('mail.badRequest');
  const lines = (Array.isArray(facts) ? facts : []).slice(0, 12).map(plain).filter(Boolean);
  const subject = `[${NAME} ops] ${recovered ? 'Recovered: ' : ''}${title}`;
  const text = `${recovered ? 'Back to normal.' : 'Something needs a look.'}\n\n${lines.join('\n')}\n\nSent by the ${NAME} server (functions/ops). Runbooks: docs/runbooks/.`;
  const html = `<p>${recovered ? 'Back to normal.' : 'Something needs a look.'}</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p>Sent by the ${NAME} server (functions/ops). Runbooks: docs/runbooks/.</p>`;
  const r = await http.call(ctx, { url: 'https://api.resend.com/emails', method: 'POST', timeoutMs: 15000, retries: 1, retryOn: [500, 503],
    headers: { authorization: `Bearer ${ctx.secret('RESEND_API_KEY')}`, 'idempotency-key': `ops-${kind}-${recovered ? 'r' : 'a'}-${Math.floor(ctx.now() / 60000)}` },
    json: { from: ctx.secret('MAIL_FROM'), to, subject, text, html } });
  base.check(ctx, 'mail', 'resend', r, special);
  ctx.log.info('mail.sent', { outcome: 'ok', code: 'ops', kind });
  return { id: r.json.id };
}
// One-click live test: Resend's documented test address delivered@resend.dev (works on an unverified account too).
async function selfTest(ctx) {
  try { await base.requireOn(ctx, 'resend', 'mail', SECRETS);
    const r = await http.call(ctx, { url: 'https://api.resend.com/emails', method: 'POST', timeoutMs: 15000, headers: { authorization: `Bearer ${ctx.secret('RESEND_API_KEY')}` },
      json: { from: ctx.secret('MAIL_FROM'), to: 'delivered@resend.dev', subject: `${NAME} mail self-test`, text: 'ok' } });
    base.check(ctx, 'mail', 'resend', r, special); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'mail.down' }; }
}
module.exports = { send, sendOps, selfTest, TEMPLATES, OPS_TITLES };
