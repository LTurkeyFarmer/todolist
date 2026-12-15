// Serves dist/ on :5173 and runs the end-to-end test (emulators are started by `npm run test:e2e`).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { spawn } from 'node:child_process';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  const file = join('dist', path === '/' ? 'index.html' : path);
  try { res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(await readFile(file)); }
  catch { res.writeHead(404); res.end(); }
}).listen(5173, () => {
  const p = spawn('node', ['tests/e2e.cjs', ...process.argv.slice(2)], { stdio: 'inherit' });
  p.on('exit', (code) => { server.close(); process.exit(code); });
});
