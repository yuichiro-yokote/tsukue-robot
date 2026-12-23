// 車内の犬の Go2。物理計算はせず、足の位置から関節角を逆算する演出。
// setPose は胴の位置・向きと12の関節角を受け取って描くだけ。update が歩き方を作って setPose を呼ぶ。
// 引数の座標は world.js と同じ（x 進行方向、y は窓側が正、z が上）。角は FL, FR, RL, RR の順に（股の開き、もも、すね）
import * as T from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const paint = (color, o = {}) => new T.MeshPhysicalMaterial({ color, metalness: .25, roughness: .42, clearcoat: .7, clearcoatRoughness: .22, ...o });

const L1 = .213, L2 = Math.hypot(.002, .213), DELTA = Math.atan2(.002, .213), R = .022; // ももとすねの長さ、足先の丸み
const HIPX = .1934, HIPY = .0465, SIDE = .0955, FOOTY = HIPY + SIDE;
// 姿勢ごとの 胴の高さ、前後の傾き（負が鼻を上げる）、前足と後足の前後のずれ、左右の開き足し
const POSE = { stand: { z: .3, pitch: 0, front: 0, rear: 0, wide: 0 }, sit: { z: .236, pitch: -.55, front: 0, rear: 0, wide: .012 }, lie: { z: .135, pitch: 0, front: 0, rear: 0, wide: .04 } };
const PERIOD = .44, SWING = .42, LIFT = .045;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (k) => k * k * (3 - 2 * k), near = (x, to, step) => x + clamp(to - x, -step, step);

// 股の付け根から見た足先の位置 (x, y, z) へ届く3つの角
function solve(px, py, pz, side, range, q, o) {
  const d = side * SIDE, z = -Math.sqrt(Math.max(1e-6, py * py + pz * pz - d * d));
  const c = clamp((px * px + z * z - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1), k = -Math.acos(c);
  q[o] = Math.atan2(pz, py) - Math.atan2(z, d);
  q[o + 1] = Math.atan2(-px, -z) - Math.atan2(L2 * Math.sin(k), L1 + L2 * Math.cos(k));
  q[o + 2] = k - DELTA;
  for (let j = 0; j < 3; j++) q[o + j] = clamp(q[o + j], range[o + j][0], range[o + j][1]);
}

// 胴の前寄りに巻く赤い革の首輪と真鍮の鈴。帯の形は胴を輪切りにした外周から作る
function collar(geos, x0, width) {
  const pts = [], v = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  for (const g of geos) { const p = g.attributes.position; for (let t = 0; t < p.count; t += 3) { v.forEach((a, k) => a.fromBufferAttribute(p, t + k));
    for (const x of [x0 - width / 2, x0, x0 + width / 2]) for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if ((a.x - x) * (b.x - x) < 0) { const s = (x - a.x) / (b.x - a.x); pts.push([a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s]); } } } }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && cross(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half([...pts].reverse())];
  const curve = new T.CatmullRomCurve3(hull.map(([y, z]) => new T.Vector3(x0, y, z)), true, 'catmullrom', .1), N = 64, ring = curve.getSpacedPoints(N);
  const mid = ring.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(ring.length);
  const section = [[-width / 2, .001], [-width / 2, .006], [-width / 4, .008], [width / 4, .008], [width / 2, .006], [width / 2, .001]], P = [], I = [], M = section.length;
  for (const p of ring) { const n = p.clone().sub(mid).setX(0).normalize(); for (const [dx, h] of section) P.push(p.x + dx, p.y + n.y * h, p.z + n.z * h); }
  for (let i = 0; i < N; i++) for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = a + M; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const band = new T.BufferGeometry(); band.setAttribute('position', new T.Float32BufferAttribute(P, 3)); band.setIndex(I);
  const low = Math.min(...pts.filter((p) => Math.abs(p[0]) < .03).map((p) => p[1]));
  const at = (g, x, z) => g.translate(x0 + x, 0, low + z + .02);
  const bell = [at(new T.TorusGeometry(.007, .002, 6, 12).rotateY(Math.PI / 2), .004, -.01), at(new T.SphereGeometry(.019, 16, 12), .006, -.031), at(new T.TorusGeometry(.0185, .0022, 6, 20), .006, -.035), at(new T.SphereGeometry(.0055, 8, 6), .006, -.05)];
  return { band: toCreasedNormals(band, 1), bell };
}

export function createGo2(meta, buffer) {
  const M = { cloth: paint(0x24407f, { metalness: 0, roughness: .75, clearcoat: 0, side: T.DoubleSide }), gray: paint(0x4a4f59), black: paint(0x131418, { roughness: .26, clearcoat: 1 }), metal: paint(0xbfc3ca, { metalness: .85, roughness: .34 }), white: paint(0xdfe0e2, { metalness: .5 }),
    leather: new T.MeshPhysicalMaterial({ color: 0x8e1f18, roughness: .5, clearcoat: .3, side: T.DoubleSide }), brass: new T.MeshStandardMaterial({ color: 0xc79a45, metalness: 1, roughness: .3 }) };
  const root = new T.Group(), holder = new T.Group(); holder.rotation.x = -Math.PI / 2; root.add(holder); // z が上の座標から y が上の座標へ
  const bones = [], rest = [];
  meta.bodies.forEach((b, i) => { const o = bones[i] = new T.Bone(); o.name = b.name; o.position.fromArray(b.pos); (b.parent < 0 ? holder : bones[b.parent]).add(o); rest[i] = new T.Vector3(...b.pos); if (b.parent >= 0) rest[i].add(rest[b.parent]); });
  const skeleton = new T.Skeleton(bones, rest.map((p) => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  const cache = {}, shape = (name) => cache[name] ??= (() => {
    const m = meta.meshes[name], q = new Int16Array(buffer, m.p[0], m.p[1]), g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(q, (x) => x / 2e4), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(buffer, m.i[0], m.i[1]), 1)); return toCreasedNormals(g, .6);
  })();
  // 材質ごとに1つにまとめ、どの体に付くかは骨の番号で持つ（描画は材質の数だけ）
  const parts = {}, add = (color, geo, bone) => (parts[color] ??= []).push([geo.index ? geo.toNonIndexed() : geo, bone]);
  const trunk = [];
  for (const v of meta.geoms) {
    const [w, x, y, z] = v.quat, g = shape(v.mesh).clone().applyQuaternion(new T.Quaternion(x, y, z, w).normalize()).translate(...v.pos);
    if (v.body === 0) trunk.push(g.clone());
    add(v.color, g.translate(...rest[v.body].toArray()), v.body);
  }
  const c = collar(trunk, .262, .03); add('leather', c.band, 0); // 紺の胴着は、胴に刻まれた社名の文字を覆う役目もある
  add('cloth', collar(trunk, .02, .21).band, 0); for (const x of [-.083, .123]) add('brass', collar(trunk, x, .012).band.scale(1, 1.012, 1.012), 0);
  for (const g of c.bell) add('brass', g, 0);
  for (const [color, list] of Object.entries(parts)) {
    const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), S = new Uint16Array(n * 4), W = new Float32Array(n * 4); let k = 0;
    for (const [g, bone] of list) { P.set(g.attributes.position.array, k * 3); Nn.set(g.attributes.normal.array, k * 3); for (let i = 0; i < g.attributes.position.count; i++, k++) { S[k * 4] = bone; W[k * 4] = 1; } }
    const g = new T.BufferGeometry(); for (const [name, a, size] of [['position', P, 3], ['normal', Nn, 3], ['skinIndex', S, 4], ['skinWeight', W, 4]]) g.setAttribute(name, new T.BufferAttribute(a, size));
    const m = new T.SkinnedMesh(g, M[color]); m.name = color; m.bind(skeleton, new T.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m);
  }

  const base = bones[0], joints = bones.slice(1), range = meta.bodies.slice(1).map((b) => b.joint.range), turn = meta.bodies.slice(1).map((b) => (b.joint.axis[0] ? 'x' : 'y'));
  base.rotation.order = 'ZYX';
  function setPose({ x = 0, y = 0, z = POSE.stand.z, yaw = 0, pitch = 0, roll = 0 }, q) {
    base.position.set(x, y, z); base.rotation.set(roll, pitch, yaw);
    for (let j = 0; j < 12; j++) joints[j].rotation[turn[j]] = q[j];
  }

  // 歩き方を作る部分。足先は車内の床に固定し、胴が動いた分を脚の曲げ伸ばしで吸収する
  const legs = [[1, 1, 0], [1, -1, .5], [-1, 1, .5], [-1, -1, 0]].map(([front, side, offset]) => ({ front, side, offset, x: 0, y: 0, z: 0, ox: 0, oy: 0, air: false, fx: 0, fy: 0, tx: 0, ty: 0, last: 1 }));
  const q = new Float64Array(12), pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, shapeNow = { ...POSE.stand }, brace = { x: 0, y: 0, x1: 0, y1: 0 };
  const rot = new T.Quaternion(), euler = new T.Euler(0, 0, 0, 'ZYX'), foot = new T.Vector3();
  let started = false, stepping = false, phase = 0, sit = 0, lie = 0, look = 0;
  // 足の定位置（床の上）。胴の位置と向きから決める
  const home = (leg, x, y, yaw, out) => {
    const hx = leg.front * HIPX * Math.cos(shapeNow.pitch) + (leg.front > 0 ? shapeNow.front : shapeNow.rear), hy = leg.side * (FOOTY + shapeNow.wide), c = Math.cos(yaw), s = Math.sin(yaw);
    out[0] = x + c * hx - s * hy; out[1] = y + s * hx + c * hy; return out;
  };
  const h = [0, 0];

  function update(dt, s) {
    const { x = 0, y = 0, yaw = 0, v = 0, w = 0, mode = 'walk', sway = {} } = s;
    // 立つ、座る、伏せる の混ぜ具合。足を上げている間は待つ
    if (!started || !legs.some((l) => l.air)) { const step = started ? dt / .9 : 1; sit = near(sit, mode === 'sit' ? 1 : 0, step); lie = near(lie, mode === 'lie' ? 1 : 0, step); }
    const a = ease(sit), b = ease(lie), up = clamp(1 - a - b, 0, 1);
    for (const k in shapeNow) shapeNow[k] = POSE.stand[k] * up + POSE.sit[k] * a + POSE.lie[k] * b;
    const free = sit === 0 && lie === 0 && mode !== 'sit' && mode !== 'lie', moving = free && (Math.abs(v) > .02 || Math.abs(w) > .05);

    // 床に足を置く。始めと、大きく飛んだときは定位置へ
    if (!started || legs.some((l) => { home(l, x, y, yaw, h); return Math.hypot(l.x - h[0], l.y - h[1]) > .25; })) {
      for (const l of legs) { home(l, x, y, yaw, h); l.x = h[0]; l.y = h[1]; l.z = l.ox = l.oy = 0; l.air = false; l.last = 1; }
      started = true; stepping = false;
    }
    const off = (l) => { home(l, x, y, yaw, h); return Math.hypot(l.x - h[0], l.y - h[1]); };
    const want = free && (moving || legs.some((l) => l.air || off(l) > .045));
    if (want && !stepping) { phase = 0; for (const l of legs) l.last = 1; }
    stepping = want || legs.some((l) => l.air);
    if (stepping) {
      phase = (phase + dt / PERIOD) % 1;
      for (const l of legs) {
        const p = (phase + l.offset) % 1;
        if (!l.air && p < SWING && l.last >= SWING && (moving || off(l) > .012)) { l.air = true; l.fx = l.tx = l.x; l.fy = l.ty = l.y; }
        l.last = p; if (!l.air) continue;
        const u = p < SWING ? p / SWING : 1;
        if (u < .86) { // 着地して踏んでいる間の真ん中に、胴がいるはずの場所を狙う
          const t = (1 - u) * SWING * PERIOD + (1 - SWING) * PERIOD / 2, vv = moving ? v : 0, ww = moving ? w : 0, mid = yaw + ww * t / 2;
          home(l, x + Math.cos(mid) * vv * t, y + Math.sin(mid) * vv * t, yaw + ww * t, h); l.tx = h[0]; l.ty = h[1];
        }
        const e = ease(clamp((u - .12) / .74, 0, 1)); l.x = l.fx + (l.tx - l.fx) * e; l.y = l.fy + (l.ty - l.fy) * e; l.z = u < 1 ? LIFT * Math.sin(Math.PI * u) : 0; l.air = u < 1;
      }
    }
    // 座る・伏せる間は、足を姿勢の定位置へ移す
    for (const l of legs) {
      if (sit || lie) { home(l, x, y, yaw, h); if (l.ox === 0 && l.oy === 0 && !l.held) { l.ox = l.x - h[0]; l.oy = l.y - h[1]; } l.held = true; const k = Math.exp(-dt * 6); l.ox *= k; l.oy *= k; l.x = h[0] + l.ox; l.y = h[1] + l.oy; }
      else { l.held = false; l.ox = l.oy = 0; }
    }

    // 揺れに踏ん張る。押される向きと逆へ胴を少し傾けて沈む
    const ax = sway.ax ?? 0, ay = (sway.ay ?? 0) + 9.81 * Math.sin(sway.roll ?? 0), c = Math.cos(yaw), sn = Math.sin(yaw), f = 1 - Math.exp(-dt / .16);
    brace.x1 += (ax * c + ay * sn - brace.x1) * f; brace.y1 += (-ax * sn + ay * c - brace.y1) * f; brace.x += (brace.x1 - brace.x) * f; brace.y += (brace.y1 - brace.y) * f;
    const soft = 1 - .8 * a - .85 * b; let tp = brace.x * .018 * soft, tr = -brace.y * .022 * soft; const tilt = Math.hypot(tp, tr); if (tilt > .115) { tp *= .115 / tilt; tr *= .115 / tilt; }
    const mag = Math.min(5, Math.hypot(brace.x, brace.y));
    const turnMax = .35 * up + .1 * a + .06 * b; // 座る・伏せるときは足を置いたまま向ける量を小さく
    look += (clamp(s.look ?? 0, -turnMax, turnMax) - look) * (1 - Math.exp(-dt / .25));
    pose.x = x + (c * brace.x - sn * brace.y) * .003 * soft; pose.y = y + (sn * brace.x + c * brace.y) * .003 * soft;
    pose.z = shapeNow.z - .005 * mag * soft + (stepping ? .004 * Math.sin(4 * Math.PI * phase) : 0);
    pose.yaw = yaw + look * (stepping ? .5 : 1); pose.pitch = shapeNow.pitch + tp; pose.roll = tr;

    rot.setFromEuler(euler.set(pose.roll, pose.pitch, pose.yaw)).invert();
    legs.forEach((l, i) => {
      foot.set(l.x - pose.x, l.y - pose.y, R + l.z - pose.z).applyQuaternion(rot);
      solve(foot.x - l.front * HIPX, foot.y - l.side * HIPY, foot.z, l.side, range, q, i * 3);
    });
    setPose(pose, q);
  }
  setPose({}, [0, .8, -1.6, 0, .8, -1.6, 0, .8, -1.6, 0, .8, -1.6]);
  return { root, joints, setPose, update };
}
