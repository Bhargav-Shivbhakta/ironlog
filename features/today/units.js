// The parts of Today that are not widgets (banner, Now, day rings, Smart Stack, evening review, shared strip, This week),
// ported from design/today-mockup.html with their approved markup and classes. Their data comes from engines that do not exist
// yet, so every number is an honest zero or an empty state (PLACEHOLDER) and no sample person data is shown.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc, frameHTML } from '../../core/widgets/frame.js';
import { KINDS, SUGGESTED } from './catalog.js';

export const MOOD = { dawn: 'Soft light, slow start', day: 'Clear and bright', rain: 'Rain on the windows', night: 'Quiet now, lights low' };
const BANDS = [[300, 'dawn', 'Good morning'], [540, 'day', 'Good morning'], [720, 'day', 'Good afternoon'], [1080, 'rain', 'Good evening'], [1320, 'night', 'Good night']];
// one time band gives the greeting and the light (05:00 morning, 12:00 afternoon, 18:00 evening, 22:00 night)
export function bandOf(minutes) {
  let b = BANDS[BANDS.length - 1];
  if (minutes >= BANDS[0][0]) for (const x of BANDS) if (minutes >= x[0]) b = x;
  return { scene: b[1], greet: b[2] };
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dateWords = (key, weekday) => { const [, m, d] = key.split('-'); return { day: DAYS[weekday], dm: `${+d} ${MONTHS[+m - 1]}` }; };

const head = (icon, title, extra = '') => `<div class="summary-head" style="display:flex;align-items:center;gap:var(--space-2);color:var(--color-accent-ink);font-weight:600;font-size:var(--type-subhead-size)">${ic(icon, 'icon--s')}<span style="flex:1">${title}</span>${extra}</div>`;
const tools = ({ big, panelOn, name }) => `<span class="top-tools"><button type="button" class="bmenu2" aria-label="Showing ${esc(name)}. Switch person" aria-haspopup="menu" data-act="person.menu"><span class="avatar" aria-hidden="true">${esc(name[0] || '?')}</span></button><button type="button" class="bmenu2" data-act="lay.edit" aria-label="Edit Today">${ic('pencil', 'icon--s')}</button>${big ? `<button type="button" class="bmenu2" data-act="panel.toggle" aria-pressed="${panelOn}" aria-label="${panelOn ? 'Hide' : 'Show'} side panel">${ic('panel-right', 'icon--s')}</button>` : ''}<button type="button" class="bmenu2" data-act="banner.menu" aria-label="Banner options">${ic('ellipsis', 'icon--s')}</button></span>`;

// the banner in the look's own type (the art behind it, the day thread, sun arc and sky, is not ported yet)
export function bannerHTML({ look, name, minutes, date, weekday, big, panelOn }) {
  const b = bandOf(minutes), w = dateWords(date, weekday), greet = `${b.greet}, ${esc(name)}`, sum = 'Nothing planned yet. Your widgets fill this in.';
  const t = tools({ big, panelOn, name });
  if (look === 'almanac') return `<div class="mast grain banner-slot"><div class="hi"><button type="button" class="who-btn" aria-haspopup="menu" aria-label="${greet}. Showing ${esc(name)}; switch person" data-act="person.menu">${greet}</button><span class="mood">${MOOD[b.scene]}</span>${t}</div><div class="day">${w.day}</div><div class="dmrow"><span class="dm">${w.dm}</span></div><p class="sum">${sum}</p></div>`;
  return `<div class="p-col banner-slot${look !== 'precision' ? ' card' : ''}"><div class="p-top"><div class="p-date">${w.day}, ${w.dm}<span class="grow"></span>${t}</div><h1 class="p-greet"><span class="dial">${ic('house')}</span>${greet}</h1><p class="p-sum"><b>${sum}</b></p><p class="p-sum">${MOOD[b.scene]}</p></div></div>`;
}

export const nowHTML = ({ minutes }) => {
  const h = Math.floor(minutes / 60), m = String(minutes % 60).padStart(2, '0');
  return `<section class="card now now-b" data-app="today" aria-label="Now"><div class="lbl"><i></i>Now · ${h}:${m}</div><div class="t">Nothing scheduled</div><div class="s">The one thing that matters right now will show here, with one button.</div></section>`;
};

export function ringsHTML(size = 132) {
  const d = [['diet', 'Eat', '0 / — kcal'], ['training', 'Move', '0 / — sets'], ['today', 'Water', '0 / — L'], ['todo', 'Tasks', '0 / —']];
  const st = size > 110 ? 11 : 8;
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${d.map((x, i) => { const r = size / 2 - st / 2 - i * (st + 3); return `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${st}" style="stroke:var(--app-${x[0]}-soft)"/>`; }).join('')}</svg>`;
  return `<section class="card" aria-label="Day rings">${head('target', 'Day rings')}<div class="rings" role="img" aria-label="${d.map((x) => `${x[1]} ${x[2]}`).join(', ')}">${svg}<ul>${d.map((x) => `<li data-app="${x[0]}"><i></i><b>${x[1]}</b><span>${x[2]}</span></li>`).join('')}</ul></div></section>`;
}

// Smart Stack: the three kinds suggested for this time of day, one at a time, dots under it
export function stackHTML({ band, idx = 0, registry, bodies = {} }) {
  const list = SUGGESTED[band], i = ((idx % list.length) + list.length) % list.length, type = list[i], def = registry.get(type);
  const f = frameHTML({ id: 'stack-' + type, type, app: def.app, title: def.title, icon: def.icon, size: 'M', state: 'ready', body: bodies[type] || '' });
  return `<div class="sstack" data-stack="${band}" aria-roledescription="widget stack" aria-label="Smart Stack, ${i + 1} of ${list.length}">${f}<div class="stack-dots" role="group" aria-label="Choose widget in stack">${list.map((k, n) => `<button type="button" data-act="stack.go|${n}" aria-current="${n === i}" aria-label="${esc(KINDS[k][0])}"><span></span></button>`).join('')}</div></div>`;
}

export const reviewHTML = () => `<section class="card" data-app="today" aria-label="Evening review">${head('moon', 'Evening review')}<p class="wsub">Your day in numbers, and tomorrow’s first things, appear here once your apps have data.</p></section>`;

export function partnerHTML(partnerName) {
  const n = esc(partnerName || 'your partner'), card = (app, icon, title, inner) => `<section class="card pcard" data-app="${app}">${head(icon, title)}${inner}</section>`;
  const two = `<div class="two"><div><b>—</b><small>Me</small></div><div><b>—</b><small>${n}</small></div></div>`;
  return `<div class="partner" role="list" aria-label="Shared with ${n} today">${card('diet', 'cooking-pot', 'Cook together', two)}${card('chores', 'spray-can', 'Chores split', two)}${card('budget', 'wallet', 'Shared budget', '<p class="wsub">Nothing shared yet.</p>')}${card('todo', 'circle-check-big', 'Tasks given', '<p class="wsub">No tasks given or received.</p>')}</div>`;
}

export const weekHTML = () => `<section class="card" data-app="today" aria-label="This week">${head('chart-column', 'This week', '<small style="color:var(--color-ink-2);font-weight:400">Mon–Sun</small>')}<p class="big" style="font-size:var(--type-title-1-size);font-weight:700">—<small style="font-size:var(--type-subhead-size);color:var(--color-ink-2);margin-inline-start:4px">week score</small></p><div class="bars7" role="img" aria-label="Daily scores appear once your apps have data">${Array(7).fill('<span class="off" style="height:6px"></span>').join('')}</div></section>`;
