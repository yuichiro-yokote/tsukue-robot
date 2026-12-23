// ロボットの気まぐれ。行き先を選び、着いたら窓の外を見る・こちらに手を振る・休む。
// ここで決めるのは「どの速さで歩くか」と「腕や腰の向き」だけで、転ばずに歩くのは歩行ポリシーの仕事
import { JOINTS } from './g1.js';
import { DANCES } from './dance.js';
import { spots, AISLE, PITCH, ROOMS, LEFT, RIGHT, FRONT, OPEN, inRoom } from './stages/train-layout.js';
const J = Object.fromEntries(JOINTS.map((n, i) => [n, i])), wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI, clamp = (v, m) => Math.max(-m, Math.min(m, v));
const WAVE = (t) => ({ right_shoulder_pitch: -.15, right_shoulder_roll: -1.25, right_shoulder_yaw: -1.45, right_elbow: -.1 + .38 * Math.sin(t * 8), right_wrist_roll: 1.2 });
// 敬礼、指差し確認（腕を伸ばして前を指し、ゆっくり左右へ）、懐中時計を見る
const SALUTE = () => ({ right_shoulder_pitch: -.25, right_shoulder_roll: -1.5, right_shoulder_yaw: -.75, right_elbow: -1.0, right_wrist_roll: -.3 });
const POINT = (t) => ({ right_shoulder_pitch: -1.6, right_shoulder_roll: -.1, right_shoulder_yaw: 0, right_elbow: 1.45, waist_yaw: .5 * Math.sin(Math.max(0, t - .8) * 1.1) });
const CLOCK = () => ({ left_shoulder_pitch: -.55, left_shoulder_roll: .12, left_shoulder_yaw: -.7, left_elbow: -.25, left_wrist_roll: -.6, waist_pitch: .14 });
// 手を後ろに組んで外を見る。腕を前に出すと重心が前へ寄り、足が前へ流れて机に当たる（tools/check-turn.mjs で測定）
const LOOKOUT = () => ({ left_shoulder_pitch: .75, left_shoulder_roll: .12, left_shoulder_yaw: -.75, left_elbow: .75, right_shoulder_pitch: .75, right_shoulder_roll: -.12, right_shoulder_yaw: .75, right_elbow: .75 });
// 検札（ひじから先だけを前に出す。腕を伸ばすと重心が前へ寄り、座席に当たって転ぶ）：敬礼して、切符を受け取り、はさみを2回入れて、もう一度敬礼する
const SNIP = [2.5, 3.2], PUNCH = (t) => t < 1.2 || t > 4.3 ? SALUTE() : { right_shoulder_pitch: .12, right_shoulder_roll: -.08, right_shoulder_yaw: .3, right_elbow: -.1 + (SNIP.some((s) => t > s && t < s + .16) ? -.2 : 0), left_shoulder_pitch: .12, left_shoulder_roll: .08, left_shoulder_yaw: -.3, left_elbow: -.05 };
const BOW = (t) => ({ waist_pitch: .42 * Math.sin(Math.min(1, t / 1.8) * Math.PI), right_shoulder_pitch: -.2, right_shoulder_yaw: .9, right_elbow: -.2 });
// 起き上がったら、上着のほこりを払い、帽子を直して、敬礼する
const TIDY = (t) => t < 1.5 ? { left_shoulder_pitch: -.1, left_shoulder_roll: .1, left_shoulder_yaw: -.5, left_elbow: -.35 + .22 * Math.sin(t * 13), right_shoulder_pitch: -.1, right_shoulder_roll: -.1, right_shoulder_yaw: .5, right_elbow: -.35 - .22 * Math.sin(t * 13) } : t < 2.9 ? { ...SALUTE(), waist_yaw: .12 * Math.sin((t - 1.5) * 5) } : SALUTE();
const LEND = (t) => ({ waist_pitch: .2 * Math.min(1, t), right_shoulder_pitch: -.35, right_shoulder_roll: -.15, right_shoulder_yaw: .1, right_elbow: .55 });
const DOZE = (t) => ({ waist_pitch: .2 + .05 * Math.sin(t * 1.3), left_shoulder_pitch: .15, right_shoulder_pitch: .15, left_elbow: 1.25, right_elbow: 1.25 });

export { WAVE, SALUTE, POINT, LOOKOUT, BOW };
export function createBrain(w, { random = Math.random } = {}) {
  const pick = (a) => a[Math.floor(random() * a.length)];
  const b = { state: 'idle', until: 1.5, path: [], spot: null, hold: null, manual: null, t: 0, eyes: 1, look: [0, 0], falls: 0, lastSpot: null, guest: -1, snips: 0, helps: 0, keep: false, dancing: null };
  let pose = null, poseStart = 0;
  const setPose = (f) => { b.prop = f === CLOCK ? 'watch' : f === PUNCH ? 'punch' : null; if (pose !== f) { pose = f; poseStart = b.t; } };
  b.goTo = (spot) => {
    const p = []; const y = w.y, x = w.x;
    if (inRoom(y)) { const c = Math.round(x / PITCH) * PITCH; if (y > -.8) p.push([c, -.64]); p.push([c, AISLE]); } // 戸口は中心を通る
    if (spot.door) p.push(spot.door);
    p.push([spot.x, spot.y]);
    b.path = p; b.spot = spot; b.anchor = null; b.state = 'walk'; b.hold = null; b.t0 = b.t; setPose(null);
  };
  // 床の点を、実際に立てる場所へ寄せる
  b.snap = (x, y) => { x = Math.max(LEFT + .4, Math.min(RIGHT - .4, x)); if (inRoom(y)) { const s = spots[Math.max(0, Math.min(ROOMS - 1, Math.round(x / PITCH)))]; return [s.x, s.y]; } return [x, Math.max(.38 - FRONT, Math.min(-1.75, y))]; };
  b.goPoint = (x, y) => { // 見る人が床を指したとき
    b.asked = b.t;
    [x, y] = b.snap(x, y);
    if (inRoom(y)) { const i = Math.max(0, Math.min(ROOMS - 1, Math.round(x / PITCH))); b.goTo({ ...spots[i] }); }
    else b.goTo({ name: 'glass', x, y, yaw: -Math.PI / 2 });
  };
  const enter = (name, sec) => { b.state = name; b.until = b.t + sec; };
  b.greet = (force = false) => { // ガラスをたたかれたとき
    if (b.state === 'fallen' || b.state === 'rise' || b.dancing || (!force && b.spot?.name === 'dance' && b.state !== 'wave' && b.state !== 'watch')) return; b.path = []; b.hold = [w.x, w.y]; b.spot = { name: 'glass', x: w.x, y: w.y, yaw: -Math.PI / 2 }; b.state = 'turn'; b.t0 = b.t; b.next = random() < .6 ? SALUTE : WAVE; setPose(null);
  };
  b.announce = () => { if (['idle', 'walk', 'wave', 'watch', 'rest'].includes(b.state) && !inRoom(w.y)) { b.greet(); b.next = POINT; } }; // 次の土地が近づいたとき
  // 広間の前まで行って踊る。続けられない揺れのときは、始めない
  const HALL = [OPEN[0] * PITCH, AISLE - .1]; b.canDance = () => w.level <= 3.2; b.moves = new Map(); b.load = null; b.crewReady = () => true; b.others = () => [];
  b.dance = (id) => {
    const d = DANCES.find((q) => q.id === id); if (!d || !b.canDance() || w.fallen || w.rising) return false; b.manual = null; b.program = d;
    const lead = () => { if (b.program === d) b.onDance?.(d, b.moves.get(id)); }; if (b.moves.has(id)) lead(); else b.load(d).then((m) => { b.moves.set(id, m); lead(); }, () => { if (b.program === d) { b.program = null; b.greet(true); b.onDanceError?.(); } });
    b.goTo({ name: 'dance', x: HALL[0] - d.box[1], y: HALL[1] + d.box[0], yaw: -Math.PI / 2 }); return true;
  };
  const begin = () => { const d = b.program; w.dancer.start(b.moves.get(d.id), w.x, w.y, -Math.PI / 2); b.dancing = { d, t: 0, beat: 0, round: 1 }; b.state = 'dance'; setPose(null); w.cmd.fill(0); };
  b.stopDance = () => { if (!b.dancing) return; b.dancing = null; w.stopDance(); b.spot = { name: 'glass', x: w.x, y: w.y, yaw: -Math.PI / 2 }; b.hold = [w.x, w.y]; enter('wave', 4.2); setPose(null); b.bow = b.t + 1.5; };
  // 乗客が転んだら、手を貸しに行く。見る人が歩かせた直後と、踊りの前後は行かない
  b.help = (x, y) => { if (!['idle', 'walk', 'wave', 'watch', 'rest', 'check', 'window'].includes(b.state) || ['dance', 'help'].includes(b.spot?.name) || b.t - (b.asked ?? -99) < 9 || w.level > 3 || Math.abs(x - w.x) > 8) return false; const m = Math.round(x / PITCH);
    if (inRoom(y)) { if (!OPEN.includes(m)) return false; b.goTo({ name: 'help', x: m * PITCH, y: -.4, yaw: Math.atan2(y + .4, x - m * PITCH), door: [m * PITCH, AISLE] }); b.next = LEND; return true; }
    const s = w.x < x ? -1 : 1, X = Math.max(LEFT + .4, Math.min(RIGHT - .4, x + s * .95)); b.goTo({ name: 'help', x: X, y: AISLE, yaw: Math.atan2(y - AISLE, x - X) }); b.next = LEND; return true; };
  b.poses = { BOW, PUNCH, WAVE, SALUTE, POINT, CLOCK, LOOKOUT, DOZE };
  const next = () => {
    if (b.keep) return enter('watch', 3); // その場で見守る
    // 揺れが強いときは、両手がふさがる検札を休む
    const near = b.lastSpot, list = spots.filter((s) => s !== near && Math.abs(s.x - w.x) < 6.5), r = random();
    const kind = r < .4 && w.level <= 1.5 ? 'check' : r < .64 ? 'window' : r < .9 ? 'glass' : 'rest'; const s = list.filter((s) => s.name === kind);
    b.goTo(b.lastSpot = pick(s.length ? s : list));
  };
  // 目標の場所と向きを保つ。ずれが小さいときは足踏みをしないように止まる
  const holdAt = (x, y, yaw) => {
    const dx = x - w.x, dy = y - w.y, c = Math.cos(w.yaw), s = Math.sin(w.yaw), e = wrap(yaw - w.yaw), d = Math.hypot(dx, dy);
    b.moving = b.moving ? d > .06 || Math.abs(e) > .1 : d > .17 || Math.abs(e) > .3;
    if (!b.moving) return w.cmd.fill(0);
    w.cmd[0] = clamp((dx * c + dy * s) * 1.6, .3); w.cmd[1] = clamp((-dx * s + dy * c) * 1.6, .25); w.cmd[2] = clamp(e * 2, .9);
  };
  b.step = (dt) => {
    b.t += dt; b.eyes += ((b.state === 'rest' ? .12 : 1) - b.eyes) * Math.min(1, dt * 3);
    if (w.rising) { b.state = 'rise'; return; }
    if (w.fallen) {
      if (b.state !== 'fallen') b.again = !b.dancing && b.spot?.name === 'dance' ? b.program?.id : null; // 踊りに向かう途中で転んだら、起きてから向かい直す
      b.dancing = null; w.stopDance(); if (b.state !== 'fallen') { b.state = 'fallen'; b.falls++; b.t0 = b.t; setPose(null); } w.cmd.fill(0); w.poseW.fill(0);
      // 少し寝ころんでから、家具のない所で立ち上がる
      if (b.t - b.t0 > 1.6) { const i = Math.max(0, Math.min(ROOMS - 1, Math.round(w.x / PITCH))), x = Math.max(LEFT + .4, Math.min(RIGHT - .4, w.x)); inRoom(w.y) ? w.standUp(i * PITCH, -.6) : w.standUp(x, AISLE); }
      return;
    }
    if (b.state === 'rise') { b.state = 'idle'; const id = b.again; b.again = null; if (!id || !b.dance(id)) { b.greet(true); b.next = TIDY; } }
    if (b.dancing && (b.manual || b.state !== 'dance')) { b.dancing = null; w.stopDance(); }
    if (b.bow && b.t > b.bow) { b.bow = 0; if (b.state === 'wave') setPose(BOW); }
    if (b.manual) { b.state = 'manual'; setPose(null); w.cmd[0] = b.manual[0]; w.cmd[1] = b.manual[1]; w.cmd[2] = b.manual[2]; b.until = b.t + 3; }
    else if (b.state === 'manual') { w.cmd.fill(0); if (b.t > b.until) next(); }
    else if (b.state === 'walk') {
      const [x, y] = b.path[0], block = b.others().some(([ox, oy]) => { const ax = ox - w.x, ay = oy - w.y, l = Math.hypot(x - w.x, y - w.y) || 1, along = (ax * (x - w.x) + ay * (y - w.y)) / l, side = Math.abs(ax * (y - w.y) - ay * (x - w.x)) / l; return along > .1 && along < .8 && side < .38; }); b.wait = block ? (b.wait ?? 0) + dt : 0; // 前に人がいたら、少し待つ
      const dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy), e = wrap(Math.atan2(dy, dx) - w.yaw), last = b.path.length === 1;
      if (d < (last ? .16 : inRoom(y) || b.spot.door ? .13 : .22)) { b.path.shift(); if (!b.path.length) { b.hold = [b.spot.x, b.spot.y]; b.state = 'turn'; b.t0 = b.t; } }
      else if (block && b.wait < 4) w.cmd.fill(0);
      else if (Math.abs(e) > (b.anchor ? .35 : .7)) { // その場で回る。横へ流れて座席に当たらないよう、回り始めた位置を保つ
        b.anchor ??= inRoom(w.y) ? [Math.round(w.x / PITCH) * PITCH, w.y > -.95 ? -.62 : AISLE] : [w.x, Math.min(w.y, AISLE + .1)]; const ax = b.anchor[0] - w.x, ay = b.anchor[1] - w.y, c = Math.cos(w.yaw), s = Math.sin(w.yaw);
        w.cmd[0] = clamp(ax * c + ay * s, .18); w.cmd[1] = clamp(-ax * s + ay * c, .15); w.cmd[2] = clamp(e * 2, 1);
      } else { b.anchor = null; const v = .55 * Math.min(1, .35 + d) * Math.cos(e); w.cmd[0] = v; w.cmd[1] = v ? clamp(Math.sin(e) * d, .15) : 0; w.cmd[2] = clamp(e * 2, 1); }
      if (b.t - b.t0 > 45) { b.state = 'idle'; b.until = b.t + 1; }
    } else if (b.state === 'turn') {
      holdAt(...b.hold, b.spot.yaw); if (Math.abs(wrap(b.spot.yaw - w.yaw)) < .25 || b.t - b.t0 > 12) {
        if (b.spot.name === 'window') { enter('window', 9 + random() * 8); setPose(LOOKOUT); } else if (b.spot.name === 'dance') { if (b.moves.has(b.program?.id) && (b.crewReady() || b.t - b.t0 > 14) && Math.hypot(w.cmd[0], w.cmd[1], w.cmd[2]) < .3) begin(); } else if (b.spot.name === 'check') { enter('check', 5.6); setPose(PUNCH); b.guest = b.spot.seat; b.cut = 0; } else if (b.spot.name === 'rest') { enter('rest', 10 + random() * 8); setPose(DOZE); } else { if (b.spot.name === 'help') b.helps++; enter('wave', 4.5); setPose(b.next ?? pick([WAVE, SALUTE, SALUTE, POINT, CLOCK])); b.next = null; }
      }
    } else if (b.state === 'dance') {
      const D = b.dancing, d = D.d, m = b.moves.get(d.id); D.t = Math.max(0, w.dancer.frame * .02) + (D.round - 1) * (m.sec + .7); D.beat = Math.max(0, (D.t - d.off) * d.bpm / 60);
      if (w.dancer.frame > m.m.T + 15) { if (D.round < d.loops) { D.round++; w.dancer.start(m, w.x, w.y, -Math.PI / 2, 20); } else b.stopDance(); }
    } else if (['window', 'rest', 'wave', 'watch', 'check'].includes(b.state)) {
      if (b.state === 'check' && b.cut < 2 && b.t - poseStart > SNIP[b.cut]) { b.cut++; b.snips++; }
      holdAt(...b.hold, b.spot.yaw);
      if (b.t > b.until) { if (b.state === 'wave') { enter('watch', 2 + random() * 3); setPose(null); } else next(); }
    } else { w.cmd.fill(0); if (b.t > b.until) next(); }
    if (b.state !== 'check') b.guest = -1;
    // 腕と腰の動きを、なめらかに重ねる
    const p = pose?.(b.t - poseStart) ?? {};
    for (const n of JOINTS) { const j = J[n], on = n in p; if (on) w.pose[j] = w.poseW[j] < .01 ? p[n] : w.pose[j] + (p[n] - w.pose[j]) * Math.min(1, dt * 12); w.poseW[j] += ((on ? 1 : 0) - w.poseW[j]) * Math.min(1, dt * 2.5); }
  };
  return b;
}
