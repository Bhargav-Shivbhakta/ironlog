// "HH:MM" as shown: 24-hour, or 12-hour with AM / PM (the live 12/24 switch).
import { parts12, pad2 } from './time.js';
export const fmtHour = (t, use24 = true) => { if (use24) return t; const p = parts12(t); return p.h12 + ':' + pad2(p.mm) + ' ' + p.ampm; };
