// The adaptive routine: today's weather and Training's day change the routine as proposals the person accepts in one tap (AUT-041/043 and the UV line).
// Pure: it never reads the network or the store. Inputs: weather = {uvMax, tempMaxC, tempMinC, humidityPct} | null; training = {state: 'none'|'normal'|'hard'} | null.
// A proposal = {id, rule, kind: 'add'|'swap'|'skip', src: 'weather'|'training', section, stepId?, text, line, why: {big, small, basis}, patch}. patch merges into the day's overrides.
export const LIMITS = { uvHigh: 6, uvVeryHigh: 8, dryHumidity: 35, coldC: 3, hardMin: 60 };
const STRONG = ['retinoid', 'aha', 'bha', 'bp', 'scrub'];
export const uvWord = (uv) => (uv >= 11 ? 'extreme' : uv >= LIMITS.uvVeryHigh ? 'very high' : uv >= LIMITS.uvHigh ? 'high' : uv >= 3 ? 'moderate' : 'low');
const hasClass = (step, table, classesOf) => classesOf({ name: step.name, classes: step.classes || step.active || [], ingredients: step.ingredients || [] }, table).filter((c) => STRONG.includes(c));

// today's hard session from Training's finished sessions: [{durationSec}] or the plan day's status
export function trainingState({ sessions = [], planStatus = null } = {}) {
  const longest = sessions.reduce((m, s) => Math.max(m, (s.durationSec || 0) / 60), 0);
  if (longest >= LIMITS.hardMin) return { state: 'hard', minutes: Math.round(longest) };
  if (sessions.length || planStatus === 'Train') return { state: 'normal', minutes: Math.round(longest) };
  return { state: 'none', minutes: 0 };
}
// sections = the day's sections (routine.sectionsFor); table + classesOf from clash.js (strong actives are found the same way as clashes)
export function propose({ sections, weather, training, table, classesOf, declined = [], accepted = [], now = {} }) {
  const out = [], push = (p) => { if (!declined.includes(p.id) && !accepted.includes(p.id)) out.push(p); };
  const am = sections.find((s) => s.slot === 'am'), pm = sections.find((s) => s.slot === 'pm');
  if (weather && weather.uvMax != null && weather.uvMax >= LIMITS.uvHigh && am && am.steps.some((s) => s.kind === 'sunscreen' && s.due)) {
    const uv = Math.round(weather.uvMax);
    push({ id: 'uv-noon', rule: 'uv', kind: 'add', src: 'weather', section: am.key, text: 'Sunscreen again at noon', line: weather.uvMax >= LIMITS.uvVeryHigh ? 'It is very bright today.' : 'It is bright today.',
      why: { big: 'UV ' + uv, small: 'at noon, ' + uvWord(weather.uvMax), basis: 'From today\'s forecast for your place.' },
      patch: { add: [{ section: am.key, step: { id: 'adapt-spf-noon', name: 'Sunscreen again', kind: 'sunscreen', product: (am.steps.find((s) => s.kind === 'sunscreen') || {}).product, amount: 'Two finger lengths', seconds: 30, time: '12:00' } }] } });
  }
  if (weather && pm) {
    const dry = (weather.humidityPct != null && weather.humidityPct <= LIMITS.dryHumidity) || (weather.tempMinC != null && weather.tempMinC <= LIMITS.coldC), m = pm.steps.find((s) => s.kind === 'moisturiser' && s.due);
    if (dry && m) push({ id: 'dry-moisturiser', rule: 'dry', kind: 'swap', src: 'weather', section: pm.key, stepId: m.id, text: 'Richer moisturiser', line: 'Dry air tonight.',
      why: { big: weather.humidityPct != null && weather.humidityPct <= LIMITS.dryHumidity ? weather.humidityPct + ' %' : Math.round(weather.tempMinC) + ' °C', small: weather.humidityPct != null && weather.humidityPct <= LIMITS.dryHumidity ? 'humidity, dry' : 'tonight, cold', basis: 'From tonight\'s forecast for your place.' },
      patch: { swap: { [m.id]: { name: 'Richer moisturiser' } } } });
  }
  if (training && training.state === 'hard' && pm) {
    const strong = pm.steps.filter((s) => s.due && hasClass(s, table, classesOf).length);
    for (const s of strong) push({ id: 'hard-skip-' + s.id, rule: 'hard', kind: 'skip', src: 'training', section: pm.key, stepId: s.id, text: 'Skip ' + s.name.toLowerCase() + ' tonight', line: 'Training: hard session',
      why: { big: training.minutes + ' min', small: 'of training today', basis: 'From Training today. General guidance, not medical advice.' }, patch: { skip: [s.id] } });
    const c = pm.steps.find((s) => s.kind === 'cleanser' && s.due);
    if (strong.length && c) push({ id: 'hard-gentle-' + c.id, rule: 'hard', kind: 'swap', src: 'training', section: pm.key, stepId: c.id, text: 'Gentle cleanser', line: 'Training: hard session', why: { big: training.minutes + ' min', small: 'of training today', basis: 'From Training today. General guidance, not medical advice.' }, patch: { swap: { [c.id]: { name: 'Gentle cleanser' } } } });
  }
  return out;
}
// merge a proposal's patch into the day's overrides (immutable). Accepting twice does nothing.
export function apply(over = {}, p) {
  const o = { skip: [...(over.skip || [])], add: [...(over.add || [])], swap: { ...(over.swap || {}) }, accepted: [...(over.accepted || [])], declined: over.declined || [] };
  if (o.accepted.includes(p.id)) return o;
  for (const s of p.patch.skip || []) if (!o.skip.includes(s)) o.skip.push(s);
  for (const a of p.patch.add || []) if (!o.add.some((x) => x.step.id === a.step.id)) o.add.push(a);
  Object.assign(o.swap, p.patch.swap || {}); o.accepted.push(p.id); return o;
}
export const decline = (over = {}, p) => ({ ...over, declined: [...new Set([...(over.declined || []), p.id])] });
// undo one accepted proposal: rebuild the overrides from the proposals still accepted
export function undo(over, p, all) { const keep = all.filter((x) => x.id !== p.id && (over.accepted || []).includes(x.id)); let o = { declined: over.declined || [] }; for (const x of keep) o = apply(o, x); return o; }
// day shape: reminder times follow wake and sleep (AUT-041): morning = wake + 30 min, night = sleep - 60 min
const hm = (m) => String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0');
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const followDay = ({ wake, sleep }) => ({ am: hm(mins(wake) + 30), pm: hm(mins(sleep) - 60) });
