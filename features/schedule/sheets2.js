// The sheets for what the brief adds beyond the mockup: the timeline (drag to move and resize), replan, the reviews, find a time for both,
// the routine editor, automations, sharing, insights, settings, backup. Few words (U-10). Same kit classes as sheets.js.
import { ic, esc, btn, tk, chip, seg, bar, dur, hmOf, hmShow, timeIn, toggle } from './html.js';
import { timesIn } from '../../core/ui/times-in.js';
import { DAY_SHORT, DAY_LONG, dom, longDate } from './model.js';
import { ref } from './widget-views.js';
import { weekday, addDays } from '../../engines/time/civil.js';
import { lanes, chipChoices } from '../../engines/schedule/timeline.js';
import { categorize } from '../../engines/schedule/categories.js';
import { STARTERS } from '../../engines/schedule/routines.js';
import { stepsTotal, stepAt, countdown } from '../../engines/schedule/remind.js';
import { LEVELS, LEVEL_WORDS, LEVEL_HELP } from '../../engines/schedule/busy.js';
import { MODE_LABEL } from '../../engines/schedule/automations.js';
import { MODES as TRAVEL_MODES } from '../../engines/schedule/travel.js';
import { WEEK_ORDER } from '../../engines/schedule/blocks.js';

export const PXM = 1.4;                                         // pixels per minute on the timeline (5 minutes is about 6 px)
const h = (icn, t, small) => `<h4>${ic(icn)}${t}${small != null ? `<small>${small}</small>` : ''}</h4>`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ibtnS = (act, icn, label) => `<button type="button" class="icon-btn" data-act="s.${act}" aria-label="${esc(label)}">${ic(icn)}</button>`;

// ---------- the timeline ----------
export function timeline(m, D) {
  const d = m.b.days[D.i], lo = Math.max(0, Math.floor((d.bounds.dayStart - 30) / 60) * 60), hi = Math.min(1560, Math.ceil((d.bounds.dayEnd + 30) / 60) * 60);
  const its = d.items.filter((x) => (x.type === 'block' || x.type === 'event' || x.type === 'travel') && x.cat !== 'sleep'), L = lanes(its.map((x) => ({ id: x.id, start: x.start, end: x.end })));
  const lane = Object.fromEntries(L.map((x) => [x.id, x]));
  let hours = ''; for (let t = lo; t <= hi; t += 60) hours += `<div class="tl-h" style="top:${(t - lo) * PXM}px"><span>${hmShow(t).replace(/:00(?=\s?[AaPp]\.?\s?[Mm])/, '')}</span></div>`;
  const now = d.date === m.b.today && m.b.now >= lo && m.b.now <= hi ? `<div class="tl-now" style="top:${(m.b.now - lo) * PXM}px" aria-hidden="true"></div>` : '';
  const items = its.map((x) => { const l = lane[x.id] || { lane: 0, lanes: 1 }, ev = x.type !== 'block', top = (x.start - lo) * PXM, ht = Math.max(26, (x.end - x.start) * PXM), sel = D.sel === x.id, mv = (x.type === 'block' && !x.fixed) || (x.type === 'event' && !x.auto && x.repeat === 'once');
    return `<div class="tl-it${ev ? ' ev' : ''}${x.type === 'travel' ? ' trv' : ''}${x.done ? ' done' : ''}${sel ? ' sel' : ''}${mv ? '' : ' fixed'}${ht < 40 ? ' short' : ''}" data-ref="${ref(x)}" data-start="${x.start}" data-end="${x.end}" data-movable="${mv ? 1 : 0}" style="top:${top}px;height:${ht}px;left:calc(46px + (100% - 50px) * ${l.lane / l.lanes});width:calc((100% - 50px) / ${l.lanes} - 3px);--c:${m.catColor(x.cat)}" tabindex="0" role="button" aria-label="${esc(x.title + ', ' + hmShow(x.startHM) + ' to ' + hmShow(x.endHM) + (mv ? '. Press to choose a time, or hold and drag' : x.fixed ? '. Stays put' : ''))}"><span class="tl-n">${x.type === 'travel' ? '' : ic(x.fixed ? 'lock' : m.catIcon(x.cat), 'icon--s tl-ic')}${esc(x.title)}</span><small>${hmShow(x.startHM)}–${hmShow(x.endHM)}</small>${mv ? '<span class="tl-grip" data-edge="end" aria-hidden="true"></span>' : ''}</div>`; }).join('');
  const sel = its.find((x) => x.id === D.sel);
  const nudge = sel && (sel.type === 'block' || sel.type === 'event') ? `<div class="shs"><h4>${ic('clock')}${esc(sel.title)}<small>${hmShow(sel.startHM)}–${hmShow(sel.endHM)}</small></h4><div class="chips" role="group" aria-label="Move ${esc(sel.title)}">${chipChoices(sel.start, sel.end).map((c) => chip('tl.nudge|' + ref(sel) + '~' + c.start + '~' + c.end, (c.delta > 0 ? '+' : '−') + Math.abs(c.delta) + ' min', false)).join('')}</div><div class="chips" role="group" aria-label="Length">${[-15, -5, 5, 15].map((q) => chip('tl.nudge|' + ref(sel) + '~' + sel.start + '~' + (sel.end + q), q > 0 ? 'Longer ' + q : 'Shorter ' + -q, false)).join('')}</div></div>` : '';
  // To place (rating gap 7): unscheduled tasks from To-Do; pick one, then tap a time (or take the next free time)
  const pk = (D.tray || []).find((q) => q.id === D.pick), nextFree = pk ? (() => { const busy = its.filter((x) => x.type !== 'travel'), from = d.date === m.b.today ? Math.ceil(Math.max(lo, m.b.now) / 5) * 5 : Math.max(lo, d.bounds.dayStart); for (let t = from; t + pk.minutes <= hi; t += 5) if (!busy.some((x) => t < x.end && t + pk.minutes > x.start)) return t; return null; })() : null;
  const tray = (D.tray || []).length ? `<div class="shs tray">${h('inbox', 'To place', D.tray.length)}<div class="chips" role="group" aria-label="Tasks to place">${D.tray.map((q) => `<button type="button" class="chip" aria-pressed="${D.pick === q.id}" data-act="s.tl.pick|${esc(q.id)}">${esc(q.title)}<small>${q.minutes} min</small></button>`).join('')}</div>${pk ? `<p class="wsub" role="status">${esc('Tap a time for ' + pk.title + '.')}</p>${nextFree != null ? `<div class="btnrow">${btn('tl.place|' + nextFree, 'Next free time, ' + hmShow(nextFree), 'btn--secondary', 'clock')}</div>` : ''}` : ''}</div>` : '';
  const b = tray + `<p class="wsub" id="tl-hint">Hold a block, then drag it.</p><div class="tl-warn" id="tl-warn" role="status" aria-live="polite">${D.warn ? ic('triangle-alert', 'icon--s') + esc(timesIn(D.warn)) : ''}</div>${D.push ? `<div class="btnrow">${btn('tl.push', 'Push the rest later', 'btn--secondary', 'move')}</div>` : ''}<div class="tl${pk ? ' picking' : ''}" id="tl" data-lo="${lo}" data-hi="${hi}" data-px="${PXM}" data-date="${d.date}" data-i="${D.i}" style="height:${(hi - lo) * PXM}px">${hours}${now}${items}</div>${nudge}`;
  const days = `<div class="chips" role="radiogroup" aria-label="Day">${m.b.days.slice(0, 7).map((q, i) => chip('tl.day|' + i, i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY_SHORT[weekday(q.date)] + ' ' + dom(q.date), D.i === i, 'radio')).join('')}</div>`;
  return { t: 'Timeline', sub: esc(longDate(d.date)), b: days + b, label: 'Timeline of ' + longDate(d.date) };
}

// ---------- replan: missed blocks, always a tap, with Undo ----------
export function replan(m, D) {
  const r = m.b.replan, c = r && r.card;
  if (!c || !r.moves.length) return { t: 'Missed blocks', sub: 'Nothing to move', b: '<p class="empty-s">Every block that has passed is ticked, skipped or moved.</p>' };
  const rows = r.moves.map((mv) => `<li><span class="t"><span>${esc(r.titleOf ? r.titleOf(mv.id) : mv.id)}</span><small>${esc(m.dayName(mv.from.date))} ${hmShow(mv.from.start)} → ${mv.to.date === mv.from.date ? '' : esc(m.dayName(mv.to.date)) + ' '}${hmShow(mv.to.start)}${mv.kind === 'push' ? ' · pushed later to make room' : ''}</small></span></li>`).join('');
  const ai = m.b.modes['AUT-051'] !== 'off' ? `<div class="btnrow">${btn('rp.ai', 'Ask the assistant instead', 'btn--secondary', 'wand-sparkles')}</div>` : '';
  const skipRows = (r.missed || []).length ? '' : '';
  return { t: esc(c.title), sub: 'Nothing moves until you tap', b: `<p class="cline">${esc(timesIn(c.ask))}</p><ul class="shl" role="list">${rows}</ul>${ai}${D.aiNote ? `<p class="note">${ic('info', 'icon--s')}${esc(D.aiNote)}</p>` : ''}`,
    f: btn('rp.skip', 'Skip them today', 'btn--secondary') + btn('rp.apply', r.moves.length === 1 ? 'Move it' : 'Move them', 'btn--primary', 'check') };
}

// ---------- reviews: morning, evening, weekly ----------
export function review(m, D) {
  const c = D.card; if (!c) return { t: 'Review', b: '<p class="empty-s">Nothing to review right now.</p>' };
  if (D.kind === 'weekly') { const rows = (c.cats || []).map((x) => `<li><span class="lead-dot" style="--c:${m.catColor(x.cat)}"></span><span class="t"><span>${esc(x.label)}</span><small>${x.doneBlocks} of ${x.blocks} blocks</small></span><b>${x.pct}%</b></li>`).join('');
    return { t: 'Your week', sub: c.planned ? Math.round((100 * c.done) / c.planned) + '% of planned time done' : 'No blocks yet', b: `<ul class="shl" role="list">${rows || '<li><span class="t">No blocks this week</span></li>'}</ul>` + (c.suggestion ? `<p class="note">${ic('sparkles', 'icon--s')}${esc(c.suggestion.text)}</p>` : ''), f: btn('rv.dismiss|weekly', 'Done', 'btn--primary') }; }
  if (D.kind === 'morning' || D.kind === 'evening') return guided(m, D, c);
  const list = D.kind === 'morning' ? (c.items || []).map((id) => m.find(id, m.b.today)).filter(Boolean) : [];
  const ev = D.kind === 'evening' ? (c.move || []).concat(c.letGo || []).map((id) => m.find(id, m.b.today)).filter(Boolean) : [];
  const rows = (list.length ? list : ev).map((x) => `<li><span class="t"><span>${esc(x.title)}</span><small>${hmShow(x.startHM)}–${hmShow(x.endHM)}</small></span></li>`).join('');
  return { t: c.title, sub: D.kind === 'morning' ? 'Your day, in one look' : 'Close the day', b: `<p class="cline">${esc(timesIn(c.text))}</p>${rows ? `<ul class="shl" role="list">${rows}</ul>` : ''}`,
    f: (D.kind === 'morning' ? btn('tl.open|0', 'Change', 'btn--secondary') + btn('rv.dismiss|morning', c.yes || 'Yes', 'btn--primary', 'check') : (c.letGo && c.letGo.length || c.move && c.move.length ? btn('rv.letgo', 'Let them go', 'btn--secondary') : '') + (c.move && c.move.length ? btn('rv.move', 'Move to tomorrow', 'btn--primary', 'arrow-right') : btn('rv.dismiss|evening', 'Done', 'btn--primary'))) };
}

// The guided morning plan and evening shutdown (rating gap 12, as Sunsama): three short steps, Back and Next; the evening's choices are made at the end, with one Undo
function guided(m, D, c) {
  const day = m.b.days[0], blocks = day.items.filter((x) => x.type === 'block' && x.cat !== 'sleep'), step = D.step || 0, N = 3, row = (x, extra = '') => `<li><span class="t"><span>${esc(x.title)}</span><small>${hmShow(x.startHM)}–${hmShow(x.endHM)}</small></span>${extra}</li>`;
  const nav = (last, finish) => (step ? btn('rv.step|' + (step - 1), 'Back', 'btn--secondary', 'arrow-left') : btn('sheet.close', 'Later', 'btn--secondary')) + (step < last ? btn('rv.step|' + (step + 1), 'Next', 'btn--primary', 'arrow-right') : finish);
  const sub = 'Step ' + (step + 1) + ' of ' + N;
  if (D.kind === 'morning') {
    const left = blocks.filter((x) => !x.done && x.end > m.b.now), tray = (m.b.tray || []).filter((q) => !D.placed.includes(String(q.id))), first = left[0];
    const steps = [
      [h('sun', 'Your day', left.length), `<ul class="shl" role="list">${left.map((x) => row(x)).join('') || '<li><span class="t"><span>Nothing left to do today</span></span></li>'}</ul><div class="btnrow">${btn('tl.open|0', 'Change on the timeline', 'btn--secondary', 'calendar-clock')}</div>`],
      [h('inbox', 'Tasks to place', tray.length), tray.length ? `<ul class="shl" role="list">${tray.slice(0, 6).map((q) => `<li><span class="t"><span>${esc(q.title)}</span><small>${q.minutes || 30} min</small></span>${btn('rv.place|' + esc(String(q.id)), 'Fit it in', 'btn--secondary')}</li>`).join('')}</ul>` : '<p class="empty-s">Every task has a time.</p>'],
      [h('check', 'Ready'), `<p class="cline">${esc(left.length + (left.length === 1 ? ' block' : ' blocks') + ' left' + (D.placed.length ? ', ' + D.placed.length + (D.placed.length === 1 ? ' task' : ' tasks') + ' placed' : '') + (first ? '. First up: ' + first.title + ' at ' : '.'))}${first ? esc(hmShow(first.startHM)) + '.' : ''}</p>`],
    ];
    return { t: 'Plan my day', sub, b: `<div class="shs">${steps[step][0]}${steps[step][1]}</div>`, f: nav(N - 1, btn('rv.finish|morning', 'Start the day', 'btn--primary', 'check')), label: 'Plan my day, ' + sub };
  }
  const done = blocks.filter((x) => x.done), open = blocks.filter((x) => !x.done), tom = (m.b.days[1] ? m.b.days[1].items.filter((x) => x.type === 'block' && x.cat !== 'sleep') : []).slice(0, 4);
  const choice = (x) => `<div class="chips" role="radiogroup" aria-label="${esc(x.title)}">${x.movable ? chip('rv.pick|' + x.id + '~tomorrow', 'Tomorrow', D.pick[x.id] === 'tomorrow', 'radio') : ''}${chip('rv.pick|' + x.id + '~go', 'Let go', D.pick[x.id] === 'go', 'radio')}${chip('rv.pick|' + x.id + '~keep', 'Leave it', !D.pick[x.id] || D.pick[x.id] === 'keep', 'radio')}</div>`;
  const steps = [
    [h('circle-check-big', 'Done today', done.length + ' of ' + blocks.length), `<ul class="shl" role="list">${done.map((x) => row(x)).join('') || '<li><span class="t"><span>Nothing ticked yet</span></span></li>'}</ul>`],
    [h('arrow-right', 'Not done', open.length), open.length ? `<ul class="shl rv-left" role="list">${open.map((x) => `<li class="rowstack"><span class="t"><span>${esc(x.title)}</span><small>${hmShow(x.startHM)}–${hmShow(x.endHM)}</small></span>${choice(x)}</li>`).join('')}</ul>` : '<p class="empty-s">Everything is done.</p>'],
    [h('moon', 'Tomorrow', tom.length), `<ul class="shl" role="list">${tom.map((x) => row(x)).join('') || '<li><span class="t"><span>Nothing planned yet</span></span></li>'}</ul>`],
  ];
  return { t: 'Close the day', sub, b: `<div class="shs">${steps[step][0]}${steps[step][1]}</div>`, f: nav(N - 1, btn('rv.finish|evening', 'Close the day', 'btn--primary', 'check')), label: 'Close the day, ' + sub };
}

// ---------- find a time for both ----------
export function both(m, D) {
  const f = D.f, s = D.res;
  let b = `<div class="fld"><span class="fl">How long</span><div class="chips" role="radiogroup" aria-label="Length">${[[30, '30 min'], [60, '1 h'], [90, '1.5 h'], [120, '2 h']].map(([v, l]) => chip('bt.len|' + v, l, f.minutes === v, 'radio')).join('')}</div></div>` +
    `<div class="fld"><span class="fl">Prefer</span><div class="chips" role="radiogroup" aria-label="Part of the day">${[['', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']].map(([v, l]) => chip('bt.part|' + v, l, (f.prefer || '') === v, 'radio')).join('')}</div></div>` +
    `<div class="fld"><span class="fl">Look ahead</span><div class="chips" role="radiogroup" aria-label="Days">${[[7, '1 week'], [14, '2 weeks'], [28, '4 weeks']].map(([v, l]) => chip('bt.days|' + v, l, f.days === v, 'radio')).join('')}</div></div>` +
    `<div class="fld"><label for="bt-t">What for</label><input class="input" id="bt-t" data-in="bt.title" value="${esc(f.title || '')}" placeholder="Dinner, a walk, a call" autocomplete="off"></div>`;
  if (s && s.error) b += `<p class="note" role="alert">${ic('info', 'icon--s')}${esc(s.message)}</p><div class="btnrow">${btn('sh.open', 'Sharing settings', 'btn--secondary', 'users')}</div>`;
  else if (s) b += `<div class="shs">${h('calendar-check', 'Times you are both free', s.slots.length)}<ul class="shl" role="list">${s.slots.length ? s.slots.map((q, i) => `<li><span class="t"><span>${esc(m.dayName(q.date) + ' ' + longDate(q.date).split(' ').slice(1).join(' '))} · ${hmShow(q.start)} – ${hmShow(q.end)}</span><small>${esc(q.reasons.join(' · '))}</small></span>${btn('bt.pick|' + i, 'Ask', 'btn--secondary')}</li>`).join('') : '<li><span class="t"><span>No time found in that window</span><small>Try a shorter time or look further ahead.</small></span></li>'}</ul></div>`;
  return { t: 'Find a time for both', sub: 'Uses what each of you has shared', b, f: btn('bt.go', 'Find times', 'btn--primary', 'search') };
}

// ---------- the routine editor ----------
export function routine(m, D) {
  const wk = D.week, day = D.day, dd = wk[day], v = dd.variants, alt = D.alt && v, list = alt ? v.alts[D.alt - 1] || [] : dd.blocks;
  const tabs = `<div class="chips" role="radiogroup" aria-label="Day">${WEEK_ORDER.map((n) => chip('rt.day|' + n, n.slice(0, 3), n === day, 'radio')).join('')}</div>`;
  if (D.edit) { const e = D.edit;
    return { t: e.id ? 'Edit block' : 'New block', sub: day, b: `<div class="fld"><label for="rt-n">Name</label><input class="input" id="rt-n" data-in="rt.activity" value="${esc(e.activity)}" autocomplete="off"></div><div class="fld2"><div class="fld"><label for="rt-s">Starts</label>${timeIn('rt-s', 'rt.start', e.start)}</div><div class="fld"><label for="rt-e">Ends</label>${timeIn('rt-e', 'rt.end', e.end)}</div></div>` +
      `<div class="fld"><span class="fl" id="rt-fx">When plans change</span><div class="chips" role="radiogroup" aria-labelledby="rt-fx">${chip('rt.fixed|0', 'Can move', !e.fixed, 'radio')}${chip('rt.fixed|1', 'Stays put', !!e.fixed, 'radio')}</div></div>` +
      `<div class="fld"><span class="fl" id="rt-st">Steps</span><ul class="shl steps-ed" role="list" aria-labelledby="rt-st">${(e.steps || []).map((st, i) => `<li><input class="input" data-in="rt.step.${i}.title" value="${esc(st.title || '')}" aria-label="Step ${i + 1}" placeholder="Step ${i + 1}" autocomplete="off"><input class="input mins" data-in="rt.step.${i}.minutes" value="${st.minutes || ''}" inputmode="numeric" aria-label="Minutes for step ${i + 1}" placeholder="min" autocomplete="off">${ibtnS('rt.step.del|' + i, 'x', 'Remove step ' + (i + 1))}</li>`).join('')}<li><button type="button" class="lnk" data-act="s.rt.step.add">${ic('plus')}Add a step</button></li></ul>${(e.steps || []).length ? `<small class="hint">${stepsTotal(e.steps)} min of steps</small>` : ''}</div>` +
      `<div class="fld"><label for="rt-u">Link (a call or a page)</label><input class="input" id="rt-u" data-in="rt.url" inputmode="url" value="${esc(e.url || '')}" placeholder="https://" autocomplete="off"></div>` +
      `<div class="fld"><span class="fl">Links to</span><div class="chips" role="radiogroup" aria-label="Links to">${[['', 'Nothing'], ['training', 'Training'], ['diet', 'Diet'], ['skin', 'Skin'], ['chores', 'Chores'], ['todo', 'To-Do'], ['grocery', 'Grocery']].map(([k, l]) => chip('rt.link|' + k, l, (e.link || '') === k, 'radio')).join('')}</div></div>` + `<div class="fld"><span class="fl">Category</span><div class="chips" role="radiogroup" aria-label="Category">${chip('rt.cat|', 'Automatic', !e.category, 'radio')}${(D.cats || []).filter((c) => c.key !== 'free').map((c) => chip('rt.cat|' + c.key, c.label, e.category === c.key, 'radio')).join('')}</div></div><div class="btnrow"><button type="button" class="lnk" data-act="s.rt.cats">${ic('tag')}Edit categories</button></div>` + (D.err ? `<p class="note err" role="alert">${ic('circle-alert', 'icon--s')}${esc(D.err)}</p>` : ''),
      f: D.confirm ? `<span class="foot-msg" role="alert">Discard changes?</span>` + btn('rt.keep', 'Keep editing', 'btn--secondary') + btn('rt.discard', 'Discard', 'btn--del') : (e.id ? btn('rt.del', 'Delete', 'btn--del', 'trash-2') : '') + btn('rt.cancel', 'Cancel', 'btn--secondary') + btn('rt.save', 'Save block', 'btn--primary', 'check') }; }
  const mins = (t) => { const [h, mm] = String(t || '0:0').split(':'); return (+h || 0) * 60 + (+mm || 0); }, lenOf = (b) => { const a = mins(b.start), z = mins(b.end); return z === a ? 0 : z > a ? z - a : 1440 - a + z; };
  const sorted = list.slice().sort((a, z) => mins(a.start) - mins(z.start)), prevOf = (b) => { const i = sorted.indexOf(b); return i > 0 ? sorted[i - 1] : null; };
  const catLabel = (b) => { const k = b.category || categorize(b.activity, D.cats, D.pins), c = (D.cats || []).find((q) => q.key === k); return c ? c.label : ''; };
  const meta = (b) => { const same = b.start && b.end && b.start === b.end, over = !same && mins(b.end) < mins(b.start), pv = prevOf(b), ov = pv && !same && mins(b.start) < (mins(pv.end) < mins(pv.start) ? 1440 : mins(pv.end)) && mins(b.start) >= mins(pv.start);
    return [same ? 'Ends when it starts' : dur(lenOf(b)) + (over ? ' · into next day' : ''), ov ? 'Overlaps previous' : '', catLabel(b), b.link && b.link.app ? b.link.app : ''].filter(Boolean).join(' · '); };
  const rows = sorted.map((b) => `<li><button type="button" class="rowbtn" data-act="s.rt.edit|${esc(b.id)}"><span class="v wv">${hmShow(b.start)}</span><span class="t"><span>${esc(b.activity)}</span><small>${hmShow(b.end)} · ${esc(meta(b))}</small></span>${ic('chevron-right', 'chev')}</button></li>`).join('');
  const planned = list.reduce((t, b) => t + lenOf(b), 0), gap = Math.max(0, 1440 - planned), sum = list.length ? list.length + (list.length === 1 ? ' block' : ' blocks') + ' · ' + dur(planned) + ' planned' + (gap > 0 ? ' · ' + dur(gap) + ' unplanned' : '') : '0 blocks';
  const bl = `<div class="shs">${h('list-checks', day, sum)}<ul class="shl" role="list">${rows || '<li><span class="t"><span>No blocks yet</span></span></li>'}<li><button type="button" class="lnk" data-act="s.rt.new">${ic('plus')}Add a block</button></li></ul></div>`;
  const alts = `<div class="shs">${h('repeat', 'Alternate weeks')}<ul class="shl" role="list"><li><span class="t"><span>${esc(day)} differs every other week</span><small>${v ? 'Week B has its own blocks' : 'Same every week'}</small></span>${toggle('rt.alt|' + (v ? 0 : 1), !!v, 'Alternate weeks for ' + day)}</li></ul>${v ? seg('rt.altsel', [['0', 'Week A'], ['1', 'Week B']], String(D.alt || 0), 'Which week', true) : ''}</div>`;
  const tools = `<div class="shs">${h('layers', 'Routine tools')}<ul class="shl" role="list">${[['rt.starter', 'Start from a template', 'copy-plus'], ['rt.copyday', 'Copy ' + day + ' to other days', 'copy-plus'], ['rt.lastweek', 'Copy last week as it happened', 'history'], ['rt.suggest', 'Suggest blocks from what I did', 'wand-sparkles'], ['rt.paste', 'Paste a timetable', 'scroll-text']].map(([a, l, i]) => `<li><button type="button" class="rowbtn" data-act="s.${a}">${ic(i, 'icon--s lead-ic')}<span class="t"><span>${l}</span></span>${ic('chevron-right', 'chev')}</button></li>`).join('')}</ul></div>`;
  return { t: 'Your routine', sub: 'Blocks that repeat every week', b: tabs + bl + alts + tools };
}
export function starters(m, D) {
  return { t: 'Start from a template', sub: 'Replaces your blocks. Undo brings them back.', b: `<ul class="shl" role="list">${STARTERS.map((s) => `<li><button type="button" class="rowbtn" data-act="s.rt.use|${s.id}"><span class="t"><span>${esc(s.name)}</span><small>${esc(s.about)}</small></span>${ic('chevron-right', 'chev')}</button></li>`).join('')}</ul>` };
}
export function copyday(m, D) {
  return { t: 'Copy ' + D.day, sub: 'Choose the days that get the same blocks', b: `<div class="chips" role="group" aria-label="Copy to">${WEEK_ORDER.filter((n) => n !== D.day).map((n) => chip('rt.cp|' + n, n.slice(0, 3), D.to.has(n))).join('')}</div>`, f: btn('rt.cpgo', D.to.size ? 'Copy to ' + D.to.size + (D.to.size === 1 ? ' day' : ' days') : 'Pick a day', 'btn--primary', 'check', D.to.size ? '' : ' disabled') };
}
export function suggest(m, D) {
  const s = D.list || [];
  return { t: 'Suggested blocks', sub: 'From the last four weeks', b: s.length ? `<ul class="shl" role="list">${s.map((x, i) => `<li>${tk('rt.sg|' + i, D.pick.has(i), (D.pick.has(i) ? 'Untick ' : 'Tick ') + x.activity)}<span class="t"><span>${esc(x.activity)}</span><small>${esc(x.weekday)} ${hmShow(x.start)}–${hmShow(x.end)} · ${x.count || 3} of 4 weeks</small></span></li>`).join('')}</ul>` : '<p class="empty-s">Nothing repeats often enough yet. Come back after a few weeks.</p>', f: s.length ? btn('rt.sggo', D.pick.size ? 'Add ' + D.pick.size : 'Pick some', 'btn--primary', 'check', D.pick.size ? '' : ' disabled') : '' };
}
export function paste(m, D) {
  return { t: 'Paste a timetable', sub: 'One class per line', b: `<div class="fld"><label for="pt-t">Timetable</label><textarea class="input" id="pt-t" data-in="pt.text" rows="6" placeholder="Mon 9-10:30 Maths&#10;Tue 13:00-14:00 Chemistry lab">${esc(D.text || '')}</textarea></div>${D.res ? `<p class="cline"><b>${D.res.blocks.length}</b> read${D.res.unread.length ? `, <b>${D.res.unread.length}</b> not understood` : ''}</p>${D.res.unread.length ? `<ul class="shl" role="list">${D.res.unread.slice(0, 6).map((l) => `<li><span class="t"><span>${esc(l)}</span></span></li>`).join('')}</ul>` : ''}` : ''}<p class="note">${ic('info', 'icon--s')}Reading a photo of a timetable needs the assistant. It is off until it is set up.</p>`, f: btn('pt.read', 'Read it', 'btn--secondary') + btn('pt.add', D.res && D.res.blocks.length ? 'Add ' + D.res.blocks.length : 'Add', 'btn--primary', 'check', D.res && D.res.blocks.length ? '' : ' disabled') };
}

// ---------- automations ----------
export function automations(m, D) {
  const A = D.auto;
  const row = (r) => { const mode = A.modes[r.id], opts = (r.modes || ['do', 'ask', 'off']).map((k) => [r.id + '~' + k, MODE_LABEL[k]]); return `<li class="am"><span class="t"><span>${esc(r.title)}</span></span></li><li class="am-c">${seg('am', opts, r.id + '~' + mode, r.title, true)}</li>`; };
  const props = A.proposals.map((p) => `<li><span class="t"><span>${esc(timesIn(p.text))}</span></span><button type="button" class="lnk" data-act="s.am.ok|${esc(p.id)}">Do it</button><button type="button" class="lnk lnk--quiet" data-act="s.am.no|${esc(p.id)}">Not now</button></li>`).join('');
  const runs = A.runs.filter((r) => !r.undone).slice(0, 5).map((r) => `<li><span class="t"><span>${esc(timesIn(r.text))}</span></span><button type="button" class="lnk lnk--quiet" data-act="s.am.undo|${esc(r.id)}">Undo</button></li>`).join('');
  const shows = A.shows.map((x) => `<li><span class="t"><span>${esc(x.title)}</span></span>${toggle('am.show|' + x.source, x.on, 'Show ' + x.title)}</li>`).join('');
  return { t: 'Automations', sub: '', b: (props ? `<div class="shs">${h('circle-alert', 'Waiting for you', A.proposals.length)}<ul class="shl" role="list">${props}</ul></div>` : '') + `<div class="shs">${h('zap', 'Rules')}<ul class="shl" role="list">${A.rules.filter((r) => !/^AUT-0(18|19|20|21|22|23)$/.test(r.id) && !/^REV/.test(r.id)).map(row).join('')}</ul></div>` + `<div class="shs">${h('layers', 'Shown in your day')}<ul class="shl" role="list">${shows || '<li><span class="t"><span>Nothing connected yet</span></span></li>'}</ul></div>` + (runs ? `<div class="shs">${h('history', 'Done for you')}<ul class="shl" role="list">${runs}</ul></div>` : '') };
}

// ---------- sharing ----------
export function sharing(m, D) {
  const st = m.b.settings, lv = st.share || {}, ppl = D.people || [], paused = st.pausedUntil && st.pausedUntil > Date.now();
  const rows = ppl.map((p) => `<li class="am"><span class="t"><span>${esc(p.name)}</span><small>${esc(LEVEL_WORDS[lv[p.id] || 'none'])}</small></span></li><li class="am-c">${seg('sh.lv', LEVELS.map((l) => [p.id + '~' + l, ({ none: 'None', busy: 'Busy', view: 'View', edit: 'Edit' })[l]]), p.id + '~' + (lv[p.id] || 'none'), 'What ' + p.name + ' sees', true)}</li>`).join('');
  const sel = D.who ? D.who : ppl[0] && ppl[0].id, level = lv[sel] || 'none', pv = D.pv;
  return { t: 'Sharing', sub: 'You choose what each person sees', b: `<ul class="shl" role="list">${rows || '<li><span class="t"><span>No one to share with yet</span><small>Invite someone from People.</small></span></li>'}</ul><p class="note">${ic('lock', 'icon--s')}${esc(LEVEL_HELP[level])}</p>` +
    (pv ? `<div class="shs">${h('search', 'What ' + esc((ppl.find((p) => p.id === sel) || {}).name || 'they') + ' would see')}<p class="cline">${esc(timesIn(pv.sentence))}</p><ul class="shl" role="list">${pv.seen.slice(0, 6).map((x) => `<li><span class="t"><span>${esc(x.title)}</span><small>${esc(longDate(x.date))} ${hmShow(x.start)}–${hmShow(x.end)}</small></span></li>`).join('') || '<li><span class="t"><span>Nothing</span></span></li>'}</ul></div>` : '') +
    `<div class="shs">${h('bell-off', 'Pause sharing')}<div class="btnrow">${paused ? btn('sh.resume', 'Share again', 'btn--primary', 'play') : btn('sh.pause|24', 'Pause for a day', 'btn--secondary', 'pause') + btn('sh.pause|168', 'Pause for a week', 'btn--secondary', 'pause')}</div>${paused ? `<p class="note">${ic('info', 'icon--s')}Paused. Nobody sees your plan until you share again.</p>` : ''}</div>` +
    `<div class="btnrow">${btn('bt.open', 'Find a time for both', 'btn--secondary', 'calendar-check')}</div>` };
}

// ---------- insights ----------
export function insights(m, D) {
  const cards = D.cards || [];
  const card = (c) => { if (c.needs) return `<article class="ci" data-card="${esc(c.id)}"><div class="ci-q">${ic('chart-column', 'icon--s')}<span>${esc(c.question)}</span></div><p class="ci-s">${ic('clock', 'icon--s')}Needs ${esc(String(c.needs).toLowerCase())} first.</p></article>`;
    const w = c.why || {}, open = D.open.has(c.id), nums = (w.numbers || []).filter((n) => n && n.label != null && n.value != null).map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b></li>`).join(''), tbl = (w.tables || []).map((t) => `<table class="cmpt"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`).join('');
    return `<article class="ci" data-card="${esc(c.id)}" aria-labelledby="ih-${esc(c.id)}"><div class="ci-q">${ic('chart-column', 'icon--s')}<span>${esc(c.question)}</span></div><h3 class="ci-h" id="ih-${esc(c.id)}">${esc(c.headline)}</h3><p class="ci-s">${esc(c.support || '')}</p><div class="btnrow"><button type="button" class="btn btn--primary btn--s" data-act="s.ins.do|${esc((c.action && c.action.id) || '')}">${esc((c.action && c.action.label) || 'Open')}</button><button type="button" class="btn btn--plain btn--s" aria-expanded="${open}" aria-controls="why-${esc(c.id)}" data-act="s.why|${esc(c.id)}">Why?</button></div><div class="whypanel" id="why-${esc(c.id)}"${open ? '' : ' hidden'}>${nums ? `<ul class="ci-n">${nums}</ul>` : ''}${tbl}<p class="note">${ic('info', 'icon--s')}${esc(c.dataNote || (c.basis && c.basis.text) || (typeof c.basis === 'string' ? c.basis : ''))}</p></div></article>`; };
  const st = D.stats;
  const week = st ? `<div class="shs">${h('chart-column', 'Last 7 days')}<div class="spark" role="img" aria-label="Blocks done per day">${(st.days || []).map((d) => `<span class="spk"><i style="height:${d.pct == null ? 4 : Math.max(4, d.pct)}%"></i><small>${esc(d.label)}</small></span>`).join('')}</div></div>` : '';
  const catRows = st && st.cats ? `<div class="shs">${h('layers', 'Time by category', st.weeklyHours + ' h a week')}<ul class="shl" role="list">${st.cats.slice(0, 8).map(([k, mins]) => `<li><span class="lead-dot" style="--c:${m.catColor(k)}"></span><span class="t"><span>${esc(m.catMeta(k).label)}</span></span><b>${dur(mins)}</b></li>`).join('')}</ul></div>` : '';
  return { t: 'Insights', sub: 'Your last few weeks', b: week + catRows + (cards.length ? cards.map(card).join('') : '<p class="empty-s">Insights show after a few weeks of ticks.</p>') };
}

// ---------- your places and travel times (the rest of the old settings sheet is Settings › Schedule) ----------
export function settings(m, D) {
  const st = m.b.settings, tv = st.travel || {}, a = D.avail || {};
  const row = (t, s, ctl) => `<li><span class="t"><span>${t}</span>${s ? `<small>${s}</small>` : ''}</span>${ctl}</li>`;
  const places = (st.places || []).map((p, i) => `<li><span class="t"><span>${esc(p.name)}</span></span><button type="button" class="lnk lnk--quiet" data-act="s.pl.del|${i}" aria-label="Remove ${esc(p.name)}">Remove</button></li>`).join('');
  const trav = a.travel ? `<div class="shs">${h('footprints', 'Travel times')}<ul class="shl" role="list">${row('Add travel time to events', '', toggle('set.travel|' + (tv.on ? 0 : 1), !!tv.on && !!a.travel, 'Travel times') )}</ul>${seg('set.mode', TRAVEL_MODES, tv.mode || 'driving', 'How you travel', true)}</div>` : '';
  const b = trav +
    `<div class="shs">${h('map-pin', 'Your places', (st.places || []).length)}<ul class="shl" role="list">${places || '<li><span class="t"><span>No places saved</span></span></li>'}<li><span class="fld" style="flex:1"><label class="sr-only" for="pl-n">Place name</label><input class="input" id="pl-n" data-in="pl.name" value="${esc(D.plName || '')}" placeholder="Home, Work, Gym" autocomplete="off"></span><button type="button" class="lnk" data-act="s.pl.add">${ic('plus')}Add</button></li></ul></div>` +
    `<p class="note"><a href="#settings?p=${encodeURIComponent('app:schedule')}">${ic('settings', 'icon--s')}Reviews, what your day shows, categories and files: Schedule settings</a></p>${D.msg ? `<p class="note">${ic('info', 'icon--s')}${esc(D.msg)}</p>` : ''}`;
  return { t: 'Your places and travel', sub: '', b };          // Settings v2: the other choices are rows of Settings › Schedule
}
