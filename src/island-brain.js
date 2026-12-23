// 無人島での過ごし方。波打ちぎわを散歩し、海を眺め、流れ着いた瓶を見つけると読みに行く。
// ここで決めるのは歩く速さと腕の向きだけで、砂の上で転ばずに歩くのは歩行ポリシーの仕事
import { JOINTS } from './g1.js';
import { WAVE, SALUTE, POINT, LOOKOUT, BOW } from './brain.js';
const wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI, clamp = (v, m) => Math.max(-m, Math.min(m, v));
export const LETTERS = ['「次の駅は、海のまんなかです」', '「帽子をなくしました。見つけたら、かぶっていてください」', '「こちらは、よく揺れます。そちらは揺れませんか」', '「検札に来ました。切符は、貝がらでかまいません」', '「きのう、Go2が海へ向かって走りました。着きましたか」', '「踊りの相手をさがしています。砂の上でもかまいません」'];
export function createIslandBrain(w, ground, { random = Math.random, quick = 2 } = {}) {
  const b = { state: 'idle', until: 2, path: [], spot: null, t: 0, eyes: 1, falls: 0, trips: 0, bottle: null, read: 0, manual: null, moving: false, walked: 0 }; const vel = [0, 0]; let pose = null, start = 0, nextBottle = 25, letter = Math.floor(random() * LETTERS.length);
  const setPose = (f) => { if (pose !== f) { pose = f; start = b.t; } }, out = (x, y) => Math.atan2(y, x); // 島の中心から見て外（海）の向き
  const enter = (s, sec) => { b.state = s; b.until = b.t + sec; };
  // 海ぞいで、まわりに余裕のある立ち場所を選ぶ
  const shore = () => { for (let i = 0; i < 300; i++) { const a = random() * 2 * Math.PI, r = 4 + random() * 4, x = r * Math.cos(a), y = r * Math.sin(a); if (ground.open(x, y) && ground.room(x, y) >= .4 && ground.steep(x, y) < (i < 200 ? 1.6 : 3) && Math.hypot(x - w.x, y - w.y) > 1.5 && Math.hypot(x - w.x, y - w.y) < 7) return [x, y]; } return ground.snap(w.x, w.y, .4); };
  b.goTo = (x, y, spot) => { b.path = ground.route(w.x, w.y, x, y); b.spot = { name: 'sea', yaw: out(x, y), ...spot, x, y }; b.state = 'walk'; b.t0 = b.t; b.stuck = [w.x, w.y, b.t]; setPose(null); };
  b.snap = (x, y) => ground.snap(x, y, .3);
  b.goPoint = (x, y) => { b.asked = b.t; const p = b.snap(x, y); b.goTo(...p, { name: 'asked' }); };
  b.greet = (cam) => { if (['fallen', 'rise'].includes(b.state)) return; b.path = []; b.spot = { name: 'greet', x: w.x, y: w.y, yaw: cam ? Math.atan2(cam[1] - w.y, cam[0] - w.x) : out(w.x, w.y) }; b.state = 'turn'; b.t0 = b.t; b.hello = random() < .5 ? SALUTE : WAVE; setPose(null); };
  // 瓶が流れ着く
  b.wash = () => { let [x, y] = shore(); const u = x / Math.hypot(x, y), v = y / Math.hypot(x, y); for (let i = 0; i < 60 && ground.at(x, y) > ground.sea + .025; i++) { x += u * .05; y += v * .05; } b.bottle = { x, y, yaw: random() * 6.3, t: b.t, letter: LETTERS[letter++ % LETTERS.length] }; };
  const next = () => {
    if (b.bottle && !b.bottle.open) { const o = b.bottle, a = out(o.x, o.y) + Math.PI, p = ground.snap(o.x + .55 * Math.cos(a), o.y + .55 * Math.sin(a), .2); return b.goTo(...p, { name: 'bottle', yaw: Math.atan2(o.y - p[1], o.x - p[0]) }); }
    const p = shore(), r = random(); b.goTo(...p, { name: r < .6 ? 'sea' : r < .8 ? 'point' : 'palm', yaw: r < .8 ? out(...p) : out(...p) + Math.PI });
  };
  const holdAt = (s) => { const dx = s.x - w.x, dy = s.y - w.y, c = Math.cos(w.yaw), n = Math.sin(w.yaw), e = wrap(s.yaw - w.yaw), d = Math.hypot(dx, dy); b.moving = b.moving ? d > .12 || Math.abs(e) > .15 : d > .3 || Math.abs(e) > .35; if (!b.moving) return w.cmd.fill(0); w.cmd[0] = clamp((dx * c + dy * n) * 1.4, .3); w.cmd[1] = clamp((-dx * n + dy * c) * 1.4, .2); w.cmd[2] = clamp(e * 2, .8); };
  b.step = (dt) => {
    b.t += dt; if (!b.bottle && b.t > nextBottle) b.wash(); if (b.bottle?.open && b.t > b.bottle.open + 14) { b.bottle = null; nextBottle = b.t + 45 + random() * 40; }
    if (w.rising) { b.state = 'rise'; vel.fill(0); return; }
    if (w.fallen) { if (b.state !== 'fallen') { b.state = 'fallen'; b.falls++; b.t0 = b.t; setPose(null); } w.cmd.fill(0); w.poseW.fill(0); if (b.t - b.t0 > 1.6) { const p = ground.snap(w.x, w.y, .3); w.standUp(...p); } return; }
    if (b.state === 'rise') { enter('look', 2.5); b.spot = { name: 'rest', x: w.x, y: w.y, yaw: w.yaw }; }
    if (b.manual) { b.state = 'manual'; setPose(null); for (let k = 0; k < 3; k++) w.cmd[k] = b.manual[k]; if (!ground.open(w.x + .45 * Math.cos(w.yaw) * Math.sign(w.cmd[0]), w.y + .45 * Math.sin(w.yaw) * Math.sign(w.cmd[0]))) w.cmd[0] = 0; const s = Math.sign(w.cmd[1]); if (s && !ground.open(w.x - .4 * s * Math.sin(w.yaw), w.y + .4 * s * Math.cos(w.yaw))) w.cmd[1] = 0; b.until = b.t + 3; }
    else if (b.state === 'manual') { w.cmd.fill(0); if (b.t > b.until) next(); }
    else if (b.state === 'walk') {
      while (b.path.length > 1 && Math.hypot(b.path[0][0] - w.x, b.path[0][1] - w.y) < .3) b.path.shift(); const [x, y] = b.path[0], dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy), e = wrap(Math.atan2(dy, dx) - w.yaw);
      if (b.path.length === 1 && d < .22) { b.trips++; b.state = 'turn'; b.t0 = b.t; } else { const v = Math.abs(e) > .8 ? 0 : (b.path.length > 1 ? .5 : .5 * Math.min(1, .4 + d)) * Math.cos(e); w.cmd[0] = v; w.cmd[1] = 0; w.cmd[2] = clamp(e * 2, .9); }
      if (b.t - b.stuck[2] > 6) { if (Math.hypot(w.x - b.stuck[0], w.y - b.stuck[1]) < .25 && Math.abs(e) < .8) { b.jams = (b.jams ?? 0) + 1; next(); } else b.stuck = [w.x, w.y, b.t]; } // 進めないときは、行き先を変える
    } else if (b.state === 'turn') { holdAt(b.spot); if (Math.abs(wrap(b.spot.yaw - w.yaw)) < .35 || b.t - b.t0 > 9) {
      const n = b.spot.name; if (n === 'greet') { enter('look', 4); setPose(b.hello); } else if (n === 'bottle' && b.bottle && !b.bottle.open) { enter('look', 9); setPose(BOW); b.bottle.open = b.t; b.read++; b.onLetter?.(b.bottle.letter); } else if (n === 'point') { enter('look', 6); setPose(POINT); } else if (n === 'sea') { enter('look', 9 + random() * 8); setPose(LOOKOUT); } else enter('look', 5 + random() * 3); } }
    else if (b.state === 'look') { holdAt(b.spot); if (pose === BOW && b.t - start > 2.6) setPose(null); if (b.t > b.until) next(); }
    else { w.cmd.fill(0); if (b.t > b.until) next(); }
    // 砂の傾きで流されたら、狙いの速さとの差をすぐに指令で打ち消す（座標は地面に固定）。戻さないと、弱い指令では足を出さず、坂の下へ倒れていく
    { const c = Math.cos(w.yaw), n = Math.sin(w.yaw), v = w.data.qvel, [f, l] = w.cmd, k = Math.min(1, dt * 8); vel[0] += (v[0] - vel[0]) * k; vel[1] += (v[1] - vel[1]) * k; const want = [f * c - l * n, f * n + l * c];
      const add = [0, 1].map((q) => { const e = want[q] - vel[q]; return Math.sign(e) * Math.max(0, Math.abs(e) - .05) * quick; }); if (f || l || w.cmd[2] || Math.hypot(...add) > .06) { w.cmd[0] = clamp(f + add[0] * c + add[1] * n, .8); w.cmd[1] = clamp(l - add[0] * n + add[1] * c, .5); } }
    const p = pose?.(b.t - start) ?? {}; JOINTS.forEach((n, j) => { const on = n in p; if (on) w.pose[j] = w.poseW[j] < .01 ? p[n] : w.pose[j] + (p[n] - w.pose[j]) * Math.min(1, dt * 12); w.poseW[j] += ((on ? 1 : 0) - w.poseW[j]) * Math.min(1, dt * 2.5); });
  };
  return b;
}
