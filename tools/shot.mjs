// 画面を撮る。使い方：node tools/shot.mjs <出力名> [--size 1440x810] [--query "phase=1"] [--run 秒] [--page island.html] [--js "ページ内で実行する式"]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import pp from 'puppeteer-core';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, root = process.cwd();
const mt = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mt[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r)); const [w, h] = opt('size', '1440x810').split('x').map(Number);
process.on('uncaughtException', (e) => { console.log(e.message.slice(0, 600)); process.exit(1); });
const b = await pp.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
fs.rmSync(`shots/${a[0]}.png`, { force: true });
try { const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: +opt('dpr', 1), isMobile: a.includes('--mobile'), hasTouch: a.includes('--mobile') }); let fail; const broken = new Promise((_, no) => { fail = no; }); p.on('pageerror', (e) => fail(new Error('ページのエラー：' + e.message))); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/${opt('page', '')}?still&${opt('query', '')}`); await Promise.race([p.waitForFunction('window.app', { timeout: 30000 }), broken]); await p.evaluate(`app.run(${opt('run', 1)})`);
  const js = opt('js'); if (js) console.log(JSON.stringify(await p.evaluate(js))); await p.evaluate('new Promise(r=>requestAnimationFrame(()=>{app.tick(.02);r()}))'); fs.mkdirSync('shots', { recursive: true }); await p.screenshot({ path: `shots/${a[0]}.png` });
} finally { await b.close(); srv.close(); }
