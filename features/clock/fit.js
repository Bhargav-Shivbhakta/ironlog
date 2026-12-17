// The mockup's fit step: rows marked data-fit are dropped (highest number first) until the widget body fits, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="clock"] .widget-body').forEach((b) => {
    b.classList.add('b-' + b.closest('.widget').dataset.size);                // the mockup's size class (b-S, b-W ...) that its CSS keys on
    const cols = [...b.children].filter((x) => x.classList.contains('fitcol')), parts = cols.length ? cols : [b];
    for (const p of parts) {
      const c = [...p.querySelectorAll('[data-fit]')]; c.forEach((x) => x.classList.remove('fit-hide')); c.sort((x, y) => y.dataset.fit - x.dataset.fit);
      let i = 0; while ((p.scrollHeight > p.clientHeight + 1 || b.scrollHeight > b.clientHeight + 1) && i < c.length) c[i++].classList.add('fit-hide');
    }
  });
}
