// A daily goal suggested from body weight (CEO 2026-12-23): a general guide, not medical advice, and always the person's to change.
// About 33 ml for each kg (the middle of the 30 to 35 ml/kg that general guides give), rounded to 50 ml, kept between 1,500 and 4,000 ml.
export const ML_PER_KG = 33, MIN = 1500, MAX = 4000;
export const GUIDE = 'A general guide, not medical advice: about 33 ml for each kg you weigh, more if you are active or it is hot. Change it any time.';
// activity and climate (rating 2026-12-25): fixed additions a general guide uses, each said in the Why? lines
export const ACTIVITY = Object.freeze([['low', 'Mostly sitting', 0], ['some', 'Some exercise', 350], ['very', 'Very active', 700]]);
export const CLIMATE = Object.freeze([['mild', 'Mild', 0], ['hot', 'Hot or humid', 500]]);
const add = (list, id) => (list.find((x) => x[0] === id) || list[0])[2];
export function goalFromWeight(kg, { activity = 'low', climate = 'mild' } = {}) {
  const k = Number(kg); if (!Number.isFinite(k) || k < 25 || k > 350) return null;
  return Math.max(MIN, Math.min(MAX, Math.round((k * ML_PER_KG + add(ACTIVITY, activity) + add(CLIMATE, climate)) / 50) * 50));
}
// the numbers behind the suggestion, one line each
export function whyLines(kg, o = {}) {
  const k = Number(kg); if (!(k > 0)) return [];
  const a = ACTIVITY.find((x) => x[0] === o.activity) || ACTIVITY[0], c = CLIMATE.find((x) => x[0] === o.climate) || CLIMATE[0], base = Math.round(k * ML_PER_KG);
  return [[`${Math.round(k * 10) / 10} kg × ${ML_PER_KG} ml`, base], [a[1], a[2]], [c[1], c[2]], ['Rounded, kept between 1,500 and 4,000 ml', goalFromWeight(k, o)]];
}
// workouts in the last 28 days -> a starting guess for activity (the person can change it)
export const activityFrom = (n) => (n >= 12 ? 'very' : n >= 4 ? 'some' : 'low');
// the newest weight from Training or Diet check-ins of the last 60 days ([{date, weight}], kg)
export const latestWeight = (checkins) => { const w = (checkins || []).filter((c) => Number(c.weight) > 0).sort((a, b) => ((a.date || a.id) < (b.date || b.id) ? 1 : -1))[0]; return w ? { kg: +w.weight, date: w.date || w.id } : null; };
// a typed weight in the person's unit -> kg
export const toKg = (v, unit) => { const n = parseFloat(String(v || '').replace(',', '.')); if (!(n > 0)) return null; return unit === 'lb' ? n * 0.45359237 : unit === 'st' ? n * 6.35029318 : n; };
