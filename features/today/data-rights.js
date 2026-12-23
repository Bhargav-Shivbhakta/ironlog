// "Export my data" on the Account sheet (GDPR access, functions/data-rights/export.js): ask the server, then show where the file is.
// The record users/{uid}/account/export is written by the server only: {status: queued|ready|failed, url, expiresAt, mailed, code}.
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { say, head, note, button } from './settings-ui.js';

const codeOf = (e) => String((e && (e.details?.code || e.code || e.message)) || '');
export function exportWhy(e) {
  const c = codeOf(e);
  if (/recentLogin/.test(c)) return 'Sign out, sign in again, then try within 10 minutes.';
  if (/rate|resource-exhausted/.test(c)) return 'You can export twice a week. Try again later.';
  if (/unavailable|network/.test(c)) return 'No connection. Try again when you are online.';
  return 'That did not work. Try again.';
}
export function createDataRights(ctx) {
  let rec = null, asked = false;
  return {
    async load(hub) {
      if (asked) return;
      const uid = ctx.identity.me()?.uid;
      rec = uid && hub.store.system ? await hub.store.system.getDoc(`users/${uid}/account/export`).catch(() => null) : null;
    },
    exportBlock(now = Date.now()) {
      const ready = rec && rec.status === 'ready' && /^https:/.test(rec.url || '') && !(rec.expiresAt < now);
      return head('Your data') +
        (ready ? `<a class="btn btn--secondary" href="${esc(rec.url)}" target="_blank" rel="noopener" download>Download your file</a>` + note(rec.mailed ? 'We also emailed you the link. It works for 7 days.' : 'The link works for 7 days.')
          : rec && rec.status === 'queued' ? note('Your file is being made. Open this again in a few minutes.')
            : rec && rec.status === 'failed' ? note('We could not make your file. Try again later.') : '') +
        button('a.export', 'Export my data', 'btn--secondary', 'download');
    },
    async requestExport() {
      const hub = await ctx.hub();
      if (!hub.call) throw new Error('Export works once you are signed in with your own account.');
      try { await hub.call('requestExport', {}); } catch (e) { throw new Error(exportWhy(e)); }
      rec = { status: 'queued' }; asked = true; say('Your file is being made');
    },
  };
}
