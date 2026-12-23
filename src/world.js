// 舞台の当たり判定とロボットをまとめて動かす。ブラウザと Node の両方で使う。座標は z が上
import { JOINTS, DEFAULT, N, STEP, makeNet, makeWalker } from './g1.js';
import { sway, braking } from './sway.js';
import { createDancer } from './dancer.js';
const DT = 0.0025, SUB = Math.round(STEP / DT);

const box = ([x0, x1, y0, y1, z0, z1], i) => `<geom name="solid${i}" type="box" pos="${(x0 + x1) / 2} ${(y0 + y1) / 2} ${(z0 + z1) / 2}" size="${(x1 - x0) / 2} ${(y1 - y0) / 2} ${(z1 - z0) / 2}" friction="0.6 0.005 0.0001"/>`;
export const buildXML = (g1, { solids = [], mu = 0.8, memory = 32, ground = null } = {}) => `<mujoco model="stage"><compiler angle="radian" autolimits="true"/>
<option timestep="${DT}" integrator="implicitfast" iterations="20" ls_iterations="20"/><size memory="${memory}M"/>
<default>${g1.defaults}</default>
${ground?.cells ? `<asset><hfield name="ground" nrow="${ground.n}" ncol="${ground.n}" size="${ground.R} ${ground.R} ${ground.hi - ground.lo} .5"/></asset>` : ''}<worldbody><geom name="floor" ${ground?.cells ? `type="hfield" hfield="ground" pos="0 0 ${ground.lo}"` : `type="plane" size="0 0 1"${ground ? ' pos="0 0 .001" euler=".001 0 0"' : ''}`} friction="${mu} 0.005 0.0001"/>${solids.map(box).join('')}${g1.body}</worldbody>
<contact>${g1.contact}</contact><actuator>${g1.actuator}</actuator></mujoco>`.replaceAll('FOOT_MU', mu);

export function createWorld(mj, g1, weights, opt = {}) {
  const model = mj.MjModel.from_xml_string(buildXML(g1, opt)), high = opt.ground?.at ?? (() => 0); if (opt.ground?.cells) model.hfield_data.set(opt.ground.unit);
  const data = new mj.MjData(model);
  const walker = makeWalker(makeNet(weights)), cmd = [0, 0, 0], gyro = [0, 0, 0], grav = [0, 0, 0], seenQ = new Float64Array(N), seenV = new Float64Array(N);
  const bodyId = (n) => mj.mj_name2id(model, 1, n), pelvis = bodyId('pelvis'), torso = bodyId('torso_link');
  // 平らでない地面（無人島）。足もとの砂の高さと傾きに、床の平面を毎回合わせる
  const floor = mj.mj_name2id(model, mj.mjtObj?.mjOBJ_GEOM?.value ?? 5, 'floor'), fit = () => {
    const g = opt.ground; if (!g || g.cells) return; const x = data.qpos[0], y = data.qpos[1], e = .25, a = (g.at(x + e, y) - g.at(x - e, y)) / (2 * e), b = (g.at(x, y + e) - g.at(x, y - e)) / (2 * e), z = (g.at(x + e, y) + g.at(x - e, y) + g.at(x, y + e) + g.at(x, y - e)) / 4;
    const l = Math.hypot(a, b, 1), c = Math.sqrt((1 + 1 / l) / 2), P = model.geom_pos, Q = model.geom_quat; P[floor * 3] = x; P[floor * 3 + 1] = y; P[floor * 3 + 2] = z; Q[floor * 4] = c; Q[floor * 4 + 1] = b / l / (2 * c); Q[floor * 4 + 2] = -a / l / (2 * c); Q[floor * 4 + 3] = 0; };
  const w = { mj, model, data, walker, cmd, t: 0, level: opt.level ?? 1, sway: sway(0, 0), pose: new Float64Array(N), poseW: new Float64Array(N), push: null, brakeAt: -99, bodyId, pelvis, torso };
  const dancer = w.dancer = createDancer(mj, model, data, torso, pelvis);
  // 踊り終わったら、いつもの歩行ポリシーへ戻す
  w.stopDance = () => { if (dancer.on) { dancer.stop(); walker.reset(); w.poseW.fill(0); cmd.fill(0); } };
  const down = (R, g, out) => { for (let k = 0; k < 3; k++) out[k] = R[k] * g[0] + R[3 + k] * g[1] + R[6 + k] * g[2]; }; // 骨盤の座標へ
  w.reset = (x = 0, y = 0, yaw = 0) => {
    dancer.stop();
    mj.mj_resetData(model, data); const q = data.qpos;
    q[0] = x; q[1] = y; q[2] = 0.79 + high(x, y); q[3] = Math.cos(yaw / 2); q[6] = Math.sin(yaw / 2);
    for (let j = 0; j < N; j++) q[7 + j] = data.ctrl[j] = DEFAULT[j];
    w.poseW.fill(0); walker.reset(); cmd.fill(0); fit(); mj.mj_forward(model, data);
  };
  // 転んだあとの起き上がり。ここだけは物理計算ではなく、今の姿勢から立ち姿勢へなめらかにつなぐ
  let rise = null; const RISE = 2.2;
  w.standUp = (x, y) => { w.stopDance(); rise = { t: 0, q: Float64Array.from(data.qpos), x, y, yaw: w.yaw }; w.poseW.fill(0); cmd.fill(0); };
  const rising = () => {
    rise.t += STEP; const k = Math.min(1, rise.t / RISE), e = k * k * (3 - 2 * k), { q: a } = rise, q = data.qpos;
    q[0] = a[0] + (rise.x - a[0]) * e; q[1] = a[1] + (rise.y - a[1]) * e; q[2] = a[2] + (0.79 + high(rise.x, rise.y) - a[2]) * e;
    const b = [Math.cos(rise.yaw / 2), 0, 0, Math.sin(rise.yaw / 2)], s = a[3] * b[0] + a[6] * b[3] < 0 ? -1 : 1; let n = 0;
    for (let i = 0; i < 4; i++) n += (q[3 + i] = a[3 + i] + (b[i] * s - a[3 + i]) * e) ** 2;
    for (let i = 0; i < 4; i++) q[3 + i] /= Math.sqrt(n);
    for (let j = 0; j < N; j++) q[7 + j] = a[7 + j] + (DEFAULT[j] - a[7 + j]) * e;
    data.qvel.fill(0); fit(); mj.mj_forward(model, data);
    if (k === 1) { for (let j = 0; j < N; j++) data.ctrl[j] = DEFAULT[j]; walker.reset(); rise = null; }
  };
  // ポリシー1回ぶん（0.02秒）進める
  w.step = () => {
    const s = w.sway = sway(w.t, w.level); s.ax -= braking(w.t - w.brakeAt); w.t += STEP; if (rise) return rising();
    const sn = Math.sin(s.roll), cs = Math.cos(s.roll);
    // 車体が傾くと、車内から見た重力の向きが変わる。加速度は逆向きの力として効く
    const g = [0, -sn, -cs], G = model.opt.gravity;
    G[0] = -s.ax; G[1] = -9.81 * sn - s.ay; G[2] = -9.81 * cs - s.az;
    if (dancer.on) { if (!dancer.step()) w.danced = true; } else {
    const R = data.xmat.subarray(pelvis * 9, pelvis * 9 + 9), v = data.qvel;
    down(R, g, grav); for (let k = 0; k < 3; k++) gyro[k] = v[3 + k] + R[k] * s.rollRate; // ジャイロは車体の回転も感じる
    // 動きを重ねた関節は、ポリシーには「自分の指令どおりに動いている」と見せる。見慣れない腕の角度を見せると転びやすくなるため
    for (let j = 0; j < N; j++) { const k = opt.raw ? 0 : w.poseW[j]; seenQ[j] = data.qpos[7 + j] + (walker.target[j] - data.qpos[7 + j]) * k; seenV[j] = v[6 + j] * (1 - k); }
    const tgt = walker.step(gyro, grav, cmd, seenQ, seenV);
    for (let j = 0; j < N; j++) data.ctrl[j] = tgt[j] + (w.pose[j] - tgt[j]) * w.poseW[j]; // 手を振るなどの動きを重ねる
    }
    const f = data.xfrc_applied; f.fill(0);
    if (w.push && w.push.left > 0) { for (let k = 0; k < 3; k++) f[torso * 6 + k] = w.push.force[k]; w.push.left -= STEP; }
    fit(); for (let i = 0; i < SUB; i++) mj.mj_step(model, data);
  };
  Object.defineProperties(w, {
    x: { get: () => data.qpos[0] }, y: { get: () => data.qpos[1] }, z: { get: () => data.qpos[2] },
    yaw: { get: () => { const q = data.qpos; return Math.atan2(2 * (q[3] * q[6] + q[4] * q[5]), 1 - 2 * (q[5] ** 2 + q[6] ** 2)); } },
    up: { get: () => data.xmat[pelvis * 9 + 8] }, rising: { get: () => !!rise }, fallen: { get: () => !rise && (data.qpos[2] - high(data.qpos[0], data.qpos[1]) < 0.45 || data.xmat[pelvis * 9 + 8] < 0.5) },
  });
  w.reset(); return w;
}
export { JOINTS };
