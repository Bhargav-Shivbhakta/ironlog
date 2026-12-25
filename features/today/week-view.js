// Today's Week page (week-model.js): reads the week from the apps and draws it. Phone: one row per day, up to three items and "N more"; laptop: seven columns,
// everything. A day opens in Calendar, an item in its own app. The Day / Week switch is the same on both (viewSeg, also drawn on the Day view's top).
import { weekModel, mondayOf, dayHref, timeOf, addDays } from './week-model.js';
import { timeText } from '../../core/ui/time-text.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { viewSeg } from './board.js';

const PHONE_MAX = 3;
const safe = async (f, d) => { try { return await f(); } catch { return d; } };

export { viewSeg };

export function cssOnce(doc = document) {
  if (doc.querySelector('link[data-td-wk]')) return;
  const l = doc.createElement('link'); l.rel = 'stylesheet'; l.dataset.tdWk = '1'; l.href = new URL('./today-week.css', import.meta.url).href; doc.head.append(l);
}

// h: the hub; owned(app)
export async function readWeek(h, owned = () => true) {
  const today = h.today(), from = mondayOf(today), to = addDays(from, 6);
  const items = owned('calendar') || owned('todo') || owned('chores') || owned('budget') ? await safe(async () => (await h.engine('calendar')).range(from, to), []) : [];
  const meals = owned('diet') ? await safe(() => h.store.query('diary', [['date', '>=', from], ['date', '<=', to]]), []) : [];
  return weekModel({ items, meals, from, today, me: h.me ? h.me() : null, owned });
}

const item = (it) => `<li><a class="tw-it" href="${it.href}" data-app="${esc(it.app)}"><i class="tw-dot" style="--tw-c:var(--app-${esc(it.app)}-graphic)" aria-hidden="true"></i><span class="tw-t">${esc(it.title)}</span>${timeOf(it, timeText) ? `<span class="tw-h">${esc(timeOf(it, timeText))}</span>` : ''}</a></li>`;
const dayName = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
// W: weekModel(); lap: seven columns
export function weekHTML(W, { lap = false } = {}) {
  const head = `<header class="tw-head"><h1>${W.thisWeek ? 'This week' : 'Week'}</h1><p class="tw-sub">${esc(W.span)} · ${W.count} ${W.count === 1 ? 'thing' : 'things'}</p>${viewSeg('week')}</header>`;
  const days = W.days.map((d) => {
    const shown = lap ? d.items : d.items.slice(0, PHONE_MAX), more = d.items.length - shown.length;
    const label = `<a class="tw-day" href="${dayHref(d.date)}" aria-label="${dayName[d.dow]} ${d.n}${d.today ? ', today' : ''}: open in Calendar"${d.today ? ' aria-current="date"' : ''}><span class="tw-dow">${d.dow}</span><span class="tw-n">${d.n}</span></a>`;
    const list = shown.length ? `<ul class="tw-list" role="list">${shown.map(item).join('')}</ul>` : '<p class="tw-none">Nothing planned</p>';
    return `<li class="tw-d${d.today ? ' is-today' : ''}" data-date="${d.date}">${label}<div class="tw-body">${list}${more > 0 ? `<a class="tw-more" href="${dayHref(d.date)}">${more} more</a>` : ''}</div></li>`;
  }).join('');
  return `<section class="tw${lap ? ' tw--lap' : ''}" aria-label="This week">${head}<ol class="tw-days" role="list">${days}</ol></section>`;
}
export const weekShell = () => `<section class="tw tw--wait" aria-label="This week" aria-busy="true"><header class="tw-head"><h1>This week</h1><p class="tw-sub">&nbsp;</p>${viewSeg('week')}</header></section>`;
