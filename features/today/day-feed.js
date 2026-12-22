// Keeps the banner, Now and the day rings current: reads them (banner-data.js), listens for changes, and scrolls Schedule to now.
import { readDay, fillBanner } from './banner-data.js';
import * as prefs from './prefs-store.js';

const DAY_EVENTS = ['tasks.changed', 'task.added', 'task.done', 'task.reopened', 'block.ticked', 'blockDone.changed', 'routines.changed', 'events.changed', 'meal.logged', 'diary.changed', 'goals.changed', 'water.logged', 'water.changed', 'workout.saved', 'workouts.changed', 'automation.ran', 'automation.undone'];

export function createDayFeed({ hub, owned, root, win, soon }) {
  let run = 0, watching = false;
  function watch(h) { if (watching || !h.bus) return; watching = true; for (const t of DAY_EVENTS) { try { h.bus.on(t, () => soon()); } catch { /* an event this bus does not know */ } } }
  return {
    fill: fillBanner,
    // -> the day, or null when a newer read is on its way
    async read() {
      const mine = ++run, h = await hub();
      watch(h);
      const d = await readDay(h, { owned });
      return mine === run ? d : null;
    },
    // Settings > Today > Scroll Schedule to now
    follow() {
      if (prefs.get('autoscroll') !== '1') return;
      for (const w of root.querySelectorAll('.widget[data-type="schedule"]')) {
        const row = w.querySelector('.wl.now'); let box = row && row.parentElement;
        while (box && box !== w && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(win.getComputedStyle(box).overflowY))) box = box.parentElement;
        if (box && box !== w) box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top;
      }
    },
  };
}
