// The other sheets, loaded when first opened: reminders and rest, partner, "If I miss", how it is going, weekly recap, automations, backup, bin, settings.
import { ic, esc, btn, bigBtn, chip, seg, group, field, toggle } from './html.js';
import { remind, stats, share } from '../../engines/pledge/more.js';
import { FORFEIT_APPS } from '../../engines/pledge/index.js';
import { cardHtml } from './cards.js';
import { moodSummary } from '../../engines/pledge/mood.js';
import { plural, dayName } from './model.js';
import { BRAND } from '../../core/brand.js';
import { waiting, answerButtons, askLine } from './partner-bits.js';

const list = (rows) => `<div class="sbox">${rows.join('')}</div>`;
const link = (act, icn, l, sub) => `<button type="button" class="wl rowlink" data-act="p.${act}">${ic(icn)}<span class="grow"><b>${l}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${ic('chevron-right', 'icon--s chev')}</button>`;
const rowOf = (m, D) => m.row(D.id);

export function more(m, D) {
  return { t: 'Pledge', sub: 'Everything else', label: 'More Pledge options', b: list([link('settings', 'settings', 'Pledge settings'), link('sheet|all', 'list-checks', 'All pledges'), link('sheet|recap', 'chart-column', 'Weekly recap', 'What worked last week'), link('sheet|auto', 'zap', 'Automations', 'Do it, Ask me or Off'), link('sheet|rest~all', 'moon', 'Pause everything', 'Illness or a holiday'),
    link('sheet|squad', 'users', 'People'), link('sheet|progress', 'trophy', 'Level and programmes'), link('sheet|sources', 'link', 'Outside sources'), link('sheet|bin', 'history', 'Recently deleted'), link('sheet|backup', 'download', 'Save and restore'), link('sheet|app', 'link', 'Outside services')]) };          // Settings v2: Pledge settings is the first row
}
export function set(m, D) {
  const r = rowOf(m, D); if (!r) return { t: 'Reminders', b: '' }; const p = r.p, rm = p.remind || {}, left = D.rests;
  const pauses = (p.pauses || []).map((x, i) => `<div class="wl"><span class="grow"><b>${esc(dayName(x.from))} to ${esc(dayName(x.to))}</b>${x.reason ? `<small>${esc(x.reason)}</small>` : ''}</span>${btn('unpause|' + r.id + '~' + i, 'Remove', 'btn--neutral')}</div>`).join('');
  const rest = Object.keys(p.rest || {}).sort().slice(-5).map((d) => `<div class="wl"><span class="grow"><b>${esc(dayName(d))}</b><small>Rest day</small></span>${btn('unrest|' + r.id + '~' + d, 'Take back', 'btn--neutral')}</div>`).join('');
  return { t: 'Reminders and rest', sub: esc(p.title), label: 'Reminders and rest days',
    b: group('Reminders', toggle('rm.on|' + r.id, rm.on !== false, 'Remind me') + (rm.on === false ? '' : toggle('rm.only|' + r.id, rm.onlyIfNotDone !== false, 'Only if I have not done it', 'No reminder when it is already ticked.') + toggle('rm.early|' + r.id, rm.early !== false, 'Warn me when it is the last chance') + `<p class="prose-2">${r.linked || r.quit ? 'This one ticks itself, so there is no check-in reminder.' : esc('Reminder at ' + stats.clock(remind.remindAt(p)) + '. ' + remind.whyTime(p))}</p>`)) +
      group('Ticks itself', r.linked ? toggle('auto|' + r.id, p.auto !== 'manual', 'Let the app tick it', 'Turn off to tick it by hand.') : '<p class="prose-2">You tick this one yourself.</p>') +
      group('Rest days', `<p class="prose-2">${left == null ? '' : plural(left, 'rest day') + ' left this month. A rest day is not a miss and the streak keeps going.'}</p><div class="btnrow">${btn('rest|' + r.id, 'Rest yesterday', 'btn--secondary', 'moon')}${btn('rest|' + r.id + '~today', 'Rest today', 'btn--secondary', 'moon')}</div>${rest}`) +
      group('Pause this pledge', `<div class="numrow">${field('From', `<input class="input" type="date" data-in="p.pf" value="${esc(D.pf || m.b.today)}">`)}${field('To', `<input class="input" type="date" data-in="p.pt" value="${esc(D.pt || m.b.today)}">`)}</div>${field('Why (optional)', `<input class="input" data-in="p.pr" maxlength="40" value="${esc(D.pr || '')}">`)}${D.err ? `<p class="err" role="alert">${esc(D.err)}</p>` : ''}${bigBtn('pause|' + r.id, 'Pause', 'btn--secondary', 'pause')}<p class="prose-2">The pledge ends later by the days you pause.</p>${pauses}`) };
}
export function partner(m, D) {
  const r = rowOf(m, D); if (!r) return { t: 'Partner', b: '' }; const s = r.p.supporter, others = m.people().filter((x) => x.uid !== m.me());
  const nm = s ? m.name(s.uid) : '';
  const body = s ? `<div class="sbox"><div class="wl"><span class="grow"><b>${esc(nm)}</b><small>${s.state === 'agreed' ? (s.role === 'referee' ? 'Gives me the OK before I claim' : 'Cheers me on') : 'Waiting for ' + esc(nm) + ' to say yes'}</small></span>${btn('stop|' + r.id, 'Stop', 'btn--neutral')}</div></div>` +
      (s.state === 'agreed' ? toggle('cheers|' + r.id, s.cheer !== false, 'Cheers', nm + ' can send you a cheer.') + (s.role === 'referee' ? toggle('okfirst|' + r.id, s.confirm !== false, nm + ' gives me the OK before I claim') : '') + (s.role === 'referee' ? toggle('proofshare|' + r.id, !!r.p.proofShare, 'Show my photos to ' + nm) : '') + toggle('namehide|' + r.id, !!r.p.hideTitle, "Hide this pledge’s name from partners") + toggle('nudge|' + r.id, s.nudge !== false, `Tell ${esc(nm)} after two misses`, 'A short, kind message. You can stop it any time.') + (r.p.claim && r.p.claim.state === 'awaiting' ? `<p class="prose-2">${esc(nm)} has your claim and will say yes or not yet.</p>` : '') : '')
    : others.length ? `<p class="prose-2">Pick one person. You both have to agree, and either of you can stop at any time. They see how many days you kept, never your notes${D.titles ? '' : ', and not the name of the pledge unless you share it'}.</p>${others.map((x) => `<div class="wl"><span class="grow"><b>${esc(x.name)}</b></span>${btn('inv|' + r.id + '~' + x.uid + '~supporter', 'Cheers me on', 'btn--secondary')}${btn('inv|' + r.id + '~' + x.uid + '~referee', 'Gives me the OK', 'btn--secondary')}</div>`).join('')}` : '<p class="prose-2">There is nobody else in your home or circle yet.</p>';
  return { t: 'Partner', sub: esc(r.p.title), label: 'Partner', b: body + `<p class="prose-2">${ic('info', 'icon--s')} “Gives me the OK” means that before the prize is yours, your partner checks it with you.</p>` };
}
export function miss(m, D) {
  const r = rowOf(m, D); if (!r) return { t: 'If I miss', b: '' }; const f = r.p.forfeit || {}, apps = Object.entries(FORFEIT_APPS);
  return { t: 'If I miss', sub: esc(r.p.title), label: 'If I miss',
    b: `<p class="prose-2">Pick one small job to do if the pledge ends with too many misses. ${BRAND.name} never takes money.</p><div class="chips" role="group" aria-label="Where the job goes">${chip('fo.app|none', 'No job', !f.app)}${apps.map(([k, l]) => chip('fo.app|' + k, esc(l), f.app === k)).join('')}</div>` +
      (f.app ? field('The job', `<input class="input" data-in="p.fo.t" maxlength="80" value="${esc(D.fo != null ? D.fo : f.title || '')}" placeholder="For example: Do the dishes for a week">`) + bigBtn('fo.save|' + r.id, 'Save', 'btn--primary', 'check') : '') +
      (D.stakeHTML ? D.stakeHTML(r, D.stake) : '') +
      (r.p.prize && r.p.prize.amount > 0 ? group('Prize money', toggle('bud|' + r.id, !!(r.p.budget && r.p.budget.ref), 'Set the prize money aside in Budget', 'Gives it back when you claim.')) : '') };
}
// U-10: one plain sentence; the cards' advice lines and every number sit behind Why?
export function why(m, D) {
  const r = rowOf(m, D); if (!r) return { t: 'How it is going', b: '' }; const md = moodSummary(r.v, m.b.today), s = D.stats, cards = D.cards || [], open = (D.open || new Set()).has('why');
  const head = (cards[0] && cards[0].headline) || (s && s.sentence) || 'Keep going. One day at a time.';
  const nums = s ? [`<li><span>Kept in the last 4 weeks</span><b>${s.rate ? s.rate.kept + ' of ' + s.rate.n : '–'}</b></li>`, s.hardDay ? `<li><span>Hardest day</span><b>${esc(s.hardDay.name || '')}</b></li>` : '', `<li><span>Best streak</span><b>${s.best == null ? r.c.streak : s.best}</b></li>`, md ? `<li><span>Mood lately</span><b>${esc(md.word)}</b><small>${esc(md.line)}</small></li>` : ''].join('') : '';
  const more = cards.map((c) => `${c.support ? `<p class="prose-2">${esc(c.support)}</p>` : ''}${((c.why || {}).numbers || []).length ? `<ul class="ic-nums">${c.why.numbers.map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b>${n.note ? `<small>${esc(n.note)}</small>` : ''}</li>`).join('')}</ul>` : ''}`).join('');
  return { t: 'How it is going', sub: esc(r.p.title), b: `<p class="wq">${esc(head)}</p><div class="ic-act"><button type="button" class="btn btn--plain btn--s" data-act="p.ins.why|why" aria-expanded="${open}" aria-controls="why-more">Why?</button></div><div class="ic-why" id="why-more"${open ? '' : ' hidden'}>${s && s.sentence && s.sentence !== head ? `<p class="prose-2">${esc(s.sentence)}</p>` : ''}${more}<ul class="ic-nums">${nums}</ul></div>${D.charts ? D.charts(m, r, D.by) : ''}` };
}
export function recap(m, D) {
  const r = D.recap; if (!r) return { t: 'Weekly recap', b: '<p class="prose-2">Nothing to show yet.</p>' };
  const cards = (D.cards || []).map((c) => cardHtml(c, (D.open || new Set()).has(c.id))).join('');
  return { t: 'Weekly recap', sub: `${esc(dayName(r.week.from))} to ${esc(dayName(r.week.to))}`, label: 'Weekly recap',
    b: `<p class="wq">${esc(r.headline)}</p>${r.line || D.aiLine ? `<p class="prose-2">${esc(D.aiLine || r.line)}</p>` : ''}<div class="kv" style="--n:2"><div><small>Kept</small><b>${r.kept}</b><small>of ${r.total} due</small></div><div><small>Best streak</small><b>${D.best || 0}</b><small>days</small></div></div>` +
      group('Each pledge', r.per.length ? list(r.per.map((x) => `<div class="wl"><span class="grow"><b>${esc(x.title)}</b></span><span class="v">${x.kept} of ${x.total}</span></div>`)) : '<p class="prose-2">Keep going and this fills in.</p>') + (cards ? `<div class="ic-list">${cards}</div>` : '') + (D.ai ? bigBtn('recap.ai', 'Say it in a friendlier way', 'btn--secondary', 'sparkles') : '') };
}
export function auto(m, D) {
  const A = D.auto; if (!A) return { t: 'Automations', b: '<p class="prose-2">Not available here.</p>' };
  const props = A.proposals.map((p) => `<div class="wl"><span class="grow">${esc(p.text)}</span>${btn('am.ok|' + p.id, 'Do it', 'btn--primary')}${btn('am.no|' + p.id, 'Not now', 'btn--neutral')}</div>`).join('');
  const runs = A.runs.filter((x) => !x.undone).slice(0, 5).map((x) => `<div class="wl"><span class="grow">${esc(x.text)}</span>${btn('am.undo|' + x.chainId, 'Undo', 'btn--neutral')}</div>`).join('');
  // Settings v2 (A16): the rules' modes have one home, Settings › Pledge › Automations; this sheet keeps what waits for you and what was done, with Undo
  return { t: 'Automations', sub: 'Waiting and done', label: 'Automations', b: group('Waiting for you', props) + group('Done for you', runs) + `<p class="prose-2"><a href="#settings?p=${encodeURIComponent('auto:pledge')}">Do it, Ask me or Off: Pledge automations</a></p>` };
}
export function rest(m, D) {
  return { t: 'Pause everything', sub: 'Illness or a holiday', b: `<div class="numrow">${field('From', `<input class="input" type="date" data-in="p.pf" value="${esc(D.pf || m.b.today)}">`)}${field('To', `<input class="input" type="date" data-in="p.pt" value="${esc(D.pt || m.b.today)}">`)}</div>${D.err ? `<p class="err" role="alert">${esc(D.err)}</p>` : ''}<p class="prose-2">No day in this time counts as missed. Every active pledge ends later by the same days.</p>`, f: bigBtn('pauseall', 'Pause all my pledges', 'btn--primary', 'pause') };
}
export function invite(m) {
  const free = m.active().filter((r) => !r.p.supporter);
  return { t: 'Invite', sub: 'Pick a pledge to ask for help with', b: free.length ? list(free.map((r) => `<button type="button" class="wl rowlink" data-act="p.sheet|partner~${r.id}"><span class="grow"><b>${esc(r.p.title)}</b></span>${ic('chevron-right', 'icon--s chev')}</button>`)) : '<p class="prose-2">Every active pledge already has someone.</p>' };
}
export function squad(m, D) {
  const s = D.squad || [], sup = D.supporting || [], inv = D.invites || [];
  const ok = waiting(sup).map((x) => `<div class="pl-ask"><b>${esc(x.owner.name)} asks for your OK</b><small>${esc(askLine(x))}</small><div class="btnrow">${answerButtons(x)}</div></div>`).join('');
  const asks = inv.map((x) => `<div class="wl"><span class="grow"><b>${esc(x.owner.name)} asks you</b><small>${esc(x.title)} · ${x.role === 'referee' ? 'to give them the OK before the prize' : 'to cheer them on'}</small></span>${btn('acc|' + x.id + '~' + x.owner.uid, 'Accept', 'btn--primary')}${btn('dec|' + x.id + '~' + x.owner.uid, 'Not now', 'btn--neutral')}</div>`).join('');
  return { t: 'People', sub: 'Only who ticked, never what', b: (ok ? list([ok]) : '') + group('Asking you', asks ? list([asks]) : '') + group('Today', s.length ? list(s.map((x) => `<div class="wl"><span class="avatar who">${esc(String(x.name).charAt(0).toUpperCase())}</span><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.line || '')}</small></span>${x.uid !== m.me() ? btn('cheer|' + x.uid, 'Cheer', 'btn--secondary', 'heart-handshake') : ''}</div>`)) : '<p class="prose-2">Nobody else yet.</p>') +
    group('You cheer on', sup.length ? list(sup.map((x) => `<div class="wl">${x.view.proof ? `<img class="pl-proof-s" src="${esc(x.view.proof.img)}" alt="Photo from ${esc(x.owner.name)}, ${esc(dayName(x.view.proof.date))}">` : ''}<span class="grow"><b>${esc(x.owner.name)}</b><small>${esc(x.view.title)} · ${esc(x.view.line || '')}</small></span>${x.view.cheers === false ? '' : btn('cheer|' + x.owner.uid + '~' + x.view.id, 'Cheer', 'btn--secondary', 'heart-handshake')}</div>`)) : '<p class="prose-2">Nobody has asked you yet.</p>') };
}
export function bin(m, D) {
  const b = D.bin || []; return { t: 'Recently deleted', sub: 'Kept for 30 days', b: b.length ? list(b.map((p) => `<div class="wl"><span class="grow"><b>${esc(p.title)}</b></span>${btn('recover|' + p.id, 'Bring back', 'btn--secondary', 'undo-2')}</div>`)) : '<p class="prose-2">Nothing deleted.</p>' };
}
export function backup(m, D) {
  return { t: 'Save and restore', sub: 'Your pledges, in a file you keep', b: `<div class="btnrow">${btn('export|json', 'Save a backup', 'btn--secondary', 'download')}${btn('export|csv', 'Save as a table', 'btn--secondary', 'download')}</div><label class="btn btn--secondary btn--s filebtn">${ic('upload', 'icon--s')}<span>Restore from a file</span><input type="file" accept=".json,application/json" data-chg="p.restore" hidden></label><p class="prose-2">Restoring adds what is missing. It never takes ticks away.</p>${D.msg ? `<p class="prose-2" role="status">${esc(D.msg)}</p>` : ''}${D.old ? '' : ''}` };
}
// U-10: names only, no line under an option. An option that needs a server key or a phone app is not shown until it can work.
// Settings v2: reminders, names for your partners and rest days are rows of Settings › Pledge; this sheet keeps the outside services that work here
export function app(m, D) {
  const s = D.cfg || {}, any = D.aiReady || D.photoReady || D.healthReady;
  return { t: 'Outside services', sub: 'Pledge', label: 'Pledge outside services',
    b: (any ? '' : '<p class="prose-2">Nothing to connect yet.</p>') + `<p class="prose-2"><a href="#settings?p=${encodeURIComponent('app:pledge')}">All Pledge settings</a></p>` +
      (D.aiReady ? toggle('cfg|ai', !!s.ai, 'Friendly help from AI') : '') + (D.photoReady ? toggle('cfg|photoStorage', !!s.photoStorage, 'Keep prize photos online') : '') +
      (D.healthReady ? toggle('cfg|health', s.health === true, 'Use steps and sleep from Health') : '') };
}
export const SHEETS = { more, set, partner, invite, miss, why, recap, auto, rest, squad, bin, backup, app };
