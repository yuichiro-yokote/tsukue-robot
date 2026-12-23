// 車掌日誌。車内で起きたことを、一行ずつ書きとめる。ページを閉じると消える
const COUNTS = [['ticket', '検札', '回'], ['help', '手を貸した', '回'], ['hat', '届いた帽子', '個'], ['self', '自分が転んだ', '回'], ['dance', '踊り', '回']];
export function createDiary(el, where) {
  const lines = [], count = {}; const t0 = Date.now();
  return {
    lines, count,
    add(text, kind) { if (kind) count[kind] = (count[kind] ?? 0) + 1; const last = lines.at(-1), at = where(); if (last && last.text === text && last.at === at) last.n++; else lines.push({ text, at, n: 1 }); if (lines.length > 60) lines.shift(); },
    show() {
      const min = Math.max(1, Math.round((Date.now() - t0) / 6e4)), sum = COUNTS.filter(([k]) => count[k]).map(([k, name, u]) => `${name}${count[k]}${u}`);
      el.sum.textContent = lines.length ? `乗車して${min}分。${sum.join('、')}${sum.length ? '。' : ''}` : '発車したばかりです。車内で何か起きると、ここに書きとめます。';
      el.list.replaceChildren(...[...lines].reverse().map((l) => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = l.at; li.append(s, l.text + (l.n > 1 ? `（${l.n}回）` : '')); return li; }));
    },
  };
}
