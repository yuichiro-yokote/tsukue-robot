// 後ろに続く閉じた客車。x=0 が前の端で -x に伸びる。色と車輪の作りは train.js に合わせる
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const LENGTH = 11.2, MID = -LENGTH / 2, L = LENGTH - .3, WINDOWS = 7, STEP = 1.48;
const WHEELS = [-1, -2.45, -8.75, -10.2];
const D = new T.Object3D();
const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const merge = (list) => mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g));

export function createCoach({ windowsLit = true } = {}) {
  const root = new T.Group();
  const maroon = new T.MeshPhysicalMaterial({ color: 0x4d1016, roughness: .6, metalness: .1, clearcoat: .35, clearcoatRoughness: .4 }), gold = new T.MeshStandardMaterial({ color: 0xcaa052, metalness: 1, roughness: .3 }), iron = new T.MeshStandardMaterial({ color: 0x15161a, metalness: .7, roughness: .55 });
  const steel = new T.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: .3 }), shade = new T.MeshBasicMaterial({ color: 0x2a150c });
  const pane = new T.MeshStandardMaterial({ color: windowsLit ? 0x6a4526 : 0x0c1018, emissive: 0xffa449, emissiveIntensity: windowsLit ? 1 : 0, roughness: .25, metalness: .2 });
  const bag = new Map(), add = (m, ...g) => { if (!bag.has(m)) bag.set(m, []); bag.get(m).push(...g); };

  // 車体と屋根。高さは train.js の客車にそろえる
  add(maroon, box(L, .34, 3.6, MID, -.17, .5), box(L - .06, 2.34, 3.56, MID, 1.17, .5), box(L, .34, 3.62, MID, 2.5, .5));
  add(gold, box(L, .02, .012, MID, -.03, 2.315), box(L, .012, .012, MID, -.27, 2.315), box(L, .016, .012, MID, 2.36, 2.318), box(L, .012, .012, MID, 2.64, 2.318));
  add(gold, box(L, .035, .012, MID, .78, 2.286), box(L, .014, .012, MID, .66, 2.286));                                   // 窓の下の帯
  add(iron, box(L - .1, .12, 3.1, MID, 2.73, .5), box(L - .3, .07, 2.3, MID, 2.815, .5));
  for (let i = 0; i < 6; i++) add(iron, box(.5, .05, .42, -1.3 - i * 1.72, 2.875, .5));                                 // 通風器
  for (const x of [-.3, -LENGTH + .3]) add(gold, box(.016, 2.3, .012, x, 1.17, 2.286));

  // 窓。中の灯りの前に、乗客の頭と肩の影を置く
  const shoulders = new T.Shape(); shoulders.moveTo(-.22, 0); shoulders.quadraticCurveTo(-.2, .24, -.06, .26); shoulders.lineTo(.06, .26); shoulders.quadraticCurveTo(.2, .24, .22, 0); shoulders.closePath();
  const first = MID - STEP * (WINDOWS - 1) / 2;
  for (let i = 0; i < WINDOWS; i++) {
    const x = first + i * STEP;
    add(pane, box(.98, 1.02, .012, x, 1.46, 2.284));
    add(gold, box(1.08, .045, .02, x, 1.99, 2.3), box(1.08, .06, .03, x, .93, 2.305), box(.045, 1.06, .02, x - .515, 1.46, 2.3), box(.045, 1.06, .02, x + .515, 1.46, 2.3));
    add(maroon, box(.98, .035, .014, x, 1.76, 2.297));
    for (const [j, dx, s] of [[0, -.2, 1], [2, .22, .88], [3, .04, 1.05], [5, -.18, .92], [6, .2, 1]]) if (j === i) add(shade, new T.ShapeGeometry(shoulders, 8).scale(s, s, 1).translate(x + dx, .96, 2.292), new T.CircleGeometry(.115 * s, 20).translate(x + dx, .96 + .36 * s, 2.292));
  }
  // 床下機器、幌、連結器
  for (const x of [-1.72, -9.48]) add(iron, box(2.2, .24, .16, x, -.62, 1.76));
  add(iron, box(L - .6, .16, .5, MID, -.42, 1.5), box(1.7, .46, .7, -4.7, -.66, 1.5), box(1.1, .36, .6, -6.7, -.62, 1.55), new T.CylinderGeometry(.2, .2, 1.5, 20).rotateZ(Math.PI / 2).translate(-6.7, -.95, 1.3));
  for (const [x, out] of [[-.075, 1], [-LENGTH + .075, -1]]) {
    add(iron, box(.15, 2.2, 1.3, x, 1.12, .5));
    for (let k = 0; k < 3; k++) add(iron, box(.03, 2.3, 1.4, x - .05 + k * .05, 1.14, .5));
    add(steel, box(.45, .14, .2, x + out * .2, -.44, .5));
  }
  for (const [m, list] of bag) { const o = new T.Mesh(merge(list), m); o.receiveShadow = true; root.add(o); }

  // 車輪（train.js と同じ作り）
  const inst = (geo, mat) => { const m = new T.InstancedMesh(geo, mat, WHEELS.length); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; root.add(m); return m; };
  const spokes = []; for (let k = 0; k < 6; k++) spokes.push(box(.05, .74, .04, 0, 0, 0).rotateZ(k * Math.PI / 6).translate(0, 0, .06));
  const parts = [inst(new T.CylinderGeometry(.46, .46, .12, 40).rotateX(Math.PI / 2), iron), inst(new T.TorusGeometry(.4, .035, 8, 40).translate(0, 0, .06), steel), inst(merge(spokes), maroon)];
  let dist = 0;
  function update(dt, speed = 0, night = .35) {
    dist += speed * dt;
    for (let i = 0; i < WHEELS.length; i++) { D.position.set(WHEELS[i], -.98, 1.9); D.rotation.set(0, 0, -dist / .46); D.updateMatrix(); for (const p of parts) p.setMatrixAt(i, D.matrix); }
    for (const p of parts) p.instanceMatrix.needsUpdate = true;
    if (windowsLit) pane.emissiveIntensity = .45 + 1.1 * night;
  }
  update(0, 0);
  return { root, length: LENGTH, update };
}
