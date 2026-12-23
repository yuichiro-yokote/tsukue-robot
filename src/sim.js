// MuJoCo を動かす部分。ブラウザと Node の両方で使う。
import { buildMJCF, SCALE, TIME_SCALE } from './mjcf.js';
import { items } from './spec.js';

const MJ_BODY = 1, MJ_JOINT = 3;

export async function createSim(loadMujoco, options = {}) {
  const mj = await loadMujoco(options.module);
  const S = SCALE;
  const model = mj.MjModel.from_xml_string(buildMJCF({ S, ...options.build }));
  const data = new mj.MjData(model);
  const dt = model.opt.timestep;
  const bodies = items.map((it) => ({
    ...it, id: mj.mj_name2id(model, MJ_BODY, it.name),
    joint: mj.mj_name2id(model, MJ_JOINT, it.name),
  }));
  for (const b of bodies) { b.kg = model.body_mass[b.id]; b.dof = model.jnt_dofadr[b.joint]; b.qadr = model.jnt_qposadr[b.joint]; }
  const byName = Object.fromEntries(bodies.map((b) => [b.name, b]));
  mj.mj_forward(model, data);

  let grab = null, debt = 0;

  // つかんだ物を、ばねで目標の位置へ引く。物どうしのめり込みを防ぐため、力と速さに上限を付ける
  function applyGrab() {
    const { b, target } = grab, i = b.id * 6, x = b.id * 3;
    const w = 11, vmax = 5, amax = 70;
    const f = data.xfrc_applied, p = data.xipos, v = data.qvel;
    if (b.drawer) {
      const open = data.qpos[b.qadr], want = Math.max(0, Math.min(b.drawer.travel * S, grab.open0 + (grab.y0 - target[1]) * S));
      f[i + 1] = -b.kg * Math.max(-40, Math.min(40, w * w * (want - open) - 2 * w * v[b.dof]));
      return;
    }
    const a = [0, 1, 2].map((k) => w * Math.max(-vmax, Math.min(vmax, w * (target[k] * S - p[x + k]) / 2)) * 2 - 2 * w * v[b.dof + k]);
    const len = Math.hypot(...a), g = len > amax ? amax / len : 1;
    for (let k = 0; k < 3; k++) f[i + k] = b.kg * (a[k] * g + (k === 2 ? 9.81 : 0));
    // 回転は、勢いを弱めるだけにする
    const I = model.body_inertia, d = b.id * 3, m = Math.max(I[d], I[d + 1], I[d + 2]);
    const R = data.xmat, r = b.id * 9, lw = [v[b.dof + 3], v[b.dof + 4], v[b.dof + 5]];
    for (let k = 0; k < 3; k++) f[i + 3 + k] = -8 * m * (R[r + k * 3] * lw[0] + R[r + k * 3 + 1] * lw[1] + R[r + k * 3 + 2] * lw[2]);
  }

  function step(count = 1) {
    for (let s = 0; s < count; s++) { if (grab) applyGrab(); mj.mj_step(model, data); }
  }

  return {
    mj, model, data, bodies, byName, S, step,
    // 画面の経過時間 [秒] だけ進める。実物の大きさの机で起きる速さに合わせて √S 倍で回す
    advance(sec) {
      debt = Math.min(debt + sec * TIME_SCALE, 0.12);
      const k = Math.floor(debt / dt); debt -= k * dt; step(k); return k;
    },
    grab(name, target) {
      const b = byName[name];
      grab = { b, target: [...target], y0: target[1], open0: data.qpos[b.qadr] };
    },
    moveGrab(target) { if (grab) grab.target = [...target]; },
    release() {
      if (!grab) return;
      const i = grab.b.id * 6; for (let k = 0; k < 6; k++) data.xfrc_applied[i + k] = 0; grab = null;
    },
    get grabbed() { return grab?.b ?? null; },
    com(name) { const i = byName[name].id * 3, p = data.xipos; return [p[i] / S, p[i + 1] / S, p[i + 2] / S]; },
    pos(name) { const i = byName[name].id * 3, p = data.xpos; return [p[i] / S, p[i + 1] / S, p[i + 2] / S]; },
    reset() { this.release(); mj.mj_resetData(model, data); mj.mj_forward(model, data); debt = 0; },
  };
}
