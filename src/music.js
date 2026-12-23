// 踊りの曲。録音も既存の曲も使わず、リズムと和音と旋律をこの作品のために書き、WebAudio で鳴らす
// 1小節を16に割る。リズムは x=強い、o=弱い。低音は和音の中の音（1 5 8）、旋律は音階の何番目か（- は伸ばす）
const P = (s) => s.replace(/[\s|]/g, ''), hz = (m) => 440 * 2 ** ((m - 69) / 12), MINOR = [0, 3, 5, 7, 10], MAJOR = [0, 2, 4, 7, 9];
const Cm = (r) => [r, r + 3, r + 7, r + 10], CM = (r) => [r, r + 4, r + 7, r + 11], C7 = (r) => [r, r + 4, r + 7, r + 10];
const SONGS = {
  shuffle: { swing: 0, key: 69, scale: MINOR, chords: [Cm(45), CM(41), CM(48), C7(43)], kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'o.x.o.x.o.x.o.xo', open: '..x...x...x...x.', bass: '..1..1.8..1..1.8', saw: true, stab: 'x..x..x...x..x..', keys: 'pluck',
    lead: '4.4.3.4.5-..3.2.|4.4.3.4.7-..5.4.|5.5.4.5.7.5.4.3.|4-..3-..2-..0-..' },
  hiphop: { swing: .16, key: 64, scale: MINOR, chords: [Cm(40), Cm(40), CM(36), C7(35)], kick: 'x..o..x...x.....', clap: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo', bass: '1..1..1...8...5.', sub: true, stab: '..x.....x.......', keys: 'epiano',
    lead: '7-..5.4.....5.4.|3-..........0.2.|7-..5.4.....7.8.|7-..5-..4.......' },
  salsa: { swing: 0, beats: 8, key: 69, scale: MINOR, chords: [Cm(45), Cm(50), C7(52), Cm(45)], kick: '................', clap: 'x..x..x...x.x...', conga: '..o.xx..o.o.xx..', bell: 'x.o.x.oox.o.x.oo', hat: 'xoxoxoxoxoxoxoxo', bass: '...1..5....1..8.', stab: 'x.xx.x.xx.xx.x.x', keys: 'piano',
    lead: '4.5.7-..5.4.3...|5.7.8-..7.5.4...|7.7.5.7.8.7.5.4.|4-..3-..2.3.0...' },
  disco: { swing: 0, key: 67, scale: MINOR, chords: [Cm(43), C7(48), CM(41), C7(38)], kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'o.x.o.x.o.x.o.x.', open: '..x...x...x...x.', bass: '1.8.1.8.1.8.1.8.', saw: true, stab: '..x..x....x..x..', keys: 'strings',
    lead: '0-..3.4.5-..4.3.|4-......3.4.5.7.|8-..7.5.7-..5.4.|5-..4-..3-......' },
  broadway: { swing: .3, key: 60, scale: MAJOR, chords: [CM(36), C7(45), Cm(38), C7(43)], kick: 'x.......x.......', clap: '....x.......x...', hat: 'x...x..ox...x..o', bass: '1...5...8...5...', stab: '......x.......x.', keys: 'brass',
    lead: '3-..4.3.5-..4...|3.4.5-..7-......|5-..4.5.7.5.4.2.|3-..2-..0-......' },
  nineties: { swing: .2, key: 62, scale: MINOR, chords: [Cm(38), CM(46), CM(41), C7(48)], kick: 'x..x....x.x.....', clap: '....x.......x..o', hat: 'x.ooxoo.x.ooxoo.', bass: '1..1..8.1.8..5..', saw: true, stab: 'x..x......x.x...', keys: 'brass',
    lead: '5...5.7.5.4.3...|4...4.5.4.3.0...|5...5.7.8.7.5...|7-..5-..4.3.....' },
  party: { swing: 0, key: 65, scale: MAJOR, chords: [CM(41), Cm(38), CM(46), C7(48)], kick: 'x...x...x...x.x.', clap: '....x.......x...', hat: 'xoxoxoxoxoxoxoxo', open: '......x.......x.', bass: '1.11..8.1.11..5.', saw: true, stab: 'x...x.x.....x.x.', keys: 'epiano',
    lead: '5.5.4.3.5-......|5.5.4.3.2-......|3.3.4.5.7-..8.7.|5-..4-..3-......' },
  jazz: { swing: .32, key: 62, scale: MINOR, chords: [Cm(38), C7(43), CM(36), C7(45)], kick: 'o.......o.......', clap: '................', rim: '....x.......x...', hat: 'x...x..xx...x..x', bass: '1...5...8...5...', stab: '...x......x.....', keys: 'epiano',
    lead: '4-..5.7.....8.7.|5-..4.5.........|7-..5.4.....3.4.|5-..........4.3.' },
};
for (const s of Object.values(SONGS)) for (const k of ['kick', 'clap', 'hat', 'open', 'conga', 'bell', 'rim', 'bass', 'stab', 'lead']) s[k] = P(s[k] ?? '................');

export function createMusic(ctx, out, white) {
  const bus = ctx.createGain(); bus.gain.value = 0; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; bus.connect(comp); comp.connect(out);
  const pump = ctx.createGain(); pump.connect(bus); // 低い太鼓のたびに、和音を少し引っこめる
  const echo = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain(); echo.delayTime.value = .28; back.gain.value = .3; wet.gain.value = .22; echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(pump);
  const bq = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const env = (at, peak, a, len, to) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + len); g.connect(to); return g; };
  const osc = (type, f, at, len, to, cents = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.detune.value = cents; o.connect(to); o.start(at); o.stop(at + len + .03); return o; };
  const noise = (at, len, type, f, q, peak) => { const s = ctx.createBufferSource(); s.buffer = white; s.connect(bq(type, f, q, env(at, peak, .001, len, bus))); s.start(at, Math.random() * 3); s.stop(at + len + .02); };
  const drum = {
    kick: (at, v) => { const o = osc('sine', 150, at, .34, env(at, .95 * v, .002, .34, bus)); o.frequency.exponentialRampToValueAtTime(46, at + .1); noise(at, .012, 'highpass', 2500, .5, .16 * v); const g = pump.gain; g.setValueAtTime(.45, at); g.linearRampToValueAtTime(1, at + .2); },
    clap: (at, v) => { for (const d of [0, .011, .023]) noise(at + d, d === .023 ? .17 : .02, 'bandpass', 1500, .8, .42 * v); osc('triangle', 190, at, .1, env(at, .2 * v, .001, .11, bus)); },
    hat: (at, v) => noise(at, .045, 'highpass', 8000, .7, .15 * v), open: (at, v) => noise(at, .2, 'highpass', 7000, .7, .13 * v),
    conga: (at, v) => { const o = osc('sine', v > .8 ? 260 : 195, at, .18, env(at, .34 * v, .002, .19, bus)); o.frequency.exponentialRampToValueAtTime(v > .8 ? 220 : 165, at + .1); },
    bell: (at, v) => { const f = bq('bandpass', 900, 2, env(at, .13 * v, .001, .16, bus)); osc('square', 562, at, .16, f); osc('square', 845, at, .16, f); }, rim: (at, v) => { osc('triangle', 1700, at, .03, env(at, .22 * v, .001, .035, bus)); },
  };
  const keys = {
    pluck: (c, at, q) => { for (const n of c) { const f = bq('lowpass', 2600, 2, env(at, .07, .003, .22, pump)); f.connect(echo); f.frequency.setValueAtTime(3800, at); f.frequency.exponentialRampToValueAtTime(500, at + .2); osc('sawtooth', hz(n + 24), at, .22, f, 6); osc('sawtooth', hz(n + 24), at, .22, f, -6); } },
    piano: (c, at) => { for (const n of [c[0] + 24, c[1] + 24, c[2] + 24, c[0] + 36]) { osc('triangle', hz(n), at, .3, env(at, .1, .002, .3, pump)); osc('sine', hz(n + 12), at, .15, env(at, .035, .001, .15, pump)); } },
    epiano: (c, at) => { for (const n of c) { const g = env(at, .085, .004, .9, pump); osc('sine', hz(n + 24), at, .9, g); osc('sine', hz(n + 36), at, .25, env(at, .028, .001, .25, pump)); } },
    strings: (c, at) => { for (const n of c) { const f = bq('lowpass', 3200, .5, env(at, .042, .02, .34, pump)); f.connect(echo); osc('sawtooth', hz(n + 24), at, .34, f, 9); osc('sawtooth', hz(n + 36), at, .34, f, -9); } },
    brass: (c, at) => { for (const n of c) { const f = bq('lowpass', 900, 1.4, env(at, .075, .012, .26, pump)); f.frequency.linearRampToValueAtTime(3400, at + .05); osc('sawtooth', hz(n + 24), at, .26, f, 5); osc('sawtooth', hz(n + 24), at, .26, f, -5); } },
  };
  const lead = { pluck: ['square', 3400, .055], piano: ['sawtooth', 2600, .075], epiano: ['triangle', 5000, .17], strings: ['sawtooth', 3000, .06], brass: ['sawtooth', 2300, .08] };
  let now = null;
  const step = (S, i, at, q) => { // i は曲の始めから何番目の16分音符か
    const k = i % 16, bar = Math.floor(i / 16), c = S.chords[bar % S.chords.length], full = bar >= 1; at += k % 2 ? S.swing * q : 0; const hit = (n, f) => { const v = S[n][k]; if (v !== '.') f(v === 'x' ? 1 : .5); };
    for (const n of ['kick', 'clap', 'hat', 'open', 'conga', 'bell', 'rim']) hit(n, (v) => drum[n](at, v)); if (bar % 4 === 3 && k >= 13) drum.clap(at, .35);
    const b = S.bass[k]; if (b !== '.') { const n = c[0] + (b === '5' ? 7 : b === '8' ? 12 : 0) - (c[0] > 44 ? 12 : 0), len = q * (S.sub ? 3 : 1.7), g = env(at, S.sub ? .5 : .32, .006, len, pump); if (S.saw) { const f = bq('lowpass', 1100, 5, g); f.frequency.setValueAtTime(1300, at); f.frequency.exponentialRampToValueAtTime(220, at + len); osc('sawtooth', hz(n), at, len, f); } else osc('triangle', hz(n), at, len, g); osc('sine', hz(n), at, len, g); }
    hit('stab', () => keys[S.keys](c, at, q));
    const m = S.lead[i % S.lead.length]; if (full && m >= '0' && m <= '9') { let l = 1; while (S.lead[(i + l) % S.lead.length] === '-') l++; if (l > 1) l += 2; const d = +m, o = S.scale.length, n = S.key + S.scale[d % o] + 12 * Math.floor(d / o), [type, cut, peak] = lead[S.keys], len = q * (l + .6), f = bq('lowpass', cut, 1, env(at, peak, .008, len, pump)); f.connect(echo); osc(type, hz(n), at, len, f, 4); osc(type, hz(n), at, len, f, -4); }
  };
  return {
    start(d) { now = { S: SONGS[d.id], q: 60 / d.bpm / (4 / (SONGS[d.id].beats === 8 ? 2 : 1)), per: SONGS[d.id].beats === 8 ? 2 : 4, i: 0, t0: ctx.currentTime + .06 }; const g = bus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.85, t + .15); },
    stop() { if (!now) return; now = null; const g = bus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 1.2); },
    // 少し先の音まで予約する。beat は踊りの拍で、ずれたら曲を合わせ直す
    update(beat) {
      if (!now) return; const { S, per, q } = now, t = ctx.currentTime, song = (t - now.t0) / q, want = beat * per; if (Math.abs(song - want) > .7) { now.t0 = t - want * q; now.i = Math.ceil(want); }
      while (now.t0 + now.i * q < t + .2) { step(S, now.i, Math.max(t, now.t0 + now.i * q), q); now.i++; }
    },
  };
}
