// Эффекты: частицы, кольца, дуги ударов, молнии, шипы, конфетти, фейерверк.
import * as THREE from 'three';
import { rnd, V } from './kit.js';
const PI = Math.PI, N = 2600, tmpC = new THREE.Color();
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
export class FX {
  constructor(scene) {
    this.s = scene; this.live = []; this.i = 0;
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.siz = new Float32Array(N); this.P = Array.from({ length: N }, () => ({ l: 0 }));
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('siz', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.u = { uH: { value: 800 } };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: this.u, vertexShader: 'attribute vec4 col;attribute float siz;varying vec4 vC;uniform float uH;void main(){vC=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(siz*uH/-m.z,180.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d);a=a*a*.8+smoothstep(.35,0.,d)*.9;gl_FragColor=vec4(vC.rgb*vC.a*a,1.);}' }));
    this.pts.frustumCulled = false; scene.add(this.pts);
    this.light = new THREE.PointLight(0xffffff, 0, 16, 1.6); scene.add(this.light);
    // конфетти
    this.cf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.09, .14), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, metalness: .2 }), 260); this.cf.frustumCulled = false; this.cf.count = 0; this.cfd = []; scene.add(this.cf);
  }
  p(x, y, z, vx, vy, vz, life, size, c, o = {}) { const q = this.P[this.i = (this.i + 1) % N]; tmpC.set(c); q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.l = q.L = life; q.s = size; q.r = tmpC.r; q.gc = tmpC.g; q.b = tmpC.b; q.g = o.g ?? 0; q.d = o.d ?? 0; q.k = o.k ?? 1.6; q.fl = o.fl ?? 0; }
  burst(at, n, colors, { sp = 5, size = .16, life = .8, g = 7, up = 1, dir = null, spread = 1, d = 1.5, k = 2.2 } = {}) {
    for (let i = 0; i < n; i++) { const a = rnd(PI * 2), e = Math.acos(rnd(-1, 1)), v = sp * (.25 + Math.random() * .95); let x = Math.sin(e) * Math.cos(a), y = Math.cos(e), z = Math.sin(e) * Math.sin(a); if (dir) { x = x * spread + dir.x; y = y * spread + dir.y; z = z * spread + dir.z; }
      this.p(at.x, at.y, at.z, x * v, y * v + up, z * v, life * rnd(.4, 1.1), size * rnd(.4, 1.2), colors[i % colors.length], { g, d, k }); }
  }
  add(obj, life, fn) { this.s.add(obj); this.live.push({ obj, t: 0, life, fn }); fn(0, 0); return obj; }
  ring(at, color, r = 3, life = .6, vert = null) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;uniform vec3 c;void main(){float d=length(u);float w=mix(.35,.04,k);float a=smoothstep(w,0.,abs(d-(.95-w)))*(1.-k);a+=smoothstep(.95,0.,d)*.07*(1.-k)*(1.-k);gl_FragColor=vec4(c*a*1.5,1.);}' }));
    m.position.copy(at); if (vert) m.lookAt(vert); else m.rotation.x = -PI / 2;
    return this.add(m, life, k => { const e = 1 - (1 - k) ** 3; m.scale.setScalar(.15 + r * e); m.material.uniforms.k.value = k; });
  }
  slash(at, face, tilt, color, r = 1.5, life = .34) {
    const g = new THREE.RingGeometry(.52, 1, 48, 1, 0, PI * 1.15), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 u;void main(){u=vec2(atan(position.y,position.x)/3.6128,(length(position.xy)-.52)/.48);if(u.x<0.)u.x+=1.739;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;uniform vec3 c;void main(){float h=k*1.7;float tr=smoothstep(h-.75,h,u.x)*step(u.x,h);float w=sin(clamp(u.x,0.,1.)*3.14159);float e=smoothstep(1.,.93,u.y)*pow(max(u.y,0.),2.2);gl_FragColor=vec4((c*2.2+vec3(1.4)*pow(max(u.y,0.),7.))*tr*w*e*(1.-k*.4),1.);}' }));
    m.position.copy(at); m.scale.setScalar(r); m.rotation.set(0, face, 0); m.rotateX(tilt); return this.add(m, life, k => { m.material.uniforms.k.value = k; });
  }
  beam(at, color, r = .7, h = 16, life = 1) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.15, h, 32, 1, true), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, T: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec3 n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);f=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 u;varying float f;uniform float k,T;uniform vec3 c;void main(){float y=clamp(u.y,0.,1.);float a=pow(max(f,0.),1.6)*(1.-pow(y,1.4));a*=.7+.3*sin(u.x*50.+T*7.)*sin(u.y*26.-T*16.);gl_FragColor=vec4(c*a*.42*sin(3.14159*min(1.,pow(max(k,0.),.45))),1.);}' }));
    m.position.set(at.x, at.y + h / 2, at.z); return this.add(m, life, (k, t) => { m.material.uniforms.k.value = k; m.material.uniforms.T.value = t; const s = r * (.35 + .65 * Math.sin(PI * Math.min(1, k * 1.15 + .1))); m.scale.set(s, 1, s); });
  }
  bolt(a, b, color = 0x9fdcff, life = .32) {
    const seg = 16, w = [], mk = (A, B, wd, jit) => { const pts = []; for (let i = 0; i <= seg; i++) { const p = A.clone().lerp(B, i / seg), j = i && i < seg ? jit : 0; p.x += rnd(-j, j); p.y += rnd(-j, j) * .3; p.z += rnd(-j, j) * .5; pts.push(p); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 48, wd, 5); return [g, pts]; };
    const mat = new THREE.MeshBasicMaterial({ ...ADD, color: new THREE.Color(color).multiplyScalar(4) }), G = new THREE.Group(), [g, pts] = mk(a, b, .045, .45); G.add(new THREE.Mesh(g, mat));
    for (let i = 0; i < 4; i++) { const p = pts[3 + i * 3]; G.add(new THREE.Mesh(mk(p, p.clone().add(V(rnd(-2, 2), rnd(-2.4, -.8), rnd(-1, 1))), .018, .18)[0], mat)); }
    return this.add(G, life, k => { G.visible = !(k > .3 && k < .42); mat.color.set(color).multiplyScalar(2.2 * (1 - k)); });
  }
  spikes(at, color = 0xff3b30, life = 1.1) {
    const g = new THREE.ConeGeometry(.12, 1.25, 5); g.translate(0, .6, 0); const mat = new THREE.MeshStandardMaterial({ color: 0x20131a, metalness: .9, roughness: .3, emissive: color, emissiveIntensity: .8 }), G = new THREE.Group();
    for (let i = 0; i < 15; i++) { const a = i / 15 * PI * 2, r = i % 2 ? .95 : .55, m = new THREE.Mesh(g, mat); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.rotation.set(Math.sin(a) * .32, 0, -Math.cos(a) * .32); m.userData.s = rnd(.7, 1.2); m.castShadow = true; G.add(m); }
    G.position.copy(at); return this.add(G, life, k => { const s = k < .12 ? k / .12 * 1.15 : k > .75 ? Math.max(.001, (1 - k) / .25) : 1; G.children.forEach(m => m.scale.set(m.userData.s, m.userData.s * Math.max(.001, s), m.userData.s)); mat.emissiveIntensity = 2.5 * (1 - k); });
  }
  rune(at, color, r = 1.5, life = 1.4) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...ADD, uniforms: { k: { value: 0 }, T: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float k,T;uniform vec3 c;float L(float d,float r,float w){return smoothstep(w,0.,abs(d-r));}
void main(){float d=length(u),a=atan(u.y,u.x)+T*.9;float v=L(d,.94,.02)+L(d,.8,.012)+L(d,.36,.015);float s=a*12./6.2832;v+=step(.55,fract(s))*step(.83,d)*step(d,.91)*step(.3,fract(sin(floor(s)*12.98)*43758.5));float b=a-T*1.8;for(int i=0;i<2;i++){float g=mod(b+float(i)*1.0472,2.0944)-1.0472;v+=smoothstep(.018,0.,abs(d*cos(g)-.4))*step(d,.8);}v+=smoothstep(1.,0.,d)*.16;gl_FragColor=vec4(c*v*2.*smoothstep(0.,.15,k)*smoothstep(1.,.7,k),1.);}` }));
    m.position.set(at.x, at.y + .03, at.z); m.rotation.x = -PI / 2; return this.add(m, life, (k, t) => { m.scale.setScalar(r * Math.min(1, .4 + k * 5)); m.material.uniforms.k.value = k; m.material.uniforms.T.value = t; });
  }
  sword(at, color, delay, h = 1, onHit) { // меч света, падающий сверху
    const G = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ ...ADD, color: new THREE.Color(color).multiplyScalar(1.6) }); const b = new THREE.CylinderGeometry(.09, .015, 1.7, 4); b.scale(1, 1, .3); b.translate(0, .85, 0); G.add(new THREE.Mesh(b, mat)); const q = new THREE.BoxGeometry(.5, .06, .08); q.translate(0, 1.72, 0); G.add(new THREE.Mesh(q, mat)); const r = new THREE.BoxGeometry(.06, .34, .06); r.translate(0, 1.9, 0); G.add(new THREE.Mesh(r, mat)); G.scale.setScalar(h);
    let hit = false; const T = delay + .16; return this.add(G, T + .55, (k, t) => { const f = Math.max(0, (t - delay) / .16); G.position.set(at.x, at.y + 5 * Math.max(0, 1 - f * f) - (f >= 1 ? .25 : 0), at.z); G.visible = t > 0; const a = Math.min(1, t / .2) * (t > T ? 1 - (t - T) / .55 : 1); mat.color.set(color).multiplyScalar(1.9 * a); if (f >= 1 && !hit) { hit = true; onHit && onHit(); } });
  }
  flash(at, c, i = 60) { this.light.position.copy(at); this.light.color.set(c); this.light.intensity = i; }
  confetti(at, n = 200, spread = 3) { const C = [0xffce2e, 0xe8222e, 0xffffff, 0x16161c, 0xffa31a]; for (let i = 0; i < n; i++) { const d = { p: V(at.x + rnd(-spread, spread), at.y + rnd(0, 2), at.z + rnd(-spread, spread) * .6), v: V(rnd(-2, 2), rnd(1, 6), rnd(-2, 2)), r: V(rnd(6), rnd(6), rnd(6)), w: V(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)), l: rnd(4, 8), c: C[i % 5] }; if (this.cfd.length >= 260) this.cfd.shift(); this.cfd.push(d); } this.cfd.forEach((d, i) => this.cf.setColorAt(i, tmpC.set(d.c))); this.cf.instanceColor && (this.cf.instanceColor.needsUpdate = true); }
  firework(at, color) { const c = tmpC.set(color).clone(), w = c.clone().lerp(new THREE.Color(1, 1, 1), .5); const n = 90, s = rnd(5, 9); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; this.p(at.x, at.y, at.z, Math.cos(a) * r * s, y * s, Math.sin(a) * r * s, rnd(1.2, 2), .55, i % 4 ? c : w, { g: 2.2, d: 1.3, k: 1.4, fl: .5 }); } }
  update(dt) {
    for (let i = 0; i < N; i++) { const q = this.P[i], a = i * 4, j = i * 3; if (q.l <= 0) { if (this.siz[i]) { this.siz[i] = 0; this.col[a + 3] = 0; } continue; }
      q.l -= dt; const f = Math.exp(-q.d * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .02 && q.g > 0 && q.vy < 0 && Math.abs(q.x) < 9 && q.z > -8) { q.y = .02; q.vy *= -.35; }
      const k = Math.max(0, q.l / q.L); this.pos[j] = q.x; this.pos[j + 1] = q.y; this.pos[j + 2] = q.z; this.col[a] = q.r; this.col[a + 1] = q.gc; this.col[a + 2] = q.b; this.col[a + 3] = q.k * Math.min(1, k * 2.2) * (q.fl ? 1 - q.fl * Math.random() : 1); this.siz[i] = q.s * (.35 + .65 * k); }
    const at = this.pts.geometry.attributes; at.position.needsUpdate = at.col.needsUpdate = at.siz.needsUpdate = true;
    for (const e of [...this.live]) { e.t += dt; if (e.t >= e.life) { this.s.remove(e.obj); e.obj.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); this.live.splice(this.live.indexOf(e), 1); } else e.fn(e.t / e.life, e.t); }
    this.light.intensity *= Math.exp(-7 * dt);
    if (this.cfd.length) { const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = V(1, 1, 1); this.cfd = this.cfd.filter(d => (d.l -= dt) > 0); this.cf.count = this.cfd.length; this.cfd.forEach((d, i) => { d.v.multiplyScalar(Math.exp(-1.2 * dt)); d.v.y -= 2.6 * dt; if (d.p.y > .03) { d.p.addScaledVector(d.v, dt); d.p.x += Math.sin(d.l * 3 + i) * .4 * dt; d.r.addScaledVector(d.w, dt); } const s = Math.min(1, d.l); M.compose(d.p, Q.setFromEuler(E.setFromVector3(d.r)), S.set(s, s, s)); this.cf.setMatrixAt(i, M); this.cf.setColorAt(i, tmpC.set(d.c)); }); this.cf.instanceMatrix.needsUpdate = true; if (this.cf.instanceColor) this.cf.instanceColor.needsUpdate = true; } else this.cf.count = 0;
  }
  clear() { for (const e of this.live) this.s.remove(e.obj); this.live = []; this.P.forEach(q => q.l = 0); this.cfd = []; }
}
