// Quick add (the Add button): one field, a destination (To-Do, Grocery, Schedule, Notes), the old Ask bar's rules for picking it.
// quickDest is the mockup's function, unchanged. Saving is not wired: the destinations' engines do not exist yet.
export const DESTS = ['To-Do', 'Grocery', 'Schedule', 'Notes'];
export function quickDest(q) {
  q = String(q).toLowerCase();
  if (/^(buy|get|need)\s/.test(q)) return 'Grocery';
  if (/^note:?\s/.test(q)) return 'Notes';
  if (/\b(\d{1,2}(:\d\d)?\s*(am|pm)|\d{1,2}:\d\d)\b/.test(q) && /\b(meet|call|lunch|dinner|gym|class)\b/.test(q)) return 'Schedule';
  return 'To-Do';
}
