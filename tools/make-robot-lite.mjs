// 乗客用に、G1 の形をさらに粗くする。頂点は g1-mesh.bin と共通で、面の並びだけを別に持つ。
// 使い方：node tools/make-robot-lite.mjs <meshoptimizer のフォルダ>
import { readFileSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { MeshoptSimplifier: S } = await import(pathToFileURL(path.resolve(process.argv[2], 'meshopt_simplifier.js'))); await S.ready;
const g1 = JSON.parse(readFileSync('assets/robot/g1.json')), raw = readFileSync('assets/robot/g1-mesh.bin'), B = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), out = []; let off = 0;
for (const v of g1.visuals) {
  const pos = Float32Array.from(new Int16Array(B, v.p[0], v.p[1]), (x) => x / 2e4), idx = Uint32Array.from(new Uint16Array(B, v.i[0], v.i[1]));
  const goal = Math.min(idx.length, (/head|torso/.test(v.mesh) ? 900 : /hand|pelvis_contour|knee/.test(v.mesh) ? 360 : 200) * 3), [a] = S.simplify(idx, pos, 3, goal, .05, []), I = Uint16Array.from(a);
  v.l = [off, I.length]; const b = Buffer.from(I.buffer), pad = Buffer.alloc((4 - b.length % 4) % 4); out.push(b, pad); off += b.length + pad.length;
}
writeFileSync('assets/robot/g1-lite.bin', Buffer.concat(out)); writeFileSync('assets/robot/g1.json', JSON.stringify(g1)); console.log('三角形', g1.visuals.reduce((s, v) => s + v.l[1] / 3, 0), 'KB', Math.round(off / 1024));
