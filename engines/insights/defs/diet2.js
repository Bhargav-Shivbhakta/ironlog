// D4 protein and D5 water (analytics-ten.md §3.2). Inputs are the last 7 days as plain rows (the adapter makes them).
import { RULES } from '../config.js';
import { plural } from '../wording.js';

const R = RULES;
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// data.protein = {target, days:[{date, g}]}
export const D4 = {
  id: 'D4', app: 'diet', topic: 'Protein', question: 'Am I eating enough protein?',
  inputs: [{ key: 'protein', kinds: ['diary', 'goals'] }], privacy: { partner: 'view' }, min: R.protein,
  measure(data) {
    const p = data.protein, days = ((p && p.days) || []).slice(-R.protein.windowDays);
    if (!p || !(p.target > 0)) return { needs: 'A protein goal' };
    if (days.length < R.protein.minDays) return { needs: plural(R.protein.minDays - days.length, 'more logged day', 'more logged days') };
    const mean = Math.round(avg(days.map((d) => d.g))), short = days.filter((d) => d.g < p.target * R.protein.shortShare).length;
    return { mean, target: p.target, short, n: days.length, days };
  },
  outcomes: [
    { id: 'short', when: (f) => f.mean < f.target * R.protein.shortShare, headline: 'Try for a bit more protein.', support: 'Most days came in under your goal.', action: { id: 'diet.addProteinSnack', label: 'Add a protein snack' } },
    { id: 'ok', when: () => true, headline: 'Your protein looks good.', support: 'You are close to your goal most days.', action: { id: 'diet.openMeals', label: 'See your meals' } },
  ],
  why: (f) => ({ numbers: [{ label: 'Protein a day', value: f.mean + ' g', note: 'goal ' + f.target + ' g', app: 'diet' }],
    tables: [{ title: 'Protein a day', cols: ['', 'Protein'], rows: [['You', f.mean + ' g a day'], ['Your goal', f.target + ' g a day'], ['Short days', f.short + ' of ' + f.n]] }], note: '' }),
  basis: (f) => 'From ' + plural(f.n, 'logged day', 'logged days') + '.',
};

// data.water = {days:[{date, ml, goalMl}]}
export const D5 = {
  id: 'D5', app: 'water', topic: 'Water', question: 'Did I drink enough?',
  inputs: [{ key: 'water', kinds: ['water'] }], privacy: { partner: 'view' }, min: R.water,
  measure(data) {
    const days = ((data.water && data.water.days) || []).slice(-R.water.windowDays);
    if (days.length < R.water.minDays) return { needs: plural(R.water.minDays - days.length, 'more day of water', 'more days of water') };
    const hit = days.filter((d) => d.ml >= d.goalMl).length;
    return { days, hit, n: days.length, strength: 0 };
  },
  outcomes: [
    { id: 'good', when: (f) => f.hit >= f.n * R.water.goodShare, headline: 'Water is going well.', support: 'Most days were on target.', action: { id: 'water.add', label: 'Add 250 ml', params: { ml: 250 } } },
    { id: 'more', when: () => true, headline: 'Drink a little more water.', support: 'A few days fell short.', action: { id: 'water.add', label: 'Add 250 ml', params: { ml: 250 } } },
  ],
  why: (f) => ({ numbers: [{ label: 'On target', value: f.hit + ' of ' + f.n + ' days', app: 'water' }],
    tables: [{ title: 'Water by day', cols: ['Day', 'Water', 'On target'], rows: f.days.map((d) => [d.date, d.ml + ' ml', d.ml >= d.goalMl ? 'Yes' : 'No']) }], note: '' }),
  basis: (f) => 'From ' + f.n + ' days.',
};
export const DIET2 = [D4, D5];
