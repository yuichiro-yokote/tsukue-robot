// 全部の風景を1回の起動で撮る。使い方：node tools/shot-places.mjs <phase> <接頭辞> [zoom] [ids] [only：列車を隠す]
import { spawn } from 'node:child_process'; import pp from 'puppeteer-core';
const [phase, pre, zoom = '1.5', ids, only] = process.argv.slice(2);
const b = await pp.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); await p.setViewport({ width: 960, height: 540 }); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 500))); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.text().slice(0, 1500)));
  await p.goto(`http://127.0.0.1:5173/?still&phase=${phase}&zoom=${zoom}&x=4.2`); await p.waitForFunction('window.app', { timeout: 60000 }); await p.evaluate(`document.querySelector('#panel').remove();document.querySelector('#hint').remove();app.run(1);${only ? "app.stage.train.visible=false" : ''}`);
  const list = ids && ids !== 'all' ? ids.split(',') : await p.evaluate(`import('./src/places.js').then(m=>m.PLACES.map(q=>q.id))`);
  for (const id of list) { const ms = await p.evaluate(`(async()=>{const t=performance.now();app.stage.scenery.jump('${id}');app.tick(.02);app.renderer.getContext().finish();const e=performance.now()-t;for(let i=0;i<5;i++)app.tick(.02);return Math.round(e)})()`); await p.evaluate('new Promise(r=>requestAnimationFrame(()=>{app.tick(.02);r()}))'); await p.screenshot({ path: `shots/${pre}_${id}.png` }); console.log(id, ms + 'ms'); }
} finally { await b.close(); }
