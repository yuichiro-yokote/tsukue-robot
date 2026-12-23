// 客車の寸法と当たり判定。x は進行方向、y は窓側が正、z は上 [m]。画面側（three.js）では (x, z, -y) になる
// FRONT は手前のガラスの位置。OPEN は座席と机のない広間
export const ROOMS = 6, PITCH = 2.82, FRONT = 3.0, AISLE = -1.98, LEFT = -1.38, RIGHT = PITCH * (ROOMS - 1) + 1.38, OPEN = [3];
const solids = [[LEFT - .1, RIGHT + .1, 1.2, 1.3, 0, 2.4], [LEFT - .1, RIGHT + .1, -FRONT - .1, -FRONT, 0, 2.4], [LEFT - .1, LEFT, -FRONT, 1.2, 0, 2.4], [RIGHT, RIGHT + .1, -FRONT, 1.2, 0, 2.4]];
for (let i = 0; i < ROOMS; i++) {
  const X = i * PITCH, b = (x0, x1, ...r) => solids.push([X + x0, X + x1, ...r]);
  b(-1.41, -.54, -1.04, -.99, 0, 2.1); b(.54, 1.41, -1.04, -.99, 0, 2.1);          // 廊下との仕切り
  if (!OPEN.includes(i)) {
    b(-1.41, -.62, -.9, 1.15, 0, .47); b(.62, 1.41, -.9, 1.15, 0, .47);            // 座席
    b(-.46, .46, .05, 1.2, .6, .67);                                               // 机
  }
  if (i) b(-1.45, -1.37, -1.0, 1.2, 0, 2.4);                                       // 部屋の境
}
export { solids };
// 立ち寄る場所。path は廊下から入るときに通る点。始めの ROOMS 個は、部屋の順の window
export const spots = [];
for (let i = 0; i < ROOMS; i++) spots.push({ name: 'window', room: i, x: i * PITCH, y: -.55, yaw: Math.PI / 2, door: [i * PITCH, AISLE] });
for (let i = 0; i < ROOMS * 2 - 1; i++) spots.push({ name: 'glass', x: i * PITCH / 2, y: AISLE - .15, yaw: -Math.PI / 2 });
for (let i = 0; i < ROOMS; i++) spots.push({ name: 'rest', x: i * PITCH - .7, y: AISLE, yaw: -Math.PI / 2 + .5 });
// 乗客。座る人は side（進行方向の前後どちらの座席か）と y、立つ人は x, y, yaw で決める。ticket の席には車掌が切符を見に来る
const sit = (room, side, y, act, o) => ({ pose: 'sit', act, x: room * PITCH + side * .95, y, yaw: side > 0 ? Math.PI : 0, room, side, ...o }), stand = (x, y, yaw, act, o) => ({ pose: 'stand', act, x, y, yaw, ...o });
const hall = OPEN[0] * PITCH, wall = PITCH * 3.5;
export const guests = [
  sit(0, -1, -.36, 'idle', { ticket: true }), sit(0, 1, .42, 'tea'), sit(1, 1, -.36, 'idle', { ticket: true }), sit(2, -1, -.36, 'tea', { ticket: true }), sit(2, 1, .42, 'read'),
  sit(4, 1, -.36, 'doze'), sit(4, -1, .42, 'idle'), sit(5, -1, .42, 'read'),
  stand(hall - .62, .72, Math.PI / 2 - .12, 'gaze'), stand(hall + .02, .8, Math.PI / 2, 'child', { size: .66 }),      // 広間の窓辺の親子
  stand(wall - .42, -1.33, -.25, 'chat'), stand(wall + .42, -1.33, Math.PI + .25, 'chat', { late: 3.4 }),            // 廊下で立ち話
  stand(RIGHT - .62, -1.42, -Math.PI / 2 - .3, 'photo'),                                                              // こちらへ写真機を向ける人
];
guests.forEach((s, i) => { if (s.ticket) spots.push({ name: 'check', seat: i, x: s.room * PITCH - s.side * .12, y: -.6, yaw: s.side > 0 ? 0 : Math.PI, door: [s.room * PITCH, AISLE] }); });
export const inRoom = (y) => y > -1.12;
