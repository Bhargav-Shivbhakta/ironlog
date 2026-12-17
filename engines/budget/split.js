// Splitting money in whole minor units (cents, pence, yen): the parts always add up to the total, with no rounding drift (budget-ten M5).
// The live app splits two ways (50 / 50 or an exact amount owed); this also does percent and 2 to 5 people (Should, budget-ten #15).
export const DIGITS = { JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, BHD: 3, KWD: 3, JOD: 3, OMR: 3, TND: 3 };
export const digitsOf = (cur = 'USD') => (cur in DIGITS ? DIGITS[cur] : 2);
export const toMinor = (amount, cur = 'USD') => Math.round(Number(amount) * Math.pow(10, digitsOf(cur)) + (Number(amount) < 0 ? -1e-9 : 1e-9));
export const fromMinor = (minor, cur = 'USD') => minor / Math.pow(10, digitsOf(cur));
// shares: weights (percents or any numbers). Largest remainder: leftover minor units go to the biggest fractions, earlier people first on a tie.
export function splitMinor(totalMinor, shares) {
  const n = shares.length, sum = shares.reduce((s, x) => s + x, 0);
  if (!n || !(sum > 0)) throw new Error('shares must add up to more than zero');
  const raw = shares.map((x) => totalMinor * x / sum), out = raw.map((x) => Math.floor(x));
  let left = totalMinor - out.reduce((s, x) => s + x, 0);
  raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}
export const splitEqual = (totalMinor, people) => splitMinor(totalMinor, Array(people).fill(1));
// who owes the payer: parts[i] for each person; `payer` index pays all. Returns [{person, owes}] for everyone but the payer.
export function owedBy(parts, payer) { return parts.map((p, i) => ({ person: i, owes: i === payer ? 0 : p })).filter((x) => x.person !== payer); }
// the live two-person rule in minor units: "half" = round(total / 2) owed, "exact" = the owed amount typed
export const twoWayOwed = (totalMinor, method, exactOwedMinor = 0) => (method === 'exact' ? exactOwedMinor : Math.round(totalMinor / 2));
