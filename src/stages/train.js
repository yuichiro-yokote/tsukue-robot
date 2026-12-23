// 舞台：1930年代の客車。元の1部屋を横に連ね、手前を切り開いて水槽のように見せる
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createScenery } from '../scenery.js';
import { createLocomotive } from './locomotive.js';
import { createBallroom } from './ballroom.js';
import { createTrack } from '../track.js';
import { createCoach } from './coach.js';
import { ROOMS, PITCH, LEFT, RIGHT, FRONT, OPEN, AISLE, solids } from './train-layout.js';
export { solids };
const D = new T.Object3D(), LAMP = new T.Vector3(.03, 2.38, -.15);
// 車両は1両ずつ線路に沿って動かし、線路と景色は動かさない
export async function createStage(scene, { shadow = 2048, renderer, place } = {}) {
  const train = new T.Group(), car = new T.Group(), track = createTrack(); scene.add(train); train.add(car); const { scene: src } = await new GLTFLoader().loadAsync('assets/train/cabin.glb');
  const scenery = createScenery(renderer, place); scene.add(scenery.mesh); const lamps = [], mats = {}, bulbs = [];
  src.traverse((o) => { if (o.isMesh) mats[o.name] = o; });
  const inst = (geo, mat, n, place) => { const m = new T.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { place(D, i); D.updateMatrix(); m.setMatrixAt(i, D.matrix); D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; car.add(m); return m; };
  for (const [name, o] of Object.entries(mats)) {
    const mat = o.material;
    if (name === 'wallLeft') { inst(o.geometry, mat, 1, () => {}); inst(o.geometry.clone().scale(-1, 1, 1), mat, 1, (d) => d.position.x = PITCH * (ROOMS - 1)); continue; }
    if (name === 'wallRight') inst(o.geometry.clone().scale(-1, 1, 1).translate(.02, 0, 0), mat, ROOMS - 1, (d, i) => d.position.x = (i + 1) * PITCH); // 部屋の左の壁も板張りにする
    if (name === 'windows') { mat.transparent = true; mat.opacity = .07; mat.roughness = .12; mat.depthWrite = false; mat.map = null; mat.color.set(0xbfd0dc); mat.metalness = 0; }
    if (name === 'lightBulb') { mat.emissive.set(0xffb562); mat.emissiveIntensity = 7; }
    if (name.startsWith('light')) { o.geometry.translate(-LAMP.x, -LAMP.y, -LAMP.z); lamps.push(inst(o.geometry, mat, ROOMS, (d, i) => d.position.set(LAMP.x + i * PITCH, LAMP.y, LAMP.z))); if (name === 'lightBulb' || name === 'lightSource') lamps.at(-1).castShadow = false; continue; }
    if (['binoculars', 'journal', 'suitcase'].includes(name)) { // 小物は部屋ごとに変える
      const rooms = { binoculars: [1, 4], journal: [0, 1, 4], suitcase: [1] }[name]; inst(o.geometry, mat, rooms.length, (d, i) => { d.position.x = rooms[i] * PITCH; }); continue; }
    const furniture = /^(seat|table)/.test(name), rooms = [...Array(ROOMS).keys()].filter((i) => !furniture || !OPEN.includes(i)), m = inst(o.geometry, mat, rooms.length, (d, i) => d.position.x = rooms[i] * PITCH); if (name === 'windows') m.castShadow = false;
  }
  // 廊下の床。端が不ぞろいな元の床の上に、同じ板の絵で敷き直す
  const W = RIGHT - LEFT + .2, fm = mats.StingrayPBS17.material, strip = new T.PlaneGeometry(W, 1.3, 1, 1), uv = strip.attributes.uv; const tex = (t) => { const c = t.clone(); c.center.set(.5, .5); c.rotation = Math.PI / 2; c.repeat.set(.42, 1); c.needsUpdate = true; return c; };
  const crop = (n, x0, len) => { const g = new T.PlaneGeometry(len, FRONT - .97); const a = g.attributes.uv; for (let i = 0; i < a.count; i++) { const u = a.getX(i), v = a.getY(i); a.setXY(i, .06 + v * .4, .28 + u * .68); } g.rotateX(-Math.PI / 2); g.translate(x0 + len / 2, .014, (FRONT + .97) / 2); const m = new T.Mesh(g, fm); m.receiveShadow = true; car.add(m); };
  for (let i = 0; i < 7; i++) crop(i, LEFT - .1 + i * W / 7, W / 7 + .001);
  // 手前の枠（切り口）と屋根、床下
  const maroon = new T.MeshPhysicalMaterial({ color: 0x4d1016, roughness: .6, metalness: .1, clearcoat: .35, clearcoatRoughness: .4 }), gold = new T.MeshStandardMaterial({ color: 0xcaa052, metalness: 1, roughness: .3 }), iron = new T.MeshStandardMaterial({ color: 0x15161a, metalness: .7, roughness: .55 }), wood = new T.MeshStandardMaterial({ color: 0x4a2512, roughness: .6 });
  const box = (x, y, z, w, h, d, m, sh = true) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = sh; b.receiveShadow = true; car.add(b); return b; };
  const cx = (LEFT + RIGHT) / 2, L = RIGHT - LEFT + .34, F = FRONT, MZ = (F - 1.3) / 2, DZ = F + 1.32, HZ = (F + 1.03) / 2, off = MZ - .5; // F は手前の端、MZ は車体の中心、HZ は廊下の中心
  box(cx, -.17, MZ, L, .34, DZ, maroon); box(cx, -.03, F + .015, L, .02, .012, gold); box(cx, -.27, F + .015, L, .012, .012, gold);           // 床の縁
  box(cx, 2.5, MZ, L, .34, DZ + .04, maroon); box(cx, 2.36, F + .035, L, .016, .012, gold); box(cx, 2.64, F + .035, L, .012, .012, gold);        // 屋根の縁
  box(cx, 2.335, HZ, L, .03, F - 1.02, wood); for (let i = 0; i < 13; i++) box(LEFT + .3 + i * (L - .9) / 12, 2.305, HZ, .06, .04, F - 1.04, maroon); for (const x of [LEFT - .05, RIGHT + .05]) box(x, 1.2, (F + 2.18) / 2, .1, 2.4, F - 2.18, wood);   // 廊下の天井
  const globe = new T.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffb765, emissiveIntensity: 3.2 }); for (let i = 0; i <= ROOMS; i++) { const x = Math.max(LEFT + .3, Math.min(RIGHT - .3, (i - .5) * PITCH)); const g = new T.Mesh(new T.SphereGeometry(.055, 24, 16), globe); g.position.set(x, 2.24, HZ - .05); const r = new T.Mesh(new T.CylinderGeometry(.075, .085, .03, 32), gold); r.position.set(x, 2.305, HZ - .05); car.add(g, r); }
  box(cx, 2.74, MZ, L - .1, .14, DZ - .5, iron); box(cx, 2.84, MZ, L - .3, .1, DZ - 1.3, iron);
  for (const x of [LEFT - .1, RIGHT + .1]) { box(x, 1.2, F - .03, .1, 2.5, .1, maroon); box(x, 1.2, F + .025, .016, 2.5, .012, gold); }
  const wheel = new T.CylinderGeometry(.46, .46, .12, 40).rotateX(Math.PI / 2), hub = new T.TorusGeometry(.4, .035, 8, 40), wheels = [];
  for (const x of [.1, 1.5, RIGHT - 1.6, RIGHT - .2]) { const g = new T.Group(); g.add(new T.Mesh(wheel, iron), Object.assign(new T.Mesh(hub, new T.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: .3 })), {})); g.children[1].position.z = .06; for (let k = 0; k < 6; k++) { const s = new T.Mesh(new T.BoxGeometry(.05, .74, .04), maroon); s.rotation.z = k * Math.PI / 6; s.position.z = .06; g.add(s); } g.position.set(x, -.98, 1.9 + off); car.add(g); wheels.push(g); }
  for (const x of [.8, RIGHT - .9]) box(x, -.62, 1.86 + off, 2.2, .24, .16, iron); box(cx, -.46, 1.5 + off, L - .6, .16, .5, iron); for (const [x, w] of [[cx - 1.6, 2.2], [cx + 1.5, 1.5]]) box(x, -.68, 1.5 + off, w, .42, .7, iron);
  const rail = new T.Mesh(new T.BoxGeometry(200, .12, .08, 260, 1, 1), track.bend(new T.MeshStandardMaterial({ color: 0xa7abb3, metalness: 1, roughness: .28 }))); rail.position.set(cx, -1.5, 1.9 + off); const rail2 = rail.clone(); rail2.position.z = -.9 + off; scene.add(rail, rail2);
  const sleepers = new T.InstancedMesh(new T.BoxGeometry(.24, .14, 3.7), track.bend(new T.MeshStandardMaterial({ color: 0x2a211a, roughness: .95 })), 200); for (let i = 0; i < 200; i++) { D.position.set(cx + (i - 100) * .62, -1.62, MZ); D.updateMatrix(); sleepers.setMatrixAt(i, D.matrix); } D.position.set(0, 0, 0); scene.add(sleepers);
  const ballast = new T.Mesh(new T.PlaneGeometry(200, 7, 260, 1).rotateX(-Math.PI / 2), track.bend(new T.MeshStandardMaterial({ color: 0x37332f, roughness: 1 }))); ballast.position.set(cx, -1.68, 1); scene.add(ballast);
  // 線路をのせる土手。手前へ下り、そのまま野原になる。引いたときにだけ見える
  const speck = document.createElement('canvas'); speck.width = speck.height = 256; { const c = speck.getContext('2d'); c.fillStyle = '#c4c4c4'; c.fillRect(0, 0, 256, 256); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { const v = 120 + rnd() * 135 | 0, x = rnd() * 256, y = rnd() * 256; c.strokeStyle = `rgba(${v},${v},${v},.5)`; c.lineWidth = 1 + rnd() * 2; for (const [a, b] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { c.beginPath(); c.moveTo(x + a, y + b); c.lineTo(x + a + rnd() * 5 - 2.5, y + b - 3 - rnd() * 7); c.stroke(); } } }
  const grass = new T.CanvasTexture(speck); grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.colorSpace = T.SRGBColorSpace; grass.anisotropy = 8;
  const bankGeo = new T.BufferGeometry(), BZ = [[4.5, -1.68], [5.2, -1.8], [10, -4.6], [12, -5], [90, -5]], bp = [], bu = []; for (let i = 0; i < BZ.length - 1; i++) { const [z, y] = BZ[i], [q, h] = BZ[i + 1]; for (let k = -75; k < 75; k++) for (const [x, zz, yy] of [[k * 2, z, y], [k * 2, q, h], [k * 2 + 2, z, y], [k * 2 + 2, z, y], [k * 2, q, h], [k * 2 + 2, q, h]]) { bp.push(x, yy, zz); bu.push(x / 5, zz / 5); } } bankGeo.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bankGeo.setAttribute('uv', new T.Float32BufferAttribute(bu, 2)); bankGeo.computeVertexNormals();
  const bank = new T.Mesh(bankGeo, track.bend(new T.MeshStandardMaterial({ map: grass, roughness: 1 }))); bank.position.x = cx; scene.add(bank);
  // 引っ張る機関車と、後ろに続く客車
  const loco = createLocomotive(); loco.root.position.set(RIGHT + .56, 0, off); const coaches = [0, 1].map((i) => { const c = createCoach({ windowsLit: true }); c.root.position.set(LEFT - .52 - i * (c.length + .1), 0, off); return c; }); train.add(loco.root, ...coaches.map((c) => c.root)); const wx = [.1, 1.5, RIGHT - 1.6, RIGHT - .2];
  // 光：窓から入る月や夕日、部屋の電灯、廊下の灯り
  const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 24 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
  const hemi = new T.HemisphereLight(0xffffff, 0x3a2418, 1); scene.add(hemi);
  const LAMPS = 4; for (let i = 0; i < LAMPS; i++) { const p = new T.PointLight(0xffa352, 5, 6.5, 1.7); p.position.set(i * PITCH + .03, 1.6, -.15); car.add(p); bulbs.push(p); }
  const key = new T.SpotLight(0xffc890, 30, 9, .62, .7, 1.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0008; key.shadow.normalBias = .02; key.shadow.camera.near = .4; scene.add(key, key.target);
  const fill = new T.DirectionalLight(0xffd2a0, 1); scene.add(fill, fill.target); // 手前からの弱い光。枠と廊下の壁の色を見せる
  const near = new T.PointLight(0xffe0bc, 3, 5, 1.6); scene.add(near); // ロボットの前を照らす弱い灯り
  const ballroom = createBallroom({ x: OPEN[0] * PITCH, z: .12 - AISLE, front: FRONT, wall: 1.075, width: 7.4 }); car.add(ballroom.root);
  const swing = Array.from({ length: ROOMS }, (_, i) => ({ a: 0, v: 0, b: 0, u: 0, k: 13 + i * .9 }));
  return { train, car, track, scenery, ballroom, sun, hemi, key, bulbs, phase: .35, solids,
    update(dt, t, sway, focus, px, travelled, x, half, dancing = null, level = 1, calm = 1) {
      // 車体は台車の位置で線路に乗り、その上でばねのように揺れる。車輪だけは線路から離れない
      track.update(dt, level * calm, travelled); const place = (o, x0, a, b, bump, lean) => { const r = track.ride(x0, a, b); o.position.y = r.y + bump; o.rotation.z = r.slope + lean; };
      const bump = (sway.dz * 2.2 + sway.kick * .013) * calm, lean = -(sway.roll * .5 + sway.kick * .0013) * calm; place(car, 0, .8, RIGHT - .9, bump - lean * cx, lean); car.position.x = sway.dx * .9 * calm;
      wheels.forEach((w, i) => { w.position.y = -.98 + track.at(wx[i]) - car.position.y - Math.sin(car.rotation.z) * wx[i]; });
      const lx = RIGHT + .56; place(loco.root, lx, lx + 1.5, lx + 12, 0, 0); coaches.forEach((c, i) => { const x0 = LEFT - .52 - i * (c.length + .1); place(c.root, x0, x0 - 9.5, x0 - 1.7, bump * .7, 0); });
      ballroom.update(dt, dancing, focus); const H = ballroom.level; // 踊りのあいだは、ほかの灯りを落とす
      scenery.set(this.phase, travelled, t, px, dt, x, half); ballast.visible = scenery.now.bed !== null; bank.visible = ballast.visible; if (ballast.visible) { ballast.material.color.set(scenery.now.bed); bank.material.color.set(scenery.now.bank); grass.offset.x = travelled / 5 % 1; } const n = scenery.now;
      loco.root.visible = x + half * 1.25 > RIGHT; if (loco.root.visible) loco.update(dt, 15, t, sway); coaches.forEach((c) => { c.root.visible = x - half * 1.25 < c.root.position.x + .4; if (c.root.visible) c.update(dt, 15, n.night); });
      sun.color.copy(n.sun); sun.intensity = n.power * (1 - .75 * H); sun.position.set(focus.x + 3.2, 5.2, -8.5); sun.target.position.set(focus.x, .4, .6); hemi.color.copy(n.amb); hemi.intensity = (.55 + 1.1 * (1 - n.night)) * (1 - .72 * H);
      key.position.set(focus.x + .5, 2.35, FRONT + .6); key.target.position.set(focus.x, .7, focus.z); key.intensity = (13 + 9 * n.night) * (1 + 1.6 * H); key.angle = .62 - .32 * H; key.penumbra = .7 - .35 * H; key.color.setRGB(1, .58 + .3 * H, .28 + .5 * H);
      fill.position.set(focus.x - 2, 3, 9); fill.target.position.set(focus.x, 1, 0); fill.intensity = (.75 + .5 * (1 - n.night)) * (1 - .85 * H); globe.emissiveIntensity = 3.2 * (1 - .8 * H); mats.lightBulb.material.emissiveIntensity = 7 * (1 - .8 * H); near.position.set(focus.x + .7, 1.7, focus.z + 1.6); for (const w of wheels) w.rotation.z = -travelled / .46; sleepers.position.x = -(travelled % .62);
      swing.forEach((s, i) => { s.v += (-s.k * Math.sin(s.a) - .5 * s.v - sway.ay * 1.1) * dt; s.a += s.v * dt; s.u += (-s.k * Math.sin(s.b) - .5 * s.u - sway.ax * 1.1) * dt; s.b += s.u * dt;
        D.position.set(LAMP.x + i * PITCH, LAMP.y, LAMP.z); D.rotation.set(s.a, 0, s.b); D.updateMatrix(); for (const l of lamps) { l.setMatrixAt(i, D.matrix); l.instanceMatrix.needsUpdate = true; } });
      // 灯りの計算は重いので、光源は4つだけ持ち、見えている部屋へ割り当てる。引いたときは間をあけて全体を照らす
      const wide = Math.max(0, Math.min(1, (half - 5) / 4)), from = Math.max(0, Math.min(ROOMS - LAMPS, Math.round(x / PITCH - (LAMPS - 1) / 2))); bulbs.forEach((l, i) => { const near = from + i, r = near + ((i + .5) * ROOMS / LAMPS - .5 - near) * wide, s = swing[Math.max(0, Math.min(ROOMS - 1, Math.round(r)))]; l.position.set(LAMP.x + r * PITCH + Math.sin(s.b) * .75, 1.6, LAMP.z - Math.sin(s.a) * .75); l.intensity = (3.2 + 2.6 * n.night) * (1 + .5 * wide) * (1 - .8 * H); }); D.position.set(0, 0, 0); D.rotation.set(0, 0, 0);
    } };
}
