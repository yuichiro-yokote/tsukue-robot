# docs/sway-survival.json から図 docs/sway-survival.png を作る。使い方: python tools/plot-sway.py
import json
import math
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / 'docs/sway-survival.json').read_text(encoding='utf-8'))

fonts = {f.name for f in font_manager.fontManager.ttflist}
plt.rcParams['font.family'] = next(f for f in ('Yu Gothic', 'Meiryo') if f in fonts)

# 色は色覚の違いがあっても区別しやすい組（Okabe-Ito）。線の形と点の形も変える
STYLE = {
    'stand': ('#0072B2', '-', 'o'),
    'walk': ('#D55E00', '--', 's'),
    'wave': ('#009E73', '-', '^'),
    'wave_raw': ('#555555', ':', 'D'),
}


def wilson(k, n, z=1.96):
    p, d = k / n, 1 + z * z / n
    mid, half = (p + z * z / (2 * n)) / d, z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return 100 * (mid - half), 100 * (mid + half)


fig, ax = plt.subplots(figsize=(10, 6), dpi=160)
rates = {}
for c in data['conditions']:
    color, line, marker = STYLE[c['key']]
    x = [r['level'] for r in c['results']]
    y = [100 * r['survived'] / r['trials'] for r in c['results']]
    lo, hi = zip(*(wilson(r['survived'], r['trials']) for r in c['results']))
    ax.fill_between(x, lo, hi, color=color, alpha=0.12, linewidth=0)
    ax.plot(x, y, color=color, linestyle=line, marker=marker, markersize=6, linewidth=2, clip_on=False, zorder=3)
    rates[c['key']] = (c['label'], dict(zip(x, y)))


# 線の名前は線のそばに直接書く。位置は測った値から決める
def label(key, at, pos, mark, leader=True):
    name, y = rates[key]
    color = STYLE[key][0]
    arrow = dict(arrowstyle='-', color=color, linewidth=1, shrinkA=2, shrinkB=5) if leader else None
    ax.annotate(f'{mark} {name}', xy=(at, y[at]), xytext=pos, color=color, fontsize=13,
                va='center', arrowprops=arrow)


# 「立つ」と「歩く」はほぼ重なるので、2つの名前を並べて置く
label('stand', 5, (5.75, 84), '●')
label('walk', 5, (5.75, 71), '■')
label('wave', 5, (2.35, 31), '▲')
label('wave_raw', 1, (0.6, 8), '◆', leader=False)

top = max(r['level'] for r in data['conditions'][0]['results'])
ax.set_xlim(0, top)
ax.set_ylim(0, 100)
ax.set_xticks(range(top + 1))
ax.set_yticks(range(0, 101, 20))
ax.set_xlabel('揺れの強さ（1＝ふだんの設定）', fontsize=13)
ax.set_ylabel(f"{data['holdSeconds']}秒間転ばなかった割合 [%]", fontsize=13)
ax.tick_params(labelsize=12)
ax.spines[['top', 'right']].set_visible(False)
ax.set_title(f"各点{data['trialsPerPoint']}回。帯は95%信頼区間（Wilson）", fontsize=10, color='#555555', loc='right', pad=12)
fig.tight_layout()
fig.savefig(ROOT / 'docs/sway-survival.png', facecolor='white')
