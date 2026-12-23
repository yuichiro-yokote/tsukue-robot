// 立っている乗客の体と気まぐれ。車掌と同じ歩行ポリシーで、1人ずつ物理計算する。画面には触れない（crowd-worker.js と Node の試験から使う）
import { JOINTS, N, STEP } from './g1.js';
import { createWorld } from './world.js';
import { AISLE, PITCH, LEFT, RIGHT, OPEN, inRoom } from './stages/train-layout.js';
const J = Object.fromEntries(JOINTS.map((n, i) => [n, i])), wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI, clamp = (v, m) => Math.max(-m, Math.min(m, v));
const LANE = -1.42, HALL = OPEN[0] * PITCH, SIDE = 1.95; // 乗客は壁ぎわを歩き、廊下の中央を車掌にゆずる
const both = (p, r, y, e) => ({ left_shoulder_pitch: p, left_shoulder_roll: r, left_shoulder_yaw: -y, left_elbow: e, right_shoulder_pitch: p, right_shoulder_roll: -r, right_shoulder_yaw: y, right_elbow: e });
const BEHIND = both(.75, .12, .75, .75), CAMERA = both(-.55, .1, .5, -.75), CHEER = (t) => both(-.1, .3, .5, -.5 + .25 * Math.sin(t * 7));
const TALK = (t) => ({ right_shoulder_pitch: -.3, right_shoulder_roll: -.25, right_shoulder_yaw: .1, right_elbow: .1 + .3 * Math.sin(t * 3.1) }), WAVE = (t) => ({ right_shoulder_pitch: -.15, right_shoulder_roll: -1.25, right_shoulder_yaw: -1.45, right_elbow: -.1 + .38 * Math.sin(t * 8) });
export const SIZE = 38; // 1人ぶん：qpos 36個、状態、帽子の有無

export function createCrowd(mj, g1, weights, { guests, solids, random = Math.random, level = 1 }) {
  const near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) < d;
  const people = guests.map((g, i) => {
    const w = createWorld(mj, g1, weights, { solids, level, memory: 4 }); w.reset(g.x, g.y, g.yaw);
    return { i, g, w, home: { x: g.x, y: g.y, yaw: g.yaw }, state: 'stay', t: i * 2.7, path: [], at: { x: g.x, y: g.y, yaw: g.yaw }, until: 14 + random() * 20, moving: false, pose: null, falls: 0, helped: false };
  });
  const c = { people, out: new Float32Array(people.length * SIZE), events: [], crew: [], ready: true }; let move = null;
  const enter = (p, s, sec = 0) => { p.state = s; p.t0 = p.t; p.until = p.t + sec; };
  // 部屋の出入りは戸口の中心を通る
  const send = (p, to, then) => {
    const { x, y } = p.w, path = []; if (inRoom(y)) { const m = Math.round(x / PITCH) * PITCH; path.push([m, -.62], [m, LANE]); } else path.push([x, LANE]);
    if (inRoom(to.y)) { const m = Math.round(to.x / PITCH) * PITCH; path.push([m, LANE], [m, -.62]); } else path.push([to.x, LANE]); path.push([to.x, to.y]);
    p.path = path; p.at = to; p.then = then; p.pose = null; enter(p, 'walk');
  };
  const hold = (p) => { const { w, at } = p, dx = at.x - w.x, dy = at.y - w.y, a = Math.cos(w.yaw), s = Math.sin(w.yaw), e = wrap(at.yaw - w.yaw), d = Math.hypot(dx, dy); p.moving = p.moving ? d > .06 || Math.abs(e) > .1 : d > .17 || Math.abs(e) > .3; if (!p.moving) return w.cmd.fill(0); w.cmd[0] = clamp((dx * a + dy * s) * 1.6, .3); w.cmd[1] = clamp((-dx * s + dy * a) * 1.6, .25); w.cmd[2] = clamp(e * 2, .9); };
  const walk = (p) => {
    // 4秒たっても進んでいなければ、道を選び直す
    if (!p.mark || p.mark.t0 !== p.t0) p.mark = { t0: p.t0, t: p.t, x: p.w.x, y: p.w.y, yaw: p.w.yaw }; if (p.t - p.mark.t > 4) { const stuck = Math.hypot(p.w.x - p.mark.x, p.w.y - p.mark.y) < .12 && Math.abs(wrap(p.w.yaw - p.mark.yaw)) < .3; if (stuck) return send(p, p.at, p.then); p.mark = { t0: p.t0, t: p.t, x: p.w.x, y: p.w.y, yaw: p.w.yaw }; }
    const { w } = p, [x, y] = p.path[0], dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy), e = wrap(Math.atan2(dy, dx) - w.yaw);
    if (d < (p.path.length > 1 ? .2 : .15)) { p.path.shift(); if (!p.path.length) { w.cmd.fill(0); p.then ? p.then(p) : enter(p, 'stay', 12 + random() * 20); } return; }
    if (Math.abs(e) > .7) { w.cmd[0] = w.cmd[1] = 0; w.cmd[2] = clamp(e * 2, 1); } else { w.cmd[0] = .48 * Math.min(1, .35 + d) * Math.cos(e); w.cmd[1] = clamp(Math.sin(e) * d, .15); w.cmd[2] = clamp(e * 2, 1); }
  };
  const poseOf = (p, me) => { const { act } = p.g; if (p.state === 'cheer') return CHEER; if (p.state === 'wave') return WAVE; if (p.state !== 'stay' || me.level > 2.6) return null; return act === 'gaze' ? () => BEHIND : act === 'photo' ? () => CAMERA : act === 'chat' ? (((p.t + (p.g.late ?? 0)) % 11) < 5 ? TALK : null) : null; };
  // me：車掌の様子 { t, level, brakeAt, x, y, fallen, program: 踊りの番号, frame }。踊りは、車掌が始めたときに同時に始める
  c.dance = (move_) => { move = move_; c.crew = people.filter((p) => p.g.act === 'chat' && !p.w.fallen && !p.w.rising).slice(0, 2); c.crew.forEach((p, k) => { p.spot = { x: HALL + (k ? SIDE : -SIDE) - move.box[1], y: AISLE + .1 + move.box[0], yaw: -Math.PI / 2 }; send(p, p.spot, (q) => enter(q, 'ready')); }); };
  c.endDance = () => { move = null; for (const p of c.crew) if (['ready', 'dance', 'walk'].includes(p.state)) { p.w.stopDance(); p.at = { x: p.w.x, y: p.w.y, yaw: -Math.PI / 2 }; enter(p, 'rest', 3.5); } c.crew = []; };
  // まぎれた1体。全員が並び、1人だけ録画の動きに入れ替わる。録画の人は物理計算を止めるので、揺れに踏ん張らない
  const REC = 170, line = (p) => { const o = [...people].sort((a, b) => a.w.x - b.w.x).indexOf(p); return { x: HALL + (o - (people.length - 1) / 2) * 1.02, y: -1.66, yaw: -Math.PI / 2 }; };
  c.game = () => { c.play = { phase: 'gather', fake: -1, rec: [], n: 0 }; const to = people.map(line); people.forEach((p, k) => { p.line = to[k]; if (!p.w.fallen && !p.w.rising && p.state !== 'up') send(p, p.line, (q) => enter(q, 'line')); }); };
  c.nextRound = () => { if (c.play) c.play = { phase: 'gather', fake: -1, rec: [], n: 0, before: c.play.fake }; };
  c.endGame = () => { if (!c.play) return; c.play = null; for (const p of people) if (p.state === 'line' || p.state === 'walk') { p.at = { x: p.w.x, y: p.w.y, yaw: -Math.PI / 2 }; enter(p, 'rest', 1 + p.i * 1.5); } };
  const referee = () => {
    const g = c.play, still = (p) => p.state === 'line' && Math.hypot(p.w.x - p.line.x, p.w.y - p.line.y) < .28; if (g.phase === 'gather') { g.t = (g.t ?? 0) + STEP; const here = people.filter(still); g.n = here.length === people.length || (g.t > 30 && here.length >= 2) ? g.n + 1 : 0; if (g.n > 45) { const rest = here.filter((p) => p.i !== g.before), list = rest.length ? rest : here; // 長く待ってもそろわなければ、いる人だけで始める
      g.fake = list[Math.floor(random() * list.length)].i; g.phase = 'record'; } }
    else if (g.phase === 'record') { const p = people[g.fake]; if (!still(p)) { g.phase = 'gather'; g.n = 0; g.rec = []; g.fake = -1; } else { g.rec.push(Float64Array.from(p.w.data.qpos.subarray(0, 36))); if (g.rec.length === REC) { g.phase = 'guess'; g.n = 0; } } }
    else g.n++;
  };
  c.step = (me) => {
    c.events.length = 0;
    if (move && me.frame !== null && me.round !== c.round) { c.round = me.round; for (const p of c.crew) if (p.state === 'ready' || p.state === 'dance') { p.w.poseW.fill(0); p.w.dancer.start(move.data, p.w.x, p.w.y, -Math.PI / 2, Math.max(1, -me.frame)); enter(p, 'dance'); } } if (!move) c.round = 0; if (c.play) referee();
    for (const p of people) {
      if (c.play?.phase === 'guess' && c.play.fake === p.i) { const k = c.play.n % (REC * 2 - 2), o = p.i * SIZE; c.out.set(c.play.rec[k < REC ? REC - 1 - k : k - REC + 1], o); c.out[o + 36] = 0; continue; }
      const { w } = p; p.t += STEP; w.t = me.t; w.level = me.level; w.brakeAt = me.brakeAt;
      if (w.rising) { /* 起き上がり中 */ } else if (w.fallen) {
        if (p.state !== 'fallen') { p.falls++; w.stopDance(); w.poseW.fill(0); w.cmd.fill(0); p.helped = false; enter(p, 'fallen'); c.events.push({ type: 'fall', i: p.i, x: w.x, y: w.y }); }
        // 車掌が来てくれたら、すぐ起きる。来なければ、しばらくして自分で起きる
        if (near(me, w, 1.45) && !me.fallen && p.t - p.t0 > 1.4 && !p.helped) { p.helped = true; p.wait = p.t - p.t0 + 1.3; }
        if (p.t - p.t0 > (c.play ? 2 : p.helped ? p.wait : me.coming ? 24 : 9) && !(me.level > 4 && p.t - p.t0 < 12)) { const m = Math.round(w.x / PITCH) * PITCH; inRoom(w.y) ? w.standUp(m, -.4) : w.standUp(Math.max(LEFT + .5, Math.min(RIGHT - .5, w.x)), Math.min(-1.4, Math.max(-2.3, w.y))); enter(p, 'up'); }
      } else if (p.state === 'up' || p.state === 'fallen') { p.at = { x: w.x, y: w.y, yaw: p.helped ? Math.atan2(me.y - w.y, me.x - w.x) : w.yaw }; p.moving = true; enter(p, p.helped ? 'wave' : 'rest', p.helped ? 3.2 : 1.5); c.events.push({ type: 'up', i: p.i }); }
      else if (p.state === 'walk') { walk(p); if (p.t - p.t0 > 60) { p.at = { x: w.x, y: w.y, yaw: w.yaw }; enter(p, 'rest', 2); } }
      else if (p.state === 'dance') { if (!w.dancer.on) enter(p, 'rest', 3); }
      else { hold(p);
        if (c.play) { if (p.state !== 'line' && p.t > p.t0 + 1) send(p, p.line, (q) => enter(q, 'line')); } else if (p.state !== 'ready' && p.t > p.until) {
          const home = Math.hypot(p.home.x - w.x, p.home.y - w.y) < .5;
          if (p.state !== 'stay' || !home) { if (home) { p.at = p.home; enter(p, 'stay', 18 + random() * 25); } else send(p, p.home); }
          else if (me.level <= 2.5 && !move && people.filter((q) => q.state === 'walk').length < 1) { // 車内を散歩して、ガラスか窓の前で立ち止まる
            const x = Math.max(LEFT + .8, Math.min(RIGHT - .8, p.home.x + (random() < .5 ? -1 : 1) * (1.6 + random() * 2.6))); send(p, { x, y: LANE - .1, yaw: -Math.PI / 2 }, (q) => enter(q, random() < .4 ? 'wave' : 'rest', 5 + random() * 4));
          } else p.until = p.t + 6;
        } }
      // 腕の動きを重ねる
      const f = poseOf(p, me), v = f ? f(p.t) : null; if (!w.dancer.on) for (let j = 0; j < N; j++) { const on = v && JOINTS[j] in v; if (on) w.pose[j] = w.poseW[j] < .01 ? v[JOINTS[j]] : w.pose[j] + (v[JOINTS[j]] - w.pose[j]) * .22; w.poseW[j] += ((on ? 1 : 0) - w.poseW[j]) * .05; }
      if (move && p.state === 'stay' && p.g.act !== 'chat' && me.frame !== null && near(me, w, 6)) p.at = { ...p.home, yaw: p.home.yaw }; w.step();
      const o = p.i * SIZE; c.out.set(w.data.qpos.subarray(0, 36), o); c.out[o + 36] = w.fallen ? 1 : w.rising ? 2 : 0;
    }
    c.ready = !c.crew.length || c.crew.every((p) => p.state !== 'walk');
    return c.out;
  };
  return c;
}
