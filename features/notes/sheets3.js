// More sheets: tag folders, links and backlinks, the AI helpers (summarise, tidy into a checklist) and Report/Block for a list from a group. Plain words; no sheet here shows a locked note's text.
import { ic, esc, btn, row, seg } from './html2.js';

const list = (h) => `<ul class="list" role="list">${h}</ul>`;
const note = (t) => `<p class="nt-foot">${esc(t)}</p>`;
const kindIcon = (h) => (h.type === 'note' ? 'notebook-pen' : 'list-checks');
export const REASONS = [['Spam or ads', 'Spam or ads'], ['Rude or hurtful', 'Rude or hurtful'], ['Something that should not be here', 'Something that should not be here']];

export const SHEETS3 = {
  // every note and list, grouped by tag; "No tag" last; pinned first inside a group
  folders(V, S) {
    const fs = V.engine.folders(), open = S.open || (fs[0] ? fs[0].tag : null);
    return { t: 'Folders', b: `<div class="sheet-body">${fs.length ? fs.map((f) => { const on = f.tag === open;
      return `<div class="nt-fold"><button type="button" class="row" aria-expanded="${on}" data-act="nt.folder|${esc(f.tag)}"><span class="row-lead">${ic(on ? 'chevron-down' : 'chevron-right', 'icon--s')}</span><span class="row-text"><span class="row-title">${f.tag ? '#' + esc(f.tag) : 'No tag'}</span><span class="row-sub">${f.items.length} ${f.items.length === 1 ? 'note or list' : 'notes and lists'}</span></span></button>${on ? list(f.items.slice(0, 40).map((h) => row(kindIcon(h), h.title || 'Untitled', h.locked ? 'Locked' : '', h.pin ? `<span class="row-trail" role="img" aria-label="Pinned">${ic('pin')}</span>` : '', 'pick|' + h.id)).join('')) + (f.items.length > 40 ? note('Showing the first 40. Search to find the rest.') : '') : ''}</div>`; }).join('') : '<p class="nt-empty">Nothing here yet. Notes and lists you make show up in folders by tag.</p>'}
      <div class="wrow2">${btn('sheet|tags', 'See tags', 'btn--neutral', 'tag')}</div></div>` };
  },
  // the notes that link here ([[Title]]) and the links inside this one; a link to a note that does not exist can make it
  links(V, S) {
    const E = V.engine, L = V.by.get(S.id); if (!L) return { t: 'Links', b: '' }; if (L.locked) return { t: 'Links', b: `<div class="sheet-body">${note('Locked notes are not searched for links.')}</div>` };
    const back = E.backlinks(L.id), out = E.links(L.id);
    return { t: 'Links', b: `<div class="sheet-body"><p class="sh-sub">Linked from</p>${back.length ? list(back.map((h) => row('notebook-pen', h.title || 'Untitled', '', '', 'pick|' + h.id)).join('')) : '<p class="nt-empty">No note links here yet. Type [[' + esc(L.n) + ']] in another note to link it.</p>'}
      <p class="sh-sub">Links in this note</p>${out.length ? list(out.map((x) => (x.to ? row('link', x.title, 'Open it', '', 'pick|' + x.to) : row('plus', x.title, 'No note by this name yet. Tap to make it.', '', 'mklink|' + L.id + '|' + x.title))).join('')) : '<p class="nt-empty">This note has no [[links]].</p>'}</div>` };
  },
  // the AI helper's answer: a summary, or a checklist it found in the text (nothing is changed until the person says so)
  ai(V, S) {
    const L = V.by.get(S.id); if (!L) return { t: 'Helper', b: '' }; const r = S.res;
    if (S.mode === 'summary') return { t: 'Summary', b: `<div class="sheet-body">${!r ? note('Working on it...') : !r.ok ? `<p class="nt-empty">${esc(r.message || 'That did not work.')}</p>${r.fallback ? note(r.fallback) : ''}` : `<p class="nt-sum">${esc(r.summary)}</p>${(r.bullets || []).length ? list(r.bullets.map((b) => `<li><div class="row"><span class="row-text"><span class="row-title">${esc(b)}</span></span></div></li>`).join('')) : ''}${r.local ? note('Made on this device. Turn the AI helper on for a better one.') : ''}
      <div class="wrow2">${L.kind === 'note' ? btn('sumadd', 'Add to the top of the note', 'btn--primary', 'plus') : ''}${btn('sheet|note|' + L.id, 'Close', 'btn--plain')}</div>`}</div>` };
    return { t: 'Tidy up', b: `<div class="sheet-body">${!r ? note('Working on it...') : !r.ok ? `<p class="nt-empty">${esc(r.message || 'That did not work.')}</p>${r.fallback ? note(r.fallback) : ''}` : `<p class="nt-foot" style="margin-top:0">${r.title ? esc(r.title) + '. ' : ''}Check it before anything is added.${r.local ? ' Made on this device.' : ''}</p>${list((r.items || []).map((x, i) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(x.t)}</span>${x.section ? `<span class="row-sub">${esc(x.section)}</span>` : ''}</span><input type="checkbox" class="toggle" role="switch" data-act="nt.aikeep|${i}"${x.keep !== false ? ' checked' : ''}></label></li>`).join(''))}
      <div class="wrow2">${btn('aiaccept', L.kind === 'note' ? 'Make a checklist' : 'Add them', 'btn--primary', 'plus')}${btn('sheet|note|' + L.id, 'Cancel', 'btn--plain')}</div>`}</div>` };
  },
  // a list somebody else made in a group: report it, or block the person (who then cannot see or change your shared things)
  report(V, S) {
    const L = V.by.get(S.id), E = V.engine, by = L && E.sharedBy(L.id); if (!L || !by) return { t: 'Report', b: `<div class="sheet-body">${note('Only lists from someone else in a group can be reported.')}</div>` };
    return { t: 'Report or block', b: `<div class="sheet-body"><p class="nt-foot" style="margin-top:0">“${esc(L.n)}” was made by ${esc(by.name)} in ${esc(by.circle)}. Nobody is told it was you.</p>
      <form data-form="nt.reportgo|${L.id}" class="nt-res"><p class="sh-sub" style="margin-top:0">What is wrong?</p>${seg('Reason', REASONS.map((x) => [x[0], x[1]]), S.why || REASONS[0][0], 'reportwhy')}
      <div class="field"><label class="field-label" for="rp1">Anything to add? (optional)</label><input class="input" id="rp1" name="note" maxlength="300" autocomplete="off"></div><div class="wrow2"><button class="btn btn--s btn--danger" type="submit">${ic('flag', 'icon--s')}Send report</button></div></form>
      ${S.msg ? note(S.msg) : ''}<p class="sh-sub">Block ${esc(by.name)}</p>${note('They will not be able to see or change what you share. You can unblock them here afterwards.')}<div class="wrow2">${S.blocked ? btn('unblockgo|' + S.blocked, 'Unblock ' + by.name, 'btn--neutral', 'rotate-ccw') : btn('blockgo|' + by.by, 'Block ' + by.name, 'btn--neutral', 'ban')}</div></div>` };
  },
};
