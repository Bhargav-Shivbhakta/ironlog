// Cross-app insights (analytics-ten.md §4): X1 sleep and training, X3 protein and strength. Always "may be linked", always small-number honest.
import { RULES } from '../config.js';
import { splitCompare } from '../stats.js';
import { pairDef } from '../custom.js';
import { kg, plural } from '../wording.js';
import { tableOf } from '../card.js';

const S = RULES.cross.sleep, hundred = (x) => Math.round(x / 100) * 100;

// data.sleep.nights = [{date, hours}] (the night that ended on `date`), data.sessions = [{date, volume}] (kg lifted that day)
export const X1 = {
  id: 'X1', app: 'training', cross: true, topic: 'Sleep and training', question: 'Do I lift more after a good night?',
  inputs: [{ key: 'sleep', kinds: ['checkins'] }, { key: 'sessions', kinds: ['workouts'] }], privacy: { partner: 'view' }, min: S,
  measure(data) {
    const nights = (data.sleep && data.sleep.nights) || [], sessions = data.sessions || [], by = new Map(nights.map((x) => [x.date, x.hours]));
    const pairs = sessions.filter((s) => by.has(s.date)).map((s) => ({ a: by.get(s.date), b: s.volume }));
    const cmp = splitCompare(pairs, S.cutH);
    const nShort = pairs.filter((p) => p.a < S.cutH).length, nGood = pairs.length - nShort;
    if (nShort < S.hintPerSide) return { needs: plural(S.hintPerSide - nShort, 'more short night', 'more short nights') + ' to compare' };
    if (nGood < S.hintPerSide) return { needs: plural(S.hintPerSide - nGood, 'more night of ' + S.cutH + '+ hours', 'more nights of ' + S.cutH + '+ hours') + ' to compare' };
    if (!(cmp.sig && cmp.pct >= S.minGapPct && cmp.direction === 'higher')) return { needs: 'No clear link yet' };
    const early = nights.length < S.minNights || nShort < S.minPerSide || nGood < S.minPerSide;
    return { cmp, nShort, nGood, n: pairs.length, nights: nights.length, early, pts: pairs, strength: cmp.share };
  },
  outcomes: [{ id: 'linked', when: () => true, headline: 'Sleep 6+ hours before gym days.', support: 'You lift more when you do.', action: { id: 'schedule.earlyNight', label: 'Plan an early night' } }],
  why(f) {
    const pts = [{ label: 'Under 6 hours', value: hundred(f.cmp.meanLow) }, { label: '6 hours or more', value: hundred(f.cmp.meanHigh) }];
    const table = tableOf(pts, ['Sleep', 'Lifted']);
    table.rows = table.rows.map((r) => [r[0], kg(r[1])]);
    return {
      numbers: pts.map((p) => ({ label: p.label, value: kg(p.value), note: 'lifted that day', app: 'training' })),
      tables: [{ title: "Lifted per session by sleep", cols: ["Night's sleep", 'Lifted that day'], rows: table.rows }],
      chart: { form: 'bars', series: [{ name: 'Lifted', points: pts.map((p) => ({ x: p.label, y: p.value })) }], table },
      note: (f.early ? 'Only ' + plural(f.nShort, 'short night', 'short nights') + ' so far, so this is a hint, not a fact. ' : 'From ' + f.n + ' sessions. ') + 'It may be linked.',
    };
  },
  noteOnly: true, basis: (f) => 'From ' + f.nights + ' nights of sleep and ' + f.n + ' sessions.', early: (f) => f.early,
};

// X3: the same engine as a custom insight, with the fixed 100 g split and the spec's minimum (6 weeks for a hint, 8 for sure)
export const X3 = pairDef({ id: 'X3', first: 'protein', second: 'squat', weeks: 12, cut: RULES.cross.protein.cutG, cross: true, partner: 'view' });
export const CROSS = [X1, X3];
