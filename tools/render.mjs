// usage: CHROME=/path/chrome node tools/render.mjs <outdir> <frames: "a-b" half-open [a,b) or "1,2,3">
// Adaptasi kit render.mjs ke puppeteer-core (pola runner GitHub produksi sebelumnya).
import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const [, , outdir, spec] = process.argv;
fs.mkdirSync(outdir, { recursive: true });
let frames = [];
for (const part of spec.split(',')) {
  if (part.includes('-')) { const [a, b] = part.split('-').map(Number); for (let f = a; f < b; f++) frames.push(f); }
  else frames.push(+part);
}
const root = path.resolve('web');
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise(r => srv.on('listening', r));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'],
});
const pg = await browser.newPage();
await pg.setViewport({ width: 1080, height: 1920 });
pg.on('console', m => console.log('PAGE', m.text()));
pg.on('pageerror', e => console.log('ERR', e.message));
await pg.goto(`http://localhost:${srv.address().port}/index.html`, { waitUntil: 'load', timeout: 120000 });
await pg.waitForFunction(() => window.ready || window.err, { timeout: 180000 });
const err = await pg.evaluate(() => window.err);
if (err) { console.log('page error', err); process.exit(1); }
const t0 = Date.now();
for (const f of frames) {
  const d = await pg.evaluate((f) => { window.renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', 0.96); }, f);
  fs.writeFileSync(path.join(outdir, `f${String(f).padStart(5, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
}
console.log(`done ${frames.length} frames, ${((Date.now() - t0) / frames.length / 1000).toFixed(2)} s/frame`);
await browser.close(); srv.close();
