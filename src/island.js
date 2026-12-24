import * as T from 'three';
import loadMujoco from '../vendor/mujoco/mujoco.js';
import { createWorld } from './world.js';
import { readGround } from './island-ground.js';
import { createIslandBrain } from './island-brain.js';
import { createRobotView } from './robot-view.js';
import { createIsland } from './stages/island.js';
import { createWaves } from './island-sound.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), small = Math.min(innerWidth, innerHeight) < 600, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI;
const get = async (u, t) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} を読み込めませんでした`); return r[t](); };
const canvas = $('#view'), renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 400);
const [mj, g1, weights, mesh, land] = await Promise.all([loadMujoco(), get('assets/robot/g1.json', 'json'), get('assets/robot/walk.bin', 'arrayBuffer'), get('assets/robot/g1-mesh.bin', 'arrayBuffer'), get('assets/island/ground.bin', 'arrayBuffer')]);
const ground = readGround(land), stage = await createIsland(scene, ground), world = createWorld(mj, g1, weights, { ground, solids: ground.solids, level: 0 });
{ const [x, y] = ground.snap(+(Q.get('x') ?? 1), +(Q.get('y') ?? -5.4), .4); world.reset(x, y, Math.atan2(y, x)); }
const robot = createRobotView(g1, mesh, world), brain = createIslandBrain(world, ground), sound = createWaves(); scene.add(robot.root);
// 映り込みは、いまの空から作る
const pm = new T.PMREMGenerator(renderer), inside = new T.Scene(); const reflect = () => { const d = stage.dome; inside.add(d); const t = pm.fromScene(inside, .02, .1, 400); scene.add(d); scene.environment?.dispose?.(); scene.environment = t.texture; scene.environmentIntensity = .55; };
const hour = +(Q.get('phase') ?? 1); stage.setHour(hour, true); reflect(); $(`#hours input[value="${hour}"]`).checked = true;
let settle = 0; for (const i of document.querySelectorAll('#hours input')) i.addEventListener('change', () => { stage.setHour(+i.value); settle = 2.7; });
// 眺める向き：島の外側から車掌を追い、なぞった分だけ回り込む
const view = { a: Math.atan2(world.y, world.x), turn: +(Q.get('turn') ?? 0), tilt: 0, zoom: +(Q.get('zoom') ?? 1), z: +(Q.get('zoom') ?? 1), x: world.x, y: world.y, h: 0, idle: 99, free: null };
let quality = 1; function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75) * quality); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w > h ? 32 : 44; camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
let callT = 0; const say = (t, sec = 6) => { $('#call').textContent = t; $('#call').classList.add('on'); callT = sec; };
brain.onLetter = (t) => say(`瓶の手紙　${t}`, 11);
const touchHint = () => $('#hint').classList.add('done');
// 指とマウス。動かさずに離したら「押した」、動かしたら「見渡す」
const fingers = new Map(); let moved = 0, gap = 0; const ray = new T.Raycaster(), spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); if (!fingers.size) moved = 0; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { gap = spread(); moved = 99; } });
canvas.addEventListener('pointermove', (e) => { const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (fingers.size === 2) { const g = spread(); view.zoom = clamp(view.zoom * gap / g, .45, 3.2); gap = g; } else if (moved > 8) { view.turn -= dx * .006; view.tilt = clamp(view.tilt + dy * .004, -.12, .9); view.idle = 0; } });
const lift = (e) => { if (!fingers.delete(e.pointerId) || e.type === 'pointercancel' || moved > 8 || fingers.size) return; press(e.clientX, e.clientY); }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom = clamp(view.zoom * Math.exp(clamp(e.deltaY, -60, 60) * .0022), .45, 3.2); }, { passive: false });
function press(cx, cy) { touchHint(); ray.setFromCamera(new T.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), camera); const o = ray.ray, c = new T.Vector3(world.x, world.z, -world.y), near = o.distanceSqToPoint(c) < .42 ** 2 || o.distanceSqToPoint(c.setY(world.z + .5)) < .3 ** 2; if (near) return brain.greet([camera.position.x, -camera.position.z]); const h = ray.intersectObject(stage.sand)[0]; if (h) brain.goPoint(h.point.x, -h.point.z); }
const KEY = { ArrowUp: [.5, 0, 0], ArrowDown: [-.35, 0, 0], ArrowLeft: [0, 0, .8], ArrowRight: [0, 0, -.8], KeyQ: [0, .3, 0], KeyE: [0, -.3, 0] }, held = new Set(), drive = () => { brain.manual = held.size ? [0, 1, 2].map((k) => [...held].reduce((s, c) => s + KEY[c][k], 0)) : null; };
addEventListener('keydown', (e) => { if (!KEY[e.code] || $('dialog[open]') || /INPUT|BUTTON/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; e.preventDefault(); touchHint(); held.add(e.code); drive(); }); addEventListener('keyup', (e) => { if (held.delete(e.code)) drive(); }); addEventListener('blur', () => { held.clear(); drive(); });
$('#about').addEventListener('click', () => $('#ticket').showModal()); $('#sound').addEventListener('click', () => { const on = sound.toggle(); $('#sound').setAttribute('aria-pressed', on); $('#sound').textContent = on ? '波の音を消す' : '波の音を出す'; });
// 足が砂に着いたら足あとを付ける
const feet = ['left_ankle_roll_link', 'right_ankle_roll_link'].map((n) => ({ id: world.bodyId(n), x: 99, y: 99, up: true }));
const prints = () => { for (const f of feet) { const p = world.data.xpos, m = world.data.xmat, i = f.id * 3, k = f.id * 9, x = p[i] + m[k] * .035, y = p[i + 1] + m[k + 3] * .035, h = p[i + 2] - ground.at(p[i], p[i + 1]); if (h > .062) f.up = true; else if (h < .048 && f.up && m[k + 8] > .95 && !world.rising && Math.hypot(x - f.x, y - f.y) > .07) { f.up = false; f.x = x; f.y = y; if (ground.at(x, y) > ground.sea + .01) stage.step(x, y, Math.atan2(m[k + 3], m[k])); } } };
let debt = 0; const eye = new T.Vector3(), aim = new T.Vector3();
// 岩や幹が車掌を隠すときは、カメラを上へ逃がす。それでも隠れるなら手前へ寄せる。毎コマは調べない
const walls = []; scene.traverse((m) => { if (m.isMesh && /^(RocksBig|Palme)$/.test(m.material.name)) walls.push(m); });
const probe = new T.Raycaster(), way = new T.Vector3(), clear = { lift: 0, cut: 1, toLift: 0, toCut: 1, wait: 0 };
function hit(a, t, d) { way.set(Math.cos(a) * Math.cos(t), Math.sin(t), -Math.sin(a) * Math.cos(t)); probe.set(aim, way); probe.far = d + .6; const h = probe.intersectObjects(walls, false)[0]; return h ? h.distance : Infinity; }
function avoid(a, t, d) { let far = 0, best = 0; for (let up = 0; up <= .8 && t + up < 1.3; up += .16) { const h = hit(a, t + up, d); if (h === Infinity) { clear.toLift = up; clear.toCut = 1; return; } if (h > far) { far = h; best = up; } } clear.toLift = best; clear.toCut = Math.max(.25, (far - .6) / d); }
function tick(dt) {
  debt = Math.min(debt + dt, .1); while (debt >= .02) { brain.step(.02); world.step(); prints(); debt -= .02; }
  const k = Math.min(1, dt * 1.4); view.idle += dt; view.a += wrap(Math.atan2(world.y, world.x) - view.a) * Math.min(1, dt * .8); view.x += (world.x - view.x) * k; view.y += (world.y - view.y) * k; view.h += (ground.at(world.x, world.y) - view.h) * k; view.z += (view.zoom - view.z) * Math.min(1, dt * 5);
  const a = view.a + view.turn, full = 5.2 * view.z, base = .13 + view.tilt; aim.set(view.x, view.h + .72 + .1 * view.z, -view.y); if (--clear.wait <= 0) { clear.wait = 6; avoid(a, base, full); } const s = Math.min(1, dt * 4); clear.lift += (clear.toLift - clear.lift) * s; clear.cut += (clear.toCut - clear.cut) * s; const t = base + clear.lift, d = full * clear.cut; eye.set(view.x + Math.cos(a) * Math.cos(t) * d, view.h + .85 + Math.sin(t) * d, -(view.y + Math.sin(a) * Math.cos(t) * d)); eye.y = Math.max(eye.y, (Math.abs(eye.x) < ground.R && Math.abs(eye.z) < ground.R ? ground.at(eye.x, -eye.z) : ground.sea) + .35);
  camera.position.copy(eye); camera.lookAt(aim); if (view.free) { camera.position.fromArray(view.free[0]); camera.lookAt(...view.free[1]); }
  if (settle > 0 && (settle -= dt) <= 0) reflect(); if (callT > 0 && (callT -= dt) <= 0) $('#call').classList.remove('on');
  const v = world.data.qvel, o = brain.bottle; robot.update(dt, brain.eyes, Math.hypot(v[0], v[1])); stage.update(dt, world.x, world.y, world.z, o && { x: o.x, y: o.y, yaw: o.yaw, age: brain.t - o.t }); renderer.render(scene, camera);
}
let before = performance.now(), since = before, count = 0;
if (!Q.has('still')) { setTimeout(touchHint, 9000); renderer.setAnimationLoop((now) => { const dt = Math.min(.05, (now - before) / 1000); if (now - before > 500) since = now, count = 0; before = now; count++; if (now - since > 2000) { const ms = (now - since) / count; if (ms > 24 && quality > .5) { quality = Math.max(.5, quality * Math.max(.75, 17 / ms)); resize(); } since = now; count = 0; } tick(dt); }); }
window.app = { T, world, brain, stage, robot, ground, camera, scene, renderer, view, tick, press, get quality() { return quality; }, run(sec) { for (let i = 0; i < sec * 50; i++) { brain.step(.02); world.step(); prints(); } view.x = world.x; view.y = world.y; view.h = ground.at(world.x, world.y); view.a = Math.atan2(world.y, world.x); for (let i = 0; i < 20; i++) tick(.02); } };
document.body.classList.add('ready');
