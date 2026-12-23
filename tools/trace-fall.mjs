// 転ぶ直前の約5秒を、位置・向き・指令・触れている家具つきで出す。使い方：node tools/trace-fall.mjs <揺れ> <乱数の種>
import { readFileSync } from 'node:fs';
import load from '../vendor/mujoco/mujoco.js';
import { createWorld } from '../src/world.js'; import { createBrain } from '../src/brain.js'; import { solids, AISLE } from '../src/stages/train-layout.js';
const mj = await load(), g1 = JSON.parse(readFileSync('assets/robot/g1.json')), file = readFileSync('assets/robot/walk.bin'), weights = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
let seed = +(process.argv[3] ?? 7); const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const w = createWorld(mj, g1, weights, { level: +(process.argv[2] ?? 1), solids }); w.reset(1.4, AISLE, 0);
const brain = createBrain(w, { random }), lines = [], geom = (id) => mj.mj_id2name(w.model, 5, id);
for (let n = 0; n < 6000 && !w.fallen; n++) {
  brain.step(.02); w.step(); if (n % 10) continue;
  const touching = new Set(), list = w.data.contact, count = w.data.ncon;
  for (let i = 0; i < count; i++) { const c = list.get(i), a = geom(c.geom1), b = geom(c.geom2); if (a !== 'floor' && b !== 'floor') touching.add(`${a}|${b}`); }
  lines.push(`${(n * .02).toFixed(1)} ${brain.state} x${w.x.toFixed(2)} y${w.y.toFixed(2)} 向き${w.yaw.toFixed(2)} 傾き${w.up.toFixed(2)} 指令[${[...w.cmd].map((v) => v.toFixed(2))}] ${[...touching].join(' ')}`);
}
console.log(w.fallen ? lines.slice(-26).join('\n') : '2分間転ばなかった');
