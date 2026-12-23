'use strict';
// The input budget per AI task (launch ops 2026-12-23): a cap on what one request may send, so a long history, a big list or a pasted wall of
// text can never run up the bill or hit the model's limit. Before every call (door.js):
//   1. estimate the request's input tokens: the system blocks, the tool schema and every message (text ~3 characters a token, which over-counts
//      English and JSON on purpose; an image counts as IMAGE_TOKENS, the most a resized image costs);
//   2. if it is over the task's budget, trim the data: list items first, OLDEST FIRST (lists are written oldest first: history, sets, events,
//      recipes; index 0 is dropped first), one item at a time from the longest list, then the longest text fields are cut from the end;
//   3. if it is still over (the images alone, or a repair turn), the call is NOT made: the app uses its rules version (reason ai.tooLarge).
// So no request ever leaves with more than the cap. The model sees the data trimmed, and the post-checks (ids, items) judge against it.
// Budgets: task.inBudget, else BY_MODEL for the task's tier. Docs: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
// (tools, system, messages are one prefix: the tool schema is part of the input, so it is counted).
const CHARS_PER_TOKEN = 3;
const IMAGE_TOKENS = 1600;                       // an image is resized to at most ~1.15 megapixels: (w*h)/750 ≈ 1,600 tokens
const BY_MODEL = { haiku: 8000, sonnet: 12000 };
const MIN_TEXT = 40;                              // a text field is never cut below this

const textTokens = (s) => Math.ceil(String(s).length / CHARS_PER_TOKEN);
function blockTokens(b) {
  if (!b) return 0;
  if (typeof b === 'string') return textTokens(b);
  if (b.type === 'image') return IMAGE_TOKENS;
  if (b.type === 'text') return textTokens(b.text || '');
  if (b.type === 'tool_use') return textTokens(JSON.stringify(b.input || {})) + 20;
  if (b.type === 'tool_result') return textTokens(typeof b.content === 'string' ? b.content : JSON.stringify(b.content || '')) + 20;
  return textTokens(JSON.stringify(b));
}
// the whole request: system blocks + tool definition + messages (+ a few tokens of framing per message)
function estimate({ system = [], tool = null, messages = [] }) {
  let n = (Array.isArray(system) ? system : [system]).reduce((a, b) => a + blockTokens(b), 0);
  if (tool) n += textTokens(JSON.stringify(tool));
  for (const m of messages) n += 8 + (Array.isArray(m.content) ? m.content.reduce((a, b) => a + blockTokens(b), 0) : blockTokens(m.content));
  return n;
}
const capOf = (task) => task.inBudget || BY_MODEL[task.model] || BY_MODEL.haiku;

// every array (and long string) in the data, with a path to put it back
function walk(v, path, out) {
  if (Array.isArray(v)) { if (!v.some((x) => x && typeof x === 'object' && 'mediaType' in x)) out.lists.push(path); v.forEach((x, i) => walk(x, [...path, i], out)); }
  else if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) if (!(k === 'data' && typeof x === 'string')) walk(x, [...path, k], out); }      // image bytes are never cut
  else if (typeof v === 'string' && v.length > MIN_TEXT) out.texts.push(path);
  return out;
}
const at = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
const put = (o, p, v) => { const last = p[p.length - 1]; at(o, p.slice(0, -1))[last] = v; };

// fit(task, input, render) -> { input, tokens, cap, dropped, cut, over }
//   render(input) -> the request ({system, tool, messages}) this input makes; the data is copied, never changed in place
function fit(task, input, render) {
  const cap = capOf(task); let data = JSON.parse(JSON.stringify(input || {})); let tokens = estimate(render(data)); let dropped = 0; let cut = 0;
  // the prompt itself must fit with room to spare: a budget below the fixed part is a configuration error, refused, never sent
  for (let guard = 0; tokens > cap && guard < 5000; guard++) {
    const f = walk(data, [], { lists: [], texts: [] });
    const lists = f.lists.map((p) => ({ p, a: at(data, p) })).filter((x) => x.a.length > 0).sort((x, y) => textTokens(JSON.stringify(y.a)) - textTokens(JSON.stringify(x.a)));
    if (lists.length && textTokens(JSON.stringify(lists[0].a)) > 4) { lists[0].a.shift(); dropped++; }       // oldest (first) item of the longest list
    else {
      const texts = f.texts.map((p) => ({ p, s: at(data, p) })).filter((x) => x.s.length > MIN_TEXT).sort((x, y) => y.s.length - x.s.length);
      if (!texts.length) break;
      const over = (tokens - cap) * CHARS_PER_TOKEN + 16; const t = texts[0];
      put(data, t.p, t.s.slice(0, Math.max(MIN_TEXT, t.s.length - over))); cut++;
    }
    tokens = estimate(render(data));
  }
  return { input: data, tokens, cap, dropped, cut, over: tokens > cap };
}
module.exports = { estimate, fit, capOf, BY_MODEL, IMAGE_TOKENS, CHARS_PER_TOKEN };
