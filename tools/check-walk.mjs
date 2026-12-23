// G1 が揺れる床で歩けるかを調べる
import { readFileSync } from 'node:fs';
import load from '../vendor/mujoco/mujoco.js';
import { createWorld } from '../src/world.js';
const mj = await load(), g1 = JSON.parse(readFileSync('assets/robot/g1.json')), b = readFileSync('assets/robot/walk.bin'), W = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
for (const [name, cmd] of [['立つ', [0, 0, 0]], ['前へ0.5', [.5, 0, 0]], ['前へ0.3', [.3, 0, 0]], ['後ろへ0.3', [-.3, 0, 0]], ['横へ0.3', [0, .3, 0]], ['回る0.5', [0, 0, .5]], ['回る1', [0, 0, 1]]])
  for (const level of [0, 1, 3]) {
    const w = createWorld(mj, g1, W, { level }); const t0 = performance.now(); let turn = 0, py = 0, n = 0;
    while (n < 500 && !w.fallen) { w.cmd[0] = cmd[0]; w.cmd[1] = cmd[1]; w.cmd[2] = cmd[2]; w.step(); let d = w.yaw - py; py = w.yaw; d -= Math.round(d / 2 / Math.PI) * 2 * Math.PI; turn += d; n++; }
    console.log(`${name} 揺れ${level}: ${w.fallen ? '転倒' : '立っている'} ${(n * .02).toFixed(1)}秒 x=${w.x.toFixed(2)} y=${w.y.toFixed(2)} z=${w.z.toFixed(2)} 回転=${turn.toFixed(2)} 計算${(performance.now() - t0).toFixed(0)}ms`);
    w.data.delete(); w.model.delete();
  }
