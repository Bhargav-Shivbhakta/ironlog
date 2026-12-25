// A daily goal suggested from body weight (CEO 2026-12-23): a general guide, not medical advice, and always the person's to change.
// About 33 ml for each kg (the middle of the 30 to 35 ml/kg that general guides give), rounded to 50 ml, kept between 1,500 and 4,000 ml.
export const ML_PER_KG = 33, MIN = 1500, MAX = 4000;
export const GUIDE = 'A general guide, not medical advice: about 33 ml for each kg you weigh. Change it any time.';
export function goalFromWeight(kg) {
  const k = Number(kg); if (!Number.isFinite(k) || k < 25 || k > 350) return null;
  return Math.max(MIN, Math.min(MAX, Math.round(k * ML_PER_KG / 50) * 50));
}
// the newest weight from Training or Diet check-ins of the last 60 days ([{date, weight}], kg)
export const latestWeight = (checkins) => { const w = (checkins || []).filter((c) => Number(c.weight) > 0).sort((a, b) => ((a.date || a.id) < (b.date || b.id) ? 1 : -1))[0]; return w ? { kg: +w.weight, date: w.date || w.id } : null; };
// a typed weight in the person's unit -> kg
export const toKg = (v, unit) => { const n = parseFloat(String(v || '').replace(',', '.')); if (!(n > 0)) return null; return unit === 'lb' ? n * 0.45359237 : unit === 'st' ? n * 6.35029318 : n; };
