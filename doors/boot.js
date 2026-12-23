// The one module every door page loads: `<html data-door="…">` says which door this page is.
import { boot } from './door.js';
import { installErrorReports, crashScreen } from './error-report.js';
const door = document.documentElement.dataset.door || 'today';
const reports = installErrorReports({ door });          // uncaught errors and rejections go to our own endpoint (doors/error-report.js)
boot(door).catch((e) => { crashScreen(document, e, { report: reports.report }); throw e; });
// real-user speed (LCP, INP, CLS, TTFB) of this load, anonymous, off with the usage counts (core/usage/vitals.js); loaded lazily, never in the way
import('../core/usage/vitals.js').then((v) => v.start({ door })).catch(() => {});
