// Builds the static site into dist/ (served by GitHub Pages).
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', outfile: 'dist/app.js' });
for (const f of ['index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'logo.jpg']) cpSync(`src/${f}`, `dist/${f}`);
console.log('built dist/');
