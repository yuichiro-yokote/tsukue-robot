// 寸法データから MuJoCo のモデル（MJCF）を作る。
// 等身大のヒト型ロボットを机に乗せられるように、机の側を SCALE 倍して計算する。
// 長さを S 倍、質量を S^3 倍にすると、時間が √S 倍に延びるだけで動きの形は変わらない。
import { statics, items, quat } from './spec.js';

export const SCALE = 5;
export const TIME_SCALE = Math.sqrt(SCALE);

const n = (v) => +v.toFixed(6);
const vec = (a, s = 1) => a.map((v) => n(v * s)).join(' ');

function geom(p, S, extra) {
  if (p.collide === false) return '';
  const q = `quat="${vec(quat(p.rot))}"`, at = `pos="${vec(p.pos, S)}"`;
  const size = p.type === 'box' ? vec(p.size, S / 2) : p.type === 'cyl' ? vec([p.r, p.h / 2], S) : n(p.r * S);
  const type = { box: 'box', cyl: 'cylinder', ball: 'sphere' }[p.type];
  return `<geom type="${type}" size="${size}" ${at} ${q} ${extra}/>`;
}

const volume = (p) => p.type === 'box' ? p.size[0] * p.size[1] * p.size[2]
  : p.type === 'cyl' ? Math.PI * p.r ** 2 * p.h : 4 / 3 * Math.PI * p.r ** 3;

export function buildMJCF({ S = SCALE, robot = '' } = {}) {
  const fixed = statics.map((b) => `<body name="${b.name}">${b.parts.map((p) => geom(p, S, 'class="fixed"')).join('')}</body>`);
  const free = items.map((b) => {
    const solid = b.parts.filter((p) => p.collide !== false);
    const total = solid.reduce((s, p) => s + volume(p), 0);
    const roll = (b.roll ?? 0.0002) * S;
    const parts = solid.map((p) => geom(p, S,
      `class="item" mass="${n(b.mass * S ** 3 * volume(p) / total)}" friction="${b.mu} ${n(0.002 * S)} ${n(roll)}"`)).join('');
    const joint = b.drawer
      ? `<joint name="${b.name}" type="slide" axis="0 -1 0" range="0 ${n(b.drawer.travel * S)}" limited="true" damping="${n(3 * S ** 2.5)}" frictionloss="${n(0.8 * S ** 3)}"/>`
      : `<freejoint name="${b.name}"/>`;
    return `<body name="${b.name}" pos="${vec(b.pos, S)}" quat="${vec(quat([0, 0, b.yaw ?? 0]))}">${joint}${parts}</body>`;
  });
  const exclude = items.filter((b) => b.drawer).flatMap((b, i, all) => [
    `<exclude body1="desk" body2="${b.name}"/>`,
    ...all.slice(i + 1).map((c) => `<exclude body1="${b.name}" body2="${c.name}"/>`)]);
  return `<mujoco model="desk">
<compiler angle="radian" inertiafromgeom="auto"/>
<option timestep="0.002" gravity="0 0 -9.81" integrator="implicitfast"/>
<size memory="64M"/>
<default>
  <default class="fixed"><geom friction="0.2 0.005 0.0001" condim="3"/></default>
  <default class="item"><geom condim="6" solref="0.01 1"/></default>
</default>
<worldbody>
<geom name="floor" type="plane" size="0 0 1" class="fixed"/>
${fixed.join('\n')}
${free.join('\n')}
${robot}
</worldbody>
<contact>${exclude.join('')}</contact>
</mujoco>`;
}
