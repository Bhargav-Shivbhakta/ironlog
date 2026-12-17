import { OZ_ML } from './config.js';
export const toUnit = (w, ml) => (w.unit === 'oz' ? Math.round(ml / OZ_ML) : Math.round(ml));
export const fromUnit = (w, v) => (w.unit === 'oz' ? Math.round(v * OZ_ML) : Math.round(v));
// "1,250 ml" or "42 oz"; the same strings as the live waterFmt
export const fmt = (w, ml) => (w.unit === 'oz' ? Math.round(ml / OZ_ML) + ' oz' : Math.round(ml).toLocaleString('en-US') + ' ml');
export const litres = (ml) => String(Math.round(ml / 10) / 100);             // design/widgets/water.html litres()
export const minutes = (hhmm) => { if (!hhmm) return 9999; const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };   // assets/app.js minutes()
export const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// mockup tm(): 24-hour label, "13:10"
export const clock = (m) => { m = ((m % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); };
// "7 AM", "1:30 PM" (live time12 of a minute count)
export const time12 = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return (h % 12 || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '') + ' ' + (h >= 12 ? 'PM' : 'AM'); };
