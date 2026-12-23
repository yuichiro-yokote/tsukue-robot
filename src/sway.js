// 客車の揺れ。車内に固定した座標で計算するので、揺れは「車体の加速度と傾き」として表す。
// level 1 が普通の揺れ。線路の継ぎ目の衝撃と、ゆっくりした左右の傾きを重ねる。
const wave = (list) => (t) => { let s = 0, d = 0; for (const [f, a, p] of list) { const w = 2 * Math.PI * f; s += a * Math.sin(w * t + p); d += a * w * Math.cos(w * t + p); } return [s, d]; };
// [周波数 Hz, 大きさ, 位相]。x は進行方向、y は左右、z は上下 [m/s^2]。roll は進行方向まわりの傾き [rad]
// 同じ波を2回積分した「車体のずれ」[m]。見せるときだけに使う
const shift = (list) => (t) => { let s = 0; for (const [f, a, p] of list) s -= a / (2 * Math.PI * f) ** 2 * Math.sin(2 * Math.PI * f * t + p); return s; };
const LAT = wave([[0.31, 0.22, 0.4], [0.67, 0.3, 2.1], [1.13, 0.26, 4.4], [1.79, 0.16, 1.2]]);
const LONS = [[0.23, 0.12, 1.7], [0.71, 0.1, 5.2], [1.47, 0.08, 0.3]], LON = wave(LONS), LONX = shift(LONS);
const VERS = [[1.31, 0.2, 0.9], [2.17, 0.24, 3.3], [3.1, 0.15, 2.2]], VER = wave(VERS), VERX = shift(VERS);
const ROLL = wave([[0.29, 0.007, 3.1], [0.61, 0.008, 0.7], [1.07, 0.004, 5.0]]);
export const JOINT_EVERY = 1.9; // 継ぎ目を踏む間隔 [秒]
export function sway(t, level = 1) {
  const [ay] = LAT(t), [ax] = LON(t); let [az] = VER(t); const [roll, rollRate] = ROLL(t);
  let kick = 0; const u = t % JOINT_EVERY;                             // 前後2つの車輪が続けて踏む「ガタンゴトン」
  for (const at of [0.05, 0.27]) { const s = u - at; if (s > 0 && s < 0.35) { const k = Math.exp(-s * 14) * Math.sin(s * 60); az += 1.3 * k; kick += k; } }
  return { ax: ax * level, ay: ay * level, az: az * level, roll: roll * level, rollRate: rollRate * level, dx: LONX(t) * level, dz: VERX(t) * level, kick: kick * level };
}

// 急ブレーキ。始まってから t 秒後の減速 [m/s2]。前へ引かれ、止まる手前で少し戻る
export const BRAKE = 1.5, BRAKE_SEC = 1.3;
export const braking = (t) => t < 0 || t > BRAKE_SEC + .5 ? 0 : t < .15 ? BRAKE * t / .15 : t < BRAKE_SEC ? BRAKE : -BRAKE * .45 * Math.sin((t - BRAKE_SEC) / .5 * Math.PI);
