// 軽くした島（island.glb）から、地面の高さと、歩ける場所の地図を作る。座標は物理と同じ（z が上、y は奥）
// 使い方：node tools/make-ground.mjs <island.glb> <出力 ground.bin> [ぼかす幅m] [浜の傾きを何倍にするか]
import fs from 'node:fs';
const [src, dst, soft = '.35', k0 = '.25'] = process.argv.slice(2), f = fs.readFileSync(src), jl = f.readUInt32LE(12), g = JSON.parse(f.subarray(20, 20 + jl)), base = 28 + jl;
const read = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], n = a.count * (a.type === 'VEC3' ? 3 : 1), b = f.subarray(base + v.byteOffset, base + v.byteOffset + n * C.BYTES_PER_ELEMENT); return new C(Uint8Array.from(b).buffer); };
const part = (name) => { const p = g.meshes[g.nodes.find((n) => n.name === name).mesh].primitives[0]; return { P: read(p.attributes.POSITION), I: read(p.indices) }; };
const R = 9, H = .1, n = Math.round(2 * R / H) + 1, SHORE = -.62, SEA = -.62 * +k0, id = (v) => Math.round((v + R) / H), cl = (v) => Math.max(0, Math.min(n - 1, v));
// 1. 砂浜の三角形を、10cm の升目の高さに写す
let Z = new Float64Array(n * n).fill(NaN);
{ const { P, I } = part('BeachBaked');
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const i = I[t + k] * 3; return [P[i], -P[i + 2], P[i + 1]]; }), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    const lo = (k) => cl(Math.floor((Math.min(a[k], b[k], c[k]) + R) / H)), hi = (k) => cl(Math.ceil((Math.max(a[k], b[k], c[k]) + R) / H));
    for (let j = lo(1); j <= hi(1); j++) for (let i = lo(0); i <= hi(0); i++) {
      const x = i * H - R, y = j * H - R, u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const z = u * a[2] + v * b[2] + w * c[2], k = j * n + i; if (!(Z[k] > z)) Z[k] = z; } } }
const hole = Z.filter(Number.isNaN).length; { let lo = Infinity; for (const z of Z) if (z < lo) lo = z; Z = Z.map((z) => Number.isNaN(z) ? lo : z); }
// 2. 三角形の折れ目をぼかして、足で踏める砂地にする
const raw = Z.slice(), s = +soft / H, r = Math.ceil(3 * s), W = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-.5 * ((i - r) / Math.max(s, 1e-6)) ** 2));
const blur = (A, dx, dy) => A.map((_, k) => { const i = k % n, j = (k - i) / n; let a = 0, b = 0; for (let q = -r; q <= r; q++) { const x = i + q * dx, y = j + q * dy; if (x < 0 || y < 0 || x >= n || y >= n) continue; a += A[y * n + x] * W[q + r]; b += W[q + r]; } return a / b; });
if (s > 0) Z = blur(blur(Z, 1, 0), 0, 1);
// 元の浜は傾きが中央値で8.6度あり、歩行ポリシーが立っているだけで海へ流された。水の上は高さを縮めてゆるやかにし、水の下は元の傾きのまま下げる
const old = Z.slice(), ease = (z) => z > SHORE ? z * +k0 : SEA + (z - SHORE); Z = Z.map(ease);
// 3. 幹・流木・根・岩・茂みのある升を拾い、体の幅だけ広げて、残りを歩ける場所とする
const top = new Float32Array(n * n), solid = new Uint8Array(n * n);
for (const [name, low] of [['Palme', .06], ['Treibholz', .06], ['Root', .06], ['RocksBig', .06], ['RocksSmall', .06], ['Cat_Palm', .25], ['Areca_Palm', .25], ['Tropical_Palm', .25]]) {
  const { P, I } = part(name);
  for (let t = 0; t < I.length; t += 3) for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) {
    const w = [a / 4, b / 4, 1 - (a + b) / 4], v = [0, 1, 2].map((k) => w[0] * P[I[t] * 3 + k] + w[1] * P[I[t + 1] * 3 + k] + w[2] * P[I[t + 2] * 3 + k]), i = id(v[0]), j = id(-v[2]); if (i < 0 || j < 0 || i >= n || j >= n) continue;
    const k = j * n + i, h = v[1] - old[k]; if (h > low && h < 1.3) { solid[k] |= low < .1 ? 2 : 1; top[k] = Math.max(top[k], h); } } }
const free = new Uint8Array(n * n), RB = 3; let area = 0; const tilt = [];
for (let j = RB; j < n - RB; j++) for (let i = RB; i < n - RB; i++) {
  const k = j * n + i, sl = Math.atan(Math.hypot(Z[k + 1] - Z[k - 1], Z[k + n] - Z[k - n]) / (2 * H)) * 180 / Math.PI; let ok = Z[k] > SEA + .15 * k0 && sl < 15 && Math.hypot(i * H - R, j * H - R) < R - .6;
  for (let y = -RB; ok && y <= RB; y++) for (let x = -RB; x <= RB; x++) if (x * x + y * y <= RB * RB && solid[(j + y) * n + i + x]) { ok = false; break; }
  if (ok) { free[k] = 1; tilt.push(sl); } }
// 4. いちばん広い一続きの場所だけを残す
{ const lab = new Int32Array(n * n); let best = 0, keep = 0, m = 0;
  for (let k0 = 0; k0 < n * n; k0++) { if (!free[k0] || lab[k0]) continue; m++; const st = [k0]; lab[k0] = m; let c = 0; while (st.length) { const k = st.pop(); c++; for (const q of [k + 1, k - 1, k + n, k - n]) if (free[q] && !lab[q]) { lab[q] = m; st.push(q); } } if (c > best) { best = c; keep = m; } }
  for (let k = 0; k < n * n; k++) free[k] = lab[k] === keep && keep ? 1 : 0; area = best * H * H; }
// 5. ぶつかる物は、30cm ごとの箱にまとめる
const boxes = new Map(); for (let k = 0; k < n * n; k++) if (solid[k] & 2 && Z[k] > SEA) { const i = Math.floor((k % n) / 3), j = Math.floor(Math.floor(k / n) / 3), q = `${i},${j}`, b = boxes.get(q) ?? { i, j, z: Z[k], h: -9 }; b.h = Math.max(b.h, Z[k] + top[k]); boxes.set(q, b); }
const lo = Math.min(...Z), hi = Math.max(...Z), solids = [...boxes.values()].map((b) => [b.i * .3 - R - .05, b.i * .3 - R + .25, b.j * .3 - R - .05, b.j * .3 - R + .25, b.z - .2, b.h].map((v) => +v.toFixed(2)));
const u = new Uint16Array(Z.map((z) => Math.round((z - lo) / (hi - lo) * 65535))), head = Buffer.from(JSON.stringify({ source: 'Tropical Island by Elin, CC BY 4.0, modified', R, H, n, lo, hi, sea: SEA, shore: SHORE, k: +k0, solids })), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32), len = Buffer.alloc(4);
len.writeUInt32LE(head.length + pad.length); fs.writeFileSync(dst, Buffer.concat([len, head, pad, Buffer.from(u.buffer), Buffer.from(free)]));
tilt.sort((a, b) => a - b); let dev = 0, c = 0; for (let k = 0; k < n * n; k++) if (free[k]) { dev += Math.abs(old[k] - raw[k]); c++; }
console.log(`欠け${hole} 高さ${lo.toFixed(2)}から${hi.toFixed(2)} 歩ける${area.toFixed(1)}平方m 傾き中央${tilt[tilt.length >> 1].toFixed(1)} 95%${tilt[Math.floor(tilt.length * .95)].toFixed(1)}度 元の面との差 平均${(dev / c * 100).toFixed(1)}cm 箱${solids.length} ${(fs.statSync(dst).size / 1024).toFixed(0)}KB`);
for (let j = n - 5; j > 0; j -= 6) console.log(Array.from({ length: 60 }, (_, q) => { const k = j * n + q * 3 + 1; return Z[k] < SEA ? '=' : solid[k] ? '#' : free[k] ? '.' : ' '; }).join(''));
