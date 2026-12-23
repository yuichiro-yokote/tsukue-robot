// 全身の踊り。人の動きの記録と、それをまねるように学習したポリシー（G1 Moves、CC BY 4.0）で、物理計算の上で踊る
import { N } from './g1.js';
const SIZES = [160, 512, 256, 128, 29], ARM = [.01017752, .025101925, .01017752, .025101925, .00721945, .00721945], ARMATURE = [...ARM, ...ARM, .01017752, .00721945, .00721945, ...[0, 1].flatMap(() => [.003609725, .003609725, .003609725, .003609725, .003609725, .00425, .00425])];
const IMU = [.04525, 0, -.08339]; // 骨盤の中の速度計の位置
const { cos, sin, atan2, min } = Math;
const mat = (q, o) => { const w = q[o], x = q[o + 1], y = q[o + 2], z = q[o + 3], n = 2 / (w * w + x * x + y * y + z * z); return [1 - n * (y * y + z * z), n * (x * y - w * z), n * (x * z + w * y), n * (x * y + w * z), 1 - n * (x * x + z * z), n * (y * z - w * x), n * (x * z - w * y), n * (y * z + w * x), 1 - n * (x * x + y * y)]; };

export function readDance(meta, buffer) {
  const raw = new Int16Array(buffer); let p = 0, k = 0; const take = (n) => { const s = meta.scales[k++], a = Float32Array.from(raw.subarray(p, p + n), (v) => v * s); p += n; return a; };
  const layers = []; for (let l = 0; l < 4; l++) layers.push({ i: SIZES[l], o: SIZES[l + 1], W: take(SIZES[l] * SIZES[l + 1]), b: take(SIZES[l + 1]), y: new Float32Array(SIZES[l + 1]) });
  const T = meta.frames, m = { T, q: take(T * N), v: take(T * N), tp: take(T * 3), tq: take(T * 4), rp: take(T * 3), rq: take(T * 4) };
  if (p !== raw.length) throw new Error('踊りのデータの長さが合わない');
  // 動きの範囲の中心と、始めの向き
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const R = mat(m.rq, 0); m.yaw = atan2(R[3], R[0]); const c = cos(-m.yaw), s = sin(-m.yaw);
  for (let i = 0; i < T; i++) { const dx = m.rp[i * 3] - m.rp[0], dy = m.rp[i * 3 + 1] - m.rp[1], x = c * dx - s * dy, y = s * dx + c * dy; x0 = min(x0, x); x1 = Math.max(x1, x); y0 = min(y0, y); y1 = Math.max(y1, y); }
  return { meta, buffer, m, layers, box: [x0, x1, y0, y1], sec: T * .02 };
}

export function createDancer(mj, model, data, torso, pelvis) {
  const nA = model.actuator_gainprm.length / N, nB = model.actuator_biasprm.length / N, keep = { A: Float64Array.from(model.actuator_gainprm), B: Float64Array.from(model.actuator_biasprm), arm: Float64Array.from(model.dof_armature), fr: Float64Array.from(model.dof_frictionloss) };
  const obs = new Float32Array(160), last = new Float32Array(N); let d = null, place = null;
  // 配列は使うたびに取り直す。メモリが広がると、前に取った配列への書き込みは届かない
  const gains = (on) => { const A = model.actuator_gainprm, B = model.actuator_biasprm, arm = model.dof_armature, fr = model.dof_frictionloss; for (let j = 0; j < N; j++) { A[j * nA] = on ? d.meta.kp[j] : keep.A[j * nA]; B[j * nB + 1] = on ? -d.meta.kp[j] : keep.B[j * nB + 1]; B[j * nB + 2] = on ? -d.meta.kd[j] : keep.B[j * nB + 2]; arm[6 + j] = on ? ARMATURE[j] : keep.arm[6 + j]; fr[6 + j] = on ? 0 : keep.fr[6 + j]; } };
  const self = {
    get on() { return !!d; }, frame: 0, err: 0,
    // x, y, yaw：踊りの始めに骨盤を置く場所と向き。hold：始めの形で待つコマ数
    start(dance, x, y, yaw, hold = 25) { d = dance; const { m } = d, a = yaw - m.yaw; place = { c: cos(a), s: sin(a), x, y, h: [cos(a / 2), 0, 0, sin(a / 2)] }; self.frame = -hold; self.from = Float64Array.from(data.ctrl.subarray(0, N)); self.n = hold; last.fill(0); gains(true); },
    stop() { if (d) gains(false); d = null; },
    step() {
      const { m, meta } = d, f = Math.max(0, min(m.T - 1, self.frame)), still = self.frame < 0 || self.frame >= m.T, P = place, q = data.qpos, v = data.qvel, Rt = data.xmat.subarray(torso * 9, torso * 9 + 9), Rp = data.xmat.subarray(pelvis * 9, pelvis * 9 + 9), pt = data.xpos.subarray(torso * 3, torso * 3 + 3);
      for (let j = 0; j < N; j++) { obs[j] = m.q[f * N + j]; obs[N + j] = still ? 0 : m.v[f * N + j]; }
      const dx = m.tp[f * 3] - m.rp[0], dy = m.tp[f * 3 + 1] - m.rp[1], e = [P.x + P.c * dx - P.s * dy - pt[0], P.y + P.s * dx + P.c * dy - pt[1], m.tp[f * 3 + 2] - pt[2]], M = mat(m.tq, f * 4), G = [];
      for (let k = 0; k < 3; k++) { G[k] = P.c * M[k] - P.s * M[3 + k]; G[3 + k] = P.s * M[k] + P.c * M[3 + k]; G[6 + k] = M[6 + k]; }
      let o = 58; self.err = Math.hypot(...e);
      for (let k = 0; k < 3; k++) obs[o++] = Rt[k] * e[0] + Rt[3 + k] * e[1] + Rt[6 + k] * e[2];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) obs[o++] = Rt[r] * G[c] + Rt[3 + r] * G[3 + c] + Rt[6 + r] * G[6 + c];
      const w = [v[3], v[4], v[5]], cr = [w[1] * IMU[2] - w[2] * IMU[1], w[2] * IMU[0] - w[0] * IMU[2], w[0] * IMU[1] - w[1] * IMU[0]];
      for (let k = 0; k < 3; k++) obs[o++] = Rp[k] * v[0] + Rp[3 + k] * v[1] + Rp[6 + k] * v[2] + cr[k];
      for (let k = 0; k < 3; k++) obs[o++] = w[k];
      for (let j = 0; j < N; j++) { obs[o + j] = q[7 + j] - meta.rest[j]; obs[o + N + j] = v[6 + j]; obs[o + 2 * N + j] = last[j]; }
      let x = obs.map((a, i) => (a - meta.mean[i]) / meta.std[i]);
      d.layers.forEach(({ i, o: n, W, b, y }, l) => { for (let r = 0, k = 0; r < n; r++) { let s = b[r]; for (let c = 0; c < i; c++) s += W[k++] * x[c]; y[r] = l < 3 && s < 0 ? Math.exp(s) - 1 : s; } x = y; });
      last.set(x); const mix = self.frame < 0 ? min(1, (self.frame + self.n + 1) / 12) : 1;
      for (let j = 0; j < N; j++) data.ctrl[j] = self.from[j] + (meta.rest[j] + meta.gain[j] * last[j] - self.from[j]) * mix;
      self.frame++; return self.frame < m.T;
    },
  };
  return self;
}
