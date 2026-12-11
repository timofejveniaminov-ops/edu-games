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
  dragon: { main: '#4ade80', dark: '#15803d', belly: '#fef9c3', acc: '#facc15' },
  fox: { main: '#fb923c', dark: '#c2410c', belly: '#fff7ed', acc: '#fde68a' },
  slime: { main: '#60a5fa', dark: '#1d4ed8', belly: '#dbeafe', acc: '#f0abfc' }
};
function petSVG(sp, stage, opts = {}) {
  const id = 'p' + (++uid), s = Math.max(0, Math.min(4, stage | 0)), c = PAL[sp] || PAL.dragon;
  const k = [0.58, 0.7, 0.82, 0.92, 1][s];
  const slime = sp === 'slime';
  const fy = slime ? 142 : 98;  // уровень глаз
  let g = `<svg viewBox="0 0 200 200" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${SPECIES[sp]}, стадия ${s + 1}">
  <defs>
    <radialGradient id="${id}a"><stop offset="0" stop-color="${s >= 4 ? '#ffd54f' : '#c084fc'}" stop-opacity=".8"/><stop offset="1" stop-color="${s >= 4 ? '#ffd54f' : '#c084fc'}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c2"/><stop offset=".5" stop-color="#ffcc00"/><stop offset="1" stop-color="#d97706"/></linearGradient>
    <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7c2" stop-opacity=".95"/><stop offset="1" stop-color="#ffb300" stop-opacity=".55"/></linearGradient>
    <radialGradient id="${id}b" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".45" stop-color="${c.main}" stop-opacity="1"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="194" rx="${48 * k + 6}" ry="6" fill="rgba(0,0,30,.45)"/>
  <g transform="translate(100 192) scale(${k}) translate(-100 -192)"><g class="${opts.still ? '' : 'idle'}">`;
  if (s >= 3) g += `<circle class="aura" cx="100" cy="125" r="98" fill="url(#${id}a)"/>`;
  // легендарные крылья
  if (s >= 4) g += `<path class="wing l" d="M70 130 C30 90 0 100 -6 50 C20 70 30 58 40 70 C34 46 44 30 58 18 C60 52 70 84 84 118Z" fill="url(#${id}w)" stroke="#f59e0b" stroke-width="2"/>
    <path class="wing r" d="M130 130 C170 90 200 100 206 50 C180 70 170 58 160 70 C166 46 156 30 142 18 C140 52 130 84 116 118Z" fill="url(#${id}w)" stroke="#f59e0b" stroke-width="2"/>`;
  // крылья дракона растут со стадией
  if (sp === 'dragon' && s >= 1) {
    const w = 14 + s * 9;
    g += `<path class="wing l" d="M72 130 L${72 - w} ${118 - w} L${70 - w * .6} ${132 - w * .2} L${72 - w * .9} ${138} Z" fill="${c.dark}" stroke="${c.dark}" stroke-linejoin="round"/>
      <path class="wing r" d="M128 130 L${128 + w} ${118 - w} L${130 + w * .6} ${132 - w * .2} L${128 + w * .9} ${138} Z" fill="${c.dark}" stroke="${c.dark}" stroke-linejoin="round"/>`;
  }
  // хвосты
  if (sp === 'dragon') g += `<path d="M66 168 C40 172 30 160 18 150 C26 168 40 186 70 182Z" fill="${c.main}" stroke="${c.dark}" stroke-width="2"/><path d="M18 150 L12 140 L26 148Z" fill="${s >= 3 ? '#a5f3fc' : c.acc}"/>`;
  if (sp === 'fox') {
    const n = [1, 1, 2, 3, 5][s];
    for (let i = 0; i < n; i++) {
      const a = -30 - (n === 1 ? 0 : (i - (n - 1) / 2) * 22);
      g += `<g transform="rotate(${a} 72 168)"><ellipse cx="38" cy="168" rx="36" ry="15" fill="${c.main}" stroke="${c.dark}" stroke-width="2"/><ellipse cx="10" cy="168" rx="11" ry="10" fill="${s >= 3 ? '#fef08a' : '#fff'}"/></g>`;
    }
  }
  // тело
  if (slime) {
    g += `<path d="M100 62 C132 96 154 122 154 152 C154 182 130 194 100 194 C70 194 46 182 46 152 C46 122 68 96 100 62Z" fill="url(#${id}b)" stroke="${c.dark}" stroke-width="2.5"/>
      <ellipse cx="80" cy="118" rx="9" ry="14" fill="#fff" opacity=".5"/>`;
  } else {
    g += `<ellipse cx="100" cy="152" rx="42" ry="36" fill="${c.main}" stroke="${c.dark}" stroke-width="2.5"/><ellipse cx="100" cy="160" rx="26" ry="23" fill="${c.belly}"/>
      <ellipse cx="80" cy="187" rx="13" ry="7" fill="${c.dark}"/><ellipse cx="120" cy="187" rx="13" ry="7" fill="${c.dark}"/>`;
  }
  // рога, уши, росток
  if (sp === 'dragon') {
    const h = 10 + s * 5, hc = s >= 3 ? '#a5f3fc' : c.acc;
    g += `<path d="M78 72 Q70 ${62 - h} ${66 - s} ${58 - h} Q80 ${66 - h / 2} 88 66Z" fill="${hc}" stroke="#a16207" stroke-width="1.5"/><path d="M122 72 Q130 ${62 - h} ${134 + s} ${58 - h} Q120 ${66 - h / 2} 112 66Z" fill="${hc}" stroke="#a16207" stroke-width="1.5"/>`;
  }
  if (sp === 'fox') {
    const e = 26 + s * 3;
    g += `<path d="M66 82 L${58 - s} ${78 - e} L92 66Z" fill="${c.main}" stroke="${c.dark}" stroke-width="2"/><path d="M70 76 L${63 - s} ${84 - e} L86 68Z" fill="#fda4af"/>
      <path d="M134 82 L${142 + s} ${78 - e} L108 66Z" fill="${c.main}" stroke="${c.dark}" stroke-width="2"/><path d="M130 76 L${137 + s} ${84 - e} L114 68Z" fill="#fda4af"/>`;
  }
  if (!slime) g += `<circle cx="100" cy="100" r="40" fill="${c.main}" stroke="${c.dark}" stroke-width="2.5"/>`;
  if (sp === 'fox') g += `<ellipse cx="100" cy="116" rx="25" ry="16" fill="${c.belly}"/><ellipse cx="100" cy="108" rx="5" ry="4" fill="#1f2937"/>`;
  if (sp === 'dragon') g += `<ellipse cx="100" cy="116" rx="20" ry="12" fill="${c.belly}" opacity=".9"/><circle cx="94" cy="113" r="2" fill="${c.dark}"/><circle cx="106" cy="113" r="2" fill="${c.dark}"/>`;
  if (slime) g += s === 0 ? `<path d="M100 64 C96 48 104 44 110 40 C108 50 106 56 100 64Z" fill="#4ade80"/>` : `<path d="M100 64 L100 ${48 - s * 3}" stroke="${c.dark}" stroke-width="3"/><circle cx="100" cy="${44 - s * 3}" r="${5 + s}" fill="${c.acc}"/>`;
  // лицо
  g += `<g class="blink"><ellipse cx="85" cy="${fy}" rx="7.5" ry="9.5" fill="#1f2937"/><ellipse cx="115" cy="${fy}" rx="7.5" ry="9.5" fill="#1f2937"/>
    <circle cx="87.5" cy="${fy - 3.5}" r="3" fill="#fff"/><circle cx="117.5" cy="${fy - 3.5}" r="3" fill="#fff"/></g>
    <ellipse cx="72" cy="${fy + 12}" rx="7" ry="4" fill="#fb7185" opacity=".55"/><ellipse cx="128" cy="${fy + 12}" rx="7" ry="4" fill="#fb7185" opacity=".55"/>`;
  const my = sp === 'fox' ? fy + 23 : fy + 16;
  g += `<path d="M92 ${my} Q100 ${my + 7} 108 ${my}" stroke="#7c2d12" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  if (sp === 'dragon') g += `<path d="M103 ${my + 2} L106 ${my + 7} L108 ${my + 1}Z" fill="#fff"/>`;
  // стадия 2+: звезда на лбу
  const sy = slime ? 118 : 74;
  if (s >= 1) g += `<path d="M100 ${sy - 7} L102.4 ${sy - 2} L108 ${sy - 1.5} L103.8 ${sy + 2} L105 ${sy + 7.5} L100 ${sy + 4.5} L95 ${sy + 7.5} L96.2 ${sy + 2} L92 ${sy - 1.5} L97.6 ${sy - 2}Z" fill="url(#${id}g)" stroke="#b45309" stroke-width=".8"/>`;
  // стадия 3+: синий шарф со звёздами
  const scy = slime ? 168 : 134;
  if (s >= 2) {
    g += `<path d="M${slime ? 52 : 66} ${scy} Q100 ${scy + 14} ${slime ? 148 : 134} ${scy} L${slime ? 150 : 136} ${scy + 9} Q100 ${scy + 24} ${slime ? 50 : 64} ${scy + 9}Z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.5"/>`;
    for (const x of [78, 100, 122]) g += `<circle cx="${x}" cy="${scy + 10 + (x === 100 ? 4 : 1)}" r="2.2" fill="#ffcc00"/>`;
  }
  if (s >= 3) g += `<path d="M100 ${scy + 16} L107 ${scy + 24} L100 ${scy + 34} L93 ${scy + 24}Z" fill="#f0abfc" stroke="#a21caf" stroke-width="1.5"/>`;
  // финал: корона
  if (s >= 4) {
    const cy = slime ? 72 : 54;
    g += `<path d="M76 ${cy + 8} L80 ${cy - 14} L90 ${cy - 2} L100 ${cy - 20} L110 ${cy - 2} L120 ${cy - 14} L124 ${cy + 8}Z" fill="url(#${id}g)" stroke="#92400e" stroke-width="1.5"/>
      <circle cx="100" cy="${cy - 6}" r="3.5" fill="#ef4444"/><circle cx="86" cy="${cy}" r="2.5" fill="#3b82f6"/><circle cx="114" cy="${cy}" r="2.5" fill="#22c55e"/>`;
  }
  if (s >= 3) g += `<g fill="${s >= 4 ? '#ffe066' : '#e9d5ff'}"><circle class="spark" cx="30" cy="80" r="3"/><circle class="spark" cx="170" cy="70" r="2.5"/><circle class="spark" cx="40" cy="150" r="2.5"/><circle class="spark" cx="166" cy="150" r="3"/><circle class="spark" cx="100" cy="24" r="2.5"/></g>`;
  g += `</g></g></svg>`;
  return g;
}

// ===================== БОССЫ =====================
function bossSVG(i) {
  const id = 'b' + (++uid);
  const head = `<svg viewBox="0 0 220 220" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Босс">`;
  if (i === 0) return head + `<ellipse cx="110" cy="212" rx="80" ry="7" fill="rgba(0,0,30,.45)"/><g class="idle">
    <rect x="68" y="160" width="32" height="48" rx="6" fill="#6b7280" stroke="#374151" stroke-width="3"/><rect x="120" y="160" width="32" height="48" rx="6" fill="#6b7280" stroke="#374151" stroke-width="3"/>
    <rect x="22" y="92" width="30" height="66" rx="12" fill="#8b95a5" stroke="#374151" stroke-width="3"/><rect x="168" y="92" width="30" height="66" rx="12" fill="#8b95a5" stroke="#374151" stroke-width="3"/>
    <rect x="48" y="82" width="124" height="92" rx="16" fill="#9ca3af" stroke="#374151" stroke-width="3"/>
    <path d="M70 100 L84 118 L78 132 M150 96 L140 112 M120 150 L132 162" stroke="#4b5563" stroke-width="3" fill="none"/>
    <rect x="74" y="34" width="72" height="56" rx="14" fill="#a8b0bd" stroke="#374151" stroke-width="3"/>
    <rect x="70" y="30" width="80" height="12" rx="4" fill="#1e3a8a"/><rect x="96" y="22" width="28" height="12" rx="3" fill="#1e3a8a"/><circle cx="110" cy="36" r="4" fill="#ffcc00"/>
    <g class="blink"><rect x="86" y="58" width="18" height="7" rx="3" fill="#f43f5e"/><rect x="116" y="58" width="18" height="7" rx="3" fill="#f43f5e"/></g>
    <path d="M92 76 L128 76" stroke="#374151" stroke-width="4" stroke-linecap="round"/>
    <polygon points="96,104 124,104 136,116 136,140 124,152 96,152 84,140 84,116" fill="#dc2626" stroke="#fff" stroke-width="3"/>
    <text x="110" y="133" font-size="13" font-weight="900" text-anchor="middle" fill="#fff" font-family="Arial">СТОП</text>
    <g transform="rotate(-6 110 168)"><rect x="4" y="162" width="212" height="13" rx="6" fill="#fff" stroke="#374151" stroke-width="2"/>
    ${[14, 50, 86, 122, 158, 194].map(x => `<rect x="${x}" y="163" width="18" height="11" fill="#ef4444"/>`).join('')}</g></g></svg>`;
  if (i === 1) return head + `<ellipse cx="110" cy="212" rx="85" ry="7" fill="rgba(0,0,30,.45)"/>
    <g>${[40, 68, 96, 124, 152, 180].map((x, k) => `<path class="tent" d="M${x} 130 C${x - 14} 160 ${x + 16} 178 ${x - 4} 206 C${x + 10} 204 ${x + 20} 180 ${x + 12} 132Z" fill="${k % 2 ? '#7c3aed' : '#6d28d9'}"/>`).join('')}</g>
    <g class="idle"><ellipse cx="110" cy="92" rx="78" ry="66" fill="url(#${id}o)" stroke="#4c1d95" stroke-width="3"/>
    <defs><radialGradient id="${id}o" cx=".35" cy=".3"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#6d28d9"/></radialGradient></defs>
    <circle cx="66" cy="62" r="8" fill="#a78bfa"/><circle cx="150" cy="50" r="6" fill="#a78bfa"/><circle cx="160" cy="88" r="9" fill="#a78bfa"/>
    <g class="blink"><ellipse cx="84" cy="98" rx="17" ry="19" fill="#fff"/><ellipse cx="136" cy="98" rx="17" ry="19" fill="#fff"/>
    <text x="84" y="107" font-size="24" font-weight="900" text-anchor="middle" fill="#ca8a04" font-family="Arial">€</text><text x="136" y="107" font-size="24" font-weight="900" text-anchor="middle" fill="#ca8a04" font-family="Arial">€</text></g>
    <path d="M64 74 L100 86 M156 74 L120 86" stroke="#2e1065" stroke-width="6" stroke-linecap="round"/>
    <path d="M92 134 Q110 122 128 134" stroke="#2e1065" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    ${[[24, 40], [196, 30], [14, 120], [204, 116]].map(([x, y]) => `<g class="float"><circle cx="${x}" cy="${y}" r="12" fill="#facc15" stroke="#a16207" stroke-width="2"/><text x="${x}" y="${y + 5}" font-size="13" font-weight="900" text-anchor="middle" fill="#a16207" font-family="Arial">€</text></g>`).join('')}</svg>`;
  if (i === 2) return head + `<ellipse cx="110" cy="212" rx="80" ry="7" fill="rgba(0,0,30,.45)"/>
    <g stroke="#93c5fd" stroke-width="3" stroke-linecap="round" opacity=".7">${[50, 80, 110, 140, 170].map((x, k) => `<line x1="${x}" y1="${150 + (k % 2) * 10}" x2="${x - 8}" y2="${172 + (k % 2) * 10}"/>`).join('')}</g>
    <polygon class="bolt" points="70,132 52,176 68,174 56,210 92,162 74,164 86,132" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>
    <polygon class="bolt" points="150,132 132,180 150,176 140,212 176,160 158,162 168,132" fill="#fde047" stroke="#ca8a04" stroke-width="2"/>
    <g class="float"><circle cx="60" cy="100" r="44" fill="#475569"/><circle cx="110" cy="78" r="58" fill="#334155"/><circle cx="162" cy="100" r="44" fill="#475569"/>
    <rect x="30" y="100" width="164" height="44" rx="22" fill="#3b4a60"/>
    <g class="blink"><path d="M78 94 L104 100 L100 112 L76 106Z" fill="#fff"/><path d="M142 94 L116 100 L120 112 L144 106Z" fill="#fff"/></g>
    <circle cx="94" cy="104" r="4" fill="#0f172a"/><circle cx="126" cy="104" r="4" fill="#0f172a"/>
    <path d="M86 128 L96 122 L104 130 L112 122 L120 130 L128 122 L136 128" stroke="#e2e8f0" stroke-width="4" fill="none" stroke-linejoin="round"/></g></svg>`;
  return head + `<defs><linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#7f1d1d"/></linearGradient>
    <radialGradient id="${id}f"><stop offset="0" stop-color="#fff7c2"/><stop offset=".5" stop-color="#fb923c"/><stop offset="1" stop-color="#dc2626" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="110" cy="212" rx="90" ry="8" fill="rgba(0,0,30,.5)"/>
    <path class="wing l" d="M86 120 C40 70 10 80 0 30 C20 48 30 40 40 52 C36 30 48 16 60 8 C66 40 80 70 100 104Z" fill="#450a0a" stroke="#7f1d1d" stroke-width="3"/>
    <path class="wing r" d="M134 120 C180 70 210 80 220 30 C200 48 190 40 180 52 C184 30 172 16 160 8 C154 40 140 70 120 104Z" fill="#450a0a" stroke="#7f1d1d" stroke-width="3"/>
    <g class="idle"><path d="M70 210 C60 160 70 130 110 120 C150 130 160 160 150 210Z" fill="url(#${id}d)" stroke="#450a0a" stroke-width="3"/>
    <path d="M90 200 C92 170 100 150 110 146 C120 150 128 170 130 200Z" fill="#fca5a5" opacity=".5"/>
    <path d="M72 60 L56 18 L86 50Z" fill="#fde68a" stroke="#92400e" stroke-width="2"/><path d="M148 60 L164 18 L134 50Z" fill="#fde68a" stroke="#92400e" stroke-width="2"/>
    <path d="M60 70 C60 40 160 40 160 70 L166 110 C150 140 70 140 54 110Z" fill="url(#${id}d)" stroke="#450a0a" stroke-width="3"/>
    <g class="blink"><path d="M74 78 L100 86 L96 96 L74 90Z" fill="#fde047"/><path d="M146 78 L120 86 L124 96 L146 90Z" fill="#fde047"/></g>
    <circle cx="90" cy="88" r="3" fill="#7f1d1d"/><circle cx="130" cy="88" r="3" fill="#7f1d1d"/>
    <path d="M76 116 C96 126 124 126 144 116 L140 106 C120 114 100 114 80 106Z" fill="#450a0a"/>
    ${[86, 98, 110, 122, 134].map(x => `<path d="M${x - 4} 110 L${x} 120 L${x + 4} 110Z" fill="#fff"/>`).join('')}
    <circle cx="100" cy="104" r="3" fill="#450a0a"/><circle cx="120" cy="104" r="3" fill="#450a0a"/></g>
    <circle class="aura" cx="110" cy="150" r="22" fill="url(#${id}f)" opacity=".8"/></svg>`;
}

// ===================== ПЕЙЗАЖИ АРЕН =====================
let lastHearts = null, sceneShown = -1;
function sceneSVG(i) {
  const W = 'viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg"';
  if (i === 0) return `<svg ${W}><path d="M0 210 L90 120 L170 190 L260 90 L360 200 L450 110 L560 210 L650 130 L800 220 V300 H0Z" fill="#33426e" opacity=".7"/>
    <path d="M250 90 L272 112 L228 112Z M440 110 L462 132 L418 132Z" fill="#e2e8f0" opacity=".5"/>
    <path d="M0 250 Q200 225 400 245 T800 240 V300 H0Z" fill="#1f2a4f"/>
    <g opacity=".85">${[130, 670].map(x => `<rect x="${x}" y="186" width="8" height="64" fill="#cbd5e1"/>${[0, 1, 2, 3].map(k => `<rect x="${x}" y="${190 + k * 16}" width="8" height="8" fill="#ef4444"/>`).join('')}<path d="M${x + 8} 190 L${x + 40} 198 L${x + 8} 206Z" fill="#1d4ed8"/><circle cx="${x + 20}" cy="198" r="2" fill="#ffcc00"/>`).join('')}</g></svg>`;
  if (i === 1) return `<svg ${W}><defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c4a6e" stop-opacity=".2"/><stop offset="1" stop-color="#082f49" stop-opacity=".8"/></linearGradient></defs>
    <rect width="800" height="300" fill="url(#sea)"/>
    ${[60, 120, 600, 700, 740].map((x, k) => `<path d="M${x} 300 C${x - 20} 250 ${x + 20} 230 ${x} 180 C${x + 25} 220 ${x + 10} 260 ${x + 14} 300Z" fill="${k % 2 ? '#047857' : '#065f46'}" opacity=".8"><animateTransform attributeName="transform" type="rotate" values="-3 ${x} 300;3 ${x} 300;-3 ${x} 300" dur="${3 + k * .4}s" repeatCount="indefinite"/></path>`).join('')}
    <path d="M0 262 Q200 245 400 262 T800 255 V300 H0Z" fill="#a16207" opacity=".55"/>
    ${[200, 480, 560].map(x => `<ellipse cx="${x}" cy="268" rx="9" ry="5" fill="#fbbf24" opacity=".8"/>`).join('')}</svg>`;
  if (i === 2) return `<svg ${W}><path d="M0 230 Q120 170 240 220 T480 200 T800 215 V300 H0Z" fill="#1e293b" opacity=".9"/>
    <path d="M0 262 Q200 240 400 260 T800 250 V300 H0Z" fill="#0f172a"/>
    <path d="M610 0 L590 60 L606 58 L585 120 L630 50 L612 52 L628 0Z" fill="#fde047" opacity="0"><animate attributeName="opacity" values="0;0;1;0;0;.8;0" dur="5s" repeatCount="indefinite"/></path>
    <path d="M150 0 L135 45 L148 44 L130 95 L168 38 L154 40 L166 0Z" fill="#fde047" opacity="0"><animate attributeName="opacity" values="0;0;0;0;1;0;0" dur="6.5s" repeatCount="indefinite"/></path></svg>`;
  return `<svg ${W}><defs><radialGradient id="lava" cx=".5" cy="1" r=".8"><stop offset="0" stop-color="#f97316" stop-opacity=".55"/><stop offset="1" stop-color="#7f1d1d" stop-opacity="0"/></radialGradient></defs>
    <rect width="800" height="300" fill="url(#lava)"/>
    <path d="M430 250 L520 110 L548 110 L640 250Z" fill="#3b0a0a" opacity=".9"/><path d="M520 110 L548 110 L560 128 L534 120 L508 128Z" fill="#f97316"><animate attributeName="opacity" values=".6;1;.6" dur="1.4s" repeatCount="indefinite"/></path>
    <path d="M0 240 L120 170 L220 230 L330 180 L430 250 V300 H0Z" fill="#2a0a12" opacity=".9"/>
    <path d="M0 268 Q200 250 400 266 T800 258 V300 H0Z" fill="#1a0508"/>
    <path d="M90 280 Q160 270 230 282 M520 276 Q600 266 700 280" stroke="#f97316" stroke-width="4" fill="none" opacity=".8"><animate attributeName="opacity" values=".4;1;.4" dur="2s" repeatCount="indefinite"/></path></svg>`;
}
function setScene(i) {
  if (sceneShown === i) return; sceneShown = i;
  $('scenery').innerHTML = sceneSVG(i);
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
    const orb = document.createElement('div'); orb.className = 'orb'; orb.style.setProperty('--dx', Math.max(120, dx) + 'px'); $('arena').appendChild(orb);
    setTimeout(() => { orb.remove(); Sound.hit(); restart(boss, 'hit'); restart($('arena'), 'quake'); popup($('bossFx'), '−1 ❤', false); burst($('bossFx')); burst($('bossFx')); }, 520);
    setTimeout(() => restart(pet, 'happy'), 900);
    if (L.bossDown) {
      setTimeout(() => { Sound.down(); boss.classList.add('down'); }, 1100);
      setTimeout(() => {
        Sound.evolve();
        const rg = document.createElement('div'); rg.className = 'ring-fx'; $('petFx').appendChild(rg); setTimeout(() => rg.remove(), 1000);
        saveCol(S.species, e.stage, L.final && S.me ? S.me.finishedAt : null);
        queueOverlay({ stage: e.stage, title: L.final ? 'Финальная эволюция!' : 'Эволюция!',
          text: L.final ? `Ваш питомец стал «${S.stageNames[e.stage]}». Все боссы побеждены!` : `Новая стадия: «${S.stageNames[e.stage]}». Питомец стал сильнее!` });
      }, 2100);
    }
  } else {
    Sound.roar();
    restart(boss, 'attack');
    const w = document.createElement('div'); w.className = 'wave'; w.style.setProperty('--dx', Math.max(120, dx) + 'px'); $('arena').appendChild(w);
    setTimeout(() => { w.remove(); Sound.miss(); restart(pet, 'hurt'); restart($('arena'), 'quake'); popup($('petFx'), L.timeout ? 'Время вышло!' : 'Промах!', true); }, 550);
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
