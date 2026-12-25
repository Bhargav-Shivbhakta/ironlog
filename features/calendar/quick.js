// The phone page's quick add and side by side (rating gaps 6 and 8, 2026-12-25). Loaded with ui.js, so the first screen does not wait for it.
// Quick add: one field that understands "Dinner Fri 7pm" through the engine's plain-words reader (engines/calendar/parse.js, which reads days and
// times with To-Do's parser). Clear text is added at once, with Undo in the toast; text with a part it could not read opens the full form, filled in.
import { timesIn } from '../../core/ui/times-in.js';

// what the reader understood, in a few words and the person's time format: "Fri 25 Dec · 7:00 PM for 1 h"
export const understood = (p, fmt = timesIn) => (p && !p.empty && p.chips ? fmt(p.chips.map((c) => c.label).join(' \u00b7 ')) : '');

export function makeQuickActs(ctx) {
  const { engine: E, UI } = ctx;
  const parts = (form) => ({ inp: form && form.querySelector('input'), prev: form && form.querySelector('.cal-qa-prev') });
  // a long form goes into the sheet a moment after it opens (core/ui/sheet.js): wait for its plain-words field
  const field = async () => { for (let i = 0; i < 60; i++) { const f = ctx.sheetEl() && ctx.sheetEl().querySelector('#f-quick'); if (f) return f; await new Promise((r) => setTimeout(r, 25)); } return null; };
  const show = (prev, p) => { if (prev) prev.textContent = understood(p); };
  return {
    'cal.qa.in': async (_, el) => { const { prev } = parts(el.closest('form')); show(prev, el.value.trim() ? E.quick(el.value) : null); },
    'cal.qa.add': async (_, form) => {
      const { inp, prev } = parts(form), text = String((inp && inp.value) || '').trim();
      if (!text) { if (inp) inp.focus(); return; }
      const p = E.quick(text); if (!p || p.empty) return;
      // a day it could not read, or a word it was unsure of: the full form, filled in, so nothing lands on a day the person did not mean
      if ((p.warnings || []).length) { inp.value = ''; show(prev, null); await ctx.acts['cal.add']('event'); const f = await field(); if (f) { f.value = text; await ctx.acts['cal.f.quick']('', f); } return; }
      inp.value = ''; show(prev, null); inp.blur();      // the page redraws only when the field is not being typed in
      if (p.type === 'event' && p.draft && p.draft.date) ctx.setDay(p.draft.date);
      await ctx.run(E.addQuick(p).then((r) => (r && r.msg ? { ...r, msg: timesIn(r.msg) } : r)));
    },
    // side by side on the phone's Day view: you and your partner in two columns (the laptop page keeps its own switch)
    'cal.split': async () => { UI.split = !UI.split; await ctx.refresh({ nav: true }); },
  };
}
