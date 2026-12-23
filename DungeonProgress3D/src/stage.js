// Рендер, постобработка, камера-режиссёр и игровые часы.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildArena } from './arenas.js';
import { FX } from './fx.js';
import { damp, V } from './kit.js';
import { tickShared } from './hero.js';
const Grade = { uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uP: { value: 0 }, uF: { value: 0 }, uB: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float uT,uP,uF,uB;void main(){vec2 d=u-.5;float r=dot(d,d);vec3 c;if(uP>.01){c=vec3(0.);for(int i=0;i<6;i++){float k=float(i)/6.*uP*.07;c+=vec3(texture2D(tDiffuse,u-d*(k+uP*.012)).r,texture2D(tDiffuse,u-d*k).g,texture2D(tDiffuse,u-d*(k-uP*.012)).b);}c/=6.;}else c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);c=mix(c,c*c*(3.-2.*c),.28);c+=mix(vec3(-.012,.0,.022),vec3(.02,.008,-.014),l);c*=1.-r*.75;c+=fract(sin(dot(u+fract(uT),vec2(12.98,78.23)))*43758.5)*.022-.011;c=mix(c,vec3(1.,.97,.9),uF);c*=1.-uB;gl_FragColor=vec4(c,1.);}' };
export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(46, 1, .1, 900); this.scene.fog = new THREE.Fog(0, 40, 200);
    this.key = new THREE.DirectionalLight(); const sc = this.key.shadow.camera; sc.left = sc.bottom = -8; sc.right = sc.top = 8; sc.far = 40; this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .025; this.key.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches ? 1024 : 2048); this.hemi = new THREE.HemisphereLight(); this.rimA = new THREE.PointLight(0x5aa9ff, 0, 14, 1.4); this.rimB = new THREE.PointLight(0xff6a4a, 0, 14, 1.4); this.rimA.position.set(-5, 3, -3.5); this.rimB.position.set(5, 3, -3.5); this.scene.add(this.key, this.key.target, this.hemi, this.rimA, this.rimB);
    this.fx = new FX(this.scene); this.arenas = {}; this.t = 0; this.scale = 1; this.tweens = []; this.updaters = new Set(); this.free = { l: 0, r: 0, t: 0, b: 0 }; this.fc = { x: .5, y: .5, w: 1, h: 1 };
    this.shot = { at: V(0, 1.2, 0), az: 0, el: .12, w: 6, h: 3.2, rate: 3, drift: .12 }; this.c = { at: V(0, 1.2, 0), az: 0, el: .3, d: 14 }; this.sh = 0; this.punch = 0; this.white = 0; this.black = 1; this.blackT = 0;
    this.q = 3; this.auto = true; this.fpsT = 0; this.fpsN = 0; this.warm = 0; this.size();
    addEventListener('resize', () => this.size()); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.flush(); });
  }
  size() {
    const w = innerWidth, h = innerHeight, phone = matchMedia('(pointer:coarse)').matches, dpr = (phone ? [1, 1.3, 1.6, 2] : [.75, 1, 1.35, 2])[this.q]; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, dpr) * (this.q === 0 ? .8 : 1)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.fx.u.uH.value = h * this.r.getPixelRatio() * 1.6;
    const sh = this.q >= 1; if (this.r.shadowMap.enabled !== sh) { this.r.shadowMap.enabled = sh; this.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
    this.comp?.dispose(); this.comp = null;
    if (this.q >= 2) { const s = this.r.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: this.q >= 3 ? 4 : 2 }); const c = this.comp = new EffectComposer(this.r, rt); c.setPixelRatio(1); c.setSize(s.x, s.y); c.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .42, .5, 1.05); c.addPass(this.bloom); c.addPass(new OutputPass()); this.grade = new ShaderPass(Grade); c.addPass(this.grade); }
  }
  quality(q, auto = false) { this.q = q; this.auto = auto; this.warm = 0; this.size(); }
  arena(key) {
    if (this.A?.key === key) return this.A; if (this.A) this.scene.remove(this.A.G);
    const A = this.A = this.arenas[key] ||= buildArena(key, this.r), c = A.c; this.scene.add(A.G); this.scene.environment = A.env; this.scene.environmentIntensity = c.env; this.scene.fog.color.set(c.fog); this.scene.fog.near = c.fogD[0]; this.scene.fog.far = c.fogD[1]; this.key.color.set(c.key); this.key.intensity = c.keyI; this.key.position.set(...c.keyP); this.hemi.color.set(c.hemi[0]); this.hemi.groundColor.set(c.hemi[1]); this.hemi.intensity = c.hemi[2]; this.r.toneMappingExposure = c.exp; this.warm = 0; return A;
  }
  look(o, cut = false) { Object.assign(this.shot, { rate: 3, drift: .12, spin: 0 }, o); if (cut) { this.c.at.copy(this.shot.at); this.c.az = this.shot.az; this.c.el = this.shot.el; this.c.d = this.dist() * (o.from || 1); this.snap = true; } }
  dist() { const t = 2 * Math.tan(this.cam.fov * Math.PI / 360), f = this.fc; return Math.max(this.shot.w / (t * this.cam.aspect * f.w), this.shot.h / (t * f.h)); }
  tween(d, fn) { return new Promise(res => this.tweens.push({ t: 0, d, fn, res })); }
  wait(d) { return this.tween(d, () => {}); }
  flush() { const a = this.tweens; this.tweens = []; a.forEach(w => { w.fn(1); w.res(); }); }
  slow(s, d) { this.scale = s; clearTimeout(this.sT); this.sT = setTimeout(() => this.scale = 1, d); }
  shake(v) { this.sh = Math.max(this.sh, v); }
  step(real) {
    const dt = Math.min(real, .3) * this.scale; this.t += dt; tickShared(this.t);
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.d); w.fn(k); if (k >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.res(); } }
    this.updaters.forEach(u => u(dt, this.t)); this.A?.update(this.t, dt, this.fx); this.fx.update(dt);
    // камера: кадрируем сцену в свободную от интерфейса часть экрана
    const F = this.free, f = this.fc, L = this.snap ? 99 : 5, r = Math.min(real, .12); f.w = damp(f.w, Math.max(.2, 1 - F.l - F.r), L, r); f.h = damp(f.h, Math.max(.2, 1 - F.t - F.b), L, r); f.x = damp(f.x, (F.l + 1 - F.r) / 2, L, r); f.y = damp(f.y, (F.t + 1 - F.b) / 2, L, r);
    const s = this.shot, c = this.c, k = this.snap ? 99 : s.rate; if (s.spin) s.az += s.spin * dt; for (const a of ['x', 'y', 'z']) c.at[a] = damp(c.at[a], s.at[a], k, r); c.az = damp(c.az, s.az, k, r); c.el = damp(c.el, s.el, k, r); c.d = damp(c.d, this.dist(), k, r); this.snap = false;
    const az = c.az + Math.sin(this.t * .23) * s.drift, el = c.el + Math.sin(this.t * .31) * s.drift * .2, S = this.sh; this.sh = damp(S, 0, 7, r); this.cam.position.set(c.at.x + Math.sin(az) * Math.cos(el) * c.d + (Math.random() - .5) * S, Math.max(.25, c.at.y + Math.sin(el) * c.d) + (Math.random() - .5) * S, c.at.z + Math.cos(az) * Math.cos(el) * c.d); this.cam.lookAt(c.at);
    const w = innerWidth, h = innerHeight; this.cam.setViewOffset(w, h, -(f.x - .5) * w, -(f.y - .5) * h, w, h);
    this.punch = damp(this.punch, 0, 5, r); this.white = damp(this.white, 0, 5, r); this.black = damp(this.black, this.blackT, 5, r); if (this.grade) { const u = this.grade.uniforms; u.uP.value = this.punch; u.uF.value = this.white; u.uB.value = this.black; u.uT.value = this.t % 10; }
    if (this.auto && !this.snapTest) this.perf(real);
  }
  perf(dt) { this.warm += dt; if (this.warm < 2.5 || dt > 3 || document.hidden) return; this.fpsT += dt; this.fpsN++; if (this.fpsT > (this.phone ? 1.2 : 2)) { const f = this.fpsN / this.fpsT; this.fpsT = this.fpsN = 0; if (f < 38 && this.q > 0 && (this.lastCost = this.cost()) > 11) { this.q = this.lastCost > 45 ? Math.max(0, this.q - 2) : this.q - 1; this.warm = 0; this.size(); } } }
  // настоящая цена кадра, мс: низкий FPS бывает и не из-за графики (фоновая вкладка, запись экрана)
  cost() { const g = this.r.getContext(), px = new Uint8Array(4), sync = () => { this.r.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; sync(); let best = 1e9; for (let i = 0; i < 4; i++) { const t = performance.now(); this.render(); sync(); best = Math.min(best, performance.now() - t); } return best; }
  render() { this.comp ? this.comp.render() : this.r.render(this.scene, this.cam); }
  project(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, ok: p.z < 1 }; }
}
