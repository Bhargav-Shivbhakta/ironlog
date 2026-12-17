// The tax estimate (BUD-230). Ported from apps/budget.html. United States, tax year 2025 tables, a simplified estimate, not advice;
// the tables must be reviewed every tax year and other countries need their own rule file (budget-ten.md #24).
export const TAX_YEAR_OF_TABLES = 2025;
export const TAX_RATES = [0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];
export const TAX_TABLES = {
  'Single': { std: 15000, brackets: [11925, 48475, 103350, 197300, 250525, 626350], ltcg: [48350, 533400], ctcPhaseoutStart: 200000 },
  'Married filing jointly': { std: 30000, brackets: [23850, 96950, 206700, 394600, 501050, 751600], ltcg: [96700, 600050], ctcPhaseoutStart: 400000 },
  'Married filing separately': { std: 15000, brackets: [11925, 48475, 103350, 197300, 250525, 375800], ltcg: [48350, 300000], ctcPhaseoutStart: 200000 },
  'Head of household': { std: 22500, brackets: [17000, 64850, 103350, 197300, 250500, 626350], ltcg: [64750, 566700], ctcPhaseoutStart: 200000 },
};
export function bracketTax(taxable, brackets) {
  let tax = 0, last = 0;
  for (let i = 0; i < brackets.length; i++) { const slice = Math.max(0, Math.min(taxable, brackets[i]) - last); tax += slice * TAX_RATES[i]; last = brackets[i]; }
  tax += Math.max(0, taxable - last) * TAX_RATES[TAX_RATES.length - 1];
  return tax;
}
export function ltcgTax(ordinaryTaxable, gains, thresholds) {
  if (gains <= 0) return 0;
  const zeroCap = thresholds[0], fifteenCap = thresholds[1];
  let start = ordinaryTaxable, remaining = gains, tax = 0;
  const zeroPortion = Math.max(0, Math.min(remaining, zeroCap - start)); remaining -= zeroPortion; start += zeroPortion;
  const fifteenPortion = Math.max(0, Math.min(remaining, fifteenCap - start)); tax += fifteenPortion * 0.15; remaining -= fifteenPortion; start += fifteenPortion;
  tax += remaining * 0.20;
  return tax;
}
export function childTaxCredit(agi, dependents, cfg) {
  if (dependents <= 0) return 0;
  const credit = dependents * 2000, over = Math.max(0, agi - cfg.ctcPhaseoutStart), reduction = Math.ceil(over / 1000) * 50;
  return Math.max(0, credit - reduction);
}
// the form as typed (strings) to numbers, blank = 0
export const readTaxForm = (v, year) => ({ year: parseInt(v.year, 10) || year, filing: v.filing, wages: parseFloat(v.wages) || 0, freelance: parseFloat(v.freelance) || 0, interest: parseFloat(v.interest) || 0,
  dividends: parseFloat(v.dividends) || 0, gains: parseFloat(v.gains) || 0, itemized: parseFloat(v.itemized) || 0, dependents: parseInt(v.dependents, 10) || 0, otherCredits: parseFloat(v.otherCredits) || 0,
  stateRate: parseFloat(v.stateRate) || 0, withheld: parseFloat(v.withheld) || 0 });
export function computeTaxReturn(f) {
  const cfg = TAX_TABLES[f.filing];
  const totalIncome = f.wages + f.freelance + f.interest + f.dividends + f.gains;
  const seTax = f.freelance > 0 ? f.freelance * 0.9235 * 0.153 : 0;
  const agi = Math.max(0, f.wages + f.freelance + f.interest + f.dividends + f.gains - (seTax / 2));
  const deduction = Math.max(cfg.std, f.itemized), usedItemized = f.itemized > cfg.std;
  const ordinaryTaxable = Math.max(0, agi - deduction), ordinaryTax = bracketTax(ordinaryTaxable, cfg.brackets), gainsTax = ltcgTax(ordinaryTaxable, f.gains, cfg.ltcg);
  const taxBeforeCredits = ordinaryTax + gainsTax, ctc = childTaxCredit(agi, f.dependents, cfg), credits = ctc + f.otherCredits;
  const taxAfterCredits = Math.max(0, taxBeforeCredits - credits), stateTax = agi * (f.stateRate / 100), totalTax = taxAfterCredits + seTax + stateTax;
  return { totalIncome, seTax, agi, deduction, usedItemized, ordinaryTaxable, ordinaryTax, gainsTax, taxBeforeCredits, ctc, credits, taxAfterCredits, stateTax, totalTax, balance: totalTax - f.withheld };
}

// Tables by country and year. Today only US 2025 exists (reference/tax-rules.json, entry tax-us-2025, is checked against this by a test).
// Another country or year returns {supported:false} and the screen says so in plain words instead of guessing.
export const TABLES_BY = { US: { 2025: { tables: TAX_TABLES, rates: TAX_RATES, id: 'tax-us-2025' } } };
export function tablesFor(country = 'US', year = TAX_YEAR_OF_TABLES) {
  const t = TABLES_BY[String(country).toUpperCase()] && TABLES_BY[String(country).toUpperCase()][year];
  return t ? { supported: true, ...t } : { supported: false, message: 'Tax estimates are not available for this country or year yet.' };
}
