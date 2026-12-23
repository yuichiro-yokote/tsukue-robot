// 車内の犬 Go2 の気まぐれ。車掌とぶつからないよう、ガラス寄りの道を行き来する。動きは演出（go2.js）で、物理計算ではない
import { LEFT, RIGHT, FRONT } from './stages/train-layout.js';
const LANE = .36 - FRONT, wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI, clamp = (v, m) => Math.max(-m, Math.min(m, v));
export function createPet(go2, world, { random = Math.random } = {}) {
  const p = { x: 5.2, y: LANE, yaw: 0, v: 0, w: 0, mode: 'stand', look: 0, sway: null, plan: 'rest', driven: false, manual: null, goalY: null, errand: null, people: () => [], until: 2, goal: 5.2, t: 0, hold: 0 };
  const rest = (mode, sec) => { p.plan = 'rest'; p.mode = mode; p.until = p.t + sec; }, go = (x) => { p.plan = 'go'; p.goal = Math.max(LEFT + .6, Math.min(RIGHT - .6, x)); if (p.mode !== 'stand' && p.mode !== 'walk') p.hold = p.t + 1; p.mode = 'stand'; };
  p.call = (x) => { if (world.level <= 3) go(x); };
  p.goTo = (x, y) => { p.goal = x; p.goalY = Math.max(.3 - FRONT, Math.min(-1.45, y)); };
  p.update = (dt, sway, brain) => {
    p.t += dt; p.sway = sway; const dx = world.x - p.x, near = Math.abs(dx); let v = 0, w = 0;
    if (brain.dancing && p.plan === 'rest' && near < 3 && near > 1.05) { p.mode = 'sit'; p.until = p.t + 2; } // 踊りは、座って見る
    if (world.level > 3.2 && p.plan === 'go') rest('lie', 5); // 荒れた線路では伏せて待つ
    // 急ブレーキは、人より先に気づいて伏せる
    const b = world.t - world.brakeAt; if (!p.driven && b > -1 && b < 2) { if (p.mode !== 'lie') rest('lie', 3); }
    if (p.driven) { // 見る人が動かす。矢印キーか、指した床へ
      p.look *= Math.exp(-dt * 3); if (p.manual) { v = p.manual[0]; w = p.manual[1]; p.goalY = null; } else if (p.goalY !== null) { const gx = p.goal - p.x, gy = p.goalY - p.y, d = Math.hypot(gx, gy), e = wrap(Math.atan2(gy, gx) - p.yaw); if (d < .12) p.goalY = null; else { w = clamp(e * 3, 2.2); v = Math.abs(e) > .7 ? 0 : Math.min(.85, .2 + d) * Math.cos(e); } }
      p.mode = v || w || p.goalY !== null ? 'walk' : 'stand'; p.plan = 'drive';
    } else if (p.plan === 'drive') rest('stand', 2);
    if (p.plan === 'drive') { /* 上で決めた */ } else if (p.plan === 'rest') {
      const face = Math.atan2(world.y - p.y, dx), aim = brain.dancing || near < 2 ? wrap(face - p.yaw) : 0; p.look += (clamp(aim, .35) - p.look) * Math.min(1, dt * 2);
      if (p.t > p.until && !p.errand) { if (world.level > 3.2) rest('lie', 4); else if (brain.dancing) go(world.x + (dx > 0 ? -1.5 : 1.5)); else random() < .45 ? go(world.x + (random() < .5 ? -.95 : .95)) : go(LEFT + .8 + random() * (RIGHT - LEFT - 1.6)); }
    } else if (p.t > p.hold) {
      p.look *= Math.exp(-dt * 3); const d = p.goal - p.x, e = wrap((d > 0 ? 0 : Math.PI) + clamp((LANE - p.y) * (d > 0 ? 1.4 : -1.4), .5) - p.yaw);
      // 道が狭いので、ガラスの側を向いて回る。車掌のすぐ横では待つ
      if (Math.abs(d) < .12) { const r = random(); rest(r < .4 ? 'sit' : r < .65 ? 'lie' : 'stand', 3 + random() * 6); }
      else { w = clamp(e * 2.4, 1.5); v = Math.abs(e) > .6 ? 0 : Math.min(.62, .2 + Math.abs(d) * .6) * Math.cos(e); if (world.y < -2.25 && Math.sign(dx) === Math.sign(d) && near < .75) v = 0; }
      p.mode = 'walk';
    }
    p.v += (v - p.v) * Math.min(1, dt * 6); p.w += (w - p.w) * Math.min(1, dt * 8); if (p.plan === 'rest') p.v = p.w = 0;
    p.yaw = wrap(p.yaw + p.w * dt); p.x += Math.cos(p.yaw) * p.v * dt; p.y += Math.sin(p.yaw) * p.v * dt; p.y = Math.max(.24 - FRONT, p.y);
    if (p.driven) { p.x = Math.max(LEFT + .5, Math.min(RIGHT - .5, p.x)); p.y = Math.min(-1.4, p.y); for (const [x, y] of [[world.x, world.y], ...p.people()]) { const ex = p.x - x, ey = p.y - y, d = Math.hypot(ex, ey); if (d < .46 && d > .01) { p.x += ex / d * (.46 - d); p.y += ey / d * (.46 - d); } } p.y = Math.max(.24 - FRONT, Math.min(-1.4, p.y)); }
    go2.update(dt, p);
  };
  return p;
}
