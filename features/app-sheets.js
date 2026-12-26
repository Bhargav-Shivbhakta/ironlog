// The sheets the shell opens: Settings, the Add sheet and the paywall. Loaded with their first use (the shell budget).
import { APPS } from './chrome.js';
import { toast } from '../core/ui/toast.js';
import { openSheet } from '../core/ui/sheet.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { placeToast } from './toast-place.js';
import * as prefs from './today/prefs-store.js';

export function createSheets({ root, account, people, owned, style, refresh, today, hub, router, act, render, signOut, notify, nameOf, win }) {
  // what the Settings sheets need
  const ctx = {
    root, identity: account, people, owned, style, refresh, today, render,
    hub: async () => { if (!hub) throw new Error('Still starting. Try again.'); return hub(); },
    open: (app) => (['today', 'apps', 'search', 'settings', 'insights'].includes(app) ? router.go(app) : act('open', app)),
    setProfile: async (f) => { await account.setProfile(f); await render(); },
    // the options go through (Sign out everywhere: {everywhere: true}, doors/account.js); without the door's sign-out (dev), the plain one
    signOut: async (o) => { if (signOut) return signOut(o); await (o && o.everywhere ? account.signOutEverywhere() : account.signOut()); win.location.reload(); },
  };
  const say = (t) => { toast(t); placeToast(); };
  return {
    // once, shortly after the first screen: the kept stylesheet is rebuilt by this version's code, and the household's person colours come onto this device
    async later() {
      const lookAgain = () => import('./today/settings-prefs.js').then((m) => m.apply(root.ownerDocument));
      win.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => lookAgain().catch(() => {}));      // Auto follows the device
      try {
        if (prefs.get('css') || prefs.get('tint') || prefs.get('wallpaper')) await lookAgain();
        const h = hub && await hub(); if (!h || !h.store) return;
        // Language and region: the old per-app units and currency copied once (A13), then the account's copy onto this device
        Promise.all([import('./settings/region-store.js'), import('../core/region/region.js')]).then(async ([r, R]) => { const was = JSON.stringify(R.read()); await r.copyOld(h.store); if (JSON.stringify(await r.loadRegion(h.store)) !== was) (await import('../core/ui/typing.js')).whenNotTyping('screen', () => root, () => render()); }).catch(() => {});      // never under someone typing
        const uid = account.me()?.uid;
        if (uid) {          // theme, wallpaper and icons are the account's (look-sync.js)
          const s = await (await import('./today/look-sync.js')).startLookSync({ store: h.store, uid });
          if (s.cleared) return win.location.reload();
          if (s.changed) { await lookAgain(); render(); }
        }
        const { readColours, keepColours } = await import('./today/settings-colours.js'); keepColours(await readColours(h.store, account), !!people?.viewing);
      } catch { /* the look already on the page stands */ }
    },
    voice: () => import('./today/settings-voice.js').then((v) => v.syncVoice(ctx)),
    setting: (name) => import('./today/settings.js').then((m) => m.openSetting(name, ctx)).catch((e) => notify(e?.message || 'That did not open. Try again.')),
    add: () => import('./today/quick-add.js').then(({ openQuickAdd }) => openQuickAdd({
      hub: ctx.hub, today, owned,
      whose: people?.viewing ? nameOf() : '', may: people?.canEdit,
      done: (r) => { refresh(); say({ message: r.msg, action: r.undo ? { label: 'Undo', run: async () => { await r.undo(); refresh(); } } : null }); },
      fail: (m) => say({ message: m, kind: 'error' }),
    })),
    paywall(appId) {
      const n = APPS[appId] ? APPS[appId][0] : appId;
      return openSheet({ title: `Get ${n}`, body: `<div data-app="${appId}"><p class="t-body">${esc(n)} is not in your apps yet. Buying apps is not open yet.</p></div>`, footer: '<button type="button" class="btn btn--neutral" data-act="sheet.close">Close</button>' });
    },
  };
}
