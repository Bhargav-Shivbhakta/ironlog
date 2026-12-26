// Sign out: the account's kept screen and peeks go, then the sign-in screen; signing in reloads the door for that account.
//   signOut({..., everywhere, force})  this tab's own sign-out, also "Sign out everywhere" (doors/account.js routes it here, so the order is
//       always: ask about unsent changes, mark this tab, sign out (everywhere: the server revokes first), then clear and wait for every clear)
//   endedElsewhere({...})              the session ended outside this tab (another tab, a change of email or password, another device's
//       Sign out everywhere): the same clears, awaited, then a reload to the sign-in screen (doors/door.js)
import { clearSnapshots, clearPeeks } from '../core/kv/snapshot.js';

// the look is the account's: its before-paint copy (a photo among it) does not stay on the sign-in screen
const LOOK = ['theme', 'look', 'textSize', 'contrast', 'transparency', 'tint', 'glass', 'wallpaper', 'photo', 'icons', 'colours', 'css', 'lookOwner'];
const mark = (win, on) => { try { win.__hubSigningOut = on; } catch { /* a test window */ } };
// every device copy of the account, all awaited: kept screen, peeks, the Firestore cache (clearCache: data/store/firestore-backend.js,
// the same promise the store's own sign-out clear waits on), the owner mark and the look
async function clearDevice({ kv, ls, setOwner, clearCache }) {
  await Promise.all([clearSnapshots(kv), clearPeeks(kv, ls), Promise.resolve().then(() => clearCache?.())].map((p) => p.catch(() => {})));
  setOwner?.(null);
  for (const k of LOOK) { try { ls?.removeItem('hub.' + k); } catch { /* storage closed */ } }
}
const signInHere = async (win, identity) => { const el = win.document.getElementById('app-root'); el.removeAttribute('data-ready'); await (await import('./signin.js')).signInScreen({ root: el, identity }); };

// force: the caller already asked about unsent changes; otherwise doors/unsent.js asks here. The tab is marked BEFORE Firebase signs out
// (its session.changed comes before the sign-out call returns), so doors/door.js never takes this for a sign-out from elsewhere.
export async function signOut({ win, writer, identity, kv, ls, setOwner, force = false, everywhere = false, clearCache = null, showSignIn = signInHere }) {
  if (!force) await (await import('./unsent.js')).guardUnsent({ identity });
  mark(win, true);
  try { await (everywhere ? identity.signOutEverywhere() : identity.signOut()); }
  catch (e) {
    mark(win, false);
    // the account was signed out meanwhile anyway (another tab, while the revoke was in flight): finish as a sign-out from elsewhere
    if (identity.me && !identity.me()) return endedElsewhere({ win, writer, kv, ls, setOwner, clearCache });
    throw e;                                                                 // nothing was signed out (e.g. the server could not revoke): stay as we were
  }
  if (writer) writer.stop();
  await clearDevice({ kv, ls, setOwner, clearCache });
  await showSignIn(win, identity); win.location.reload();
}
export async function endedElsewhere({ win, writer, kv, ls, setOwner, clearCache = null }) {
  if (writer) writer.stop();
  await clearDevice({ kv, ls, setOwner, clearCache });
  win.location.reload();
}
