# 動画のコマを並べ、画面全体のずれ幅を測る。使い方：python tools/video-check.py 出力.png 動画...
import sys, cv2, numpy as np
rows = []
for f in sys.argv[2:]:
    c = cv2.VideoCapture(np.array(f).item()); frames = []
    while True:
        ok, im = c.read()
        if not ok: break
        frames.append(im)
    n = len(frames); fps = c.get(cv2.CAP_PROP_FPS); g = [cv2.cvtColor(x[0:150], cv2.COLOR_BGR2GRAY).astype(np.float32) for x in frames]
    p = np.array([cv2.phaseCorrelate(g[n // 2], x)[0] for x in g]); print(f, n, 'コマ', round(fps, 1), 'fps  上の帯のずれ幅[px] 横', np.ptp(p[:, 0]).round(1), '縦', np.ptp(p[:, 1]).round(1))
    rows.append(np.hstack([cv2.resize(frames[int(k)], (480, 270)) for k in np.linspace(0, n - 1, 5)]))
cv2.imencode('.png', np.vstack(rows))[1].tofile(sys.argv[1])
