// The one module every door page loads: `<html data-door="…">` says which door this page is.
import { boot } from './door.js';
import { installErrorReports, crashScreen } from './error-report.js';
const door = document.documentElement.dataset.door || 'today';
const reports = installErrorReports({ door });          // uncaught errors and rejections go to our own endpoint (doors/error-report.js)
boot(door).catch((e) => { crashScreen(document, e, { report: reports.report }); throw e; });
