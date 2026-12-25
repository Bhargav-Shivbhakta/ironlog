// The parts of Today that are not widgets (banner, Now, day rings, Smart Stack, (the day's cards are day-cards.js),
// ported from design/today-mockup.html with their approved markup and classes. Their data comes from engines that do not exist
// yet, so every number is an honest zero or an empty state (PLACEHOLDER) and no sample person data is shown.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc, frameHTML } from '../../core/widgets/frame.js';
import { KINDS, SUGGESTED } from './catalog.js';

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
// no avatar here: the profile (and Switch person) lives in the nav (LAUNCH A16)
export const tools = ({ big, panelOn }) => `<span class="top-tools"><button type="button" class="bmenu2" data-act="lay.edit" aria-label="Edit Today">${ic('pencil', 'icon--s')}</button>${big ? `<button type="button" class="bmenu2" data-act="panel.toggle" aria-pressed="${panelOn}" aria-label="${panelOn ? 'Hide' : 'Show'} side panel">${ic('panel-right', 'icon--s')}</button>` : ''}<button type="button" class="bmenu2" data-act="banner.menu" aria-label="Banner options">${ic('ellipsis', 'icon--s')}</button></span>`;

export const isoWeek = (key) => { const [y, m, d] = key.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d)), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
const fmtClock = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

// Precision: the day as one coloured thread (no blocks yet: one quiet empty row)
export const threadHTML = () => `<section class="thr-w" aria-label="Your day"><a class="wh" href="#schedule" data-act="open|schedule"><span class="mk">${ic('calendar-clock')}</span><span class="n">Your day</span><span class="m">0 blocks</span>${ic('chevron-right', 'cv')}</a><ol class="thr" aria-label="Your day, as a thread"><li class="cur" style="--c:var(--app-schedule-graphic)"><span class="nd"></span><div class="bd"><div class="lb" style="color:var(--app-schedule-ink)">Now</div><div class="tt2">Nothing scheduled</div><div class="s">Your blocks appear here as a thread.</div><div class="ft"><div class="bar6"><i style="width:0%"></i></div><button type="button" class="btn btn--secondary" data-act="open|schedule">Open</button></div></div></li>${Array(4).fill('<li class="fut" aria-hidden="true" hidden style="--c:var(--app-schedule-graphic)"><span class="nd"></span><span class="nm">Free</span><span class="tm">—</span></li>').join('')}</ol></section>`;

// Almanac: the sun's path across the day
export function arcHTML(minutes, sun) {
  if (!sun) return '';                       // no place set: no made-up times
  const SUNRISE = sun.rise, SUNSET = sun.set, t = Math.max(.06, Math.min(.94, (minutes - SUNRISE) / (SUNSET - SUNRISE))), up = minutes >= SUNRISE && minutes <= SUNSET, q = (a, b) => a + (b - a) * t;
  const P0 = [6, 44], P1 = [160, -14], P2 = [314, 44], c1 = [q(P0[0], P1[0]), q(P0[1], P1[1])], c2 = [q(P1[0], P2[0]), q(P1[1], P2[1])], pt = [q(c1[0], c2[0]), q(c1[1], c2[1])], f = (n) => n.toFixed(1);
  const label = up ? `at ${fmtClock(minutes)} the sun is ${Math.round(t * 100)} % of the way across` : 'the sun has set';
  return `<div class="arc" role="img" aria-label="Daylight from ${fmtClock(SUNRISE)} to ${fmtClock(SUNSET)}; ${label}"><svg viewBox="0 0 320 50" aria-hidden="true"><path d="M6 44 Q160 -14 314 44" fill="none" class="arc-path" stroke-width="1.2" stroke-dasharray="1.5 5" stroke-linecap="round"/>${up ? `<path d="M6 44 Q${f(c1[0])} ${f(c1[1])} ${f(pt[0])} ${f(pt[1])}" fill="none" class="arc-done" stroke-width="1.6" stroke-linecap="round"/>` : ''}<line x1="0" y1="44.5" x2="320" y2="44.5" class="arc-line" stroke-width="1"/>${up ? `<circle cx="${f(pt[0])}" cy="${f(pt[1])}" r="11" class="arc-halo"/><circle cx="${f(pt[0])}" cy="${f(pt[1])}" r="5.5" class="arc-sun"/>` : `<circle cx="${f(pt[0])}" cy="${f(pt[1])}" r="4.5" class="arc-set"/>`}</svg><div class="ends"><span>Sunrise ${fmtClock(SUNRISE)}</span><span>Sunset ${fmtClock(SUNSET)}</span></div></div>`;
}

// Daylight: three small rings on the sky
const cring = (b, l, k) => `<div class="rg" data-k="${k}"><svg viewBox="0 0 46 46" aria-hidden="true"><circle class="tr" cx="23" cy="23" r="19"/><circle class="vl" cx="23" cy="23" r="19" stroke-dasharray="119.4" stroke-dashoffset="119.4"/></svg><div><b>${b}</b><span>${l}</span></div></div>`;
export const skyKeyOf = (scene) => ({ dawn: 'morning', day: 'day', rain: 'evening', night: 'night' }[scene]);
export const skyHTML = (key) => `<div class="sky" aria-hidden="true"><canvas data-sky="${key}"></canvas><div class="noise"></div></div>`;

function skyRings(shown) {
  const r = [['todo', '0', 'to-dos'], ['diet', '0', 'kcal eaten'], ['water', '0 L', 'water']].filter(([k]) => !shown.has(k)).map(([k, v, l]) => cring(v, l, k)).join('');
  return r ? `<div class="c-rings">${r}</div>` : '';
}

// the banner in the look's own type, as in the approved mockup
// shown: the widget types on the board. A banner never repeats what a widget below it shows (LAUNCH A16): no summary sentence (the day, the
// tasks and the rest have their widgets), a ring only for what has no widget, and on the one-page board no day thread beside the Schedule widget.
export function bannerHTML({ look, name, minutes, date, weekday, big, panelOn, wx = () => '', shown = new Set(), paged = true, sun = null }) {
  const b = bandOf(minutes), w = dateWords(date, weekday), greet = b.greet;      // no name: the profile in the nav has it (LAUNCH A16)
  const t = tools({ big, panelOn });
  if (look === 'almanac') return `<div class="mast grain banner-slot" data-min="${minutes}" data-date="${date}"><div class="hi"><button type="button" class="who-btn" aria-haspopup="menu" aria-label="${greet}. Showing ${esc(name)}; switch person" data-act="person.menu">${greet}</button></div><div class="day">${w.day}</div><div class="dmrow"><span class="dm">${w.dm}</span><span class="wk">Week ${isoWeek(date)}</span></div>${arcHTML(minutes, sun)}${wx()}</div>`;
  if (look === 'daylight') return `<div class="banner-slot"><div class="hero-c"><div class="date"><span class="p-day">${w.day}, ${w.dm}</span><span class="grow"></span>${t}</div><h1><button type="button" class="who-btn" aria-haspopup="menu" data-act="person.menu">${greet}</button></h1>${wx()}${skyRings(shown)}</div></div>`;
  return `<div class="p-col banner-slot"><div class="p-top"><div class="p-date"><span class="p-day">${w.day}, ${w.dm}</span><span class="grow"></span>${t}</div><h1 class="p-greet"><span class="dial">${ic('house')}</span>${greet}</h1>${wx()}</div>${!paged && shown.has('schedule') ? '' : threadHTML()}</div>`;
}

// Now: Precision keeps it inside the thread (no card); Daylight and Almanac have their own card
export const nowHTML = ({ look, minutes, shown = new Set(), paged = true }) => {
  if (look === 'precision' || (!paged && shown.has('schedule'))) return '';
  const clock = fmtClock(minutes), act = `<button type="button" class="btn ${look === 'almanac' ? 'btn--accent' : 'btn--primary'}" data-act="open|schedule">Open Schedule</button>`;
  if (look === 'daylight') return `<section class="card now now-c" data-app="today" aria-label="Now"><div class="rw"><span class="mk">${ic('moon')}</span><div class="bd"><div class="lbl">Now · ${clock}</div><div class="t">Nothing scheduled</div><div class="s">The one thing that matters right now will show here, with one button.</div></div>${act}</div><div class="pb" role="img" aria-label="Current block 0 % through"><i style="width:0%"></i></div></section>`;
  return `<section class="card now now-b" data-app="today" aria-label="Now"><div class="lbl"><i></i>Now · ${clock}</div><div class="t">Nothing scheduled</div><div class="s">The one thing that matters right now will show here, with one button.</div><div class="ft"><div class="ln" role="img" aria-label="Current block 0 % through"><i style="width:0%"></i></div>${act}</div></section>`;
};

export function ringsHTML(size = 132, shown = new Set()) {
  const d = [['diet', 'Eat', '0 / — kcal'], ['training', 'Move', '0 / — sets'], ['water', 'Water', '0 / — L'], ['todo', 'Tasks', '0 / —']].filter((x) => !shown.has(x[0]));
  if (!d.length) return '';
  const st = size > 110 ? 11 : 8;
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${d.map((x, i) => { const r = size / 2 - st / 2 - i * (st + 3); return `<circle data-k="${x[0]}" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${st}" style="stroke:var(--app-${x[0]}-soft)"/>`; }).join('')}</svg>`;
  return `<section class="card" aria-label="Day rings">${head('target', 'Day rings')}<div class="rings" role="img" aria-label="${d.map((x) => `${x[1]} ${x[2]}`).join(', ')}">${svg}<ul>${d.map((x) => `<li data-k="${x[0]}" data-app="${x[0]}"><i></i><b>${x[1]}</b><span>${x[2]}</span></li>`).join('')}</ul></div></section>`;
}

// Smart Stack: the three kinds suggested for this time of day, one at a time, dots under it
export const stackList = (band, shown = new Set()) => SUGGESTED[band].filter((t) => !shown.has(t));      // never a widget the board already has
export function stackHTML({ band, idx = 0, registry, bodies = {}, shown }) {
  const list = stackList(band, shown); if (!list.length) return '';
  const i = ((idx % list.length) + list.length) % list.length, type = list[i], def = registry.get(type);
  const f = frameHTML({ id: 'stack-' + type, type, app: def.app, title: def.title, icon: def.icon, size: 'M', state: bodies[type] == null ? 'loading' : 'ready', body: bodies[type] || '' });
  return `<div class="sstack" data-stack="${band}" aria-roledescription="widget stack" aria-label="Smart Stack, ${i + 1} of ${list.length}">${f}${list.length > 1 ? `<div class="stack-dots" role="group" aria-label="Choose widget in stack">${list.map((k, n) => `<button type="button" data-act="stack.go|${n}" aria-current="${n === i}" aria-label="${esc(KINDS[k][0])}"><span></span></button>`).join('')}</div>` : ''}</div>`;
}
