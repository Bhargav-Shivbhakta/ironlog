#!/usr/bin/env node
// A17 "One design system": a lint for hand-written values in ONE app's CSS and JS (style strings), against the shared kit tokens
// (design/tokens.css, design/kit). Every colour, font size, font family, radius, shadow, easing and duration must come from a var(--token).
// Broader than rules-check U-2 (which counts colours and px font sizes only): this also catches radius, shadow, font family and motion.
// A line may opt out with /* token-ok: reason */ (reviewed exception). Values that are not a design choice pass: 0, none, inherit,
// initial, unset, currentColor, transparent, 50% / 100% radius, calc() of tokens only.
//   node tools/test/launch/a17-tokens.js <app> [--verbose]          exit 1 on any hand-written value
const fs = require('fs'), path = require('path'), A = require('./apps');
const app = process.argv[2], verbose = process.argv.includes('--verbose');
if (!A.APPS.includes(app)) { console.log('usage: a17-tokens.js <app>'); process.exit(2); }
const tokens = new Set([...fs.readFileSync(path.join(A.ROOT, 'design/tokens.css'), 'utf8').matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1]));
const KIND = [
  ['colour', /^(color|background(-color)?|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|caret-color|text-decoration-color|accent-color|--[\w-]*(colou?r|bg|fg|ink|tint)[\w-]*)$/i, /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|lab|lch|color-mix)\(|\b(white|black|red|blue|green|gr[ae]y|silver|orange|yellow|purple|pink|navy|teal)\b/i],
  ['font size', /^font-size$/i, /\d(px|rem|em|pt)\b/i],
  ['font', /^font$/i, /\d(px|rem|pt)\b|serif|sans|mono/i],
  ['font family', /^font-family$/i, /[a-z]/i],
  ['radius', /^border(-(top|bottom)-(left|right))?-radius$/i, /\d(px|rem|em)\b/i],
  ['shadow', /^(box-shadow|text-shadow|filter)$/i, /\d(px|rem)\b|drop-shadow/i],
  ['easing', /^(transition(-timing-function)?|animation(-timing-function)?)$/i, /cubic-bezier\(|\b(ease(-in|-out|-in-out)?|linear)\b/i],
  ['duration', /^(transition(-duration)?|animation(-duration)?)$/i, /(^|[\s,])\d*\.?\d+m?s\b/i],
];
const hits = [], unknown = new Set();
for (const f of A.files(app)) {
  const text = fs.readFileSync(path.join(A.ROOT, f), 'utf8'), css = /\.css$/.test(f);
  // CSS: every declaration. JS/HTML: declarations inside strings (style="...", template CSS, el.style.x = '...').
  text.split('\n').forEach((line, i) => {
    if (/token-ok/.test(line)) return;
    const body = css ? line.replace(/\/\*.*?\*\//g, '') : line.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ .*$/, '');
    for (const m of body.matchAll(/(?:^|[;{"'`\s])(-{0,2}[a-z][\w-]*)\s*:\s*([^;{}"'`]+)/gi)) {
      const prop = m[1], val = m[2].trim();
      if (!css && !/^(color|background|border|font|box-shadow|transition|animation|fill|stroke|outline)/i.test(prop)) continue;
      if (/^(0|none|inherit|initial|unset|currentcolor|transparent|auto|normal)$/i.test(val)) continue;
      for (const v of val.matchAll(/var\(--([\w-]+)/g)) if (!tokens.has(v[1]) && !/^(app|c|w|hn|_|x|tint|accent|bar|pct|i|n)/.test(v[1])) unknown.add(v[1]);
      const raw = val.replace(/var\([^()]*(\([^()]*\))*[^()]*\)/g, ' ').replace(/(^|\s)(50|100)%/g, ' ');
      for (const [kind, p, bad] of KIND) if (p.test(prop) && bad.test(raw)) { hits.push({ f, line: i + 1, kind, decl: (prop + ': ' + val).slice(0, 70) }); break; }
    }
  });
}
const by = {}; for (const h of hits) by[h.kind] = (by[h.kind] || 0) + 1;
const files = {}; for (const h of hits) files[h.f] = (files[h.f] || 0) + 1;
console.log(`info ${app}: ${tokens.size} kit tokens; ${A.files(app).length} files scanned`);
const live = A.files(app, { live: true }); if (live.length) console.log(`info ${app}: live old-Hub files, not counted (untouchable): ${live.join(' ')}`);
if (unknown.size) console.log(`info ${app}: var(--x) names not in design/tokens.css (app-local or kit-component vars; check they map to a token): ${[...unknown].slice(0, 15).join(' ')}`);
for (const [f, n] of Object.entries(files).sort((a, b) => b[1] - a[1]).slice(0, verbose ? 999 : 12)) console.log(`  ${n}\t${f}`);
for (const h of hits.slice(0, verbose ? 1e9 : 25)) console.log(`  ${h.f}:${h.line} ${h.kind}: ${h.decl}`);
console.log((hits.length ? 'FAIL ' : 'PASS ') + `${app}: hand-written design values ${hits.length} ${JSON.stringify(by)}`);
process.exit(hits.length ? 1 : 0);
