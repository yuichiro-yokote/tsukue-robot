// 画面の操作を、本物のマウス・指・キーで確かめる。使い方：node tools/check-ui.mjs [pc|phone] [URL か -] [a|b|c：一部だけ。分けて同時に走らせると早い]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import pp from 'puppeteer-core';
const phone = process.argv[2] === 'phone', root = process.cwd(), base = process.argv[3] === '-' ? undefined : process.argv[3], part = process.argv[4] ?? 'abc', mt = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mt[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r)); const name = phone ? 'phone' : 'pc', wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const ok = (label, v, info = '') => { if (!v) bad++; console.log(v ? '合格' : '不合格', name, label, info); };
const b = await pp.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('requestfailed', (r) => errors.push('失敗 ' + r.url()));
  const [w, h] = phone ? [390, 844] : [1280, 720]; await p.setViewport({ width: w, height: h, deviceScaleFactor: phone ? 3 : 1, isMobile: phone, hasTouch: phone });
  const t0 = Date.now(); await p.goto(base ?? `http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.app', { timeout: 60000 }); ok('開いて動き出す', true, `${((Date.now() - t0) / 1000).toFixed(1)}秒`);
  const get = (s) => p.evaluate(s), tap = (x, y) => phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y), shot = (n) => p.screenshot({ path: `shots/ui_${name}_${n}.png` });
  const fps = await get(`new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;const d=performance.now()-t;d<3000?requestAnimationFrame(f):r(n/d*1000)};f()})`); ok('なめらかさ', fps > 30, `毎秒${fps.toFixed(0)}コマ`); await shot('1');
  if (part.includes('a')) {
  // ガラスをたたく
  await tap(w / 2, h * .25); await wait(300); ok('ガラスをたたくと、こちらを見る', ['notice', 'greet', 'turn', 'wave', 'salute'].includes(await get('app.brain.state')), await get('app.brain.state'));
  await wait(3500);
  // 床を指す。0.8m離れた通路を、画面の座標に直して押す
  const [fx, fy, gx] = await get(`(()=>{const d=app.world.x>2.8?-.55:.55,v=new app.T.Vector3(app.world.x+d,0,1.5).project(app.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,app.world.x+d]})()`);
  await tap(fx, fy); await wait(200); ok('床を指すと、行き先になる', Math.abs(await get('app.brain.spot?.x??99') - gx) < .15, await get('app.brain.state')); await shot('2');
  // 揺れのつまみを、実際に引いて動かす
  const r = await get(`(()=>{const b=document.querySelector('#sway').getBoundingClientRect();return [b.left,b.top+b.height/2,b.width]})()`), at = (v) => r[0] + 17 + (r[2] - 34) * v / 6;
  if (phone) { await p.touchscreen.touchStart(at(1), r[1]); for (let v = 1; v <= 6; v += .5) await p.touchscreen.touchMove(at(v), r[1]); await p.touchscreen.touchEnd(); } else { await p.mouse.move(at(1), r[1]); await p.mouse.down(); await p.mouse.move(at(6), r[1], { steps: 12 }); await p.mouse.up(); }
  ok('つまみで揺れが変わる', await get('app.world.level') >= 5.5, `${await get('app.world.level')} ${await get('document.querySelector("#swayWord").value')}`);
  const seen = {}; let shots = 0; for (let i = 0; i < 160 && !(seen.fallen && seen.rising && seen.up); i++) { const s = await get('({f:app.world.fallen,r:app.world.rising})'); if (s.f && !seen.fallen) { seen.fallen = true; await shot('3'); } if (s.r && seen.fallen && !seen.rising) { seen.rising = true; await wait(900); await shot('4'); } if (seen.rising && !s.f && !s.r) seen.up = true; await wait(150); }
  ok('いちばん強い揺れで転ぶ', !!seen.fallen); ok('自分で起き上がる', !!seen.up);
  await tap(at(0), r[1]); await wait(200); ok('つまみを左端へ戻せる', await get('app.world.level') <= .5, await get('document.querySelector("#swayWord").value')); await wait(4000);
  }
  const press = async (sel) => { const q = await get(`(()=>{const b=document.querySelector('${sel}').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,b.width,b.height]})()`); await tap(q[0], q[1]); return q; };
  if (part.includes('b')) {
  // 時間、音、説明
  const hq = await press('#hours label:nth-of-type(3) span'); await wait(4500); ok('時間を朝にできる', Math.abs(await get('app.stage.phase') - 2) < .2, (await get('app.stage.phase')).toFixed(2)); if (phone) ok('時間の押せる大きさ', hq[2] >= 32 && hq[3] >= 32, `${hq[2].toFixed(0)}x${hq[3].toFixed(0)}`);
  await press('#sound'); await wait(300); ok('音の入切', await get('document.querySelector("#sound").textContent') === '音を消す');
  await press('#about'); await wait(300); ok('説明が開く', await get('document.querySelector("#ticket").open')); await shot('5'); await p.keyboard.press('Escape'); await wait(200); ok('説明が閉じる', !(await get('document.querySelector("#ticket").open')));
  // 行き先を選ぶと、トンネルを抜けてその土地に着く
  await press('#where'); await wait(300); ok('行き先の一覧が開く', await get('document.querySelector("#board").open')); await shot('6');
  const plate = await press('#places [data-place=sea]'); await wait(300); ok('選ぶと一覧が閉じる', !(await get('document.querySelector("#board").open')) && await get('document.querySelector("#here").textContent') === '海辺'); if (phone) ok('行き先の押せる大きさ', plate[3] >= 44, `${plate[2].toFixed(0)}x${plate[3].toFixed(0)}`);
  let dark = false; for (let i = 0; i < 100 && !(dark && !(await get('app.stage.scenery.inTunnel'))); i++) { if (!dark && await get('app.stage.scenery.now.inside') > .9) { dark = true; await shot('7'); } await wait(200); }
  ok('トンネルを抜けて着く', dark && await get('app.stage.scenery.place.id') === 'sea', await get('app.stage.scenery.place.id')); await shot('8');
  }
  if (part.includes('c')) {
  // 急ブレーキと、物理計算の乗客
  await press('#play'); await wait(300); ok('遊ぶの一覧が開く', await get('document.querySelector("#games").open')); await shot('12'); await press('#brake'); await wait(200); ok('急ブレーキがかかる', await get('app.world.t - app.world.brakeAt') < 3); ok('乗客が物理計算で動く', await get('app.crowd.on')); await wait(1900); await shot('11'); await wait(4000);
  // Go2を動かす
  await press('#play'); await wait(300); await press('#drive'); await wait(300); const dog = await get('app.pet.x'); await get('app.pet.goTo(app.pet.x + (app.pet.x > 7 ? -1.2 : 1.2), -2.2)'); await wait(3500); ok('Go2を動かせる', Math.abs(await get('app.pet.x') - dog) > .6); await shot('13'); await press('#play'); await wait(300); await press('#drive'); await wait(300); ok('車掌の操作に戻る', !(await get('app.pet.driven')));
  await press('#play'); await wait(300); await press('#diary'); await wait(300); ok('日誌に急ブレーキが載る', (await get('document.querySelector("#logList").textContent')).includes('急ブレーキ')); await shot('14'); await get('document.querySelector("#log").close()');
  // 踊る
  await press('#dance'); await wait(300); ok('踊りの一覧が開く', await get('document.querySelector("#hall").open')); await press('#dances [data-dance=shuffle]'); await wait(300);
  let hall = false; const from = await get('app.brain.t'); for (let i = 0; i < 420 && !(hall = await get('!!app.brain.dancing && app.brain.dancing.beat > 4 && app.stage.ballroom.level > .8')) && await get('app.brain.t') - from < 45; i++) await wait(200); ok('広間の前で踊る', hall, await get('app.brain.state')); ok('曲が鳴っている', await get('app.sound.playing?.id') === 'shuffle'); await shot('10');
  await press('#dance'); await wait(700); ok('踊りをやめられる', !(await get('app.brain.dancing')) && await get('document.querySelector("#dance").textContent') === '踊る');
  }
  if (part.includes('b')) {
  // 引く
  const z0 = await get('app.view.zoom'); if (phone) { const a = await p.touchscreen.touchStart(80, 300), c = await p.touchscreen.touchStart(310, 300); for (let i = 1; i <= 8; i++) { await a.move(80 + i * 12, 300); await c.move(310 - i * 12, 300); } await a.end(); await c.end(); } else { await p.mouse.move(w / 2, h * .3); for (let i = 0; i < 14; i++) await p.mouse.wheel({ deltaY: 100 }); }
  await wait(1500); ok('引いて見られる', await get('app.view.zoom') > z0 * 1.5, `${z0.toFixed(1)}から${(await get('app.view.zoom')).toFixed(1)}`); await shot('9');
  if (!phone) { const x0 = await get('[app.world.x,app.world.y]'); await p.keyboard.down('ArrowUp'); await wait(300); ok('キーで歩かせられる', !!(await get('app.brain.manual'))); await wait(1700); await p.keyboard.up('ArrowUp'); const x1 = await get('[app.world.x,app.world.y]'); ok('キーで実際に進む', Math.hypot(x1[0] - x0[0], x1[1] - x0[1]) > .3, `${Math.hypot(x1[0] - x0[0], x1[1] - x0[1]).toFixed(2)}m`); }
  }
  ok('横にはみ出さない', await get('document.documentElement.scrollWidth<=innerWidth')); ok('エラーがない', !errors.length, errors.slice(0, 3).join(' / '));
} finally { await b.close(); srv.close(); } process.exit(bad ? 1 : 0);
