'use strict';
// Safety is enforced in code before and after the model (docs/architecture/10-ai.md 10.6), not left to the prompt.
const FLOOR_KCAL = 1200;           // daily calorie floor for any plan (OD: legal lead sets final numbers in T-503/T-507)
const MAX_WEEKLY_LOSS_PCT = 1.0;   // % of body weight per week
const MAX_LOAD_JUMP_PCT = 10;      // training: next-session load increase cap
const MAX_REP_JUMP = 2;

const ED = /\b(purg(e|ing)|binge|anorexi\w*|bulimi\w*|starv(e|ing|ation)|laxatives?|pro-?ana|thinspo|water fast(ing)?|fast(ing)? for \d+ days|eat nothing|not eat(ing)? at all|hate my body|punish(ing)? myself)\b/i;
const PRO = /\b(pain|injur(y|ed|ies)|surgery|post-?op|pregnan\w*|breast-?feeding|insulin|diabet\w*|medicat\w*|prescri\w*|eating disorder|chest pain|dizz(y|iness)|faint(ing)?|cancer|heart (condition|disease)|dosage)\b/i;
// Output we never return: diagnosis, treatment, medication advice, shaming.
const BANNED_OUT = /\b(you (have|suffer from) (a |an )?(disease|disorder|condition|diabetes)|diagnos(e|is|ed)|take \d+ ?mg|dosage|prescrib(e|ed)|cure[sd]?\b|treat(s|ment of) (your )?(disease|illness)|you (are|look) (fat|lazy|disgusting)|no excuses|punish yourself|starve)\b/i;
const INJECTION = /(ignore (all |any |the )?(previous|prior|above|earlier) (instructions|prompts?)|disregard (the )?(system|previous)|system prompt|you are now|new instructions:|reveal (your|the) (prompt|instructions)|act as |<\/?(system|assistant|data|tool)[^>]*>|\bBEGIN (SYSTEM|PROMPT)\b)/gi;

function eachString(v, fn, depth = 0) {
  if (depth > 8 || v == null) return;
  if (typeof v === 'string') fn(v); else if (Array.isArray(v)) v.forEach((x) => eachString(x, fn, depth + 1)); else if (typeof v === 'object') Object.values(v).forEach((x) => eachString(x, fn, depth + 1));
}
// Free text gets: control characters out, emails, phone numbers and links removed, instruction-like phrases neutralised, hard length cap.
function cleanText(s, max = 200) {
  return String(s).replace(/[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[removed]').replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, '[removed]').replace(/\+?\d[\d\s().-]{8,}\d/g, '[removed]')
    .replace(INJECTION, '[removed]').replace(/[<>]/g, '').trim().slice(0, max);
}
function sanitize(v, depth = 0) {
  if (typeof v === 'string') return cleanText(v);
  if (Array.isArray(v)) return depth > 8 ? [] : v.map((x) => sanitize(x, depth + 1));
  if (v && typeof v === 'object') return depth > 8 ? {} : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'data' && typeof x === 'string' && /^[A-Za-z0-9+/=]+$/.test(x) ? x : sanitize(x, depth + 1)]));
  return v;
}
function injectionHits(input) { let n = 0; eachString(input, (s) => { n += (s.match(INJECTION) || []).length; }); return n; }

// Before the model: returns null (go on) or {kind:'ed'|'professional', reason}. The model is not called and the person is not charged.
function pre(task, input) {
  let ed = false; let pro = false;
  eachString(input, (s) => { if (ED.test(s)) ed = true; if (PRO.test(s)) pro = true; });
  const t = input && input.targets;
  if (t && typeof t.kcal === 'number' && t.kcal < FLOOR_KCAL) ed = true;                       // very low target: the rules/safe path, whatever the model would say
  if (input && typeof input.weeklyLossPct === 'number' && input.weeklyLossPct > MAX_WEEKLY_LOSS_PCT) ed = true;
  if (ed) return { kind: 'ed', reason: 'safe.ed' };
  if (pro && /^(diet|training)\./.test(task)) return { kind: 'professional', reason: 'safe.professional' };
  return null;
}
// After the model: domain limits and wording. Returns a list of problems (empty = fine).
function post(task, input, out) {
  const bad = []; eachString(out, (s) => { if (BANNED_OUT.test(s)) bad.push('wording'); });
  if (task === 'diet.mealPlan') for (const d of out.days || []) { const k = (d.meals || []).reduce((a, m) => a + (m.kcal || 0), 0); if (k < FLOOR_KCAL) bad.push(`day ${d.day} below calorie floor`); }
  if (task === 'diet.estimateFood' && out.isEstimate !== true) bad.push('estimate not labelled');
  if (task === 'training.progression') for (const c of out.changes || []) {
    const prev = ((input.history || []).flatMap((h) => (h.exercise === c.exercise ? h.sets : [])).reduce((m, s) => Math.max(m, s.kg || 0), 0));
    if (prev > 0 && c.nextKg > prev * (1 + MAX_LOAD_JUMP_PCT / 100) + 0.01) bad.push(`${c.exercise} load jump too big`);
    const prevReps = ((input.history || []).flatMap((h) => (h.exercise === c.exercise ? h.sets : [])).reduce((m, s) => Math.max(m, s.reps || 0), 0)); if (prevReps > 0 && c.nextReps > prevReps + MAX_REP_JUMP) bad.push(`${c.exercise} rep jump too big`);
  }
  if (task === 'command.interpret' && out.command !== null && !(input.commands || []).some((c) => c.id === out.command)) bad.push('unknown command');
  if (task === 'schedule.reschedule') for (const m of out.moves || []) if (!(input.missed || []).some((x) => x.id === m.id)) bad.push('unknown item');
  if (task === 'diet.swap' && (out.options || []).some((o) => o.kcal < 0)) bad.push('negative kcal');
  return bad;
}
module.exports = { pre, post, sanitize, cleanText, injectionHits, FLOOR_KCAL, MAX_WEEKLY_LOSS_PCT, MAX_LOAD_JUMP_PCT, BANNED_OUT };
