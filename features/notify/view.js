// The Settings sheet as pure HTML from a plain model (U-10: names only, one short line of help, details behind "Why?").
// model = { settings, paused, apps: engine.catalog(), open: appId|null, why: bool }.  Every control has data-act="nt.<name>|<arg>".
import { sw, seg, time, frow, link, ic, esc } from './html.js';

export const CAPS = [2, 4, 6, 8];
export const HELP = 'Safety alerts always come through.';
const WHY = 'Safety alerts never wait, and neither do things that are due. Nudges and tips stop at your daily limit. Lock screens show plain words only: nothing about weight, money, food, health or skin.';
const kinds = (a, s) => a.kinds.length ? `<ul class="list nt-kinds" role="list" aria-label="${esc(a.name)} notices">${a.kinds.map((k) => sw('nt.kind|' + k.id, k.label, k.on || k.locked, { disabled: k.locked || !a.on, sub: k.locked ? 'Always on' : k.usual ? 'Usually around ' + k.usual : '' })).join('')}</ul>` : '<p class="wsub nt-none">Nothing sent yet</p>';
const appRow = (a, s, open) => `<li class="nt-app">${`<div class="row"><span class="row-text"><span class="row-title">${esc(a.name)}</span></span>${link('nt.open|' + a.id, open === a.id ? 'Hide' : 'Choose', open === a.id)}<input type="checkbox" class="toggle" role="switch" data-act="nt.app|${esc(a.id)}"${a.on ? ' checked' : ''} aria-label="${esc(a.name)}"></div>`}${open === a.id ? kinds(a, s) : ''}</li>`;

export function sheet(m) {
  const s = m.settings, off = !s.on;
  const body = `<p class="wsub nt-help">${HELP}</p><ul class="list" role="list">` +
    sw('nt.on', 'Notifications', s.on) + sw('nt.pause', 'Pause everything today', m.paused, { disabled: off }) + '</ul>' +
    frow('Tone', seg('Tone', [['gentle', 'Gentle'], ['direct', 'Direct']], s.tone, 'nt.tone')) +
    frow('Most nudges a day', seg('Most nudges a day', CAPS.map((c) => [c, String(c)]), s.cap, 'nt.cap') + `<p class="wsub">${link('nt.why', 'Why?', m.why)}</p>` + (m.why ? `<p class="wsub nt-why" role="note">${esc(WHY)}</p>` : '')) +
    `<ul class="list" role="list">${sw('nt.quiet', 'Quiet hours', s.quiet.on)}${s.quiet.on ? `<li class="row nt-times">${time('nt.from', 'From', s.quiet.from)}${time('nt.to', 'Until', s.quiet.to)}</li>` : ''}</ul>` +
    `<ul class="list" role="list">${sw('nt.titles', 'Show names on the lock screen', s.showTitles)}</ul>` +
    frow('Apps', `<ul class="list" role="list">${m.apps.map((a) => appRow(a, s, m.open)).join('')}</ul>`);
  return { t: 'Notifications', sub: '', b: `<div class="nt-sheet${off ? ' is-off' : ''}">${body}</div>`, f: `<button type="button" class="btn btn--primary btn--block" data-act="sheet.close">${ic('check', 'icon--s')}Done</button>` };
}
