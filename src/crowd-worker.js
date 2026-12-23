// 乗客の物理計算を、画面とは別の処理で進める
import loadMujoco from '../vendor/mujoco/mujoco.js';
import { createCrowd } from './crowd-sim.js';
import { readDance } from './dancer.js';
import { guests, solids } from './stages/train-layout.js';
let crowd = null, dance = null, seq = 0;
const file = async (p, t) => { const r = await fetch(new URL(`../assets/robot/${p}`, import.meta.url)); if (!r.ok) throw new Error(p); return r[t](); };
onmessage = async ({ data: m }) => {
  if (m.type === 'init') { const [mj, g1, w] = await Promise.all([loadMujoco(), file('g1.json', 'json'), file('walk.bin', 'arrayBuffer')]); crowd = createCrowd(mj, g1, w, { guests: m.list.map((i) => guests[i]), solids, level: m.level }); postMessage({ type: 'ready' }); return; }
  if (!crowd) return;
  if (m.type === 'dance') { dance = m.id; crowd.dance({ data: readDance(m.meta, m.buffer), box: m.box }); } else if (m.type === 'end') { dance = null; crowd.endDance(); } else if (m.type === 'call') { seq = m.seq; crowd[m.name](); }
  else if (m.type === 'step') {
    const events = []; for (let i = 0; i < m.n; i++) { crowd.step(m.me); events.push(...crowd.events); m.me.t += .02; if (m.me.frame !== null) m.me.frame++; }
    const out = crowd.out.slice(); postMessage({ type: 'state', out, events, dance, ready: crowd.ready, seq, play: crowd.play ? { phase: crowd.play.phase, fake: crowd.play.fake } : null }, [out.buffer]);
  }
};
