// A re-orderable list with a switch per item. Three ways to move an item, all ending in the same onChange:
//   pointer: drag the grip;  keyboard: Space or Enter on the grip picks the item up, the arrow keys move it, Space or Enter drops it,
//   Escape puts it back;  buttons: Earlier and Later on each row (text buttons, so they work for anyone, touch included).
import { esc, icon } from './ui.js';

// all: every possible id; chosen: the ids shown, in order
export const orderList = (all, chosen, label) => {
  const ids = [...chosen.filter((x) => all.includes(x)), ...all.filter((x) => !chosen.includes(x))];
  return `<ul class="adm-order">${ids.map((id, i) => {
    const n = esc(label(id));
    return `<li class="adm-item" data-id="${esc(id)}"><button type="button" class="icon-btn adm-grip" aria-pressed="false" aria-label="Drag ${n}">${icon('grip-vertical')}</button><span class="adm-name">${n}</span>` +
      `<span class="adm-move"><button type="button" class="btn btn--plain btn--s" data-move="-1" aria-label="Move ${n} earlier"${i === 0 ? ' disabled' : ''}>Earlier</button><button type="button" class="btn btn--plain btn--s" data-move="1" aria-label="Move ${n} later"${i === ids.length - 1 ? ' disabled' : ''}>Later</button></span>` +
      `<input class="toggle" type="checkbox" aria-label="Show ${n}"${chosen.includes(id) ? ' checked' : ''}></li>`;
  }).join('')}</ul><p class="sr-only" role="status" aria-live="polite"></p>`;
};

export function wireOrder(root, onChange) {
  const ul = root.querySelector('.adm-order'); if (!ul) return;
  const say = root.querySelector('.adm-order + [role="status"]');
  const items = () => [...ul.children];
  // the first and last rows cannot move further; keep their buttons honest after every move
  const ends = () => items().forEach((li, i, all) => { li.querySelector('[data-move="-1"]').disabled = i === 0; li.querySelector('[data-move="1"]').disabled = i === all.length - 1; });
  const emit = () => { ends(); onChange(items().filter((li) => li.querySelector('.toggle').checked).map((li) => li.dataset.id)); };
  const where = (li) => `${li.querySelector('.adm-name').textContent}, position ${items().indexOf(li) + 1} of ${items().length}`;
  let picked = null; let start = null;
  const drop = (keep) => {
    if (!picked) return; const li = picked; picked = null;
    if (!keep) start.forEach((x) => ul.append(x));
    li.classList.remove('is-picked'); li.querySelector('.adm-grip').setAttribute('aria-pressed', 'false');
    say.textContent = (keep ? 'Dropped ' : 'Put back ') + where(li); if (keep) emit(); else ends();
  };
  ul.addEventListener('change', emit);
  ul.addEventListener('click', (e) => {
    const b = e.target.closest('[data-move]'); if (!b || b.disabled) return;
    const li = b.closest('.adm-item'); const up = b.dataset.move === '-1';
    const other = up ? li.previousElementSibling : li.nextElementSibling; if (!other) return;
    if (up) ul.insertBefore(li, other); else ul.insertBefore(other, li);
    emit(); say.textContent = 'Moved ' + where(li);
    // keep focus on the same button, or on its partner when this one is now at the end
    (b.disabled ? li.querySelector(`[data-move="${up ? 1 : -1}"]`) : b).focus();
  });
  ul.addEventListener('keydown', (e) => {
    const grip = e.target.closest('.adm-grip'); if (!grip) return; const li = grip.parentElement;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (picked) { drop(true); return; }
      picked = li; start = items(); li.classList.add('is-picked'); grip.setAttribute('aria-pressed', 'true'); say.textContent = 'Picked up ' + where(li);
    } else if (picked && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const other = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
      if (other) { if (e.key === 'ArrowUp') ul.insertBefore(li, other); else ul.insertBefore(other, li); grip.focus(); say.textContent = where(li); }
    } else if (picked && e.key === 'Escape') { e.preventDefault(); drop(false); grip.focus(); }
  });
  ul.addEventListener('focusout', (e) => { if (picked && !picked.contains(e.relatedTarget)) setTimeout(() => { if (picked && !picked.contains(document.activeElement)) drop(true); }, 0); });
  ul.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('.adm-grip'); if (!grip || e.button > 0) return; const li = grip.parentElement;
    const before = items().map((x) => x.dataset.id).join();
    li.classList.add('is-drag');
    const move = (ev) => {
      for (const o of items()) {
        if (o === li) continue; const r = o.getBoundingClientRect(); const mid = r.top + r.height / 2; const after = li.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING;
        if (after && ev.clientY > mid) ul.insertBefore(o, li); else if (!after && ev.clientY < mid) ul.insertBefore(li, o);
      }
    };
    const up = () => { li.classList.remove('is-drag'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (items().map((x) => x.dataset.id).join() !== before) emit(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    e.preventDefault();
  });
}
