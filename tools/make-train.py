# 1930s Train Cabin（thomas.rynne、CC BY 4.0）から公開用の軽い1部屋ぶんを作る。
# 変更点：実寸に直して1つの座標系にまとめる／出どころの分からない絵・地図・カメラ・時計・外の景色を外す／画像を縮めて WebP にする
# 使い方：python tools/make-train.py <元のフォルダ> <出力.glb> [island]
# island を付けると、無人島（Tropical Island、Elin、CC BY 4.0）を同じやり方でまとめる。変更点：1つの座標系にまとめる／空と海を外す／画像を縮めて WebP にする
import json, sys, io, struct, os
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]; ISLAND = sys.argv[3:] == ['island']
g = json.load(open(f'{src}/scene.gltf', encoding='utf8')); blob = open(f'{src}/scene.bin', 'rb').read()
K, SHIFT = 16, np.array([-0.325 * 16, 0, 0])
DROP = ('movingBackground', 'submissions6StingrayPBS8', 'cameraLens', 'submissions6map', 'watchBase', 'aiStandardSurface2')
BIG = ('wallEntrance', 'wallRight', 'wallLeft', 'wallWindow', 'StingrayPBS17', 'seatCushion', 'shelf')
if ISLAND: K, SHIFT, DROP, BIG = 1, np.zeros(3), ('Skybox', 'Material.001'), ('',)
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; t = np.dtype(CT[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or n * t.itemsize
    r = np.lib.stride_tricks.as_strided(np.frombuffer(blob, np.uint8, offset=o)[:], (a['count'], n * t.itemsize), (st, 1)) if st != n * t.itemsize else None
    return (np.frombuffer(r.copy().tobytes(), t) if r is not None else np.frombuffer(blob, t, a['count'] * n, o)).reshape(a['count'], n)
def local(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M = np.eye(4); M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
world = {}
def walk(i, P):
    world[i] = P @ local(g['nodes'][i])
    for c in g['nodes'][i].get('children', []): walk(c, world[i])
for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r, np.eye(4))

parts = {}
for i, n in enumerate(g['nodes']):
    if 'mesh' not in n or i not in world: continue
    for p in g['meshes'][n['mesh']]['primitives']:
        name = g['materials'][p['material']]['name']
        if any(d in name for d in DROP): continue
        A = p['attributes']; P = acc(A['POSITION']).astype(float); N = acc(A['NORMAL']).astype(float); uv = acc(A['TEXCOORD_0']).astype(np.float32); idx = acc(p['indices']).ravel().astype(np.uint32)
        if 'skin' in n:
            s = g['skins'][n['skin']]; J = np.stack([world[j] @ m.reshape(4, 4).T for j, m in zip(s['joints'], acc(s['inverseBindMatrices']))])
            M = np.einsum('vk,vkij->vij', acc(A['WEIGHTS_0']).astype(float), J[acc(A['JOINTS_0'])])
        else: M = np.broadcast_to(world[i], (len(P), 4, 4))
        P = (np.einsum('vij,vj->vi', M[:, :3, :3], P) + M[:, :3, 3]) * K + SHIFT
        N = np.einsum('vij,vj->vi', np.linalg.inv(M[:, :3, :3]).transpose(0, 2, 1), N); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        key = name.replace('pasted__', '').replace('sketchfab_submissions6', '')
        key = {'shelf4': 'shelf1', 'seatLeg2': 'seatLeg1', 'curtain2': 'curtain1'}.get(key, key)
        parts.setdefault(key, {'mat': g['materials'][p['material']], 'geo': []})['geo'].append((P, N, uv, idx))

def patch(im, name):
    # 壁の絵と世界地図を、同じ板の並びの別の場所の写しで隠す（どの画像も同じ配置なので、同じ場所を写す）
    W = im.width; q = lambda *a: tuple(int(v / 400 * W) for v in a)
    if name == 'wallLeft': im.paste(im.crop(q(54, 34, 95, 126)), q(94, 34)[:2]) 
    if name == 'wallRight': im.paste(im.crop(q(52, 34, 114, 68)), q(52, 91)[:2])
    return im
out = {'asset': {'version': '2.0', 'copyright': ('Tropical Island by Elin' if ISLAND else '1930s Train Cabin by thomas.rynne') + ', CC BY 4.0, modified'}, 'extensionsUsed': ['EXT_texture_webp'] + ['KHR_materials_unlit'] * ISLAND, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [], 'accessors': [], 'bufferViews': [], 'samplers': [{'wrapS': 10497, 'wrapT': 10497}]}
buf = bytearray()
def view(b, target=None):
    while len(buf) % 4: buf.append(0)
    out['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), **({'target': target} if target else {})}); buf.extend(b); return len(out['bufferViews']) - 1
def put(a, typ, ct, target, mm=False):
    out['accessors'].append({'bufferView': view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': typ, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(out['accessors']) - 1
cache = {}
def tex(info, key, kind):
    if info is None: return None
    uri = g['images'][g['textures'][info['index']]['source']]['uri']
    if uri in cache: return cache[uri]
    im = Image.open(f'{src}/{uri}').convert('RGBA'); alpha = kind == 'c' and (ISLAND or key in ('windows', 'curtain1')) and im.getextrema()[3][0] < 255
    im = patch(im if alpha else im.convert('RGB'), key); size = 2048 if key == 'BeachBaked' else 1024 if any(b in key for b in BIG) else 512
    if kind != 'c' and not any(b in key for b in ('wallEntrance', 'wallWindow', 'seatCushion')): size = 512
    b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, 'WEBP', quality=82 if kind == 'c' else 80, method=6)
    out['images'].append({'mimeType': 'image/webp', 'bufferView': view(b.getvalue())}); out['textures'].append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(out['images']) - 1}}})
    cache[uri] = len(out['textures']) - 1; return cache[uri]
tri = 0
for key, d in parts.items():
    m = d['mat']; pb = m['pbrMetallicRoughness']; new = {'name': key, 'doubleSided': True, 'pbrMetallicRoughness': {k: v for k, v in pb.items() if 'Texture' not in k}}
    for k, kind in (('baseColorTexture', 'c'), ('metallicRoughnessTexture', 'm')):
        t = tex(pb.get(k), key, kind)
        if t is not None: new['pbrMetallicRoughness'][k] = {'index': t}
    t = tex(m.get('normalTexture'), key, 'n')
    if t is not None: new['normalTexture'] = {'index': t, 'scale': m['normalTexture'].get('scale', 1)}
    if key in ('windows', 'curtain1'): new['alphaMode'] = 'BLEND' if key == 'windows' else 'OPAQUE'
    if ISLAND:
        new['extensions'] = {'KHR_materials_unlit': {}}
        if m.get('alphaMode') == 'MASK': new.update(alphaMode='MASK', alphaCutoff=.4)
    elif 'emissiveFactor' in m: new['emissiveFactor'] = [1, .72, .38]
    off = 0; Ps, Ns, Us, Is = [], [], [], []
    for P, N, u, ix in d['geo']: Ps.append(P); Ns.append(N); Us.append(u); Is.append(ix + off); off += len(P)
    P = np.concatenate(Ps).astype(np.float32); I = np.concatenate(Is); tri += len(I) // 3
    prim = {'attributes': {'POSITION': put(P, 'VEC3', 5126, 34962, True), 'NORMAL': put(np.concatenate(Ns).astype(np.float32), 'VEC3', 5126, 34962), 'TEXCOORD_0': put(np.concatenate(Us), 'VEC2', 5126, 34962)}, 'indices': put(I.astype(np.uint16) if off < 65536 else I, 'SCALAR', 5123 if off < 65536 else 5125, 34963), 'material': len(out['materials'])}
    out['materials'].append(new); out['meshes'].append({'primitives': [prim]}); out['nodes'].append({'name': key, 'mesh': len(out['meshes']) - 1}); out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)
    print(f'{key:14} {P.min(0).round(2)} {P.max(0).round(2)}')
while len(buf) % 4: buf.append(0)
out['buffers'] = [{'byteLength': len(buf)}]; js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + buf)
print('三角形', tri, 'MB', round(os.path.getsize(dst) / 1e6, 2))
