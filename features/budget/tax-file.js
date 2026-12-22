// "Download summary" for the tax estimate (the original's BUD-232): one self-contained page to keep or print; Print, Save as PDF covers the rest.
import { esc, money } from './html.js';
export function taxSummaryHtml(f, r, today) {
  const rows = (list) => `<table>${list.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`, $ = (v) => money(v);
  return `<!doctype html><meta charset="utf-8"><title>Tax summary ${esc(String(f.year))}</title><style>body{font-family:system-ui,sans-serif;max-width:40em;margin:2em auto;padding:0 1em}th,td{text-align:left;padding:4px 16px 4px 0}td{text-align:right}</style><h1>Tax summary ${esc(String(f.year))}</h1><p>${esc(f.filing)}. A simple US federal estimate made on ${esc(today)}. It is not tax advice.</p>` + // token-ok: the downloaded file opens outside the app, without tokens
    `<h2>${r.balance >= 0 ? 'About ' + esc($(r.balance)) + ' to pay' : 'About ' + esc($(-r.balance)) + ' back'}</h2>` +
    `<h2>What you entered</h2>${rows([['Wages', $(f.wages || 0)], ['Freelance', $(f.freelance || 0)], ['Interest', $(f.interest || 0)], ['Dividends', $(f.dividends || 0)], ['Long-term gains', $(f.gains || 0)], ['Withheld', $(f.withheld || 0)]])}` +
    `<h2>How it adds up</h2>${rows([['Total income', $(r.totalIncome)], ['Adjusted income', $(r.agi)], ['Deduction', $(r.deduction)], ['Income tax', $(r.ordinaryTax)], ['Long-term gains tax', $(r.gainsTax)], ['Credits', $(-r.credits)], ['Self-employment tax', $(r.seTax)], ['State tax', $(r.stateTax)], ['Total tax', $(r.totalTax)]])}`;
}
export function downloadTax(f, r, today, doc = document) {
  const a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([taxSummaryHtml(f, r, today)], { type: 'text/html' })); a.download = `tax-summary-${f.year}.html`; doc.body.append(a); a.click(); a.remove();
}
