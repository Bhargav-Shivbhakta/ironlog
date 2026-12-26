// Which strings are words people read, and which are code (ids, classes, events, paths). Shared by tools/i18n/extract.js and
// tools/check/i18n-strings.js so the catalogue and the check always agree. Heuristic, tuned on this repo; `// i18n-ok` on a line
// marks a string the check should leave alone (a code word that looks like text), `// i18n-text` forces one in.
import { lex } from './lexer.js';

// ---------- where a file's words belong (one catalogue chunk per area, loaded with the app that shows them) ----------
export const APPS = ['today', 'training', 'diet', 'water', 'skin', 'pledge', 'grocery', 'budget', 'chores', 'notes', 'todo', 'schedule', 'calendar', 'clock'];
export const AREAS = ['common', 'shell', 'account', 'settings', 'paywall', 'notify', 'insights', 'automations', 'help', 'legal', 'server', ...APPS];
export function areaOf(file) {
  const f = file.replace(/\\/g, '/');
  let m = /^(?:features|engines)\/([\w-]+)\//.exec(f);
  if (m) {
    const a = m[1];
    if (APPS.includes(a) || ['settings', 'paywall', 'notify', 'insights', 'automations'].includes(a)) return a;
    if (a === 'integration' || a === 'laptop' || a === 'privacy') return 'shell';
    if (a === 'time') return 'common';
    return 'shell';
  }
  if (/^features\/[^/]+$/.test(f)) return 'shell';
  if (/^app\/legal\//.test(f)) return 'legal';
  if (/^app\/help\//.test(f)) return 'help';
  m = /^app\/([\w-]+)\//.exec(f); if (m && APPS.includes(m[1])) return m[1];
  if (/^app\//.test(f)) return 'shell';
  if (/^doors\//.test(f)) return 'account';
  if (/^functions\//.test(f)) return 'server';
  return 'common';                                    // core/, data/
}

// ---------- the files that hold words people read ----------
export const INCLUDE = [/^core\//, /^data\//, /^engines\//, /^features\//, /^doors\//, /^app\//, /^functions\//];
export const EXCLUDE = [
  /(^|\/)node_modules\//, /(^|\/)test\//, /\.test\.(m?js)$/, /\.bench\.js$/, /\.emulator(\.test)?\.js$/, /(^|\/)fixtures\//,
  /(^|\/)dev[-.\w]*\.(js|html)$/, /(^|\/)dev-[\w-]+\.js$/, /(^|\/)(sample|seed|demo)\.js$/, /(^|\/)samples?\//, /mockup/i,
  /^functions\/ai\/(prompt|safety)\.js$/, /^functions\/ai\/cases\//, /^functions\/scripts\//, /^functions\/admin\//, /^functions\/ops\//,
  /^engines\/calendar\/strings-ui\.js$/, /-check\.js$/, /(^|\/)check\//, /-e2e\.js$/, /-contract\.js$/, /(^|\/)parity[\w-]*\.js$/,              // a generated copy of the Calendar words (the screens hold them)
  /^core\/i18n\//,                                    // the translator itself
  /\.(css|json|md|svg|png|webmanifest)$/,
];
export const wanted = (f) => INCLUDE.some((r) => r.test(f)) && !EXCLUDE.some((r) => r.test(f)) && /\.(m?js|html)$/.test(f);

// ---------- is this text? ----------
const CSS_FN = /\b(var|calc|rgba?|hsla?|translate[XYZ3d]*|scale[XY]?|rotate|cubic-bezier|linear-gradient|radial-gradient|conic-gradient|url|clamp|blur|drop-shadow|steps|matrix)\(/;
const CODE_WORDS = new Set(['Content-Type', 'Content-Length', 'Cache-Control', 'X-Forwarded-For', 'X-Forwarded-Host', 'Authorization', 'Bearer', 'Accept-Language', 'User-Agent',
  'Enter', 'Escape', 'Tab', 'Backspace', 'Space', 'Shift', 'Alt', 'Control', 'Meta', 'Home', 'End', 'PageUp', 'PageDown', 'Unidentified', 'Dead',
  'Object', 'Array', 'String', 'Number', 'Boolean', 'Function', 'Promise', 'Error', 'TypeError', 'RangeError', 'AbortError', 'NotAllowedError', 'NotFoundError',
  'QuotaExceededError', 'SecurityError', 'TimeoutError', 'NetworkError', 'Infinity', 'NaN', 'Intl', 'Date', 'Math', 'JSON', 'UTC', 'GMT', 'Z', 'Etc', 'Inter', 'Arial', 'Helvetica',
  'Firebase', 'Firestore', 'Stripe', 'Paddle', 'Resend', 'Kroger', 'Anthropic', 'Gemini', 'Plaid', 'Notion', 'Todoist', 'Paprika', 'AnyList', 'Apple', 'Google', 'Microsoft', 'iCloud',
  'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat',
  'Wrenna', 'Wren']);                                  // the product and its assistant are never translated (rule I-5)
const LONE_OK = new Set(['To-Do', 'Check-in', 'Sign-in', 'Log-in', 'Wi-Fi', 'E-mail', 'Re-open', 'Co-op', 'Self-care', 'Follow-up', 'Set-up', 'Pop-up', 'Warm-up', 'Cool-down', 'Push-up', 'Pull-up', 'Sit-up', 'Check-out', 'Add-on', 'Drop-off', 'Pick-up']);

// text without its placeholders, tags and entities
export const plainOf = (s) => String(s).replace(/\{[^{}]*\}/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

export function isText(s) {
  const p = plainOf(s);
  if (p.length < 2 || !/[A-Za-z]{2}/.test(p)) return false;
  if (/:\/\/|^(mailto|tel|data|blob|javascript):|^www\./i.test(p)) return false;
  if (CSS_FN.test(p) || /\b(sans-serif|monospace|system-ui|serif|ui-rounded)\b/.test(p)) return false;
  if (/^[MmLlHhVvCcSsQqTtAaZz]\s*-?[\d.]/.test(p) && (p.match(/[A-Za-z]/g) || []).length * 3 < p.length) return false;   // an SVG path
  if (/^(YYYY|HH|hh|DD|MM)[-:/.]/.test(p)) return false;
  const letters = (p.match(/[A-Za-z]/g) || []).length;
  if (letters / p.replace(/\s/g, '').length < 0.45) return false;
  const words = p.split(' ').filter((w) => /[A-Za-z0-9]/.test(w));       // a lone '.' or '·' left where a placeholder was is not a word
  if (words.length === 1) {
    const w = words[0];
    if (CODE_WORDS.has(w)) return false;
    if (LONE_OK.has(w.replace(/[.!?…:]$/, ''))) return true;
    if (/…$/.test(w) && /^[A-Za-z]/.test(w)) return true;
    return /^[A-Z][a-z’']+[.!?:]?$/.test(w) || /^[A-Z][a-z]+[’']s$/.test(w);
  }
  // several words: not a class list, a selector, CSS, a key list or a code expression
  if (words.some((w) => /--|__|=|;|^[.#[]|[{}]|^\$|\(\)$|=>|^[a-z]+\.[a-z]+\.?[a-z]*$/.test(w))) return false;
  if (words.filter((w) => /^\/[A-Za-z]/.test(w)).length >= 2 || /^<</.test(p)) return false;                     // PDF or path internals
  if (/^[a-z][\w-]*:\s*[\w#(.-]/.test(p) && /;|:\s*\d/.test(p)) return false;           // CSS
  const caps = words.some((w) => /^[A-Z][a-z]/.test(w)), endP = /[.!?…:)]$/.test(p);
  if (!caps && !endP && words.some((w) => /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(w))) return false;   // "btn btn-primary"
  if (words.every((w) => /^[a-z]+[A-Z]\w*$|^[a-z0-9]+$/.test(w)) && words.some((w) => /^[a-z]+[A-Z]/.test(w))) return false;      // "fooBar baz"
  if (words.every((w) => /^[A-Z0-9_]+$/.test(w))) return false;                            // "GET POST"
  return words.filter((w) => /^[A-Za-z’'][A-Za-z’'.,!?;:…()-]*$/.test(w)).length >= Math.max(1, Math.ceil(words.length / 2));
}

// ---------- context: is this string in a code position? ----------
const DENY_CALL = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches', 'getElementById', 'getElementsByClassName', 'getElementsByTagName', 'createElement', 'createElementNS',
  'getAttribute', 'setAttribute', 'removeAttribute', 'hasAttribute', 'toggleAttribute', 'addEventListener', 'removeEventListener', 'CustomEvent', 'Event', 'emit', 'on', 'off', 'once', 'listen',
  'getItem', 'setItem', 'removeItem', 'fetch', 'RegExp', 'Symbol', 'require', 'import', 'getPropertyValue', 'setProperty', 'removeProperty', 'startsWith', 'endsWith', 'includes', 'indexOf',
  'lastIndexOf', 'split', 'join', 'match', 'test', 'has', 'postMessage', 'define', 'mark', 'measure', 'icon', 'ic', 'attr', 'data', 'css', 'track', 'metric', 'log', 'warn', 'debug', 'info', 'trace',
  'time', 'timeEnd', 'group', 'register', 'pick', 'kind', 'collection', 'doc', 'where', 'orderBy', 'httpsCallable', 'call', 'callable', 'onCall', 'onRequest', 'header', 'setHeader', 'get', 'set',
  'delete', 'go', 'route', 'open', 'navigate', 'sel', 'qs', 'qsa', 'act', 'key', 'cls', 'id', 'flag', 'feature', 'need', 'needs', 'owns', 'can', 'is', 'supports', 'mq', 'matchMedia',
  'localeCompare', 'padStart', 'padEnd', 'normalize', 'toLocaleString', 'toLocaleDateString', 'toLocaleTimeString', 'DateTimeFormat', 'NumberFormat', 'PluralRules', 'RelativeTimeFormat', 'ListFormat']);
const TEXT_CALL = new Set(['t', 'tr', 'msg', 'toast', 'say', 'announce', 'notify', 'confirm', 'alert', 'prompt', 'Error', 'HttpsError', 'fail', 'refuse', 'oops']);
const DENY_KEY = new Set(['id', 'kind', 'type', 'act', 'icon', 'icn', 'cls', 'class', 'className', 'key', 'owner', 'href', 'src', 'url', 'path', 'event', 'evt', 'route', 'selector', 'sel', 'font',
  'fontFamily', 'mime', 'accept', 'pattern', 'inputmode', 'inputMode', 'autocomplete', 'rel', 'target', 'method', 'tz', 'zone', 'locale', 'lang', 'currency', 'code', 'format', 'fmt', 'app', 'to',
  'tone', 'look', 'theme', 'size', 'unit', 'units', 'color', 'colour', 'bg', 'fg', 'accent', 'css', 'style', 'tag', 'el', 'slot', 'role', 'name_id', 'ref', 'field', 'prop', 'source', 'provider',
  'adapter', 'flag', 'scope', 'env', 'secret', 'region', 'status', 'state', 'mode', 'view', 'tab', 'page', 'screen', 'sheet', 'open', 'emoji', 'glyph', 'char', 'sep', 'mask', 'regex', 're', 'test', 'fn', 'cmd']);
const SEARCH_KEY = new Set(['syn', 'synonyms', 'keywords', 'words', 'aliases']);

function calleeAt(toks, k) {     // the call this argument belongs to (first argument only), as [object, name]
  const p = toks[k - 1];
  if (!p || p.type !== 'punct' || p.value !== '(') return null;
  const f = toks[k - 2]; if (!f || f.type !== 'id') return null;
  const dot = toks[k - 3], obj = dot && (dot.value === '.' || dot.value === '?.') ? toks[k - 4] : null;
  const nw = toks[k - 3] && toks[k - 3].value === 'new';
  return [obj && obj.type === 'id' ? obj.value : nw ? 'new' : '', f.value];
}
export function contextOf(toks, k, lineText = '') {
  const p = toks[k - 1] || {}, p2 = toks[k - 2] || {}, nx = toks[k + 1] || {}, nx2 = toks[k + 2] || {};
  if (/\bi18n-ok\b/.test(lineText)) return { skip: 'marked' };
  const force = /\bi18n-text\b/.test(lineText);
  if (p.value === 'from' || p.value === 'import' || (p.value === '(' && (p2.value === 'import' || p2.value === 'require'))) return { skip: 'import' };
  if (['===', '!==', '==', '!='].includes(p.value) || ['===', '!==', '==', '!='].includes(nx.value) || p.value === 'case' || nx.value === 'in') return { skip: 'compare' };
  if (nx.value === ':' && (p.value === '{' || p.value === ',')) return { skip: 'key' };
  if (p.value === '[' && (p2.type === 'id' || p2.value === ')' || p2.value === ']')) return { skip: 'member' };
  if (nx.value === '.' && nx2.type === 'id' && ['split', 'includes', 'indexOf', 'test', 'match', 'startsWith', 'has'].includes(nx2.value)) return { skip: 'list' };
  if (p.value === 'typeof' || p2.value === 'typeof') return { skip: 'compare' };
  const c = calleeAt(toks, k);
  if (c) {
    if (c[0] === 'console' || c[0] === 'classList' || c[0] === 'dataset' || c[0] === 'localStorage' || c[0] === 'sessionStorage' || c[0] === 'JSON' || c[0] === 'Object') return { skip: 'call' };
    if (TEXT_CALL.has(c[1])) return { kind: c[1] === 'Error' || c[1] === 'HttpsError' ? 'error' : 'text', call: c[1] };
    if (DENY_CALL.has(c[1]) && !force) return { skip: 'call' };
  }
  // HttpsError('code', 'message'): the second argument is the message
  if (p.value === ',' && toks[k - 2] && toks[k - 2].type === 'str' && toks[k - 3] && toks[k - 3].value === '(' && toks[k - 4] && toks[k - 4].value === 'HttpsError') return { kind: 'error' };
  // the value of a property: key: 'value'
  if (p.value === ':' && p2.type === 'id' || p.value === ':' && p2.type === 'str') {
    const key = p2.value;
    if (SEARCH_KEY.has(key)) return { kind: 'search', key };
    if (DENY_KEY.has(key) && !force) return { skip: 'key-value' };
    if (/^(err|error|fail|warn)/i.test(key)) return { kind: 'error', key };
    return { kind: 'text', key };
  }
  return { kind: 'text', force };
}

// ---------- template literals and HTML: one message per run of text ----------
const SAFE_WRAP = /^(esc|escapeHTML|escHTML|escape|String|Number|Math\.round|Math\.abs|Math\.floor|Math\.ceil|numberText|fmtNum|num|n0|round)\((.*)\)$/s;
const FMT_CALL = /^([\w$.]*?(Text|text|Label|label|Name|name|fmt|Fmt|format|Format|nice\w*|when|When|ago|Ago|time|Time|date|Date|money|Money|dur|Dur))\((.*)\)$/s;
const SIMPLE = /^[\w$]+(\??\.[\w$]+|\[\d+\])*$/;
const PLURAL = /^\s*\(?\s*([\w$.]+)\s*(?:===?|!==?)\s*1\s*\)?\s*\?\s*(['"])(.*?)\2\s*:\s*(['"])(.*?)\4\s*$/s;
const PLURAL_GT = /^\s*\(?\s*([\w$.]+)\s*>\s*1\s*\)?\s*\?\s*(['"])(.*?)\2\s*:\s*(['"])(.*?)\4\s*$/s;
const lastName = (src) => { const s = src.replace(/\[\d+\]$/, '').replace(/(\??\.)(length|size|count)$/, (m, d, w) => (/\.\w+(\??\.)(length|size|count)$|^\w+(\??\.)(length|size|count)$/.test(src) ? '' : m)); const m = /([A-Za-z_$][\w$]*)\W*$/.exec(s); return m ? m[1].replace(/^\$+/, '') : 'value'; };
const nameFor = (src) => { let s = src.trim(); for (let i = 0; i < 3; i++) { const m = SAFE_WRAP.exec(s); if (!m) break; s = m[2].trim(); } if (SIMPLE.test(s)) return lastName(s); const f = FMT_CALL.exec(s); if (f) return lastName(f[1].split('.').pop()).replace(/(Text|Label|Fmt|Format)$/, '') || 'value'; return null; };
// one expression inside ${…}: a placeholder {name}, a plural ending, or a break between two messages
export function exprRole(src) {
  let m = PLURAL.exec(src); if (m && (src.includes('!=') ? true : true)) { const neg = /!==?/.test(src); return { plural: lastName(m[1]), one: neg ? m[5] : m[3], other: neg ? m[3] : m[5] }; }
  m = PLURAL_GT.exec(src); if (m) return { plural: lastName(m[1]), one: m[5], other: m[3] };
  const name = nameFor(src);
  if (name) return { name };
  // a value made by a lookup or a call (NAMES[app], fmtMoney(x)) is a placeholder too; markup (icons, buttons, lists of rows) and choices (a ? b : c) are not
  const s = src.trim();
  if (/[`<?]|=>|&&|\|\||\.map\(|\.join\(|\.filter\(/.test(s) || MARKUP.test(s)) return { split: true };
  let m2 = /^([\w$]+(?:\??\.[\w$]+)*)\[[^\]]+\]$/.exec(s); if (m2) return { name: lastName(m2[1]).replace(/^[A-Z_]+$/, (w) => w.toLowerCase()) };
  m2 = /^([\w$]{1,2})\(\s*['"]([a-z][\w-]*)['"]/.exec(s); if (m2) return { name: m2[2].replace(/-(\w)/g, (x, c) => c.toUpperCase()) };      // a('terms', …) -> {terms}
  m2 = /^([\w$]+(?:\??\.[\w$]+)*)\((.*)\)$/s.exec(s); if (m2 && !/\)\s*[.(]/.test(m2[2] + ')x') ) return { name: lastName(m2[1]).replace(/^(get|fmt|format|to|show|say|make)(?=[A-Z])/, '').replace(/^./, (c) => c.toLowerCase()) || 'value' };
  return { split: true };
}
const MARKUP = /^(ic|icon|btn|ibtn|chip|chips|row|rows|pill|tag|badge|svg|seg|tk|tbar|bar|dot|dots|avatar|mark|ring|meter|spark|chart|frame|sheet|card|tile\w*|render\w*|view\w*|draw\w*|list\w*|\w*HTML|\w*Html|\w*html|\w*Row|\w*Btn|\w*Icon|\w*Chip|\w*Bar|\w*Tile|\w*Card|\w*Seg|\w*Svg)\(/;
const INLINE = new Set(['b', 'strong', 'i', 'em', 'a', 'code', 'mark', 'sub', 'sup', 'br', 'abbr', 'u', 'q', 'kbd', 'bdi']);
const ATTRS = /\b(aria-label|aria-description|aria-roledescription|aria-valuetext|title|placeholder|alt|data-tip|data-said|data-label|label|summary)\s*=\s*("([^"]*)"|'([^']*)')/g;
const VOID_SKIP = /^<(script|style|svg|path|template)\b/i;

// a flat string with \u0001<n>\u0002 markers for expression n -> [{ text, attr }], each one a message candidate
export function htmlRuns(flat) {
  const out = [];
  let run = '', depthSkip = 0;
  const push = () => { if (run.trim()) out.push({ text: run, attr: null }); run = ''; };
  const re = /<\/?[A-Za-z][^>]*>|<!--[\s\S]*?-->|[^<]+|</g;
  let m;
  while ((m = re.exec(flat))) {
    const tok = m[0];
    if (tok[0] === '<' && tok.length > 1 && tok !== '<') {
      if (tok.startsWith('<!--')) continue;
      const close = tok[1] === '/', name = (/^<\/?([A-Za-z][\w-]*)/.exec(tok) || [])[1]?.toLowerCase() || '';
      if (['script', 'style', 'svg', 'template'].includes(name)) { if (!close && !/\/>$/.test(tok)) depthSkip++; else if (close) depthSkip = Math.max(0, depthSkip - 1); push(); continue; }
      let a; ATTRS.lastIndex = 0;
      while ((a = ATTRS.exec(tok))) { const v = a[3] ?? a[4]; if (v && !depthSkip) out.push({ text: v, attr: a[1] }); }
      if (depthSkip) continue;
      if (INLINE.has(name) && !/\u0001/.test(tok)) { run += tok; continue; }
      push(); continue;
    }
    if (depthSkip) continue;
    run += tok;
  }
  push();
  return out;
}

export { lex };
