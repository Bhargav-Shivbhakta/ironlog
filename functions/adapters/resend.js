'use strict';
// Mail through Resend (the cost model's pick). The mail port every module uses is ctx.mail.send({uid, template, url, expiresAt}).
// Docs: https://resend.com/docs/api-reference/emails/send-email  (POST https://api.resend.com/emails, Bearer key, body from/to/subject/html/text,
//       optional Idempotency-Key <=256 chars valid 24 h, answer {id})   errors: https://resend.com/docs/api-reference/errors
// Status: built, not tested live. Switch on: secrets RESEND_API_KEY, MAIL_FROM ("Home Hub <hello@your-verified-domain>"), flag adapters.resend.enabled.
// The address is read from the sign-in record (ctx.auth.email) at send time; it is never stored, logged or put in a Firestore doc.
// Only account mail is sent (export link). No marketing, no tracking pixels. The wording is fixed here; the link is the only variable.
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const http = require('../lib/http');
const base = require('./base');

const SECRETS = ['RESEND_API_KEY', 'MAIL_FROM'];
const URL_OK = /^https:\/\/[^\s<>"']{10,2000}$/;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TEMPLATES = {
  export: ({ url, expiresAt, now }) => {
    const days = Math.max(1, Math.round((expiresAt - now) / 86400000)) || 7;
    return { subject: 'Your Home Hub data export is ready',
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
async function send(ctx, { uid, template, url, expiresAt }) {
  await base.requireOn(ctx, 'resend', 'mail', SECRETS);
  const tpl = TEMPLATES[template]; if (!tpl || !URL_OK.test(String(url || ''))) fail('input.invalid');
  const to = await ctx.auth.email(uid); if (!to) fail('mail.badRequest');                         // no address on the account: nothing to send to
  const m = tpl({ now: ctx.now(), url, expiresAt: expiresAt || ctx.now() + 7 * 86400000 });
  const r = await http.call(ctx, { url: 'https://api.resend.com/emails', method: 'POST', timeoutMs: 15000, retries: 1, retryOn: [500, 503],
    headers: { authorization: `Bearer ${ctx.secret('RESEND_API_KEY')}`, 'idempotency-key': `${template}-${sha256(`${uid}|${url}`).slice(0, 40)}` },
    json: { from: ctx.secret('MAIL_FROM'), to, subject: m.subject, text: m.text, html: m.html } });
  base.check(ctx, 'mail', 'resend', r, special);
  ctx.log.info('mail.sent', { uid, outcome: 'ok', code: template });
  return { id: r.json.id };
}
// One-click live test: Resend's documented test address delivered@resend.dev (works on an unverified account too).
async function selfTest(ctx) {
  try { await base.requireOn(ctx, 'resend', 'mail', SECRETS);
    const r = await http.call(ctx, { url: 'https://api.resend.com/emails', method: 'POST', timeoutMs: 15000, headers: { authorization: `Bearer ${ctx.secret('RESEND_API_KEY')}` },
      json: { from: ctx.secret('MAIL_FROM'), to: 'delivered@resend.dev', subject: 'Home Hub mail self-test', text: 'ok' } });
    base.check(ctx, 'mail', 'resend', r, special); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'mail.down' }; }
}
module.exports = { send, selfTest, TEMPLATES };
