// JPEGから撮影情報や編集ソフトの記録（APP1〜APP15、コメント）を取り除く。画素には触らない
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
for (const f of readdirSync('assets', { recursive: true }).filter((f) => /\.jpe?g$/i.test(f)).map((f) => 'assets/' + f.replace(/\\/g, '/'))) {
  const b = readFileSync(f), out = [b.subarray(0, 2)]; let i = 2;
  while (i < b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    const m = b[i + 1], n = 2 + b.readUInt16BE(i + 2);
    if (!((m >= 0xe1 && m <= 0xef && m !== 0xee) || m === 0xfe)) out.push(b.subarray(i, i + n));
    i += n;
  }
  out.push(b.subarray(i)); const r = Buffer.concat(out);
  if (r.length < b.length) { writeFileSync(f, r); console.log(f, b.length - r.length, 'バイト削除'); }
}
