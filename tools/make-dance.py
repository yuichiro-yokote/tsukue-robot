# G1 Moves（Experiential Technologies / Mitch Chaiet、CC BY 4.0）の動きと追従ポリシーを、ブラウザで読む形にまとめる。
# 使い方：python tools/make-dance.py <元データのフォルダ> <出力フォルダ> <名前> ...
# 出力：<名前>.bin = [重み int16][動き int16]、<名前>.json = 形と倍率
import json, os, sys
import numpy as np
src, dst, names = sys.argv[1], sys.argv[2], sys.argv[3:]
def fields(b):
    p = 0
    def vi():
        nonlocal p; r = s = 0
        while True:
            c = b[p]; p += 1; r |= (c & 127) << s; s += 7
            if not c & 128: return r
    while p < len(b):
        k = vi(); w = k & 7; f = k >> 3
        if w == 0: yield f, vi()
        elif w == 2: n = vi(); yield f, b[p:p + n]; p += n
        else: n = 4 if w == 5 else 8; yield f, b[p:p + n]; p += n
get = lambda b, f: [v for k, v in fields(b) if k == f]
TORSO = 15
for n in names:
    model = open(f'{src}/{n}/{n}_policy.onnx', 'rb').read(); g = get(model, 7)[0]
    t = {get(x, 8)[0].decode(): np.frombuffer(get(x, 9)[0], np.float32).reshape(get(x, 1)) for x in get(g, 5)}
    meta = {get(m, 1)[0].decode(): get(m, 2)[0].decode() for m in get(model, 14)}
    div = next(v for k, v in t.items() if 'Div' in k)
    parts, scales = [], []
    def put(a):
        s = float(np.abs(a).max()) / 32767 or 1; parts.append(np.round(a.ravel() / s).astype(np.int16)); scales.append(s)
    for l in (0, 2, 4, 6): put(t[f'actor.{l}.weight']); put(t[f'actor.{l}.bias'])
    z = np.load(f'{src}/{n}/{n}.npz'); T = len(z['joint_pos'])
    for a in (z['joint_pos'], z['joint_vel'], z['body_pos_w'][:, TORSO], z['body_quat_w'][:, TORSO], z['body_pos_w'][:, 0], z['body_quat_w'][:, 0]): put(a)
    os.makedirs(dst, exist_ok=True); np.concatenate(parts).tofile(f'{dst}/{n}.bin')
    num = lambda k: [float(x) for x in meta[k].split(',')]
    json.dump({'source': f'exptech/g1-moves dance/{n} @9ed267dc, CC-BY-4.0, modified', 'frames': T, 'scales': scales, 'mean': [round(float(x), 6) for x in t['obs_mean'].ravel()], 'std': [round(float(x), 6) for x in div.ravel()],
               'kp': num('joint_stiffness'), 'kd': num('joint_damping'), 'rest': num('default_joint_pos'), 'gain': num('action_scale')}, open(f'{dst}/{n}.json', 'w'))
    dv = np.abs(np.gradient(z['joint_pos'], axis=0) * 60 - z['joint_vel']).max()
    print(n, T, '最小std', div.min().round(4), '速度の差', dv.round(2), os.path.getsize(f'{dst}/{n}.bin') // 1024, 'KB')
