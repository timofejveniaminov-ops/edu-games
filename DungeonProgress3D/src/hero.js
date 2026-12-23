// 3D-герой: 6 ступеней, скелет из групп, процедурные позы.
import * as THREE from 'three';
import { Kit, uber, hsl, box, cyl, cone, ball, caps, tor, lathe, shape, damp, V } from './kit.js';
const PI = Math.PI;
const WOOD = { c: 0xa9743f, c2: 0x6e4522, r: .8 }, LEATHER = { c: 0x6b4426, c2: 0x3f2615, r: .72 }, DLEATHER = { c: 0x33221a, r: .7 }, SKIN = { c: 0xf0bd94, r: .55 };
const STEEL = { c: 0x9fabba, m: 1, r: .3 }, IRON = { c: 0x7d8896, m: 1, r: .42 }, GOLD = { c: 0xffbe45, m: 1, r: .2 }, BLACK = { c: 0x1b1d27, m: 1, r: .3 }, WHITE = { c: 0xfaf4e6, m: .15, r: .3 }, BLUE = { c: 0x4d6fa8, m: 1, r: .24 }, SILVER = { c: 0xc4d0e0, m: 1, r: .2 };
export const GLOW = [0xffd98a, 0xffd98a, 0xcfe6ff, 0x3fd0ff, 0xff4a5e, 0xffb02e];

function look(stage, hue) {
  const cloth = { c: hsl(hue, .72, .34), c2: hsl(hue, .75, .16), r: .82 }, clothD = { c: hsl(hue, .6, .15), r: .85 };
  const g = { c: GLOW[stage], e: stage >= 5 ? 3 : 2.6, r: .4 };
  const sets = [
    { plate: LEATHER, trim: LEATHER, under: clothD }, { plate: { c: 0x8b96a4, m: 1, r: .42 }, trim: LEATHER, under: clothD }, { plate: STEEL, trim: IRON, under: DLEATHER },
    { plate: BLUE, trim: SILVER, under: DLEATHER }, { plate: BLACK, trim: GOLD, under: DLEATHER }, { plate: GOLD, trim: WHITE, under: BLACK }];
  return { cloth, clothD, g, ...sets[stage] };
}
const kite = [[-.24, .3], [0, .37, .24, .3], [.27, -.08, 0, -.46], [-.27, -.08, -.24, .3]];

function buildParts(s, hue) {
  const L = look(s, hue), K = {}; for (const b of ['hips', 'torso', 'head', 'aR', 'aL', 'fR', 'fL', 'lR', 'lL', 'sR', 'sL', 'sword', 'shield']) K[b] = new Kit();
  // ---- таз и пояс
  K.hips.add(ball(.2), L.under, [0, .02, 0], [0, 0, 0], [1.1, .8, .85]).add(cyl(.225, .235, .09, 24), DLEATHER, [0, .1, 0], [0, 0, 0], [1, 1, .82])
    .add(box(.12, .1, .05), s >= 4 ? GOLD : s ? STEEL : WOOD, [0, .1, .19]);
  if (s === 0) K.hips.add(lathe([[.2, .1], [.25, -.05], [.33, -.32], [.31, -.33], [.2, 0]], 20), L.cloth, [0, 0, 0], [0, 0, 0], [1, 1, .85]);
  else {
    for (const [x, z, ry] of [[-.17, .12, -.5], [.17, .12, .5], [-.2, -.08, -1.9], [.2, -.08, 1.9]]) {
      K.hips.add(box(.2, .2, .045, .02), L.plate, [x, -.05, z], [.22, ry, 0]); K.hips.add(box(.21, .035, .055, .01), L.trim, [x * 1.02, -.15, z * 1.1], [.22, ry, 0]);
      if (s >= 2) K.hips.add(box(.17, .15, .04, .02), L.plate, [x * 1.08, -.2, z * 1.15], [.3, ry, 0]);
    }
    K.hips.add(shape([[-.1, .1], [.1, .1], [.12, -.42], [0, -.52], [-.12, -.42]], .015, .006), L.cloth, [0, -.03, .215], [-.1, 0, 0]);
    if (s >= 2) K.hips.add(shape([[-.05, .05], [.05, .05], [.05, -.38], [0, -.43], [-.05, -.38]], .012, .003), s >= 4 ? GOLD : { c: 0xf2ead8, r: .8 }, [0, -.03, .232], [-.1, 0, 0]);
  }
  // ---- торс
  const chest = [[.17, 0], [.2, .06], [.235, .16], [.3, .3], [.315, .42], [.27, .53], [.15, .6], [.1, .62]];
  if (s === 0) {
    K.torso.add(lathe(chest), L.cloth, [0, 0, 0], [0, 0, 0], [1, 1, .76]);
    K.torso.add(box(.07, .62, .03, .01), LEATHER, [0, .3, .205], [-.24, 0, .75]).add(box(.07, .6, .03, .01), LEATHER, [0, .3, -.2], [.2, 0, -.75]);
    K.torso.add(lathe([[.11, .66], [.2, .6], [.3, .5], [.33, .44], [.3, .45], [.16, .56]], 20), L.clothD, [0, .02, 0], [0, 0, 0], [1.05, 1, .92]);
    K.torso.add(ball(.045), GOLD, [0, .52, .23]);
  } else {
    K.torso.add(lathe(chest.map(([r, y]) => [r * .97, y])), L.under, [0, 0, 0], [0, 0, 0], [1, 1, .74]);
    K.torso.add(lathe([[.21, .1], [.255, .16], [.325, .3], [.34, .42], [.29, .53], [.17, .6]], 28), L.plate, [0, 0, 0], [0, 0, 0], [1, 1, .8]);
    K.torso.add(ball(.24), L.plate, [0, .35, .11], [0, 0, 0], [1.1, .95, .78]).add(box(.03, .3, .03, .012), L.trim, [0, .36, .292], [-.02, 0, 0]);
    for (const y of [.05, .12, .19]) K.torso.add(cyl(.225 + y * .3, .215 + y * .3, .06, 24), y === .12 ? L.trim : L.plate, [0, y, 0], [0, 0, 0], [1, 1, .82]);
    K.torso.add(tor(.17, .035), L.trim, [0, .59, 0], [PI / 2, 0, 0], [1, .85, 1]);
    if (s >= 2) K.torso.add(box(.035, .36, .03, .01), L.trim, [0, .36, .285], [-.05, 0, 0]);
    if (s >= 3) K.torso.add(new THREE.OctahedronGeometry(.075), L.g, [0, .4, .3], [0, 0, 0], [1, 1.35, .6]).add(tor(.095, .018), L.trim, [0, .4, .295]);
    if (s >= 3) for (const x of [-1, 1]) K.torso.add(box(.013, .17, .02, .005), L.g, [x * .15, .35, .285], [0, 0, x * .55]).add(box(.013, .12, .02, .005), L.g, [x * .2, .27, .245], [0, 0, x * .3]);
    if (s >= 4) for (const x of [-1, 1]) K.torso.add(tor(.17, .013, PI), L.trim, [x * .13, .32, .245], [-.2, x * .35, PI], [1, .8, 1]);
  }
  // ---- голова
  const head = K.head;
  head.add(cyl(.08, .09, .12), s >= 2 ? L.under : SKIN, [0, .02, 0]);
  const face = () => { head.add(ball(.185, 24, 18), SKIN, [0, .2, .01], [0, 0, 0], [.94, 1.06, .98]); head.add(ball(.032), { c: 0xe5a87f, r: .55 }, [0, .185, .19]);
    for (const x of [-1, 1]) head.add(ball(.034), { c: 0xffffff, r: .25 }, [x * .068, .225, .163], [0, 0, 0], [1, 1.25, .5]).add(ball(.021), { c: hsl(hue, .6, .2), r: .15 }, [x * .066, .222, .182], [0, 0, 0], [1, 1.35, .5]).add(ball(.007), { c: 0xffffff, e: 2 }, [x * .066 + .008, .234, .194]).add(box(.07, .016, .02, .006), { c: 0x3b2413, r: .9 }, [x * .068, .283, .172], [0, 0, x * .13]);
    head.add(tor(.045, .008, PI * .8, 14), { c: 0x8a4335, r: .7 }, [0, .148, .186], [.1, 0, PI * 1.1]); };
  if (s === 0) {
    face(); head.add(ball(.19, 20, 14), { c: 0x5a3519, r: .9 }, [0, .23, -.02], [0, 0, 0], [1, 1.02, 1]);
    head.add(new THREE.SphereGeometry(.245, 26, 18, PI * .5 + .95, PI * 2 - 1.9, 0, PI * .82), L.cloth, [0, .2, -.02], [-.12, 0, 0], [.98, 1.1, 1.05]);
    head.add(tor(.2, .03, PI * 1.35), L.clothD, [0, .22, .12], [-.05, 0, -PI * .175], [.96, 1.12, 1]); head.add(cone(.1, .26), L.cloth, [0, .36, -.21], [-1.95, 0, 0]);
  } else if (s === 1) {
    face(); head.add(new THREE.SphereGeometry(.225, 26, 16, 0, PI * 2, 0, PI * .52), L.plate, [0, .23, -.005], [-.1, 0, 0], [1, 1.12, 1.05]);
    head.add(tor(.222, .025), IRON, [0, .235, -.005], [PI / 2 - .1, 0, 0], [1, 1.05, 1]).add(box(.045, .17, .035, .012), IRON, [0, .2, .225], [-.06, 0, 0]).add(cone(.03, .1), IRON, [0, .52, -.02]);
    for (const x of [-1, 1]) head.add(box(.04, .2, .15, .018), L.plate, [x * .195, .13, .03], [0, 0, x * .08]);
    head.add(lathe([[.23, .2], [.24, .05], [.26, -.02], [.24, -.02], [.2, .15]], 20), IRON, [0, .02, -.03], [0, 0, 0], [.92, 1, .8]);
  } else {
    // закрытый шлем со светящейся прорезью
    head.add(lathe([[.13, -.02], [.19, .02], [.215, .14], [.22, .26], [.2, .36], [.13, .44], [.04, .475], [0, .48]], 28), L.plate, [0, 0, 0], [0, 0, 0], [.94, 1, 1.06]);
    head.add(shape([[-.16, .1], [0, .14, .16, .1], [.12, -.1], [0, -.19], [-.12, -.1]], .06, .03), L.plate, [0, .13, .175], [.1, 0, 0]);
    head.add(box(.3, .032, .06, .012), { c: 0x05060a, r: .9 }, [0, .235, .222]).add(box(.25, .017, .05, .006), { c: GLOW[s], e: s >= 3 ? 6 : 2 }, [0, .235, .232]);
    head.add(box(.03, .22, .04, .012), L.trim, [0, .07, .236], [.08, 0, 0]).add(tor(.2, .02, PI * 1.2), L.trim, [0, .285, .0], [PI / 2, 0, -PI * .1 + PI], [.98, 1.1, 1]);
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) head.add(box(.045, .01, .02, .003), { c: 0x05060a, r: 1 }, [x * .085, .13 - i * .03, .214], [.08, x * .3, x * .12]);
    if (s === 2 || s === 3) for (let i = 0; i < 7; i++) head.add(ball(.07, 12, 8), { c: hsl(hue, .75, .5), c2: hsl(hue, .75, .3), r: .9 }, [0, .5 - i * i * .009, .06 - i * .06], [0, 0, 0], [.42, 1.25 - i * .06, .9]);
    if (s === 4) { for (const x of [-1, 1]) for (let i = 0; i < 4; i++) head.add(shape([[0, 0], [.06, .1, .03, .34 - i * .05], [-.05, .15, -.05, 0]], .02, .008), i % 2 ? GOLD : SILVER, [x * .2, .3 - i * .025, -.02 - i * .045], [-.35 - i * .22, x * -PI / 2, 0]); head.add(cone(.035, .2, 4), GOLD, [0, .54, .05], [.1, 0, 0]); }
    if (s === 5) { for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; head.add(cone(.035, i % 2 ? .14 : .24, 4), GOLD, [Math.sin(a) * .185, .43 + (i % 2 ? 0 : .04), Math.cos(a) * .195], [Math.cos(a) * .15, 0, -Math.sin(a) * .15]); if (!(i % 2)) head.add(new THREE.OctahedronGeometry(.03), { c: 0xff2b3d, e: 2.5, r: .1 }, [Math.sin(a) * .205, .36, Math.cos(a) * .215]); } head.add(tor(.2, .03), GOLD, [0, .36, 0], [PI / 2, 0, 0], [.98, 1.05, 1]); }
  }
  // ---- руки
  for (const [side, x] of [['R', -1], ['L', 1]]) {
    const a = K['a' + side], f = K['f' + side];
    a.add(caps(.082, .2), s === 0 ? L.cloth : L.under, [0, -.13, 0]);
    if (s === 0) a.add(ball(.115), L.cloth, [0, -.01, 0]);
    else {
      const R = .15 + s * .012;
      a.add(new THREE.SphereGeometry(R, 22, 12, 0, PI * 2, 0, PI * .55), L.plate, [x * .035, -.03, 0], [0, 0, x * -.35], [1.05, 1.05, 1.1]).add(tor(R, .02), L.trim, [x * .03, -.045, 0], [PI / 2, x * .35, 0], [1.05, 1.1, 1]);
      if (s >= 2) a.add(new THREE.SphereGeometry(R * .88, 20, 10, 0, PI * 2, 0, PI * .5), L.plate, [x * .035, -.11, 0], [0, 0, x * -.25], [1, .95, 1.05]);
      if (s >= 4) for (let i = 0; i < 3; i++) a.add(cone(.04 - i * .006, .24 - i * .05, 5), s === 5 ? WHITE : GOLD, [x * (.1 + i * .045), .11 - i * .05, 0], [0, 0, x * (-.45 - i * .35)]);
      if (s >= 3) a.add(new THREE.OctahedronGeometry(.045), L.g, [x * (R - .005), -.01, .03]);
      a.add(cyl(.095, .085, .13), L.plate, [0, -.24, 0]);
    }
    f.add(caps(.07, .16), s === 0 ? SKIN : L.under, [0, -.1, 0]);
    if (s === 0) f.add(cyl(.085, .075, .15), LEATHER, [0, -.16, 0]);
    else { f.add(cyl(.1, .078, .2), L.plate, [0, -.14, 0]).add(tor(.098, .016), L.trim, [0, -.045, 0], [PI / 2, 0, 0]).add(ball(.085), L.plate, [0, .01, 0]); if (s >= 3) f.add(box(.014, .13, .02, .004), L.g, [0, -.14, .092], [-.1, 0, 0]); }
    f.add(ball(.085, 14, 10), s === 0 ? SKIN : s >= 2 ? L.plate : LEATHER, [0, -.285, .01], [0, 0, 0], [.9, 1, 1.05]);
    // ---- ноги
    const l = K['l' + side], sh = K['s' + side];
    l.add(caps(.105, .24), s === 0 ? { c: 0x4a3b30, r: .85 } : L.under, [0, -.19, 0]);
    if (s >= 1) l.add(cyl(.128, .105, .25), L.plate, [0, -.2, .012]).add(tor(.112, .014), L.trim, [0, -.32, .01], [PI / 2, 0, 0]);
    sh.add(caps(.08, .24), s === 0 ? LEATHER : L.under, [0, -.18, 0]).add(cyl(.105, .082, .28), s === 0 ? LEATHER : L.plate, [0, -.2, .005]);
    if (s >= 1) { sh.add(ball(.1), L.plate, [0, 0, .035], [0, 0, 0], [1, 1.1, .9]).add(tor(.1, .014), L.trim, [0, -.075, .005], [PI / 2, 0, 0]); if (s >= 3) sh.add(box(.014, .16, .02, .004), L.g, [0, -.2, .1], [-.08, 0, 0]); if (s >= 4) sh.add(cone(.04, .13, 5), L.trim, [0, .03, .12], [1.1, 0, 0]); }
    sh.add(box(.17, .12, .31, .055, 3), s === 0 ? DLEATHER : L.plate, [0, -.385, .055]).add(box(.18, .035, .33, .015), DLEATHER, [0, -.44, .055]);
  }
  // ---- меч (клинок вдоль +Y)
  const sw = K.sword, blade = (len, w, t, m, core) => { sw.add(cyl(w, w * 1.1, len, 4), m, [0, .12 + len / 2, 0], [0, PI / 4, 0], [1, 1, 1]); const last = sw.g[sw.g.length - 1]; last.scale(1, 1, t); sw.add(cone(w, w * 3.2, 4), m, [0, .12 + len + w * 1.6, 0], [0, PI / 4, 0]); sw.g[sw.g.length - 1].scale(1, 1, t); if (core) sw.add(box(w * .42, len * .92, w * t * 1.9, .004), core, [0, .12 + len * .48, 0]); };
  let len = .72;
  if (s <= 1) { blade(.62, .055, .5, WOOD); sw.add(box(.24, .055, .07, .02), LEATHER, [0, .1, 0]); }
  else if (s === 2) { len = .98; blade(.86, .058, .28, SILVER, { c: 0x8fa0b5, m: 1, r: .4 }); sw.add(box(.34, .05, .07, .02), GOLD, [0, .1, 0]).add(ball(.045), GOLD, [0, -.16, 0]); }
  else if (s === 3) { len = 1.12; blade(1, .07, .26, BLUE, L.g); sw.add(shape([[-.24, .1], [-.05, -.02], [.05, -.02], [.24, .1], [.05, .07], [-.05, .07]], .06, .01), SILVER, [0, .06, 0]).add(new THREE.OctahedronGeometry(.055), L.g, [0, -.18, 0]); }
  else if (s === 4) { len = 1.25; blade(1.12, .08, .26, BLACK, L.g); sw.add(shape([[-.3, -.04], [-.1, .06], [.1, .06], [.3, -.04], [.12, .16], [-.12, .16]], .07, .01), GOLD, [0, .03, 0]).add(ball(.06), GOLD, [0, -.18, 0]).add(ball(.04), L.g, [0, .1, .05]); }
  else { len = 1.45; blade(1.3, .1, .24, { c: 0xffe9b8, m: .9, r: .12, e: .5 }, L.g); sw.add(shape([[-.38, .2], [-.12, -.03], [.12, -.03], [.38, .2], [.1, .12], [-.1, .12]], .08, .012), GOLD, [0, .04, 0]).add(new THREE.OctahedronGeometry(.07), { c: 0xff2b3d, e: 3, r: .1 }, [0, .08, .05]).add(ball(.065), GOLD, [0, -.19, 0]); }
  sw.add(cyl(.028, .032, .26), DLEATHER, [0, -.02, 0]);
  // ---- щит
  if (s === 1) K.shield.add(cyl(.33, .33, .05, 32), WOOD, [0, 0, 0], [PI / 2, 0, 0]).add(tor(.33, .032), IRON).add(ball(.09), IRON, [0, 0, .03], [0, 0, 0], [1, 1, .6]).add(cyl(.2, .2, .055, 28), L.cloth, [0, 0, .003], [PI / 2, 0, 0]);
  if (s >= 2) { const k = 1 + (s - 2) * .07; K.shield.add(shape(kite, .05, .025), L.trim, [0, 0, 0], [0, 0, 0], k * 1.08).add(shape(kite, .05, .015), s >= 4 ? BLACK : L.cloth, [0, 0, .018], [0, 0, 0], k * .93).add(box(.05, .62 * k, .03, .01), s >= 3 ? L.trim : SILVER, [0, -.05, .06]).add(box(.4 * k, .05, .03, .01), s >= 3 ? L.trim : SILVER, [0, .09, .06]);
    if (s >= 3) K.shield.add(new THREE.OctahedronGeometry(.09), L.g, [0, .09, .08], [0, 0, 0], [1, 1.2, .5]); }
  return { K, len };
}

// Плащ: сетка со складками, колышется в вершинном шейдере.
const capeU = { uT: { value: 0 } };
function cape(s, hue) {
  const w = [.62, .66, .7, .78, .95, 1.05][s], h = [.75, .85, .95, 1.08, 1.22, 1.3][s], g = new THREE.PlaneGeometry(w, h, 18, 14), p = g.attributes.position, col = new Float32Array(p.count * 3), A = hsl(hue, .78, .34), B = hsl(hue, .82, .09), G = new THREE.Color(0xffbe45);
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = .5 - p.getY(i) / h; p.setXYZ(i, u * w * .5 * (.62 + v * .5), -v * h, -Math.cos(u * 1.3) * .1 + Math.sin(u * 9) * .035 * (.25 + v) - v * v * .16 - .02); const c = v > .93 && s >= 3 ? G : A.clone().lerp(B, v * .75); col.set([c.r, c.g, c.b], i * 3); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide }), wind = m.userData.wind = { value: 1 };
  m.onBeforeCompile = sh => { sh.uniforms.uT = capeU.uT; sh.uniforms.uW = wind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uW;').replace('#include <begin_vertex>', `#include <begin_vertex>
float v=clamp(-position.y/${h.toFixed(2)},0.,1.); float k=v*v; transformed.z+=(sin(uT*2.6+position.x*5.+v*4.)*.07-.12*uW+sin(uT*1.3)*.04)*k*uW; transformed.y+=.1*k*(uW-1.); transformed.x+=sin(uT*1.9+v*3.)*.04*k*uW;`); };
  m.customProgramCacheKey = () => 'cape' + h.toFixed(2);
  const me = new THREE.Mesh(g, m); me.castShadow = true; me.position.set(0, .56, -.2); return me;
}
// Крылья света
const wingMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: capeU.uT },
  vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 vU;uniform float uT;void main(){float x=abs(vU.x-.5)*2.;float w=mix(.95,.15,pow(clamp(vU.y,0.,1.),1.7))*smoothstep(0.,.08,vU.y);float e=smoothstep(w,w*.35,x);float core=smoothstep(.16,0.,x);float f=.75+.25*sin(vU.y*14.-uT*5.);vec3 c=mix(vec3(1.,.38,.05),vec3(1.,.86,.45),e*(1.-vU.y*.6)+core*.5);gl_FragColor=vec4(c*(e*.55+core*.7)*f*.85*max(0.,1.05-vU.y*.65),1.);}' });
function wing(x) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const l = 1.35 - Math.abs(i - 2) * .13, f = new THREE.PlaneGeometry(.26, l); f.translate(0, l / 2, 0); const m = new THREE.Mesh(f, wingMat); m.position.set(x * i * .045, -i * .035, -i * .012); m.rotation.z = x * (-.32 - i * .24); m.userData.r = m.rotation.z; g.add(m); }
  g.position.set(x * .1, .42, -.24); return g;
}

const REST = { hy: 0, tx: .06, ty: 0, tz: 0, hx: 0, hyaw: 0, aRx: 0, aRy: 0, aRz: -.18, fRx: -.3, aLx: 0, aLy: 0, aLz: .18, fLx: -.3, lRx: 0, lRz: -.06, sRx: .04, lLx: 0, lLz: .06, sLx: .04, wx: PI / 2, wz: 0 };
export const POSES = {
  rest: {},
  guard: { hy: -.07, tx: .1, ty: -.42, hyaw: .4, aRx: -.25, aRz: -.5, fRx: -1.35, aLx: -.75, aLz: .22, fLx: -1.05, lRx: .3, lRz: -.12, sRx: .3, lLx: -.42, lLz: .1, sLx: .42, wx: 1.35 },
  windup: { hy: -.17, tx: -.06, ty: -.85, hyaw: .75, aRx: -2.75, aRz: -.35, fRx: -1.15, aLx: -1.1, aLz: .3, fLx: -.5, lRx: .4, sRx: .6, lLx: -.65, sLx: .75, wx: 1.1 },
  dash: { hy: -.22, tx: .55, ty: -.5, hyaw: .4, hx: -.35, aRx: .7, aRz: -.6, fRx: -.7, aLx: -1, fLx: -1, lRx: .95, sRx: .6, lLx: -1.05, sLx: 1, wx: 1.7 },
  slash: { hy: -.24, tx: .38, ty: .95, hyaw: -.7, aRx: -.95, aRy: .3, aRz: .55, fRx: -.12, aLx: .6, aLz: .6, fLx: -.6, lRx: .65, sRx: .55, lLx: -.85, sLx: .95, wx: 1.95 },
  leap: { hy: 0, tx: -.25, hx: .1, aRx: -3.05, aRz: .1, fRx: -.75, aLx: -2.9, aLz: -.1, fLx: -.75, lRx: .5, sRx: 1.3, lLx: -.9, sLx: 1.4, wx: .7 },
  slam: { hy: -.4, tx: .75, hx: -.5, aRx: -.9, aRz: .22, fRx: -.1, aLx: -.8, aLz: -.1, fLx: -.3, lRx: .5, sRx: 1.1, lLx: -1.25, sLx: 1.35, wx: 1.85 },
  cast: { hy: .03, tx: -.12, hx: -.12, aRx: -2.95, aRz: -.2, fRx: -.12, aLx: -1.35, aLz: .75, fLx: -.3, lRx: .12, sRx: .1, lLx: -.16, sLx: .14, wx: .2 },
  hurt: { hy: -.12, tx: -.5, ty: .3, hx: .4, aRx: .3, aRz: -1.05, fRx: -.7, aLx: .2, aLz: 1.05, fLx: -.6, lRx: .25, sRx: .5, lLx: -.65, sLx: .45, wx: 1.9 },
  cheer: { hy: .01, tx: -.14, hx: -.18, aRx: -2.95, aRz: -.3, fRx: -.1, aLx: -.25, aLz: .75, fLx: -1.5, lRx: .05, lRz: -.16, lLx: -.05, lLz: .16, wx: .15 },
  kneel: { hy: -.47, tx: .3, hx: .5, aRx: -.7, aRz: -.1, fRx: -.75, aLx: -.15, aLz: .2, fLx: -.35, lRx: .15, sRx: 1.55, lLx: -1.45, sLx: 1.45, wx: 2.95 },
  hero: { hy: 0, tx: 0, ty: -.12, hyaw: .1, aRx: -.32, aRz: -.3, fRx: -.55, aLx: -.12, aLz: .42, fLx: -1.05, lRz: -.13, lLz: .13, lLx: -.08, wx: 2.35 },
  fall: { hy: -.1, tx: -.45, hx: .5, aRx: -.5, aRz: -1.4, fRx: -.3, aLx: -.5, aLz: 1.4, fLx: -.3, lRx: -.5, sRx: .4, lLx: -.25, sLx: .6, wx: 2 } };
for (const k in POSES) POSES[k] = { ...REST, ...POSES[k] };

const cache = new Map();
export class Hero {
  constructor(stage = 0, hue = 210, opt = {}) {
    this.stage = stage; this.hue = hue; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.mat = uber(); this.mat.userData.u.uRim.value = opt.rim ?? .22; this.u = this.mat.userData.u;
    const key = stage + ':' + Math.round(hue); let P = cache.get(key);
    if (!P) { const { K, len } = buildParts(stage, hue); P = { len, g: {} }; for (const k in K) P.g[k] = K[k].geometry(); cache.set(key, P); }
    const G = this.G = {}, grp = (n, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); G[n] = g; if (P.g[n]) { const m = new THREE.Mesh(P.g[n], this.mat); m.castShadow = true; m.receiveShadow = true; g.add(m); } return g; };
    const hips = grp('hips', this.body, 0, .93, 0), torso = grp('torso', hips, 0, .12, 0), head = grp('head', torso, 0, .62, 0);
    for (const [k, x] of [['R', -1], ['L', 1]]) { const a = grp('a' + k, torso, x * (.33 + stage * .008), .49, 0), f = grp('f' + k, a, 0, -.31, 0); const l = grp('l' + k, hips, x * .125, -.02, 0); grp('s' + k, l, 0, -.42, 0);
      if (k === 'R') grp('sword', f, 0, -.29, .02); else grp('shield', f, .1, -.12, .05); }
    G.shield.rotation.set(-PI / 2 + .25, PI * .42, 0); G.shield.scale.setScalar(1.05);
    this.head = head; this.len = P.len; this.cape = cape(stage, hue); torso.add(this.cape);
    if (stage >= 5) { this.wings = [wing(-1), wing(1)]; torso.add(...this.wings); const h = new THREE.Mesh(tor(.36, .013, PI * 2, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.2, .45) })); h.position.set(0, .3, -.24); head.add(h); this.halo = h; }
    if (stage >= 3) { this.orbs = new THREE.Group(); const c = new THREE.Color(GLOW[stage]).multiplyScalar(1.7); for (let i = 0; i < stage; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.065), new THREE.MeshBasicMaterial({ color: c })); o.scale.y = 1.8; this.orbs.add(o); } this.body.add(this.orbs); }
    this.cur = { ...POSES[opt.pose || 'guard'] }; this.tgt = POSES[opt.pose || 'guard']; this.rate = 10; this.t = rndT(); this.wind = 1; this.apply(0);
  }
  pose(n, rate = 12) { this.tgt = POSES[n]; this.poseName = n; this.rate = rate; return this; }
  snap(n) { this.pose(n); this.cur = { ...this.tgt }; return this; }
  flash(v, c = 0xffffff) { this.u.uFlash.value = v; this.u.uFlashC.value.set(c); }
  apply(b) {
    const c = this.cur, G = this.G, s = Math.sin(this.t * 2.1) * b, s2 = Math.sin(this.t * 2.1 - .7) * b;
    G.hips.position.y = .93 + c.hy + s * .012; G.torso.rotation.set(c.tx + s * .03, c.ty, c.tz); G.head.rotation.set(c.hx - s2 * .03, c.hyaw + Math.sin(this.t * .7) * .06 * b, 0);
    G.aR.rotation.set(c.aRx + s2 * .04, c.aRy, c.aRz - s * .02); G.fR.rotation.x = c.fRx + s * .03; G.aL.rotation.set(c.aLx + s2 * .04, c.aLy, c.aLz + s * .02); G.fL.rotation.x = c.fLx;
    const kn = s * .02; G.lR.rotation.set(c.lRx - kn, 0, c.lRz); G.sR.rotation.x = c.sRx + kn * 2; G.lL.rotation.set(c.lLx - kn, 0, c.lLz); G.sL.rotation.x = c.sLx + kn * 2; G.sword.rotation.set(c.wx, 0, c.wz);
  }
  update(dt) {
    this.t += dt; for (const k in this.cur) this.cur[k] = damp(this.cur[k], this.tgt[k], this.rate, dt); this.apply(1);
    this.u.uFlash.value = damp(this.u.uFlash.value, 0, 9, dt); this.cape.material.userData.wind.value = damp(this.cape.material.userData.wind.value, this.wind, 7, dt); this.u.uGlow.value = 1 + Math.sin(this.t * 3) * .2;
    if (this.wings) this.wings.forEach((w, i) => { const x = i ? 1 : -1, f = Math.sin(this.t * 2.2) * .09 * this.wind; w.rotation.y = x * (.35 + f); w.children.forEach((m, j) => { m.rotation.z = m.userData.r + x * f * (j + 2) * -.09; }); });
    if (this.halo) this.halo.scale.setScalar(1 + Math.sin(this.t * 2) * .03);
    if (this.orbs) this.orbs.children.forEach((o, i, a) => { const q = this.t * 1.3 + i / a.length * PI * 2; o.position.set(Math.cos(q) * .78, 1.35 + Math.sin(this.t * 1.7 + i * 2) * .22, Math.sin(q) * .78); o.rotation.y = q * 2; });
  }
  blade(k, out = new THREE.Vector3()) { return this.G.sword.localToWorld(out.set(0, .12 + this.len * k, 0)); }
  at(y = 1.2, out = new THREE.Vector3()) { return out.set(this.root.position.x, this.root.position.y + this.body.position.y + y, this.root.position.z); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.cape.geometry.dispose(); this.cape.material.dispose(); }
}
const rndT = () => Math.random() * 10;
export const tickShared = t => { capeU.uT.value = t; };
