// Dungeon Progress – клиент. Всё игровое состояние приходит с сервера;
// клиент только показывает его и отправляет выбранный ответ.
'use strict';
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS_KEY = 'dungeonProgress.session';
const LS_NAME = 'dungeonProgress.name';
const LS_SOUND = 'dungeonProgress.sound';
const LEVELS = { 1: 'Лёгкий вопрос', 2: 'Средний вопрос', 3: 'Сложный вопрос' };

let ws = null, S = null, offset = 0, reconnectDelay = 500, wantJoin = null;
let arenaDuelId = null, shownQ = null, revealShown = null, overlayQueue = [], overlayOpen = false;

// ================= ГЕРОЙ (SVG, меняется по ступени 0–5) =================
let gid = 0;
function heroSVG(stage, hue = 210, opts = {}) {
  const id = 'h' + (++gid);
  const s = Math.max(0, Math.min(5, stage | 0));
  const OL = '#1a1222';
  const auraCol = s >= 5 ? '#ffe9a8' : s === 4 ? '#bfe3ff' : '#7fd3ff';
  const metal = s >= 5 ? `url(#${id}gold)` : s === 4 ? `url(#${id}mith)` : `url(#${id}steel)`;
  const metalD = s >= 5 ? '#8a5a00' : s === 4 ? '#6b7f99' : '#4b5b66';
  const still = opts.still;
  const anim = (attr, vals, dur) => still ? '' : `<animate attributeName="${attr}" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>`;
  let g = `<svg viewBox="0 0 160 190" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Герой, ступень ${s}">
  <defs>
    <linearGradient id="${id}skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0bd"/><stop offset="1" stop-color="#e9a979"/></linearGradient>
    <linearGradient id="${id}tun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},32%,46%)"/><stop offset="1" stop-color="hsl(${hue},34%,24%)"/></linearGradient>
    <linearGradient id="${id}mith" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#e3ecf8"/><stop offset=".75" stop-color="#a9bfd9"/><stop offset="1" stop-color="#6b819c"/></linearGradient>
    <linearGradient id="${id}light" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff8dc"/><stop offset=".6" stop-color="#ffffff"/><stop offset="1" stop-color="#fff3b0"/></linearGradient>
    <linearGradient id="${id}steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c9d6de"/><stop offset=".7" stop-color="#8496a3"/><stop offset="1" stop-color="#4f606c"/></linearGradient>
    <linearGradient id="${id}gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8cc"/><stop offset=".35" stop-color="#ffd24a"/><stop offset=".75" stop-color="#d1900f"/><stop offset="1" stop-color="#7a4b00"/></linearGradient>
    <linearGradient id="${id}leat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f5c38"/><stop offset="1" stop-color="#4e2f1c"/></linearGradient>
    <linearGradient id="${id}pants" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3c52"/><stop offset="1" stop-color="#2b2231"/></linearGradient>
    <linearGradient id="${id}blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9fb1bc"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".55" stop-color="#dfe8ee"/><stop offset="1" stop-color="#7d8f9b"/></linearGradient>
    <linearGradient id="${id}wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98b5e"/><stop offset="1" stop-color="#7a5434"/></linearGradient>
    <linearGradient id="${id}magic" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe3ff"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#38b6ff"/></linearGradient>
    <linearGradient id="${id}fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#ffc23d"/><stop offset=".8" stop-color="#ff6a1a"/><stop offset="1" stop-color="#e0301a"/></linearGradient>
    <linearGradient id="${id}cape" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s >= 5 ? '#1d2a5c' : s === 4 ? '#7a1626' : `hsl(${hue},22%,${s >= 2 ? 30 : 26}%)`}"/><stop offset="1" stop-color="${s >= 5 ? '#0a1030' : s === 4 ? '#3a0710' : `hsl(${hue},25%,12%)`}"/></linearGradient>
    <radialGradient id="${id}aura"><stop offset="0" stop-color="${auraCol}" stop-opacity=".7"/><stop offset=".6" stop-color="${auraCol}" stop-opacity=".18"/><stop offset="1" stop-color="${auraCol}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}shade" cx=".5" cy=".5"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="80" cy="178" rx="46" ry="8" fill="url(#${id}shade)"/>`;
  // рунный круг под ногами
  if (s >= 3) g += `<ellipse cx="80" cy="176" rx="52" ry="11" fill="none" stroke="${auraCol}" stroke-width="2" stroke-dasharray="6 5 2 5" opacity=".9">${anim('stroke-dashoffset', '0;-36', 2)}</ellipse>
    <ellipse cx="80" cy="176" rx="40" ry="8" fill="none" stroke="${auraCol}" stroke-width="1" opacity=".6" stroke-dasharray="2 4">${anim('stroke-dashoffset', '0;24', 3)}</ellipse>`;
  if (s >= 3) g += `<ellipse class="aura" cx="80" cy="104" rx="70" ry="82" fill="url(#${id}aura)"/>`;
  g += `<g class="${still ? '' : 'idle'}">`;
  // ореол света
  if (s >= 5) g += `<circle cx="82" cy="50" r="34" fill="url(#${id}aura)">${anim('r', '32;38;32', 2.4)}</circle>
    <g stroke="#fff3c4" stroke-width="1.5" opacity=".7">${Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180; return `<path d="M${82 + Math.cos(a) * 26} ${50 + Math.sin(a) * 26} L${82 + Math.cos(a) * 40} ${50 + Math.sin(a) * 40}"/>`; }).join('')}${still ? '' : '<animateTransform attributeName="transform" type="rotate" values="0 82 50;360 82 50" dur="24s" repeatCount="indefinite"/>'}</g>`;
  // плащ
  if (true) {
    const c1 = 'M56 78 L104 78 C110 110 118 140 124 170 C110 166 100 172 88 168 C78 172 66 166 52 170 C50 140 50 108 56 78Z';
    const c2 = 'M56 78 L104 78 C112 108 122 136 130 164 C116 162 104 170 90 166 C78 170 64 164 48 168 C48 138 50 108 56 78Z';
    g += `<path d="${c1}" fill="url(#${id}cape)" stroke="${OL}" stroke-width="2">${still ? '' : `<animate attributeName="d" values="${c1};${c2};${c1}" dur="2.4s" repeatCount="indefinite"/>`}</path>
      <path d="M74 84 C76 120 76 150 74 166 M90 84 C94 118 98 146 104 166" stroke="rgba(0,0,0,.25)" stroke-width="2" fill="none"/>
      ${s === 4 ? `<path d="M52 170 C66 166 78 172 88 168 C100 172 110 166 124 170" stroke="#d4a017" stroke-width="2.5" fill="none"/>` : ''}
      ${s >= 5 ? [[70, 110], [92, 128], [80, 150], [108, 150], [62, 140], [98, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#e8f0ff">${anim('opacity', '.3;1;.3', 1.5 + x / 80)}</circle>`).join('') : ''}`;
  }
  // ноги
  const boot = s >= 4 ? `url(#${id}gold)` : s >= 1 ? `url(#${id}steel)` : `url(#${id}leat)`;
  g += `<path d="M66 128 L64 160 L76 160 L78 128Z" fill="url(#${id}pants)" stroke="${OL}" stroke-width="2"/>
    <path d="M84 128 L84 160 L96 160 L96 128Z" fill="url(#${id}pants)" stroke="${OL}" stroke-width="2"/>
    <path d="M60 158 L78 158 L80 172 Q70 176 58 172Z" fill="${boot}" stroke="${OL}" stroke-width="2"/>
    <path d="M82 158 L98 158 L104 172 Q92 176 82 172Z" fill="${boot}" stroke="${OL}" stroke-width="2"/>`;
  if (s >= 1) g += `<ellipse cx="71" cy="146" rx="7" ry="6" fill="${metal}" stroke="${OL}" stroke-width="1.5"/><ellipse cx="90" cy="146" rx="7" ry="6" fill="${metal}" stroke="${OL}" stroke-width="1.5"/>`;
  // щит или задняя рука
  if (s >= 1) {
    g += `<g transform="translate(46 108)"><circle r="21" fill="${metal}" stroke="${OL}" stroke-width="2.5"/>
      <circle r="15" fill="url(#${id}tun)" stroke="${metalD}" stroke-width="2"/>
      ${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${Math.cos(a * Math.PI / 180) * 18}" cy="${Math.sin(a * Math.PI / 180) * 18}" r="1.6" fill="${s >= 4 ? '#fff3b0' : '#e8eef2'}" stroke="${OL}" stroke-width=".6"/>`).join('')}
      <path d="M0 -10 L3 -3 L10 -3 L4.5 1.8 L6.5 9 L0 4.8 L-6.5 9 L-4.5 1.8 L-10 -3 L-3 -3Z" fill="${s >= 4 ? '#fff3b0' : '#f1f5f9'}" stroke="${OL}" stroke-width="1"/>
      <path d="M-14 -10 A18 18 0 0 1 4 -18" stroke="#fff" stroke-width="2.5" fill="none" opacity=".6"/></g>`;
  } else g += `<path d="M54 84 C46 96 46 110 50 118" stroke="${OL}" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M54 84 C46 96 46 110 50 118" stroke="url(#${id}skin)" stroke-width="8" stroke-linecap="round" fill="none"/>`;
  // туловище
  g += `<path d="M56 76 Q80 68 104 76 L106 130 Q80 136 54 130Z" fill="url(#${id}tun)" stroke="${OL}" stroke-width="2.5"/>`;
  if (s >= 1) {
    g += `<path d="M58 80 Q80 73 102 80 L101 116 Q80 122 59 116Z" fill="${metal}" stroke="${OL}" stroke-width="2"/>
      <path d="M60 96 Q80 101 100 96 M61 107 Q80 112 99 107" stroke="${metalD}" stroke-width="1.6" fill="none"/>
      <path d="M66 82 Q72 80 76 81 L74 94 Q68 92 64 90Z" fill="#fff" opacity=".45"/>
      ${[[64, 84], [96, 84], [64, 113], [96, 113]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${s >= 4 ? '#fff3b0' : '#eef3f6'}" stroke="${OL}" stroke-width=".6"/>`).join('')}`;
    if (s >= 2) g += `<path d="M80 84 L84 92 L80 100 L76 92Z" fill="hsl(${hue},80%,60%)" stroke="${OL}" stroke-width="1.2"/>`;
    if (s >= 4) g += `<path d="M60 88 C66 84 70 92 76 88 M84 88 C90 92 94 84 100 88" stroke="#fff3b0" stroke-width="1.4" fill="none"/>`;
  } else g += `<path d="M66 80 L80 96 L94 80" stroke="hsl(${hue},55%,25%)" stroke-width="2" fill="none"/><path d="M80 96 L80 128" stroke="hsl(${hue},55%,25%)" stroke-width="1.5"/>`;
  // пояс
  g += `<path d="M54 118 Q80 124 106 118 L106 127 Q80 133 54 127Z" fill="url(#${id}leat)" stroke="${OL}" stroke-width="2"/>
    <rect x="74" y="117" width="12" height="11" rx="2" fill="${s >= 4 ? '#ffd966' : '#d6a92a'}" stroke="${OL}" stroke-width="1.5"/><rect x="77.5" y="120" width="5" height="5" rx="1" fill="none" stroke="${OL}" stroke-width="1.2"/>
    <rect x="58" y="124" width="10" height="11" rx="3" fill="url(#${id}leat)" stroke="${OL}" stroke-width="1.5"/>`;
  if (s >= 3) g += `<circle cx="80" cy="92" r="3.5" fill="${auraCol}" opacity=".9">${anim('r', '2.5;5;2.5', 1.6)}</circle>`;
  // наплечники
  if (s >= 1) g += `<path d="M44 80 Q50 66 66 72 L64 88 Q52 90 44 80Z" fill="${metal}" stroke="${OL}" stroke-width="2"/><path d="M47 80 Q53 72 63 75" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>`;
  // голова
  g += `<rect x="74" y="62" width="12" height="12" rx="4" fill="url(#${id}skin)" stroke="${OL}" stroke-width="2"/>
    <path d="M62 50 C62 30 98 28 100 48 C102 62 96 72 82 74 C70 74 62 66 62 50Z" fill="url(#${id}skin)" stroke="${OL}" stroke-width="2.5"/>
    <ellipse cx="66" cy="54" rx="4" ry="6" fill="url(#${id}skin)" stroke="${OL}" stroke-width="2"/>`;
  const eyeC = s >= 5 ? '#ffb300' : s >= 3 ? '#1f8fbf' : '#3b2a1e';
  g += `<g class="${still ? '' : 'blink'}"><ellipse cx="84" cy="52" rx="4.2" ry="5" fill="#fff" stroke="${OL}" stroke-width="1.2"/><ellipse cx="95" cy="52" rx="3.6" ry="4.6" fill="#fff" stroke="${OL}" stroke-width="1.2"/>
    <circle cx="85.5" cy="53" r="2.6" fill="${eyeC}"/><circle cx="96" cy="53" r="2.3" fill="${eyeC}"/><circle cx="86.4" cy="51.8" r="1" fill="#fff"/><circle cx="96.8" cy="51.8" r=".9" fill="#fff"/></g>
    <path d="M79 44 L89 46 M92 46 L99 44" stroke="${OL}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M98 56 L101 61 L97 62" stroke="#c98a5e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M86 66 Q91 69 96 65" stroke="#7a3d23" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="80" cy="61" rx="3.5" ry="2" fill="#ff8a8a" opacity=".35"/>`;
  if (s === 0) g += `<path d="M56 58 C50 30 70 16 88 18 C104 20 112 34 108 50 L104 48 C100 36 92 30 82 32 C72 34 64 44 62 58 C60 66 62 72 66 76 L58 74 C55 70 55 64 56 58Z" fill="url(#${id}cape)" stroke="${OL}" stroke-width="2.5"/>
    <path d="M66 30 C74 24 88 22 98 28" stroke="rgba(255,255,255,.15)" stroke-width="2" fill="none"/><circle cx="64" cy="78" r="4" fill="#c9a227" stroke="${OL}" stroke-width="1.5"/>`;
  else if (s < 4) g += `<path d="M58 50 C56 24 104 22 104 46 L104 48 L94 46 L92 38 C84 34 74 36 66 42 L62 52Z" fill="${metal}" stroke="${OL}" stroke-width="2.5"/>
    <path d="M90 36 L92 52 L95 52 L94 36Z" fill="${metal}" stroke="${OL}" stroke-width="1.5"/><path d="M64 36 C72 28 86 28 94 32" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>
    ${s >= 2 ? `<path d="M80 26 C78 16 86 10 94 12 C88 14 86 20 86 26Z" fill="hsl(${hue},75%,55%)" stroke="${OL}" stroke-width="1.5"/>` : ''}`;
  else {
    g += `<path d="M58 50 C56 22 104 20 104 46 L104 48 L94 46 L92 38 C84 34 74 36 66 42 L62 52Z" fill="${metal}" stroke="${OL}" stroke-width="2.5"/>
      <path d="M90 36 L92 52 L95 52 L94 36Z" fill="${metal}" stroke="${OL}" stroke-width="1.5"/>
      <path d="M60 40 C50 34 44 24 46 14 C52 22 58 26 64 30Z" fill="#fff3b0" stroke="${OL}" stroke-width="1.5"/><path d="M60 44 C48 42 40 34 38 26 C46 30 54 34 62 36Z" fill="#fff3b0" stroke="${OL}" stroke-width="1.5"/>`;
    if (s === 4) g += `<path d="M64 34 C56 22 50 12 52 2 C58 10 62 18 70 26Z" fill="#ffffff" stroke="${OL}" stroke-width="1.5"/><path d="M62 38 C52 30 44 22 42 12 C50 18 56 24 66 30Z" fill="#e8f0ff" stroke="${OL}" stroke-width="1.5"/>`;
    else g += `<path d="M64 30 L66 12 L74 24 L80 6 L86 24 L94 12 L96 30Z" fill="url(#${id}gold)" stroke="${OL}" stroke-width="2"/>
      <circle cx="80" cy="18" r="3" fill="#e5484d" stroke="${OL}" stroke-width="1"/><circle cx="68" cy="23" r="2" fill="#4cc9f0"/><circle cx="92" cy="23" r="2" fill="#36c275"/>
      <path d="M80 6 L80 0" stroke="#fff3b0" stroke-width="2">${anim('opacity', '0;1;0', 1.2)}</path>`;
  }
  // рука с мечом (группа .arm вращается при атаке)
  let len = 40, blade = `url(#${id}wood)`, glow = '', width = 4;
  if (s >= 2) { len = 62; blade = `url(#${id}blade)`; width = 4.5; }
  if (s >= 3) { blade = `url(#${id}magic)`; glow = '#4cc9f0'; }
  if (s >= 5) { len = 72; blade = `url(#${id}light)`; glow = '#fff3b0'; width = 5; }
  g += `<g class="arm">
    <path d="M98 82 C106 92 110 102 112 112" stroke="${OL}" stroke-width="13" stroke-linecap="round" fill="none"/>
    <path d="M98 82 C106 92 110 102 112 112" stroke="${s >= 1 ? metal : `url(#${id}skin)`}" stroke-width="9" stroke-linecap="round" fill="none"/>
    ${s >= 1 ? `<path d="M100 76 Q112 70 116 84 L108 92 Q100 88 100 76Z" fill="${metal}" stroke="${OL}" stroke-width="2"/>` : ''}
    <circle cx="113" cy="114" r="7" fill="${s >= 1 ? (s >= 4 ? `url(#${id}gold)` : '#6b5a4a') : `url(#${id}skin)`}" stroke="${OL}" stroke-width="2"/>
    <g transform="translate(113 114) rotate(36)">`;
  if (glow) g += `<path d="M${-width - 5} 0 L${-width - 5} ${-len + 6} L0 ${-len - 8} L${width + 5} ${-len + 6} L${width + 5} 0Z" fill="${glow}" opacity=".3">${anim('opacity', '.2;.45;.2', 1.2)}</path>`;
  if (false) g += `<path d="M-7 ${-len + 14} C-10 ${-len - 6} -2 ${-len - 18} 0 ${-len - 26} C3 ${-len - 14} 10 ${-len - 6} 7 ${-len + 14}Z" fill="#ffd966" opacity=".85">${anim('d', `M-7 ${-len + 14} C-10 ${-len - 6} -2 ${-len - 18} 0 ${-len - 26} C3 ${-len - 14} 10 ${-len - 6} 7 ${-len + 14}Z;M-7 ${-len + 14} C-12 ${-len - 4} 2 ${-len - 16} -2 ${-len - 30} C6 ${-len - 16} 10 ${-len - 2} 7 ${-len + 14}Z;M-7 ${-len + 14} C-10 ${-len - 6} -2 ${-len - 18} 0 ${-len - 26} C3 ${-len - 14} 10 ${-len - 6} 7 ${-len + 14}Z`, .5)}</path>`;
  g += `<path d="M${-width} -4 L${-width} ${-len + 8} L0 ${-len} L${width} ${-len + 8} L${width} -4Z" fill="${blade}" stroke="${OL}" stroke-width="1.8"/>`;
  if (s >= 2) g += `<path d="M0 -8 L0 ${-len + 12}" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>`;
  if (s >= 3) g += `<g fill="#fff" opacity=".9">${[18, 30, 42].map(y => `<rect x="-1.2" y="${-y}" width="2.4" height="4" rx="1">${anim('opacity', '.3;1;.3', 1 + y / 40)}</rect>`).join('')}</g>`;
  g += `<path d="M-13 -5 Q0 -9 13 -5 L13 0 Q0 -3 -13 0Z" fill="${s >= 2 ? `url(#${id}gold)` : '#6d4c41'}" stroke="${OL}" stroke-width="1.6"/>
    <rect x="-2.8" y="0" width="5.6" height="13" rx="2" fill="#4e342e" stroke="${OL}" stroke-width="1.4"/>
    <path d="M-2.8 4 L2.8 3 M-2.8 8 L2.8 7" stroke="#8d6e63" stroke-width="1"/>
    <circle cx="0" cy="15" r="3.4" fill="${s >= 3 ? auraCol : '#d6a92a'}" stroke="${OL}" stroke-width="1.4"/></g></g>`;
  // искорки
  if (s >= 3) g += `<g fill="${auraCol}">${[[26, 70], [134, 60], [20, 126], [140, 120], [80, 14], [112, 30]].map(([x, y], i) => `<path class="spark" d="M${x} ${y - 5} L${x + 1.2} ${y - 1.2} L${x + 5} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 5} L${x - 1.2} ${y + 1.2} L${x - 5} ${y} L${x - 1.2} ${y - 1.2}Z" style="animation-delay:${-i * .37}s"/>`).join('')}</g>`;
  g += `</g></svg>`;
  return g;
}

// ================= ЗВУК (WebAudio, без файлов) =================
const Sound = (() => {
  let ctx = null, on = localStorage.getItem(LS_SOUND) !== 'off';
  const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(f, d = .12, type = 'sine', v = .12, to = null, delay = 0) {
    if (!on) return; const c = ac(); if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02);
  }
  function noise(d = .2, v = .2, delay = 0) {
    if (!on) return; const c = ac(); if (!c) return;
    const b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), data = b.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1800; src.buffer = b; g.gain.value = v;
    src.connect(f).connect(g).connect(c.destination); src.start(c.currentTime + delay);
  }
  return {
    get on() { return on; },
    toggle() { on = !on; localStorage.setItem(LS_SOUND, on ? 'on' : 'off'); if (on) tone(660, .08); return on; },
    unlock: ac,
    click: () => tone(520, .06, 'triangle', .08),
    tick: () => tone(900, .04, 'square', .05),
    correct: () => { tone(660, .1, 'triangle', .12); tone(990, .16, 'triangle', .12, null, .09); },
    wrong: () => tone(220, .3, 'sawtooth', .08, 110),
    slash: () => { noise(.18, .25); tone(1200, .12, 'sawtooth', .04, 300); },
    trap: () => { tone(160, .25, 'square', .07, 80); noise(.12, .15, .05); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .13, null, i * .12)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, .3, 'sine', .12, null, i * .18)),
    level: () => { tone(300, .7, 'sine', .1, 1400); [880, 1175, 1568].forEach((f, i) => tone(f, .25, 'triangle', .08, null, .5 + i * .1)); },
    start: () => [262, 392, 523].forEach((f, i) => tone(f, .18, 'square', .06, null, i * .1))
  };
})();

// ================= СЕТЬ =================
const NEED_SERVER = 'Игра открыта без сервера. Dungeon Progress – онлайн-игра: запустите npm start в папке игры или откройте ссылку на хостинге (см. README.md).';
function connect() {
  if (location.protocol === 'file:') { toast(NEED_SERVER, 12000); return; }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  try { ws = new WebSocket(`${proto}://${location.host}`); } catch { setTimeout(connect, 3000); return; }
  ws.onopen = () => {
    $('connDot').classList.add('ok'); reconnectDelay = 500;
    const saved = loadSession();
    if (saved) sendMsg({ t: 'resume', code: saved.code, id: saved.id, secret: saved.secret });
    else if (wantJoin) { sendMsg(wantJoin); wantJoin = null; }
  };
  ws.onclose = () => { $('connDot').classList.remove('ok'); setTimeout(connect, reconnectDelay); reconnectDelay = Math.min(5000, reconnectDelay * 1.6); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
}
function sendMsg(m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; }
setInterval(() => sendMsg({ t: 'ping' }), 20000);
const loadSession = () => { try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch { return null; } };
const saveSession = s => localStorage.setItem(LS_KEY, JSON.stringify(s));
const clearSession = () => localStorage.removeItem(LS_KEY);
const serverNow = () => Date.now() + offset;

function onMsg(m) {
  if (m.serverNow) offset = m.serverNow - Date.now();
  switch (m.t) {
    case 'joined':
      saveSession({ code: m.code, id: m.id, secret: m.secret });
      history.replaceState(null, '', '?room=' + m.code);
      if (m.resumed) toast('С возвращением! Вы снова в комнате.');
      break;
    case 'resumeFail':
      clearSession(); S = null; render();
      if (wantJoin) { sendMsg(wantJoin); wantJoin = null; }
      break;
    case 'error': toast(m.msg); setBusy(false); break;
    case 'state': S = m; setBusy(false); render(); break;
    case 'event': onEvent(m); break;
  }
}

// ================= СОБЫТИЯ (анимации) =================
function onEvent(e) {
  if (!S) return;
  switch (e.kind) {
    case 'tournamentStart': Sound.start(); toast('Турнир начался! Удачи, герой.'); break;
    case 'roundStart': if (e.round > 1) toast(`Раунд ${e.round}`); break;
    case 'duelStart': Sound.start(); countdown(); break;
    case 'sudden': toast('Ничья! Решающий вопрос!'); break;
    case 'reveal': playReveal(e); break;
    case 'duelEnd': {
      const won = e.winner === S.you;
      const reasons = { ko: 'Соперник повержен!', hp: 'Вопросы закончились – у вас больше здоровья.', forfeit: 'Соперник покинул бой.', tiebreak: 'Ничья по здоровью – вы точнее и быстрее отвечали.' };
      holdArena(won);
      if (won) {
        setTimeout(() => { Sound.win(); if (e.levelUp) setTimeout(Sound.level, 500); }, 600);
        queueOverlay({ win: true, stage: e.stage, evolve: e.levelUp,
          title: e.isFinal ? 'Чемпион!' : 'Победа!',
          text: (reasons[e.reason] || '') + (e.levelUp ? ` Новая ступень: «${e.stageName}»!` : ' Вы достигли высшей ступени!') + (e.isFinal ? ' Вы – чемпион турнира!' : ' Ждите следующего раунда.') });
      } else {
        setTimeout(Sound.lose, 600);
        queueOverlay({ win: false, stage: S.myStage, title: 'Поражение',
          text: e.reason === 'forfeit' ? 'Бой засчитан сопернику.' : 'Вы выбыли из турнира, но можете следить за сеткой. Прокачка героя сохраняется.' });
      }
      break;
    }
    case 'tournamentEnd': if (e.champion === S.you) setTimeout(Sound.win, 300); setTimeout(() => globalFX.confetti(200), 400); break;
  }
}
function playReveal(e) {
  const r = e.reveal; if (!S || !S.myDuel) return;
  if (revealShown === e.duelId + ':' + r.num) return; revealShown = e.duelId + ':' + r.num;
  const me = S.you, opp = S.myDuel.a === me ? S.myDuel.b : S.myDuel.a;
  const mine = r.res[me], theirs = r.res[opp];
  // подсветка вариантов
  [...$('qOptions').children].forEach((b, i) => { b.disabled = true; if (i === r.correct) b.classList.add('right'); else if (i === mine.choice) b.classList.add('wrong'); });
  const ex = $('qExplain'); ex.textContent = (mine.correct ? '✔ Верно! ' : mine.timeout ? '⌛ Время вышло. ' : '✖ Неверно. ') + r.explain; ex.classList.remove('hidden');
  if (mine.correct) Sound.correct(); else Sound.wrong();
  const colMe = $('colMe'), colOpp = $('colOpp');
  // мои удары
  setTimeout(() => {
    if (mine.correct) attack(colMe, colOpp, mine.dealt, mine.crit);
    if (theirs.correct) setTimeout(() => attack(colOpp, colMe, theirs.dealt, theirs.crit), mine.correct ? 450 : 0);
  }, 350);
  // ловушки за ошибки
  setTimeout(() => {
    if (!mine.correct) trap(colMe);
    if (!theirs.correct) trap(colOpp);
  }, 1200);
  setTimeout(() => updateHP(r.hp), 1500);
}
function attack(fromCol, toCol, dmg, crit) {
  const sp = fromCol.querySelector('.sprite');
  sp.classList.remove('attack'); void sp.offsetWidth; sp.classList.add('attack');
  setTimeout(() => {
    Sound.slash();
    const f = toCol.querySelector('.fighter'), tsp = toCol.querySelector('.sprite');
    f.classList.remove('shake'); tsp.classList.remove('hurt'); void f.offsetWidth; f.classList.add('shake'); tsp.classList.add('hurt');
    const fx = toCol.querySelector('.fx');
    fx.insertAdjacentHTML('beforeend', `<svg class="slash" viewBox="0 0 100 60"><path d="M5 55 Q50 -10 95 10" stroke="${crit ? '#ffd966' : '#fff'}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M10 58 Q52 0 92 22" stroke="${crit ? '#ff8c1a' : '#ff5a5f'}" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`);
    const pt = arenaFX.at(toCol.querySelector('.sprite'), .45);
    arenaFX.burst(pt.x, pt.y, { n: crit ? 60 : 34, colors: crit ? ['#fff6c2', '#ffd966', '#bfe3ff', '#ffffff'] : ['#ffffff', '#ffe9a8', '#d9c7a0'], dir: fromCol.id === 'colMe' ? 0 : Math.PI, spread: 1.3, max: crit ? 560 : 420 });
    arenaFX.ring(pt.x, pt.y, crit ? '#ffd966' : '#ffffff', crit ? 160 : 90, { width: crit ? 14 : 8 });
    if (crit) { arenaFX.flash('#fff8e0', .3); arenaFX.ring(pt.x, pt.y + 60, '#ff8c1a', 220, { flat: .25, width: 10, max: .8 }); const ab = $('arenaBox'); ab.classList.remove('quake'); void ab.offsetWidth; ab.classList.add('quake'); }
    fx.insertAdjacentHTML('beforeend', `<div class="dmg ${crit ? 'crit' : ''}">${crit ? 'КРИТ! ' : ''}-${dmg - (crit ? 0 : 0)}</div>`);
    setTimeout(() => { fx.innerHTML = ''; }, 1300);
  }, 220);
}
function trap(col) {
  const sp = col.querySelector('.spikes'); sp.classList.remove('on'); void sp.offsetWidth; sp.classList.add('on');
  Sound.trap();
  const tp = arenaFX.at(col.querySelector('.fighter'), .95);
  arenaFX.burst(tp.x, tp.y, { n: 24, colors: ['#cfd8dc', '#90a4ae', '#ffffff'], dir: -Math.PI / 2, spread: .9, min: 160, max: 380 });
  arenaFX.smoke(tp.x, tp.y - 10, 8);
  const fx = col.querySelector('.fx');
  fx.insertAdjacentHTML('beforeend', `<div class="dmg small">Ловушка -10</div>`);
  const tsp = col.querySelector('.sprite'); tsp.classList.remove('hurt'); void tsp.offsetWidth; tsp.classList.add('hurt');
  setTimeout(() => { fx.innerHTML = ''; }, 1300);
}

// ================= ОТРИСОВКА =================
const SCREENS = ['scrHome', 'scrLobby', 'scrArena', 'scrWatch', 'scrFinal'];
function show(id) { for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id); }
const player = id => S && S.players.find(p => p.id === id);
const pname = id => { const p = player(id); return p ? p.name : '—'; };

let arenaHoldUntil = 0;
function holdArena(won) {
  if ($('scrArena').classList.contains('hidden')) return;
  arenaHoldUntil = Date.now() + 1700;
  const loserCol = won ? $('colOpp') : $('colMe'), winCol = won ? $('colMe') : $('colOpp');
  setTimeout(() => {
    loserCol.querySelector('.sprite').classList.add('ko'); winCol.querySelector('.sprite').classList.add('victory');
    const lp = arenaFX.at(loserCol.querySelector('.sprite'), .8), wp = arenaFX.at(winCol.querySelector('.sprite'), .95);
    arenaFX.smoke(lp.x, lp.y, 14); arenaFX.burst(lp.x, lp.y, { n: 20, colors: ['#9aa3ad', '#cfd8dc'], g: 300 });
    arenaFX.pillar(wp.x, wp.y); arenaFX.ring(wp.x, wp.y, '#ffd966', 140, { flat: .25, width: 8, max: 1 });
  }, 200);
  setTimeout(render, 1750);
}
function render() {
  if (S && Date.now() < arenaHoldUntil && !$('scrArena').classList.contains('hidden')) return;
  document.querySelectorAll('.sprite.ko, .sprite.victory').forEach(x => x.classList.remove('ko', 'victory'));
  if (!S) { show('scrHome'); $('roomBadge').classList.add('hidden'); return; }
  $('roomBadge').textContent = S.code; $('roomBadge').classList.remove('hidden');
  if (S.state === 'lobby') renderLobby();
  else if (S.state === 'tournament') { if (S.myDuel) renderArena(); else renderWatch(); }
  else if (S.state === 'finished') renderFinal();
}

function renderLobby() {
  show('scrLobby'); arenaDuelId = null;
  $('lobbyCode').textContent = S.code;
  $('shareLink').value = `${location.origin}${location.pathname}?room=${S.code}`;
  $('playerCount').textContent = `(${S.players.length})`;
  const isHost = S.hostId === S.you;
  $('playersGrid').innerHTML = S.players.map(p => `
    <div class="pcard ${p.id === S.you ? 'me' : ''} ${p.online ? '' : 'off'}">
      ${p.id === S.hostId ? '<span class="host" title="Ведущий">👑</span>' : ''}
      ${heroSVG(p.stage, p.hue)}
      <div class="pn">${esc(p.name)}${p.id === S.you ? ' (вы)' : ''}</div>
      <div class="pst">${esc(S.stageNames[p.stage])}${p.wins ? ' · побед: ' + p.wins : ''}</div>
    </div>`).join('');
  $('hostPanel').classList.toggle('hidden', !isHost);
  $('waitPanel').classList.toggle('hidden', isHost);
  [...$('qSeg').children].forEach(b => b.classList.toggle('on', Number(b.dataset.q) === S.settings.questions));
  const online = S.players.filter(p => p.online).length;
  $('startBtn').disabled = online < 2;
  $('startHint').textContent = online < 2 ? 'Нужно минимум 2 игрока. Отправьте код или ссылку друзьям.' : `Готово к бою: ${online} игрок(а/ов). Сетка составится случайно.`;
}

function renderArena() {
  show('scrArena');
  const d = S.myDuel, me = S.you, opp = d.a === me ? d.b : d.a;
  const pm = player(me), po = player(opp);
  if (arenaDuelId !== d.id) {
    arenaDuelId = d.id; shownQ = null;
    document.querySelectorAll('.hpghost').forEach(x => { x.style.transition = 'none'; x.style.width = '100%'; void x.offsetWidth; x.style.transition = ''; });
    setFighter($('colMe'), pm); setFighter($('colOpp'), po);
    $('qText').textContent = 'Приготовьтесь к бою…'; $('qOptions').innerHTML = ''; $('qExplain').classList.add('hidden');
    $('qLevel').textContent = ''; $('qTime').textContent = ''; $('timerFill').style.width = '100%';
  }
  $('duelRound').textContent = `Раунд ${S.round} · ${pname(me)} против ${pname(opp)}`;
  $('duelQnum').textContent = d.num ? (d.sudden ? 'Решающий вопрос' : `Вопрос ${d.num} из ${d.total}`) : '';
  if (d.phase !== 'reveal') updateHP(d.hp);
  if (d.phase === 'question' && d.question) {
    const key = d.id + ':' + d.num;
    if (shownQ !== key) {
      shownQ = key;
      $('qText').textContent = d.question.text;
      $('qLevel').textContent = LEVELS[d.question.level];
      $('qExplain').classList.add('hidden');
      $('qOptions').innerHTML = d.question.options.map((o, i) => `<button class="opt" style="--i:${i}" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('');
      [...$('qOptions').children].forEach(b => b.onclick = () => answer(Number(b.dataset.i)));
    }
    const picked = d.myAnswer;
    [...$('qOptions').children].forEach((b, i) => { b.disabled = picked !== null; b.classList.toggle('picked', picked === i); });
    setAnsState($('colMe'), picked !== null ? 'Ответ принят ✓' : 'Думает…', picked !== null);
    setAnsState($('colOpp'), d.oppAnswered ? 'Ответил ✓' : 'Думает…', d.oppAnswered);
  } else if (d.phase === 'reveal') {
    setAnsState($('colMe'), '', false); setAnsState($('colOpp'), '', false);
    // если пропустили событие (например, после переподключения) – покажем результат из снимка
    if (d.reveal && revealShown !== d.id + ':' + d.reveal.num) playReveal({ duelId: d.id, reveal: d.reveal });
  }
}
function setFighter(col, p) {
  col.querySelector('.name').textContent = p ? p.name : '—';
  col.querySelector('.stage-badge').textContent = p ? S.stageNames[p.stage] : '';
  col.querySelector('.sprite').innerHTML = heroSVG(p ? p.stage : 0, p ? p.hue : 0);
}
function setAnsState(col, txt, ok) { const el = col.querySelector('.ans-state'); el.textContent = txt; el.classList.toggle('ok', ok); }
function updateHP(hp) {
  const d = S && S.myDuel; if (!d) return;
  const me = S.you, opp = d.a === me ? d.b : d.a;
  for (const [col, id] of [[$('colMe'), me], [$('colOpp'), opp]]) {
    const v = Math.max(0, hp[id]); const f = col.querySelector('.hpfill');
    f.style.width = v + '%'; f.classList.toggle('mid', v <= 60 && v > 30); f.classList.toggle('low', v <= 30);
    const gh = col.querySelector('.hpghost'); if (gh) setTimeout(() => gh.style.width = v + '%', 450);
    col.querySelector('.hptext').textContent = `${v} / 100`;
  }
}
function answer(i) {
  const d = S && S.myDuel; if (!d || d.phase !== 'question' || d.myAnswer !== null) return;
  Sound.click();
  if (sendMsg({ t: 'answer', duelId: d.id, num: d.num, choice: i })) {
    [...$('qOptions').children].forEach((b, j) => { b.disabled = true; b.classList.toggle('picked', j === i); });
    setAnsState($('colMe'), 'Ответ принят ✓', true);
  }
}

// Таймер вопроса
let lastTickSec = null;
function timerLoop() {
  const d = S && S.state === 'tournament' && S.myDuel;
  if (d && d.phase === 'question' && d.question) {
    const left = Math.max(0, d.question.endsAt - serverNow());
    $('timerFill').style.width = (left / 100) + '%';
    const sec = Math.ceil(left / 1000);
    $('qTime').textContent = sec + ' с';
    $('qTime').classList.toggle('hurry', sec <= 3);
    if (sec <= 3 && sec > 0 && sec !== lastTickSec && d.myAnswer === null) Sound.tick();
    lastTickSec = sec;
    if (left === 0 && d.myAnswer === null) [...$('qOptions').children].forEach(b => b.disabled = true);
  }
  requestAnimationFrame(timerLoop);
}

function renderWatch() {
  show('scrWatch'); arenaDuelId = null;
  const me = player(S.you);
  $('watchMine').innerHTML = me ? heroSVG(me.stage, me.hue) : '';
  let title, text;
  const left = S.nextRoundAt ? Math.max(0, Math.ceil((S.nextRoundAt - serverNow()) / 1000)) : null;
  if (!S.inTournament) { title = 'Вы зритель'; text = 'Турнир уже идёт. Вы сможете сыграть в следующем турнире, а пока следите за сеткой.'; }
  else if (S.eliminated) { title = 'Вы выбыли'; text = 'Следите за боями в сетке. Ваша прокачка сохранится для следующего турнира.'; }
  else if (left !== null) { title = 'Вы прошли дальше!'; text = `Следующий раунд начнётся через ${left} с.`; }
  else {
    const round = S.bracket && S.bracket[S.bracket.length - 1];
    const bye = round && round.find(m => m.status === 'bye' && m.a === S.you);
    title = bye ? 'Пропуск раунда' : 'Ждём соперников';
    text = bye ? 'В этом раунде нечётное число героев – вы проходите дальше без боя.' : 'Остальные дуэли раунда ещё идут.';
  }
  $('watchTitle').textContent = title; $('watchText').textContent = text;
  $('bracket').innerHTML = bracketHTML();
}
function bracketHTML() {
  if (!S.bracket) return '';
  return S.bracket.map((round, ri) => `<div class="bround"><h3>Раунд ${ri + 1}</h3>${round.map(m => {
    const slot = (id, hp, other) => {
      if (!id) return `<div class="bslot"><span class="nm muted">пропуск</span></div>`;
      const cls = m.winner ? (m.winner === id ? 'win' : 'lose') : '';
      const hpBar = m.status === 'live' && hp !== null && hp !== undefined ? `<span class="mini-hp"><i style="width:${hp}%"></i></span>` : '';
      return `<div class="bslot ${cls} ${id === S.you ? 'me' : ''}"><span class="nm">${m.winner === id ? '🏆 ' : ''}${esc(pname(id))}</span>${hpBar}</div>`;
    };
    return `<div class="bmatch ${m.status === 'live' ? 'live' : ''}">${slot(m.a, m.hpA)}${m.status === 'bye' ? '<div class="bslot"><span class="nm muted">проходит без боя</span></div>' : slot(m.b, m.hpB)}</div>`;
  }).join('')}</div>`).join('') + futureRounds();
}
// Будущие раунды – пустые ячейки, чтобы сетка была видна целиком
function futureRounds() {
  const last = S.bracket[S.bracket.length - 1];
  let alive = last.length, html = '', r = S.bracket.length;
  if (S.state === 'finished') return '';
  while (alive > 1) {
    const n = Math.ceil(alive / 2); r++;
    html += `<div class="bround"><h3>${n === 1 ? 'Финал' : 'Раунд ' + r}</h3>${'<div class="bmatch future"><div class="bslot"><span class="nm muted">?</span></div><div class="bslot"><span class="nm muted">?</span></div></div>'.repeat(n)}</div>`;
    alive = n;
  }
  return html;
}
setInterval(() => { if (S && S.state === 'tournament' && !S.myDuel && S.nextRoundAt) renderWatch(); }, 1000);

function renderFinal() {
  show('scrFinal'); arenaDuelId = null;
  const ch = player(S.champion);
  $('champHero').innerHTML = ch ? heroSVG(ch.stage, ch.hue) : '';
  $('champName').textContent = ch ? ch.name : 'Турнир завершён';
  $('champText').textContent = ch ? (ch.id === S.you ? 'Вы – чемпион подземелья!' : 'Чемпион подземелья') + ` · ${S.stageNames[ch.stage]}` : '';
  $('standings').innerHTML = (S.standings || []).map((s, i) => `<li class="${s.id === S.you ? 'me' : ''}">${esc(pname(s.id))} <span class="muted small">– ${i === 0 ? 'победитель' : 'выбыл в раунде ' + s.round}</span></li>`).join('');
  const isHost = S.hostId === S.you;
  $('againBtn').classList.toggle('hidden', !isHost);
  $('againWait').classList.toggle('hidden', isHost);
  $('bracketFinal').innerHTML = bracketHTML();
}

// ================= ЭФФЕКТЫ =================
function sparks(fx, colors, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 70, el = document.createElement('i');
    el.className = 'hitspark'; el.style.background = colors[i % colors.length]; el.style.boxShadow = `0 0 8px ${colors[i % colors.length]}`;
    el.style.setProperty('--x', Math.cos(a) * r + 'px'); el.style.setProperty('--y', Math.sin(a) * r - 20 + 'px');
    fx.appendChild(el); setTimeout(() => el.remove(), 750);
  }
}
function countdown() {
  const el = $('countdown'); let i = 0; const steps = ['3', '2', '1', 'В бой!'];
  el.classList.remove('hidden');
  const tick = () => {
    if (i >= steps.length) { el.classList.add('hidden'); el.classList.remove('go'); return; }
    el.classList.toggle('go', i === 3); el.innerHTML = `<span>${steps[i]}</span>`;
    if (i < 3) Sound.tick(); else Sound.start();
    i++; setTimeout(tick, i === 4 ? 700 : 560);
  };
  tick();
}
const arenaFX = FX.create($('fxArena')), globalFX = FX.create($('fxGlobal'));
arenaFX.ambient('motes', ['#ffe9a8', '#fff6d6', '#bfe3ff']);
$('dust').innerHTML = Array.from({ length: 18 }, () => `<span style="left:${Math.random() * 100}%;animation-duration:${6 + Math.random() * 8}s;animation-delay:${-Math.random() * 10}s"></span>`).join('');

// ================= ОВЕРЛЕИ И ТОСТЫ =================
function queueOverlay(o) { overlayQueue.push(o); if (!overlayOpen) nextOverlay(); }
function nextOverlay() {
  const o = overlayQueue.shift(); if (!o) { overlayOpen = false; $('overlay').classList.add('hidden'); return; }
  overlayOpen = true;
  const me = player(S.you);
  const box = $('overlay').querySelector('.overlay-box');
  box.classList.toggle('lose', !o.win);
  $('ovHero').innerHTML = heroSVG(o.stage, me ? me.hue : 210);
  $('ovHero').classList.toggle('evolve', !!o.evolve);
  $('ovTitle').textContent = o.title; $('ovText').textContent = o.text;
  if (o.win) { globalFX.confetti(o.evolve ? 160 : 90); }
  $('confetti').innerHTML = false ? Array.from({ length: 46 }, () => `<i style="left:${Math.random() * 100}%;background:${['#f4c542', '#ff5a5f', '#4cc9f0', '#36c275', '#c77dff'][Math.floor(Math.random() * 5)]};animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .6}s"></i>`).join('') : '';
  $('overlay').classList.remove('hidden');
  clearTimeout(nextOverlay.t); nextOverlay.t = setTimeout(nextOverlay, 7000);
}
$('ovBtn').onclick = () => { Sound.click(); nextOverlay(); };
function toast(t, ms = 3200) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), ms); }
function setBusy(b) { $('createBtn').disabled = b; $('joinBtn').disabled = b; }

// ================= КНОПКИ =================
function getName() {
  const n = $('nameInput').value.trim();
  if (!n) { toast('Введите имя героя'); $('nameInput').focus(); return null; }
  localStorage.setItem(LS_NAME, n); return n;
}
const noServer = () => { if (ws && ws.readyState === 1) return false; toast(location.protocol === 'file:' ? NEED_SERVER : 'Нет связи с сервером игры. Проверьте, что сервер запущен, и обновите страницу.', 7000); return true; };
$('createBtn').onclick = () => { Sound.unlock(); const n = getName(); if (!n || noServer()) return; Sound.click(); clearSession(); setBusy(true); sendMsg({ t: 'create', name: n }); setTimeout(() => setBusy(false), 6000); };
$('joinBtn').onclick = () => {
  Sound.unlock(); const n = getName(); if (!n) return;
  const code = $('codeInput').value.trim().toUpperCase();
  if (code.length !== 4) { toast('Код комнаты – 4 символа'); return; }
  if (noServer()) return;
  Sound.click(); clearSession(); setBusy(true);
  sendMsg({ t: 'join', code, name: n }); setTimeout(() => setBusy(false), 6000);
};
$('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinBtn').click(); });
$('nameInput').addEventListener('keydown', e => { if (e.key === 'Enter') ($('codeInput').value ? $('joinBtn') : $('createBtn')).click(); });
$('copyBtn').onclick = async () => { try { await navigator.clipboard.writeText($('shareLink').value); toast('Ссылка скопирована'); } catch { $('shareLink').select(); toast('Скопируйте ссылку вручную'); } };
[...$('qSeg').children].forEach(b => b.onclick = () => { Sound.click(); sendMsg({ t: 'settings', questions: Number(b.dataset.q) }); });
$('startBtn').onclick = () => { Sound.unlock(); Sound.click(); sendMsg({ t: 'start' }); };
$('againBtn').onclick = () => { Sound.click(); sendMsg({ t: 'toLobby' }); };
$('leaveBtn').onclick = () => { sendMsg({ t: 'leave' }); clearSession(); S = null; history.replaceState(null, '', location.pathname); render(); };
$('soundBtn').onclick = () => { $('soundBtn').textContent = Sound.toggle() ? '🔊' : '🔇'; };
$('soundBtn').textContent = Sound.on ? '🔊' : '🔇';
document.addEventListener('keydown', e => {
  if (!S || !S.myDuel || document.activeElement.tagName === 'INPUT') return;
  const i = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
  if (i >= 0) answer(i);
});

// ================= СТАРТ =================
$('nameInput').value = localStorage.getItem(LS_NAME) || '';
const urlRoom = new URLSearchParams(location.search).get('room');
if (urlRoom) $('codeInput').value = urlRoom.toUpperCase().slice(0, 4);
window.DP_heroSVG = heroSVG; // для отладки и галереи
$('homeHero').innerHTML = heroSVG(0, 210);
let demo = 0; setInterval(() => { if (!S) { demo = (demo + 1) % 6; $('homeHero').innerHTML = heroSVG(demo, 210); } }, 1800);
render();
connect();
requestAnimationFrame(timerLoop);
})();
