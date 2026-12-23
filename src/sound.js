// 客車の音。録音は使わず WebAudio の計算だけで作る。眺める作品なので全体に静かめ。
import { JOINT_EVERY } from './sway.js';
import { createMusic } from './music.js';
const JOINTS = [0.05, 0.27]; // 周期の中で車輪が継ぎ目を踏む時刻 [秒]（sway.js と同じ）
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createSound() {
  let ctx = null, comp, master, bed, white, echo, music, on = false, lastT = null, lastLevel = null;

  const gain = (v, out) => { const g = ctx.createGain(); g.gain.value = v; g.connect(out); return g; };
  const filter = (type, freq, q, out) => {
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(out); return f;
  };
  const pan = (x, out) => { const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(out); return p; };
  // 立ち上がって指数で消える音量
  const env = (at, peak, attack, dur, out) => {
    const g = gain(0, out);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    return g;
  };
  const tone = (type, freq, at, dur, out, endFreq) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, at);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, at + dur);
    o.connect(out); o.start(at); o.stop(at + dur + 0.05);
  };
  const noise = (at, dur, out) => {
    const s = ctx.createBufferSource(); s.buffer = white; s.connect(out);
    s.start(at, Math.random() * (white.duration - dur)); s.stop(at + dur);
  };
  const loop = (buffer, out) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(out); s.start(); };
  // ゆっくりした揺らぎを param に足す
  const lfo = (freq, depth, param) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq; g.gain.value = depth;
    o.connect(g); g.connect(param); o.start();
  };

  function build() {
    ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = gain(0, comp);
    const len = ctx.sampleRate * 4;
    white = ctx.createBuffer(1, len, ctx.sampleRate);
    const brown = ctx.createBuffer(1, len, ctx.sampleRate), w = white.getChannelData(0), b = brown.getChannelData(0);
    for (let i = 0, v = 0; i < len; i++) { w[i] = Math.random() * 2 - 1; v = (v + 0.02 * w[i]) / 1.02; b[i] = v * 3.5; }
    const drift = b[len - 1] - b[0];
    for (let i = 0; i < len; i++) b[i] -= drift * i / (len - 1); // くり返しの境目で音が跳ねないように

    music = createMusic(ctx, master, white);
    bed = gain(0.2, master); // 走行の下地
    const rumble = gain(1, bed); loop(brown, filter('lowpass', 180, 0.7, rumble)); lfo(0.13, 0.2, rumble.gain);
    const wind = gain(0.025, bed), band = filter('bandpass', 520, 1.2, wind);
    loop(white, band); lfo(0.07, 180, band.frequency); lfo(0.11, 0.012, wind.gain);

    // 汽笛の残響
    echo = ctx.createDelay(1); echo.delayTime.value = 0.23;
    const damp = filter('lowpass', 900, 0.5, gain(0.35, echo));
    echo.connect(damp); echo.connect(gain(0.4, master));
  }

  // 継ぎ目の一打：低い胴鳴りと短い金属のこすれ
  function clack(freq, strength, x) {
    const at = ctx.currentTime, out = pan(x, master);
    tone('sine', freq, at, 0.22, env(at, 0.3 * strength, 0.006, 0.22, out), freq * 0.75);
    noise(at, 0.09, filter('bandpass', freq * 28, 4, env(at, 0.09 * strength, 0.003, 0.09, out)));
  }

  return {
    get on() { return on; },
    stream() { const d = ctx.createMediaStreamDestination(); comp.connect(d); return d.stream; }, // 録画用
    toggle() {
      if (!ctx) build();
      on = !on;
      if (on) ctx.resume?.();
      const at = ctx.currentTime, g = master.gain;
      g.cancelScheduledValues(at); g.setValueAtTime(g.value, at); g.linearRampToValueAtTime(on ? 0.7 : 0, at + 0.4);
      lastT = null;
      return on;
    },
    update(t, level = 1) {
      if (!on) return;
      const l = clamp(level, 0, 4), prev = lastT; lastT = t;
      if (l !== lastLevel) { lastLevel = l; bed.gain.setTargetAtTime(0.16 + 0.04 * l, ctx.currentTime, 0.3); }
      if (prev === null || t < prev || t - prev > 0.5) return; // 時刻が飛んだ分は鳴らさない
      JOINTS.forEach((at, i) => {
        if (Math.floor((t - at) / JOINT_EVERY) > Math.floor((prev - at) / JOINT_EVERY))
          clack(i ? 72 : 96, (i ? 0.75 : 1) * (0.55 + 0.15 * l), i ? 0.25 : -0.25);
      });
    },
    // 踊りの曲。音を切っているあいだは鳴らない
    tune(dancing) {
      if (!music) return; if (dancing?.d !== this.playing) { this.playing = dancing?.d; dancing ? music.start(dancing.d) : music.stop(); }
      if (dancing) music.update(dancing.beat);
    },
    knock(x = 0) {
      if (!on) return;
      const out = pan(clamp(x, -1, 1), master);
      for (const at of [ctx.currentTime, ctx.currentTime + 0.17]) {
        tone('sine', 880, at, 0.09, env(at, 0.22, 0.002, 0.09, out), 760);
        tone('sine', 2150, at, 0.04, env(at, 0.07, 0.001, 0.04, out));
      }
    },
    step(strength = 0.5) {
      const s = clamp(strength, 0, 1);
      if (!on || !s) return;
      const at = ctx.currentTime;
      tone('triangle', 210, at, 0.06, env(at, 0.09 * s, 0.002, 0.06, master), 140); // 木の床
      noise(at, 0.03, filter('bandpass', 2600 + Math.random() * 600, 6, env(at, 0.12 * s, 0.001, 0.03, master))); // ブリキ
    },
    punch() { // 検札ばさみ
      if (!on) return; const at = ctx.currentTime; noise(at, 0.03, filter('bandpass', 3400, 5, env(at, 0.35, 0.001, 0.03, master))); noise(at + 0.06, 0.03, filter('bandpass', 2300, 6, env(at + 0.06, 0.25, 0.001, 0.03, master)));
    },
    wind() { // ぜんまいを巻く
      if (!on) return;
      for (let i = 0; i < 14; i++) { const at = ctx.currentTime + i * 0.12; noise(at, 0.025, filter('bandpass', 1900 + i * 60, 9, env(at, 0.3, 0.001, 0.025, master))); tone('square', 320 + i * 9, at, 0.02, env(at, 0.018, 0.001, 0.02, master)); }
    },
    squeal() { // 急ブレーキ：車輪のきしみと、車体のきしみ
      if (!on) return; const at = ctx.currentTime, g = env(at, 0.05, 0.12, 1.7, master); g.connect(echo);
      for (const [f, d] of [[1870, 7], [2420, -9], [3110, 5]]) { const o = tone('triangle', f, at, 1.7, g, f * 0.82); o?.detune?.setValueAtTime(d, at); }
      noise(at, 1.5, filter('bandpass', 2300, 9, env(at, 0.22, 0.1, 1.5, master))); noise(at + 0.05, 0.4, filter('lowpass', 240, 1, env(at + 0.05, 0.5, 0.02, 0.4, master)));
    },
    whistle() {
      if (!on) return;
      const at = ctx.currentTime, g = gain(0, master), out = filter('lowpass', 1400, 0.7, g);
      g.connect(echo);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.045, at + 0.7);
      g.gain.setValueAtTime(0.045, at + 1.7);
      g.gain.linearRampToValueAtTime(0, at + 2.5);
      for (const f of [311, 370, 466]) tone('triangle', f * 0.97, at, 2.5, out, f);
    },
  };
}
