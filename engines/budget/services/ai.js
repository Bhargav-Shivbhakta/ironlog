// The AI door, client side: the weekly recap and "can we afford it?" (budget-ten #18). The server writes the words; OUR code computes every number and
// checks the words: a number the facts do not contain makes us discard the AI text and use the plain template. AI never posts or moves money.
import { safeCall } from './errors.js';
import { fmtMoney } from '../core.js';
const numsIn = (s) => (String(s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((x) => parseFloat(x.replace(/,/g, '')));
export function factsOk(text, facts) {
  const allowed = new Set(); const walk = (v) => { if (typeof v === 'number') { allowed.add(Math.round(v)); allowed.add(Math.round(Math.abs(v))); allowed.add(Math.round(v * 100) / 100); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(facts); return numsIn(text).every((n) => allowed.has(Math.round(n)) || allowed.has(n) || n <= 31 || (n >= 2000 && n <= 2100));
}
// The template recap (no AI): used when AI is off, out of allowance, or its words fail the check.
export function templateRecap(f, fmt = fmtMoney) {
  const l = [];
  l.push(f.spent <= f.plannedToDate ? `You spent ${fmt(f.spent)}, ${fmt(f.plannedToDate - f.spent)} under plan so far.` : `You spent ${fmt(f.spent)}, ${fmt(f.spent - f.plannedToDate)} over plan so far.`);
  if (f.topCategory) l.push(`${f.topCategory.name} was the biggest: ${fmt(f.topCategory.amount)}.`);
  if (f.billsDue) l.push(`${f.billsDue.count} bill${f.billsDue.count === 1 ? '' : 's'} due next week, ${fmt(f.billsDue.amount)}.`);
  return l.join(' ');
}
export function createAiClient({ call }) {
  return {
    async config() { const r = await safeCall(call, 'ai.config', {}); return r.ok ? { recap: !!r.recap, ask: !!r.ask } : { recap: false, ask: false, error: r.error }; },
    async recap(facts, fmt) {
      const r = await safeCall(call, 'ai.recap', { facts });
      if (r.ok && r.text && factsOk(r.text, facts)) return { ok: true, text: r.text, ai: true };
      return { ok: true, text: templateRecap(facts, fmt), ai: false, note: r.ok ? 'The AI wording did not match your numbers, so the plain version is shown.' : r.error.message };
    },
    // facts must hold the forecast numbers; the answer is "an estimate, not advice" (added here, not by the server)
    async ask(question, facts) {
      const r = await safeCall(call, 'ai.ask', { question: String(question).slice(0, 300), facts });
      if (!r.ok) return r;
      if (!factsOk(r.text || '', facts)) return { ok: false, error: { code: 'unknown', message: 'The answer did not match your numbers, so it is not shown.', fallback: 'Look at the 30-day balance instead.', action: null } };
      return { ok: true, text: r.text, note: 'This is an estimate, not financial advice.' };
    },
  };
}
