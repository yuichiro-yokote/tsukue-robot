// 島の音。録音は使わず、雑音の大きさをゆっくり変えて、寄せて返す波にする
export function createWaves() {
  let ctx, master, on = false;
  const build = () => {
    ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const n = ctx.sampleRate * 6, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = (v + .05 * (Math.random() * 2 - 1)) / 1.05; d[i] = v * 3; }
    const e = d[n - 1] - d[0]; for (let i = 0; i < n; i++) d[i] -= e * i / (n - 1);
    // [周期 秒, 音の高さ, 大きさ, 左右]。周期をずらして、同じ波が続かないようにする
    for (const [sec, freq, vol, side] of [[11.4, 520, .5, -.3], [8.3, 900, .3, .4], [17, 240, .7, 0]]) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), o = ctx.createOscillator(), a = ctx.createGain(), b = ctx.createGain(); s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol * .55; p.pan.value = side; o.frequency.value = 1 / sec; a.gain.value = vol * .42; b.gain.value = freq * .45; o.connect(a); a.connect(g.gain); o.connect(b); b.connect(f.frequency); s.connect(f); f.connect(g); g.connect(p); p.connect(master); s.start(0, Math.random() * 5); o.start(); }
  };
  return { get on() { return on; }, toggle() { if (!ctx) build(); on = !on; if (on) ctx.resume?.(); const t = ctx.currentTime, g = master.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? .8 : 0, t + .8); return on; } };
}
