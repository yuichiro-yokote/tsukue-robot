// 全身の踊りを最後まで踊りきれるか。使い方：node tools/check-moves.mjs <データのフォルダ> <名前|all> <揺れ,揺れ> <種,種>
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createWorld } from '../src/world.js'; import { readDance } from '../src/dancer.js';
const [dir, only, lv = '0,1', seeds = '1'] = process.argv.slice(2), buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json')), W = buf('assets/robot/walk.bin');
for (const n of fs.readdirSync(dir).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)).filter((n) => only === 'all' || only.split(',').includes(n))) {
  const d = readDance(JSON.parse(fs.readFileSync(`${dir}/${n}.json`)), buf(`${dir}/${n}.bin`)), out = [];
  for (const level of lv.split(',').map(Number)) for (const seed of seeds.split(',').map(Number)) {
    const w = createWorld(mj, g1, W, { level }); w.t = seed * 37; for (let i = 0; i < 100; i++) w.step();
    w.danced = false; w.dancer.start(d, w.x, w.y, w.yaw); let k = 0, worst = 0, sum = 0; const N = d.m.T + 25;
    while (k < N && !w.fallen) { w.step(); k++; worst = Math.max(worst, w.dancer.err); sum += w.dancer.err; }
    const fell = w.fallen; w.stopDance(); let e = 0; while (e < 200 && !w.fallen) { w.step(); e++; }
    out.push(`揺れ${level}種${seed} ${fell ? '転倒' + (k * .02).toFixed(0) + '秒' : w.fallen ? '踊った後に転倒' : '踊りきった'} ずれ平均${(sum / k).toFixed(2)}最大${worst.toFixed(2)}`); w.data.delete(); w.model.delete();
  }
  console.log(n, `${d.sec.toFixed(0)}秒 範囲 前後${d.box.slice(0, 2).map((v) => v.toFixed(1))} 左右${d.box.slice(2).map((v) => v.toFixed(1))}\n   ` + out.join('\n   '));
}
