// Before a sign-out (docs/ACCOUNTS.md §5): changes made on this device that are not on the server yet would be lost, because signing out
// clears the device's copy (data/store/store.js clearCache). So we ask first. Escape and the safe button wait: the changes are sent, then
// the sign-out goes on by itself. "Sign out and lose them" is the only way to drop them.
//   guardUnsent({identity, ask, note}) -> Promise<'none' | 'waited' | 'dropped'> (resolves when the sign-out may go on)
import { confirmDialog } from '../core/ui/dialog.js';
import { toast } from '../core/ui/toast.js';
import { t } from '../core/i18n/i18n.js';

export const UNSENT = {
  title: () => t('account.unsent_title', 'Changes not sent yet'),
  body: () => t('account.unsent_body', 'You have changes that haven’t synced. Stay signed in until they’re sent?'),
  wait: () => t('account.unsent_wait', 'Yes, wait'),
  drop: () => t('account.unsent_drop', 'Sign out and lose them'),
  sending: () => t('account.unsent_sending', 'Sending your changes. You’ll be signed out once they’re sent.'),
};
// After a wait it checks again: changes made while it waited (or a queue that still is not empty) are asked about once more.
// A check that fails counts as unsent (core/identity/identity.js unsentChanges): asked, never lost quietly.
export async function guardUnsent({ identity, ask = confirmDialog, note = (message) => toast({ message }) }) {
  if (!identity || !identity.unsentChanges) return 'none';
  let result = 'none';
  for (;;) {
    if (!(await identity.unsentChanges().catch(() => true))) return result;
    const drop = await ask({ title: UNSENT.title(), body: UNSENT.body(), confirm: UNSENT.drop(), cancel: UNSENT.wait(), danger: true });
    if (drop) return 'dropped';
    note(UNSENT.sending());
    await identity.waitUntilSent(); result = 'waited';
  }
}
