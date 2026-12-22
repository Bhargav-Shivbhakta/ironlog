'use strict';
// The landing site in the release build (2026-12-22): site/ becomes the root of dist/ (site/index.html -> dist/index.html, the landing at /;
// the app stays at /app/). The files are copied as they are (no bundling: they are small ES modules the page loads on demand), with one
// change: a relative address that climbs out of site/ (to design/, assets/, app/) is rewritten for its place in dist/, where site/ is the
// root, and the file it names is copied too if the rest of the build did not. Tests, tools and package.json stay out.
//   copySite({ root, out, put }) -> { files: [dist paths], extra: [dist paths copied from outside site/] }
const fs = require('fs'), path = require('path');
const SKIP = /(^|\/)(test|node_modules)\/|(^|\/)package\.json$|\.test\.m?js$/;
const TEXT = /\.(html|css|js|mjs|json|svg)$/;
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f, o) : o.push(f); } return o; };
const posix = (p) => p.split(path.sep).join('/');

function rewrite(text, relFile, outside) {
  // relFile: the file's path under the repo root ("site/landing/landing.js"); its dist path drops "site/"
  const dir = path.posix.dirname(relFile), distDir = path.posix.dirname(relFile.replace(/^site\//, ''));
  return text.replace(/(["'(])((?:\.\.\/)+)([^"')\s`]*)/g, (all, q, ups, rest) => {
    const target = path.posix.normalize(path.posix.join(dir, ups + rest.split(/[?#]/)[0] || '.'));
    if (target === 'site' || target.startsWith('site/')) return all;                  // stays inside the site: unchanged
    if (target.startsWith('..')) return all;                                         // above the repo: not ours
    const suffix = rest.slice(rest.split(/[?#]/)[0].length), clean = rest.split(/[?#]/)[0];
    let rel = path.posix.relative(distDir, target) || '.';
    if (clean === '' || clean.endsWith('/')) rel = rel === '.' ? (ups ? './' : '') : rel + '/';
    if (clean && !clean.endsWith('/')) outside.add(target);
    return q + rel + suffix;
  });
}

function copySite({ root, out, put }) {
  const files = [], outside = new Set();
  for (const abs of walk(path.join(root, 'site'))) {
    const rel = posix(path.relative(root, abs)); if (SKIP.test(rel)) continue;
    const to = rel.replace(/^site\//, '');
    put(to, TEXT.test(rel) ? rewrite(fs.readFileSync(abs, 'utf8'), rel, outside) : fs.readFileSync(abs));
    files.push(to);
  }
  const extra = [];
  for (const t of outside) {
    if (fs.existsSync(path.join(out, t))) continue;
    const src = path.join(root, t); if (!fs.existsSync(src) || !fs.statSync(src).isFile()) throw new Error(`site/: names ${t}, which does not exist`);
    put(t, fs.readFileSync(src)); extra.push(t);
  }
  return { files, extra };
}
module.exports = { copySite, rewrite };
