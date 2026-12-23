// G1 の見た目の形（STL、BSD-3）を軽くして1つのファイルにまとめる。
// 使い方：node tools/make-robot-mesh.mjs <STLのフォルダ> <meshoptimizer のフォルダ>
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [dir, opt] = process.argv.slice(2);
const { MeshoptSimplifier: S } = await import(pathToFileURL(path.resolve(opt, 'meshopt_simplifier.js'))); await S.ready;
const g1 = JSON.parse(readFileSync('assets/robot/g1.json')); const chunks = []; let off = 0, total = 0;
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = off; const pad = Buffer.alloc((4 - b.length % 4) % 4); chunks.push(b, pad); off += b.length + pad.length; return at; };
for (const v of g1.visuals) {
  const b = readFileSync(`${dir}/${v.file}`), n = b.readUInt32LE(80), map = new Map(), pos = []; let idx = new Uint32Array(n * 3);
  for (let t = 0, k = 0; t < n; t++) for (let c = 0; c < 3; c++, k++) {
    const o = 84 + t * 50 + 12 + c * 12, p = [0, 4, 8].map((d) => b.readFloatLE(o + d)), key = p.map((x) => Math.round(x * 2e4)).join();
    let i = map.get(key); if (i === undefined) { i = pos.length / 3; map.set(key, i); pos.push(...p); } idx[k] = i;
  }
  const goal = Math.min(n, /head|torso/.test(v.mesh) ? 5200 : /hand|pelvis/.test(v.mesh) ? 1100 : 900) * 3;
  [idx] = S.simplify(idx, new Float32Array(pos), 3, goal, 0.008, []);
  const used = new Map(), P = []; const I = new Uint16Array(idx.length); idx.forEach((i, k) => { let j = used.get(i); if (j === undefined) { j = P.length / 3; used.set(i, j); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } I[k] = j; });
  // 位置は 0.05mm 刻みの整数にする
  v.p = [put(Int16Array.from(P, (x) => Math.round(x * 2e4))), P.length]; v.i = [put(I), I.length]; total += I.length / 3; delete v.file;
}
writeFileSync('assets/robot/g1-mesh.bin', Buffer.concat(chunks)); writeFileSync('assets/robot/g1.json', JSON.stringify(g1));
console.log('三角形', total, 'KB', Math.round(off / 1024));
