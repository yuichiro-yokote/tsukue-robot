// 立っている乗客の物理計算（crowd-worker.js）との窓口。動かせない環境では body() が null を返し、乗客は今までの演出で動く
import { guests } from './stages/train-layout.js';
const SIZE = 38;
export function createCrowd(world, brain) {
  const list = guests.map((g, i) => i).filter((i) => guests[i].pose === 'stand' && guests[i].act !== 'child'), slot = new Map(list.map((g, k) => [g, k]));
  let worker = null, up = false, dead = false, seq = 0, busy = false, debt = 0, out = null, last = { seq: 0 }, dance = null;
  const drop = () => { dead = true; worker?.terminate(); worker = null; up = false; out = null; };
  const c = {
    onEvent: null, onDown: null, get on() { return !!out; }, get dead() { return dead; },
    body: (i) => out && slot.has(i) ? out.subarray(slot.get(i) * SIZE, slot.get(i) * SIZE + SIZE) : null,
    // 踊りの相手が、広間の前にそろったか
    ready: () => !up || (last.dance === dance && last.ready),
    dance(d, move) { if (!up) return; dance = d.id; worker.postMessage({ type: 'dance', id: d.id, box: d.box, meta: move.meta, buffer: move.buffer }); },
    // まぎれた1体の進み具合。fake は乗客の番号
    get play() { if (last.seq !== seq) return out ? { phase: 'gather', fake: -1 } : null; return out && last.play ? { phase: last.play.phase, fake: last.play.fake < 0 ? -1 : list[last.play.fake] } : null; }, list,
    call(name) { if (!up) return false; worker.postMessage({ type: 'call', name, seq: ++seq }); return true; },
    others: () => out ? list.map((g, k) => [out[k * SIZE], out[k * SIZE + 1]]) : [],
    update(dt) {
      if (!up) return; if (dance && !brain.dancing && brain.spot?.name !== 'dance') { dance = null; worker.postMessage({ type: 'end' }); }
      debt = Math.min(debt + dt, .1); const n = Math.floor(debt / .02 + 1e-6); if (busy || !n) return; debt -= n * .02; busy = true;
      worker.postMessage({ type: 'step', n, me: { t: world.t - n * .02, level: world.level, brakeAt: world.brakeAt, x: world.x, y: world.y, fallen: world.fallen, frame: world.dancer.on ? world.dancer.frame : null, round: brain.dancing?.round ?? 0, coming: brain.spot?.name === 'help' } });
    },
  };
  try {
    worker = new Worker(new URL('./crowd-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: m }) => { if (m.type === 'ready') up = true; else { busy = false; out = m.out; last = m; if (c.onDown) for (const [g, k] of slot) if (out[k * SIZE + 36] === 1) c.onDown(g, out[k * SIZE], out[k * SIZE + 1]); for (const e of m.events) c.onEvent?.({ ...e, i: list[e.i] }); } };
    worker.onerror = (e) => { console.warn('乗客の計算を始められませんでした', e.message); drop(); }; worker.onmessageerror = drop;
    worker.postMessage({ type: 'init', list, level: world.level });
  } catch { drop(); }
  return c;
}
