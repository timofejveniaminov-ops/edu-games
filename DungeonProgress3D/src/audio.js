// Звук и музыка синтезируются в браузере, без аудиофайлов.
let ctx = null, master, mus, rev, on = true, mode = 'calm', step = 0, next = 0;
try { on = localStorage.getItem('dp3.sound') !== 'off'; } catch {}
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    const comp = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = on ? .9 : 0; master.connect(comp).connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = .32; mus.connect(master);
    rev = ctx.createConvolver(); const n = ctx.sampleRate * 2.2, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; } rev.buffer = b; const g = ctx.createGain(); g.gain.value = .3; rev.connect(g).connect(master);
    next = ctx.currentTime + .1; setInterval(seq, 60); }
  if (ctx.state === 'suspended') ctx.resume(); return ctx;
}
function tone(f, d, type = 'sine', v = .15, o = {}) {
  if (!ctx || !on) return; const t = (o.at || ctx.currentTime) + (o.dl || 0), s = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); if (o.det) s.detune.value = o.det;
  l.type = 'lowpass'; l.frequency.setValueAtTime(o.lp || 9000, t); if (o.lpTo) l.frequency.exponentialRampToValueAtTime(o.lpTo, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l).connect(g); g.connect(o.out || master); if (o.rev !== 0) g.connect(rev); s.start(t); s.stop(t + d + .05);
}
let nb = null;
function noise(d, v, o = {}) {
  if (!ctx || !on) return; if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = (o.at || ctx.currentTime) + (o.dl || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; s.loop = true; f.type = o.t || 'bandpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(o.f || 1500, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(g); g.connect(o.out || master); if (o.rev !== 0) g.connect(rev); s.start(t, Math.random()); s.stop(t + d + .05);
}
const N = n => 440 * 2 ** ((n - 69) / 12), CH = [[50, 57, 62, 65], [46, 53, 58, 65], [53, 57, 60, 65], [48, 55, 60, 64]], AR = [0, 1, 2, 3, 2, 1, 3, 2];
function seq() {
  if (ctx.state !== 'running') return; if (next < ctx.currentTime - .5) next = ctx.currentTime + .05;
  while (next < ctx.currentTime + .18) { const e = 60 / (mode === 'battle' ? 116 : 84) / 2, bar = Math.floor(step / 8), c = CH[bar % 4], k = step % 8, at = next, m = { out: mus, at };
    if (k === 0) c.forEach((n, i) => { for (const det of [-7, 7]) tone(N(n), e * 9, 'sawtooth', .035, { ...m, det, a: e * 1.5, lp: 700 + i * 120 }); });
    if (mode === 'calm') { if (k % 2 === 0 || bar % 2) tone(N(c[AR[k]] + 12), e * 3, 'triangle', .07, m); }
    else { tone(N(c[0] - 12), e * .9, 'sawtooth', .12, { ...m, lp: 420, rev: 0 }); if (k % 4 === 0) { tone(130, .2, 'sine', .6, { ...m, to: 42, rev: 0 }); noise(.05, .1, { ...m, f: 300, rev: 0 }); } if (k === 4) { noise(.2, .22, { ...m, f: 1700 }); tone(190, .16, 'triangle', .25, { ...m, to: 90 }); } if (k % 2) noise(.04, .06, { ...m, f: 8000, t: 'highpass', rev: 0 }); if ([0, 3, 6].includes(k)) tone(N(c[AR[(k + bar) % 8]] + 12), e * 2, 'square', .035, { ...m, lp: 2400 }); if (bar % 8 > 3 && k % 2 === 0) tone(N(c[AR[k]] + 24), e * 2.4, 'triangle', .05, m); }
    next += e; step++; }
}
export const Snd = { get on() { return on; }, unlock: ac, mode(m) { mode = m; }, toggle() { ac(); on = !on; if (master) master.gain.setTargetAtTime(on ? .9 : 0, ctx.currentTime, .05); try { localStorage.setItem('dp3.sound', on ? 'on' : 'off'); } catch {} return on; },
  click() { tone(620, .07, 'triangle', .14, { to: 900 }); }, tick() { tone(1050, .05, 'square', .06, { rev: 0 }); tone(70, .16, 'sine', .4, { to: 45, rev: 0 }); }, right() { [660, 880, 1320].forEach((f, i) => tone(f, .28, 'triangle', .13, { dl: i * .07 })); }, wrong() { tone(210, .4, 'sawtooth', .13, { to: 95, lp: 1200 }); },
  whoosh() { noise(.28, .3, { f: 500, to: 3200, a: .1 }); }, hit(c) { noise(.16, .6, { f: 900, to: 200 }); tone(150, .28, 'sine', .8, { to: 38 }); for (const f of [2100, 3170, 4230]) tone(f, .45, 'triangle', .05, { to: f * .985 }); if (c) { noise(.9, .5, { t: 'lowpass', f: 2600, to: 90 }); tone(70, .8, 'sine', .8, { to: 28 }); } }, bolt() { noise(.5, .55, { t: 'highpass', f: 1500 }); noise(1.3, .4, { t: 'lowpass', f: 500, to: 60, dl: .05 }); },
  trap() { tone(95, .45, 'sawtooth', .3, { to: 42, lp: 700 }); noise(.22, .4, { f: 2600, to: 700, dl: .06 }); tone(1300, .25, 'square', .04, { dl: .06, to: 500 }); }, magic() { for (let i = 0; i < 8; i++) tone(700 + i * 190, .3, 'sine', .05, { dl: i * .035 }); }, land() { tone(100, .22, 'sine', .5, { to: 40 }); noise(.14, .2, { t: 'lowpass', f: 700 }); }, start() { [262, 392, 523].forEach((f, i) => { tone(f, .7, 'sawtooth', .09, { dl: i * .13, lp: 1800 }); tone(f / 2, .7, 'sawtooth', .09, { dl: i * .13, lp: 900 }); }); tone(60, 1, 'sine', .6, { to: 34 }); }, bell() { for (const [f, v] of [[392, .2], [784, .1], [1175, .06], [1970, .03]]) tone(f, 1.8, 'sine', v); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(f, .5, 'sawtooth', .08, { dl: i * .13, lp: 2600 }); tone(f / 2, .5, 'triangle', .12, { dl: i * .13 }); }); }, lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, .6, 'triangle', .14, { dl: i * .2 })); }, evolve() { tone(120, 1.3, 'sawtooth', .12, { to: 900, lp: 500, lpTo: 6000, a: .5 }); noise(1.3, .22, { f: 300, to: 6000, a: 1 }); [523, 784, 1047, 1568].forEach(f => tone(f, 1.8, 'triangle', .1, { dl: 1.3 })); tone(55, 1.2, 'sine', .8, { dl: 1.3 }); }, pop() { tone(880, .12, 'sine', .1, { to: 1400 }); } };
