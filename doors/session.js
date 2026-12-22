// Sign out: the account's kept screen and peeks go, then the sign-in screen; signing in reloads the door for that account.
import { clearSnapshots, clearPeeks } from '../core/kv/snapshot.js';

export async function signOut({ win, writer, identity, kv, ls, setOwner }) {
  if (writer) writer.stop();
  await identity.signOut();
  await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls)]).catch(() => {}); setOwner(null);
  // the look is the account's: its before-paint copy (a photo among it) does not stay on the sign-in screen
  for (const k of ['theme', 'look', 'textSize', 'contrast', 'transparency', 'tint', 'glass', 'wallpaper', 'photo', 'icons', 'colours', 'css', 'lookOwner']) { try { ls?.removeItem('hub.' + k); } catch { /* storage closed */ } }
  const el = win.document.getElementById('app-root'); el.removeAttribute('data-ready');
  await (await import('./signin.js')).signInScreen({ root: el, identity }); win.location.reload();
}
