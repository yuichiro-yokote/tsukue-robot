// 物理の確認：置いた物が静止しているか、強く押し付けても机を抜けないか、引き出しが範囲内で動くか
import load from '../vendor/mujoco/mujoco.js';
import { createSim } from '../src/sim.js';
import { DESK } from '../src/spec.js';
const sim = await createSim(load); let bad = 0;
const ok = (c, m) => { console.log(c ? 'OK ' : 'NG ', m); if (!c) bad++; };
const loose = sim.bodies.filter((b) => !b.drawer), sec = (s) => sim.step(Math.round(s * Math.sqrt(sim.S) / 0.002));
const before = Object.fromEntries(loose.map((b) => [b.name, sim.pos(b.name)]));
let t = performance.now(); sec(4); console.log('4秒ぶんの計算', (performance.now() - t).toFixed(0), 'ms / 接触', sim.data.ncon);
for (const b of loose) { const p = sim.pos(b.name), q = before[b.name], d = Math.hypot(...p.map((v, i) => v - q[i])) * 1000; ok(d < 3, `${b.name} 静止（ずれ ${d.toFixed(2)} mm）`); }
for (const b of loose.filter((b) => b.pos[2] > DESK.h - 0.001)) {       // 机の下へ向けて1秒押し付ける
  const p = sim.com(b.name); sim.grab(b.name, [p[0], p[1], DESK.h - 0.3]); sec(1);
  const z = sim.pos(b.name)[2]; sim.release(); ok(z > DESK.h - 0.004, `${b.name} 机を抜けない（z ${(z * 1000).toFixed(1)} mm）`); sim.reset();
}
for (const b of sim.bodies.filter((b) => b.drawer)) {
  sim.grab(b.name, [0, 0, 0.6]); sim.moveGrab([0, -1, 0.6]); sec(1.5);
  const o = sim.data.qpos[b.qadr] / sim.S; ok(Math.abs(o - b.drawer.travel) < 0.01, `${b.name} 開く（${(o * 1000).toFixed(0)} mm）`);
  if (b.name === 'drawer_wide') ok(['marble_4', 'marble_5', 'marble_6'].every((m) => { const z = sim.pos(m)[2]; return z > 0.55 && z < 0.68; }), '中のビー玉が引き出しに残る');
  sim.moveGrab([0, 1, 0.6]); sec(1.5); const c = sim.data.qpos[b.qadr] / sim.S; ok(Math.abs(c) < 0.01, `${b.name} 閉まる（${(c * 1000).toFixed(1)} mm）`); sim.release();
}
{ const p = sim.com('eraser'); sim.grab('eraser', p); sim.moveGrab([-0.2, 0, 0.85]); sec(1.5); const q = sim.com('eraser'); ok(Math.hypot(q[0] + 0.2, q[1], q[2] - 0.85) < 0.02, `消しゴムを持ち上げて運べる（${q.map((v) => v.toFixed(3))}）`); }
console.log(bad ? `失敗 ${bad} 件` : 'すべて成功'); process.exit(bad ? 1 : 0);
