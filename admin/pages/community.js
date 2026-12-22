// The Skin community's review queue: each shared routine or review that waits or was reported, with Approve and Reject, and Undo.
import { esc, card, line, toast, message } from '../ui.js';

const head = '<div class="adm-head"><h1>Community</h1></div>';
const PARTS = { am: 'Morning', pm: 'Night', other: 'Other' };
const REASONS = { spam: 'Spam', harmful: 'Harmful', personal: 'Personal information', medical: 'Medical claim', other: 'Other' };
const title = (x) => (x.kind === 'routines' ? x.title : `${x.product}, ${x.stars} of 5`);
const btn = (i, to, label, cls) => `<button type="button" class="btn ${cls}" data-i="${i}" data-to="${to}" aria-label="${esc(label)}">${esc(label.split(':')[0])}</button>`;

function item(x, i) {
  const reported = x.state === 'live';
  const body = (x.parts || []).map((p) => line(PARTS[p.part], p.steps.join(', '))).join('') + (x.text ? `<p>${esc(x.text)}</p>` : '') +
    line(x.by ? `From ${x.by}` : 'No name', x.reasons.length ? 'Reported: ' + x.reasons.map((r) => REASONS[r] || r).join(', ') : '') +
    `<div>${reported ? btn(i, 'live', `Keep: ${title(x)}`, 'btn--secondary') + ' ' + btn(i, 'hidden', `Hide: ${title(x)}`, 'btn--primary') : btn(i, 'live', `Approve: ${title(x)}`, 'btn--primary') + ' ' + btn(i, 'rejected', `Reject: ${title(x)}`, 'btn--secondary')}</div>`;
  return card(title(x), `<div class="adm-stack">${body}</div>`, x.kind === 'routines' ? 'Routine' : 'Review');
}

export async function communityPage(el, app) {
  let items = (await app.call('communityQueue', {})).items;
  const render = () => { el.innerHTML = head + (items.length ? items.map(item).join('') : '<div class="empty"><p>Nothing to review</p></div>'); };
  const load = async () => { items = (await app.call('communityQueue', {})).items; render(); };
  const fail = async (e) => {
    const changed = e.details && e.details.field === 'changed';
    toast({ message: changed ? 'It was changed just now. Read it again.' : message(e), kind: 'error' });
    await load().catch(() => {});
  };
  let busy = false;
  el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-to]'); if (!b || busy) return;
    const x = items[+b.dataset.i], to = b.dataset.to; if (!x) return;
    busy = true; b.disabled = true;
    try {
      const r = await app.call('communityReview', { kind: x.kind, id: x.id, to, seen: x.at });
      await load();
      const next = el.querySelector('[data-to]') || el.querySelector('h1'); next.setAttribute('tabindex', next.tagName === 'H1' ? '-1' : '0'); next.focus();
      const said = to === 'rejected' ? 'Rejected' : to === 'hidden' ? 'Hidden' : x.state === 'live' ? 'Kept' : 'Approved';
      toast({ message: `${said}: ${title(x)}`, action: { label: 'Undo', run: () => app.call('communityReview', { kind: x.kind, id: x.id, to: r.previous, seen: x.at, restore: r.cleared }).then(load).catch(fail) } });
    } catch (e) { await fail(e); } finally { busy = false; }
  });
  render();
}
