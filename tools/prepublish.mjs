// 公開前の検査：コミット済みの全ファイル（画像などの中身も）と履歴に、出してはいけない文字列がないか調べる
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const list = '.private/patterns.txt';
if (!existsSync(list)) { console.error('NG 検査に使う一覧がありません'); process.exit(1); }
const pats = readFileSync(list, 'utf8').split(/\r?\n/).filter(Boolean).map((s) => new RegExp(s, 'i'));
const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30 });
let bad = 0;
const ng = (m) => { console.log('NG', m); bad++; };

const objects = git('cat-file', '--batch-check=%(objectname) %(objecttype)', '--batch-all-objects').toString();
const blobs = new Set(objects.split('\n').filter((l) => l.endsWith(' blob')).map((l) => l.split(' ')[0]));
let count = 0;
for (const line of git('rev-list', '--objects', '--all').toString().split('\n')) {
  const i = line.indexOf(' '), sha = line.slice(0, i), name = line.slice(i + 1);
  if (i < 0 || !blobs.delete(sha)) continue;
  count++;
  const b = git('cat-file', 'blob', sha), forms = [b.toString('utf8'), b.toString('utf16le')];
  const binary = b.includes(0); // 圧縮された中身では、短い単語が偶然に一致する
  for (const p of pats) if (!(binary && p.source.length < 9) && forms.some((s) => p.test(s))) ng(`${name}：「${p.source}」`);
  if (/\.jpe?g$/i.test(name) && b.subarray(0, 4096).includes('Exif')) ng(`${name}：撮影情報（EXIF）あり`);
}
for (const l of new Set(git('log', '--all', '--format=%an <%ae>%n%cn <%ce>').toString().trim().split('\n'))) {
  if (l && !/@users\.noreply\.github\.com>$/.test(l)) ng(`作者の表記：${l}`);
}
const msgs = git('log', '--all', '--format=%B').toString();
for (const p of pats) if (p.test(msgs)) ng(`コミット文：「${p.source}」`);

console.log(bad ? `公開できません（${bad} 件）` : `公開前の検査に合格（${count} 個のファイルを確認）`);
process.exit(bad ? 1 : 0);
