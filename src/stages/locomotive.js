// 先頭の蒸気機関車と炭水車。基本形状だけで組む。x=0 が炭水車の後ろ端、+x が進行方向、レールの上面は y=-1.44
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const RAIL = -1.44, CZ = .5, FRONT = 1.9, BACK = -.9, LENGTH = 14.3;
const DR = .75, DY = RAIL + DR, DRIVERS = [7.9, 9.55, 11.2], CRANK = .3, MAIN = 2, CYL = 11.95; // 動輪の半径と中心、クランク半径、主連棒の長さ、シリンダーの後ろ端
const D = new T.Object3D();
const rand = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// 形の置き場。材質ごとにまとめて、描画回数を減らす
const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const cylX = (r, len, x, y, z, n = 32) => new T.CylinderGeometry(r, r, len, n).rotateZ(-Math.PI / 2).translate(x, y, z);
const cylY = (r0, r1, h, x, y, z, n = 24) => new T.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
const cylZ = (r, len, x, y, z, n = 20) => new T.CylinderGeometry(r, r, len, n).rotateX(Math.PI / 2).translate(x, y, z);
const merge = (list) => mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g));

function softCircle() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// いつもこちらを向く煙の粒。濃さは粒ごと
function puffs(n, map, color, glow) {
  const geo = new T.PlaneGeometry(1, 1), alpha = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage); geo.setAttribute('aAlpha', alpha);
  const mat = new T.MeshLambertMaterial({ color, emissive: glow, map, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float aAlpha; varying float vAlpha;\n' + s.vertexShader.replace('#include <project_vertex>', 'vAlpha = aAlpha; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.); mvPosition.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = 'varying float vAlpha;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vAlpha;');
  };
  const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; return { m, alpha };
}

export function createLocomotive() {
  const root = new T.Group(), map = softCircle();
  const black = new T.MeshPhysicalMaterial({ color: 0x1c1e24, metalness: .6, roughness: .4, clearcoat: .5, clearcoatRoughness: .25 });
  const red = new T.MeshStandardMaterial({ color: 0x9c1a16, metalness: .2, roughness: .45 }), gold = new T.MeshStandardMaterial({ color: 0xcaa052, metalness: 1, roughness: .3 });
  const steel = new T.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: .3 }), coal = new T.MeshStandardMaterial({ color: 0x0d0d10, metalness: .35, roughness: .35, flatShading: true });
  const glow = new T.MeshBasicMaterial({ color: new T.Color(0xffb765).multiplyScalar(1.3) }), lamp = new T.MeshBasicMaterial({ color: new T.Color(0xfff0c8).multiplyScalar(3) });
  const bag = new Map(), add = (m, ...g) => { if (!bag.has(m)) bag.set(m, []); bag.get(m).push(...g); };
  const mesh = (geo, mat) => { const m = new T.Mesh(geo, mat); m.receiveShadow = true; root.add(m); return m; };

  // 炭水車
  add(black, box(4.9, 1.75, 2.9, 2.45, .65, CZ), box(4.9, .28, 2.6, 2.45, -.36, CZ), box(5, .1, 3, 2.45, 1.55, CZ));
  for (const z of [CZ - 1.42, CZ + 1.42]) add(black, box(4.3, .28, .08, 2.3, 1.73, z));
  add(gold, box(4.9, .03, .02, 2.45, 1.87, CZ + 1.465), box(4.5, .025, .012, 2.45, 1.38, 1.96), box(4.5, .025, .012, 2.45, .06, 1.96), box(.025, 1.32, .012, .2, .72, 1.96), box(.025, 1.32, .012, 4.7, .72, 1.96));
  add(red, box(4.92, .07, 2.94, 2.45, -.21, CZ));
  for (let i = 0; i < 90; i++) { // 石炭の山
    const u = rand(i), v = rand(i + 100), h = Math.sin(Math.PI * u) * Math.sin(Math.PI * (.15 + v * .7));
    add(coal, new T.IcosahedronGeometry(.2 + rand(i + 200) * .14, 0).rotateX(i).rotateY(i * 2).translate(.45 + u * 3.9, 1.64 + h * .45 * rand(i + 300) + h * .12, CZ - 1.2 + v * 2.4));
  }
  for (const x of [1.35, 3.65]) add(black, box(1.9, .2, .12, x, -.9, 1.76), box(.5, .35, .1, x, -.78, 1.77));

  // 台枠と歩み板
  add(black, box(8.4, .75, 2.1, 9.6, -.33, CZ), box(8.2, .08, 3.0, 9.9, .2, CZ), box(.8, .16, .4, 5.05, -.36, CZ));
  add(steel, box(8.2, .035, .03, 9.9, .235, 2.01)); add(red, box(8.2, .09, .025, 9.9, .15, 2.0));
  // ボイラーと煙室
  add(black, cylX(.95, 5.1, 10.1, 1.25, CZ, 40), cylX(.99, 1.15, 13.15, 1.25, CZ, 40), box(1.3, .55, 1.3, 12.9, .42, CZ));
  for (const x of [7.75, 9, 10.3, 11.55, 12.55]) add(gold, new T.TorusGeometry(.955, .022, 6, 48).rotateY(Math.PI / 2).translate(x, 1.25, CZ));
  add(black, new T.SphereGeometry(.82, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(.25, 1, 1).translate(13.72, 1.25, CZ));
  add(steel, new T.TorusGeometry(.82, .025, 6, 48).rotateY(Math.PI / 2).translate(13.74, 1.25, CZ), cylX(.09, .06, 13.95, 1.25, CZ, 16), box(.03, .06, .6, 13.95, 1.25, CZ));
  // 煙突、蒸気だめ、砂箱、安全弁、汽笛
  add(black, cylY(.24, .29, .9, 13.1, 2.6, CZ), cylY(.32, .27, .16, 13.1, 3.1, CZ)); add(gold, new T.TorusGeometry(.3, .03, 8, 28).rotateX(Math.PI / 2).translate(13.1, 3.17, CZ));
  for (const [x, r] of [[11.55, .42], [9.9, .46]]) add(black, cylY(r, r + .07, .36, x, 2.22, CZ), new T.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .6, 1).translate(x, 2.4, CZ));
  add(gold, new T.TorusGeometry(.465, .022, 6, 32).rotateX(Math.PI / 2).translate(9.9, 2.4, CZ), cylY(.06, .08, .34, 8.25, 2.32, CZ - .15, 12), cylY(.06, .08, .34, 8.25, 2.32, CZ + .15, 12), cylY(.035, .035, .45, 7.85, 2.35, CZ, 10));
  // 手すり
  add(gold, cylX(.025, 6.1, 10.7, 1.5, CZ + 1.08, 8)); for (let i = 0; i < 5; i++) add(gold, box(.04, .04, .16, 7.8 + i * 1.45, 1.5, CZ + 1.01));
  // 運転室
  add(black, box(2.3, 2.3, 2.85, 6.45, 1.15, CZ), box(2.1, .5, 2.4, 6.45, -.2, CZ));
  add(black, new T.CylinderGeometry(1, 1, 2.6, 32, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, .34, 1.5).translate(6.35, 2.3, CZ));
  add(red, box(2.32, .07, 2.87, 6.45, .03, CZ));
  for (const x of [5.95, 6.95]) { add(glow, box(.7, .72, .02, x, 1.62, 1.93)); add(gold, box(.8, .05, .03, x, 2.0, 1.94), box(.8, .05, .03, x, 1.24, 1.94), box(.05, .8, .03, x - .375, 1.62, 1.94), box(.05, .8, .03, x + .375, 1.62, 1.94), box(.03, .72, .02, x, 1.62, 1.945)); }
  add(gold, box(.03, 1.3, .03, 5.36, .85, 1.99), box(.03, 1.3, .03, 7.55, .85, 1.99), box(2.0, .03, .012, 6.45, .8, 1.935));
  add(steel, box(.6, .04, .3, 5.6, -.6, 1.85), box(.6, .04, .3, 5.6, -.95, 1.9));
  // 前照灯、前の台、赤い緩衝梁、連結器
  add(black, cylX(.22, .34, 13.66, 2.42, CZ, 24), box(.2, .2, .2, 13.6, 2.2, CZ), box(.55, .07, 2.5, 13.85, -.2, CZ));
  add(gold, new T.TorusGeometry(.2, .03, 8, 28).rotateY(Math.PI / 2).translate(13.84, 2.42, CZ)); add(lamp, cylX(.18, .03, 13.84, 2.42, CZ, 24));
  add(red, box(.16, .36, 2.95, 14.02, -.42, CZ)); add(steel, box(.25, .14, .2, 14.18, -.44, CZ), box(.35, .14, .2, -.17, -.44, CZ));
  for (const z of [CZ - 1.1, CZ + 1.1]) add(steel, cylX(.07, .14, 14.14, -.4, z, 12), cylX(.14, .05, 14.22, -.4, z, 16));
  for (const z of [CZ - 1, CZ + 1]) add(black, box(.06, .55, .06, 14, -.88, z)); add(black, box(.08, .07, 2.3, 14, -1.15, CZ));
  // シリンダー、蒸気室、滑り棒
  for (const z of [FRONT + .2, BACK - .2]) { add(black, cylX(.22, 1.2, CYL + .6, DY, z, 24), box(.9, .24, .24, CYL + .6, DY + .33, z - .02)); add(steel, cylX(.225, .06, CYL + .03, DY, z, 24), cylX(.225, .06, CYL + 1.17, DY, z, 24)); }
  add(red, box(.9, .04, .012, CYL + .6, DY, 2.322)); add(steel, box(1.0, .04, .08, CYL - .46, DY + .14, 2.13), box(1.0, .04, .08, CYL - .46, DY - .14, 2.13));
  for (const [m, list] of bag) mesh(merge(list), m);

  // 車輪。半径 1 の形を作り、軸ごとに縦横だけ拡大する
  const wheels = [];
  for (const z of [FRONT, BACK]) {
    for (const x of DRIVERS) wheels.push({ x, r: DR, z });
    for (const x of [12.42, 13.38]) wheels.push({ x, r: .42, z });
    wheels.push({ x: 6.3, r: .5, z });
    for (const x of [.8, 1.9, 3.1, 4.2]) wheels.push({ x, r: .43, z });
  }
  const spokes = []; for (let i = 0; i < 12; i++) spokes.push(box(.68, .075, .05, .52, 0, 0).rotateZ((i + .5) * Math.PI / 6));
  const inst = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; root.add(m); return m; };
  const tyres = inst(merge([new T.TorusGeometry(.92, .08, 8, 40), cylZ(.2, .14, 0, 0, 0), ...spokes]), black, wheels.length);
  const rims = inst(new T.TorusGeometry(.83, .032, 6, 40).translate(0, 0, .06), red, wheels.length);
  const edges = inst(merge([new T.TorusGeometry(.975, .016, 6, 40).translate(0, 0, .085), new T.TorusGeometry(.12, .03, 6, 20).translate(0, 0, .08)]), steel, wheels.length);
  const sh = new T.Shape(); sh.absarc(0, 0, .8, Math.PI * .66, Math.PI * 1.34); sh.closePath();
  const weights = inst(new T.ShapeGeometry(sh, 16), black, 3), pins = inst(cylZ(.065, 1, 0, 0, 0, 12), steel, 3);
  tyres.name = 'wheels'; pins.name = 'pins';

  // 連結棒、主連棒、十字頭。原点はピンの位置
  const boss = (r, x, z) => cylZ(r, .06, x, 0, z, 20);
  const moving = (name, parts) => { const g = new T.Group(); g.name = name; for (const [m, list] of parts) { const o = new T.Mesh(merge(list), m); o.receiveShadow = true; g.add(o); } root.add(g); return g; };
  const span = DRIVERS[2] - DRIVERS[0];
  const coupler = moving('coupler', [[steel, [box(span, .13, .045, 0, 0, 0), boss(.12, -span / 2, 0), boss(.12, 0, 0), boss(.12, span / 2, 0)]], [red, [box(span / 2 - .3, .045, .012, -span / 4, 0, .027), box(span / 2 - .3, .045, .012, span / 4, 0, .027)]]]);
  const main = moving('mainRod', [[steel, [box(MAIN, .11, .045, MAIN / 2, 0, 0), boss(.13, 0, 0), boss(.09, MAIN, 0)]], [red, [box(MAIN - .36, .035, .012, MAIN / 2, 0, .027)]]]);
  const cross = moving('crosshead', [[steel, [box(.26, .22, .08, 0, 0, 0), cylX(.04, .85, .5, 0, 0, 10)]]]);

  // 煙と、足元の蒸気
  const smoke = puffs(84, map, 0xaab0bc, 0x30343c), steam = puffs(18, map, 0xf2f2f4, 0x55555c); root.add(smoke.m, steam.m);
  const halo = new T.Sprite(new T.SpriteMaterial({ map, color: 0xffd9a0, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false })); halo.position.set(13.95, 2.42, CZ); halo.scale.set(1.1, 1.1, 1); root.add(halo);

  const put = (m, i, x, y, z, a, sx, sy, sz) => { D.position.set(x, y, z); D.rotation.set(0, 0, a); D.scale.set(sx, sy, sz); D.updateMatrix(); m.setMatrixAt(i, D.matrix); };
  // 粒は生まれてからの時間だけで位置が決まる。濃淡は生まれたときの動輪の角度で、1回転に4回
  function drift(p, life, clock, dist, speed, sway, x0, y0, z0, back, rise, spread, s0, s1, a0) {
    const n = p.alpha.count;
    for (let i = 0; i < n; i++) {
      const age = (clock + i * life / n) % life, k = age / life, beat = .5 + .5 * Math.cos(4 * (dist - speed * age) / DR), size = s0 + (s1 - s0) * Math.sqrt(k) + beat * .2 * s0;
      put(p.m, i, x0 - speed * back * age + (rand(i) - .5) * .25, y0 + rise * Math.sqrt(k) + (rand(i + 40) - .5) * spread * k, z0 + (rand(i + 80) - .5) * spread * k + sway * age * .15, 0, size, size, 1);
      p.alpha.array[i] = a0 * (.45 + .55 * beat) * Math.min(1, age * 14) * (1 - k) ** 1.3;
    }
    p.m.instanceMatrix.needsUpdate = true; p.alpha.needsUpdate = true;
  }
  let dist = 0, clock = 0;
  function update(dt, speed = 0, t = 0, sway) {
    dist += speed * dt; clock += dt;
    wheels.forEach(spin); tyres.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = edges.instanceMatrix.needsUpdate = true;
    const a = -dist / DR, c = Math.cos(a) * CRANK, s = Math.sin(a) * CRANK;
    for (let i = 0; i < 3; i++) { put(weights, i, DRIVERS[i], DY, FRONT + .07, a, DR, DR, 1); const len = i === 1 ? .2 : .12; put(pins, i, DRIVERS[i] + c, DY + s, FRONT + .06 + len / 2, 0, 1, 1, len); }
    weights.instanceMatrix.needsUpdate = pins.instanceMatrix.needsUpdate = true;
    coupler.position.set((DRIVERS[0] + DRIVERS[2]) / 2 + c, DY + s, 2.05);
    main.position.set(DRIVERS[1] + c, DY + s, 2.13); main.rotation.z = -Math.asin(s / MAIN);
    cross.position.set(DRIVERS[1] + c + Math.sqrt(MAIN * MAIN - s * s), DY, 2.13);
    const ay = sway?.ay ?? 0;
    drift(smoke, 2.8, clock, dist, speed, ay, 13.1, 3.35, CZ, .85, 1.15, 1.6, .55, 2.5, .8);
    drift(steam, .5, clock, dist, speed, ay, CYL + 1.0, DY - .28, 2.38, .45, .25, .3, .2, .8, .55);
  }
  function spin(w, i) { const a = -dist / w.r, y = RAIL + w.r; put(tyres, i, w.x, y, w.z, a, w.r, w.r, 1); put(rims, i, w.x, y, w.z, a, w.r, w.r, 1); put(edges, i, w.x, y, w.z, a, w.r, w.r, 1); }
  update(0, 0);
  return { root, length: LENGTH, update };
}
