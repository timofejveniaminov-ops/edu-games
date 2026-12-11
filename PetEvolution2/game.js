// Pet Evolution – клиент. Ответы проверяет сервер; клиент показывает бой и эволюцию.
'use strict';
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { session: 'petEvolution.session', name: 'petEvolution.name', species: 'petEvolution.species', sound: 'petEvolution.sound', col: 'petEvolution.collection' };
const SPECIES = { dragon: 'Дракончик', fox: 'Лисёнок', slime: 'Слаймик' };
const LEVELS = { 1: 'Лёгкий вопрос', 2: 'Средний вопрос', 3: 'Сложный вопрос' };
const BOSS_ICON = ['🧱', '🐙', '⛈', '🐉'];

let ws = null, S = null, offset = 0, reconnectDelay = 500, wantSend = null;
let species = localStorage.getItem(LS.species) || 'dragon';
let shownQ = null, shownStage = null, shownBoss = null, animLock = 0, overlayQ = [], overlayOpen = false;

// ===================== ПИТОМЦЫ =====================
let uid = 0;
const PAL = {
  dragon: { main: '#7ed38b', dark: '#3f9e57', light: '#d4f5d8', belly: '#fff1c1', acc: '#ffcc00' },
  fox: { main: '#ffa25c', dark: '#e0662a', light: '#ffd9b8', belly: '#fffaf0', acc: '#ffe08a' },
  slime: { main: '#7fb2ff', dark: '#4a7fe0', light: '#dbe9ff', belly: '#e3eeff', acc: '#ff7ad9' }
};
// Фильтр «наклейка из бумаги»: фактура бумаги + белая вырубка + тень
function paperDefs(id, outline = 4) {
  return `<filter id="${id}stk" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .4  0 0 0 -1.2 .62" result="tex"/>
      <feComposite in="tex" in2="SourceGraphic" operator="in" result="texIn"/>
      <feBlend in="SourceGraphic" in2="texIn" mode="multiply" result="paper"/>
      <feMorphology in="SourceAlpha" operator="dilate" radius="${outline}" result="dil"/>
      <feFlood flood-color="#fffdf6"/><feComposite in2="dil" operator="in" result="white"/>
      <feGaussianBlur in="dil" stdDeviation="3" result="blur"/><feOffset in="blur" dx="3" dy="5" result="off"/>
      <feFlood flood-color="#3a2a1a" flood-opacity=".35"/><feComposite in2="off" operator="in" result="shadow"/>
      <feMerge><feMergeNode in="shadow"/><feMergeNode in="white"/><feMergeNode in="paper"/></feMerge>
    </filter>`;
}
function petSVG(sp, stage, opts = {}) {
  const id = 'p' + (++uid), s = Math.max(0, Math.min(4, stage | 0)), c = PAL[sp] || PAL.dragon;
  const k = [0.6, 0.72, 0.84, 0.93, 1][s], still = opts.still;
  const ink = '#3a2a24';
  const sway = (vals, dur, ox, oy) => still ? '' : `<animateTransform attributeName="transform" type="rotate" values="${vals.split(';').map(v => `${v} ${ox} ${oy}`).join(';')}" dur="${dur}s" repeatCount="indefinite"/>`;
  const star = (x, y, r, fill) => `<path d="M${x} ${y - r} L${x + r * .29} ${y - r * .4} L${x + r * .95} ${y - r * .31} L${x + r * .48} ${y + r * .15} L${x + r * .59} ${y + r * .81} L${x} ${y + r * .5} L${x - r * .59} ${y + r * .81} L${x - r * .48} ${y + r * .15} L${x - r * .95} ${y - r * .31} L${x - r * .29} ${y - r * .4}Z" fill="${fill}"/>`;
  const body = 'M100 58 C148 58 166 96 164 132 C162 172 138 188 100 188 C62 188 38 172 36 132 C34 96 52 58 100 58Z';
  let g = `<svg viewBox="0 0 200 200" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${SPECIES[sp]}, стадия ${s + 1}">
  <defs>${paperDefs(id)}</defs>
  <g transform="translate(100 192) scale(${k}) translate(-100 -192)"><g class="${still ? '' : 'idle'}"><g filter="url(#${id}stk)">`;
  // задний план: крылья-веера, плащ, хвосты
  if (s >= 4) {
    const fan = dir => `<g transform="translate(100 118) scale(${dir} 1)"><g>${sway('-4;5;-4', 1.4, 0, 0)}${[0, 1, 2, 3, 4].map(i => `<path d="M0 0 L${-60 - i * 4} ${-70 + i * 26} L${-74 - i * 2} ${-48 + i * 24}Z" fill="${i % 2 ? '#ffd54f' : '#ffb300'}"/>`).join('')}</g></g>`;
    g += fan(1) + fan(-1);
  }
  if (s >= 3) g += `<path d="M62 92 L138 92 L156 176 L44 176Z" fill="#8e5bd6"/><path d="M100 92 L138 92 L156 176 L100 176Z" fill="#6f3fb8"/>`;
  if (sp === 'dragon' && s >= 1) {
    const w = .7 + s * .15;
    const wing = dir => `<g transform="translate(${100 - dir * 44} 112) scale(${dir * w} ${w})"><g>${sway('0;-10;0', 1.2, 0, 0)}<path d="M0 0 L-46 -40 L-40 -8 L-54 -6 L-36 10 L-44 20 Z" fill="${c.dark}"/><path d="M0 0 L-46 -40 M0 0 L-54 -6 M0 0 L-44 20" stroke="${c.light}" stroke-width="2.5"/></g></g>`;
    g += wing(1) + wing(-1);
  }
  if (sp === 'dragon') g += `<g>${sway('-5;6;-5', 1.6, 60, 170)}<path d="M62 160 L18 150 L30 164 L8 172 L58 182Z" fill="${c.main}"/><path d="M18 150 L4 138 L26 146Z" fill="${c.acc}"/><path d="M30 164 L8 172 L58 182 Z" fill="${c.dark}"/></g>`;
  if (sp === 'fox') {
    const n = [1, 1, 2, 3, 5][s]; let t = '';
    for (let i = 0; i < n; i++) { const a = -20 - (n === 1 ? 0 : (i - (n - 1) / 2) * 24);
      t += `<g transform="rotate(${a} 66 168)"><path d="M66 168 C46 140 10 142 2 166 C14 186 48 190 66 176Z" fill="${c.main}"/><path d="M66 168 C46 158 24 162 2 166 C14 186 48 190 66 176Z" fill="${c.dark}"/><path d="M14 152 C6 158 2 162 2 166 C6 176 12 180 20 182 C14 172 12 162 14 152Z" fill="#fffaf0"/></g>`; }
    g += `<g>${sway('-4;6;-4', 1.3, 66, 170)}${t}</g>`;
  }
  // уши, рога, антенна
  if (sp === 'fox') g += `<path d="M58 84 L52 ${34 - s * 4} L92 64Z" fill="${c.main}"/><path d="M64 78 L58 ${46 - s * 4} L84 66Z" fill="#ffb4b4"/>
    <g>${sway('0;-8;0;0', 2.6, 136, 80)}<path d="M142 84 L148 ${34 - s * 4} L108 64Z" fill="${c.dark}"/><path d="M136 78 L142 ${46 - s * 4} L116 66Z" fill="#ffb4b4"/></g>`;
  if (sp === 'dragon') { const h = 22 + s * 6; g += `<path d="M70 72 L60 ${70 - h} L88 62Z" fill="${s >= 3 ? '#9be7ff' : c.acc}"/><path d="M130 72 L140 ${70 - h} L112 62Z" fill="${s >= 3 ? '#7fd3f0' : '#e6b800'}"/>
    <path d="M84 58 L92 46 L100 58 L108 46 L116 58Z" fill="${c.dark}"/>`; }
  if (sp === 'slime') g += s === 0 ? `<path d="M100 60 C96 44 106 38 116 34 C112 46 108 54 100 60Z" fill="#7bd389"/>` : `<path d="M98 60 L100 ${42 - s * 3} L104 60Z" fill="${c.dark}"/><circle cx="100" cy="${40 - s * 3}" r="${6 + s}" fill="${c.acc}"/>`;
  // тело-моти и плоская светотень
  g += `<path d="${body}" fill="${c.main}"/>
    <path d="M128 66 C156 82 166 112 164 134 C162 172 138 188 100 188 C126 178 146 156 146 124 C146 98 140 80 128 66Z" fill="${c.dark}" opacity=".55"/>
    <path d="M60 86 C66 74 78 66 92 64" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" fill="none" opacity=".75"/>`;
  if (sp !== 'slime') g += `<ellipse cx="100" cy="152" rx="38" ry="30" fill="${c.belly}"/>`;
  else g += `<path d="M58 176 C60 190 70 196 72 186 M128 182 C130 194 138 196 140 184" stroke="${c.main}" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="130" cy="150" r="6" fill="#fffaf0" opacity=".5"/><circle cx="68" cy="160" r="4" fill="#fffaf0" opacity=".5"/>`;
  if (sp === 'fox') g += `<path d="M76 104 C84 124 116 124 124 104 C116 112 84 112 76 104Z" fill="#fffaf0"/>`;
  // лапки
  g += `<ellipse cx="74" cy="186" rx="14" ry="8" fill="${c.dark}"/><ellipse cx="126" cy="186" rx="14" ry="8" fill="${c.dark}"/>
    <ellipse cx="46" cy="140" rx="9" ry="13" fill="${c.main}" transform="rotate(28 46 140)"/><ellipse cx="154" cy="140" rx="9" ry="13" fill="${c.dark}" transform="rotate(-28 154 140)"/>`;
  // лицо
  const ey = sp === 'slime' ? 118 : 104;
  g += `<g class="${still ? '' : 'blink'}"><ellipse cx="82" cy="${ey}" rx="7" ry="9" fill="${ink}"/><ellipse cx="118" cy="${ey}" rx="7" ry="9" fill="${ink}"/>
    <circle cx="84.5" cy="${ey - 3.5}" r="2.8" fill="#fff"/><circle cx="120.5" cy="${ey - 3.5}" r="2.8" fill="#fff"/></g>
    <circle cx="68" cy="${ey + 13}" r="6.5" fill="#ff8fa3" opacity=".7"/><circle cx="132" cy="${ey + 13}" r="6.5" fill="#ff8fa3" opacity=".7"/>`;
  if (sp === 'fox') g += `<path d="M96 ${ey + 9} L104 ${ey + 9} L100 ${ey + 13}Z" fill="${ink}"/><path d="M92 ${ey + 16} Q96 ${ey + 20} 100 ${ey + 15} Q104 ${ey + 20} 108 ${ey + 16}" stroke="${ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  else g += `<path d="M92 ${ey + 13} Q100 ${ey + 21} 108 ${ey + 13}" stroke="${ink}" stroke-width="2.6" fill="${s >= 2 ? '#c0392b' : 'none'}" stroke-linecap="round"/>${sp === 'dragon' ? `<path d="M103 ${ey + 15} L105 ${ey + 20} L107 ${ey + 15}Z" fill="#fff"/>` : ''}`;
  // аксессуары эволюции
  const hy = sp === 'slime' ? 84 : 70;
  if (s >= 1) g += star(100, hy, 9, '#ffcc00');
  if (s >= 2) g += `<path d="M48 128 Q100 150 152 128 L154 140 Q100 162 46 140Z" fill="#2f6fd6"/><path d="M134 138 L150 170 L138 168 L128 144Z" fill="#2459b8">${still ? '' : `<animateTransform attributeName="transform" type="rotate" values="0 134 138;10 134 138;0 134 138" dur="1s" repeatCount="indefinite"/>`}</path>
    ${[70, 100, 130].map(x => star(x, x === 100 ? 145 : 139, 4.5, '#ffd54f')).join('')}`;
  if (s >= 3) g += `<path d="M100 150 L108 158 L100 170 L92 158Z" fill="#ff7ad9"/><path d="M100 150 L108 158 L100 160Z" fill="#ffd1f2"/>`;
  if (s >= 4) { const cy = sp === 'slime' ? 66 : 52; g += `<path d="M74 ${cy + 8} L78 ${cy - 16} L90 ${cy - 2} L100 ${cy - 22} L110 ${cy - 2} L122 ${cy - 16} L126 ${cy + 8}Z" fill="#ffcc00"/><path d="M100 ${cy - 22} L110 ${cy - 2} L122 ${cy - 16} L126 ${cy + 8} L100 ${cy + 8}Z" fill="#f0a500"/><circle cx="100" cy="${cy - 4}" r="4" fill="#e74c3c"/>`; }
  g += `</g>`;
  if (s >= 3) g += `<g>${[[24, 70, 7, '#ffcc00'], [176, 64, 6, '#ff7ad9'], [30, 150, 5, '#7fd3f0'], [172, 148, 7, '#ffcc00']].map(([x, y, r, f], i) => `<g class="spark" style="animation-delay:${-i * .4}s">${star(x, y, r, f)}</g>`).join('')}</g>`;
  g += `</g></g></svg>`;
  return g;
}

// ===================== БОССЫ: бумажные куклы на палочках =====================
function bossSVG(i) {
  const id = 'b' + (++uid);
  const head = `<svg viewBox="0 0 220 240" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Босс"><defs>${paperDefs(id, 5)}</defs>
    <rect x="104" y="150" width="12" height="96" rx="3" fill="#b07a45" stroke="#7a4f28" stroke-width="2"/>
    <g>${'<animateTransform attributeName="transform" type="rotate" values="-3 110 236;3 110 236;-3 110 236" dur="2.4s" repeatCount="indefinite"/>'}<g filter="url(#${id}stk)">`;
  const tail = `</g></g></svg>`;
  if (i === 0) return head + `<rect x="40" y="88" width="140" height="96" rx="12" fill="#a9b0bb"/><path d="M120 88 L168 88 Q180 88 180 100 L180 172 Q180 184 168 184 L132 184Z" fill="#8a929e"/>
    <rect x="72" y="30" width="76" height="62" rx="12" fill="#bfc5ce"/><path d="M118 30 L136 30 Q148 30 148 42 L148 80 Q148 92 136 92 L124 92Z" fill="#a3aab5"/>
    <rect x="68" y="24" width="84" height="12" rx="4" fill="#2c3e70"/><rect x="96" y="14" width="28" height="12" rx="3" fill="#2c3e70"/><circle cx="110" cy="20" r="4" fill="#ffcc00"/>
    <g class="blink"><rect x="84" y="52" width="20" height="9" rx="4" fill="#e74c3c"/><rect x="116" y="52" width="20" height="9" rx="4" fill="#e74c3c"/></g>
    <path d="M90 76 L130 76" stroke="#3a2a24" stroke-width="4" stroke-linecap="round"/>
    <rect x="14" y="96" width="30" height="64" rx="12" fill="#a9b0bb"/><rect x="176" y="96" width="30" height="64" rx="12" fill="#8a929e"/>
    <polygon points="96,104 124,104 136,116 136,140 124,152 96,152 84,140 84,116" fill="#e74c3c"/><text x="110" y="133" font-size="12" font-weight="900" text-anchor="middle" fill="#fff" font-family="Arial">СТОП</text>
    <g transform="rotate(-6 110 172)"><rect x="0" y="166" width="220" height="14" rx="7" fill="#fffaf0"/>${[12, 50, 88, 126, 164, 200].map(x => `<rect x="${x}" y="166" width="18" height="14" fill="#e74c3c"/>`).join('')}</g>` + tail;
  if (i === 1) return head + `${[28, 58, 88, 118, 148, 178].map((x, k) => `<path d="M${x + 6} 120 C${x - 10} 150 ${x + 22} 166 ${x} 196 L${x + 16} 196 C${x + 32} 170 ${x + 4} 152 ${x + 22} 120Z" fill="${k % 2 ? '#7d4cc7' : '#9b6be0'}"><animateTransform attributeName="transform" type="rotate" values="${k % 2 ? -6 : 6} ${x + 14} 120;${k % 2 ? 6 : -6} ${x + 14} 120;${k % 2 ? -6 : 6} ${x + 14} 120" dur="1.8s" repeatCount="indefinite"/></path>`).join('')}
    <path d="M110 24 C170 24 190 70 188 104 C186 132 160 140 110 140 C60 140 34 132 32 104 C30 70 50 24 110 24Z" fill="#9b6be0"/>
    <path d="M150 34 C178 52 190 80 188 104 C186 132 160 140 110 140 C150 126 168 104 166 80 C164 60 158 46 150 34Z" fill="#7d4cc7"/>
    <circle cx="64" cy="60" r="9" fill="#c3a4f2"/><circle cx="92" cy="40" r="6" fill="#c3a4f2"/>
    <g class="blink"><circle cx="84" cy="92" r="18" fill="#fffaf0"/><circle cx="136" cy="92" r="18" fill="#fffaf0"/>
    <text x="84" y="101" font-size="24" font-weight="900" text-anchor="middle" fill="#d4a017" font-family="Arial">€</text><text x="136" y="101" font-size="24" font-weight="900" text-anchor="middle" fill="#d4a017" font-family="Arial">€</text></g>
    <path d="M62 66 L100 78 M158 66 L120 78" stroke="#3a2a24" stroke-width="6" stroke-linecap="round"/><path d="M94 124 Q110 114 126 124" stroke="#3a2a24" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${[[18, 40], [200, 30], [10, 130], [208, 126]].map(([x, y]) => `<g><circle cx="${x}" cy="${y}" r="13" fill="#ffcc00"/><circle cx="${x}" cy="${y}" r="9" fill="#f0a500"/><text x="${x}" y="${y + 5}" font-size="12" font-weight="900" text-anchor="middle" fill="#fffaf0" font-family="Arial">€</text></g>`).join('')}` + tail;
  if (i === 2) return head + `<path d="M64 132 L48 176 L64 172 L54 206 L90 160 L72 162 L84 132Z" fill="#ffd23f"><animate attributeName="opacity" values="1;.4;1;1" dur="1.3s" repeatCount="indefinite"/></path>
    <path d="M150 132 L134 180 L150 176 L140 210 L176 158 L158 160 L168 132Z" fill="#ffd23f"><animate attributeName="opacity" values="1;1;.4;1" dur="1.6s" repeatCount="indefinite"/></path>
    <circle cx="58" cy="96" r="42" fill="#8d97ad"/><circle cx="110" cy="72" r="56" fill="#a3adc2"/><circle cx="164" cy="96" r="42" fill="#7d879e"/><rect x="26" y="96" width="170" height="46" rx="23" fill="#8d97ad"/>
    <path d="M150 40 C176 56 210 80 196 130 C188 142 170 142 150 142 C176 120 180 76 150 40Z" fill="#6f7891" opacity=".8"/>
    <g class="blink"><path d="M76 92 L104 98 L100 112 L74 106Z" fill="#fffaf0"/><path d="M146 92 L118 98 L122 112 L148 106Z" fill="#fffaf0"/></g>
    <circle cx="92" cy="104" r="4.5" fill="#3a2a24"/><circle cx="128" cy="104" r="4.5" fill="#3a2a24"/>
    <path d="M84 126 L94 120 L102 128 L110 120 L118 128 L126 120 L136 126" stroke="#3a2a24" stroke-width="4" fill="none" stroke-linejoin="round"/>` + tail;
  return head + `<path d="M90 120 C40 70 10 82 0 34 C22 52 34 44 44 56 C40 34 52 20 64 12 C70 44 84 74 104 108Z" fill="#8e1b1b"/>
    <path d="M130 120 C180 70 210 82 220 34 C198 52 186 44 176 56 C180 34 168 20 156 12 C150 44 136 74 116 108Z" fill="#6e1414"/>
    <path d="M66 236 C58 180 70 140 110 128 C150 140 162 180 154 236Z" fill="#d63031"/><path d="M110 128 C150 140 162 180 154 236 L124 236 C134 196 132 156 110 128Z" fill="#a82222"/>
    <path d="M70 62 L52 16 L88 50Z" fill="#ffe08a"/><path d="M150 62 L168 16 L132 50Z" fill="#f0c040"/>
    <path d="M56 72 C56 38 164 38 164 72 L170 116 C152 146 68 146 50 116Z" fill="#e74c3c"/><path d="M120 44 C150 50 164 60 164 72 L170 116 C160 132 140 140 118 142 C142 120 146 80 120 44Z" fill="#c0392b"/>
    <g class="blink"><path d="M72 80 L100 88 L96 100 L72 94Z" fill="#ffd23f"/><path d="M148 80 L120 88 L124 100 L148 94Z" fill="#ffd23f"/></g>
    <path d="M74 118 C96 130 124 130 146 118 L142 108 C122 116 98 116 78 108Z" fill="#3a2a24"/>${[86, 98, 110, 122, 134].map(x => `<path d="M${x - 5} 112 L${x} 123 L${x + 5} 112Z" fill="#fffaf0"/>`).join('')}
    <circle cx="100" cy="106" r="3" fill="#3a2a24"/><circle cx="120" cy="106" r="3" fill="#3a2a24"/>` + tail;
}

// ===================== ПЕЙЗАЖИ АРЕН =====================
let lastHearts = null, sceneShown = -1;
function sceneSVG(i) {
  const W = 'viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg"';
  const sh = `<defs><filter id="ps${i}" x="-5%" y="-20%" width="110%" height="140%"><feDropShadow dx="0" dy="-4" stdDeviation="4" flood-color="#3a2a1a" flood-opacity=".28"/></filter></defs>`;
  const L = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" filter="url(#ps${i})" ${extra}/>`;
  const sky = ['#bfe6f5', '#9fd8e8', '#b6b8d6', '#f7c59f'][i];
  let g = `<svg ${W}>${sh}<rect width="800" height="300" fill="${sky}"/>`;
  if (i === 0) g += `<circle cx="640" cy="70" r="34" fill="#ffe27a" filter="url(#ps0)"/>
    ${L('M0 190 L80 110 L150 170 L250 80 L350 180 L440 100 L540 190 L640 120 L800 200 V300 H0Z', '#9cc5a1')}
    ${L('M230 96 L250 80 L272 100 L260 104 L250 96 L240 104Z M420 116 L440 100 L462 118 L450 122 L440 114 L428 122Z', '#fffaf0')}
    ${L('M0 230 Q160 200 320 228 T640 220 T800 226 V300 H0Z', '#7fb685')}
    ${L('M0 262 Q200 246 400 262 T800 256 V300 H0Z', '#5e9c68')}
    <g filter="url(#ps0)">${[120, 680].map(x => `<rect x="${x}" y="190" width="10" height="72" fill="#fffaf0"/>${[0, 1, 2, 3].map(k => `<rect x="${x}" y="${194 + k * 17}" width="10" height="9" fill="#e74c3c"/>`).join('')}<path d="M${x + 10} 192 L${x + 44} 200 L${x + 10} 208Z" fill="#2f6fd6"/>`).join('')}</g>
    <g fill="#fffaf0" filter="url(#ps0)"><ellipse cx="160" cy="60" rx="46" ry="16"/><ellipse cx="190" cy="50" rx="30" ry="16"/><ellipse cx="470" cy="44" rx="40" ry="13"/></g>`;
  if (i === 1) g += `${L('M0 120 Q100 100 200 120 T400 120 T600 120 T800 120 V300 H0Z', '#7cc4d9', '<animateTransform attributeName="transform" type="translate" values="0 0;-30 0;0 0" dur="6s" repeatCount="indefinite"/>')}
    ${L('M0 170 Q100 150 200 170 T400 170 T600 170 T800 170 T1000 170 V300 H0Z', '#4fa3c7', '<animateTransform attributeName="transform" type="translate" values="-40 0;0 0;-40 0" dur="5s" repeatCount="indefinite"/>')}
    ${L('M0 220 Q100 200 200 220 T400 220 T600 220 T800 220 T1000 220 V300 H0Z', '#2f7fae', '<animateTransform attributeName="transform" type="translate" values="0 0;-50 0;0 0" dur="4s" repeatCount="indefinite"/>')}
    ${L('M0 268 Q200 252 400 266 T800 260 V300 H0Z', '#e9c98f')}
    <g filter="url(#ps1)">${[70, 140, 650, 720].map((x, k) => `<path d="M${x} 300 C${x - 16} 262 ${x + 16} 246 ${x} 204 C${x + 22} 238 ${x + 10} 272 ${x + 14} 300Z" fill="${k % 2 ? '#3c9d6e' : '#2e8a5c'}"><animateTransform attributeName="transform" type="rotate" values="-4 ${x} 300;4 ${x} 300;-4 ${x} 300" dur="${3 + k * .5}s" repeatCount="indefinite"/></path>`).join('')}
    ${[230, 500, 560].map(x => `<circle cx="${x}" cy="272" r="9" fill="#ffcc00"/>`).join('')}</g>`;
  if (i === 2) g += `${L('M0 210 Q120 160 240 200 T480 190 T800 200 V300 H0Z', '#8a8fb0')}
    ${L('M0 250 Q200 226 400 248 T800 240 V300 H0Z', '#6c7196')}
    ${L('M0 276 Q200 262 400 276 T800 270 V300 H0Z', '#555a7d')}
    <g fill="#e8ebf5" filter="url(#ps2)"><ellipse cx="140" cy="50" rx="80" ry="26"/><ellipse cx="190" cy="34" rx="50" ry="24"/><ellipse cx="620" cy="60" rx="90" ry="28"/><ellipse cx="560" cy="44" rx="50" ry="22"/></g>
    <path d="M610 70 L592 120 L608 118 L590 170 L634 106 L616 108 L630 70Z" fill="#ffd23f" filter="url(#ps2)"><animate attributeName="opacity" values="0;0;1;0;.8;0" dur="4s" repeatCount="indefinite"/></path>`;
  if (i === 3) g += `<circle cx="160" cy="70" r="40" fill="#ffb07a" filter="url(#ps3)"/>
    ${L('M420 250 L510 100 L560 100 L650 250Z', '#7a3b2e')}
    ${L('M510 100 L560 100 L572 120 L548 112 L522 126 L498 114Z', '#ff7b39', '<animate attributeName="opacity" values=".7;1;.7" dur="1.2s" repeatCount="indefinite"/>')}
    ${L('M520 96 C510 70 540 60 534 40 C556 56 548 80 560 96Z', '#8f8f8f', 'opacity=".7"')}
    ${L('M0 230 L120 160 L220 220 L330 170 L430 240 V300 H0Z', '#a0523e')}
    ${L('M0 268 Q200 250 400 266 T800 258 V300 H0Z', '#5b2a22')}
    ${L('M80 282 Q160 272 240 284 M520 280 Q600 268 700 282', 'none', 'stroke="#ff7b39" stroke-width="6"')}`;
  return g + `</svg>`;
}
function setScene(i) {
  if (sceneShown === i) return; sceneShown = i;
  $('scenery').innerHTML = sceneSVG(i);
  if (typeof arenaFX !== 'undefined') arenaFX.ambient(AMB[i][0], AMB[i][1]);
  $('particles').innerHTML = ''; return;
  const kind = ['p-dust', 'p-bubble', 'p-rain', 'p-ember'][i], n = i === 2 ? 34 : 16;
  $('particles').innerHTML = Array.from({ length: n }, () => `<span class="${kind}" style="left:${Math.random() * 100}%;animation-duration:${i === 2 ? .7 + Math.random() * .5 : 4 + Math.random() * 6}s;animation-delay:${-Math.random() * 8}s"></span>`).join('');
}
function confetti(el, n) {
  el.innerHTML = Array.from({ length: n }, () => `<i style="left:${Math.random() * 100}%;background:${['#ffcc00', '#fb7185', '#5eead4', '#60a5fa', '#c084fc', '#34d399'][Math.floor(Math.random() * 6)]};animation-duration:${1.8 + Math.random() * 1.8}s;animation-delay:${Math.random() * .7}s"></i>`).join('');
  clearTimeout(el.t); el.t = setTimeout(() => el.innerHTML = '', 4500);
}

// ===================== ЗВУК =====================
const Sound = (() => {
  let ctx = null, on = localStorage.getItem(LS.sound) !== 'off';
  const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; };
  function tone(f, d = .12, type = 'sine', v = .12, to = null, delay = 0) {
    if (!on) return; const c = ac(); if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02);
  }
  return {
    get on() { return on; }, unlock: ac,
    toggle() { on = !on; localStorage.setItem(LS.sound, on ? 'on' : 'off'); if (on) tone(700, .08); return on; },
    click: () => tone(620, .06, 'triangle', .08),
    tick: () => tone(950, .04, 'square', .04),
    zap: () => { tone(500, .25, 'sawtooth', .07, 1600); tone(1200, .15, 'triangle', .08, null, .2); },
    hit: () => tone(180, .2, 'square', .1, 60),
    miss: () => tone(300, .4, 'sawtooth', .08, 90),
    roar: () => { tone(120, .5, 'sawtooth', .09, 60); tone(90, .5, 'square', .05, 50, .05); },
    down: () => [784, 659, 523, 392].forEach((f, i) => tone(f, .14, 'square', .06, null, i * .07)),
    evolve: () => { tone(260, 1, 'sine', .09, 1500); [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, .3, 'triangle', .07, null, .7 + i * .12)); },
    start: () => [392, 523, 659, 784].forEach((f, i) => tone(f, .15, 'triangle', .09, null, i * .09))
  };
})();

// ===================== СЕТЬ =====================
const FILE_MODE = location.protocol === 'file:';   // игра открыта двойным щелчком, без сервера
const online = () => !!ws && ws.readyState === 1;
function connect() {
  if (FILE_MODE) { $('connDot').title = 'Офлайн: доступен режим «Играть одному»'; return; }
  try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`); }
  catch { setTimeout(connect, 3000); return; }
  ws.onopen = () => {
    $('connDot').classList.add('ok'); reconnectDelay = 500;
    const s = loadSession();
    if (s) sendMsg({ t: 'resume', code: s.code, id: s.id, secret: s.secret });
    else if (wantSend) { sendMsg(wantSend); wantSend = null; }
  };
  ws.onclose = () => { $('connDot').classList.remove('ok'); if (Local.active) return; setTimeout(connect, reconnectDelay); reconnectDelay = Math.min(30000, reconnectDelay * 1.6); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
}
function sendMsg(m) { if (Local.active) { Local.handle(m); return true; } if (online()) { ws.send(JSON.stringify(m)); return true; } return false; }
setInterval(() => { if (!Local.active) sendMsg({ t: 'ping' }); }, 20000);
const loadSession = () => { try { return JSON.parse(localStorage.getItem(LS.session)); } catch { return null; } };
const serverNow = () => Date.now() + offset;
function onMsg(m) {
  if (m.serverNow) offset = m.serverNow - Date.now();
  if (m.t === 'joined') { localStorage.setItem(LS.session, JSON.stringify({ code: m.code, id: m.id, secret: m.secret })); history.replaceState(null, '', '?room=' + m.code); if (m.resumed) toast('Вы вернулись в комнату'); }
  else if (m.t === 'resumeFail') { localStorage.removeItem(LS.session); S = null; render(); if (wantSend) { sendMsg(wantSend); wantSend = null; } }
  else if (m.t === 'error') { toast(m.msg); busy(false); }
  else if (m.t === 'state') { S = m; busy(false); render(); }
  else if (m.t === 'event') onEvent(m);
}

// ===================== СОХРАНЕНИЕ ПРОГРЕССА =====================
function getCol() { try { return JSON.parse(localStorage.getItem(LS.col)) || {}; } catch { return {}; } }
function saveCol(sp, stage, time) {
  const c = getCol(); const e = c[sp] || { stage: 0, best: null, wins: 0 };
  e.stage = Math.max(e.stage, stage);
  if (time) { e.wins++; e.best = e.best ? Math.min(e.best, time) : time; }
  c[sp] = e; localStorage.setItem(LS.col, JSON.stringify(c));
}
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ===================== СОБЫТИЯ =====================
function onEvent(e) {
  if (e.kind === 'raceStart') { Sound.start(); toast('Гонка началась! Вперёд к первому боссу.'); shownStage = null; shownBoss = null; sceneShown = -1; }
  if (e.kind === 'result') playResult(e);
  if (e.kind === 'raceEnd') toast('Гонка завершена!');
}
function playResult(e) {
  const L = e.last; animLock = Date.now() + (L.bossDown ? 2600 : 1800);
  [...$('qOptions').children].forEach((b, i) => { b.disabled = true; if (i === L.correct) b.classList.add('right'); else if (i === L.choice) b.classList.add('wrong'); });
  const ex = $('qExplain'); ex.textContent = (L.ok ? '✔ Верно! ' : L.timeout ? '⌛ Время вышло. ' : '✖ Неверно. ') + L.explain; ex.classList.remove('hidden');
  const pet = $('petSprite'), boss = $('bossSprite'), dx = boss.getBoundingClientRect().left - pet.getBoundingClientRect().left;
  if (L.ok) {
    Sound.zap();
    restart(pet, 'attack');
    const from = arenaFX.at(pet, .45), to = arenaFX.at(boss, .5);
    arenaFX.burst(from.x, from.y, { n: 14, colors: ['#fff6c2', '#ffd966'], g: 0, min: 40, max: 140 });
    arenaFX.bolt(from, to, { dur: .5, arc: 60, size: 11, colors: ['#ff7ad9', '#ffcc00', '#2f6fd6', '#ffffff'], onHit: p => { arenaFX.burst(p.x, p.y, { n: 40, colors: ['#ff7ad9', '#ffcc00', '#2f6fd6', '#3fbf6f'], g: 300 }); arenaFX.ring(p.x, p.y, '#ff7ad9', 120, { width: 10 }); arenaFX.confetti(26, p.x); } });
    setTimeout(() => { Sound.hit(); restart(boss, 'hit'); restart($('arena'), 'quake'); popup($('bossFx'), '−1 ❤', false); burst($('bossFx')); burst($('bossFx')); }, 520);
    setTimeout(() => restart(pet, 'happy'), 900);
    if (L.bossDown) {
      setTimeout(() => {
        Sound.down(); boss.classList.add('down');
        const a = $('fxArena').getBoundingClientRect(), r = boss.getBoundingClientRect();
        arenaFX.dissolve({ x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height }, BOSS_COLORS[Math.min(e.boss, 3)]);
        arenaFX.ring(r.left - a.left + r.width / 2, r.bottom - a.top - 10, '#ffffff', 200, { flat: .3, width: 10, max: .9 });
      }, 1100);
      setTimeout(() => { const pp = arenaFX.at(pet, .55); arenaFX.spiral(pp.x, pp.y, { n: 90 }); }, 1500);
      setTimeout(() => {
        Sound.evolve();
        const rg = document.createElement('div'); rg.className = 'ring-fx'; $('petFx').appendChild(rg); setTimeout(() => rg.remove(), 1000);
        const pp = arenaFX.at(pet, .55); arenaFX.flash('#fff8d6', .55); arenaFX.ring(pp.x, pp.y, '#ffe066', 220, { width: 16, max: .8 }); arenaFX.pillar(pp.x, pp.y + 60, { n: 70, colors: ['#fff6c2', '#ffd966', '#c084fc'] });
        globalFX.confetti(L.final ? 260 : 130);
        saveCol(S.species, e.stage, L.final && S.me ? S.me.finishedAt : null);
        queueOverlay({ stage: e.stage, title: L.final ? 'Финальная эволюция!' : 'Эволюция!',
          text: L.final ? `Ваш питомец стал «${S.stageNames[e.stage]}». Все боссы побеждены!` : `Новая стадия: «${S.stageNames[e.stage]}». Питомец стал сильнее!` });
      }, 2100);
    }
  } else {
    Sound.roar();
    restart(boss, 'attack');
    const bf = arenaFX.at(boss, .45), pt = arenaFX.at(pet, .5);
    arenaFX.bolt(bf, pt, { dur: .5, arc: 30, size: 12, colors: ['#ff4d6d', '#fb7185', '#7f1d1d', '#ffffff'], onHit: p => { arenaFX.burst(p.x, p.y, { n: 36, colors: ['#ff4d6d', '#fb7185', '#ffffff'], g: 300 }); arenaFX.smoke(p.x, p.y, 10, 'rgba(40,20,40,1)'); arenaFX.ring(p.x, p.y, '#ff4d6d', 110, { width: 10 }); } });
    setTimeout(() => { Sound.miss(); restart(pet, 'hurt'); restart($('arena'), 'quake'); popup($('petFx'), L.timeout ? 'Время вышло!' : 'Промах!', true); }, 550);
  }
}
function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 1300); }
function popup(fx, txt, bad) { fx.insertAdjacentHTML('beforeend', `<div class="pop ${bad ? 'bad' : ''}">${esc(txt)}</div>`); setTimeout(() => fx.innerHTML = '', 1300); }
function burst(fx) {
  const b = document.createElement('div'); b.className = 'burst';
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = 50 + Math.random() * 30; const p = document.createElement('i'); p.style.setProperty('--x', Math.cos(a) * r + 'px'); p.style.setProperty('--y', Math.sin(a) * r + 'px'); b.appendChild(p); }
  fx.appendChild(b); setTimeout(() => b.remove(), 1000);
}

// ===================== ОТРИСОВКА =====================
const SCR = ['scrHome', 'scrLobby', 'scrBattle', 'scrFinal'];
const show = id => SCR.forEach(s => $(s).classList.toggle('hidden', s !== id));
function render() {
  if (!S) { show('scrHome'); $('roomBadge').classList.add('hidden'); renderHome(); return; }
  $('roomBadge').textContent = Local.active ? 'ОФЛАЙН' : S.code; $('roomBadge').classList.remove('hidden');
  species = S.species || species;
  if (S.state !== 'finished') renderFinal.done = false;
  if (S.state === 'lobby') renderLobby();
  else if (S.state === 'race') { if (S.me) renderBattle(); else renderLobby(); }
  else renderFinal();
}
function speciesPicker(el, onPick) {
  el.innerHTML = Object.keys(SPECIES).map(k => `<button class="sp ${k === species ? 'on' : ''}" data-k="${k}">${petSVG(k, 0, { still: true })}${SPECIES[k]}</button>`).join('');
  [...el.children].forEach(b => b.onclick = () => { Sound.click(); species = b.dataset.k; localStorage.setItem(LS.species, species); [...el.children].forEach(x => x.classList.toggle('on', x === b)); onPick && onPick(species); });
}
function renderHome() {
  speciesPicker($('speciesHome'));
  const c = getCol(), keys = Object.keys(c);
  $('collection').innerHTML = keys.length ? `Ваша коллекция (сохраняется в этом браузере):<div class="items">${keys.map(k => `<div class="it">${petSVG(k, c[k].stage, { still: true })}<div>${SPECIES[k]}</div><div class="small">${c[k].best ? 'рекорд ' + fmt(c[k].best) : 'стадия ' + (c[k].stage + 1) + ' из 5'}</div></div>`).join('')}</div>` : '';
}
let homeDemo = 0;
setInterval(() => { if (!S) { homeDemo = (homeDemo + 1) % 5; $('homePets').innerHTML = ['dragon', 'fox', 'slime'].map(k => petSVG(k, homeDemo)).join(''); } }, 1600);

function renderLobby() {
  show('scrLobby');
  $('lobbyCode').textContent = S.code;
  $('shareLink').value = `${location.origin}${location.pathname}?room=${S.code}`;
  if (!$('speciesLobby').dataset.done || $('speciesLobby').dataset.sp !== species) {
    speciesPicker($('speciesLobby'), k => sendMsg({ t: 'species', species: k }));
    $('speciesLobby').dataset.done = 1; $('speciesLobby').dataset.sp = species;
  }
  $('playerCount').textContent = `(${S.players.length})`;
  $('playersGrid').innerHTML = S.players.map(p => `<div class="pcard ${p.id === S.you ? 'me' : ''} ${p.online ? '' : 'off'}">${p.id === S.hostId ? '<span class="host">👑</span>' : ''}${petSVG(p.species, 0, { still: true })}<div class="pn">${esc(p.name)}${p.id === S.you ? ' (вы)' : ''}</div></div>`).join('');
  const host = S.hostId === S.you;
  $('hostPanel').classList.toggle('hidden', !host); $('waitPanel').classList.toggle('hidden', host);
}

function renderBattle() {
  show('scrBattle');
  const me = S.me, B = S.bosses, b = B[Math.min(me.boss, B.length - 1)];
  // путь боссов
  $('bossPath').innerHTML = B.map((x, i) => {
    const st = i < me.boss || (i === me.boss && (me.phase === 'cleared' || me.phase === 'finished')) ? 'done' : i === me.boss ? 'now' : '';
    return `${i ? `<div class="link ${i <= me.boss ? 'done' : ''}"></div>` : ''}<div class="node ${st}"><span class="dot">${st === 'done' ? '✓' : BOSS_ICON[i]}</span><span>${esc(x.name)}</span></div>`;
  }).join('') + `<div class="link ${me.phase === 'finished' ? 'done' : ''}"></div><div class="node ${me.phase === 'finished' ? 'done' : ''}"><span class="dot">👑</span><span>Легенда</span></div>`;
  $('arena').className = 'card arena b' + Math.min(me.boss, 3);
  // питомец
  $('petName').textContent = SPECIES[S.species];
  $('petStage').textContent = `Стадия ${me.stage + 1}/5 · ${S.stageNames[me.stage]}`;
  if (shownStage !== me.stage) {
    const evolve = shownStage !== null && me.stage > shownStage;
    const draw = () => { $('petSprite').innerHTML = petSVG(S.species, me.stage); if (evolve) restart($('petSprite'), 'evolve'); };
    if (evolve) setTimeout(draw, Math.max(0, animLock - Date.now() + 300)); else draw();
    shownStage = me.stage;
  }
  // босс
  const bossKey = me.boss + ':' + (me.phase === 'cleared' || me.phase === 'finished' ? 'down' : 'up');
  if (shownBoss !== bossKey) {
    const isDown = bossKey.endsWith('down');
    if (!isDown) {
      const bi = Math.min(me.boss, 3);
      $('bossSprite').innerHTML = bossSVG(bi); $('bossSprite').className = 'sprite boss enter s' + bi;
      setScene(bi);
      const bn = $('bossBanner'); bn.innerHTML = `<small>БОСС ${bi + 1} ИЗ 4</small>${esc(B[bi].name)}`; bn.classList.remove('hidden'); bn.style.animation = 'none'; void bn.offsetWidth; bn.style.animation = '';
      clearTimeout(bn.t); bn.t = setTimeout(() => bn.classList.add('hidden'), 2000);
      setTimeout(() => $('bossSprite').classList.remove('enter'), 1000);
      lastHearts = null;
    }
    else if (!shownBoss) { $('bossSprite').innerHTML = bossSVG(Math.min(me.boss, 3)); $('bossSprite').className = 'sprite boss down s' + Math.min(me.boss, 3); setScene(Math.min(me.boss, 3)); }
    shownBoss = bossKey;
  }
  $('bossName').textContent = `Босс ${Math.min(me.boss, 3) + 1}: ${b.name}`;
  const hp = me.phase === 'cleared' || me.phase === 'finished' ? 0 : me.bossHp;
  const broke = lastHearts !== null && hp < lastHearts ? hp : -1;
  $('bossHearts').innerHTML = Array.from({ length: b.hp }, (_, i) => `<span class="${i === broke ? 'breaking' : i < hp ? '' : 'lost'}">❤</span>`).join('');
  lastHearts = hp;
  // панель вопроса / сообщений
  const msg = (title, text, btn, act) => {
    $('qPanel').classList.add('hidden'); $('msgPanel').classList.remove('hidden');
    $('msgTitle').textContent = title; $('msgText').textContent = text;
    $('msgBtn').textContent = btn || ''; $('msgBtn').classList.toggle('hidden', !btn); $('msgBtn').onclick = act || null;
  };
  const fight = () => { Sound.unlock(); Sound.click(); sendMsg({ t: 'fight' }); $('msgBtn').disabled = true; setTimeout(() => $('msgBtn').disabled = false, 800); };
  // пока идёт анимация удара – оставляем на экране вопрос с подсветкой ответа
  if (['lost', 'cleared', 'finished'].includes(me.phase) && Date.now() < animLock) {
    $('msgPanel').classList.add('hidden'); $('qPanel').classList.remove('hidden');
    clearTimeout(renderBattle.t); renderBattle.t = setTimeout(render, animLock - Date.now() + 60);
  } else if (me.phase === 'question' && me.question) {
    $('msgPanel').classList.add('hidden'); $('qPanel').classList.remove('hidden');
    const key = me.boss + ':' + me.question.num;
    if (shownQ !== key) {
      shownQ = key;
      $('qExplain').classList.add('hidden');
      $('qText').textContent = me.question.text; $('qLevel').textContent = LEVELS[me.question.level];
      $('qOptions').innerHTML = me.question.options.map((o, i) => `<button class="opt" style="--i:${i}" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('');
      [...$('qOptions').children].forEach(x => x.onclick = () => answer(Number(x.dataset.i)));
    }
  } else if (me.phase === 'reveal') {
    $('msgPanel').classList.add('hidden'); $('qPanel').classList.remove('hidden');
  } else if (me.phase === 'ready') {
    $('qExplain').classList.add('hidden');
    msg(`Босс ${me.boss + 1} из 4: ${b.name}`, `Нужно ${b.hp} верных ответа подряд. Ошибка – и уровень придётся начать заново.`, 'В бой!', fight);
  } else if (me.phase === 'lost') {
    const L = me.last;
    msg('Уровень проигран', `${b.name} восстановил силы. ${L && L.timeout ? 'Время вышло.' : ''} Попробуйте ещё раз – вопросы будут другие.`, 'Повторить уровень', fight);
    if (L) { $('qExplain').textContent = 'Подсказка: ' + L.explain; $('qExplain').classList.remove('hidden'); }
  } else if (me.phase === 'cleared') {
    const nb = B[me.boss + 1];
    msg('Босс побеждён!', `Питомец эволюционировал: «${S.stageNames[me.stage]}». Следующий противник – ${nb.name}.`, 'К следующему боссу', () => { shownBoss = null; fight(); });
    $('qExplain').classList.add('hidden');
  } else if (me.phase === 'finished') {
    const place = S.board.findIndex(x => x.id === S.you) + 1;
    const left = S.board.filter(x => !x.finishedAt && x.online).length;
    msg('Все боссы побеждены!', `Время: ${fmt(me.finishedAt)} · Место: ${place}. ${left ? `Ещё в пути: ${left}.` : ''}`, null);
    $('qExplain').classList.add('hidden');
  }
  renderBoard($('boardList'), 10);
  $('endRaceBtn').classList.toggle('hidden', S.hostId !== S.you);
}
function answer(i) {
  const me = S && S.me; if (!me || me.phase !== 'question' || me.myAnswer !== null || !me.question) return;
  if (me.question.endsAt < serverNow()) return;
  Sound.click();
  if (sendMsg({ t: 'answer', num: me.question.num, choice: i })) [...$('qOptions').children].forEach((b, j) => { b.disabled = true; b.classList.toggle('picked', j === i); });
}
function renderBoard(el, limit) {
  const total = S.bosses.reduce((a, b) => a + b.hp, 0);
  let rows = S.board.map((r, i) => ({ ...r, rank: i + 1 }));
  if (limit && rows.length > limit) { const mine = rows.find(r => r.id === S.you); rows = rows.slice(0, limit); if (mine && mine.rank > limit) rows.push(mine); }
  el.innerHTML = rows.map(r => {
    const status = r.finishedAt ? `🏁 ${fmt(r.finishedAt)}` : `Босс ${r.boss + 1} · ${S.stageNames[r.stage]}${r.online ? '' : ' · не в сети'}`;
    return `<li class="${r.id === S.you ? 'me' : ''} ${r.online ? '' : 'off'}"><span class="rk">${r.rank}</span>${petSVG(r.species, r.stage, { still: true })}<div><div class="nm">${esc(r.name)}</div><div class="bar"><i style="width:${(r.finishedAt ? 1 : r.hitsDone / total) * 100}%"></i></div><div class="st">${status}</div></div></li>`;
  }).join('');
}
function renderFinal() {
  if (S.state !== 'finished') renderFinal.done = false;
  show('scrFinal');
  const me = S.me, mine = S.board.find(r => r.id === S.you);
  const place = S.board.findIndex(r => r.id === S.you) + 1;
  $('finalPet').innerHTML = petSVG(S.species, me ? me.stage : 0);
  const winner = S.board[0];
  if (me && me.finishedAt) { $('finalTitle').textContent = place === 1 ? 'Вы первые!' : `Место: ${place}`; $('finalText').textContent = `Финальная форма за ${fmt(me.finishedAt)}. Ошибок: ${me.mistakes}.`; }
  else { $('finalTitle').textContent = 'Гонка завершена'; $('finalText').textContent = me ? `Ваш питомец дошёл до стадии «${S.stageNames[me.stage]}».` + (winner && winner.finishedAt ? ` Победитель – ${winner.name}.` : '') : ''; }
  renderBoard($('finalBoard'));
  if (!renderFinal.done) { renderFinal.done = true; if (me && me.finishedAt) confetti($('finalConfetti'), 80); }
  const host = S.hostId === S.you;
  $('againBtn').classList.toggle('hidden', !host); $('againWait').classList.toggle('hidden', host);
  if (mine) saveCol(S.species, mine.stage, null);
}

// таймер и часы гонки
let lastSec = null;
function loop() {
  if (S && S.state === 'race' && S.me) {
    const me = S.me;
    if (me.phase === 'question' && me.question) {
      const left = Math.max(0, me.question.endsAt - serverNow()), sec = Math.ceil(left / 1000);
      $('timerFill').style.width = left / 100 + '%'; $('timerFill').classList.toggle('hurry', sec <= 3);
      $('qTime').textContent = sec + ' с'; $('qTime').classList.toggle('hurry', sec <= 3);
      if (sec <= 3 && sec > 0 && sec !== lastSec) Sound.tick();
      lastSec = sec;
    }
    $('raceClock').textContent = '⏱ ' + fmt(me.finishedAt || serverNow() - S.raceStart);
  }
  requestAnimationFrame(loop);
}

// ===================== ОВЕРЛЕЙ, ТОСТ =====================
function queueOverlay(o) { overlayQ.push(o); if (!overlayOpen) nextOverlay(); }
function nextOverlay() {
  const o = overlayQ.shift(); if (!o) { overlayOpen = false; $('overlay').classList.add('hidden'); return; }
  overlayOpen = true; $('ovPet').innerHTML = petSVG(S ? S.species : species, o.stage); $('ovTitle').textContent = o.title; $('ovText').textContent = o.text;
  confetti($('confetti'), 50);
  $('overlay').classList.remove('hidden'); clearTimeout(nextOverlay.t); nextOverlay.t = setTimeout(nextOverlay, 6000);
}
$('ovBtn').onclick = () => { Sound.click(); nextOverlay(); };
function toast(t, ms = 3000) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), ms); }
function busy(b) { ['soloBtn', 'createBtn', 'joinBtn'].forEach(id => $(id).disabled = b); }


// ===================== ОФЛАЙН-РЕЖИМ «ИГРАТЬ ОДНОМУ» =====================
// Повторяет логику сервера для одного игрока, когда сервер недоступен
// (игра открыта двойным щелчком по index.html или на статическом хостинге).
const Local = (() => {
  const Q_TIME = 10000, REVEAL = 2600;
  const BOSSES = [
    { key: 'golem', name: 'Таможенный голем', hp: 2, levels: [1] },
    { key: 'octopus', name: 'Долговой спрут', hp: 2, levels: [1, 2] },
    { key: 'storm', name: 'Шторм раздора', hp: 3, levels: [2] },
    { key: 'dragon', name: 'Дракон хаоса', hp: 3, levels: [3] }];
  const STAGES = ['Малыш', 'Юный', 'Сильный', 'Элитный', 'Легендарный'];
  let QS = null, g = null, timer = null;
  const L = { active: false };
  const loadQuestions = () => new Promise((res, rej) => {
    if (window.PET_QUESTIONS) return res(window.PET_QUESTIONS);
    const sc = document.createElement('script'); sc.src = 'questions.js';
    sc.onload = () => window.PET_QUESTIONS ? res(window.PET_QUESTIONS) : rej(); sc.onerror = rej;
    document.head.appendChild(sc);
  });
  const Qid = id => QS.find(q => q.id === id);
  const newRun = () => ({ boss: 0, bossHp: BOSSES[0].hp, stage: 0, phase: 'ready', solved: new Set(), q: null, last: null, attempts: 0, mistakes: 0, finishedAt: null, hits: 0 });
  function snap() {
    const r = g.run, me = { boss: r.boss, bossHp: r.bossHp, stage: r.stage, phase: r.phase, finishedAt: r.finishedAt, mistakes: r.mistakes, attempts: r.attempts };
    if (r.phase === 'question' && r.q) { const q = Qid(r.q.qid); me.question = { text: q.text, options: q.options, level: q.level, endsAt: r.q.endsAt, num: r.q.num }; me.myAnswer = r.q.choice; }
    if (r.last && r.phase !== 'question' && r.phase !== 'ready') me.last = r.last;
    const row = { id: 'me', name: g.name, species: g.species, online: true, boss: r.boss, bossHp: r.bossHp, stage: r.stage, phase: r.phase, finishedAt: r.finishedAt, mistakes: r.mistakes, hitsDone: r.hits };
    onMsg({ t: 'state', serverNow: Date.now(), code: 'СОЛО', state: g.state, hostId: 'me', you: 'me', players: [{ id: 'me', name: g.name, species: g.species, online: true }],
      me, raceStart: g.raceStart, board: [row], bosses: BOSSES.map(b => ({ key: b.key, name: b.name, hp: b.hp })), stageNames: STAGES, species: g.species });
  }
  function choose(r) {
    const pool = QS.filter(q => BOSSES[r.boss].levels.includes(q.level));
    const notLast = q => !r.last || q.id !== r.last.qid;
    const fresh = pool.filter(q => !r.solved.has(q.id) && notLast(q)), any = pool.filter(notLast);
    const from = fresh.length ? fresh : any.length ? any : pool;
    return from[Math.floor(Math.random() * from.length)].id;
  }
  function ask() {
    const r = g.run; r.phase = 'question';
    r.q = { qid: choose(r), endsAt: Date.now() + Q_TIME, choice: null, num: (r.q ? r.q.num : 0) + 1 };
    clearTimeout(timer); timer = setTimeout(() => resolve(null), Q_TIME + 250);
    snap();
  }
  function resolve(choice) {
    const r = g.run; if (r.phase !== 'question') return;
    clearTimeout(timer);
    const q = Qid(r.q.qid), ok = choice === q.correct;
    r.last = { qid: q.id, choice, correct: q.correct, ok, timeout: choice === null, explain: q.explain };
    if (ok) {
      r.solved.add(q.id); r.hits++; r.bossHp--;
      if (r.bossHp <= 0) {
        r.stage = Math.min(4, r.stage + 1); r.last.bossDown = true; r.last.newStage = r.stage;
        if (r.boss === BOSSES.length - 1) { r.phase = 'finished'; r.finishedAt = Date.now() - g.raceStart; r.last.final = true; }
        else r.phase = 'cleared';
      } else { r.phase = 'reveal'; timer = setTimeout(() => { if (r.phase === 'reveal') ask(); }, REVEAL); }
    } else { r.mistakes++; r.hits -= BOSSES[r.boss].hp - r.bossHp; r.bossHp = BOSSES[r.boss].hp; r.phase = 'lost'; }
    onMsg({ t: 'event', kind: 'result', last: r.last, phase: r.phase, stage: r.stage, boss: r.boss });
    snap();
    if (r.phase === 'finished') setTimeout(() => { if (L.active && g.run === r) { g.state = 'finished'; snap(); } }, 4500);
  }
  function newRace() { g.state = 'race'; g.raceStart = Date.now(); g.run = newRun(); onMsg({ t: 'event', kind: 'raceStart' }); snap(); }
  L.start = async (name, sp) => {
    try { QS = await loadQuestions(); }
    catch { toast('Не удалось загрузить вопросы (файл questions.js). Откройте игру из папки PetEvolution целиком.', 6000); return; }
    L.active = true; g = { name, species: sp, state: 'race', raceStart: 0, run: null };
    shownStage = null; shownBoss = null; shownQ = null;
    toast('Сервер не найден – играем офлайн, прямо в браузере', 3500);
    newRace();
  };
  L.stop = () => { clearTimeout(timer); L.active = false; g = null; if (!FILE_MODE && !online()) connect(); };
  L.handle = m => {
    if (!g) return;
    const r = g.run;
    if (m.t === 'fight' && g.state === 'race') {
      if (r.phase === 'ready' || r.phase === 'lost') { r.attempts++; ask(); }
      else if (r.phase === 'cleared') { r.boss++; r.bossHp = BOSSES[r.boss].hp; r.attempts++; ask(); }
    } else if (m.t === 'answer') {
      if (r.phase !== 'question' || !r.q || m.num !== r.q.num || r.q.choice !== null || Date.now() > r.q.endsAt + 300) return;
      r.q.choice = m.choice; resolve(m.choice);
    } else if (m.t === 'toLobby' || m.t === 'start') { shownStage = null; shownBoss = null; shownQ = null; newRace(); }
    else if (m.t === 'endRace') { clearTimeout(timer); g.state = 'finished'; snap(); }
    else if (m.t === 'species') { g.species = m.species; snap(); }
  };
  return L;
})();

// ===================== ЭФФЕКТЫ (canvas) =====================
const arenaFX = FX.create($('fxArena')), globalFX = FX.create($('fxGlobal'));
const AMB = [['snow', ['#fffaf0', '#ffe8a3', '#ffffff']], ['bubbles', ['rgba(255,255,255,.95)']], ['rain', ['rgba(70,80,130,.75)']], ['embers', ['#ff7b39', '#ffcc00', '#ff4d4d']]];
const BOSS_COLORS = [['#d1d5db', '#9ca3af', '#f43f5e'], ['#c4b5fd', '#8b5cf6', '#facc15'], ['#94a3b8', '#fde047', '#e2e8f0'], ['#ef4444', '#f97316', '#fde047']];

// ===================== КНОПКИ =====================
function nameOrWarn() { const n = $('nameInput').value.trim(); if (!n) { toast('Введите имя'); $('nameInput').focus(); return null; } localStorage.setItem(LS.name, n); return n; }
const NEED_SERVER = 'Комнаты для нескольких игроков работают только через сервер игры: запустите npm start или откройте ссылку на хостинге (см. README). Режим «Играть одному» работает и без сервера.';
function go(msg) {
  Sound.unlock(); Sound.click();
  if (!online()) { toast(NEED_SERVER, 6000); return; }
  localStorage.removeItem(LS.session); busy(true); sendMsg(msg);
  setTimeout(() => busy(false), 6000);   // кнопки не остаются заблокированными
}
$('soloBtn').onclick = () => {
  const n = nameOrWarn(); if (!n) return;
  Sound.unlock(); Sound.click();
  if (online()) { localStorage.removeItem(LS.session); busy(true); sendMsg({ t: 'create', name: n, species, solo: true }); setTimeout(() => busy(false), 6000); }
  else Local.start(n, species);   // нет сервера – играем прямо в браузере
};
$('createBtn').onclick = () => { const n = nameOrWarn(); if (n) go({ t: 'create', name: n, species }); };
$('joinBtn').onclick = () => { const n = nameOrWarn(); if (!n) return; const code = $('codeInput').value.trim().toUpperCase(); if (code.length !== 4) return toast('Код комнаты – 4 символа'); go({ t: 'join', code, name: n, species }); };
$('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinBtn').click(); });
$('copyBtn').onclick = async () => { try { await navigator.clipboard.writeText($('shareLink').value); toast('Ссылка скопирована'); } catch { $('shareLink').select(); toast('Скопируйте ссылку вручную'); } };
$('startBtn').onclick = () => { Sound.unlock(); sendMsg({ t: 'start' }); };
$('endRaceBtn').onclick = () => { if (confirmEnd()) sendMsg({ t: 'endRace' }); };
function confirmEnd() { const b = $('endRaceBtn'); if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'Завершить гонку для всех'; return true; } b.dataset.armed = 1; b.textContent = 'Нажмите ещё раз для подтверждения'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Завершить гонку для всех'; }, 3000); return false; }
$('againBtn').onclick = () => { Sound.click(); shownStage = null; shownBoss = null; shownQ = null; sendMsg({ t: 'toLobby' }); };
const leave = () => { if (Local.active) Local.stop(); else { sendMsg({ t: 'leave' }); localStorage.removeItem(LS.session); } S = null; shownStage = null; shownBoss = null; shownQ = null; history.replaceState(null, '', location.pathname); render(); };
$('leaveBtn').onclick = leave; $('homeBtn').onclick = leave;
$('soundBtn').onclick = () => { $('soundBtn').textContent = Sound.toggle() ? '🔊' : '🔇'; };
$('soundBtn').textContent = Sound.on ? '🔊' : '🔇';
document.addEventListener('keydown', e => {
  if (document.activeElement.tagName === 'INPUT') return;
  const i = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
  if (i >= 0) answer(i);
  if (e.key === 'Enter' && !$('msgPanel').classList.contains('hidden') && !$('msgBtn').classList.contains('hidden') && S && S.state === 'race') $('msgBtn').click();
});

// ===================== СТАРТ =====================
$('ring').innerHTML = Array.from({ length: 12 }, (_, i) => `<span style="transform: rotate(${i * 30}deg) translateY(-180px) rotate(${-i * 30}deg) translate(-50%,-50%)">★</span>`).join('');
$('nameInput').value = localStorage.getItem(LS.name) || '';
const r = new URLSearchParams(location.search).get('room'); if (r) $('codeInput').value = r.toUpperCase().slice(0, 4);
$('homePets').innerHTML = ['dragon', 'fox', 'slime'].map(k => petSVG(k, 0)).join('');
window.PE_petSVG = petSVG; window.PE_bossSVG = bossSVG; // для галереи и отладки
render(); connect(); requestAnimationFrame(loop);
})();
