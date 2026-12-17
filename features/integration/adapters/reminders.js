// What the Notifications engine provides to rules that ask for "a reminder" (contract.js PROVIDES.reminders): one notice at a time, with a token to take it back.
// at = 'YYYY-MM-DDTHH:MM[:SS]' in the person's zone (the shape Skin's rules use). Everything goes through engines/notify (quiet hours, the daily cap and the person's switches apply).
import { zonedToEpoch } from '../../../engines/time/civil.js';

export function createRemindersAdapter(h) {
  return {
    async schedule({ at, text, ref, app = 'skin', kind = 'reminder' }) {
      const m = /^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)/.exec(String(at || '')); if (!m || !text) throw new Error('A reminder needs a time and words');
      const id = (ref && String(ref)) || app + '-' + m[1] + 'T' + m[2] + '-' + String(text).length, n = await h.notify();
      await n.submit({ app, kind, priority: 'nudge', title: String(text).slice(0, 120), at: zonedToEpoch(m[1], m[2], h.tz), key: app + ':' + kind + ':' + id, ref: { id }, sensitive: app === 'skin' });
      return app + ':' + id;
    },
    async cancel(token) { const t = String(token || ''), i = t.indexOf(':'); if (i < 0) return false; return (await h.notify()).resolve(t.slice(0, i), { id: t.slice(i + 1) }); },
  };
}
