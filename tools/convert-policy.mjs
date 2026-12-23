// 公式の歩行ポリシー（ONNX）から重みを取り出し、ブラウザで読む形にする。
// 使い方：node tools/convert-policy.mjs <policy.onnx> <出力.bin>
// 出力：float32 を [W1 b1 W2 b2 ...] の順に並べたもの。形は src/policy.js の LAYERS と同じ
import { readFileSync, writeFileSync } from 'node:fs';
const [src, dst] = process.argv.slice(2);

function* fields(b) { // protobuf の1階層ぶんを読む
  let p = 0;
  const varint = () => { let r = 0n, s = 0n, c; do { c = b[p++]; r |= BigInt(c & 127) << s; s += 7n; } while (c & 128); return Number(r); };
  while (p < b.length) {
    const k = varint(), f = k >>> 3, w = k & 7;
    if (w === 0) yield [f, varint()];
    else if (w === 2) { const n = varint(); yield [f, b.subarray(p, p + n)]; p += n; }
    else if (w === 5) { yield [f, b.subarray(p, p + 4)]; p += 4; }
    else if (w === 1) { yield [f, b.subarray(p, p + 8)]; p += 8; }
    else throw new Error('読めない形式');
  }
}
const all = (b, f) => [...fields(b)].filter((x) => x[0] === f).map((x) => x[1]);
const str = (b) => b?.toString('utf8');
const graph = all(readFileSync(src), 7)[0];
const nodes = all(graph, 1).map((n) => ({ op: str(all(n, 4)[0]), in: all(n, 1).map(str), out: all(n, 2).map(str), attr: all(n, 5).map((a) => [str(all(a, 1)[0]), all(a, 3)[0] ?? all(a, 2)[0]?.readFloatLE?.(0)]) }));
const init = Object.fromEntries(all(graph, 5).map((t) => {
  const dims = []; for (const d of all(t, 1)) typeof d === 'number' ? dims.push(d) : dims.push(...d);
  const raw = all(t, 9)[0]; if (!raw) throw new Error('重みの形式が想定と違う');
  return [str(all(t, 8)[0]), { dims, data: new Float32Array(new Uint8Array(raw).buffer) }];
}));
for (const n of nodes) console.log(n.op, n.in.join(','), '->', n.out.join(','), JSON.stringify(n.attr));
for (const [k, v] of Object.entries(init)) console.log(k, v.dims.join('x'));
if (dst) {
  const out = [];
  for (const n of nodes.filter((n) => n.op === 'Gemm')) out.push(init[n.in[1]].data, init[n.in[2]].data);
  writeFileSync(dst, Buffer.concat(out.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
  console.log('書き出し', out.reduce((s, a) => s + a.length, 0), '個');
}
