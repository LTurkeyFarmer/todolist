// Builds the static site into dist/ (served by GitHub Pages).
// Cache-busting: GitHub Pages lets browsers cache files for 10 minutes and our file names never change, so
// index.html references app.js/style.css with ?v=<hash>, and version.json lets open apps notice a new deploy.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
const hashOf = (...files) => createHash('sha256').update(files.map((f) => readFileSync(f)).join('')).digest('hex').slice(0, 10);
// Version = hash of all sources, known before bundling so it can be baked into app.js.
const srcFiles = ['app.js', 'fb.js', 'ui.js', 'owner.js', 'worker.js', 'swipe.js', 'voice.js', 'config.js', 'style.css', 'index.html'].map((f) => `src/${f}`);
const version = hashOf(...srcFiles);
await build({
  entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', outfile: 'dist/app.js',
  define: { __BUILD__: JSON.stringify(version) },
});
for (const f of ['style.css', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'logo.jpg']) cpSync(`src/${f}`, `dist/${f}`);
writeFileSync('dist/index.html', readFileSync('src/index.html', 'utf8')
  .replace('href="style.css"', `href="style.css?v=${version}"`)
  .replace('src="app.js"', `src="app.js?v=${version}"`));
writeFileSync('dist/version.json', JSON.stringify({ v: version }));
console.log('built dist/ version', version);
