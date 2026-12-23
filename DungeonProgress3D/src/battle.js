// Режиссура боя: удары, ловушки, победа, превращение героя.
import * as THREE from 'three';
import { Hero, GLOW } from './hero.js';
import { V } from './kit.js';
import { Snd } from './audio.js';
const PI = Math.PI, eo = k => 1 - (1 - k) ** 3, eio = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
export const DX = 1.65;
export class Battle {
  constructor(st, onHit) { this.st = st; this.onHit = onHit; this.L = null; this.R = null; this.gen = 0; }
  setup(L, R) { this.clear(); const mk = (p, x) => { const h = new Hero(p.stage, p.hue); h.root.position.x = x; h.home = x; h.dir = -Math.sign(x); h.root.rotation.y = h.dir * 1.2; h.id = p.id; h.p = p; h.up = dt => { h.update(dt); this.aura(h, dt); }; this.st.scene.add(h.root); this.st.updaters.add(h.up); return h; }; this.L = mk(L, -DX); this.R = mk(R, DX); this.st.rimA.intensity = 26; this.st.rimB.intensity = 26; }
  clear() { this.gen++; for (const h of [this.L, this.R]) if (h) { this.st.updaters.delete(h.up); h.dispose(); } this.L = this.R = null; this.st.fx.clear(); this.st.scale = 1; }
  // сервер идёт вперёд по своим часам: на медленном телефоне обрываем незаконченную сцену и ставим бойцов на места
  reset() { this.gen++; this.st.flush(); this.st.scale = 1; for (const h of [this.L, this.R]) if (h) { h.root.position.set(h.home, 0, 0); h.body.position.y = 0; h.body.rotation.set(0, 0, 0); h.wind = 1; } }
  hero(id) { return this.L?.id === id ? this.L : this.R?.id === id ? this.R : null; }
  other(h) { return h === this.L ? this.R : this.L; }
  aura(h, dt) { if (h.stage < 3) return; h.em = (h.em || 0) + dt; if (h.em > .035) { h.em = 0; const v = h.blade(Math.random()); const f = this.st.fx; if (h.stage === 5) f.p(v.x, v.y, v.z, 0, .9 + Math.random(), 0, .55, .2, Math.random() > .5 ? 0xff7a1a : 0xffc850, { k: 1.1 }); else f.p(v.x, v.y, v.z, (Math.random() - .5) * .5, .3, (Math.random() - .5) * .5, .6, .09, GLOW[h.stage], { k: 1.8 }); } }
  frame(o = {}, cut) { this.st.look({ at: V(0, 1.22, 0), az: 0, el: .035, w: 4.7, h: 2.8, rate: 4, drift: .16, ...o }, cut); }
  ready(id) { const h = this.hero(id); if (!h) return; h.flash(.5, 0xffe0a0); this.st.fx.ring(h.at(.05), 0xffd36a, 1.4, .7); }
  async intro(names) {
    const g = this.gen, st = this.st, ok = () => g === this.gen; st.black = 1; this.L.snap('hero'); this.R.snap('hero');
    st.look({ at: V(0, 3.4, -6), az: .95, el: .2, w: 19, h: 9, rate: 99, drift: 0 }, true); st.look({ at: V(0, 1.4, 0), az: -.1, el: .06, w: 7.4, h: 4, rate: 1.7, drift: 0 }); await st.wait(1.75); if (!ok()) return;
    for (const h of [this.L, this.R]) { Snd.whoosh(); st.punch = .7; st.look({ at: V(h.home, 1.32, 0), az: h.dir * .62, el: -.02, w: 1.9, h: 1.9, from: 1.25, rate: 2.4, drift: 0, spin: -h.dir * .12 }, true); names(h); h.pose('cheer', 6); st.fx.burst(h.at(1.2), 26, [GLOW[h.stage], 0xffffff], { sp: 2.2, size: .1, g: .5, life: 1.2 }); await st.wait(.72); if (!ok()) return; h.pose('hero', 9); await st.wait(.34); if (!ok()) return; }
    names(null); this.L.pose('guard', 7); this.R.pose('guard', 7); st.look({ at: V(0, 1.25, 0), az: .25, el: .05, w: 6.6, h: 3.6, rate: 99, drift: 0 }, true); this.frame({ rate: 1.6 });
  }
  hit(B, A, dmg, crit, kind) {
    const st = this.st, fx = st.fx, p = B.at(1.2), c = kind === 'trap' ? 0xff3b30 : GLOW[A?.stage ?? 0]; B.flash(crit ? .75 : .5, crit ? 0xffd890 : 0xffffff); B.pose('hurt', 26); st.shake(crit ? .34 : .17); st.punch = crit ? 1.7 : .8; fx.flash(V(p.x, p.y + .2, 1.6), c, crit ? 11 : 8);
    fx.burst(p, crit ? 90 : 46, [c, 0xffa030, 0xffffff], { sp: crit ? 9 : 6, size: .085, k: 1.5, dir: A ? V(A.dir * .9, .25, 0) : V(0, 1, 0), spread: .75, life: .75 }); fx.ring(p, c, crit ? 3.4 : 2, .5, st.cam.position); fx.ring(B.at(.04), c, crit ? 4.6 : 2.4, .7);
    if (crit) { st.white = .16; st.slow(.22, 420); } Snd.hit(crit); st.A.cheer(crit ? 1.4 : .8); this.onHit(B, dmg, crit, kind);
  }
  knock(B, d = .55) { const x0 = B.root.position.x; return this.st.tween(.42, k => { B.root.position.x = x0 - B.dir * d * Math.sin(PI * k); }); }
  async strike(A, B, dmg, crit) {
    const st = this.st, fx = st.fx, g = this.gen, ok = () => g === this.gen, col = GLOW[A.stage], s = A.stage;
    st.look({ at: V(A.dir * .35, s >= 3 ? 1.6 : 1.3, 0), az: -A.dir * .42, el: .02, w: 5, h: s >= 3 ? 3.9 : 3.1, rate: 6, drift: .02 });
    if (crit) { A.pose('cast', 16); A.root.position.z = 0; await st.wait(.16); if (!ok()) return; const tip = A.blade(1); Snd.bolt(); fx.bolt(V(tip.x + 1.5, 11, tip.z - 2), tip, col); fx.flash(tip, col, 7); A.flash(.4, col); st.shake(.12); st.white = .1; await st.wait(.2); if (!ok()) return; }
    if (s === 5) { // град световых мечей
      A.pose('cast', 12); A.wind = 1.9; Snd.magic(); fx.rune(B.at(0), col, 1.7, 1.3); st.tween(.35, k => { A.body.position.y = .32 * eo(k); });
      const b = B.at(0); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3; fx.sword(V(b.x + Math.cos(a) * .72, 0, b.z + Math.sin(a) * .72), col, .16 + i * .06, .8, () => { fx.burst(V(b.x + Math.cos(a) * .72, .1, b.z + Math.sin(a) * .72), 10, [col, 0xffffff], { sp: 3, size: .1 }); st.shake(.07); }); }
      fx.sword(V(b.x, .1, b.z + .1), 0xffe2a0, .56, 1.7); await st.wait(.72); if (!ok()) return; this.hit(B, A, dmg, crit); this.knock(B, .4); fx.beam(B.at(0), col, .8, 14, .6); await st.wait(.4); if (!ok()) return; A.wind = 1; st.tween(.35, k => { A.body.position.y = .32 * (1 - eio(k)); });
    } else {
      const x0 = A.home, x1 = B.home - A.dir * 1.12; A.wind = 2.3; Snd.whoosh();
      if (s >= 3) { A.pose('leap', 15); await st.wait(.12); if (!ok()) return; fx.ring(A.at(.04), col, 1.8, .4); await st.tween(.42, k => { A.root.position.x = x0 + (x1 - x0) * k; A.body.position.y = 1.15 * Math.sin(PI * Math.min(1, k * 1.04)) * (k < .6 ? 1 : 1 - (k - .6) * .9); A.body.rotation.y = A.dir * PI * 2 * eio(k); if (k > .62) A.pose('slam', 30); const v = A.blade(.8); fx.p(v.x, v.y, v.z, 0, 0, 0, .35, .3, col, { k: 1.2 }); }); if (!ok()) return; A.body.position.y = 0; A.body.rotation.y = 0; fx.slash(V((x1 + B.home) / 2, 1.1, .25), A.dir > 0 ? 0 : PI, 0, col, 1.75); fx.ring(V(x1, .05, 0), col, 4.2, .8); fx.burst(V(x1 + A.dir * .5, .1, 0), 40, [col, 0xd9c9a8], { sp: 5, up: 2, size: .12 }); Snd.land(); }
      else { A.pose('windup', 16); await st.wait(.26); if (!ok()) return; A.pose('dash', 24); await st.tween(.17, k => { A.root.position.x = x0 + (x1 - x0) * k; for (let i = 0; i < 2; i++) fx.p(A.root.position.x, .4 + Math.random() * 1.4, (Math.random() - .5) * .5, -A.dir * 1.5, 0, 0, .3, .16, 0xffe6b8, { k: .8 }); }); if (!ok()) return; A.pose('slash', 30); fx.slash(V((x1 + B.home) / 2, 1.2, .2), A.dir > 0 ? 0 : PI, -.75, s === 2 ? 0xd8ecff : 0xffd9a0, 1.45); await st.wait(.05); if (!ok()) return; }
      this.hit(B, A, dmg, crit); this.knock(B, crit ? .8 : .5); await st.wait(.36); if (!ok()) return; A.wind = 1; A.pose('guard', 11); st.tween(.3, k => { A.root.position.x = x1 + (x0 - x1) * eio(k); A.body.position.y = .38 * Math.sin(PI * k); });
    }
    B.pose('guard', 8); await st.wait(.32); if (ok()) A.pose('guard', 9);
  }
  async trap(H, dmg) {
    const st = this.st, g = this.gen; st.look({ at: V(H.home * .55, 1.1, 0), az: H.dir * .25, el: .06, w: 4.6, h: 3, rate: 5, drift: .02 }); st.fx.rune(H.at(0), 0xff3b30, 1.35, 1.25); Snd.magic(); await st.wait(.4); if (g !== this.gen) return;
    st.fx.spikes(H.at(0)); Snd.trap(); this.hit(H, null, dmg, false, 'trap'); await st.tween(.5, k => { H.body.position.y = .75 * Math.sin(PI * k); H.body.rotation.z = Math.sin(PI * k) * .3; }); if (g !== this.gen) return; H.body.position.y = 0; H.body.rotation.z = 0; Snd.land(); H.pose('guard', 7); await st.wait(.25);
  }
  async reveal(r) {
    const g = this.gen, L = this.L, R = this.R, a = r.res[L.id], b = r.res[R.id], T = 10; await this.st.wait(.55); if (g !== this.gen) return;
    if (!a.correct && !b.correct) { this.trap(L, T); await this.trap(R, T); this.frame(); return; }
    const first = a.correct && (!b.correct || a.crit || !b.crit) ? [L, a, R, b] : [R, b, L, a]; await this.strike(first[0], first[2], first[1].dealt, first[1].crit); if (g !== this.gen) return;
    if (first[3].correct) await this.strike(first[2], first[0], first[3].dealt, first[3].crit); else await this.trap(first[2], T); if (g === this.gen) this.frame({ rate: 3 });
  }
  async finale(win, stage, levelUp, title) {
    const st = this.st, fx = st.fx, g = this.gen, ok = () => g === this.gen; let W = this.hero(win); const Lo = this.other(W); if (!W) return;
    W.pose('hero', 5); Lo.pose('fall', 12); Lo.wind = .3; st.slow(.45, 700); st.look({ at: V(0, 1, 0), az: W.dir * .4, el: .03, w: 5, h: 3, rate: 4, drift: 0 }); const y = Lo.root.position.x;
    st.tween(.75, k => { Lo.body.rotation.x = -1.42 * k * k; Lo.body.position.y = .12 * k; }); await st.wait(.7); if (!ok()) return; Snd.land(); st.shake(.12); fx.burst(V(y, .1, 0), 30, [0xcbbfa8], { sp: 3, g: 2, size: .2, k: .5 }); if (Lo.orbs) Lo.orbs.visible = false; if (Lo.wings) Lo.wings.forEach(w => w.visible = false); if (Lo.halo) Lo.halo.visible = false;
    st.tween(1.3, k => { Lo.u.uDis.value = k * 1.05; Lo.cape.scale.setScalar(Math.max(.001, 1 - k * 1.1)); if (Math.random() < .9) fx.p(y + (Math.random() - .5) * .8 - Lo.dir * .5, .3, (Math.random() - .5) * .8, 0, 1.2, 0, 1, .12, 0xffa040, { k: 2 }); }).then(() => { if (ok()) Lo.root.visible = false; });
    await st.wait(.45); if (!ok()) return; W.pose('cheer', 9); st.A.cheer(2); st.look({ at: V(W.home, 1.35, 0), az: W.dir * .7, el: .0, w: 2.9, h: 2.7, rate: 3, drift: 0, spin: -W.dir * .22 }); fx.beam(W.at(0), 0xffd36a, .85, 18, 1.5); fx.ring(W.at(.05), 0xffd36a, 4, 1); title(0); await st.wait(1.05); if (!ok()) return;
    if (levelUp) {
      const c = GLOW[stage]; Snd.evolve(); W.pose('hero', 5); fx.rune(W.at(0), c, 1.8, 2.6); const p = W.at(0); let e = 0; await st.tween(1.3, k => { W.body.position.y = .5 * eo(k); W.flash(k * k * .9, c); if ((e += k) > .3) { e = 0; for (let i = 0; i < 3; i++) { const a = st.t * 8 + i * 2.09, r = 1.4 * (1 - k * .6); fx.p(p.x + Math.cos(a) * r, k * 2.4, p.z + Math.sin(a) * r, -Math.cos(a) * 1, 1, -Math.sin(a) * 1, .7, .22, i ? c : 0xffffff, { k: 1.8 }); } } }); if (!ok()) return;
      const N = new Hero(stage, W.hue); for (const q of ['home', 'dir', 'id', 'p']) N[q] = W[q]; N.root.position.copy(W.root.position); N.root.rotation.copy(W.root.rotation); N.body.position.y = .5; N.snap('hero'); N.up = dt => { N.update(dt); this.aura(N, dt); }; st.updaters.delete(W.up); W.dispose(); st.scene.add(N.root); st.updaters.add(N.up); if (this.L === W) this.L = N; else this.R = N; W = N;
      st.white = .6; st.punch = 1.6; st.shake(.2); N.flash(1, c); fx.burst(N.at(1.2), 160, [c, 0xffffff, 0xffc04a], { sp: 8, size: .09, g: 1.5, life: 1.5, k: 1.4 }); fx.ring(N.at(.05), c, 6, 1); fx.ring(N.at(1.2), 0xffffff, 3.6, .7, st.cam.position); fx.beam(N.at(0), c, 1.2, 20, 1.8); fx.flash(V(N.root.position.x, 1.6, 1.8), c, 30); title(1); N.wind = 2; st.tween(.6, k => { N.body.position.y = .5 * (1 - eio(k)); }).then(() => { if (ok()) { N.pose('cheer', 8); N.wind = 1; } }); await st.wait(2.3);
    } else await st.wait(1.6);
  }
}
