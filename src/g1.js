// G1 の関節の並び、駆動の設定、公式の歩行ポリシー（unitree_rl_lab velocity/v0）の入出力。
// 値の出典は同じ場所の params/deploy.yaml
const leg = (s) => ['hip_pitch', 'hip_roll', 'hip_yaw', 'knee', 'ankle_pitch', 'ankle_roll'].map((n) => `${s}_${n}`);
const arm = (s) => ['shoulder_pitch', 'shoulder_roll', 'shoulder_yaw', 'elbow', 'wrist_roll', 'wrist_pitch', 'wrist_yaw'].map((n) => `${s}_${n}`);
export const JOINTS = [...leg('left'), ...leg('right'), 'waist_yaw', 'waist_roll', 'waist_pitch', ...arm('left'), ...arm('right')];
const L = (l, w, a) => [...l, ...l, ...w, ...a, ...a];
export const KP = L([100, 100, 100, 150, 40, 40], [200, 200, 200], Array(7).fill(40));
export const KD = L([2, 2, 2, 4, 2, 2], [5, 5, 5], Array(7).fill(10));
export const LIMIT = L([88, 139, 88, 139, 50, 50], [88, 50, 50], [25, 25, 25, 25, 25, 5, 5]);
// ポリシーの i 番目の関節が、上の並びの何番目か
const MAP = [0, 6, 12, 1, 7, 13, 2, 8, 14, 3, 9, 15, 22, 4, 10, 16, 23, 5, 11, 17, 24, 18, 25, 19, 26, 20, 27, 21, 28];
const REST = [-0.1, -0.1, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.3, 0.3, 0.3, -0.2, -0.2, 0.25, -0.25, 0, 0, 0, 0, 0.97, 0.97, 0.15, -0.15, 0, 0, 0, 0];
export const DEFAULT = JOINTS.map((_, j) => REST[MAP.indexOf(j)]);
export const N = 29, STEP = 0.02, HIST = 5;
const SIZES = [480, 512, 256, 128, 29];

// 重みを読み、入力480個から出力29個を計算する関数を作る（3層、活性化は ELU）
export function makeNet(buffer) {
  const w = new Float32Array(buffer); let p = 0; const layers = [];
  for (let l = 0; l < SIZES.length - 1; l++) {
    const i = SIZES[l], o = SIZES[l + 1];
    layers.push({ i, o, W: w.subarray(p, p + i * o), b: w.subarray(p + i * o, p + i * o + o), y: new Float32Array(o) }); p += i * o + o;
  }
  if (p !== w.length) throw new Error('重みの個数が合わない');
  return (x) => {
    layers.forEach(({ i, o, W, b, y }, l) => {
      for (let r = 0, k = 0; r < o; r++) { let s = b[r]; for (let c = 0; c < i; c++) s += W[k++] * x[c]; y[r] = l < 3 && s < 0 ? Math.exp(s) - 1 : s; }
      x = y;
    });
    return x;
  };
}

// 観測を5回ぶんためて、関節の目標角を出す。観測の種類ごとに、古い順に並べる
export function makeWalker(net) {
  const terms = [3, 3, 3, N, N, N], offs = []; { let o = 0; for (const t of terms) { offs.push(o); o += t * HIST; } }
  const obs = new Float32Array(480), last = new Float32Array(N), target = Float64Array.from(DEFAULT), now = terms.map((t) => new Float32Array(t));
  let fresh = true;
  return {
    target, last,
    reset() { fresh = true; last.fill(0); target.set(DEFAULT); },
    // gyro, grav：骨盤から見た角速度と重力の向き／cmd：前・左・左回りの速さ／q, dq：関節の角度と速さ
    step(gyro, grav, cmd, q, dq) {
      for (let k = 0; k < 3; k++) { now[0][k] = gyro[k] * 0.2; now[1][k] = grav[k]; now[2][k] = cmd[k]; }
      for (let i = 0; i < N; i++) { const j = MAP[i]; now[3][i] = q[j] - DEFAULT[j]; now[4][i] = dq[j] * 0.05; now[5][i] = last[i]; }
      terms.forEach((t, k) => {
        if (fresh) for (let h = 0; h < HIST; h++) obs.set(now[k], offs[k] + h * t);
        else { obs.copyWithin(offs[k], offs[k] + t, offs[k] + t * HIST); obs.set(now[k], offs[k] + t * (HIST - 1)); }
      });
      fresh = false;
      last.set(net(obs));
      for (let i = 0; i < N; i++) target[MAP[i]] = REST[i] + 0.25 * last[i];
      return target;
    },
  };
}
