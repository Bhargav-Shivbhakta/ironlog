// One escaper per output format, shared by every app and engine (rule C-1: these were separate copies in 9 files, 2026-12-22).
//   escHtml(s)  text or an attribute value inside HTML: & < > " ' (null and undefined give '')
//   escIcs(s)   a TEXT value in an iCalendar file (RFC 5545 3.3.11): backslash, ; , and line breaks
// core/widgets/frame.js escapeHTML is the older HTML escaper (no ', null gives 'null'); new code uses escHtml.
const HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => HTML[c]);
export const escIcs = (s) => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
