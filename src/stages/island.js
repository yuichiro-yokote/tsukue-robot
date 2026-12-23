// 舞台：無人島。砂浜・岩・ヤシは Tropical Island（Elin、CC BY 4.0）を加工したもの。空、海、足あと、瓶はこの作品で書いた
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const C = (h) => new T.Color(h), V = (...a) => new T.Vector3(...a).normalize();
// 時間ごとの色。tint は、日なたの色で描かれた砂や葉の絵に掛ける
export const HOURS = [
  { name: '朝', top: C(0x5f9ed0), low: C(0xffd9b8), sun: C(0xffe2b8), dir: V(-.8, .32, .5), tint: C(0xffe6cf), deep: C(0x1f6f8c), pale: C(0x8fd6c8), power: 2.4, fill: 1, star: 0 },
  { name: '昼', top: C(0x2f86d6), low: C(0xc4e8f6), sun: C(0xfff6e0), dir: V(.45, .85, .5), tint: C(0xffffff), deep: C(0x0f6f9e), pale: C(0x7fe0d2), power: 3.2, fill: 1.25, star: 0 },
  { name: '夕', top: C(0x4a5f9c), low: C(0xff9a5c), sun: C(0xffa050), dir: V(.85, .2, -.35), tint: C(0xffc79a), deep: C(0x2b5673), pale: C(0xe0a58a), power: 2.6, fill: .8, star: .15 },
  { name: '夜', top: C(0x050b22), low: C(0x1d3358), sun: C(0xbcd0ff), dir: V(-.35, .6, -.6), tint: C(0x4a5f92), deep: C(0x06182f), pale: C(0x2c5a78), power: 1.1, fill: .5, star: 1 },
];
const SKY = `uniform vec3 top,low,sun,dir;uniform float star,time;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.;a*=.5;}return s;}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(low,top,pow(y,.45));float s=max(dot(d,dir),0.);c+=sun*(pow(s,900.)*3.+pow(s,24.)*.22)*(1.-star*.6);c+=sun*star*smoothstep(.9994,.9996,s);
if(d.y>.015){vec2 p=d.xz/(d.y+.12);float k=smoothstep(.52,.82,fbm(p*1.1+time*.006))*smoothstep(.0,.14,d.y);c=mix(c,mix(low,sun,.45)*(1.-star*.75)+.1*(1.-star),k*.75);
vec2 q=d.xz/(1.+d.y)*70.;vec2 g=floor(q);float r=h2(g);c+=star*(1.-k)*step(.965,r)*(1.-smoothstep(.0,.32,length(fract(q)-.5)))*(.5+.5*sin(time*1.7+r*90.))*vec3(.9,.95,1.);}return c;}`;
export async function createIsland(scene, ground) {
  const { scene: src } = await new GLTFLoader().loadAsync('assets/island/island.glb'), root = new T.Group(), baked = [], u = { time: { value: 0 } }; scene.add(root);
  const { R, sea, shore, k } = ground, drop = sea - shore, old = (z) => z > sea ? z / k : z - drop, ease = (z) => z > shore ? z * k : z + drop, inR = (x, z) => Math.abs(x) < R && Math.abs(z) < R;
  // 物理の地面はなだらかにしてあるので、見た目の物もその分だけ上下へずらす
  const shift = (x, z) => inR(x, z) ? ground.at(x, -z) - old(ground.at(x, -z)) : drop;
  let sand;
  for (const o of [...src.children]) o.traverse((m) => {
    if (!m.isMesh) return; const mat = m.material; mat.side = T.DoubleSide; mat.toneMapped = true; if (mat.map) mat.map.anisotropy = 8; baked.push(mat);
    if (mat.name === 'BeachBaked') { sand = m; m.geometry = refine(m.geometry); return; }
    const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + shift(p.getX(i), p.getZ(i))); m.geometry.computeBoundingSphere();
    if (/Palm/.test(mat.name)) mat.onBeforeCompile = (s) => { s.uniforms.time = u.time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat hh=max(0.,position.y);float ww=${/^Palme/.test(mat.name) ? 'hh*hh*.0022' : 'hh*hh*.018'};transformed.x+=ww*(sin(time*.9+position.z*.25)+.35*sin(time*2.3+position.x*1.3));transformed.z+=ww*.6*sin(time*.7+position.x*.3);`); };
  });
  // 砂浜の大きな三角形を細かく割って、物理の地面の高さに合わせる。割るかどうかは辺だけで決めるので、すき間はできない
  function refine(g) {
    const P = g.attributes.position, U = g.attributes.uv, I = g.index, out = [], uv = [], get = (i) => [P.getX(i), P.getY(i), P.getZ(i), U.getX(i), U.getY(i)], mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    const long = (a, b) => { const l = Math.hypot(a[0] - b[0], a[2] - b[2]), m = mid(a, b); return l > (Math.max(Math.abs(m[0]), Math.abs(m[2])) < R + 1 ? .3 : 4) ? l : 0; };
    const cut = (a, b, c) => { const x = long(a, b), y = long(b, c), z = long(c, a), m = Math.max(x, y, z); if (!m) { for (const v of [a, b, c]) { const e = Math.max(Math.abs(v[0]), Math.abs(v[2])), w = Math.min(1, Math.max(0, R - .1 - e)), h = ease(v[1]); out.push(v[0], w ? h + (ground.at(v[0], -v[2]) - h) * w : h, v[2]); uv.push(v[3], v[4]); } return; }
      if (m === x) { const q = mid(a, b); cut(a, q, c); cut(q, b, c); } else if (m === y) { const q = mid(b, c); cut(a, b, q); cut(a, q, c); } else { const q = mid(c, a); cut(a, b, q); cut(q, b, c); } };
    for (let t = 0; t < I.count; t += 3) cut(get(I.getX(t)), get(I.getX(t + 1)), get(I.getX(t + 2)));
    const n = new T.BufferGeometry(); n.setAttribute('position', new T.Float32BufferAttribute(out, 3)); n.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); n.computeVertexNormals(); return n;
  }
  src.updateMatrixWorld(true); root.add(src);
  // 砂の絵には影が描き込まれているので、ロボットの影だけを重ねる
  const shade = new T.Mesh(sand.geometry, new T.ShadowMaterial({ color: 0x3a2a1c, opacity: .42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); shade.receiveShadow = true; shade.renderOrder = 1; root.add(shade);
  // 空
  const sk = { top: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: new T.Color() }, dir: { value: new T.Vector3(0, 1, 0) }, star: { value: 0 }, time: u.time };
  const dome = new T.Mesh(new T.SphereGeometry(180, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: sk, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${SKY}varying vec3 d;void main(){gl_FragColor=vec4(sky(normalize(d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); dome.renderOrder = -1; scene.add(dome);
  // 海。水の深さを地面の地図から読み、浅い所は透け、水ぎわに泡が寄せる
  const n = ground.n, half = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) half[i] = T.DataUtils.toHalfFloat(ground.lo + (ground.hi - ground.lo) * ground.unit[i]); const depth = new T.DataTexture(half, n, n, T.RedFormat, T.HalfFloatType); depth.minFilter = depth.magFilter = T.LinearFilter; depth.needsUpdate = true;
  const su = { ...sk, deep: { value: new T.Color() }, pale: { value: new T.Color() }, depth: { value: depth }, sea: { value: sea } };
  const water = new T.Mesh(new T.PlaneGeometry(340, 340).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: su, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `${SKY}uniform vec3 deep,pale;uniform sampler2D depth;uniform float sea;varying vec3 w;
float wave(vec2 p){return vn(p*.9+time*vec2(.35,.2))+.5*vn(p*2.3-time*vec2(.3,.5))+.25*vn(p*5.1+time*vec2(.6,-.4));}
void main(){vec2 p=w.xz;float r=${R.toFixed(1)},far=max(abs(p.x),abs(p.y));float g=texture2D(depth,vec2(p.x+r,r-p.y)/(2.*r)).r;g=mix(g,-6.,smoothstep(r-.4,r+9.,far));
float swell=.022*sin(time*.55)+.012*sin(time*.23+1.)+.012*(vn(p*.8+time*.2)-.5);float d=sea+swell-g;if(d<0.)discard;
vec3 V=normalize(cameraPosition-w);float dist=length(cameraPosition-w),fade=1./(1.+dist*.06);float e=.06;float a=wave(p),b=wave(p+vec2(e,0)),c=wave(p+vec2(0,e));vec3 N=normalize(vec3((a-b)/e*.16*fade,1.,(a-c)/e*.16*fade));
float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 q=reflect(-V,N);q.y=abs(q.y);vec3 col=mix(pale,deep,1.-exp(-d*1.5));col=mix(col,sky(q),clamp(F,0.,.85));col+=sun*pow(max(dot(q,dir),0.),260.)*1.6*(1.-star*.4);
float foam=(1.-smoothstep(.0,.05,d))*.75+(1.-smoothstep(.0,.018,abs(d-.055-.03*sin(time*.55+1.2))))*.5*smoothstep(.35,.6,vn(p*5.+time*.15));foam*=.45+.55*vn(p*11.+time*.3);
vec3 white=mix(vec3(1.),low,.25)*(1.-star*.62);col=mix(col,white,clamp(foam,0.,1.));float al=mix(.16,.93,1.-exp(-d*3.2));al=max(al,foam);al=max(al,F*.8);col=mix(col,low,smoothstep(40.,165.,dist)*.8);
gl_FragColor=vec4(col,clamp(al,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); water.position.y = sea; water.renderOrder = 3; scene.add(water);
  // 光。影はロボットのまわりだけに作る
  const light = new T.DirectionalLight(0xffffff, 3), fill = new T.HemisphereLight(0xffffff, 0xcbb894, 1), cam = light.shadow.camera; light.castShadow = true; light.shadow.mapSize.set(1024, 1024); cam.left = cam.bottom = -1.6; cam.right = cam.top = 1.6; cam.near = 1; cam.far = 24; light.shadow.bias = -.0006; light.shadow.normalBias = .01; light.shadow.radius = 4; scene.add(light, light.target, fill);
  // 足あと
  const MAX = 260, foot = new T.PlaneGeometry(.21, .085).rotateX(-Math.PI / 2), born = new Float32Array(MAX).fill(-999), mark = new T.InstancedMesh(foot, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { time: u.time }, vertexShader: 'attribute float born;uniform float time;varying vec2 q;varying float a;void main(){q=uv*2.-1.;a=clamp(1.-(time-born)/75.,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;varying float a;void main(){vec2 p=q;p.y/=.82+.18*p.x;float r=length(vec2(pow(abs(p.x),1.6),p.y));float k=1.-smoothstep(.72,1.,r);if(k<=0.)discard;gl_FragColor=vec4(.24,.17,.1,k*a*(.2+.16*smoothstep(.5,.95,r)));}' }), MAX); foot.setAttribute('born', new T.InstancedBufferAttribute(born, 1)); mark.frustumCulled = false; mark.renderOrder = 2; const D = new T.Object3D(); D.scale.setScalar(0); D.updateMatrix(); for (let i = 0; i < MAX; i++) mark.setMatrixAt(i, D.matrix); root.add(mark); let at = 0;
  const up = new T.Vector3(0, 1, 0), nor = new T.Vector3(), turn = new T.Quaternion();
  const normal = (x, y) => nor.set((ground.at(x - .15, y) - ground.at(x + .15, y)) / .3, 1, -(ground.at(x, y - .15) - ground.at(x, y + .15)) / .3).normalize();
  const step = (x, y, yaw) => { D.scale.setScalar(1); D.position.set(x, ground.at(x, y) + .004, -y); D.quaternion.setFromUnitVectors(up, normal(x, y)).multiply(turn.setFromAxisAngle(up, yaw)); D.updateMatrix(); mark.setMatrixAt(at, D.matrix); born[at] = u.time.value; mark.instanceMatrix.needsUpdate = foot.attributes.born.needsUpdate = true; at = (at + 1) % MAX; };
  // 流れ着く瓶
  const bottle = new T.Group(), glass = new T.MeshPhysicalMaterial({ color: 0x9fd8c0, roughness: .08, transparent: true, opacity: .42, side: T.DoubleSide, clearcoat: 1 });
  bottle.add(new T.Mesh(new T.LatheGeometry([[0, 0], [.042, 0], [.045, .012], [.045, .15], [.036, .18], [.016, .205], [.015, .245], [.019, .25]].map(([a, b]) => new T.Vector2(a, b)), 28), glass)); { const c = new T.Mesh(new T.CylinderGeometry(.014, .013, .035, 16), new T.MeshStandardMaterial({ color: 0xa87a4a, roughness: .9 })); c.position.y = .255; const l = new T.Mesh(new T.CylinderGeometry(.02, .02, .12, 18), new T.MeshStandardMaterial({ color: 0xf4e6c4, roughness: .9 })); l.position.y = .08; bottle.add(c, l); } bottle.traverse((m) => { m.castShadow = !!m.isMesh; }); bottle.visible = false; const holder = new T.Group(); holder.add(bottle); bottle.rotation.z = Math.PI / 2; bottle.position.x = .125; root.add(holder);
  let from = 1, to = 1, mix = 1; const now = { tint: new T.Color(1, 1, 1), power: 3, fill: 1 };
  const apply = () => { const A = HOURS[from], B = HOURS[to], c = (key, out) => out.copy(A[key]).lerp(B[key], mix), f = (key) => A[key] + (B[key] - A[key]) * mix; c('top', sk.top.value); c('low', sk.low.value); c('sun', sk.sun.value); c('deep', su.deep.value); c('pale', su.pale.value); c('tint', now.tint); sk.star.value = f('star'); sk.dir.value.copy(A.dir).lerp(B.dir, mix).normalize(); for (const m of baked) m.color.copy(now.tint); light.color.copy(sk.sun.value); light.intensity = f('power'); fill.intensity = f('fill'); fill.color.copy(sk.top.value).lerp(sk.low.value, .5).addScalar(.15); };
  const s = { root, sand, water, dome, light, get hour() { return to; }, setHour(i, quick) { from = to; to = i; mix = quick ? 1 : 0; apply(); }, step, shown: 0,
    update(dt, x, y, z, wash) {
      u.time.value += dt; if (mix < 1) { mix = Math.min(1, mix + dt / 2.5); apply(); }
      light.target.position.set(x, z - .1, -y); light.position.copy(light.target.position).addScaledVector(sk.dir.value, 10);
      holder.visible = bottle.visible = !!wash; if (wash) { const q = Math.min(1, wash.age / 7), e = 1 - (1 - q) ** 2, l = Math.hypot(wash.x, wash.y), px = wash.x + wash.x / l * 3 * (1 - e), py = wash.y + wash.y / l * 3 * (1 - e), wet = Math.max(ground.at(px, py), sea + .022 * Math.sin(u.time.value * .55)); holder.position.set(px, wet + .035, -py); holder.rotation.set((1 - e) * .25 * Math.sin(u.time.value * 2.1), wash.yaw + (1 - e) * 1.5, (1 - e) * .2 * Math.sin(u.time.value * 1.6)); }
    } };
  apply(); return s;
}
