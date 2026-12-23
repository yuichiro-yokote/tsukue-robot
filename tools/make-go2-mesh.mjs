// Go2 の見た目の形（mujoco_menagerie unitree_go2、BSD-3、版 98a70c569c4c）を軽くして1つのファイルにまとめる。
// 胴の横の製品名の文字（base_3）は、商標なので外す。
// 使い方：node tools/make-go2-mesh.mjs <go2.xml と assets のあるフォルダ> <meshoptimizer のフォルダ>
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [dir, opt] = process.argv.slice(2);
const { MeshoptSimplifier: S } = await import(pathToFileURL(path.resolve(opt, 'meshopt_simplifier.js'))); await S.ready;
const xml = readFileSync(`${dir}/go2.xml`, 'utf8'), chunks = []; let off = 0;
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = off; const pad = Buffer.alloc((4 - b.length % 4) % 4); chunks.push(b, pad); off += b.length + pad.length; return at; };
const attr = (s, k) => s.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1], nums = (s) => s?.split(/\s+/).map(Number);
// 関節の軸と可動範囲は default の class から決まる
const axis = { abduction: [1, 0, 0] }, range = {}; for (const [, c, r] of xml.matchAll(/<default class="(\w+)">\s*<joint[^>]*?range="([^"]+)"/g)) range[c] = nums(r);
// 体の親子と、見た目の部品
const bodies = [], geoms = [], stack = [];
for (const [tag] of xml.slice(xml.indexOf('<worldbody>'), xml.indexOf('</worldbody>')).matchAll(/<\/?(body|joint|geom)\b[^>]*>/g)) {
  if (tag.startsWith('</body')) stack.pop();
  else if (tag.startsWith('<body')) { bodies.push({ name: attr(tag, 'name'), parent: stack.at(-1) ?? -1, pos: nums(attr(tag, 'pos')) }); stack.push(bodies.length - 1); }
  else if (tag.startsWith('<joint')) { const c = attr(tag, 'class'); bodies[stack.at(-1)].joint = { name: attr(tag, 'name'), axis: axis[c] ?? [0, 1, 0], range: range[c] }; }
  else if (attr(tag, 'class') === 'visual' && attr(tag, 'mesh') !== 'base_3') geoms.push({ body: stack.at(-1), mesh: attr(tag, 'mesh'), color: attr(tag, 'material'), pos: nums(attr(tag, 'pos')) ?? [0, 0, 0], quat: nums(attr(tag, 'quat')) ?? [1, 0, 0, 0] });
}
bodies[0].pos = [0, 0, 0];
// 1つの形を減らす先の三角形の数（使い回す回数ぶん増えて、全体で約13,500）
const goal = { base_0: 700, base_1: 400, base_2: 250, base_3: 350, base_4: 2400, hip_0: 450, hip_1: 250, thigh_0: 550, thigh_1: 350, thigh_mirror_0: 550, thigh_mirror_1: 350, calf_0: 400, calf_1: 200, calf_mirror_0: 400, calf_mirror_1: 200, foot: 150 };
const meshes = {};
for (const name of Object.keys(goal)) {
  const map = new Map(), pos = [], tri = [], ids = [];
  for (const line of readFileSync(`${dir}/assets/${name}.obj`, 'utf8').split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'v') { const p = [+t[1], +t[2], +t[3]], key = p.map((x) => Math.round(x * 2e4)).join(); let i = map.get(key); if (i === undefined) { i = pos.length / 3; map.set(key, i); pos.push(...p); } ids.push(i); }
    else if (t[0] === 'f') { const f = t.slice(1).map((s) => { const k = parseInt(s, 10); return ids[k < 0 ? ids.length + k : k - 1]; }); for (let k = 2; k < f.length; k++) tri.push(f[0], f[k - 1], f[k]); }
  }
  const P0 = new Float32Array(pos), n = goal[name] * 3; let idx = new Uint32Array(tri);
  if (idx.length > n) [idx] = S.simplify(idx, P0, 3, n, 0.012, []);
  if (idx.length > n * 1.15) [idx] = S.simplify(idx, P0, 3, n, 0.06, ['Prune']); // 細かい部品が多くて減りきらない形
  const used = new Map(), P = [], I = new Uint16Array(idx.length); idx.forEach((i, k) => { let j = used.get(i); if (j === undefined) { j = P.length / 3; used.set(i, j); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } I[k] = j; });
  // 位置は 0.05mm 刻みの整数にする
  meshes[name] = { p: [put(Int16Array.from(P, (x) => Math.round(x * 2e4))), P.length], i: [put(I), I.length] };
  console.log(name, tri.length / 3, '->', I.length / 3);
}
writeFileSync('assets/robot/go2-mesh.bin', Buffer.concat(chunks)); writeFileSync('assets/robot/go2.json', JSON.stringify({ bodies, geoms, meshes }));
console.log('三角形', geoms.reduce((s, g) => s + meshes[g.mesh].i[1] / 3, 0), 'KB', Math.round(off / 1024));
