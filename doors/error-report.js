// Error reports to our own server (LAUNCH-READINESS OP-3; functions/ops/client-error.js; runbook docs/runbooks/incident.md).
// installErrorReports() listens for uncaught errors and unhandled promise rejections and sends each new one once (at most 5 a page load);
// crashScreen() is the "Could not start" screen, with "Send report" and "Reload".
// Sent: the build version (window.__snapV), the door, the route NAME (the first two plain words of the address's #, never ids or dates),
// the error kind, its message cut to 300 characters with emails, links, long numbers and quoted text removed, and the stack (file:line:col).
// Never sent: the query string, names, form values, record ids, the account. The server scrubs again and keeps only what it allows.
// The endpoint is same-origin (/api/client-error, a Firebase Hosting rewrite to the function). Nothing is sent from localhost or 127.0.0.1
// (the test harness) unless ?report=1 is in the address, and nothing at all when the page is not on http(s).
const MAX_AUTO = 5;

export function scrub(s, max = 300) {
  return String(s == null ? '' : s).slice(0, 2000)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)]+/gi, (u) => { const m = /\/([\w.-]+\.m?js)(:\d+:\d+)?$/.exec(u.split(/[?#]/)[0]); return m ? m[1] + (m[2] || '') : '[link]'; })
    .replace(/\d{4,}/g, '#')
    .replace(/(["'`\u201c\u2018])((?:(?!\1).){0,400})\1/g, (all, q, inner) => (/^[A-Za-z_$][\w$]{0,30}$/.test(inner) ? all : `${q}…${q}`))
    .replace(/\s+/g, ' ').trim().slice(0, max);
}
// only file:line:col of each stack line (paths and queries dropped), at most 10 lines
export const stackOf = (e) => String((e && e.stack) || '').split('\n').map((l) => { const m = /([\w.-]+\.m?js)(?:\?[^:\s)]*)?:(\d+):(\d+)/.exec(l); const fn = /^\s*at\s+([\w$.<>]{1,60})\s+\(/.exec(l) || /^([\w$.<>]{1,60})@/.exec(l.trim()); return m ? `at ${fn ? fn[1] : '?'} (${m[1]}:${m[2]}:${m[3]})` : null; }).filter(Boolean).slice(0, 10).join('\n');
export const routeOf = (hash) => { const parts = String(hash || '').replace(/^#?\/?/, '').split(/[/?&#]/).slice(0, 2); const out = []; for (const p of parts) { if (!/^[a-z][a-z-]{0,20}$/.test(p)) break; out.push(p); } return out.join('/'); };

export function payload(err, { kind = 'error', door, win = globalThis } = {}) {
  const e = err instanceof Error ? err : { message: typeof err === 'string' ? err : (err && err.message) || 'Unknown error', stack: err && err.stack };
  return { kind, message: scrub(`${e.name && e.name !== 'Error' ? e.name + ': ' : ''}${e.message || ''}`), stack: stackOf(e), door: String(door || ''), v: String(win.__snapV || 'dev'), route: routeOf(win.location && win.location.hash) };
}

export function installErrorReports({ win = window, door = '', endpoint, send } = {}) {
  const loc = win.location || {}; const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname || '') && !/[?&]report=1\b/.test(loc.search || '');
  const on = /^https?:$/.test(loc.protocol || '') && !local;
  const url = endpoint || new URL('../api/client-error', new URL('.', import.meta.url)).href;     // this file sits in doors/, one folder below the site root (built: assets/)
  const post = send || ((body) => {
    const text = JSON.stringify(body);
    try { if (win.navigator && win.navigator.sendBeacon && win.navigator.sendBeacon(url, new win.Blob([text], { type: 'application/json' }))) return true; } catch (_) { /* fall through */ }
    try { win.fetch(url, { method: 'POST', body: text, headers: { 'content-type': 'application/json' }, keepalive: true, credentials: 'omit' }).catch(() => {}); return true; } catch (_) { return false; }
  });
  const seen = new Set(); let sent = 0;
  const report = (err, kind = 'error', { force = false } = {}) => {
    if (!on) return false; const p = payload(err, { kind, door, win }); const key = p.kind + '|' + p.message + '|' + p.stack.split('\n')[0];
    if (!force && (seen.has(key) || sent >= MAX_AUTO)) return false; seen.add(key); sent++;
    return post(p) !== false;
  };
  const onError = (ev) => { if (ev && ev.error) report(ev.error, 'error'); else if (ev && ev.message) report({ message: ev.message }, 'error'); };
  const onRejection = (ev) => report(ev && ev.reason, 'rejection');
  win.addEventListener('error', onError); win.addEventListener('unhandledrejection', onRejection);
  return { report, enabled: on, stop: () => { win.removeEventListener('error', onError); win.removeEventListener('unhandledrejection', onRejection); } };
}

// The crash screen: what went wrong in one plain line, "Send report" (sends this error once, says so) and "Reload". Kit classes only.
export function crashScreen(doc, err, { report } = {}) {
  const box = doc.createElement('div'); box.setAttribute('role', 'alert'); box.className = 'crash'; box.style.cssText = 'padding:16px;display:grid;gap:12px;max-width:480px';
  const p = doc.createElement('p'); p.textContent = 'Could not start: ' + ((err && err.message) || 'unknown error'); p.style.cssText = 'margin:0;overflow-wrap:anywhere;font-size:17px';
  const row = doc.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
  const btn = (label, cls, fn) => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label; b.addEventListener('click', fn); row.append(b); return b; };
  const say = doc.createElement('p'); say.setAttribute('aria-live', 'polite'); say.style.cssText = 'margin:0;min-height:1.5em';
  const send = btn('Send report', 'btn--primary', () => { const ok = report ? report(err, 'crash', { force: true }) : false; send.disabled = true; say.textContent = ok ? 'Report sent. Thank you.' : 'Could not send the report here.'; });
  btn('Reload', 'btn--secondary', () => doc.defaultView && doc.defaultView.location.reload());
  box.append(p, row, say); doc.body.prepend(box); return box;
}
