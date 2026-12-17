// Which app a block belongs to (S-17): chosen by the person, else guessed from its name. Ported idea: the live blockLinkInfo found only "gym".
// Block ids replace "weekday plus text" matching: other apps keep the block's id on their own items.
export const LINK_APPS = [
  { key: 'training', label: 'Training', icon: 'dumbbell' }, { key: 'diet', label: 'Diet', icon: 'apple' }, { key: 'chores', label: 'Chores', icon: 'spray-can' },
  { key: 'todo', label: 'To-Do', icon: 'circle-check-big' }, { key: 'skin', label: 'Skin', icon: 'sparkles' }, { key: 'grocery', label: 'Grocery', icon: 'shopping-cart' },
];
export const appLabel = (k) => (LINK_APPS.find((a) => a.key === k) || {}).label || '';
const NOT = /\b(travel|commute|drive|driving|drive to|ride to|flight|airport|taxi|bus to|train to|walk to|walk home|trip)\b/i;
// in order: the first rule that matches wins (a more specific word before a general one)
const RULES = [
  ['grocery', /\b(grocer(y|ies)|supermarket|food shop|shopping trip|weekly shop|market run|farmers? market)\b/i],
  ['skin', /\b(skin ?care|skin|cleanse|cleanser|moisturi[sz]er|sunscreen|serum|face (wash|mask)|wind down|winddown|get ready)\b/i],
  ['diet', /\b(breakfast|brunch|lunch|dinner|supper|snack|meal prep|meal|food prep|eat)\b/i],
  ['training', /\b(gym|work ?out|run|running|jog|jogging|lift|lifting|weights|yoga|pilates|cardio|swim|swimming|cycling|spin|hiit|stretch(ing)?|mobility|training|crossfit|climbing|push day|pull day|leg day|legs|upper body|lower body|long run|home workout)\b/i],
  ['chores', /\b(laundry|tidy|tidy up|clean(ing)?|dishes|dishwashing|vacuum(ing)?|trash|bins|chores?|declutter|mop(ping)?|dust(ing)?|ironing|water the plants|wash the car)\b/i],
  ['todo', /\b(deep work|focus|admin|emails?|inbox|paperwork|taxes|bills|study|homework|plan the|planning|to-?do|catch up)\b/i],
];
export function guess(activity) {
  const a = String(activity || '');
  if (!a.trim() || NOT.test(a)) return null;
  for (const [app, rx] of RULES) if (rx.test(a)) return app;
  return null;
}
// the link a block shows: {app, label, url?, by: 'you'|'name'} or null. A link the person set always wins ("No link" = {app:'none'}).
export function linkOf(block) {
  const l = block && block.link;
  if (l && l.app === 'none') return null;
  if (l && (l.app || l.url)) return { app: l.app || 'url', label: l.label || appLabel(l.app) || 'link', url: l.url || null, by: 'you' };
  const g = guess(block && block.activity);
  return g ? { app: g, label: appLabel(g), url: null, by: 'name' } : null;
}
// the live blockLinkInfo, for the golden test: only a block called "Gym" (not "Travel to gym") links, to Training
export const gymLinkOnly = (b) => (b.link && b.link.url ? { url: b.link.url, label: b.link.label || 'link' } : /gym/i.test(b.activity) && !/travel/i.test(b.activity) ? { app: 'training', label: 'Gym' } : null);
