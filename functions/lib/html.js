'use strict';
// The server's one HTML escaper (rule C-1: functions/ deploys on its own and cannot import core/, so this mirrors core/text/escape.js escHtml).
const HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => HTML[c]);
module.exports = { escHtml };
