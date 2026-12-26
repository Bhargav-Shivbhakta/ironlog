// Short text cut to a length, shared by the engines that keep names and notes (rule C-1: copies in 2 Grocery engine files until 2026-12-26).
//   clipText(s, n)   spaces and line breaks run together into one space, trimmed, at most n characters (null, undefined, '' and 0 give '')
export const clipText = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
