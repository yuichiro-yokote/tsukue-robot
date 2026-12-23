# 複数の画像を1枚に並べる：python tools/sheet.py 出力 列数 画像...
import sys
from PIL import Image
o, n, *f = sys.argv[1:]; n = int(n); I = [Image.open(x).convert('RGB') for x in f]; w, h = I[0].size
S = Image.new('RGB', (w * n, h * -(-len(I) // n)))
for i, m in enumerate(I): S.paste(m, (i % n * w, i // n * h))
S.save(o)
