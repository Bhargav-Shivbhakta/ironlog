// The widget's extra one-line notes: a friend's poke, caffeine today, a run of low days. Loaded with the full widget (views.js) and the laptop page, not the first paint.
import { ibtn, esc } from './html.js';
import { more } from './views-core.js';

// caffeine today, a run of low days, a friend's poke: one line each, only when there is something to say
export function notes(v) {
  const x = v.extras, lim = v.w.cafLimit, p = v.pokes && v.pokes[0];
  return (p ? `<div class="wl needs"><span class="t">${esc(p.from)} poked you${v.pokes.length > 1 ? ' · ' + v.pokes.length + ' pokes' : ''}</span>${ibtn('wt.pokeseen', 'x', 'Dismiss the poke')}</div>` : '') +
    (x && (x.caffeine || lim) ? `<p class="wsub">Caffeine about ${x.caffeine}${lim ? ' of ' + lim : ''} mg${lim && x.caffeine > lim ? ' · over your limit' : ''}</p>` : '') +
    (x && (x.sodium >= 100 || x.potassium >= 200) ? `<p class="wsub">Electrolytes from drinks: sodium about ${x.sodium} mg, potassium about ${x.potassium} mg</p>` : '') +
    (v.low >= 3 ? `<p class="wsub">${v.low} days in a row under half your goal</p>` : '');
}
more.notes = notes;
