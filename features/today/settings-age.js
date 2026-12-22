// Accounts made before sign-up asked for a date of birth have no ageBand. Once: ask for it, with the same four agreements as sign-up
// (completeSignup needs them; they are never ticked for the person). Once the server has the band this is never shown again.
import { say, formSheet, list, sw, note, button } from './settings-ui.js';
import { legalUrl } from '../../doors/signin.js';
import { CONSENTS } from '../../core/identity/identity.js';
import { BRAND } from '../../core/brand.js';

const AGREE = { terms: 'I agree to the Terms', privacy: 'I agree to the Privacy Policy', notMedical: 'I understand this is not medical advice', healthData: 'Use my health data for my features' };
const link = (f, t) => `<a href="${legalUrl(f)}" target="_blank" rel="noopener">${t}</a>`;
const codeOf = (e) => String((e && (e.details?.code || e.code || e.message)) || '');
export function ageWhy(e) {
  const c = codeOf(e);
  if (/birth-date|input\.invalid|invalid-argument/.test(c)) return 'Enter your date of birth.';
  if (/consent/.test(c)) return 'Tick each box.';
  if (/unavailable|network/.test(c)) return 'No connection. Try again when you are online.';
  return 'That did not work. Try again.';
}
export async function askAge({ identity, signOut, force = false }) {
  // the profile may still be on its way
  for (let i = 0; i < 40 && !identity.me(); i++) await new Promise((r) => setTimeout(r, 250));
  if (!identity.me() || (!force && !identity.needsAge())) return null;
  let tooYoung = false, birth = ''; const ticked = {};
  return formSheet('Confirm your date of birth', () => (tooYoung
    ? note(`You need to be 18 or older to use ${BRAND.name}.`) + button('age.out', 'Sign out', 'btn--primary')
    : `<label class="set-field"><span>Date of birth</span><input class="input" type="date" data-birth autocomplete="bday" value="${birth}"></label>` +
      list(CONSENTS.map((k) => sw(AGREE[k], '', 'age.tick|' + k, !!ticked[k])).join('')) +
      `<p class="wsub set-note set-links">${link('terms', 'Terms')}${link('privacy', 'Privacy Policy')}${link('health-disclaimer', 'Health disclaimer')}</p>` +
      button('age.ok', 'Confirm', 'btn--primary') + button('age.out', 'Sign out', 'btn--plain')),
  async (k, v, el, s) => {
    if (k === 'age.tick') { ticked[v] = el.checked; birth = s.el.querySelector('[data-birth]').value; return false; }
    if (k === 'age.out') { await s.close(true); await signOut?.(); return false; }
    if (k !== 'age.ok') return false;
    birth = s.el.querySelector('[data-birth]').value;
    try { await identity.confirmAge({ birthDate: birth, accept: ticked }); }
    catch (e) { if (/tooYoung/i.test(codeOf(e))) { tooYoung = true; return true; } throw new Error(ageWhy(e)); }
    await s.close(true); say('Thank you'); return false;
  });
}
