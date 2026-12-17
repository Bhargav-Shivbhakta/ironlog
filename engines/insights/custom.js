// Custom insights and the "two things" cross cards (analytics-ten.md §9, §4 X3). One factory: pick two tracked series and a period,
// get a declarative definition the engine runs like any other. Minimum data and wording are the honest ones from §9.
import { RULES } from './config.js';
import { CATALOG } from './catalog.js';
import { toPeriods, pairWeeks } from './pairs.js';
import { splitCompare, round1 } from './stats.js';
import { plural, signedKg } from './wording.js';
import { tableOf } from './card.js';

const C = RULES.custom, fmtVal = (e, v) => (e.unit === ' kg' && e.derive ? signedKg(round1(v)) : String(round1(v)) + e.unit);
const seriesOf = (e, data) => (e.from ? e.from(data) : data.series && data.series[e.id]) || [];
const lower = (s) => s.toLowerCase();

// spec: {id?, first, second, weeks (4, 8, 12), lag: 'same'|'next', cut?: fixed split value (default: the person's own usual), cross?: bool,
//        partner: 'view'|'never' (custom is always 'never')}
export function pairDef(spec, catalog = CATALOG) {
  const A = catalog[spec.first], B = catalog[spec.second], weeks = spec.weeks || C.defaultWeeks, lag = spec.lag || 'same', cut = spec.cut == null ? null : spec.cut;
  const custom = !spec.cross, grain = spec.grain || 'week', step = grain === 'week' ? 7 : 1, unitWord = grain === 'week' ? 'week' : 'day';
  const M = spec.min || (spec.cross ? { hint: RULES.cross.protein.hintWeeks, ok: RULES.cross.protein.minWeeks, perSide: RULES.cross.protein.minPerSide } : { hint: C.minPeriods, ok: C.okPeriods, perSide: C.minPerSide });
  const minPer = M.perSide, hintPeriods = M.hint, okPeriods = M.ok, want = spec.want || 'higher', T = spec.text || null;
  const adv = T ? { headline: T.headline, action: T.action } : A.advice && A.advice.high;
  return {
    id: spec.id || 'custom:' + A.id + ':' + B.id, app: custom ? 'custom' : B.app, cross: true, custom,
    topic: 'Your question: ' + A.topic + ' and ' + B.topic, question: 'Does ' + lower(A.label) + ' change your ' + lower(B.short) + '?',
    inputs: [A, B].map((e) => ({ key: e.id, kinds: e.kinds })), privacy: { partner: custom ? 'never' : (spec.partner || 'view') }, min: C,
    measure(data, ctx) {
      const wa = toPeriods(seriesOf(A, data), A, ctx.today, weeks, grain), wb = toPeriods(seriesOf(B, data), B, ctx.today, weeks, grain);
      const pairs = pairWeeks(wa, wb, lag, step);
      if (pairs.length < hintPeriods) {
        const short = wa.size <= wb.size ? A : B;
        return { needs: plural(hintPeriods - pairs.length, 'more ' + unitWord, 'more ' + unitWord + 's') + ' of ' + lower(short.short) + ' records' };
      }
      const cmp = splitCompare(pairs, cut);
      if (!cmp.ok || cmp.nHigh < minPer || cmp.nLow < minPer) {
        const more = Math.max(minPer - cmp.nHigh, minPer - cmp.nLow, 1), side = cmp.nHigh < cmp.nLow ? 'above' : 'below';
        return { needs: plural(more, 'more ' + unitWord, 'more ' + unitWord + 's') + ' with ' + lower(A.short) + ' ' + side + ' your usual' };
      }
      if (spec.minEvents && pairs.filter((p) => p.b > 0).length < spec.minEvents) return { needs: plural(spec.minEvents - pairs.filter((p) => p.b > 0).length, 'more ' + lower(B.short) + ' day', 'more ' + lower(B.short) + ' days') };
      if (spec.cross && !(cmp.clear && cmp.direction === want)) return { needs: 'No clear link yet' };   // cross cards show only a real link
      return { pairs, cmp, n: pairs.length, weeks, lag, A, B, cut: cmp.cut, early: pairs.length < okPeriods, unitWord, strength: cmp.share };
    },
    outcomes: [
      { id: 'linked', when: (f) => f.cmp.clear && f.cmp.direction === want,
        headline: adv ? adv.headline : 'More ' + lower(A.short) + ' may go with more ' + lower(B.short) + '.',
        support: T ? T.support : 'Your ' + lower(B.short) + ' ' + (B.derive ? 'went up more' : 'was higher') + ' in weeks you did.',
        action: adv ? adv.action : { id: 'insights.open', label: 'Keep tracking it' } },
      { id: 'linked-less', when: (f) => f.cmp.clear, headline: 'More ' + lower(A.short) + ' may go with less ' + lower(B.short) + '.', support: 'Keep an eye on it for a few more weeks.', action: { id: 'insights.changePeriod', label: 'Look at 12 weeks', params: { weeks: 12 } } },
      { id: 'none', when: () => true, headline: 'No clear link yet.', support: 'Nothing stands out between ' + lower(A.short) + ' and ' + lower(B.short) + '.',
        action: weeks < 12 ? { id: 'insights.changePeriod', label: 'Look at 12 weeks', params: { weeks: 12 } } : { id: 'insights.new', label: 'Ask another question' } },
    ],
    why(f) {
      const c = f.cmp, hiLabel = cut == null ? 'More than usual' : round1(c.cut) + A.unit + ' or more', loLabel = cut == null ? 'Less than usual' : 'Under ' + round1(c.cut) + A.unit;
      const pts = f.pairs.map((p) => ({ label: p.key, x: round1(p.a), y: round1(p.b), value: round1(p.b) }));
      const compare = { title: B.col + ' by ' + lower(A.col), cols: [A.col, B.col], rows: [[hiLabel, fmtVal(B, c.meanHigh)], [loLabel, fmtVal(B, c.meanLow)]] };
      const timing = 'The second thing is taken from the week after.';
      return {
        numbers: [{ label: A.col + ' (' + lower(hiLabel) + ')', value: fmtVal(B, c.meanHigh), app: B.app }, { label: A.col + ' (' + lower(loLabel) + ')', value: fmtVal(B, c.meanLow), app: B.app }],
        tables: [compare], chart: { form: 'dots', series: [{ name: B.col, points: pts }], table: tableOf(pts.map((p) => ({ label: p.label, value: p.y })), ['Week', B.col]) },
        note: f.n + ' ' + f.unitWord + 's so far. ' + (f.early ? 'A hint, not a fact. ' : '') + 'It may be linked.' + (custom ? ' Only you see it.' : '') + (f.lag === 'next' ? ' ' + timing : ''),
      };
    },
    noteOnly: true, basis: (f) => 'From ' + f.n + ' weeks of both.', early: (f) => f.early,
  };
}
// "You have 7 weeks of both. Enough for a hint." (builder step 3), without running the result
export function dataCheck(first, second, data, today, weeks = C.defaultWeeks, lag = 'same', catalog = CATALOG) {
  const A = catalog[first], B = catalog[second];
  const n = pairWeeks(toPeriods(seriesOf(A, data), A, today, weeks), toPeriods(seriesOf(B, data), B, today, weeks), lag).length;
  const text = n < C.minPeriods ? 'You have ' + plural(n, 'week', 'weeks') + ' of both. Not enough yet.' : n < C.okPeriods ? 'You have ' + n + ' weeks of both. Enough for a hint.' : 'You have ' + n + ' weeks of both. Enough to look.';
  return { weeks: n, enough: n >= C.minPeriods, text };
}
