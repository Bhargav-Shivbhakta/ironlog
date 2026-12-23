// A background redraw never takes a text field from under the person typing in it: it waits until the focus has left.
const TEXT = 'textarea,[contenteditable]:not([contenteditable="false"]),input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=range],[type=color],[type=file])';
export const typingIn = (el) => { const a = el && el.ownerDocument.activeElement; return !!a && a !== el.ownerDocument.body && el.contains(a) && a.matches(TEXT); };
// run fn now, or once nobody is typing inside scope(). Looked at again after a pause, not on blur: a redraw between a tap's press and its click would
// swallow the tap on the button beside the field. One wait per key; the last fn asked for wins.
const waiting = new Map();
export function whenNotTyping(key, scope, fn, pause = 500) {
  if (waiting.has(key)) { waiting.set(key, fn); return false; }
  const el = scope(); if (!typingIn(el)) { fn(); return true; }
  waiting.set(key, fn);
  const again = () => setTimeout(() => { if (typingIn(scope())) return again(); const f = waiting.get(key); waiting.delete(key); f(); }, pause);
  again(); return false;
}
