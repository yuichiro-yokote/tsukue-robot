// Go2 の歩き方の確認。使い方：node tools/check-go2.mjs
import { readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
// src 側の 'three' という名前を vendor へ向ける
const hook = `export const resolve = (s, c, next) => s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : s.startsWith('three/addons/') ? { url: ${JSON.stringify(new URL('../vendor/three/addons/', import.meta.url).href)} + s.slice(13), shortCircuit: true } : next(s, c);`;
register('data:text/javascript,' + encodeURIComponent(hook));
const T = await import('three'), { createGo2 } = await import('../src/go2.js');
const file = (p) => new URL('../' + p, import.meta.url);
const meta = JSON.parse(readFileSync(file('assets/robot/go2.json'))), bin = readFileSync(file('assets/robot/go2-mesh.bin'));
const buffer = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length);
let failed = 0; const judge = (ok, text) => { console.log((ok ? 'OK ' : 'NG ') + text); if (!ok) failed++; };

{ const dog = createGo2(meta, buffer); let tris = 0, draws = 0; dog.root.traverse((o) => { if (o.isMesh) { draws++; const g = o.geometry; tris += (g.index?.count ?? g.attributes.position.count) / 3; } });
  judge(tris <= 17000, `三角形 ${tris}（17000以下）`); judge(statSync(file('assets/robot/go2-mesh.bin')).size <= 300 * 1024, `go2-mesh.bin ${(bin.length / 1024).toFixed(0)}KB（300以下）`); judge(draws <= 16, `描画 ${draws}回（16以下）`); }

const times = [], tip = new T.Vector3(), knee = new T.Vector3();
let outside = 0, nan = 0, deepest = 0, lowKnee = 1, maxTilt = 0;
function frame(dog, dt, s) {
  const t0 = performance.now(); dog.update(dt, s); times.push(performance.now() - t0); dog.root.updateMatrixWorld(true);
  dog.joints.forEach((j, k) => { const b = meta.bodies[k + 1].joint, q = j.rotation[b.axis[0] ? 'x' : 'y']; if (!(q >= b.range[0] - 1e-9 && q <= b.range[1] + 1e-9)) outside++; if (j.matrixWorld.elements.some((e) => !Number.isFinite(e))) nan++; });
  const base = dog.joints[0].parent; if (s.settled) maxTilt = Math.max(maxTilt, Math.acos(Math.min(1, base.matrixWorld.elements[9])));
  return [2, 5, 8, 11].map((k) => { knee.setFromMatrixPosition(dog.joints[k].matrixWorld); lowKnee = Math.min(lowKnee, knee.y); tip.set(-.002, 0, -.213).applyMatrix4(dog.joints[k].matrixWorld); deepest = Math.max(deepest, .022 - tip.y); return { x: tip.x, z: tip.z, bottom: tip.y - .022 }; });
}
// 歩く。接地（足の下が床から5mm以内）が続く間に、触れた場所から動いた距離がすべり
function walk(name, v, w, dt, sway) {
  const dog = createGo2(meta, buffer), s = { x: 0, y: 0, yaw: 0, v, w, mode: 'walk', look: 0, sway: { ax: 0, ay: 0, roll: 0 } };
  const touch = [null, null, null, null]; let slip = 0, steps = 0, reach = 0; deepest = 0;
  for (let t = 0; t < 10; t += dt) {
    s.yaw += w * dt / 2; s.x += v * Math.cos(s.yaw) * dt; s.y += v * Math.sin(s.yaw) * dt; s.yaw += w * dt / 2;
    if (sway) s.sway = sway(t);
    s.settled = true;
    frame(dog, dt, s).forEach((f, i) => { if (f.bottom > .005) { if (touch[i]) steps++; touch[i] = null; } else { touch[i] ??= f; slip = Math.max(slip, Math.hypot(f.x - touch[i].x, f.z - touch[i].z)); } });
    const b = dog.joints[0].parent.position; reach = Math.max(reach, Math.hypot(b.x - s.x, b.y - s.y));
  }
  judge(slip <= .015 && deepest <= .005 && steps >= 40, `${name}（dt ${dt.toFixed(3)}）すべり ${(slip * 100).toFixed(2)}cm、もぐり ${(deepest * 1000).toFixed(1)}mm、歩数 ${steps}`);
}
const strong = (t) => ({ ax: 5 * Math.sin(t * 5.1), ay: 5 * Math.sin(t * 3.3), roll: .02 * Math.sin(t * 2) });
for (const dt of [1 / 60, 1 / 30]) { walk('前進0.5', .5, 0, dt); walk('後退0.2', -.2, 0, dt); walk('回転0.8', 0, .8, dt); walk('前進しながら回転', .4, .8, dt); }
walk('強い揺れで前進しながら回転', .5, .8, 1 / 60, strong);

// 止まる、座る、伏せる と切り替え（途中の切り替え直しも含む）
{ const dog = createGo2(meta, buffer), s = { x: .3, y: -.2, yaw: .7, v: 0, w: 0, mode: 'stand', look: 0, sway: { ax: 0, ay: 0, roll: 0 } }, dt = 1 / 60; deepest = 0; lowKnee = 1;
  const plan = [['stand', 2], ['sit', 3], ['stand', 3], ['lie', 3], ['sit', 3], ['lie', 3], ['walk', 3, .5], ['sit', 2], ['lie', 2], ['sit', .4], ['stand', .3], ['lie', 2], ['walk', 2, .5], ['stand', 2]];
  // 胴の傾きは、座る・伏せるから立ち終わったあとで測る（切り替えは0.9秒）
  let t = 0, still = 0, meshLow = 1; const p = new T.Vector3();
  for (const sway of [() => ({ ax: 0, ay: 0, roll: 0 }), strong, () => ({ ax: -5, ay: -5, roll: 0 }), () => ({ ax: 5, ay: 5, roll: 0 })]) for (const [mode, len, v = 0] of plan) {
    let last;
    for (let u = 0; u < len; u += dt, t += dt) { Object.assign(s, { mode, v, sway: sway(t), look: .6 * Math.sin(t), settled: (mode === 'stand' || mode === 'walk') && u > 1.2 }); s.x += v * Math.cos(s.yaw) * dt; s.y += v * Math.sin(s.yaw) * dt; const f = frame(dog, dt, s);
      if (mode === 'stand' && u > len - .5 && len >= 2 && last) f.forEach((a, i) => { still = Math.max(still, Math.hypot(a.x - last[i].x, a.z - last[i].z, a.bottom - last[i].bottom)); }); last = f; }
    // 落ち着いたところで、形全体が床にもぐっていないか
    if (len >= 2) dog.root.traverse((o) => { if (!o.isMesh) return; for (let i = 0; i < o.geometry.attributes.position.count; i += 1) { o.getVertexPosition(i, p); o.localToWorld(p); meshLow = Math.min(meshLow, p.y); } });
  }
  judge(deepest <= .005, `切り替え中の足のもぐり ${(deepest * 1000).toFixed(1)}mm（5以下）`);
  judge(still < 1e-4, `立ち止まっている間の足の動き ${(still * 1000).toFixed(3)}mm`);
  judge(lowKnee > .015 && meshLow >= -.005, `ひざの一番低い高さ ${(lowKnee * 100).toFixed(1)}cm、形の一番低い点 ${(meshLow * 1000).toFixed(1)}mm（-5以上）`); }

judge(outside === 0, `可動範囲の外に出た関節 ${outside}`); judge(nan === 0, `NaN ${nan}`); judge(maxTilt <= .125, `立っているときの胴の傾き 最大 ${maxTilt.toFixed(3)}rad`);
times.sort((a, b) => a - b); const mean = times.reduce((a, b) => a + b) / times.length, p99 = times[Math.floor(times.length * .99)];
judge(p99 <= .3, `update 平均 ${mean.toFixed(3)}ms、99% ${p99.toFixed(3)}ms、最大 ${times.at(-1).toFixed(2)}ms（99%が0.3以下）`);
process.exit(failed ? 1 : 0);
