// 乗客。座る、新聞を読む、お茶を飲む、居眠り、窓を見る、立ち話、写真を撮る。車掌と同じ G1 の形を使い、服の色と帽子を変える。
// 座っている人と子どもは、揺れの加速度で上半身をばねのように傾ける演出。立っている大人は crowd-sim.js の物理計算の姿勢を写す
import * as T from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { JOINTS, DEFAULT } from './g1.js';
import { guests } from './stages/train-layout.js';
const J = Object.fromEntries(JOINTS.map((n, i) => [n, i + 7])), step = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const soft = (a) => .36 * Math.tanh(a / .36); // 強い揺れでも、傾きには限りがある
const SIT = { left_hip_pitch: -1.5, right_hip_pitch: -1.5, left_hip_roll: .06, right_hip_roll: -.06, left_knee: 1.35, right_knee: 1.35, left_ankle_pitch: .1, right_ankle_pitch: .1, left_shoulder_pitch: -.12, right_shoulder_pitch: -.12, left_shoulder_roll: .14, right_shoulder_roll: -.14, left_shoulder_yaw: -.3, right_shoulder_yaw: .3, left_elbow: .55, right_elbow: .55 };
const READ = { left_shoulder_pitch: -.62, right_shoulder_pitch: -.62, left_shoulder_yaw: .1, right_shoulder_yaw: -.1, left_elbow: .1, right_elbow: .1 };
const STAND = Object.fromEntries(JOINTS.map((n, i) => [n, DEFAULT[i]]));
const BEHIND = { left_shoulder_pitch: .75, left_shoulder_roll: .12, left_shoulder_yaw: -.75, left_elbow: .75, right_shoulder_pitch: .75, right_shoulder_roll: -.12, right_shoulder_yaw: .75, right_elbow: .75 };
const REACH = { left_shoulder_pitch: -1.75, right_shoulder_pitch: -1.75, left_shoulder_roll: .3, right_shoulder_roll: -.3, left_elbow: .75, right_elbow: .75 };
const CAMERA = { left_shoulder_pitch: -1.15, right_shoulder_pitch: -1.15, left_shoulder_roll: .12, right_shoulder_roll: -.12, left_shoulder_yaw: -.55, right_shoulder_yaw: .55, left_elbow: -.35, right_elbow: -.35 };
const SIP = { right_shoulder_pitch: -.85, right_shoulder_roll: -.05, right_shoulder_yaw: .45, right_elbow: -.75 }, HOLD = { right_shoulder_pitch: -.45, right_shoulder_yaw: .2, right_elbow: .25 };
const TALK = { right_shoulder_pitch: -.45, right_shoulder_roll: -.25, right_shoulder_yaw: .1, right_elbow: .1 };
const GIVE = { right_shoulder_pitch: -1.15, right_shoulder_roll: -.05, right_shoulder_yaw: .1, right_elbow: 1.15 };
// 上着、ズボン、手、帽子の形と色、持ち物
const LOOKS = [
  { coat: 0x7a1f2b, legs: 0x2a2226, hat: 'bowler', cap: 0x18181b, ribbon: 0x7a1f2b, bow: 0xe7d9b4 },
  { coat: 0x2f6b52, legs: 0x3b3a33, hat: 'cloche', cap: 0x2f6b52, ribbon: 0xe8c46a },
  { coat: 0xc98d2b, legs: 0x4a3420, hat: 'boater', cap: 0xe6cf95, ribbon: 0x1f356b, bow: 0x1f356b },
  { coat: 0xe9dfc8, legs: 0x8b7d66, hat: 'cloche', cap: 0xa83b4a, ribbon: 0xf2e6cc },
  { coat: 0x4c4a63, legs: 0x2b2a38, hat: 'top', cap: 0x15151a, ribbon: 0x6d6a92, bow: 0xf2ead8 },
  { coat: 0x86663f, legs: 0x4d4030, hat: 'boater', cap: 0xd9bd7c, ribbon: 0x8f1f1c, bow: 0x8f1f1c },
  { coat: 0x5b83a8, legs: 0x39424d, hat: 'bowler', cap: 0x4a3524, ribbon: 0x2b1d12 },
  { coat: 0xb8574a, legs: 0x3a2b2b, hat: 'cloche', cap: 0x3c4a6b, ribbon: 0xe8c46a },
  { coat: 0x3d5a4a, legs: 0x26302b, hat: 'bowler', cap: 0x1c211e, ribbon: 0x8b7d66 },
  { coat: 0xe3b341, legs: 0x3f5f8f, hat: 'boater', cap: 0xf0dfae, ribbon: 0xb8281f },
  { coat: 0x7d5a86, legs: 0x3a2f40, hat: 'cloche', cap: 0x7d5a86, ribbon: 0xe9dfc8 },
  { coat: 0x9a8f7a, legs: 0x4a453c, hat: 'top', cap: 0x2a2622, ribbon: 0x8f1f1c, bow: 0x8f1f1c },
  { coat: 0xa9632f, legs: 0x4f4a3a, hat: 'boater', cap: 0xdac38c, ribbon: 0x2f6b52, bow: 0x2f6b52 },
];
const R = .071, HATS = {
  bowler: [[R + .034, .008], [R + .03, .0], [R + .002, .002], [R, .035], [R * .82, .068], [R * .45, .085], [0, .089]],
  cloche: [[R + .02, -.016], [R + .012, -.012], [R + .004, .004], [R + .002, .04], [R * .8, .07], [R * .4, .083], [0, .086]],
  boater: [[R + .04, .001], [R + .04, .005], [R + .002, .006], [R + .001, .05], [R - .003, .054], [0, .054]],
  top: [[R + .03, .006], [R + .027, .0], [R + .002, .002], [R - .004, .06], [R + .006, .122], [0, .125]],
};
export function createPassengers(g1, buffer, lite, robot, world) {
  const { mj, model } = world, data = new mj.MjData(model), root = new T.Group(), n = guests.length; root.rotation.x = -Math.PI / 2;
  const kind = (m) => /head/.test(m) ? 'head' : /rubber_hand/.test(m) ? 'hand' : /torso|shoulder|elbow|wrist_roll|wrist_pitch/.test(m) ? 'coat' : /contour|hip|knee|pelvis/.test(m) ? 'legs' : /ankle/.test(m) ? 'boot' : 'joint';
  const cloth = new T.MeshPhysicalMaterial({ metalness: .15, roughness: .5, clearcoat: .5, clearcoatRoughness: .3 }), glass = new T.MeshPhysicalMaterial({ color: 0x17191e, metalness: .35, roughness: .26, clearcoat: 1, clearcoatRoughness: .12 }), fixed = { hand: 0xd9d4c6, boot: 0x141416, joint: 0xb08c48 };
  const parts = [], by = {}, c = new T.Color();
  const add = (geo, mat, body, color) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.userData.body = world.bodyId(body); if (color) for (let i = 0; i < n; i++) m.setColorAt(i, c.set(color(LOOKS[i % LOOKS.length]))); parts.push(m); root.add(m); };
  for (const v of g1.visuals) { // 7人ぶん描くので、面を減らした形を使う。同じ部位・同じ色はまとめる
    let q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(buffer, v.p[0], v.p[1]), (x) => x / 2e4), 3)); q.setIndex(new T.BufferAttribute(new Uint16Array(lite, v.l[0], v.l[1]), 1));
    q = toCreasedNormals(q, .7); q.translate(...v.pos); const k = kind(v.mesh); (by[`${v.body} ${k}`] ??= []).push(q);
  }
  for (const [key, list] of Object.entries(by)) { const [body, k] = key.split(' '); add(list.length > 1 ? mergeGeometries(list) : list[0], k === 'head' ? glass : cloth, body, k === 'head' ? null : (l) => l[k] ?? fixed[k]); }
  for (const m of robot.faceParts) add(m.geometry.clone().translate(...robot.facePos), m.material, 'torso_link');
  // 帽子、蝶ネクタイ、新聞、切符
  const torso = world.bodyId('torso_link'), hand = world.bodyId('right_wrist_yaw_link'), std = (color, o) => new T.MeshStandardMaterial({ color, roughness: .8, side: T.DoubleSide, ...o });
  const lathe = (pts, m) => { const x = new T.Mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 36).rotateX(Math.PI / 2), m); x.castShadow = true; return x; };
  const news = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 180; const x = cv.getContext('2d'); x.fillStyle = '#e9e0c8'; x.fillRect(0, 0, 256, 180); x.fillStyle = '#5d564a'; for (const s of [0, 128]) { x.fillRect(s + 12, 12, 104, 12); x.fillRect(s + 12, 34, 48, 40); for (let i = 0; i < 9; i++) { if (i < 4) x.fillRect(s + 68, 36 + i * 11, 48, 3); x.fillRect(s + 12, 86 + i * 10, 48, 3); x.fillRect(s + 68, 86 + i * 10, 48, 3); } } const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return std(0xffffff, { map: t }); })();
  const people = guests.map((seat, i) => {
    const look = LOOKS[i % LOOKS.length], gear = new T.Group(), hat = new T.Group(); gear.matrixAutoUpdate = false; root.add(gear); hat.position.copy(robot.capPos); hat.rotation.y = -.1; gear.add(hat);
    const pts = HATS[look.hat], r = pts.find((p, k) => k > 1 && p[1] > .015)?.[0] ?? R; hat.add(lathe(pts, std(look.cap)), lathe([[R + .0035, .007], [R + .003, .024]], std(look.ribbon)));
    if (look.bow) for (const s of [-1, 1]) { const b = new T.Mesh(new T.ConeGeometry(.017, .036, 4).rotateX(s * Math.PI / 2), std(look.bow)); b.position.set(.085, s * .017, .292); gear.add(b); }
    let paper = null; if (seat.act === 'read') { paper = new T.Group(); for (const s of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(.2, .27).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), news); p.position.set(.3, s * .098, .12); p.rotation.z = s * .22; p.castShadow = true; paper.add(p); } gear.add(paper); }
    const card = new T.Group(); card.matrixAutoUpdate = false; card.visible = false; const t = new T.Mesh(new T.BoxGeometry(.062, .036, .003), std(0xcdd9c4)); t.position.set(.16, 0, .02); card.add(t); root.add(card);
    // 湯のみと写真機は、右手か胸の前に付ける
    const cup = seat.act === 'tea' ? new T.Group() : null; if (cup) { cup.matrixAutoUpdate = false; const m = new T.Mesh(new T.CylinderGeometry(.03, .024, .055, 24, 1, false).rotateX(Math.PI / 2), std(0xf2ede0, { roughness: .3 })); m.position.set(.125, .02, .035); const h = new T.Mesh(new T.TorusGeometry(.016, .004, 8, 20).rotateX(Math.PI / 2), std(0xf2ede0, { roughness: .3 })); h.position.set(.125, -.015, .035); cup.add(m, h); root.add(cup); }
    if (seat.act === 'photo') { const b = new T.Mesh(new T.BoxGeometry(.075, .13, .09), std(0x2a1c14)), l = new T.Mesh(new T.CylinderGeometry(.026, .032, .07, 28).rotateZ(Math.PI / 2), std(0xc79a45, { metalness: 1, roughness: .3 })), g = new T.Mesh(new T.CircleGeometry(.021, 24).rotateY(Math.PI / 2), std(0x0a1420, { roughness: .1 })); b.position.set(.255, 0, .33); l.position.set(.325, 0, .33); g.position.set(.361, 0, .33); gear.add(b, l, g); }
    return { hat, home: hat.position.clone(), homeQ: hat.quaternion.clone(), off: null, seat, look, gear, paper, card, cup, size: seat.size ?? 1, x: seat.x, y: seat.y, yaw: seat.yaw, a: 0, va: 0, b: 0, vb: 0, give: 0, turn: 0, t: i * 7.3, k: 34 + 7 * (i % 3) };
  });
  const q = {}, m4 = new T.Matrix4(), mat = (id, g) => { const p = data.xpos, r = data.xmat, a = id * 3, b = id * 9, k = g.size; return m4.set(r[b] * k, r[b + 1] * k, r[b + 2] * k, g.x + (p[a] - g.x) * k, r[b + 3] * k, r[b + 4] * k, r[b + 5] * k, g.y + (p[a + 1] - g.y) * k, r[b + 6] * k, r[b + 7] * k, r[b + 8] * k, p[a + 2] * k, 0, 0, 0, 1); }; // 子どもは、足もとを中心に縮める
  const api = { root, people, crowd: null, dog: null, alarm: null };
  // 転ぶと帽子が飛ぶ。落ちて転がり、起き上がったら頭へ戻る
  api.drop = (i) => { const p = people[i]; if (p.off) return; root.updateWorldMatrix(true, false); p.gear.updateWorldMatrix(false, true); root.attach(p.hat); const s = Math.random() < .5 ? -1 : 1; api.alarm = { i, t: 0, x: p.x, y: p.y }; p.off = { t: 0, carry: -1, v: [s * (.5 + Math.random() * .6), -.3 - Math.random() * .3, 1.3], spin: s * 5, back: 0, from: null }; };
  const up3 = new T.Vector3(0, 0, 1), fly = (p, dt, down) => {
    const o = p.off, h = p.hat.position, d = api.dog; o.t += dt;
    // Go2 が帽子を見つけたら、背中に乗せて持ち主の前まで運ぶ。遅いときは、待たずに頭へ戻す
    if (d && !d.driven && !d.errand && o.t > 1.1 && o.t < 4 && world.level <= 3 && Math.abs(h.x - d.x) < 8) d.errand = p;
    const mine = d?.errand === p; if (mine && (d.driven || o.t > 34)) d.errand = null;
    if (mine) { const goal = o.carry < 0 ? h.x : p.x; if (Math.abs(d.x - goal) > .3) { if (d.plan === 'rest') d.call(goal); } else if (o.carry < 0) { o.carry = 0; o.pick = h.clone(); } else if (!down) { d.errand = null; o.back = .9; api.onHat?.(p); } }
    if (!down && (d?.errand !== p || o.back >= .9)) o.back += dt;
    if (o.carry >= 0 && !o.from) { o.carry = Math.min(1, o.carry + dt * 2.2); const k = o.carry; h.set(d.x - .05 * Math.cos(d.yaw), d.y - .05 * Math.sin(d.yaw), .4); h.lerpVectors(o.pick, h.clone(), k); h.z += .25 * Math.sin(k * Math.PI); p.hat.quaternion.setFromAxisAngle(up3, d.yaw); if (o.back <= .9) return; }
    if (o.back > .9) { if (!o.from) { p.gear.updateWorldMatrix(true, false); p.gear.attach(p.hat); o.from = { p: h.clone(), q: p.hat.quaternion.clone() }; } const k = step(.9, 1.6, o.back); h.lerpVectors(o.from.p, p.home, k); h.z += .12 * Math.sin(k * Math.PI); p.hat.quaternion.slerpQuaternions(o.from.q, p.homeQ, k); if (k >= 1) { h.copy(p.home); p.hat.quaternion.copy(p.homeQ); p.off = null; } return; }
    o.v[2] -= 9.8 * dt; h.x += o.v[0] * dt; h.y += o.v[1] * dt; h.z += o.v[2] * dt; if (h.z < .02) { h.z = .02; o.v[2] = o.v[2] < -.5 ? -o.v[2] * .35 : 0; const f = Math.exp(-dt * 2.2); o.v[0] *= f; o.v[1] *= f; o.spin *= f; } h.y = Math.max(-2.85, Math.min(h.y, Math.max(-1.2, p.y))); p.hat.rotateZ(o.spin * dt);
  };
  api.update = (dt, sway, brain) => {
    const al = api.alarm; if (al && (al.t += dt) > 5.5) api.alarm = null;
    people.forEach((p, i) => {
      p.t += dt; const f = Math.cos(p.yaw), checking = brain.guest === i;
      // 揺れの力を、座っている向きに直して受ける
      p.va += (-p.k * p.a - 2.3 * p.va - sway.ax * f * 3) * dt; p.a += p.va * dt; p.vb += (-p.k * .8 * p.b - 2.1 * p.vb + sway.ay * f * 3.8) * dt; p.b += p.vb * dt;
      p.give += ((checking ? 1 : 0) - p.give) * Math.min(1, dt * 4);
      // 車掌が近くにいるか転んだときは、そちらを見る。ふだんは窓の外や向かいをぼんやり見る
      const dx = world.x - p.x, dy = world.y - p.y, near = Math.hypot(dx, dy), aim = Math.atan2(dy, dx) - p.yaw, rel = aim - Math.round(aim / 2 / Math.PI) * 2 * Math.PI;
      const act = p.seat.act, seated = p.seat.pose === 'sit', c = (p.t + (p.seat.late ?? 0)) % 11, ease = (a, b, w = .7) => step(a, a + w, c) * (1 - step(b - w, b, c));
      const busy = ['read', 'doze', 'gaze', 'child', 'photo'].includes(act), idle = act === 'chat' ? 0 : act === 'photo' ? .35 * Math.sin(p.t * .31) : act === 'gaze' || act === 'child' ? .22 * Math.sin(p.t * .27) : busy ? 0 : f * .55 * step(-.1, .5, Math.sin(p.t * .19)) + .1 * Math.sin(p.t * .43);
      const saw = api.alarm && !checking && act !== 'doze' && i !== api.alarm.i && Math.hypot(api.alarm.x - p.x, api.alarm.y - p.y) < 5 && api.alarm.t > .3 + (i * .37) % .8, sr = saw ? Math.atan2(api.alarm.y - p.y, api.alarm.x - p.x) - p.yaw : 0; // 転んだ人のほうを、1人ずつ少し遅れて見る
      const want = saw ? Math.max(-1, Math.min(1, (sr - Math.round(sr / 2 / Math.PI) * 2 * Math.PI) * .75)) : checking || (world.fallen && near < 4.5 && act !== 'doze') || (near < 1.7 && !busy && act !== 'chat') || (brain.dancing && !seated && near < 5) ? Math.max(-1, Math.min(1, rel * .75)) : idle; p.turn += (want - p.turn) * Math.min(1, dt * 2.2);
      for (const n of JOINTS) q[n] = 0; Object.assign(q, seated ? SIT : STAND); const mix = (o, k) => { if (k > .001) for (const key in o) q[key] += (o[key] - q[key]) * k; }; let bow = 0;
      if (act === 'read') mix(READ, 1); else if (act === 'tea') { mix(HOLD, 1); mix(SIP, ease(4, 7.5, 1)); } else if (act === 'gaze') mix(BEHIND, 1); else if (act === 'photo') mix(CAMERA, 1);
      else if (act === 'child') { mix(REACH, 1); const hop = Math.max(0, Math.sin(p.t * 5)) * ease(3, 5.5); q.left_knee += .25 * hop; q.right_knee += .25 * hop; q.left_hip_pitch -= .12 * hop; q.right_hip_pitch -= .12 * hop; }
      else if (act === 'chat') { const k = ease(.5, 5); mix(TALK, k); q.right_elbow += .3 * k * Math.sin(p.t * 3.1); bow = .05 * Math.max(0, Math.sin(p.t * 2.2)) * (1 - k); } else if (act === 'doze') bow = .3 + .05 * Math.sin(p.t * 1.1);
      if (brain.dancing && act !== 'doze' && near < 7) bow += .03 * Math.sin(Math.PI * brain.dancing.beat); // 踊りのあいだは、拍に合わせて小さくうなずく
      mix(GIVE, p.give);
      const Q = data.qpos; Q.fill(0, 0, 36); Q[0] = p.x; Q[1] = p.y; Q[2] = seated ? .585 : .785; Q[3] = Math.cos(p.yaw / 2); Q[6] = Math.sin(p.yaw / 2); for (const key in q) Q[J[key]] = q[key];
      Q[J.waist_pitch] = bow + soft(p.a) * (seated ? 1 : .6) - (seated ? .05 : 0) + .015 * Math.sin(p.t * 1.7); Q[J.waist_roll] = soft(p.b) * (seated ? 1 : .6); Q[J.waist_yaw] = p.turn;
      const body = api.crowd?.body(i); if (body) { Q.set(body.subarray(0, 36)); p.x = body[0]; p.y = body[1]; }
      mj.mj_kinematics(model, data);
      for (const m of parts) m.setMatrixAt(i, mat(m.userData.body, p)); p.gear.matrix.copy(mat(torso, p)); p.card.matrix.copy(mat(hand, p)); p.card.visible = p.give > .3; if (p.cup) { p.cup.matrix.copy(m4); p.cup.visible = p.give < .3; } if (p.paper) p.paper.visible = p.give < .3; if (p.off) fly(p, dt, body ? body[36] > 0 : false);
    });
    for (const m of parts) m.instanceMatrix.needsUpdate = true;
  };
  for (const m of parts) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return api;
}
