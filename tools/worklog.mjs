// 作業の自動記録。時刻、変わったファイル、新しいコミットと画像を .private/自動記録.md に書き足す（公開しない）
// 使い方：node tools/worklog.mjs "ひとこと"   … いま1回記録する
//         node tools/worklog.mjs --watch 15    … 15分ごとに、変化があったときだけ記録する
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
const FILE = '.private/自動記録.md', git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a]).toString().trim();
const lines = (s) => s.split('\n').filter(Boolean);
let last = existsSync(FILE) ? statSync(FILE).mtimeMs : 0;
function record(note = '') {
  const files = [...new Set([...lines(git('diff', '--name-only', 'HEAD')), ...lines(git('ls-files', '-o', '--exclude-standard')), ...['作業ログ.md', 'CLAUDE.md']])].filter((f) => existsSync(f) && statSync(f).mtimeMs > last);
  const commits = lines(git('log', `--since=${new Date(last || Date.now() - 36e5).toISOString()}`, '--format=%h %s'));
  const shots = existsSync('shots') ? readdirSync('shots').filter((f) => statSync(`shots/${f}`).mtimeMs > last) : [];
  if (!note && !files.length && !commits.length && !shots.length) return;
  if (!existsSync(FILE)) writeFileSync(FILE, '# 自動記録\n\n機械が書いた記録。判断や理由は `作業ログ.md` にある。\n');
  const t = new Date().toLocaleString('ja-JP', { dateStyle: 'short', timeStyle: 'short' }), row = (k, v) => v.length ? `- ${k}：${v.join('、')}\n` : '';
  appendFileSync(FILE, `\n## ${t}${note ? ` ${note}` : ''}\n${row('変わったファイル', files)}${row('コミット', commits)}${row('画像', shots)}`); last = Date.now(); console.log('記録', t);
}
if (process.argv[2] === '--watch') { const m = +(process.argv[3] ?? 15); record('自動記録を開始'); setInterval(() => { try { record(); } catch (e) { console.error(e.message); } }, m * 60000); } else record(process.argv.slice(2).join(' '));
