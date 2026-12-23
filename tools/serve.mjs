// 手元で遊ぶための小さなサーバー。このPCの中からだけ開ける。使い方：npm start
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.cwd(), port = +(process.argv[2] ?? 5173), open = ['index.html', 'island.html', 'src', 'assets', 'vendor', 'docs'], mt = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json' };
http.createServer((q, r) => {
  let p = '/'; try { p = decodeURIComponent(q.url.split('?')[0]); } catch {} if (p === '/') p = '/index.html'; const f = path.join(root, p), top = path.relative(root, f).split(path.sep)[0];
  if (!f.startsWith(root + path.sep) || !open.includes(top) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': mt[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
