// mujoco_menagerie の G1（g1_mjlab.xml、BSD-3）から、見た目の形を外して関節の駆動を足したモデルを作る。
// 使い方：node tools/make-robot.mjs <g1_mjlab.xml のフォルダ>
import { readFileSync, writeFileSync } from 'node:fs';
import { JOINTS, KP, KD, LIMIT } from '../src/g1.js';
const dir = process.argv[2];
let x = readFileSync(`${dir}/g1_mjlab.xml`, 'utf8');
const visuals = []; const stack = [];
for (const m of x.matchAll(/<body name="([^"]+)"|<\/body>|<geom ([^>]*class="visual"[^>]*)\/>/gs)) {
  if (m[1]) stack.push(m[1]); else if (m[0] === '</body>') stack.pop();
  else { const a = (k) => m[2].match(new RegExp(`${k}="([^"]*)"`))?.[1];
    visuals.push({ body: stack.at(-1), mesh: a('mesh'), dark: a('material') === 'black', pos: (a('pos') ?? '0 0 0').split(' ').map(Number) }); }
}
const files = Object.fromEntries([...x.matchAll(/<mesh name="([^"]+)" file="([^"]+)"/g)].map((m) => [m[1], m[2]]));
x = x.replace(/<geom [^>]*class="visual"[^>]*\/>/gs, '').replace(/<asset>.*?<\/asset>/s, '').replace(/<camera [^>]*\/>/s, '').replace(/<sensor>.*?<\/sensor>/s, '')
  .replace(/<default class="visual">.*?<\/default>/s, '').replace(/<compiler[^>]*\/>/, '').replace('<default class="g1">', '<default class="g1"><joint armature="0.01" frictionloss="0.1" damping="0.001"/>')
  .replace(/(name="\w+_foot\d_collision" class="foot_capsule")/g, '$1 friction="FOOT_MU 0.005 0.0001" priority="1"').replace(/^\s*\n/gm, '');
const pick = (tag) => x.match(new RegExp(`<${tag}>[\\s\\S]*</${tag}>`))[0].replace(new RegExp(`^<${tag}>|</${tag}>$`, 'g'), '');
const act = JOINTS.map((j, i) => `<position name="${j}" joint="${j}_joint" kp="${KP[i]}" kv="${KD[i]}" forcerange="${-LIMIT[i]} ${LIMIT[i]}"/>`).join('\n');
writeFileSync('assets/robot/g1.json', JSON.stringify({
  source: 'google-deepmind/mujoco_menagerie unitree_g1/g1_mjlab.xml @98a70c5, BSD-3-Clause, modified',
  defaults: pick('default'), body: pick('worldbody'), contact: pick('contact'), actuator: act,
  visuals: visuals.filter((v) => v.mesh !== 'logo_link').map((v) => ({ ...v, file: files[v.mesh] })) }));
console.log('見た目の部品', visuals.length, '駆動', JOINTS.length);
