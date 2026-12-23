// その場で回る速さと、しぐさの姿勢ごとの「流れ」を測る。使い方：node tools/check-turn.mjs [turn|pose]（分けて同時に走らせると早い）
import { readFileSync } from 'node:fs';
import load from '../vendor/mujoco/mujoco.js'; import { createWorld, JOINTS } from '../src/world.js'; import { createBrain } from '../src/brain.js';
const mj = await load(), g1 = JSON.parse(readFileSync('assets/robot/g1.json')), file = readFileSync('assets/robot/walk.bin'), weights = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
const w = createWorld(mj, g1, weights, { level: 1 });
const only = process.argv[2];
if (only !== 'pose') for (const level of [1, 2]) for (const rate of [.3, .5, .7, 1]) { let falls = 0, turned = 0, drift = 0; for (let k = 0; k < 8; k++) { w.level = level; w.reset(0, 0, 0); w.t = k * 7.3; let prev = 0, sum = 0; for (let n = 0; n < 400 && !w.fallen; n++) { w.cmd[2] = k % 2 ? rate : -rate; w.step(); const d = w.yaw - prev; sum += d - Math.round(d / 2 / Math.PI) * 2 * Math.PI; prev = w.yaw; } falls += w.fallen; turned += Math.abs(sum) / 8 / 8; drift += Math.hypot(w.x, w.y) / 8; } console.log(`揺れ${level} 旋回の指令${rate}: 転倒${falls}/8 実際${turned.toFixed(2)}rad/s 8秒のずれ${drift.toFixed(2)}m`); }
const { poses } = createBrain(w); w.level = 1;
if (only !== 'turn') for (const [name, f] of Object.entries({ なし: () => ({}), ...poses })) { let x = 0, y = 0, falls = 0; for (let k = 0; k < 4; k++) { w.reset(0, 0, 0); w.t = k * 7.3; for (let n = 0; n < 300 && !w.fallen; n++) { const p = f(n * .02); JOINTS.forEach((j, i) => { if (j in p) { w.pose[i] = p[j]; w.poseW[i] = Math.min(1, n / 40); } }); w.step(); } x += w.x / 4; y += w.y / 4; falls += w.fallen; } console.log(`${name}: 6秒で前へ${x.toFixed(2)}m 左へ${y.toFixed(2)}m 転倒${falls}/4`); }
