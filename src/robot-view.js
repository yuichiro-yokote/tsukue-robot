// G1 の形に、ブリキのおもちゃ風の塗装と、車掌の帽子・目・ぜんまいを付ける
import * as T from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const paint = (color, o = {}) => new T.MeshPhysicalMaterial({ color, metalness: .25, roughness: .42, clearcoat: .7, clearcoatRoughness: .22, ...o });
// 帽子のつば。前ほど長く、下へ反る
function brimGeo(R) { const g = new T.PlaneGeometry(1, 1, 36, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2.7, k = p.getY(i) + .5, l = .046 * Math.max(0, Math.cos(a / 1.35 * 1.57)) ** .8; const r = R + .001 + k * l; p.setXYZ(i, r * Math.cos(a), r * Math.sin(a), -k * k * .012 - k * .006); } g.computeVertexNormals(); return g; }
export function createRobotView(g1, buffer, world) {
  const M = { shell: paint(0x17191e, { roughness: .26, metalness: .35, clearcoat: 1, clearcoatRoughness: .12 }), cream: paint(0xf0e4c8), blue: paint(0x2b4f9c), navy: paint(0x1f356b), red: paint(0xb8281f), boot: paint(0x121214, { roughness: .22 }), leather: new T.MeshPhysicalMaterial({ color: 0x7a3f1c, roughness: .5, clearcoat: .3 }), steel: new T.MeshStandardMaterial({ color: 0x8d8f93, metalness: .9, roughness: .38 }), brass: new T.MeshStandardMaterial({ color: 0xc79a45, metalness: 1, roughness: .3 }), dark: new T.MeshStandardMaterial({ color: 0x23211f, metalness: .5, roughness: .5 }), glove: paint(0xf4efe2, { metalness: 0, roughness: .7, clearcoat: 0 }) };
  const color = (m) => /head/.test(m) ? M.shell : /rubber_hand/.test(m) ? M.glove : /torso|shoulder_roll|shoulder_yaw|elbow/.test(m) ? M.blue : /wrist_roll/.test(m) ? M.blue : /wrist_pitch/.test(m) ? M.blue : /contour|hip_roll|hip_yaw|knee/.test(m) ? M.navy : /ankle_roll/.test(m) ? M.boot : /ankle_pitch|hip_pitch|wrist_yaw|waist/.test(m) ? M.brass : M.blue;
  const root = new T.Group(), groups = {}; root.rotation.x = -Math.PI / 2; // z が上の座標から y が上の座標へ
  const group = (name) => { if (!groups[name]) { const g = groups[name] = new T.Group(); g.userData.id = world.bodyId(name); g.matrixAutoUpdate = false; root.add(g); } return groups[name]; };
  let head;
  for (const v of g1.visuals) {
    const q = new Int16Array(buffer, v.p[0], v.p[1]), pos = Float32Array.from(q, (x) => x / 2e4);
    let geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer, v.i[0], v.i[1]), 1));
    geo = toCreasedNormals(geo, .6); const m = new T.Mesh(geo, color(v.mesh)); m.position.fromArray(v.pos); m.castShadow = m.receiveShadow = true; m.name = v.mesh; group(v.body).add(m); if (v.mesh === 'head_link') head = m;
  }
  // 顔は G1 の形のまま。卵形の縁の中に黒いガラスを張り、縁の内側を光らせて表情にする
  head.updateMatrixWorld(true); head.geometry.computeBoundingBox(); const bb = head.geometry.boundingBox, torso = group('torso_link');
  const face = new T.Group(); face.position.copy(head.position); torso.add(face);
  const rc = new T.Raycaster(), probe = new T.Mesh(head.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const hit = (o, d) => { rc.set(new T.Vector3(...o), new T.Vector3(...d)); return rc.intersectObject(probe)[0]?.point; };
  const top = bb.max.z, N = 96;
  // 縁の内側の線（左半分）。頭の部品の前面を測った値で、[左右, 高さ, 前後]
  const half = [[0, .4942, .0742], [.016, .494, .0732], [.03, .4922, .0708], [.0385, .487, .0672], [.0418, .478, .0607], [.0428, .465, .0515], [.0428, .45, .0478], [.0415, .435, .0485], [.0378, .42, .0502], [.0318, .408, .0518], [.0235, .3978, .0528], [.012, .3915, .054], [0, .39, .0543]];
  const rim = new T.CatmullRomCurve3([...half, ...half.slice(1, -1).reverse().map(([y, z, x]) => [-y, z, x])].map(([y, z, x]) => new T.Vector3(x, y, z)), true, 'centripetal').getSpacedPoints(N).slice(0, N), FC = .4445;
  const lineX = (z) => { let k = 0; while (k < half.length - 2 && half[k + 1][1] > z) k++; const [, z0, x0] = half[k], [, z1, x1] = half[k + 1]; return x0 + (x1 - x0) * Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); };
  const glow = new T.MeshStandardMaterial({ color: 0x04121c, emissive: 0x2ea8ff, emissiveIntensity: 2.4, roughness: .4 });
  face.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rim.map((p) => new T.Vector3(p.x, p.y * .95, FC + (p.z - FC) * .955)), true), 200, .0026, 8, true), glow));
  { const P = [], I = [], L = 12; for (let i = 0; i <= L; i++) for (const p of rim) { const q = i / L, z = FC + (p.z - FC) * q; P.push(lineX(z) - .001 + .011 * (1 - q * q), p.y * q, z); }
    for (let i = 0; i < L; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; I.push(a, b, a + N, b, b + N, a + N); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    face.add(new T.Mesh(g, new T.MeshPhysicalMaterial({ color: 0x0c1220, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, emissive: 0x0a2036, emissiveIntensity: .5, side: T.DoubleSide }))); }
  // 車掌の帽子
  const cap = new T.Group(), cx = (bb.min.x + bb.max.x) / 2; cap.position.set(cx - .008, 0, top - .024); cap.rotation.y = -.13;
  const lathe = (pts, m) => { const x = new T.Mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 40).rotateX(Math.PI / 2), m); x.castShadow = true; return x; };
  const R = .071, cloth = paint(0x24407f, { metalness: 0, roughness: .75, clearcoat: 0, side: T.DoubleSide });
  const crown = lathe([[R, 0], [R + .001, .03], [R + .024, .05], [R + .022, .058], [R * .6, .068], [0, .07]], cloth), band = lathe([[R + .002, .004], [R + .003, .022]], M.red), cord = lathe([[R + .004, .022], [R + .006, .025], [R + .004, .028]], M.brass);
  band.material.side = T.DoubleSide;
  const brim = new T.Mesh(brimGeo(R), new T.MeshPhysicalMaterial({ color: 0x0d0d10, roughness: .25, clearcoat: 1, side: T.DoubleSide })); brim.position.set(0, 0, .006); brim.castShadow = true;
  const badge = new T.Mesh(new T.CylinderGeometry(.013, .013, .006, 6).rotateZ(Math.PI / 2), M.brass); badge.position.set(R + .014, 0, .042); cap.add(crown, band, cord, brim, badge); face.add(cap);
  // 制服：襟、ネクタイ、二列の金ボタン、ベルト、肩章、袖の金線、車掌かばん
  { const chest = [...torso.children].find((m) => m.name === 'torso_link'); probe.geometry = chest.geometry; chest.geometry.computeBoundingBox();
    const front = (y, z) => hit([1, y, z], [-1, 0, 0]), rear = (y, z) => hit([-1, y, z], [1, 0, 0]), topAt = (x, y) => hit([x, y, 1], [0, 0, -1]);
    const put = (geo, m, p) => { const b = new T.Mesh(geo, m); if (p) b.position.copy(p); b.castShadow = true; torso.add(b); return b; };
    for (const z of [.1, .145, .19]) for (const s of [-1, 1]) { const p = front(s * .036, z); if (p) put(new T.SphereGeometry(.0085, 16, 10).scale(.5, 1, 1), M.brass, p); }
    // 襟・シャツ・ネクタイ・ポケットは、胴の前から写す絵として描く
    { const cv = document.createElement('canvas'), S = cv.width = cv.height = 1024, c = cv.getContext('2d'), Y = (y) => (.5 + y / .32) * S, Z = (z) => (1 - z / .32) * S; const poly = (f, pts, line) => { c.beginPath(); pts.forEach(([y, z], k) => c[k ? 'lineTo' : 'moveTo'](Y(y), Z(z))); c.closePath(); c.fillStyle = f; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 7; c.stroke(); } };
      c.fillStyle = '#2b4f9c'; c.fillRect(0, 0, S, S); c.strokeStyle = '#1b3266'; c.lineWidth = 5; c.beginPath(); c.moveTo(Y(-.012), Z(.2)); c.lineTo(Y(-.012), Z(0)); c.stroke();
      poly('#f7f1e2', [[-.06, .32], [.06, .32], [0, .195]]); poly('#c22a20', [[-.013, .3], [.013, .3], [.008, .268], [.016, .22], [0, .2], [-.016, .22], [-.008, .268]]);
      for (const k of [-1, 1]) { poly('#1f356b', [[k * .05, .32], [k * .1, .32], [k * .082, .25], [k * .066, .247], [k * .07, .232], [0, .188]], '#c79a45'); poly('#254689', [[k * .045, .062], [k * .1, .068], [k * .1, .052], [k * .045, .046]], '#1b3266'); }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const g = chest.geometry, P = g.attributes.position, uv = new Float32Array(P.count * 2), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
      for (let k = 0; k < P.count; k += 3) { A.fromBufferAttribute(P, k); B.fromBufferAttribute(P, k + 1).sub(A); C.fromBufferAttribute(P, k + 2).sub(A); const f = B.cross(C).x > 0; for (let q = 0; q < 3; q++) { uv[(k + q) * 2] = f ? .5 + P.getY(k + q) / .32 : .01; uv[(k + q) * 2 + 1] = f ? P.getZ(k + q) / .32 : .01; } }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2)); chest.material = paint(0xffffff, { map: t }); }
    for (const s of [-1, 1]) {
      const e = topAt(.03, s * .1); if (e) { const g = put(new T.BoxGeometry(.046, .05, .006), M.brass, e.add(new T.Vector3(-.03, 0, .003))); g.rotation.x = -s * .3; }
      for (const x of [.012, .024]) { const c = new T.Mesh(new T.TorusGeometry(.0335, .0028, 8, 30).rotateY(Math.PI / 2), M.brass); c.position.x = x; group(`${s > 0 ? 'left' : 'right'}_wrist_pitch_link`).add(c); } }
    // かばんのひもは、胴の表と裏をなぞって1周させる
    const P = [], a = [-.075, .285], b = [.085, .04]; for (const f of [front, rear]) { const row = []; for (let k = 0; k <= 8; k++) { const t = k / 8, y = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, p = f(y, z); if (p) row.push(new T.Vector3(p.x + (f === front ? .006 : -.006), y, z)); } P.push(...(f === front ? row : row.reverse())); }
    if (P.length > 6) put(new T.TubeGeometry(new T.CatmullRomCurve3(P, true, 'catmullrom', .3), 90, .0062, 8, true), M.leather);
    const bag = new T.Group(); bag.position.set(-.085, .075, .015); bag.rotation.z = 2.75; const part = (g, m, x, y, z) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; bag.add(q); }; part(new T.BoxGeometry(.13, .042, .09), M.leather, 0, 0, 0); part(new T.BoxGeometry(.134, .008, .055), M.leather, 0, .024, .02); part(new T.BoxGeometry(.018, .006, .022), M.brass, 0, .03, -.004); torso.add(bag);
  }
  const watch = new T.Group(); { const a = new T.Mesh(new T.CylinderGeometry(.03, .03, .01, 32), M.brass), f = new T.Mesh(new T.CylinderGeometry(.025, .025, .012, 32), M.glove), h1 = new T.Mesh(new T.BoxGeometry(.003, .014, .016), M.boot), h2 = new T.Mesh(new T.BoxGeometry(.012, .014, .003), M.boot); h1.position.z = .007; h2.position.x = .005; watch.add(a, f, h1, h2); watch.position.set(.115, .0, .035); watch.rotation.z = .3; group('left_wrist_yaw_link').add(watch); }
  // 背中のぜんまい
  const key = new T.Group(), back = [...torso.children].find((m) => m.name === 'torso_link'); probe.geometry = back.geometry; const bp = hit([-1, 0, .17], [1, 0, 0]) ?? new T.Vector3(-.08, 0, .17); key.position.set(bp.x, 0, .17);
  const rod = new T.Mesh(new T.CylinderGeometry(.009, .009, .09, 14).rotateZ(Math.PI / 2), M.brass); rod.position.x = -.045; key.add(rod);
  for (const s of [-1, 1]) { const w = new T.Mesh(new T.TorusGeometry(.03, .009, 10, 26).rotateY(Math.PI / 2), M.brass); w.position.set(-.09, 0, s * .036); w.castShadow = true; key.add(w); } torso.add(key);
  // 検札ばさみ
  const punch = new T.Group(); for (const s of [-1, 1]) { const a = new T.Mesh(new T.BoxGeometry(.085, .007, .009), M.steel); a.position.set(.15, 0, .012 + s * .009); a.rotation.y = s * .16; punch.add(a); } punch.scale.setScalar(.001); group('right_wrist_yaw_link').add(punch);
  let blink = 2;
  return { root, groups, key, watch, faceParts: face.children.slice(0, 2), facePos: face.position, capPos: face.position.clone().add(cap.position),
    update(dt, open = 1, speed = 0, prop = null) {
      watch.scale.setScalar(Math.max(.001, watch.scale.x + ((prop === 'watch' ? 1 : 0) - watch.scale.x) * Math.min(1, dt * 6)));
      punch.scale.setScalar(Math.max(.001, punch.scale.x + ((prop === 'punch' ? 1 : 0) - punch.scale.x) * Math.min(1, dt * 6)));
      const { xpos: p, xmat: R } = world.data;
      for (const g of Object.values(groups)) { const i = g.userData.id * 3, r = g.userData.id * 9; g.matrix.set(R[r], R[r + 1], R[r + 2], p[i], R[r + 3], R[r + 4], R[r + 5], p[i + 1], R[r + 6], R[r + 7], R[r + 8], p[i + 2], 0, 0, 0, 1); }
      key.rotation.x += dt * (world.rising ? 13 : .5 + speed * 6); blink -= dt; if (blink < -.14) blink = 1.5 + Math.random() * 4;
      const o = open * (blink < 0 ? 0 : 1); glow.emissiveIntensity = .15 + 2.25 * o;
    } };
}
