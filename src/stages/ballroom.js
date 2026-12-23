// 踊りのあいだだけ現れる、ダンスホールの灯り。鏡の玉、色つきの光の筋、壁と床を回る光の粒
import * as T from 'three';
export function createBallroom({ x: X, z: Z, front, wall, width }) {
  const root = new T.Group(), D = new T.Object3D(); root.visible = false; let h = 0, turn = 0;
  const ball = new T.Mesh(new T.IcosahedronGeometry(.17, 5), new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .06, flatShading: true, emissive: 0x8890a8, emissiveIntensity: .12 })), rod = new T.Mesh(new T.CylinderGeometry(.006, .006, .5, 8), new T.MeshStandardMaterial({ color: 0xcaa052, metalness: 1, roughness: .3 })); rod.position.y = .4; const hang = new T.Group(); hang.add(ball, rod); root.add(hang);
  const add = (color, o) => new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide, ...o });
  // 光の筋。上ほど明るい円すい。色は踊りごとに変える
  const fade = document.createElement('canvas'); fade.width = 8; fade.height = 128; { const c = fade.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); } const ft = new T.CanvasTexture(fade);
  const beams = [0, 1, 2, 3].map((i) => { const m = new T.Mesh(new T.ConeGeometry(.42, 2.5, 40, 1, true).translate(0, -1.25, 0), add(0xffffff, { map: ft })); m.position.set(X + (i - 1.5) * 1.15, 2.3, Z + (i % 2 ? .25 : -.25)); m.renderOrder = 6; root.add(m); return m; });
  // スポットライトの足もとの丸い光
  const spot = document.createElement('canvas'); spot.width = spot.height = 128; { const c = spot.getContext('2d'), g = c.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.72, '#bbb'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } const st = new T.CanvasTexture(spot);
  const pool = new T.Mesh(new T.PlaneGeometry(1.7, 1.3).rotateX(-Math.PI / 2), add(0xfff0d0, { map: st })); pool.position.y = .02; pool.renderOrder = 4; root.add(pool);
  // 光の粒。壁に44個、床に40個
  const N = 84, dots = new T.InstancedMesh(new T.CircleGeometry(.05, 14), add(0xffffff, { map: null }), N), c = new T.Color(), seed = Array.from({ length: N }, (_, i) => [(i * .6180339) % 1, (i * .7548777) % 1, .6 + (i * .5698403) % 1]); dots.frustumCulled = false; dots.renderOrder = 5; for (let i = 0; i < N; i++) dots.setColorAt(i, c.set(0xffffff)); root.add(dots); let shown = null;
  return { root, get level() { return h; },
    update(dt, dancing, focus) {
      h += ((dancing ? 1 : 0) - h) * Math.min(1, dt * 1.3); if (!dancing && h < .01) h = 0; root.visible = h > 0; if (!h) return;
      const beat = dancing?.beat ?? 0; turn += dt * .45; hang.position.set(X, 2.62 - .5 * h, Z); hang.rotation.y = turn;
      if (dancing && shown !== dancing.d) { shown = dancing.d; beams.forEach((b, i) => b.material.color.set(shown.mood[i % 3])); for (let i = 0; i < N; i++) dots.setColorAt(i, c.set(shown.mood[i % 3])); dots.instanceColor.needsUpdate = true; }
      beams.forEach((b, i) => { b.rotation.z = .3 * Math.sin(turn * 1.7 + i * 1.9); b.rotation.x = .1 * Math.cos(turn * 1.3 + i); b.material.opacity = h * (.13 + .07 * Math.exp(-(beat % 1) * 3)); });
      pool.position.x = focus.x; pool.position.z = Math.min(front - .55, focus.z); pool.material.opacity = h * .34;
      for (let i = 0; i < N; i++) { const [a, b, s] = seed[i], u = ((a + turn * .055) % 1 - .5) * width; if (i < 44) { D.position.set(X + u, .15 + b * 2.05, wall); D.rotation.set(0, 0, 0); D.scale.set(s, s * 1.25, 1); } else { D.position.set(X + u, .018, wall + .1 + b * (front - wall - .2)); D.rotation.set(-Math.PI / 2, 0, 0); D.scale.set(s * 1.5, s, 1); } D.updateMatrix(); dots.setMatrixAt(i, D.matrix); }
      dots.instanceMatrix.needsUpdate = true; dots.material.opacity = h * .42;
    } };
}
