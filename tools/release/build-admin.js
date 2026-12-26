'use strict';
// The admin site (admin/, docs/ADMIN.md) in the release build: dist/admin/. One bundle, the kit CSS in one sheet, the full icon sprite
// at the path admin/app.js asks for. admin/demo.js (made-up data for local checks) is left out. Called by tools/release/build.js.
//   build({ root, out, esbuild, minify })
const fs = require('fs'), path = require('path');

async function build({ root, out, esbuild, minify = true }) {
  const noDemo = { name: 'no-demo', setup(b) { b.onLoad({ filter: /admin[\\/]demo\.js$/ }, () => ({ contents: "export const demoBackend = () => { throw new Error('no demo in a release'); };", loader: 'js' })); } };
  const common = { absWorkingDir: root, bundle: true, minify, logLevel: 'warning', legalComments: 'none', outdir: path.join(out, 'admin') };
  await esbuild.build({ ...common, entryPoints: ['admin/app.js'], format: 'esm', target: 'es2022', plugins: [noDemo], define: { __PREVIEW__: JSON.stringify('../index.html') } });
  await esbuild.build({ ...common, entryPoints: ['admin/admin.css'], loader: { '.woff2': 'file' }, external: ['*.svg', '*.png', '*.webp'] });
  // the OFL texts next to the fonts the admin CSS bundles into dist/admin/ (release hardening, K-10 low; tools/release/notices.test.js)
  for (const [from, to] of [['admin/index.html', 'admin/index.html'], ['design/kit/icons.svg', 'design/kit/icons.svg'], ['design/kit/fonts/LICENSE-Inter.txt', 'admin/LICENSE-Inter.txt'], ['design/kit/fonts/LICENSE-Newsreader.txt', 'admin/LICENSE-Newsreader.txt']]) {
    fs.mkdirSync(path.dirname(path.join(out, to)), { recursive: true }); fs.copyFileSync(path.join(root, from), path.join(out, to));
  }
}
module.exports = { build };
