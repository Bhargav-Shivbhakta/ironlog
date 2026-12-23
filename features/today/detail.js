// The detail side panel (design/laptop-pages-b.html today-detail): a block of "Your day" pressed on a laptop opens here and the board
// narrows beside it. Everything the block's own sheet does stays one press away (Move and Open block open that sheet).
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { overlayCss } from './overlay-css.js';
import { say } from './settings-ui.js';
import { timeText } from '../../core/ui/time-text.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const span = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
export function repeatsOf(week, id) {
  const on = Object.entries(week || {}).filter(([, d]) => (d?.blocks || d || []).some?.((b) => b.id === id)).map(([k]) => (/^\d$/.test(k) ? DAYS[+k] : k.slice(0, 3)));
  if (!on.length) return '';
  const set = new Set(on.map((d) => d.toLowerCase()));
  if (set.size === 7) return 'Every day';
  if (set.size === 5 && !set.has('sat') && !set.has('sun')) return 'Weekdays';
  return on.map((d) => d[0].toUpperCase() + d.slice(1)).join(', ');
}

let cur = null;
export const closeDetail = () => cur?.close();
// c: {hub(), root, render(), openSheet(ref), open(app)} ; ref = "YYYY-MM-DD:id" as the Schedule widget writes it
export async function openDetail(ref, c) {
  overlayCss();
  const date = ref.slice(0, 10), id = ref.slice(11);
  let el = cur?.el;
  if (!el) {
    el = document.createElement('aside'); el.className = 'td-detail'; el.tabIndex = -1; document.body.append(el);
    const keys = (e) => { if (e.key === 'Escape' && !document.querySelector('.sheet, .td-pop')) { e.preventDefault(); cur?.close(); } };
    const mark = () => {
      if (!c.root.querySelector('.board') || innerWidth < 701 || c.root.querySelector('.edit, .td-edit')) return cur?.close(false);
      for (const b of c.root.querySelectorAll('.widget[data-type="schedule"] [data-act^="s.b.open|"]')) b.closest('.wl')?.classList.toggle('td-sel', b.dataset.act.slice(9) === cur?.ref);
    };
    const mo = new MutationObserver(() => mark()); mo.observe(c.root, { childList: true, subtree: true }); addEventListener('resize', mark); document.addEventListener('keydown', keys);
    cur = {
      el, mark,
      close(redraw = true) {
        mo.disconnect(); removeEventListener('resize', mark); document.removeEventListener('keydown', keys); el.remove(); delete document.documentElement.dataset.tdDetail; const r = cur.ref; cur = null;
        for (const b of c.root.querySelectorAll('.td-sel')) b.classList.remove('td-sel');
        if (redraw) Promise.resolve(c.render()).then(() => setTimeout(() => c.root.querySelector(`[data-act="s.b.open|${CSS.escape(r)}"]`)?.focus({ preventScroll: true }), 300));
      },
    };
    document.documentElement.dataset.tdDetail = '1';
  }
  cur.ref = ref;
  const h = await c.hub(), S = await h.engine('schedule');
  const draw = async () => {
    const day = await S.day(date), x = day.blocks.find((b) => b.id === id); if (!cur) return;
    if (!x) return cur.close();
    const now = day.now.date === date ? day.now.minutes : null, isNow = x.state === 'now' && now != null;
    const [linked, week] = await Promise.all([S.linkedOf(date, id).catch(() => ({})), S.week().catch(() => null)]); if (!cur) return;
    const tasks = linked.tasks || [], rep = x.movedFrom ? '' : repeatsOf(week, id), next = day.blocks.filter((b) => b.start > x.start && !b.done).slice(0, 2);
    const state = x.done ? 'done' : isNow ? 'now' : x.state === 'missed' ? 'time passed' : 'later';
    const btn = (a, label, cls = 'btn--secondary', icon = '') => `<button type="button" class="btn btn--s ${cls}" data-dt="${a}">${icon ? ic(icon, 'icon--s') : ''}${label}</button>`;
    const row = (icon, t, v) => `<li><div class="row row--static">${ic(icon, 'icon--s')}<span class="row-text"><span class="row-title">${t}</span></span><span class="row-sub">${esc(v)}</span></div></li>`;
    const rows = (rep ? row('repeat', 'Repeats', rep) : '') + tasks.slice(0, 3).map((t) => `<li><button type="button" class="row" data-dt="task">${ic('circle-check-big', 'icon--s')}<span class="row-text"><span class="row-title">Linked task</span><span class="row-sub">${esc(t.title)}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('');
    el.setAttribute('aria-label', x.title); el.dataset.app = 'schedule';
    const had = el.contains(document.activeElement) ? document.activeElement.dataset.dt : null;
    el.innerHTML = `<div class="td-dh"><span class="td-tile">${ic('calendar-clock', 'icon--s')}</span><div><h2>${esc(x.title)}</h2><small>Schedule, ${esc(state)}</small></div><button type="button" class="icon-btn" data-dt="close" aria-label="Close the side panel">${ic('x')}</button></div>` +
      `<p class="td-when">${timeText(x.startHM)} to ${timeText(x.endHM)}</p>` + (isNow ? `<p class="td-left">${span(Math.max(0, x.end - now))} left</p><div class="td-bar" role="img" aria-label="${Math.round(((now - x.start) / Math.max(1, x.end - x.start)) * 100)} percent done"><i style="width:${Math.max(0, Math.min(100, ((now - x.start) / Math.max(1, x.end - x.start)) * 100))}%"></i></div>` : now != null && x.start > now ? `<p class="td-left">Starts in ${span(x.start - now)}</p>` : '') +
      (rows ? `<ul class="list" role="list">${rows}</ul>` : '') + (x.notes ? `<p class="td-note">${esc(x.notes)}</p>` : '') +
      `<div class="td-btns">${btn('tick', x.done ? 'Mark not done' : 'Mark done', x.done ? 'btn--secondary' : 'btn--primary', 'check')}${btn('sheet', 'Move')}${x.done ? '' : btn('skip', 'Skip')}</div><div class="td-btns">${btn('sheet', 'Open block', 'btn--plain')}${x.link ? btn('link', x.link.app === 'url' ? 'Open link' : 'Open ' + (x.link.app === 'todo' ? 'To-Do' : x.link.app[0].toUpperCase() + x.link.app.slice(1)), 'btn--plain') : ''}</div>` +
      (next.length ? `<h3>Up next</h3><ul class="list" role="list">${next.map((b) => `<li><button type="button" class="row" data-dt="go|${esc(b.id)}"><span class="row-text"><span class="row-title">${esc(b.title)}</span><span class="row-sub">${timeText(b.startHM)}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('')}</ul>` : '');
    if (had) el.querySelector(`[data-dt="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
    el.onclick = (e) => {
      const b = e.target.closest('[data-dt]'); if (!b) return; const [k, v] = b.dataset.dt.split('|');
      const run = async () => {
        if (k === 'close') return cur.close();
        if (k === 'go') { cur.ref = `${date}:${v}`; cur.mark(); return openDetail(cur.ref, c); }
        if (k === 'sheet') return c.openSheet(cur.ref);
        if (k === 'task') return c.open('todo');
        if (k === 'link') return x.link.app === 'url' ? window.open(x.link.url, '_blank', 'noopener') : c.open(x.link.app);
        const r = k === 'tick' ? await S.tick(date, id, !x.done) : await S.skip(date, [id]);
        say(r?.msg || (k === 'tick' ? (x.done ? 'Marked not done' : 'Done') : 'Skipped for today'), r?.undo ? async () => { await r.undo(); await c.render(); if (cur) await draw(); } : null);
        await c.render(); await draw();
      };
      run().catch((err) => say(err?.message || 'That did not work.', null, 'error'));
    };
  };
  await draw();
  await c.render();                // the board is narrower now: its columns are worked out again
  cur?.mark(); el.focus?.({ preventScroll: true });
}
