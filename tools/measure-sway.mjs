// 客車の揺れを強くしていき、G1 が20秒間転ばずにいられる割合を測る。結果は docs/sway-survival.json
// 使い方: node tools/measure-sway.mjs            全条件を測ってまとめる
//         node tools/measure-sway.mjs 条件 最小 最大 [回数]   1条件の一部を測る（.cache/measure/条件-最小-最大.json）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import load from '../vendor/mujoco/mujoco.js';
import { createWorld, JOINTS } from '../src/world.js';
import { STEP } from '../src/g1.js';
import { sway } from '../src/sway.js';

const CONDITIONS = {
  stand: { label: '立つ', cmd: [0, 0, 0] },
  walk: { label: '歩く', cmd: [0.5, 0, 0] },
  wave: { label: '歩きながら手を振る', cmd: [0.5, 0, 0], wave: true },
  wave_raw: { label: '手を振る（対策なし）', cmd: [0.5, 0, 0], wave: true, raw: true },
};
const MAX_LEVEL = 20, TRIALS = 20, RAMP = 2, HOLD = 20, PARALLEL = 4;
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
// 種ごとに違う開始時刻のずれ（0〜60秒）。条件が違っても同じ種には同じ揺れを与える
const offset = (seed) => 60 * (((seed + 1) * 0.6180339887) % 1);
const ARM = [['right_shoulder_pitch', () => -0.5], ['right_shoulder_roll', () => -1.75], ['right_shoulder_yaw', () => -0.2], ['right_elbow', (t) => -0.75 + 0.38 * Math.sin(9 * t)]]
  .map(([name, f]) => [JOINTS.indexOf(name), f]);

function trial(mj, g1, W, c, level, seed) {
  const w = createWorld(mj, g1, W, { level, raw: c.raw });
  w.t = offset(seed);
  const ramp = Math.round(RAMP / STEP), total = ramp + Math.round(HOLD / STEP);
  let n = 0;
  while (n < total && !w.fallen) {
    const t = n * STEP;
    w.level = level * Math.min(1, t / RAMP);
    for (let k = 0; k < 3; k++) w.cmd[k] = c.cmd[k];
    if (c.wave) for (const [j, f] of ARM) { w.pose[j] = f(t); w.poseW[j] = Math.min(1, t / 0.5); }
    w.step(); n++;
  }
  const ok = !w.fallen;
  w.data.delete(); w.model.delete();
  return ok;
}

async function measure(key, from, to, trials) {
  const c = CONDITIONS[key];
  if (!c || ARM.some(([j]) => j < 0) || !(from >= 0 && to <= MAX_LEVEL && from <= to && trials > 0)) throw new Error('引数が正しくない');
  const mj = await load(), g1 = JSON.parse(readFileSync(root('assets/robot/g1.json'))), b = readFileSync(root('assets/robot/walk.bin'));
  const W = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), results = [];
  for (let level = from; level <= to; level++) {
    let survived = 0;
    for (let seed = 0; seed < trials; seed++) survived += trial(mj, g1, W, c, level, seed);
    results.push({ level, survived, trials });
    console.log(`${c.label} 揺れ${level}: ${survived}/${trials}`);
  }
  mkdirSync(root('.cache/measure'), { recursive: true });
  writeFileSync(root(`.cache/measure/${key}-${from}-${to}.json`), JSON.stringify({ key, label: c.label, results }));
}

// 揺れ1の左右加速度と傾き。試行で使う時刻の範囲（0〜82秒）をまとめて見る
function swayStats() {
  let sum = 0, max = 0, roll = 0, n = 0;
  for (let t = 0; t <= 60 + RAMP + HOLD; t += STEP, n++) {
    const s = sway(t, 1); sum += s.ay ** 2; max = Math.max(max, Math.abs(s.ay)); roll = Math.max(roll, Math.abs(s.roll));
  }
  const r = (v) => Math.round(v * 1000) / 1000;
  return { lateralAccelRms: r(Math.sqrt(sum / n)), lateralAccelMax: r(max), rollMaxDeg: r(roll * 180 / Math.PI) };
}

async function all(to) {
  // 空いた枠ができないように、条件と揺れの強さの1組ずつを別プロセスにする
  const t0 = performance.now(), keys = Object.keys(CONDITIONS);
  const queue = Array.from({ length: to + 1 }, (_, level) => keys.map((key) => [key, level])).flat();
  const run = async () => {
    for (let job; (job = queue.shift());) await new Promise((ok, ng) => {
      const [key, level] = job;
      spawn(process.execPath, [fileURLToPath(import.meta.url), key, String(level), String(level), String(TRIALS)], { stdio: 'inherit' })
        .on('error', ng).on('exit', (code) => (code === 0 ? ok() : ng(new Error(`${key} 揺れ${level} が失敗した (${code})`))));
    });
  };
  await Promise.all(Array.from({ length: PARALLEL }, run));
  const conditions = keys.map((key) => ({ key, label: CONDITIONS[key].label,
    results: Array.from({ length: to + 1 }, (_, level) => JSON.parse(readFileSync(root(`.cache/measure/${key}-${level}-${level}.json`))).results[0]) }));
  const out = { trialsPerPoint: TRIALS, rampSeconds: RAMP, holdSeconds: HOLD, level1: swayStats(), conditions };
  mkdirSync(root('docs'), { recursive: true });
  writeFileSync(root('docs/sway-survival.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(out.level1, `全体 ${((performance.now() - t0) / 1000).toFixed(0)}秒`);
}

const [key, from, to, trials = TRIALS] = process.argv.slice(2);
if (key) await measure(key, Number(from), Number(to), Number(trials));
else await all(8); // 8で全条件が全部転ぶ
