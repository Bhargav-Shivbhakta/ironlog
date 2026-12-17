// Training extras that are plain logic (no screen): the quick workout, voice logging, and the wearable providers list.
// Everything here is free and local: no AI call is needed to understand "bench 60 for 8"; the AI toggle only switches the voice screen on.

// ---- quick workout: fit today's list into N minutes. Keeps the exercises in order until the time is used, 3 working sets at most each. ----
const setMin = (e) => 0.75 + (e.rest || 90) / 60;                       // a set takes about 45 s plus its rest
export function quickChoose(exs, minutes) {
  const budget = Math.max(5, Math.round(+minutes) || 20), keep = {}; let used = 0;
  for (const e of exs) {
    if (e.removed || e.skip) continue;
    const open = e.sets.filter((s) => !s.d).length; if (!open) continue;
    const n = Math.min(3, open), cost = n * setMin(e);
    if (used + cost <= budget) { keep[e.id] = n; used += cost; }
    else { const fit = Math.floor((budget - used) / setMin(e)); if (fit >= 1) { keep[e.id] = Math.min(fit, n); used += keep[e.id] * setMin(e); } break; }
  }
  if (!Object.keys(keep).length) { const f = exs.find((e) => !e.removed && !e.skip && e.sets.some((s) => !s.d)); if (f) keep[f.id] = 1; }
  return { keep, minutes: Math.round(used) };
}

// ---- voice logging: "bench press 60 for 8", "squat 100 kilos 5 reps", "8 reps at 60 on rows" ----
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const clean = (t) => String(t || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/[,]|\.(?!\d)/g, ' ').replace(/\b(kilos?|kgs?|kg|pounds?|lbs?|lb|reps?|repetitions?|times|for|at|of|by|on|x|with|the|a|my)\b/g, ' $1 ').replace(/\b([a-z]+)\b/g, (w) => (WORDS[w] != null ? String(WORDS[w]) : w));
const stem = (w) => w.replace(/(ing|es|s)$/, '');
export function parseVoice(text, exercises) {
  const t = clean(text), nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (nums.length < 2) return null;
  const toks = t.replace(/[\d.]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(kilo|kilos|kgs|kg|pound|pounds|lbs|lb|reps|rep|times|for|the|with)$/.test(w)).map(stem);
  let best = null, bs = 0;
  for (const e of exercises) { const words = String(e.name).toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2).map(stem), hit = toks.filter((w) => words.includes(w)).length; const sc = hit / Math.max(1, Math.min(words.length, toks.length || 1)); if (hit && sc > bs) { best = e; bs = sc; } }
  if (!best) return null;
  const rm = /(\d+)\s*(?:reps?|repetitions?|times|x)\b/.exec(t) || /\b(?:for|x)\s*(\d+)\b/.exec(t), r = rm ? +rm[1] : nums[nums.length - 1];
  const w = nums.find((n) => n !== r) ?? nums[0];
  return { id: best.id, name: best.name, w, r: Math.round(r), say: best.name + ' ' + w + ' × ' + Math.round(r) };
}

// ---- wearables: Strava (direct sign-in) and Garmin (through the aggregator). Off until keys exist; imports are marked private. ----
export const PROVIDERS = [
  { id: 'strava', name: 'Strava', via: 'Direct sign-in', what: 'Runs, rides and walks', note: 'Strava data stays private to you: it is never shown to buddies, groups or a coach.' },
  { id: 'garmin', name: 'Garmin', via: 'Through the wearables aggregator', what: 'Workouts, steps, sleep, heart rate', note: 'Needs an aggregator contract. Imports are private to you.' },
];
// state shown on the connect screen: off (toggle off), keys (on, but no keys yet), ready (can connect), connected
export const providerState = (p, on, status) => (!on ? 'off' : status === 'connected' ? 'connected' : status === 'ready' ? 'ready' : 'keys');
export const STATE_TEXT = { off: 'Off', keys: 'Waiting for keys', ready: 'Ready to connect', connected: 'Connected' };
