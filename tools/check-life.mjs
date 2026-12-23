// 客車の中で、ロボットが自分で暮らせるか（何分歩いて何回転ぶか）を調べる
import { readFileSync } from 'node:fs';
import load from '../vendor/mujoco/mujoco.js';
import { createWorld } from '../src/world.js'; import { createBrain } from '../src/brain.js'; import { solids, AISLE } from '../src/stages/train-layout.js';
const mj = await load(), g1 = JSON.parse(readFileSync('assets/robot/g1.json')), b = readFileSync('assets/robot/walk.bin'), W = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
// 使い方：node tools/check-life.mjs <分> <揺れ> <乱数の種>。強さごとに分けて同時に走らせると早い
const min = +(process.argv[2] ?? 2), levels = process.argv[3] ? [+process.argv[3]] : [0, 1, 2, 3];
for (const level of levels) {
  let seed = +(process.argv[4] ?? 7), hist = []; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const w = createWorld(mj, g1, W, { level, solids }); w.reset(1.4, AISLE, 0); const br = createBrain(w, { random }); let falls = 0; const seen = {}, log = []; let last = '';
  for (let n = 0; n < min * 3000; n++) { br.step(.02); if (n % 10 === 0) { hist.push(`${br.state}:${[...w.cmd].map((v) => v.toFixed(1))}`); hist = hist.slice(-9); } if (br.state !== last) { seen[last = br.state] = (seen[br.state] ?? 0) + 1; if (last === 'fallen') { falls++; log.push(`${(n * .02).toFixed(0)}秒 (${w.x.toFixed(1)}, ${w.y.toFixed(1)}) 直前 ${hist[1]}  ${hist[4]}`); w.reset(w.x, AISLE, 0); br.state = 'idle'; br.until = br.t + 1; } } w.step(); }
  console.log(`揺れ${level}: ${min}分で転倒${falls}回 ${'\n  ' + log.join('\n  ')}`, JSON.stringify(seen)); w.data.delete(); w.model.delete();
}
