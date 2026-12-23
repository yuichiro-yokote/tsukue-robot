import * as T from 'three';
import loadMujoco from '../vendor/mujoco/mujoco.js';
import { createWorld } from './world.js';
import { createBrain } from './brain.js';
import { readDance } from './dancer.js';
import { createRobotView } from './robot-view.js';
import { createPassengers } from './passengers.js';
import { createCrowd } from './crowd.js';
import { createGo2 } from './go2.js';
import { createPet } from './pet.js';
import { BRAKE_SEC } from './sway.js';
import { createSound } from './sound.js';
import { createUI } from './ui.js';
import { createStage, solids } from './stages/train.js';
import { AISLE, LEFT, RIGHT, FRONT } from './stages/train-layout.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), small = Math.min(innerWidth, innerHeight) < 600;
const get = async (u, t) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} を読み込めませんでした`); return r[t](); };
const renderer = new T.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 400);
{ // 金属や塗装に映り込む、簡単な部屋
  const e = new T.Scene(); e.background = new T.Color(0x1a1714); const add = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
  add(0xffc88a, 9, 0, 4, 1, 3, .2, 1); add(0xffb070, 5, -4, 3, 3, .3, 1, 2); add(0x8fb0ff, 3, 0, 1.5, -5, 7, 2, .2); add(0xffe0c0, 2.2, 3, 1, 6, 3, 3, .2); add(0x5a2a18, 1, 0, -3, 0, 12, .2, 12);
  const p = new T.PMREMGenerator(renderer); scene.environment = p.fromScene(e, .03).texture; scene.environmentIntensity = .42;
}
const [mj, g1, weights, mesh, lite, dogMeta, dogMesh, stage] = await Promise.all([loadMujoco(), get('assets/robot/g1.json', 'json'), get('assets/robot/walk.bin', 'arrayBuffer'), get('assets/robot/g1-mesh.bin', 'arrayBuffer'), get('assets/robot/g1-lite.bin', 'arrayBuffer'), get('assets/robot/go2.json', 'json'), get('assets/robot/go2-mesh.bin', 'arrayBuffer'), createStage(scene, { renderer, place: Q.get('place'), shadow: small ? 1024 : 2048 })]);
const world = createWorld(mj, g1, weights, { solids, level: +(Q.get('sway') ?? 1) }); world.reset(+(Q.get('x') ?? 1.4), AISLE, 0);
const robot = createRobotView(g1, mesh, world), brain = createBrain(world);
brain.load = async (d) => { const [meta, data] = await Promise.all([get(`assets/dance/${d.file}.json`, 'json'), get(`assets/dance/${d.file}.bin`, 'arrayBuffer')]); return readDance(meta, data); };
 stage.car.add(robot.root); const passengers = createPassengers(g1, mesh, lite, robot, world); stage.car.add(passengers.root); const crowd = createCrowd(world, brain); passengers.crowd = crowd; brain.crewReady = crowd.ready; brain.others = crowd.others; brain.onDance = crowd.dance; crowd.onEvent = (e) => { if (e.type === 'fall') passengers.drop(e.i); }; crowd.onDown = (i, x, y) => brain.help(x, y); const go2 = createGo2(dogMeta, dogMesh), pet = createPet(go2, world); stage.car.add(go2.root); passengers.dog = pet; pet.people = crowd.others;
if (Q.has('phase')) stage.phase = +Q.get('phase');
const view = { x: world.x, vx: 0, zoom: +(Q.get('zoom') ?? 1), z: +(Q.get('zoom') ?? 1), t: 0, dist: 7, px: .001 };
const sound = createSound(), ui = createUI({ pet, crowd, passengers, T, canvas: $('#view'), camera, scene: stage.car, world, brain, stage, sound, view }), calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
let quality = 1; // 遅い端末では、描く細かさを自動で下げる
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75) * quality); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = 30; const t = Math.tan(camera.fov * Math.PI / 360); view.dist = Math.max(1.5 / t, 1.45 / (t * camera.aspect)); view.px = 2 * t / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let debt = 0, travelled = 0, speed = 15; const focus = new T.Vector3();
function tick(dt) {
  debt = Math.min(debt + dt, .1); while (debt >= .02) { brain.step(.02); world.step(); debt -= .02; }
  view.t += dt; const sinceBrake = world.t - world.brakeAt; speed += ((sinceBrake < BRAKE_SEC ? 5 : 15) - speed) * Math.min(1, dt * (sinceBrake < BRAKE_SEC ? 1.6 : .35)); travelled += dt * speed; crowd.update(dt); const s = world.sway;
  view.z += (view.zoom - view.z) * Math.min(1, dt * 5); const away = view.dist * view.z;
  const lead = pet.driven ? pet : world, leadX = view.hold ?? lead.x; focus.set(world.x, .8, -world.y); const half = away * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, lo = LEFT - .2 + half, hi = RIGHT + .2 - half, mid = (LEFT + RIGHT) / 2, want = lo <= hi ? Math.max(lo, Math.min(hi, leadX)) : Math.min(mid + (half + mid - RIGHT - .2) * 1.3, Math.max((RIGHT - 9) / 2, RIGHT + 16 - half)); // 引くと機関車へ、もっと引くと列車の全体へ寄せる
  view.x += (want - view.x) * Math.min(1, dt * 1.6);
  camera.position.set(view.x, 1.45 + (view.z - 1) * .5, FRONT + away); camera.lookAt(view.x, 1.1 + (view.z - 1) * .62, 0); if (view.free) { const [a, b, f] = view.free; camera.position.set(world.x + a[0], a[1], -world.y + a[2]); camera.lookAt(world.x + b[0], b[1], -world.y + b[2]); }
  if (!Q.has('still') || Q.has('ui')) ui.update(dt);
  robot.update(dt, brain.eyes, Math.hypot(...world.data.qvel.subarray(0, 2)), brain.prop); passengers.update(dt, s, brain); stage.update(dt, view.t, s, focus, view.px, travelled, view.x, half, brain.dancing, world.level, calm); pet.update(dt, s, brain); scene.environmentIntensity = .42 * (1 - .6 * stage.ballroom.level); renderer.render(scene, camera);
}
renderer.shadowMap.autoUpdate = false; let frame = 0, before = performance.now(), since = before, count = 0;
if (!Q.has('still')) renderer.setAnimationLoop((now) => {
  const dt = Math.min(.05, (now - before) / 1000); if (now - before > 500) since = now, count = 0; before = now; count++;
  if (now - since > 2000) { const ms = (now - since) / count; if (ms > 24 && quality > .5) { quality = Math.max(.5, quality * Math.max(.75, 17 / ms)); resize(); } since = now; count = 0; } // 裏に回っていた間は数えない
  if (frame++ % 2 === 0) renderer.shadowMap.needsUpdate = true; tick(dt); // 影は1コマおきに描く
}); else renderer.shadowMap.autoUpdate = true;
Object.assign(window, { app: { T, crowd, passengers, pet, ui, sound, world, brain, stage, robot, camera, scene, renderer, view, tick, get quality() { return quality; }, run(sec) { for (let i = 0; i < sec * 50; i++) { brain.step(.02); world.step(); } view.x = world.x; for (let i = 0; i < 40; i++) tick(.02); } } });
document.body.classList.add('ready');
