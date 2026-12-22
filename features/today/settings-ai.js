// AI help: the consent screen and its switch. The server refuses every AI and voice request unless account/consent.ai is true
// (functions/ai/door.js), and only identity.setAiConsent writes it. The device-side choice `settings/ai` (h.ai) is set with it.
import { say, formSheet, list, info, button, sw } from './settings-ui.js';
import { BRAND } from '../../core/brand.js';

const why = (e) => (/unavailable|network/.test(String((e && e.code) || '')) ? 'No connection. Try again when you are online.' : 'That did not work, so nothing changed. Try again.');
// the server's record first: if it cannot be written, nothing on this device says AI is on
export async function setAi(identity, hub, on) {
  try { await identity.setAiConsent(on); } catch (e) { throw new Error(why(e)); }
  await hub.ai.set(on);
}
export async function aiAllowed(identity, hub) {
  const uid = identity.me()?.uid, rec = uid && hub.store.system ? await hub.store.system.getDoc(`users/${uid}/account/consent`).catch(() => null) : null;
  const on = await hub.ai.load(true);
  return rec ? on && rec.ai === true : on;       // no record on a stand-in backend: the device's choice stands
}
export function consentScreen(ctx, done) {
  return formSheet('AI help', () => list(info('What is sent', 'What you say or type, and the items needed to answer it.') + info('Where it goes', `To ${BRAND.name}’s AI provider, through our server.`) + info('Your choice', 'You can turn it off at any time in Settings.')) +
    button('ai.yes', 'Turn on AI', 'btn--primary') + button('ai.no', 'Not now', 'btn--plain'),
  async (k, v, el, s) => {
    if (k === 'ai.yes') { await setAi(ctx.identity, await ctx.hub(), true); await s.close(true); say('AI is on'); await done?.(); return false; }
    if (k === 'ai.no') { await s.close(true); return false; }
  });
}
export function openAiSheet(ctx) {
  return formSheet('AI help', async () => list(sw('AI help', 'Answers free-form requests and suggestions', 'ai.switch', await aiAllowed(ctx.identity, await ctx.hub()))),
    async (k, v, el, s) => {
      if (k !== 'ai.switch') return false;
      if (el.checked) { await s.close(true); consentScreen(ctx); return false; }
      const hub = await ctx.hub(); await setAi(ctx.identity, hub, false);
      say('AI is off', async () => { await setAi(ctx.identity, hub, true); s.draw(); });
    });
}
