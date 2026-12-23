// 線路の起伏。揺れを強くすると、線路そのものが波打つ。物理計算の揺れ（sway.js）とは別の、見せるための形
const TAU = Math.PI * 2, WAVES = [[.115, .5, .4], [.205, .35, 2.1], [.41, .15, 4.0]]; // [1m あたりの位相, 割合, ずれ]。長い波から 55m、31m、15m
export const height = (level) => .018 * Math.max(0, level) ** 1.85; // 起伏の大きさ [m]。ふつう2cm、荒れた線路10cm、転ぶほど35cm
export function createTrack() {
  const u = { trackA: { value: 0 }, trackP: { value: [0, 0, 0] } }; let level = null;
  const at = (x) => { let y = 0; WAVES.forEach(([k, a], i) => { y += a * Math.sin(k * x + u.trackP.value[i]); }); return y * u.trackA.value; };
  return { u, at,
    update(dt, want, travelled) { level = level === null ? want : level + (want - level) * Math.min(1, dt * .9); u.trackA.value = height(level); WAVES.forEach(([k, , p], i) => { u.trackP.value[i] = (k * travelled + p) % TAU; }); },
    // 前後の台車が線路に乗ったときの、車体の高さと傾き。x0 は車体の原点
    ride(x0, a, b) { const ya = at(a), yb = at(b), slope = Math.atan2(yb - ya, b - a); return { y: ya + Math.sin(slope) * (x0 - a), slope }; },
    // レール、枕木、砂利、土手の形を、線路に合わせて曲げる。手前の野原（z が大きい所）では平らに戻す
    bend(material) {
      material.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform float trackA; uniform vec3 trackP;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 tw = vec4(position, 1.);
        #ifdef USE_INSTANCING
          tw = instanceMatrix * tw;
        #endif
          tw = modelMatrix * tw; transformed.y += trackA * (${WAVES.map(([k, a], i) => `${a.toFixed(3)}*sin(${k.toFixed(4)}*tw.x+trackP[${i}])`).join('+')}) * smoothstep(12., 5., tw.z); }`); };
      return material;
    } };
}
