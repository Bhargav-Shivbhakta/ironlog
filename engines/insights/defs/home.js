// Chores C1 to C3 (analytics-ten.md §3.4), Pledge P1 to P3 (§3.5), Skin S1 to S3 (§3.6, private: never shared).
import { RULES } from '../config.js';
import { plural, nm } from '../wording.js';

const act = (id, label, params) => ({ id, label, params: params || {} });
const WD = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

// ---- Chores (household kinds: both people see them) -------------------------------------------------------------------
const C = RULES.chores;
// data.chores = {weeks, split:{me, partner} (effort, not counts)}
export const C1 = {
  id: 'C1', app: 'chores', topic: 'Fair share', question: 'Is the load fair?',
  inputs: [{ key: 'chores', kinds: ['chores', 'choreLog'] }], privacy: { partner: 'view' }, min: C,
  measure(data) {
    const c = data.chores; if (!c || !c.split) return { needs: 'A couple of weeks of chores' };
    if (c.weeks < C.minWeeks) return { needs: plural(C.minWeeks - c.weeks, 'more week of chores', 'more weeks of chores') };
    const total = c.split.me + c.split.partner; if (!(total > 0)) return { needs: 'Some chores done' };
    return { mine: c.split.me / total, c, n: c.weeks, total };
  },
  outcomes: [
    { id: 'fair', when: (f) => f.mine >= C.fairLow && f.mine <= C.fairHigh, headline: 'The load looks fair.', support: 'Effort counts here, not just the number of chores.', action: act('chores.open', 'Open your chores') },
    { id: 'me', when: (f) => f.mine > C.fairHigh, headline: 'You do a bit more at home.', support: 'Swapping a chore or two could even it out.', action: act('chores.swap', 'Swap two chores') },
    { id: 'partner', when: () => true, headline: 'Your partner does a bit more.', support: 'Swapping a chore or two could even it out.', action: act('chores.swap', 'Swap two chores') },
  ],
  why: (f) => ({ numbers: [{ label: 'You', value: Math.round(f.mine * 100) + '%', app: 'chores' }, { label: 'Your partner', value: (100 - Math.round(f.mine * 100)) + '%', app: 'chores' }],
    tables: [{ title: 'Share of the effort', cols: ['', 'Share'], rows: [['You', Math.round(f.mine * 100) + '%'], ['Your partner', (100 - Math.round(f.mine * 100)) + '%']] }], note: 'Counted by effort, not by number of chores.' }),
  basis: (f) => 'From ' + f.n + ' weeks.',
};
// data.slipping = {weeks, items:[{name, lateWeeksInRow}]}
export const C2 = {
  id: 'C2', app: 'chores', topic: 'Slipping', question: 'What keeps slipping?',
  inputs: [{ key: 'slipping', kinds: ['chores', 'choreLog'] }], privacy: { partner: 'view' }, min: C,
  measure(data) {
    const s = data.slipping; if (!s) return { needs: 'A few weeks of chores' };
    if (s.weeks < C.slipWeeks) return { needs: plural(C.slipWeeks - s.weeks, 'more week of chores', 'more weeks of chores') };
    const top = (s.items || []).filter((x) => x.lateWeeksInRow >= C.slipWeeks).sort((a, b) => b.lateWeeksInRow - a.lateWeeksInRow)[0] || null;
    return { top, items: s.items || [], n: s.weeks };
  },
  outcomes: [
    { id: 'slip', when: (f) => !!f.top, headline: (f) => nm(f.top.name, 18) + ' keeps slipping.', support: 'It has been late a few weeks running.', action: (f) => act('chores.move', 'Move it to Saturday', { choreName: f.top.name }) },
    { id: 'none', when: () => true, headline: 'Nothing keeps slipping.', support: 'Your chores are staying on time.', action: act('chores.open', 'Open your chores') },
  ],
  why: (f) => ({ numbers: f.top ? [{ label: nm(f.top.name, 18), value: f.top.lateWeeksInRow + ' weeks late in a row', app: 'chores' }] : [],
    tables: [{ title: 'Late weeks in a row', cols: ['Chore', 'Weeks'], rows: f.items.map((x) => [x.name, x.lateWeeksInRow]) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' weeks.',
};
// data.week = {weeks, done, total, open:[names]}
export const C3 = {
  id: 'C3', app: 'chores', topic: 'This week', question: 'Is the home on top of things?',
  inputs: [{ key: 'week', kinds: ['chores', 'choreLog'] }], privacy: { partner: 'view' }, min: C,
  measure(data) {
    const w = data.week; if (!w || !(w.total > 0)) return { needs: 'Some chores on your list' };
    if (w.weeks < C.minWeeks) return { needs: plural(C.minWeeks - w.weeks, 'more week of chores', 'more weeks of chores') };
    return { w, left: w.total - w.done, n: w.weeks };
  },
  outcomes: [
    { id: 'all', when: (f) => f.left <= 0, headline: 'The home is on top of things.', support: 'Every chore for this week is done.', action: act('chores.open', 'Open your chores'), visual: (f) => ({ form: 'progress', done: f.w.done, total: f.w.total }) },
    { id: 'most', when: (f) => f.w.done >= f.w.total / 2, headline: 'Nearly there this week.', support: 'A few chores are still open.', action: act('chores.next', 'Do the next one'), visual: (f) => ({ form: 'progress', done: f.w.done, total: f.w.total }) },
    { id: 'some', when: () => true, headline: 'A fresh start this week.', support: 'Pick one chore and begin.', action: act('chores.next', 'Do the next one'), visual: (f) => ({ form: 'progress', done: f.w.done, total: f.w.total }) },
  ],
  why: (f) => ({ numbers: [{ label: 'Done', value: f.w.done + ' of ' + f.w.total, app: 'chores' }],
    tables: [{ title: 'Open chores', cols: ['Chore'], rows: (f.w.open || []).map((x) => [x]) }], note: '' }),
  basis: (f) => f.w.done + ' of ' + f.w.total + ' chores done this week.',
};

// ---- Pledge -----------------------------------------------------------------------------------------------------------
const P = RULES.pledge, pct = (x) => Math.round(x * 100) + '%';
// data.pledge = {days:[{date, kept}] (last 28), byWeekday:[{wd, kept, total}], now, before (kept rate, last 4 and 4 weeks before), weeks}
export const P1 = {
  id: 'P1', app: 'pledge', topic: 'Your pledge', question: 'How am I really doing?',
  inputs: [{ key: 'pledge', kinds: ['pledges'] }], privacy: { partner: 'view' }, min: P,
  measure(data) {
    const days = ((data.pledge && data.pledge.days) || []).slice(-28);
    if (days.length < P.minDays) return { needs: plural(P.minDays - days.length, 'more day of check-ins', 'more days of check-ins') };
    const kept = days.filter((d) => d.kept).length;
    return { kept, n: days.length, rate: kept / days.length, days };
  },
  outcomes: [
    { id: 'good', when: (f) => f.rate >= P.goodShare, headline: 'You are keeping it up.', support: 'Most of your recent days were kept.', action: act('pledge.checkIn', 'Check in today'), visual: (f) => ({ form: 'pips', done: f.kept, missed: f.n - f.kept }) },
    { id: 'steady', when: () => true, headline: 'Every new day is a fresh start.', support: 'Keep going. Small steps count.', action: act('pledge.checkIn', 'Check in today'), visual: (f) => ({ form: 'pips', done: f.kept, missed: f.n - f.kept }) },
  ],
  why: (f) => ({ numbers: [{ label: 'Kept', value: f.kept + ' of the last ' + f.n + ' days (' + pct(f.rate) + ')', app: 'pledge' }], tables: [], note: '' }),
  basis: (f) => 'From the last ' + f.n + ' days.',
};
export const P2 = {
  id: 'P2', app: 'pledge', topic: 'Hard day', question: 'Which day fails?',
  inputs: [{ key: 'pledge', kinds: ['pledges'] }], privacy: { partner: 'view' }, min: P,
  measure(data) {
    const by = (data.pledge && data.pledge.byWeekday) || [], total = by.reduce((s, x) => s + x.total, 0);
    if (total < P.minWeeks * 7) return { needs: plural(Math.ceil((P.minWeeks * 7 - total) / 7), 'more week of check-ins', 'more weeks of check-ins') };
    const worst = by.filter((x) => x.total >= P.minPerDay).map((x) => Object.assign({ rate: x.kept / x.total }, x)).sort((a, b) => a.rate - b.rate)[0] || null;
    return { by, worst: worst && worst.rate < P.failShare ? worst : null, n: Math.round(total / 7) };
  },
  outcomes: [
    { id: 'hard', when: (f) => !!f.worst, headline: (f) => WD[f.worst.wd] + ' are the hard day.', support: (f) => 'Most ' + WD[f.worst.wd] + ' slipped.', action: (f) => act('pledge.remind', 'Add a ' + WD[f.worst.wd].slice(0, -1) + ' reminder', { weekday: f.worst.wd }) },
    { id: 'none', when: () => true, headline: 'No day stands out.', support: 'Your pledge holds across the week.', action: act('pledge.checkIn', 'Check in today') },
  ],
  why: (f) => ({ numbers: f.worst ? [{ label: WD[f.worst.wd], value: f.worst.kept + ' of ' + f.worst.total + ' kept', app: 'pledge' }] : [],
    tables: [{ title: 'Kept by weekday', cols: ['Day', 'Kept', 'Of'], rows: f.by.map((x) => [WD[x.wd], x.kept, x.total]) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' weeks.',
};
export const P3 = {
  id: 'P3', app: 'pledge', topic: 'Over time', question: 'Is it getting easier?',
  inputs: [{ key: 'pledge', kinds: ['pledges'] }], privacy: { partner: 'view' }, min: P,
  measure(data) {
    const p = data.pledge; if (!p || p.now == null || p.before == null) return { needs: 'Eight weeks of check-ins' };
    if (p.weeks < P.trendWeeks) return { needs: plural(P.trendWeeks - p.weeks, 'more week of check-ins', 'more weeks of check-ins') };
    return { now: p.now, before: p.before, diff: p.now - p.before, n: p.weeks };
  },
  outcomes: [
    { id: 'easier', when: (f) => f.diff >= P.trendGap, headline: 'It is getting easier.', support: 'You keep it more often than before.', action: (f) => (f.now > P.raiseAbove ? act('pledge.raise', 'Raise the goal') : act('pledge.checkIn', 'Check in today')) },
    { id: 'harder', when: (f) => f.diff <= -P.trendGap, headline: 'It has been harder lately.', support: 'That is okay. Small steps count.', action: act('pledge.checkIn', 'Check in today') },
    { id: 'steady', when: () => true, headline: 'You are holding steady.', support: 'Your pace has stayed about the same.', action: act('pledge.checkIn', 'Check in today') },
  ],
  why: (f) => ({ numbers: [{ label: 'Now', value: pct(f.now), app: 'pledge' }, { label: 'Before', value: pct(f.before), app: 'pledge' }],
    tables: [{ title: 'Kept, now and before', cols: ['', 'Kept'], rows: [['Now', pct(f.now)], ['Two months ago', pct(f.before)]] }], note: '' }),
  basis: (f) => 'From ' + f.n + ' weeks.',
};

// ---- Skin (never shared) ------------------------------------------------------------------------------------------------
const S = RULES.skin;
// data.skin = {weeks:[{week, bad}] (flare count per week, oldest first), change:{product, weeksAfter, before, after}, nights:[{date, done}]}
export const S1 = {
  id: 'S1', app: 'skin', topic: 'Your skin', question: 'Is my skin improving?',
  inputs: [{ key: 'skin', kinds: ['skinCheckins', 'skinTracking'] }], privacy: { partner: 'never' }, min: S,
  measure(data) {
    const w = ((data.skin && data.skin.weeks) || []).slice(-6);
    if (w.length < S.minWeeks) return { needs: plural(S.minWeeks - w.length, 'more week of skin check-ins', 'more weeks of skin check-ins') };
    const better = w.slice(1).filter((x, i) => x.bad < w[i].bad).length, worse = w.slice(1).filter((x, i) => x.bad > w[i].bad).length;
    return { better, worse, steps: w.length - 1, weeks: w, n: w.length };
  },
  outcomes: [
    { id: 'better', when: (f) => f.better > f.worse, headline: 'Your skin is improving.', support: 'More weeks better than worse lately.', action: act('skin.comparePhotos', 'Compare photos') },
    { id: 'worse', when: (f) => f.worse > f.better, headline: 'A rougher patch. It passes.', support: 'Stick with your routine for now.', action: act('skin.comparePhotos', 'Compare photos') },
    { id: 'same', when: () => true, headline: 'Your skin is about the same.', support: 'No big change in the last weeks.', action: act('skin.comparePhotos', 'Compare photos') },
  ],
  why: (f) => ({ numbers: [{ label: 'Better weeks', value: f.better + ' of ' + f.steps, app: 'skin' }], tables: [{ title: 'Flare-ups by week', cols: ['Week', 'Flare-ups'], rows: f.weeks.map((x) => [x.week, x.bad]) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' weeks.',
};
export const S2 = {
  id: 'S2', app: 'skin', topic: 'New product', question: 'Is the new product working?',
  inputs: [{ key: 'skin', kinds: ['skinProducts', 'skinCheckins'] }], privacy: { partner: 'never' }, min: S,
  measure(data) {
    const c = data.skin && data.skin.change; if (!c) return { needs: 'A new product to look at' };
    if (c.weeksAfter < S.minAfterWeeks) return { needs: plural(S.minAfterWeeks - c.weeksAfter, 'more week with the product', 'more weeks with the product') };
    const rel = c.before > 0 ? (c.after - c.before) / c.before : (c.after > 0 ? 1 : 0);
    return { c, rel, n: c.weeksAfter, strength: Math.min(1, Math.abs(rel)) };
  },
  outcomes: [
    { id: 'calmer', when: (f) => f.rel <= -S.changeShare, headline: 'Your skin looks calmer.', support: (f) => 'It started after you began ' + nm(f.c.product, 20) + '.', action: act('skin.keep', 'Keep it') },
    { id: 'reacting', when: (f) => f.rel >= S.changeShare, headline: 'Your skin may be reacting.', support: (f) => 'It got busier after you began ' + nm(f.c.product, 20) + '.', action: act('skin.pause', 'Pause it') },
    { id: 'same', when: () => true, headline: 'No change yet.', support: 'Give it a few more weeks.', action: act('skin.keep', 'Keep it') },
  ],
  why: (f) => ({ numbers: [{ label: 'Before', value: String(f.c.before), note: 'flare-ups a week', app: 'skin' }, { label: 'Since', value: String(f.c.after), note: 'flare-ups a week', app: 'skin' }],
    tables: [{ title: 'Before and after', cols: ['', 'Flare-ups a week'], rows: [['Before', f.c.before], ['Since you started', f.c.after]] }], note: 'This is a hint about timing, not proof the product did it.' }),
  basis: (f) => 'From ' + f.n + ' weeks since the change.', early: (f) => f.n < 8,
};
export const S3 = {
  id: 'S3', app: 'skin', topic: 'Routine', question: 'Do I keep to the routine?',
  inputs: [{ key: 'skin', kinds: ['skinDone'] }], privacy: { partner: 'never' }, min: S,
  measure(data) {
    const n = ((data.skin && data.skin.nights) || []).slice(-14);
    if (n.length < S.minNights) return { needs: plural(S.minNights - n.length, 'more night of routine', 'more nights of routine') };
    const done = n.filter((x) => x.done).length;
    return { done, n: n.length, nights: n };
  },
  outcomes: [
    { id: 'steady', when: (f) => f.done / f.n >= S.goodShare, headline: 'Your evening routine is steady.', support: 'You kept it most nights.', action: act('skin.openRoutine', 'Open your routine'), visual: (f) => ({ form: 'pips', done: f.done, missed: f.n - f.done }) },
    { id: 'slips', when: () => true, headline: 'The evening routine slips sometimes.', support: 'A reminder can help it stick.', action: act('skin.remind', 'Set a reminder'), visual: (f) => ({ form: 'pips', done: f.done, missed: f.n - f.done }) },
  ],
  why: (f) => ({ numbers: [{ label: 'Routine done', value: f.done + ' of ' + f.n + ' nights', app: 'skin' }], tables: [{ title: 'Nights', cols: ['Night', 'Done'], rows: f.nights.map((x) => [x.date, x.done ? 'Yes' : 'No']) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' nights.',
};
export const HOME = [C1, C2, C3, P1, P2, P3, S1, S2, S3];
