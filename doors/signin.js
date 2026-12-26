// The sign-in screen of the Firebase build: email and password, a plain message when it fails. Shown by the door only when nobody is signed in.
// Resolves when sign-in worked. (The dev build never shows it.) "Create account" switches the same form to sign-up, which also asks for the
// date of birth (18 and over, DECISIONS 2026-12-17; under 13 can never make an account) and three separate, unticked boxes: the terms and the
// privacy policy, "not medical advice" (W1) and storing health information (C1) (LAUNCH-READINESS LG-5, LG-6; health-compliance §2.4, §4.3, §6.3).
// The legal pages (app/legal/, drafts for lawyer review) are linked under the form in both modes.
// The landing's links say which screen to open: app/?screen=create opens on "Create your account", app/?screen=signin on Sign in (the default).
// Coming soon (CEO 2026-12-25): while sign-up is closed (doors/signup-open.js: the public landing config does not say signup "open"),
// "Create an account" and ?screen=create show "<name> opens soon" and a link to the landing's waitlist form instead of the form.
// The server refuses a new account anyway (functions/account/gate.js); this only says so before anyone types.
import { BRAND, pair } from '../core/brand.js';
import { escHtml } from '../core/text/escape.js';
import { signupOpen as signupOpenNow, waitlistUrl } from './signup-open.js';

// app/legal/ from here: doors/ in the source tree and assets/ in the built site are both one folder below the root
export const legalUrl = (name) => new URL(`../app/legal/${name}.html`, import.meta.url).href;
const AGE_STOP = 'hub.ageStop';      // health-compliance §6.3 step 2: this tab does not offer sign-up again after an under-age answer (nothing else is kept)

// ?screen= from the address: 'create' or 'signin' (anything else: signin)
export const screenOf = (search) => { try { return new URLSearchParams(search || '').get('screen') === 'create' ? 'create' : 'signin'; } catch { return 'signin'; } };

export function signInScreen({ root, identity, doc = root.ownerDocument, screen = screenOf(doc.defaultView?.location?.search), signupOpen = () => signupOpenNow(doc.defaultView) }) {
  return new Promise((resolve) => {
    // the approved sign-in (design/nav-mockup-v2.html P0): the logo slot and the name, one inset group for email and password, one big button
    const field = 'display:flex;align-items:center;gap:12px;min-height:52px;padding:0 16px;font-size:var(--type-body-size)', input = 'flex:1;min-width:0;height:48px;border:0;background:none;font:inherit;color:inherit;outline-offset:-2px';
    const box = 'display:flex;align-items:flex-start;gap:12px;min-height:44px;padding:10px 4px;font-size:var(--type-subhead-size);line-height:var(--type-subhead-line);color:var(--color-ink)', tick = 'flex:none;width:22px;height:22px;margin:0;accent-color:var(--color-accent)';
    const a = (name, text) => `<a href="${escHtml(legalUrl(name))}" target="_blank" rel="noopener" style="color:var(--color-accent-ink);text-decoration:underline">${text}</a>`;
    // the <style>: an inline display:flex beats the hidden attribute, so without it the hidden rows (password in reset, the sign-up rows) still showed
    root.innerHTML = `<style>.signin [hidden]{display:none!important}</style><main class="signin" style="max-width:400px;margin:0 auto;min-height:100dvh;display:flex;flex-direction:column;align-items:center;padding:max(10vh,48px) 24px 24px;box-sizing:border-box;font:var(--type-body-size)/1.35 var(--font-sans,system-ui);color:var(--color-ink)">` +
      `<span role="img" aria-label="${BRAND.name} logo" style="display:block;width:84px;height:84px;border-radius:22px;overflow:hidden;box-shadow:0 6px 16px rgba(0,0,0,.18)">${pair(BRAND.icon, 'alt="" width="84" height="84"')}</span>` +
      `<p role="img" aria-label="${BRAND.name}" style="margin:20px 0 0;height:30px;line-height:0;width:178px">${pair(BRAND.word, 'alt="" width="178" height="30" style="width:178px;height:30px;max-width:none;margin:0 auto"')}</p><p style="margin:14px 0 0;font-size:var(--type-subhead-size);line-height:var(--type-subhead-line);text-align:center;color:var(--color-ink-2)">${BRAND.tagline}</p>` +
      `<h1 style="margin:6px 0 0;font-size:var(--type-body-size);font-weight:400;color:var(--color-ink-2)">Sign in</h1>` +
      `<form novalidate style="width:100%;margin-top:32px"><div style="background:var(--color-surface);border-radius:14px;overflow:hidden">` +
      `<label style="${field}"><span style="width:88px;flex:none">Email</span><input name="email" type="email" autocomplete="username" required placeholder="name@example.com" style="${input}"></label>` +
      `<label style="${field};box-shadow:inset 0 1px 0 var(--color-line)"><span style="width:88px;flex:none">Password</span><input name="password" type="password" autocomplete="current-password" required placeholder="Required" style="${input}"></label>` +
      `<label data-create hidden style="${field};box-shadow:inset 0 1px 0 var(--color-line)"><span style="width:88px;flex:none">Born</span><input name="birthDate" type="date" autocomplete="bday" required aria-label="Date of birth" style="${input}"></label></div>` +
      `<div data-create hidden style="margin-top:14px">` +
      `<label style="${box}"><input type="checkbox" name="terms" style="${tick}"><span>I agree to the ${a('terms', 'Terms of service')} and the ${a('privacy', 'Privacy policy')}.</span></label>` +
      `<label style="${box}"><input type="checkbox" name="notMedical" style="${tick}"><span>I understand ${BRAND.name} gives general wellness information, not ${a('health-disclaimer', 'medical advice')}.</span></label>` +
      `<label style="${box}"><input type="checkbox" name="healthData" style="${tick}"><span>I agree that ${BRAND.name} stores my health information (food, workouts, body measures, skin notes) to run the app. It is never sold or used for ads.</span></label></div>` +
      `<p role="alert" data-err style="color:var(--color-danger,#b00020);min-height:1.4em;margin:12px 4px;font-size:var(--type-subhead-size)"></p><button type="submit" class="btn btn--primary" style="width:100%;min-height:52px;border-radius:14px;font-size:var(--type-body-size);font-weight:600">Sign in</button></form>` +
      `<button type="button" class="btn btn--plain" data-forgot style="font-size:var(--type-body-size);min-height:44px;margin-top:6px">Forgot password?</button>` +
      `<section data-soon hidden aria-labelledby="signin-soon" style="width:100%;margin-top:32px;text-align:center"><h2 id="signin-soon" style="margin:0;font-size:var(--type-title-2-size);line-height:var(--type-title-2-line);font-weight:600;outline:none">${BRAND.name} opens soon</h2>` +
      `<p style="margin:8px 0 0;font-size:var(--type-body-size);line-height:var(--type-body-line);color:var(--color-ink-2)">Join the waitlist and we’ll tell you the day it opens.</p>` +
      `<a class="btn btn--primary" href="${escHtml(waitlistUrl())}" data-waitlist style="display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:52px;margin-top:24px;border-radius:14px;font-size:var(--type-body-size);font-weight:600;text-decoration:none">Join the waitlist</a></section>` +
      `<p style="margin:auto 0 0;padding-top:32px"><button type="button" class="btn btn--plain" data-mode style="font-size:var(--type-body-size);min-height:44px">Create an account</button></p>` +
      `<nav aria-label="Legal" style="display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px;margin-top:12px;font-size:var(--type-subhead-size);line-height:var(--type-subhead-line)">${a('terms', 'Terms')}${a('privacy', 'Privacy')}${a('health-disclaimer', 'Health')}${a('cookies', 'Cookies')}${a('accessibility', 'Accessibility')}</nav></main>`;
    const form = root.querySelector('form'), err = root.querySelector('[data-err]'), mode = root.querySelector('[data-mode]');
    let create = false, reset = false;
    const pw = form.querySelector('[name=password]').closest('label'), forgot = root.querySelector('[data-forgot]'), ok = 'var(--color-ink-2)', bad = 'var(--color-danger,#b00020)';
    const onlyCreate = [...root.querySelectorAll('[data-create]')];
    const ss = (() => { try { return doc.defaultView.sessionStorage; } catch { return null; } })();
    const stopped = () => { try { return ss?.getItem(AGE_STOP) === '1'; } catch { return false; } };
    const say = (t, good = false) => { err.style.color = good ? ok : bad; err.textContent = t; };
    const TOO_YOUNG = `${BRAND.name} is for adults (18 and over), so no account was made. If you are worried about food or your body, talk to a parent, carer or doctor.`;
    // Forgot password: the email only, one button; the answer never says whether an account uses the address
    const resetMode = (on) => {
      reset = on; create = false; say(''); pw.hidden = on; forgot.hidden = on; onlyCreate.forEach((x) => { x.hidden = true; });
      root.querySelector('h1').textContent = on ? 'Reset your password' : 'Sign in';
      form.querySelector('[type=submit]').textContent = on ? 'Send reset link' : 'Sign in'; mode.textContent = on ? 'Back to sign in' : 'Create an account';
      form.querySelector('[name=email]').focus();
    };
    forgot.addEventListener('click', () => resetMode(true));
    const createMode = (on) => {
      create = on; err.textContent = ''; forgot.hidden = create; onlyCreate.forEach((x) => { x.hidden = !create; });
      root.querySelector('h1').textContent = create ? 'Create your account' : 'Sign in';
      form.querySelector('[type=submit]').textContent = create ? 'Create account' : 'Sign in'; mode.textContent = create ? 'I already have an account' : 'Create an account';
      form.querySelector('[name=password]').autocomplete = create ? 'new-password' : 'current-password';
      if (create && stopped()) say(TOO_YOUNG);
    };
    // sign-up closed: the "opens soon" block in place of the form; "I already have an account" goes back to Sign in
    // signupOpen() may answer at once (true/false) or with a promise; it is asked once, as the screen opens, so a tap rarely waits
    const soonBox = root.querySelector('[data-soon]'); let soon = false, openNow = null;
    const asked = (() => { let x; try { x = signupOpen(); } catch { x = false; } if (x === true || x === false) { openNow = x; return Promise.resolve(x); }
      return Promise.resolve(x).then((v) => (openNow = v === true), () => (openNow = false)); })();
    const soonMode = (on) => {
      soon = on; create = false; reset = false; say(''); soonBox.hidden = !on; form.hidden = on; forgot.hidden = on; onlyCreate.forEach((x) => { x.hidden = true; });
      root.querySelector('h1').textContent = on ? 'Create your account' : 'Sign in'; mode.textContent = on ? 'I already have an account' : 'Create an account';
      form.querySelector('[type=submit]').textContent = 'Sign in'; form.querySelector('[name=password]').autocomplete = 'current-password'; pw.hidden = false;
      if (on) soonBox.querySelector('h2').focus?.({ preventScroll: true });
    };
    soonBox.querySelector('h2').tabIndex = -1;
    const wantCreate = () => { if (openNow !== null) return openNow ? createMode(true) : soonMode(true); asked.then((o) => (o ? createMode(true) : soonMode(true))); };
    mode?.addEventListener('click', () => (soon ? soonMode(false) : reset ? resetMode(false) : create ? createMode(false) : wantCreate()));
    if (screen === 'create') { if (openNow === true) createMode(true); else { soonMode(true); if (openNow === null) asked.then((o) => { if (o && soon) { soonMode(false); createMode(true); } }); } }
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new doc.defaultView.FormData(form), email = String(f.get('email') || '').trim(), password = String(f.get('password') || '');
      if (reset) {
        if (!email) return say('Enter your email.');
        try { await identity.resetPassword(email); say('If an account uses this email, a link to reset the password is on its way. Check your inbox.', true); }
        catch (x) { const code = String(x && x.code); say(/invalid-email/.test(code) ? 'That email address is not complete.' : /too-many/.test(code) ? 'Too many tries. Wait a few minutes, then try again.' : /network/.test(code) ? 'No connection. Try again when you are online.' : 'Password reset is not available right now. Try again later.'); }
        return;
      }
      err.style.color = bad;
      if (create && stopped()) { err.textContent = TOO_YOUNG; return; }
      if (!email || !password) { err.textContent = 'Enter your email and password.'; return; }
      if (create && password.length < 8) { err.textContent = 'Use at least 8 characters for the password.'; return; }
      const birthDate = String(f.get('birthDate') || ''), accept = { terms: f.get('terms') === 'on', privacy: f.get('terms') === 'on', notMedical: f.get('notMedical') === 'on', healthData: f.get('healthData') === 'on' };
      if (create && !birthDate) { err.textContent = 'Enter your date of birth.'; return; }
      if (create && !Object.values(accept).every(Boolean)) { err.textContent = 'Tick each box to create your account.'; return; }
      try { await (create ? identity.signUp({ email, password, birthDate, accept }) : identity.signIn({ email, password })); root.innerHTML = ''; resolve(); }
      catch (x) {
        const code = String(x && x.code);
        if (/too-young/.test(code)) { try { ss?.setItem(AGE_STOP, '1'); } catch { /* storage closed */ } }
        err.textContent = /network|unavailable/.test(code) ? 'No connection. Try again when you are online.'
          : !create ? 'That email and password do not match.'
            : /too-young/.test(code) ? TOO_YOUNG
              : /birth-date/.test(code) ? 'That date of birth is not a real date.'
                : /account\/consent/.test(code) ? 'Tick each box to create your account.'
                  : /age-step/.test(code) ? 'The account could not be made yet. Check your date of birth and try again in a minute.'
                  : /email-already-in-use/.test(code) ? 'That email already has an account. Sign in instead.'
                    : /invalid-email/.test(code) ? 'That email address is not complete.'
                      : /weak-password/.test(code) ? 'Use a longer password.'
                        : /not-allowed|sign-up-closed/.test(code) ? 'New accounts are closed right now.' : 'The account could not be made. Try again.';
      }
    });
  });
}
