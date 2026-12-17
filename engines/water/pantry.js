// Drinking water out of the pantry, for any product the person links (general version of the live waterpantry.js, which was tied to one named product).
// The ledger remembers how many ml of each day were already taken out of stock, so only the DIFFERENCE is applied; undo or a lower total puts water back.
import { RULES } from './config.js';
export const pantryDelta = (ledger, date, ml) => Math.round(Math.max(0, Number(ml) || 0)) - (Number(ledger && ledger[date]) || 0);
export const trimLedger = (ledger) => { const k = Object.keys(ledger).sort(); const out = {}; for (const d of k.slice(-RULES.pantryLedgerDays)) out[d] = ledger[d]; return out; };
