// 無人島の地面。高さの地図と、歩ける場所の地図を読み、道を探す（ブラウザと Node の両方で使う）
export function readGround(buffer) {
  const len = new DataView(buffer).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len))), { R, H, n, lo, hi } = m;
  const q = new Uint16Array(buffer.slice(4 + len, 4 + len + n * n * 2)), free = new Uint8Array(buffer.slice(4 + len + n * n * 2)), unit = Float32Array.from(q, (v) => v / 65535), g = { ...m, unit, free };
  const cl = (v) => Math.max(0, Math.min(n - 1.001, v));
  g.at = (x, y) => { const u = cl((x + R) / H), v = cl((y + R) / H), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i; return lo + (hi - lo) * ((1 - b) * ((1 - a) * unit[k] + a * unit[k + 1]) + b * ((1 - a) * unit[k + n] + a * unit[k + n + 1])); };
  const cell = (x, y) => Math.round(cl((y + R) / H)) * n + Math.round(cl((x + R) / H)), xy = (k) => [(k % n) * H - R, Math.floor(k / n) * H - R];
  g.open = (x, y) => Math.abs(x) < R && Math.abs(y) < R && free[cell(x, y)] === 1;
  // 歩けない場所からの遠さ（升の数）。道は、木や水ぎわから少し離れた所を選ぶ
  const far = new Uint8Array(n * n).fill(255), list = []; for (let k = 0; k < n * n; k++) if (!free[k]) { far[k] = 0; list.push(k); }
  for (let h = 0; h < list.length; h++) { const k = list[h], i = k % n; for (const d of [i > 0 ? -1 : 0, i < n - 1 ? 1 : 0, k >= n ? -n : 0, k < n * (n - 1) ? n : 0]) if (d && far[k + d] === 255) { far[k + d] = far[k] + 1; list.push(k + d); } }
  g.room = (x, y) => far[cell(x, y)] * H;
  // 足もとの傾き（度）
  g.steep = (x, y, e = .25) => Math.atan(Math.hypot(g.at(x + e, y) - g.at(x - e, y), g.at(x, y + e) - g.at(x, y - e)) / (2 * e)) * 180 / Math.PI;
  // いちばん近い歩ける場所
  g.snap = (x, y, room = 0) => { let best = Infinity, p = null; for (let k = 0; k < n * n; k++) if (free[k] && far[k] * H >= room) { const [a, b] = xy(k), d = (a - x) ** 2 + (b - y) ** 2; if (d < best) { best = d; p = [a, b]; } } return p; };
  const clear = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.ceil(l / .05); for (let i = 0; i <= c; i++) { const x = a[0] + (b[0] - a[0]) * i / c, y = a[1] + (b[1] - a[1]) * i / c; if (far[cell(x, y)] < 2) return false; } return true; };
  // 道を探す（ダイクストラ法）。見通せる区間は、まっすぐにつなぐ
  g.route = (x0, y0, x1, y1) => {
    const s = cell(...g.snap(x0, y0)), e = cell(...g.snap(x1, y1)), cost = new Float64Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), heap = [[0, s]]; cost[s] = 0;
    const push = (v) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
    const pop = () => { const t = heap[0], v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return t; };
    while (heap.length) { const [c, k] = pop(); if (k === e) break; if (c > cost[k]) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = k + dy * n + dx; if (t === k || !free[t]) continue; const w = c + Math.hypot(dx, dy) * (1 + 5 / (1 + far[t])); if (w < cost[t]) { cost[t] = w; from[t] = k; push([w, t]); } } }
    const cells = []; for (let k = e; k >= 0; k = from[k]) cells.push(xy(k)); cells.reverse(); if (cells.length < 2) return [xy(e)];
    const out = []; let i = 0; while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 30); while (j > i + 1 && !clear(cells[i], cells[j])) j--; out.push(cells[j]); i = j; } return out;
  };
  return g;
}
