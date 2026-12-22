// Landing page: preview, design, section order, words, prices, banner, sign-up, A/B test, publish and history.
// Designs, sections, text fields and length limits come from the landing page's own files (site/landing/registry.js and config.js), and
// the same validate() runs here, on the server and on the page.
import registry from '../../site/landing/registry.js';
import { validate, sectionsOf, VARIANTS, SIGNUP, PRICE_KEYS, COPY_FIELDS, LIMITS, DEFAULTS } from '../../site/landing/config.js';
import { esc, card, line, table, at, num, toast, confirmDialog, message } from '../ui.js';
import { orderList, wireOrder } from '../order.js';

// the landing page, same origin: in the source tree it is under site/, in the release build it is the root (tools/release/build-admin.js)
export const PREVIEW_URL = typeof __PREVIEW__ === 'string' ? __PREVIEW__ : '../site/index.html';
const PREVIEW_KEY = 'wrenna.landing.preview';          // the draft the preview frames show (site/landing/landing.js)
const SIZES = [{ name: 'Phone', w: 390, h: 760, box: 220 }, { name: 'Laptop', w: 1440, h: 900, box: 560 }];
const DESIGN = { c1: 'C1', c2: 'C2', c3: 'C3', mix: 'Mix', custom: 'Custom' };
const PRICES = { free: 'Free', app: 'One app', all: 'Everything' };
const FIELDS = { headline: 'Headline', subline: 'Line under it', cta: 'Button' };
const SIGNUPS = { waitlist: 'Waitlist', open: 'Open' };
export const sectionName = (id) => { const t = (registry.sections[id] && registry.sections[id].title) || id; return t.replace(/^(c\d) /, (m, c) => c.toUpperCase() + ': ').replace(/^./, (c) => c.toUpperCase()).replace(/ \(.*\)$/, ''); };
const ORDERABLE = Object.keys(registry.sections).filter((id) => registry.sections[id].role !== 'banner');

const get = (o, path) => path.reduce((x, k) => (x == null ? undefined : x[k]), o);
// sets a value; an empty one removes the key and any object that becomes empty
function set(o, path, v) {
  const [k, ...rest] = path;
  if (rest.length) { const child = { ...(o[k] || {}) }; set(child, rest, v); if (Object.keys(child).length) o[k] = child; else delete o[k]; }
  else if (v === undefined || v === '') delete o[k]; else o[k] = v;
}

const seg = (name, group, options, value) => `<div class="seg" role="radiogroup" aria-label="${esc(name)}">${options.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === value}" tabindex="${v === value ? 0 : -1}" data-group="${group}" data-value="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
const text = (label, path, value, max, attrs = '') => {
  const v = value || ''; const long = max > 90; const a = `data-path="${esc(path.join('|'))}" maxlength="${max}" ${attrs}`;
  return `<label class="field"><span class="field-label">${esc(label)}</span>${long ? `<textarea class="input" rows="2" ${a}>${esc(v)}</textarea>` : `<input class="input" type="text" ${a} value="${esc(v)}">`}<span class="adm-count">${v.length} / ${max}</span></label>`;
};

export async function landingPage(el, app) {
  let data = await app.call('getStats', { section: 'landing' });
  if (!el.isConnected) return;
  const fresh = () => validate(data.config || {}, registry).config;
  let draft = app.draft && app.draft.base === data.version ? app.draft.config : fresh();
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(fresh());
  const shown = () => (draft.abTest ? draft.abTest.variants : [draft.variant]);
  const usesCustom = () => draft.variant === 'custom' || shown().includes('custom');

  let view = null, timer = 0;                            // the design in the preview; null = the live choice
  const viewing = () => view || draft.variant;
  const src = () => `${PREVIEW_URL}?preview=1&variant=${encodeURIComponent(viewing())}`;
  const keep = () => { try { sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(draft)); } catch { /* private mode: the frames show what is live */ } };
  const frames = () => `<div class="adm-previews">${SIZES.map((z) => `<div class="adm-preview"><span class="adm-note">${z.name}</span><div class="adm-frame" data-w="${z.w}" data-h="${z.h}" data-box="${z.box}"><iframe title="${z.name} preview" width="${z.w}" height="${z.h}" sandbox="allow-scripts allow-same-origin" src="${esc(src())}"></iframe></div></div>`).join('')}</div>`;
  const orderCard = () => (usesCustom() ? card('Section order', orderList(ORDERABLE, draft.sections || [], sectionName), 'Drag, or press Space on a handle and use the arrow keys.') : '');
  const words = () => {
    const ids = [...new Set(shown().flatMap((v) => sectionsOf(draft, registry, v)))].filter((id) => registry.sections[id] && registry.sections[id].copy);
    return card('Words', ids.map((id) => `<details class="adm-line"${draft.copy && draft.copy[id] ? ' open' : ''}><summary>${esc(sectionName(id))}</summary><div class="adm-stack">${COPY_FIELDS.filter((f) => registry.sections[id].copy[f]).map((f) =>
      text(FIELDS[f], ['copy', id, f], get(draft, ['copy', id, f]), Math.min(registry.sections[id].copy[f].max, LIMITS.copy[f]), `aria-label="${esc(sectionName(id))}: ${FIELDS[f]}"`)).join('')}</div></details>`).join(''), 'An empty box keeps the page’s own words.');
  };
  const prices = () => card('Prices', `<div class="adm-stack">${PRICE_KEYS.map((k) => `<div class="adm-grid">${text(PRICES[k] + ': price', ['prices', k, 'amount'], get(draft, ['prices', k, 'amount']), LIMITS.priceAmount)}${text(PRICES[k] + ': note', ['prices', k, 'note'], get(draft, ['prices', k, 'note']), LIMITS.priceNote)}</div>`).join('')}</div>`, 'An empty box keeps what the page shows now.');
  const banner = () => {
    const a = draft.announcement;
    return card('Announcement banner', `<div class="adm-stack"><label class="toggle-row"><span>Show a banner</span><input class="toggle" type="checkbox" data-banner${a ? ' checked' : ''}></label>${a ? text('Banner text', ['announcement', 'text'], a.text, LIMITS.announcement) +
      text('Link words', ['announcement', 'link', 'label'], a.link && a.link.label, LIMITS.linkLabel) + text('Link address', ['announcement', 'link', 'href'], a.link && a.link.href, LIMITS.href, 'spellcheck="false"') +
      `<label class="field"><span class="field-label">Hide after</span><input class="input" type="date" data-until value="${esc((a.until || '').slice(0, 10))}"></label>` : ''}</div>`);
  };
  const signup = () => card('Sign-up', seg('Sign-up', 'signup', SIGNUP.map((v) => [v, SIGNUPS[v]]), draft.signup), 'This changes what the page offers. To refuse new accounts on the server, use Flags.');
  const ab = () => {
    const t = draft.abTest;
    const share = (v) => { const i = t.variants.indexOf(v); return i < 0 ? 0 : t.split[i]; };
    const rows = Object.entries(data.counters).sort().map(([k, c]) => [DESIGN[k] || k, num(c.views), num(c.signups), c.views ? (100 * c.signups / c.views).toFixed(1) + '%' : 'No views']);
    return card('A/B test', `<div class="adm-stack"><label class="toggle-row"><span>Run a test</span><input class="toggle" type="checkbox" data-ab${t ? ' checked' : ''}></label>${t ? `<div class="adm-grid">${VARIANTS.map((v) =>
      `<label class="field"><span class="field-label">${DESIGN[v]}: share %</span><input class="input" type="number" inputmode="numeric" min="0" max="100" data-share="${v}" value="${share(v)}"></label>`).join('')}</div>` : ''}${rows.length ? table([{ t: 'Design' }, { t: 'Views', num: true }, { t: 'Sign-ups', num: true }, { t: 'Rate', num: true }], rows) : '<p class="adm-note">No views counted yet.</p>'}</div>`, 'Last 30 days. A sign-up is a tap on Create, or a joined waitlist.');
  };
  const history = () => card('History', data.versions.length ? data.versions.map((v) => line(`Version ${v.version}${v.version === data.version ? ' (live)' : ''}`, `${at(v.at)}${v.variant ? ', ' + (DESIGN[v.variant] || v.variant) : ''}`,
    v.version === data.version ? '' : `<button type="button" class="btn btn--neutral btn--s" data-restore="${v.version}">Restore</button>`)).join('') : '<p class="adm-note">Nothing published yet.</p>');

  const sections = () => orderCard() + words();
  const render = () => {
    keep(); view = null;
    el.innerHTML = `<div class="adm-head"><h1>Landing</h1><div class="adm-actions"><button type="button" class="btn btn--neutral" data-discard>Discard changes</button><button type="button" class="btn btn--primary" data-publish>Publish</button></div></div><p class="field-error" role="status" data-problem hidden></p>` +
      card('Preview', seg('Preview', 'view', VARIANTS.map((v) => [v, DESIGN[v]]), viewing()) + frames()) + card('Live design', seg('Live design', 'variant', VARIANTS.map((v) => [v, DESIGN[v]]), draft.variant)) + `<div class="adm-stack" data-sections>${sections()}</div>` + prices() + banner() + signup() + `<div data-abcard>${ab()}</div>` + history();
    wire(); fit(); changed(false);
  };
  const wire = () => wireOrder(el, (chosen) => { if (chosen.length) draft.sections = chosen; else delete draft.sections; changed(); redraw('words'); });
  const redraw = (what) => {
    const box = el.querySelector('[data-sections]');
    if (what === 'words') box.lastElementChild.outerHTML = words(); else { box.innerHTML = sections(); wire(); }
  };
  // the frames are drawn at the real device width and scaled into the space there is
  const fit = () => el.querySelectorAll('.adm-frame').forEach((f) => {
    const c = f.closest('.card'); const w = +f.dataset.w; const h = +f.dataset.h; const room = c.clientWidth - 2 * parseFloat(getComputedStyle(c).paddingLeft);
    const scale = Math.min(+f.dataset.box, room) / w; f.style.width = `${w * scale}px`; f.style.height = `${h * scale}px`; f.firstElementChild.style.transform = `scale(${scale})`;
  });
  // the frames read the draft as they load, so a change reloads them once typing pauses
  const reframe = (wait) => { keep(); clearTimeout(timer); timer = setTimeout(() => el.querySelectorAll('iframe').forEach((f) => { f.src = src(); }), wait); };
  const changed = (send = true) => {
    const d = dirty(); app.draft = d ? { base: data.version, config: draft } : null;
    const r = validate(draft, registry); const why = [...r.errors, ...r.warnings];
    const p = el.querySelector('[data-problem]'); p.hidden = !why.length; p.textContent = why.length ? 'Fix before publishing: ' + why[0] : '';
    el.querySelector('[data-publish]').disabled = !d || why.length > 0; el.querySelector('[data-discard]').disabled = !d;
    if (send) reframe(700);
  };
  const reload = async () => { data = await app.call('getStats', { section: 'landing' }); draft = fresh(); app.draft = null; if (el.isConnected) render(); };
  const restore = async (version, done) => {
    try { await app.call('restoreLanding', { version, baseVersion: data.version }); await reload(); toast({ message: done }); }
    catch (e) { if (e.code === 'call.inFlight') await reload(); toast({ message: message(e), kind: 'error' }); }
  };
  const publish = async () => {
    el.querySelector('[data-publish]').disabled = true;
    try {
      const out = await app.call('setLanding', { config: draft, baseVersion: data.version });
      await reload();
      toast({ message: 'Published.', action: out.previous === null ? null : { label: 'Undo', run: () => restore(out.previous, 'Publish undone.') } });
    } catch (e) { if (e.code === 'call.inFlight') await reload(); else changed(false); toast({ message: message(e), kind: 'error' }); }
  };

  const onInput = (e) => {
    const t = e.target;
    if (t.dataset.path) {
      set(draft, t.dataset.path.split('|'), t.value);
      if (draft.announcement === undefined && t.dataset.path.startsWith('announcement')) draft.announcement = { text: '' };
      const c = t.closest('.field').querySelector('.adm-count'); c.textContent = `${t.value.length} / ${t.maxLength}`; c.classList.toggle('is-over', t.value.length >= t.maxLength);
    } else if (t.dataset.share) {
      const shares = VARIANTS.map((v) => [v, Number(el.querySelector(`[data-share="${v}"]`).value) || 0]).filter(([, n]) => n !== 0);
      draft.abTest = { variants: shares.map(([v]) => v), split: shares.map(([, n]) => n) };
    } else if (t.matches('[data-until]')) set(draft, ['announcement', 'until'], t.value ? new Date(t.value + 'T23:59:59Z').toISOString() : '');
    else return;
    changed();
  };
  const onChange = (e) => {
    const t = e.target;
    if (t.matches('[data-banner]')) { if (t.checked) draft.announcement = (data.config && data.config.announcement) || { text: '' }; else delete draft.announcement; t.closest('.card').outerHTML = banner(); changed(); el.querySelector('[data-banner]').focus(); }
    else if (t.matches('[data-ab]')) {
      if (t.checked) draft.abTest = { variants: [draft.variant, draft.variant === DEFAULTS.variant ? 'c1' : DEFAULTS.variant], split: [50, 50] }; else delete draft.abTest;
      el.querySelector('[data-abcard]').innerHTML = ab(); redraw('all'); changed(); el.querySelector('[data-ab]').focus();
    } else if (t.dataset.share) { redraw('all'); changed(); }
  };
  const choose = (radio) => {
    const { group, value } = radio.dataset;
    if (group !== 'view') draft[group] = value;
    radio.parentElement.querySelectorAll('[role="radio"]').forEach((b) => { b.setAttribute('aria-checked', String(b === radio)); b.tabIndex = b === radio ? 0 : -1; });
    if (group === 'variant') {
      if (value === 'custom' && !draft.sections) draft.sections = [...registry.variants[DEFAULTS.variant].sections];
      redraw('all'); view = null;
      el.querySelectorAll('[data-group="view"]').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.value === value)); b.tabIndex = b.dataset.value === value ? 0 : -1; });
    }
    if (group === 'view') { view = value; reframe(0); } else changed();
  };
  const onClick = async (e) => {
    const radio = e.target.closest('[role="radio"]'); if (radio) return choose(radio);
    if (e.target.closest('[data-publish]')) return publish();
    if (e.target.closest('[data-discard]')) { draft = fresh(); app.draft = null; render(); return; }
    const r = e.target.closest('[data-restore]');
    if (r && await confirmDialog({ title: `Restore version ${r.dataset.restore}?`, body: 'It goes live at once. You can restore the current one afterwards.', confirm: 'Restore' })) restore(Number(r.dataset.restore), 'Restored.');
  };
  const onKey = (e) => {
    const radio = e.target.closest('[role="radio"]'); if (!radio || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); const all = [...radio.parentElement.children]; const next = all[(all.indexOf(radio) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
    next.focus(); choose(next);
  };
  el.addEventListener('input', onInput); el.addEventListener('change', onChange); el.addEventListener('click', onClick); el.addEventListener('keydown', onKey);
  addEventListener('resize', fit);
  render();
  return () => { removeEventListener('resize', fit); clearTimeout(timer); };
}
