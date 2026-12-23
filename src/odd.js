// まぎれた1体。並んだ乗客のうち1人だけが録画の動きで、揺れに踏ん張っていない。それを見つける。3問
const LEVELS = [2.2, 1.6, 1.1];
export function createOdd(el, { world, brain, crowd, view, setSway, diary, brake, T, camera, scene }) {
  let on = false, round = 0, score = 0, phase = '', used = false, before = 1, zoom = 1, waited = 0; const v = new T.Vector3();
  const HALL = 8.46, show = (t) => { el.text.textContent = t; }, buttons = (b, n) => { el.brakeButton.hidden = !b; el.nextButton.hidden = !n; };
  const ask = () => { phase = 'wait'; used = false; waited = 0; setSway(.5); // 並ぶ間は、揺れを弱める
    show(round ? `第${round + 1}問。乗客が姿勢を整えています` : '乗客が並びます。1人だけ、録画の動きにすり替わります'); buttons(false, false); };
  const o = {
    get on() { return on; }, get state() { return { round, score, phase, used }; },
    start() { if (on) return; on = true; round = score = 0; before = world.level; zoom = view.zoom; el.box.hidden = false; view.hold = HALL; view.zoom = Math.max(1.15, Math.min(1.5, view.zoom)); brain.keep = true; brain.goPoint(HALL - 3, -2.3); crowd.call('game'); ask(); },
    stop() { if (!on) return; on = false; el.box.hidden = true; view.hold = null; view.zoom = zoom; brain.keep = false; crowd.call('endGame'); setSway(before); },
    answer(i) { const g = crowd.play; if (phase !== 'guess' || !g) return; const hit = i === g.fake; if (hit) score++; phase = 'told'; const last = round === LEVELS.length - 1; show(`${hit ? '正解です。この乗客だけ、録画の動きでした。' : 'その乗客は、自分で踏ん張っています。印の付いた乗客が録画でした。'}${last ? `　3問中${score}問、見つけました` : ''}`); buttons(false, true); el.nextButton.textContent = last ? '終わる' : '次へ'; if (last) diary.add(`まぎれた1体を、3問中${score}問見つけてもらった。`); },
    // 押した所にいちばん近い乗客を選ぶ
    tap(x, y) { if (phase !== 'guess') return; let best = -1, d = innerWidth < 600 ? 46 : 80; for (const i of crowd.list) { const b = crowd.body(i); if (!b) continue; scene.localToWorld(v.set(b[0], .85, -b[1])).project(camera); const px = Math.abs((v.x + 1) / 2 * innerWidth - x), py = Math.abs((1 - v.y) / 2 * innerHeight - y); if (px < d && py < innerHeight * .4) { d = px; best = i; } } if (best >= 0) o.answer(best); },
    // 録画だった乗客の、画面での位置。印を付けるのに使う
    get reveal() { const g = crowd.play; return on && phase === 'told' && g && g.fake >= 0 ? crowd.body(g.fake) : null; },
    update(dt) { if (!on) return; if (!crowd.on) return o.stop(); if (phase === 'wait') { waited += dt; if (crowd.play?.phase === 'guess') { phase = 'guess'; setSway(LEVELS[round]); show(`第${round + 1}問。踏ん張っていない乗客を1人、押してください`); buttons(true, false); } else if (waited > 75) { waited = 0; crowd.call('game'); show('乗客が並び直しています'); } } },
  };
  el.brakeButton.addEventListener('click', () => { if (used || phase !== 'guess') return; if (brake() === false) return; used = true; el.brakeButton.hidden = true; });
  el.nextButton.addEventListener('click', () => { if (round === LEVELS.length - 1) return o.stop(); round++; crowd.call('nextRound'); ask(); }); el.endButton.addEventListener('click', () => o.stop());
  return o;
}
