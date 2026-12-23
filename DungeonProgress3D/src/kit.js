// Конструктор геометрии: собирает фигуру из простых тел в один меш.
// Цвет, металл, шероховатость и свечение хранятся в вершинах, поэтому герой = 1 материал.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _c2 = new THREE.Color();
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const box = (w, h, d, r = .03, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
export const ball = (r, w = 20, h = 14, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
export const caps = (r, l, n = 14) => new THREE.CapsuleGeometry(r, l, 5, n);
export const tor = (r, t, a = Math.PI * 2, n = 28) => new THREE.TorusGeometry(r, t, 8, n, a);
export const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
export const shape = (pts, depth, bevel = .02) => {
  const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? s.lineTo(...p) : s.quadraticCurveTo(...p); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g;
};
export class Kit {
  constructor() { this.g = []; }
  add(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const sc = Array.isArray(s) ? V(...s) : V(s, s, s);
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = g.boundingBox.max.y - y0 || 1;
    const n = g.attributes.position.count, col = new Float32Array(n * 3), pbr = new Float32Array(n * 3);
    _c.set(mat.c); if (mat.c2 !== undefined) _c2.set(mat.c2);
    for (let i = 0; i < n; i++) {
      let R = _c.r, G = _c.g, B = _c.b;
      if (mat.c2 !== undefined) { const k = 1 - (g.attributes.position.getY(i) - y0) / yh; R += (_c2.r - R) * k; G += (_c2.g - G) * k; B += (_c2.b - B) * k; }
      col[i * 3] = R; col[i * 3 + 1] = G; col[i * 3 + 2] = B;
      pbr[i * 3] = mat.m || 0; pbr[i * 3 + 1] = mat.r ?? .7; pbr[i * 3 + 2] = mat.e || 0;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 3));
    _m.compose(V(...p), _q.setFromEuler(_e.set(...r)), sc); g.applyMatrix4(_m);
    if (sc.x * sc.y * sc.z < 0) for (const a of Object.values(g.attributes)) { // зеркальная копия: вернуть обход граней
      const A = a.array; for (let i = 0; i < A.length; i += 9) for (let j = 0; j < 3; j++) { const t = A[i + 3 + j]; A[i + 3 + j] = A[i + 6 + j]; A[i + 6 + j] = t; }
    }
    this.g.push(g); return this;
  }
  geometry() { return this.g.length ? mergeGeometries(this.g) : null; }
  mesh(mat, shadow = true) { const g = this.geometry(); if (!g) return null; const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}
// Общий материал: читает pbr из вершин, умеет вспышку удара, растворение и контурный свет.
export function uber(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, ...opts });
  const u = m.userData.u = { uFlash: { value: 0 }, uFlashC: { value: new THREE.Color(1, 1, 1) }, uDis: { value: 0 }, uDisC: { value: new THREE.Color(1, .6, .15) }, uRim: { value: opts.rim ?? 0 }, uRimC: { value: new THREE.Color(1, .85, .6) }, uGlow: { value: 1 } };
  delete m.rim;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pbr; varying vec3 vPbr; varying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr=pbr; vLoc=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vPbr; varying vec3 vLoc; uniform float uFlash,uDis,uRim,uGlow; uniform vec3 uFlashC,uDisC,uRimC;
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n31(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vPbr.y;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vPbr.x;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance+=diffuseColor.rgb*vPbr.z*uGlow;
{float fr=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),3.);totalEmissiveRadiance+=uRimC*fr*uRim;}
totalEmissiveRadiance+=uFlashC*uFlash;
if(uDis>0.){float n=n31(vLoc*9.)*.7+n31(vLoc*21.)*.3;if(n<uDis)discard;totalEmissiveRadiance+=uDisC*4.*smoothstep(.12,0.,n-uDis);}`);
  };
  m.customProgramCacheKey = () => 'uber1';
  return m;
}
export const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, s, l);
export const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
