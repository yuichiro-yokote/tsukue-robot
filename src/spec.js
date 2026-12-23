// 机と小物の寸法データ。単位はメートル・キログラム・度で、実物の大きさのまま書く。
// 物理モデル（mjcf.js）と見た目（view.js）は、どちらもこのデータだけから作る。
// 座標：x は机の右、y は机の奥、z は上。原点は机の中央の真下の床。

export const DESK = { w: 1.0, d: 0.6, h: 0.7, top: 0.025 };
const H = DESK.h, UNDER = H - DESK.top;

export const box = (size, pos, mat, o = {}) => ({ type: 'box', size, pos, mat, ...o });
export const cyl = (r, h, pos, mat, o = {}) => ({ type: 'cyl', r, h, pos, mat, ...o });
export const ball = (r, pos, mat, o = {}) => ({ type: 'ball', r, pos, mat, ...o });

const look = { collide: false };            // 見た目だけ
const hidden = { visible: false };          // 当たり判定だけ

// ---- 机の本体 ----
const deskParts = [
  box([DESK.w, DESK.d, DESK.top], [0, 0, H - DESK.top / 2], 'deskTop', { r: 0.006 }),
  // 左の脚と、脚をつなぐ横木
  box([0.045, 0.045, UNDER], [-0.455, -0.25, UNDER / 2], 'desk'),
  box([0.045, 0.045, UNDER], [-0.455, 0.25, UNDER / 2], 'desk'),
  box([0.025, 0.455, 0.05], [-0.455, 0, 0.14], 'desk'),
  box([0.02, 0.455, 0.12], [-0.445, 0, UNDER - 0.06], 'desk'),
  box([0.55, 0.018, 0.2], [-0.155, 0.262, UNDER - 0.1], 'desk'),
  // 右の袖
  box([0.018, 0.55, UNDER - 0.05], [0.129, 0, 0.05 + (UNDER - 0.05) / 2], 'desk'),
  box([0.018, 0.55, UNDER - 0.05], [0.476, 0, 0.05 + (UNDER - 0.05) / 2], 'desk'),
  box([0.329, 0.014, UNDER - 0.05], [0.3025, 0.266, 0.05 + (UNDER - 0.05) / 2], 'desk'),
  box([0.329, 0.55, 0.018], [0.3025, 0, 0.069], 'desk'),
  box([0.34, 0.5, 0.05], [0.3025, 0.012, 0.025], 'deskDark'),
];

// ---- 引き出し ----
const KNOB_Y = -0.02;
function drawer(name, x, zBottom, w, h, depth, knobs) {
  const t = 0.01, y0 = -0.275;              // y0：前板の表面
  const mid = depth / 2;
  return {
    name, label: '引き出し', pos: [x, y0, zBottom], drawer: { travel: 0.3 }, mass: 0.6 + w * h * 6, mu: 0.3,
    parts: [
      box([w, 0.018, h], [0, 0.009, h / 2], 'deskFront', { r: 0.004 }),
      box([w - 0.03, depth, 0.006], [0, mid, 0.012], 'drawerIn'),
      box([t, depth, h * 0.72], [-(w / 2 - 0.016), mid, 0.009 + h * 0.36], 'drawerIn'),
      box([t, depth, h * 0.72], [w / 2 - 0.016, mid, 0.009 + h * 0.36], 'drawerIn'),
      box([w - 0.03, t, h * 0.72], [0, depth - t / 2, 0.009 + h * 0.36], 'drawerIn'),
      ...knobs.flatMap((kx) => [
        cyl(0.005, 0.016, [kx, -0.008, h / 2], 'brass', { rot: [90, 0, 0], ...look }),
        ball(0.0125, [kx, KNOB_Y, h / 2], 'brass', look),
      ]),
    ],
  };
}
const drawers = [
  drawer('drawer_wide', -0.156, UNDER - 0.112, 0.545, 0.108, 0.46, [-0.13, 0.13]),
  drawer('drawer_1', 0.3025, UNDER - 0.112, 0.323, 0.108, 0.48, [0]),
  drawer('drawer_2', 0.3025, UNDER - 0.282, 0.323, 0.166, 0.48, [0]),
  drawer('drawer_3', 0.3025, 0.081, 0.323, UNDER - 0.286 - 0.081, 0.48, [0]),
];

// ---- 本立てと本（動かない） ----
const RACK = { x: 0.2, y: 0.195, w: 0.52, d: 0.18 };
const rack = [
  box([RACK.w, RACK.d, 0.014], [RACK.x, RACK.y, H + 0.007], 'rack'),
  box([0.014, RACK.d, 0.235], [RACK.x - RACK.w / 2 + 0.007, RACK.y, H + 0.1175], 'rack', { r: 0.005 }),
  box([0.014, RACK.d, 0.235], [RACK.x + RACK.w / 2 - 0.007, RACK.y, H + 0.1175], 'rack', { r: 0.005 }),
  box([RACK.w - 0.028, 0.01, 0.16], [RACK.x, RACK.y + RACK.d / 2 - 0.005, H + 0.094], 'rack'),
];
// [題名, 厚さ, 高さ, 奥行, 色, 文字色]
const BOOKS = [
  ['こくご', 0.013, 0.21, 0.148, '#b8473a', '#fff4dc'],
  ['さんすう', 0.012, 0.21, 0.148, '#2f6b8f', '#fff4dc'],
  ['りか', 0.011, 0.21, 0.148, '#4d8a57', '#fff4dc'],
  ['しゃかい', 0.013, 0.21, 0.148, '#c98a2b', '#fff4dc'],
  ['おんがく', 0.009, 0.21, 0.15, '#d9c9a3', '#6b3d2e'],
  ['こんちゅう図かん', 0.026, 0.228, 0.16, '#27503f', '#f0d58a'],
  ['うちゅう図かん', 0.026, 0.228, 0.16, '#20304f', '#f0d58a'],
  ['どうぶつ図かん', 0.026, 0.228, 0.16, '#7c2f2b', '#f0d58a'],
  ['国語じてん', 0.042, 0.19, 0.132, '#5a2030', '#f0d58a'],
  ['', 0.008, 0.18, 0.13, '#e9e2d0', '#555555'],
  ['', 0.016, 0.182, 0.128, '#8d9aa0', '#ffffff'],
  ['ぼうけん', 0.02, 0.186, 0.128, '#d5a94a', '#4a2a18'],
  ['ひみつ', 0.018, 0.186, 0.128, '#597a8c', '#ffffff'],
];
const books = [];
{
  let x = RACK.x - RACK.w / 2 + 0.018;
  for (const [title, t, h, d, color, ink] of BOOKS) {
    books.push(box([t, d, h], [x + t / 2, RACK.y + RACK.d / 2 - 0.012 - d / 2 - 0.004, H + 0.0145 + h / 2], 'book',
      { book: { title, color, ink } }));
    x += t + 0.0012;
  }
  // 右端に寄りかかった1冊
  const t = 0.012, h = 0.2, a = 14;
  books.push(box([t, 0.14, h], [x + 0.012 + Math.sin(a * Math.PI / 180) * h / 2 - 0.004, RACK.y, H + 0.018 + Math.cos(a * Math.PI / 180) * h / 2], 'book',
    { rot: [0, a, 0], book: { title: 'ずこう', color: '#c96f4a', ink: '#fff4dc' } }));
}

// ---- 電気スタンド（机の奥の縁に留める。動かない） ----
const lampAt = [-0.4, 0.287, H];
const lamp = [
  { type: 'model', model: 'desk_lamp_arm_01', pos: lampAt, yaw: 150, scale: 0.62, collide: false },
  cyl(0.022, 0.05, [lampAt[0], lampAt[1] - 0.01, H + 0.025], 'none', hidden),
];

// ---- ランドセル（机の右に掛ける） ----
const sx = 0.485 + 0.075;
const satchel = [
  box([0.13, 0.235, 0.29], [sx, -0.02, 0.44], 'leather', { r: 0.03 }),
  box([0.045, 0.2, 0.17], [sx + 0.08, -0.02, 0.385], 'leather', { r: 0.018 }),
  box([0.02, 0.245, 0.3], [sx + 0.066, -0.02, 0.452], 'leather', { r: 0.01, rot: [0, -6, 0], ...look }),
  box([0.15, 0.245, 0.03], [sx, -0.02, 0.59], 'leather', { r: 0.014, ...look }),
  box([0.006, 0.02, 0.035], [sx + 0.106, -0.02, 0.31], 'brass', { r: 0.002, ...look }),
  box([0.03, 0.012, 0.012], [0.495, -0.02, 0.635], 'brass', look),
  box([0.01, 0.03, 0.05], [0.508, -0.02, 0.62], 'leather', { r: 0.004, ...look }),
];

export const statics = [
  { name: 'desk', parts: deskParts },
  { name: 'rack', parts: [...rack, ...books] },
  { name: 'lamp', parts: lamp },
  { name: 'satchel', parts: satchel },
];

// ---- つかんで動かせる小物 ----
// pos は底面の中心。mu は机の天板との摩擦係数（仮の値。実測したら書き換える）
const onDesk = (x, y, lift = 0) => [x, y, H + lift];
const pencil = (name, x, y, yaw, color, lift = 0) => ({
  name, label: '鉛筆', pos: onDesk(x, y, 0.0036 + lift), yaw, mass: 0.005, mu: 0.35, roll: 0.0004,
  parts: [
    cyl(0.0036, 0.15, [0.0, 0, 0], 'paint', { rot: [0, 90, 0], color, sides: 6 }),
    cyl(0.0036, 0.02, [0.085, 0, 0], 'pencilTip', { rot: [0, 90, 0], r2: 0.0007, sides: 12, ...look }),
    cyl(0.0009, 0.005, [0.0935, 0, 0], 'lead', { rot: [0, 90, 0], r2: 0.0002, sides: 8, ...look }),
    { ...cyl(0.0024, 0.02, [0.085, 0, 0], 'none', { rot: [0, 90, 0] }), ...hidden },
  ],
});
const marble = (name, pos, color) => ({
  name, label: 'ビー玉', pos, mass: 0.0055, mu: 0.25, roll: 0.00008,
  parts: [ball(0.0085, [0, 0, 0], 'glass', { color })],
});

export const items = [
  ...drawers,
  {
    name: 'note_free', label: 'じゆうちょう', pos: onDesk(-0.1, -0.13), yaw: 9, mass: 0.13, mu: 0.4,
    parts: [box([0.179, 0.252, 0.006], [0, 0, 0.003], 'cover', { r: 0.001, cover: 'free' })],
  },
  {
    name: 'book_math', label: 'さんすうの教科書', pos: onDesk(0.33, -0.06), yaw: -12, mass: 0.22, mu: 0.4,
    parts: [box([0.182, 0.257, 0.01], [0, 0, 0.005], 'cover', { r: 0.0012, cover: 'math' })],
  },
  {
    name: 'book_science', label: 'りかの教科書', pos: onDesk(0.325, -0.055, 0.0102), yaw: -4, mass: 0.2, mu: 0.4,
    parts: [box([0.182, 0.257, 0.009], [0, 0, 0.0045], 'cover', { r: 0.0012, cover: 'science' })],
  },
  {
    name: 'eraser', label: '消しゴム', pos: onDesk(0.055, -0.19), yaw: 32, mass: 0.018, mu: 0.8,
    parts: [
      box([0.046, 0.019, 0.012], [0, 0, 0.006], 'rubber', { r: 0.003 }),
      box([0.031, 0.0198, 0.0128], [-0.004, 0, 0.006], 'sleeve', { r: 0.0012, ...look }),
    ],
  },
  {
    name: 'ruler', label: '竹のものさし', pos: onDesk(-0.02, -0.262), yaw: -3, mass: 0.022, mu: 0.3,
    parts: [box([0.31, 0.024, 0.003], [0, 0, 0.0015], 'bamboo', { r: 0.0008 })],
  },
  pencil('pencil_green', -0.08, -0.1, 38, '#2f6a45', 0.0064),
  pencil('pencil_red', 0.1, -0.1, 74, '#b23a30'),
  {
    name: 'baseball', label: '野球ボール', pos: onDesk(-0.345, 0.02, 0.0375), mass: 0.145, mu: 0.5, roll: 0.0012,
    parts: [ball(0.0375, [0, 0, 0], 'none', hidden), { type: 'model', model: 'baseball_01', pos: [0, 0, 0], collide: false }],
  },
  {
    name: 'clock', label: '目覚まし時計', pos: onDesk(-0.17, 0.17), yaw: -14, mass: 0.32, mu: 0.45,
    parts: [
      { type: 'model', model: 'alarm_clock_01', pos: [0, 0, 0], yaw: 0, scale: 0.8, collide: false },
      { ...cyl(0.05, 0.045, [0, 0, 0.052], 'none', { rot: [90, 0, 0] }), ...hidden },
      { ...box([0.075, 0.04, 0.01], [0, 0, 0.005], 'none'), ...hidden },
    ],
  },
  {
    name: 'sharpener', label: '鉛筆削り', pos: onDesk(-0.29, 0.17), yaw: 18, mass: 0.55, mu: 0.6,
    parts: [
      box([0.062, 0.105, 0.012], [0, 0, 0.006], 'sharpenerBase', { r: 0.004 }),
      box([0.056, 0.085, 0.088], [0, 0.006, 0.056], 'sharpenerRed', { r: 0.014 }),
      box([0.044, 0.004, 0.034], [0, -0.0375, 0.033], 'smoke', { r: 0.002, ...look }),
      cyl(0.021, 0.012, [0, -0.041, 0.074], 'chrome', { rot: [90, 0, 0], ...look }),
      cyl(0.0065, 0.014, [0, -0.0425, 0.074], 'lead', { rot: [90, 0, 0], ...look }),
      cyl(0.006, 0.02, [0, 0.055, 0.068], 'chrome', { rot: [90, 0, 0], ...look }),
      box([0.009, 0.004, 0.05], [0.014, 0.064, 0.083], 'chrome', { rot: [0, 38, 0], r: 0.0015, ...look }),
      cyl(0.0065, 0.024, [0.029, 0.076, 0.102], 'sharpenerBase', { rot: [90, 0, 0], ...look }),
    ],
  },
  marble('marble_1', onDesk(-0.25, -0.2, 0.0085), '#3f8fb5'),
  marble('marble_2', onDesk(-0.283, -0.185, 0.0085), '#d98a3a'),
  marble('marble_3', onDesk(-0.262, -0.165, 0.0085), '#5da06a'),
  marble('marble_4', [-0.25, -0.18, UNDER - 0.112 + 0.0236], '#b0413e'),
  marble('marble_5', [-0.1, -0.16, UNDER - 0.112 + 0.0236], '#e2c04c'),
  marble('marble_6', [0.02, -0.2, UNDER - 0.112 + 0.0236], '#6d6bb0'),
];

// ---- 部屋（見た目だけ。床の当たり判定は別に置く） ----
export const ROOM = {
  wallY: 0.36, height: 2.35, left: -1.75, right: 1.75, front: -2.4,
  window: { x0: -1.0, x1: 0.1, z0: 0.8, z1: 1.86 },
};

// 角度（度、x→y→z の順に回す）を四元数 [w, x, y, z] にする
export function quat([x = 0, y = 0, z = 0] = []) {
  const f = Math.PI / 360, [a, b, c] = [x * f, y * f, z * f];
  const q = (w, i, j, k) => [w, i, j, k];
  const mul = (p, r) => [
    p[0] * r[0] - p[1] * r[1] - p[2] * r[2] - p[3] * r[3], p[0] * r[1] + p[1] * r[0] + p[2] * r[3] - p[3] * r[2],
    p[0] * r[2] - p[1] * r[3] + p[2] * r[0] + p[3] * r[1], p[0] * r[3] + p[1] * r[2] - p[2] * r[1] + p[3] * r[0]];
  return mul(q(Math.cos(c), 0, 0, Math.sin(c)), mul(q(Math.cos(b), 0, Math.sin(b), 0), q(Math.cos(a), Math.sin(a), 0, 0)));
}
