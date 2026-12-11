// FX – лёгкий движок частиц на canvas (без библиотек).
// Используется для искр, вспышек, ударных волн, магии, конфетти и атмосферы арены.
'use strict';
window.FX = (() => {
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function create(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, parts = [], rings = [], ambient = null, ambAcc = 0, running = false, last = 0, flash = 0, flashColor = '#fff';
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * DPR)); canvas.height = Math.max(1, Math.round(H * DPR));
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(canvas); else window.addEventListener('resize', fit);
    fit();

    function add(p) { if (parts.length < 900) parts.push(p); start(); }
    function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

    function spawnAmbient(dt) {
      if (!ambient || document.hidden) return;
      const rate = { embers: 14, dust: 8, motes: 10, bubbles: 7, rain: 90, snow: 12, stars: 6 }[ambient.type] || 8;
      ambAcc += dt * rate;
      while (ambAcc > 1) {
        ambAcc--;
        const t = ambient.type, c = ambient.colors;
        if (t === 'rain') add({ k: 'line', x: rnd(-40, W + 40), y: -20, vx: -120, vy: rnd(520, 700), life: 0, max: 1.4, size: rnd(10, 18), color: pick(c), a: rnd(.25, .5) });
        else if (t === 'bubbles') add({ k: 'bubble', x: rnd(0, W), y: H + 10, vx: 0, vy: rnd(-40, -70), life: 0, max: rnd(5, 8), size: rnd(3, 8), color: pick(c), a: .7, wob: rnd(0, 6) });
        else if (t === 'snow') add({ k: 'dot', x: rnd(0, W), y: -10, vx: rnd(-10, 10), vy: rnd(20, 40), life: 0, max: 12, size: rnd(1.5, 3), color: pick(c), a: .8, wob: rnd(0, 6) });
        else if (t === 'stars') add({ k: 'star', x: rnd(0, W), y: rnd(0, H * .7), vx: 0, vy: 0, life: 0, max: rnd(1.5, 3), size: rnd(1.5, 3.5), color: pick(c), a: 1 });
        else add({ k: 'glow', x: rnd(0, W), y: H + 6, vx: rnd(-8, 8), vy: rnd(-25, -55) * (t === 'dust' ? .6 : 1), life: 0, max: rnd(4, 8), size: rnd(1, t === 'embers' ? 2.6 : 2), color: pick(c), a: t === 'dust' ? .45 : .9, wob: rnd(0, 6), flick: t === 'embers' });
      }
    }

    function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      spawnAmbient(dt);
      ctx.clearRect(0, 0, W, H);
      // вспышка экрана арены
      if (flash > 0) { ctx.globalAlpha = flash; ctx.fillStyle = flashColor; ctx.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 3); ctx.globalAlpha = 1; }
      // ударные волны
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.life += dt; const t = r.life / r.max;
        if (t >= 1) { rings.splice(i, 1); continue; }
        const e = 1 - Math.pow(1 - t, 3);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = r.color; ctx.globalAlpha = (1 - t) * .9; ctx.lineWidth = r.width * (1 - t) + 1;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * e, r.r * e * (r.flat || 1), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.life >= p.max) { parts.splice(i, 1); continue; }
        const t = p.life / p.max;
        if (p.home) { // притяжение к точке (спираль эволюции)
          const dx = p.home.x - p.x, dy = p.home.y - p.y, d = Math.hypot(dx, dy) + 1;
          p.vx += (dx / d * 600 - dy / d * 260) * dt; p.vy += (dy / d * 600 + dx / d * 260) * dt;
          p.vx *= .95; p.vy *= .95;
          if (d < 10) { p.life = p.max; continue; }
        }
        p.vy += (p.g || 0) * dt;
        if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
        const ox = p.x, oy = p.y;
        p.x += p.vx * dt + (p.wob ? Math.sin(p.life * 3 + p.wob) * 12 * dt : 0); p.y += p.vy * dt;
        let a = p.a * (p.fadeIn ? Math.min(1, t * 5) : 1) * (1 - Math.pow(t, 2));
        if (p.flick) a *= .6 + Math.random() * .4;
        ctx.globalAlpha = Math.max(0, a);
        const sz = p.size * (p.shrink ? 1 - t * .8 : 1);
        if (p.k === 'spark') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color; ctx.lineWidth = sz; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(ox - p.vx * .03, oy - p.vy * .03); ctx.lineTo(p.x, p.y); ctx.stroke();
        } else if (p.k === 'glow') {
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, sz * 4);
          g.addColorStop(0, p.color); g.addColorStop(.3, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, sz * 4, 0, Math.PI * 2); ctx.fill();
        } else if (p.k === 'smoke') {
          ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, a * .35);
          ctx.beginPath(); ctx.arc(p.x, p.y, sz * (1 + t * 2), 0, Math.PI * 2); ctx.fill();
        } else if (p.k === 'confetti') {
          p.rot += p.vr * dt;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.cos(p.life * 6 + p.wob)));
          ctx.fillStyle = p.color; ctx.fillRect(-sz / 2, -sz / 4, sz, sz / 2); ctx.restore();
        } else if (p.k === 'line') {
          ctx.strokeStyle = p.color; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .025, p.y - p.size); ctx.stroke();
          if (p.y > H) p.life = p.max;
        } else if (p.k === 'bubble') {
          ctx.strokeStyle = p.color; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(p.x - sz * .35, p.y - sz * .35, sz * .25, 0, Math.PI * 2); ctx.fill();
        } else if (p.k === 'star') {
          ctx.globalCompositeOperation = 'lighter';
          const s = sz * Math.sin(t * Math.PI);
          ctx.fillStyle = p.color; ctx.beginPath();
          ctx.moveTo(p.x, p.y - s * 3); ctx.lineTo(p.x + s * .6, p.y - s * .6); ctx.lineTo(p.x + s * 3, p.y); ctx.lineTo(p.x + s * .6, p.y + s * .6);
          ctx.lineTo(p.x, p.y + s * 3); ctx.lineTo(p.x - s * .6, p.y + s * .6); ctx.lineTo(p.x - s * 3, p.y); ctx.lineTo(p.x - s * .6, p.y - s * .6); ctx.fill();
        } else {
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      if (parts.length || rings.length || ambient || flash > 0) requestAnimationFrame(loop); else { running = false; ctx.clearRect(0, 0, W, H); }
    }

    const api = {
      get w() { return W; }, get h() { return H; },
      // центр элемента в координатах холста
      at(el, fy = .5) { const a = canvas.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height * fy }; },
      burst(x, y, o = {}) {
        const n = o.n || 30, colors = o.colors || ['#fff', '#ffd966', '#ff8c1a'];
        for (let i = 0; i < n; i++) {
          const ang = (o.dir !== undefined ? o.dir + rnd(-o.spread || -1, o.spread || 1) : rnd(0, Math.PI * 2)), sp = rnd(o.min || 120, o.max || 420);
          add({ k: 'spark', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max: rnd(.35, .8), size: rnd(1.5, 3.5), color: pick(colors), a: 1, g: o.g === undefined ? 520 : o.g, drag: 2 });
        }
        for (let i = 0; i < (o.glows || 10); i++) add({ k: 'glow', x: x + rnd(-10, 10), y: y + rnd(-10, 10), vx: rnd(-90, 90), vy: rnd(-120, 40), life: 0, max: rnd(.4, .9), size: rnd(2, 5), color: pick(colors), a: .9, drag: 3, shrink: true });
      },
      ring(x, y, color = '#ffd966', r = 120, o = {}) { rings.push({ x, y, color, r, width: o.width || 10, life: 0, max: o.max || .6, flat: o.flat }); start(); },
      smoke(x, y, n = 10, color = 'rgba(60,50,70,1)') { for (let i = 0; i < n; i++) add({ k: 'smoke', x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: rnd(-30, 30), vy: rnd(-60, -20), life: 0, max: rnd(.8, 1.4), size: rnd(8, 16), color, a: 1 }); },
      flash(color = '#fff', amount = .6) { flashColor = color; flash = amount; start(); },
      // магический снаряд от точки A к точке B, по прилёту – onHit
      bolt(a, b, o = {}) {
        const dur = o.dur || .45, colors = o.colors || ['#fff6c2', '#ffd966', '#ffb300'], t0 = performance.now();
        const step = () => {
          const t = Math.min(1, (performance.now() - t0) / 1000 / dur), e = t * t * (3 - 2 * t);
          const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e - Math.sin(e * Math.PI) * (o.arc || 40);
          for (let i = 0; i < 4; i++) add({ k: 'glow', x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: rnd(-30, 30), vy: rnd(-30, 30), life: 0, max: rnd(.25, .5), size: i ? rnd(2, 4) : (o.size || 9), color: pick(colors), a: 1, shrink: true });
          if (t < 1) requestAnimationFrame(step); else o.onHit && o.onHit(b);
        };
        step();
      },
      // частицы стягиваются по спирали в точку (эволюция)
      spiral(x, y, o = {}) {
        const n = o.n || 70, colors = o.colors || ['#fff6c2', '#ffd966', '#c084fc', '#5eead4'];
        for (let i = 0; i < n; i++) { const ang = rnd(0, Math.PI * 2), d = rnd(90, 220); add({ k: 'glow', x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d, vx: 0, vy: 0, life: 0, max: rnd(1.2, 1.8), size: rnd(1.5, 3.5), color: pick(colors), a: 1, home: { x, y }, fadeIn: true }); }
      },
      // столб света снизу вверх (прокачка)
      pillar(x, y, o = {}) {
        const colors = o.colors || ['#fff6c2', '#ffd966'];
        for (let i = 0; i < (o.n || 60); i++) add({ k: 'glow', x: x + rnd(-36, 36), y: y + rnd(-10, 10), vx: rnd(-8, 8), vy: rnd(-160, -360), life: 0, max: rnd(.7, 1.3), size: rnd(1.5, 3.5), color: pick(colors), a: 1, drag: .5 });
      },
      // рассыпание в частицы (побеждённый босс)
      dissolve(rect, colors) {
        for (let i = 0; i < 140; i++) add({ k: i % 3 ? 'dot' : 'glow', x: rect.x + rnd(0, rect.w), y: rect.y + rnd(0, rect.h), vx: rnd(-40, 80), vy: rnd(-140, -30), life: 0, max: rnd(.8, 1.8), size: rnd(1.5, 4), color: pick(colors), a: 1, g: -40, drag: .8 });
      },
      confetti(n = 120, x = null) {
        const colors = ['#ffcc00', '#ff5a5f', '#4cc9f0', '#36c275', '#c084fc', '#ffffff', '#fb923c'];
        for (let i = 0; i < n; i++) add({ k: 'confetti', x: x === null ? rnd(0, W) : x + rnd(-40, 40), y: x === null ? rnd(-60, -10) : H * .6, vx: rnd(-60, 60) + (x === null ? 0 : rnd(-260, 260)), vy: x === null ? rnd(60, 160) : rnd(-620, -300), life: 0, max: rnd(2.5, 4), size: rnd(7, 12), color: pick(colors), a: 1, g: 240, drag: .9, rot: rnd(0, 6), vr: rnd(-8, 8), wob: rnd(0, 6) });
      },
      ambient(type, colors) { ambient = type ? { type, colors: colors || ['#ffb347'] } : null; if (ambient) start(); },
      clear() { parts = []; rings = []; }
    };
    return api;
  }
  return { create };
})();
