// 見る人の操作。ガラスをたたく、床を指す、キーで歩かせる、揺れ・時間・音を変える
import { PLACES } from './places.js';
import { DANCES } from './dance.js';
import { createDiary } from './diary.js';
import { createOdd } from './odd.js';
import { ROOMS, PITCH, FRONT, LEFT, RIGHT } from './stages/train-layout.js';
const $ = (s) => document.querySelector(s);
const WORDS = [[0, 'なめらか'], [.5, 'おだやか'], [1, 'ふつう'], [1.5, '強め'], [2.5, '荒れた線路'], [4, '踏ん張る限界'], [5, '転ぶほど']];
const KEYS = { ArrowUp: [0, .55], ArrowDown: [0, -.35], ArrowLeft: [2, .95], ArrowRight: [2, -.95], KeyQ: [1, .3], KeyE: [1, -.3] };

export function createUI({ pet, crowd, passengers, T, canvas, camera, scene, world, brain, stage, sound, view }) {
  const hint = $('#hint'), swayIn = $('#sway'), word = $('#swayWord'), hours = [...document.querySelectorAll('[name=hour]')];
  let used = 0; const learned = () => { if (++used >= 2) hint.classList.add('done'); }; setTimeout(() => hint.classList.add('done'), 14000);
  const setSway = (v) => { world.level = v; swayIn.value = v; word.value = WORDS.filter(([k]) => v >= k).pop()[1]; swayIn.setAttribute('aria-valuetext', word.value); };
  swayIn.addEventListener('input', () => setSway(+swayIn.value)); setSway(world.level);

  // 時間は、放っておくとゆっくり進む。選ぶと、そこまで早送りする
  let want = null; for (const h of hours) h.addEventListener('change', () => { want = +h.value; const p = stage.phase; while (want < p) want += 4; });
  const soundButton = $('#sound'), setSound = () => { const on = sound.toggle(); soundButton.textContent = on ? '音を消す' : '音を出す'; soundButton.setAttribute('aria-pressed', on); }; soundButton.addEventListener('click', setSound);
  $('#about').addEventListener('click', () => $('#ticket').showModal()); $('#ticket').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  // 踊りを選ぶ。曲を聞けるように、音も出す
  const hall = $('#hall'), danceButton = $('#dance'); for (const d of DANCES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.name; b.dataset.dance = d.id; $('#dances').append(b);
    b.addEventListener('click', () => { hall.close(); if (odd.on) return say('まぎれた1体を終えてから踊ってください'); if (pet.driven) drive(false); if (!brain.dance(d.id)) return say(brain.canDance() ? '車掌が立ち上がるまで待ってください' : '揺れが強くて踊れません。揺れを弱めてください'); if (!sound.on) setSound(); learned(); taught = true; view.zoom = Math.max(.9, Math.min(1.25, view.zoom)); diary.add(`${d.name}を踊りはじめた。`, 'dance'); say(`ダンスホールへようこそ　${d.name}`); }); }
  brain.onDanceError = () => say('踊りのデータを読み込めませんでした。通信を確かめて、もう一度選んでください');
  danceButton.addEventListener('click', () => { if (brain.dancing || brain.spot?.name === 'dance') { brain.dancing ? brain.stopDance() : brain.greet(true); } else hall.showModal(); }); hall.addEventListener('click', (e) => { if (e.target === hall) hall.close(); });

  // 行き先の一覧。選ぶと、用意ができしだいトンネルに入る。動きを減らす設定では、その場で切り替える
  const trip = stage.scenery, board = $('#board'), here = $('#here'), plates = new Map(), still = matchMedia('(prefers-reduced-motion: reduce)');
  const showPlace = () => { const p = trip.next ?? trip.place; here.textContent = p.name; for (const [id, b] of plates) b.setAttribute('aria-current', id === p.id); };
  for (const name of new Set(PLACES.map((p) => p.group))) {
    const sec = document.createElement('section'), h = document.createElement('h3'), list = document.createElement('div'); h.textContent = name; sec.append(h, list); $('#places').append(sec);
    for (const p of PLACES.filter((q) => q.group === name)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.dataset.place = p.id; plates.set(p.id, b); list.append(b); b.addEventListener('click', () => { still.matches ? trip.jump(p.id) : trip.go(p.id); learned(); showPlace(); board.close(); }); }
  }
  if (still.matches) trip.auto = false; const call = $('#call'), say = (t) => { call.textContent = t; call.classList.add('on'); clearTimeout(say.id); say.id = setTimeout(() => call.classList.remove('on'), 4200); };
  trip.onTunnel = (p) => { showPlace(); sound.whistle(); brain.announce(); say(`まもなく、${p.name}`); }; trip.onArrive = (p) => { showPlace(); diary.add('トンネルを抜けた。', 'place'); }; showPlace();
  $('#where').addEventListener('click', () => board.showModal()); board.addEventListener('click', (e) => { if (e.target === board) board.close(); });

  // 遊ぶ：急ブレーキ、まぎれた1体、Go2の操作、車掌日誌
  const HOURS = ['夕', '夜', '朝', '昼'], diary = createDiary({ list: $('#logList'), sum: $('#logSum') }, () => `${trip.place.name}、${HOURS[Math.round(stage.phase) % 4]}`), games = $('#games'), driveButton = $('#drive');
  const odd = createOdd({ box: $('#quiz'), text: $('#quizText'), brakeButton: $('#quizBrake'), nextButton: $('#quizNext'), endButton: $('#quizEnd') }, { world, brain, crowd, view, setSway, diary, brake: () => brake(), T, camera, scene });
  const drive = (on) => { pet.driven = on; pet.manual = null; pet.goalY = null; brain.manual = null; driveButton.firstElementChild.textContent = on ? '車掌を動かす' : 'Go2を動かす'; driveButton.lastElementChild.textContent = on ? '車掌の操作に戻します' : '四足ロボットを歩かせます'; say(on ? 'Go2を動かします。矢印キーか、床を押してください' : '車掌の操作に戻りました'); };
  $('#play').addEventListener('click', () => games.showModal()); games.addEventListener('click', (e) => { if (e.target === games) games.close(); });
  $('#brake').addEventListener('click', () => { games.close(); learned(); if (brake() === false) say('列車が速さを取り戻すまで待ってください'); });
  driveButton.addEventListener('click', () => { games.close(); learned(); odd.stop(); drive(!pet.driven); });
  $('#odd').addEventListener('click', () => { games.close(); if (brain.dancing || brain.spot?.name === 'dance') return say('踊りが終わってから始めてください'); if (!crowd.on) return say(crowd.dead ? 'この端末では、乗客の物理計算を動かせませんでした' : '乗客が支度をしています。少し待ってから、もう一度押してください'); learned(); if (pet.driven) drive(false); odd.start(); });
  $('#diary').addEventListener('click', () => { games.close(); diary.show(); $('#log').showModal(); }); $('#log').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  const who = (i) => ['窓辺の乗客', '', '話し好きの乗客', '聞き上手の乗客', '写真機の乗客'][i - 8] || '乗客';
  crowd.onEvent = ((f) => (e) => { f(e); if (e.type === 'fall') diary.add(`${who(e.i)}が転んだ。`, 'fall'); })(crowd.onEvent); passengers.onHat = (p) => diary.add(`Go2が、${who(passengers.people.indexOf(p))}の帽子を届けた。`, 'hat');

  // 急ブレーキ。押さなくても、ときどき起きる。動きを減らす設定では、押したときだけ
  let quiet = 70 + Math.random() * 60; const brake = () => { if (world.t - world.brakeAt < 9) return false; world.brakeAt = world.t + .9; sound.squeal(); quiet = 110 + Math.random() * 90; say('急ブレーキです'); diary.add('急ブレーキ。'); };

  // 床を指したときの目印
  const light = (o = 0) => new T.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: o, depthWrite: false, toneMapped: false });
  const plate = document.createElement('canvas'); plate.width = plate.height = 256; { const c = plate.getContext('2d'); c.translate(128, 128); const g = c.createRadialGradient(0, 0, 20, 0, 0, 122); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,.04)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 118, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 112, 0, 7); c.stroke(); c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 32, -14 + s * 9, 17, 31, s * .1, 0, 7); c.fill(); c.beginPath(); c.ellipse(s * 29, 41 + s * 9, 13, 15, 0, 0, 7); c.fill(); } }
  const face = new T.CanvasTexture(plate), disc = () => { const m = new T.Mesh(new T.PlaneGeometry(.62, .62).rotateX(-Math.PI / 2), light()); m.material.map = face; m.position.y = .03; m.renderOrder = 5; scene.add(m); return m; };
  const mark = disc(), aim = disc(), area = new T.Group(); scene.add(area); // mark は決まった行き先、aim はいま指している所、area は歩ける範囲
  { const m = light(); const add = (x0, x1, z0, z1) => { const q = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), m); q.position.set((x0 + x1) / 2, .022, (z0 + z1) / 2); area.add(q); }; add(LEFT + .1, RIGHT - .1, 1.6, FRONT - .16); for (let i = 0; i < ROOMS; i++) add(i * PITCH - .48, i * PITCH + .48, .25, 1.6); area.userData.m = m; }
  const dots = new T.InstancedMesh(new T.CircleGeometry(.035, 20).rotateX(-Math.PI / 2), light(.85), 60); dots.frustumCulled = false; dots.count = 0; dots.renderOrder = 5; scene.add(dots); const dot = new T.Matrix4();
  const tip = $('#tip'), tell = (text, x, y) => { tip.textContent = text; tip.style.transform = `translate(${Math.round(Math.max(84, Math.min(innerWidth - 84, x)))}px, ${Math.round(y)}px) translate(-50%, 0)`; tip.classList.toggle('on', !!text); };
  let over = null, taught = false, seen = 0; const at3 = new T.Vector3();
  const inv = new T.Matrix4(), ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0, 1, 0), 0), p = new T.Vector3();
  const pickFloor = (cx, cy) => {
    ray.setFromCamera(new T.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), camera); ray.ray.applyMatrix4(inv.copy(scene.matrixWorld).invert()); // 揺れている車体から見た位置に直す
    if (!ray.ray.intersectPlane(floor, p)) return null; const x = p.x, y = -p.z;
    if (y > -FRONT && y < -1.08) return [x, y]; const i = Math.round(x / PITCH); return y >= -1.08 && y < .3 && i >= 0 && i < ROOMS && Math.abs(x - i * PITCH) < .5 ? [x, y] : null;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return; learned(); if (odd.on) return odd.tap(e.clientX, e.clientY); const f = pickFloor(e.clientX, e.clientY);  over = null; tell('', 0, 0);
    if (pet.driven && f) { pet.goTo(...f); mark.position.set(pet.goal, .03, -pet.goalY); mark.material.opacity = 1; mark.scale.setScalar(1.5); return; }
    if (f && !world.fallen && !world.rising) { taught = true; brain.goPoint(...f); mark.position.set(brain.spot.x, .03, -brain.spot.y); mark.material.opacity = 1; mark.scale.setScalar(1.5); return; }
    const r = document.createElement('i'); r.className = 'knock'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.append(r); setTimeout(() => r.remove(), 800);
    sound.knock(e.clientX / innerWidth * 2 - 1); brain.greet();
  });

  // マウスを乗せると、押したら何が起きるかを先に見せる
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; if (odd.on || pet.driven) { over = null; canvas.style.cursor = 'pointer'; return tell('', 0, 0); } const f = pickFloor(e.clientX, e.clientY), can = f && !world.fallen && !world.rising; over = can ? brain.snap(...f) : null; canvas.style.cursor = can ? 'none' : 'pointer'; tell(can ? 'ここへ歩く' : 'ガラスをたたく', e.clientX, e.clientY + 26); });
  canvas.addEventListener('pointerleave', () => { over = null; tell('', 0, 0); });

  // ホイールか指2本で、引いたり寄ったりする
  const zoom = (k) => { view.zoom = Math.max(.6, Math.min(12, view.zoom * k)); }, fingers = new Map(); let gap = 0;
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) gap = spread(); });
  canvas.addEventListener('pointermove', (e) => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const g = spread(); if (gap > 0 && g > 0) zoom(gap / g); gap = g; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => fingers.delete(e.pointerId));

  const held = new Set(), steer = () => { const v = [0, 0, 0]; for (const k of held) v[KEYS[k][0]] += KEYS[k][1]; if (pet.driven) pet.manual = held.size ? [v[0] * 1.5, v[2] * 1.9] : null; else brain.manual = held.size ? v : null; };
  addEventListener('keydown', (e) => { if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey || odd.on || $('#ticket').open || games.open || $('#log').open || board.open || hall.open || e.target.matches?.('input')) return; e.preventDefault(); if (!held.has(e.code)) { held.add(e.code); learned(); steer(); } });
  addEventListener('keyup', (e) => { if (held.delete(e.code)) steer(); }); addEventListener('blur', () => { held.clear(); steer(); });

  // 足音は、足が床へ戻った瞬間に鳴らす
  const feet = ['left', 'right'].map((s) => ({ id: world.bodyId(`${s}_ankle_roll_link`) * 3 + 2, up: false })); let busy = false, snips = 0, wasRising = false, shown = -1, fell = 0, helped = brain.helps;
  return {
    update(dt) {
      if (want !== null) { stage.phase += (want - stage.phase) * Math.min(1, dt * 1.4); if (want - stage.phase < .01) { stage.phase = want % 4; want = null; } } else stage.phase = (stage.phase + dt / 80) % 4;
      const now = Math.round(want ?? stage.phase) % 4; if (now !== shown) { shown = now; hours[now].checked = true; }
      const going = brain.state === 'walk' && brain.spot?.x === mark.position.x; mark.material.opacity = Math.max(going ? .8 : 0, mark.material.opacity - dt * 1.2); mark.scale.setScalar(1 + (mark.scale.x - 1) * Math.exp(-dt * 7));
      const fake = odd.reveal; if (fake) { mark.position.set(fake[0], .03, -fake[1]); mark.material.opacity = 1; }
      { let n = 0; if (going) { let a = [world.x, world.y], left = .34; for (const b of brain.path) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (left < l && n < 60) { const k = left / l, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k; if (Math.hypot(x - mark.position.x, y + mark.position.z) > .36) dots.setMatrixAt(n++, dot.makeTranslation(x, .028, -y)); left += .24; } left -= l; a = b; } } dots.count = n; dots.instanceMatrix.needsUpdate = true; }
      if (!still.matches && !document.hidden && (quiet -= dt) < 0) { if (odd.on || brain.dancing || brain.spot?.name === 'dance' || trip.inTunnel || world.level > 2.5) quiet = 20; else brake(); }
      // 始めは、車掌の少し先の床に目印を出して、押せることを知らせる
      seen += dt; const teach = !taught && !over && !brain.dancing && seen > 1.5 && seen < 16 && brain.state !== 'fallen'; if (teach) { const s = brain.snap(world.x + (world.x > (LEFT + RIGHT) / 2 ? -1.15 : 1.15), -2.2); aim.position.set(s[0], .03, -s[1]); scene.localToWorld(at3.set(s[0], 0, -s[1] + .3)).project(camera); tell('ここを押すと歩きます', (at3.x + 1) / 2 * innerWidth, (1 - at3.y) / 2 * innerHeight + 6); } else if (seen >= 16 && !taught) { taught = true; if (!over) tell('', 0, 0); }
      if (over) aim.position.set(over[0], .03, -over[1]); aim.material.opacity += ((over || teach ? 1 : 0) - aim.material.opacity) * Math.min(1, dt * 12); aim.scale.setScalar(1 + .07 * Math.sin(seen * 4.5)); area.userData.m.opacity += ((over ? .13 : 0) - area.userData.m.opacity) * Math.min(1, dt * 8);
      sound.update(world.t, world.level); sound.tune(brain.dancing); { const on = !!brain.dancing || (brain.spot?.name === 'dance' && ['walk', 'turn'].includes(brain.state)); if (on !== busy) { busy = on; danceButton.textContent = on ? '踊りをやめる' : '踊る'; } } if (brain.snips !== snips) { snips = brain.snips; sound.punch(); if (snips % 2 === 0) diary.add('切符を確かめた。', 'ticket'); } if (world.rising && !wasRising) sound.wind(); wasRising = world.rising; if (brain.falls !== fell) { fell = brain.falls; diary.add('車掌が転んだ。身なりを直して、仕事に戻る。', 'self'); } if (brain.helps !== helped) { helped = brain.helps; diary.add('転んだ乗客に手を貸した。', 'help'); } odd.update(dt);
      for (const f of feet) { const z = world.data.xpos[f.id]; if (z > .07) f.up = true; else if (f.up && z < .048) { f.up = false; if (!world.fallen && !world.rising) sound.step(.55); } }
    },
  };
}
