// 立っている乗客が、物理計算の上で暮らせるか。使い方：node tools/check-crowd.mjs <分> <揺れ> <種> [brake] [踊り]
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createCrowd } from '../src/crowd-sim.js'; import { guests, solids } from '../src/stages/train-layout.js'; import { DANCES } from '../src/dance.js'; import { readDance } from '../src/dancer.js';
const buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, [min = '1', lv = '1', sd = '7', brake = '', id = ''] = process.argv.slice(2);
let r = +sd * 7919; const random = () => (r = (r * 16807) % 2147483647) / 2147483647, mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json'));
const list = guests.filter((g) => g.pose === 'stand' && g.act !== 'child'), c = createCrowd(mj, g1, buf('assets/robot/walk.bin'), { guests: list, solids, random, level: +lv });
const me = { t: +sd * 31, level: +lv, brakeAt: -99, x: 3, y: -1.98, fallen: false, frame: null, round: 1 }, log = [], seen = {}; let started = 0, m = null, stag = 0; const T = min * 3000, t0 = performance.now();
if (id) { const d = DANCES.find((q) => q.id === id), n = `assets/dance/${d.file}`; m = readDance(JSON.parse(fs.readFileSync(n + '.json')), buf(n + '.bin')); }
for (let i = 0; i < T; i++) {
  if (brake && i % 1000 === 500) me.brakeAt = me.t; if (m && i === 100) c.dance({ data: m, box: DANCES.find((q) => q.id === id).box });
  if (m && !started && i > 200 && c.ready) { started = i; log.push(`踊り開始${(i * .02).toFixed(0)}秒 ${c.crew.map((p) => p.state)}`); } if (started) { me.frame = i - started - 25; if (me.frame > m.m.T + 15) { log.push(`踊り終わり ${c.crew.map((p) => p.state)}`); me.frame = null; c.endDance(); m = null; started = 0; } }
  c.step(me); me.t += .02; for (const e of c.events) if (e.type === 'fall') log.push(`${(i * .02).toFixed(0)}秒 ${list[e.i].act}${e.i} 転倒(${e.x.toFixed(1)},${e.y.toFixed(1)})`); for (const p of c.people) { seen[p.state] = (seen[p.state] ?? 0) + 1; if (me.t - me.brakeAt < 2.5) stag = Math.max(stag, Math.hypot(...p.w.data.qvel.subarray(0, 2))); }
}
console.log(`揺れ${lv}種${sd}${brake ? ' 急ブレーキ' : ''} 転倒${c.people.map((p) => p.falls)} 1歩${((performance.now() - t0) / T).toFixed(2)}ms ブレーキ中の最大速度${stag.toFixed(2)} 過ごし方${Object.entries(seen).map(([k, v]) => k + Math.round(v / T / c.people.length * 100) + '%')}\n   ${log.join('\n   ')}`);
