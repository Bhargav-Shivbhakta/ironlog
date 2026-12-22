// The partner view's words, shared by the phone tab, the People sheet and the laptop page: who the other person is to me, what waits for my OK, what happened lately.
import { esc, btn } from './html.js';

const n = (k, word) => k + ' ' + word + (k === 1 ? '' : 's');
export const others = (m) => m.people().filter((x) => x.uid !== m.me());
// my claims to answer: theirs, waiting, and I am the referee
export const waiting = (sup) => (sup || []).filter((x) => x.view.claim === 'awaiting' && x.view.level === 'referee');
export const about = (x) => (x.view.claim === 'awaiting' && x.view.level === 'referee' ? (x.view.reply ? 'Your answer is sent.' : 'Waiting for your OK. You are referee.') : x.view.level === 'referee' ? 'You are referee.' : 'You are supporter.');
export function shares(m, uid, sup) {
  const theirs = (sup || []).filter((x) => x.owner.uid === uid), ref = theirs.filter((x) => x.view.level === 'referee').length;
  return theirs.length ? `Shares ${n(theirs.length, 'pledge')} with you.${ref ? ` You are referee on ${ref === 1 ? 'one' : ref}.` : ''}` : 'Has not asked you to help with a pledge.';
}
export const header = (m, sup) => others(m).map((x) => `<div class="pl-who"><span class="avatar who" aria-hidden="true">${esc(String(x.name).charAt(0).toUpperCase())}</span><span class="grow"><b>${esc(x.name)}</b><small>${esc(shares(m, x.uid, sup))}</small></span></div>`).join('');
// the buttons under one claim: an answer already sent can still be changed by Undo until their app has read it
export const answerButtons = (x, mk = (act, label, main, icn) => btn(act, label, main ? 'btn--primary' : 'btn--neutral', icn)) => (x.view.reply ? '<p class="pl-sent">Sent. It shows as claimed once their app has read it.</p>'
  : mk('ref.ok|' + x.owner.uid + '~' + x.view.id, 'Give the OK', true, 'check') + mk('ref.no|' + x.owner.uid + '~' + x.view.id, 'Not yet', false));
export const askLine = (x) => `Claim the prize for “${x.view.title}”, ${x.view.streak} kept in a row`;
// What happened lately, only from what is kept: agreements, answers and misses. Cheers are sent as a notification and are not stored, so they are not listed.
export function recent(m, sup) {
  const out = [];
  for (const r of m.rows()) {
    const s = r.p.supporter, c = r.p.claim; if (s && s.state === 'agreed' && s.since) out.push({ at: +s.since, text: `${m.name(s.uid)} agreed to help with “${r.p.title}”` });
    if (c && c.state === 'ok' && c.by) out.push({ at: +c.at, text: `${m.name(c.by)} gave you the OK for “${r.p.title}”` });
  }
  for (const x of sup || []) if (x.view.missed > 0 && x.view.status === 'active') out.push({ at: Date.parse(x.view.day) || 0, text: `${x.owner.name} has missed ${n(x.view.missed, 'day')} of “${x.view.title}”` });
  return out.sort((a, b) => b.at - a.at).slice(0, 4).map((x) => x.text);
}
