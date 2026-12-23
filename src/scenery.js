// 窓の外の景色。写真は使わず、すべて計算で描く。風景そのものは places.js、ここは時間帯の色と、トンネルを挟んだ行き先の切り替え
import * as T from 'three';
import { PLACES, TLEN, build } from './places.js';
export const PHASES = { // 物に当たる光、空の上、地平線、もや、大地、光の色、光の強さ、車内に入る空の光
  夕: { lite: 0xc08c90, top: 0x2b3f77, low: 0xffa066, haze: 0xc77a72, land: 0x262638, sun: 0xffa25e, power: 3.2, amb: 0x8a7da8, night: .35 },
  夜: { lite: 0x2f4170, top: 0x08122e, low: 0x3c5c96, haze: 0x2c477c, land: 0x0c1526, sun: 0xa9c1ff, power: 1.7, amb: 0x3c5288, night: 1 },
  朝: { lite: 0xe6dcd8, top: 0x6fa3d6, low: 0xffe3c4, haze: 0xd6d3d8, land: 0x3f5a4c, sun: 0xffe2b8, power: 3.4, amb: 0xb9c6dc, night: 0 },
  昼: { lite: 0xffffff, top: 0x3f86cf, low: 0xcfe6f2, haze: 0xb7cfda, land: 0x4d7345, sun: 0xfff4e0, power: 3.8, amb: 0xc4d6e8, night: 0 },
};
const COLORS = ['top', 'low', 'haze', 'land', 'sun', 'lite'], key = (n) => 'u' + n[0].toUpperCase() + n.slice(1), ORDER = ['夕', '夜', '朝', '昼'];
const vert = 'uniform mat4 camWorld; varying vec3 dir; void main(){ vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); dir=mat3(camWorld)*(v.xyz/v.w); gl_Position=vec4(position.xy,1.,1.); }';
const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export function createScenery(renderer, first) {
  const u = { night: { value: 1 }, s: { value: 0 }, time: { value: 0 }, px: { value: .001 }, moon: { value: .0135 }, dark: { value: 0 }, tun: { value: -1e4 }, camWorld: { value: new T.Matrix4() } }; for (const k of COLORS) u[key(k)] = { value: new T.Color() };
  const mats = {}, find = (id) => PLACES.find((p) => p.id === id), quad = new T.PlaneGeometry(2, 2);
  const material = (p) => mats[p.id] ??= new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, fragmentShader: build(p), vertexShader: vert });
  // 組み立ては数百ミリ秒かかることがあるので、トンネルに入る前に裏で済ませる
  const prepare = (p) => { const m = new T.Mesh(quad, material(p)), sc = new T.Scene(); m.frustumCulled = false; sc.add(m); return renderer.compileAsync(sc, new T.PerspectiveCamera()); };
  let place = find(first) ?? PLACES[0], next = null, ready = false, tun = -1e4, last = null, s = 200, stay = 0;
  const mesh = new T.Mesh(quad, material(place)); mesh.frustumCulled = false; mesh.renderOrder = -1000;
  mesh.onBeforeRender = (r, sc, cam) => { u.camWorld.value.copy(cam.matrixWorld); mesh.material.uniformsNeedUpdate = true; };
  const now = { sun: new T.Color(), amb: new T.Color(), power: 1, night: 1, inside: 0 }, B = new T.Color();
  const api = { mesh, now, order: ORDER, prepare: () => prepare(place), onTunnel: null, onArrive: null, auto: true,
    get place() { return place; }, get next() { return next; }, get inTunnel() { return tun > -200; },
    // 行き先を決める。組み立てが済んだら、少し先にトンネルの入口が現れる
    go(id) {
      const p = find(id); if (!p || p === (next ?? place)) return false; const waiting = next && tun < -200, moving = tun > -200; if (moving && !next) return false;
      next = p; ready = false; prepare(p).then(() => { if (next === p) ready = true; }); return waiting || true;
    },
    // その場で切り替える（撮影と、動きを減らす設定のとき）
    jump(id) { const p = find(id); if (p) { place = p; next = null; tun = -1e4; mesh.material = material(p); api.onArrive?.(p); } },
    // phase：0 夕、1 夜、2 朝、3 昼。間の値はなめらかに混ぜる。x は見ている中心、half は画面の半分の幅 [m]
    set(phase, travelled, time, px, dt = 0, x = 4, half = 7) {
      const p = ((phase % 4) + 4) % 4, i = Math.floor(p), f = p - i, k = f * f * (3 - 2 * f), a = PHASES[ORDER[i]], b = PHASES[ORDER[(i + 1) % 4]];
      for (const n of COLORS) u[key(n)].value.set(a[n]).lerp(B.set(b[n]), k);
      now.sun.copy(u.uSun.value); now.amb.set(a.amb).lerp(B.set(b.amb), k); now.power = a.power + (b.power - a.power) * k; now.night = u.night.value = a.night + (b.night - a.night) * k;
      const step = last === null ? 0 : travelled - last; last = travelled; s += step; stay += dt;
      if (tun > -200) { // トンネルの中を進む
        tun += step; const mid = x + tun;
        if (next && ready && mid > TLEN / 2) { place = next; next = null; mesh.material = material(place); s = 200; stay = 0; api.onArrive?.(place); }
        else if (next && !ready && mid > TLEN / 2) tun = TLEN / 2 - x; // 用意ができるまで、トンネルが続く
        if (tun > TLEN + 60) tun = -1e4;
      } else if (next && ready) { tun = -(x + half * 1.9 + 14); api.onTunnel?.(next); }
      if (api.auto && !next && tun < -200 && stay > 100) { const i = PLACES.indexOf(place); api.go(PLACES[(i + 7) % PLACES.length].id); }
      const c = x + tun; now.inside = tun > -200 ? smooth(-3, 6, c) * (1 - smooth(TLEN - 6, TLEN + 3, c)) : 0;
      u.tun.value = tun; u.dark.value = tun > -200 && c - half * 1.5 > 1 && c + half * 1.5 < TLEN - 1 ? 1 : 0; u.s.value = s; u.time.value = time; u.px.value = px;
      const L = place.light; if (L) { now.sun.set(L.sun); now.amb.set(L.amb); now.power = L.power; now.night = L.night; }
      now.power *= 1 - now.inside; now.amb.multiplyScalar(1 - .8 * now.inside); now.night += (1 - now.night) * now.inside; now.bed = place.bed === undefined ? 0x37332f : place.bed; now.bank = place.bank ?? 0x55702f;
    } };
  return api;
}
