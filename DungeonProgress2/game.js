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
function heroSVG(stage, hue = 190, opts = {}) {
  const id = 'n' + (++gid);
  const s = Math.max(0, Math.min(5, stage | 0));
  const still = opts.still;
  const C = `hsl(${hue},100%,62%)`;               // неоновый цвет игрока
  const CL = `hsl(${hue},100%,82%)`;
  const A = s >= 5 ? '#ff4fd8' : s >= 4 ? '#ffd23f' : s >= 3 ? '#7df9ff' : C;  // акцент ступени
  const DK = '#0b0a18', DK2 = '#15132b';
  const anim = (attr, vals, dur, extra = '') => still ? '' : `<animate attributeName="${attr}" values="${vals}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  const rot = (vals, dur) => still ? '' : `<animateTransform attributeName="transform" type="rotate" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>`;
  const edge = (w = 1.8, col = C) => `fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  let g = `<svg viewBox="0 0 160 190" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Кибер-рыцарь, ступень ${s}">
  <defs>
    <filter id="${id}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${id}soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <linearGradient id="${id}body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2550"/><stop offset=".6" stop-color="${DK2}"/><stop offset="1" stop-color="${DK}"/></linearGradient>
    <linearGradient id="${id}blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${A}" stop-opacity=".2"/><stop offset=".35" stop-color="${A}"/><stop offset=".5" stop-color="#ffffff"/><stop offset=".65" stop-color="${A}"/><stop offset="1" stop-color="${A}" stop-opacity=".2"/></linearGradient>
    <linearGradient id="${id}wing" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${A}" stop-opacity=".9"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}core"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${A}"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}floor"><stop offset="0" stop-color="${A}" stop-opacity=".55"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="80" cy="178" rx="58" ry="12" fill="url(#${id}floor)"/>
  <g filter="url(#${id}glow)"><ellipse cx="80" cy="178" rx="40" ry="7" ${edge(1.6, A)} stroke-dasharray="${s >= 3 ? '10 6' : '200 0'}">${s >= 3 ? anim('stroke-dashoffset', '0;-32', 1.4) : ''}</ellipse></g>`;
  // орбитальные кольца
  if (s >= 3) g += `<g filter="url(#${id}glow)" opacity=".85">
      <ellipse cx="80" cy="104" rx="62" ry="16" ${edge(1.4, A)} stroke-dasharray="40 14 4 14" transform="rotate(-18 80 104)">${anim('stroke-dashoffset', '0;-144', 3)}</ellipse>
      ${s >= 4 ? `<ellipse cx="80" cy="104" rx="56" ry="13" ${edge(1.2, CL)} stroke-dasharray="22 18" transform="rotate(22 80 104)">${anim('stroke-dashoffset', '0;80', 2.4)}</ellipse>` : ''}</g>`;
  g += `<g class="${still ? '' : 'idle'}">`;
  // крылья света
  if (s >= 5) {
    const wing = dir => `<g transform="translate(80 84) scale(${dir} 1)">${[0, 1, 2, 3, 4].map(i => `<path d="M-4 ${i * 4} L${-40 - i * 10} ${-34 + i * 14} L${-46 - i * 11} ${-28 + i * 16} L-6 ${6 + i * 4}Z" fill="url(#${id}wing)" opacity="${.9 - i * .12}">${anim('opacity', `${.9 - i * .12};${.5 - i * .06};${.9 - i * .12}`, 1.2 + i * .2)}</path>`).join('')}</g>`;
    g += `<g filter="url(#${id}glow)">${wing(1)}${wing(-1)}</g>`;
  }
  // реактивный ранец
  if (s >= 4) g += `<g><rect x="54" y="84" width="14" height="30" rx="4" fill="url(#${id}body)" stroke="${A}" stroke-width="1.5"/>
    <path d="M56 114 L66 114 L61 ${still ? 132 : 128}Z" fill="${A}" filter="url(#${id}glow)">${anim('d', 'M56 114 L66 114 L61 128Z;M56 114 L66 114 L61 138Z;M56 114 L66 114 L61 128Z', .25)}</path></g>`;
  // ноги
  g += `<path d="M64 126 L60 158 L72 160 L77 128Z" fill="url(#${id}body)" stroke="${C}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M84 128 L86 160 L98 158 L95 126Z" fill="url(#${id}body)" stroke="${C}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M56 158 L74 158 L78 170 L54 170Z" fill="${DK}" stroke="${C}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M84 158 L100 158 L106 170 L82 170Z" fill="${DK}" stroke="${C}" stroke-width="1.8" stroke-linejoin="round"/>
    <g filter="url(#${id}glow)"><path d="M57 166 L76 166 M85 166 L104 166" ${edge(1.5, A)}/>${s >= 1 ? `<path d="M63 140 L74 141 M87 141 L97 140" ${edge(1.4, A)}/>` : ''}</g>`;
  // энергощит или рука
  if (s >= 1) {
    const hex = 'M0 -24 L21 -12 L21 12 L0 24 L-21 12 L-21 -12Z';
    g += `<g transform="translate(44 108)"><path d="${hex}" fill="${A}" fill-opacity=".12" stroke="${A}" stroke-width="2" filter="url(#${id}glow)">${anim('fill-opacity', '.08;.22;.08', 2)}</path>
      <path d="M0 -16 L14 -8 L14 8 L0 16 L-14 8 L-14 -8Z" ${edge(1, CL)} opacity=".7"/>
      <path d="M-21 0 L21 0 M0 -24 L0 24" stroke="${A}" stroke-width=".8" opacity=".5"/></g>`;
  } else g += `<path d="M58 84 L50 106 L54 118" fill="none" stroke="${C}" stroke-width="7" stroke-linecap="round" opacity=".35"/><path d="M58 84 L50 106 L54 118" ${edge(2.4, C)} filter="url(#${id}glow)"/>`;
  // торс
  g += `<path d="M58 76 L102 76 L106 100 L98 128 L62 128 L54 100Z" fill="url(#${id}body)" stroke="${C}" stroke-width="2" stroke-linejoin="round"/>
    <g filter="url(#${id}glow)"><path d="M66 82 L80 92 L94 82" ${edge(1.4, C)}/><path d="M62 118 L98 118" ${edge(1.6, A)}/>
    ${s >= 1 ? `<path d="M60 96 L68 104 L68 116 M100 96 L92 104 L92 116" ${edge(1.2, CL)}/>` : ''}</g>
    <circle cx="80" cy="100" r="${s >= 1 ? 9 : 6}" fill="url(#${id}core)">${anim('r', s >= 1 ? '8;11;8' : '5;7;5', 1.4)}</circle>
    <circle cx="80" cy="100" r="${s >= 1 ? 6 : 4}" ${edge(1.5, '#fff')}/>`;
  // наплечники и пушка
  if (s >= 1) g += `<path d="M46 72 L64 68 L68 84 L50 90Z" fill="${DK2}" stroke="${C}" stroke-width="1.8" stroke-linejoin="round"/><path d="M50 78 L64 74" ${edge(1.2, A)} filter="url(#${id}glow)"/>`;
  if (s >= 3) g += `<g><rect x="44" y="58" width="22" height="8" rx="2" fill="${DK}" stroke="${C}" stroke-width="1.5" transform="rotate(-12 55 62)"/>
    <circle cx="44" cy="64" r="3" fill="${A}" filter="url(#${id}glow)">${anim('opacity', '.4;1;.4', .9)}</circle></g>`;
  // голова
  g += `<path d="M72 64 L88 64 L86 76 L74 76Z" fill="${DK}" stroke="${C}" stroke-width="1.4"/>`;
  if (s === 0) {
    g += `<path d="M60 52 C60 30 100 28 102 50 C104 64 96 72 80 72 C68 72 60 64 60 52Z" fill="#1d1a33" stroke="${C}" stroke-width="2"/>
      <path d="M58 54 C54 34 70 22 86 24 C100 26 108 38 104 54 C100 44 92 38 80 38 C70 38 62 44 58 54Z" fill="${DK2}" stroke="${C}" stroke-width="2"/>
      <g filter="url(#${id}glow)"><rect x="76" y="47" width="26" height="8" rx="4" fill="${A}" opacity=".9"/><path d="M86 62 L96 61" ${edge(1.5, CL)}/></g>`;
  } else {
    g += `<path d="M60 52 C58 26 104 24 104 50 C106 66 96 74 80 74 C66 74 60 66 60 52Z" fill="url(#${id}body)" stroke="${C}" stroke-width="2.2"/>
      <path d="M64 38 C72 30 90 28 100 36" ${edge(1.2, CL)} opacity=".6"/>
      <g filter="url(#${id}glow)"><path d="M72 50 L104 48 L104 54 L72 56Z" fill="${A}">${anim('opacity', '1;.6;1;1;1', 2.6)}</path>
      <path d="M88 56 L88 68" ${edge(2, A)}/></g>`;
    if (s >= 2) g += `<g filter="url(#${id}glow)"><path d="M66 32 L58 12" ${edge(1.6, C)}/><circle cx="58" cy="11" r="2.6" fill="${A}">${anim('opacity', '.3;1;.3', 1)}</circle></g>`;
    if (s >= 4) g += `<path d="M70 28 L80 10 L90 28" fill="${DK2}" stroke="${A}" stroke-width="2" filter="url(#${id}glow)"/>`;
  }
  if (s >= 5) g += `<g filter="url(#${id}glow)"><ellipse cx="82" cy="14" rx="22" ry="5" ${edge(2.2, '#fff')}>${anim('ry', '5;6.5;5', 1.6)}</ellipse><ellipse cx="82" cy="14" rx="22" ry="5" ${edge(5, A)} opacity=".4"/></g>`;
  // рука с оружием (вращается при атаке, плечо в точке 99,82)
  let len = 30, w = 3, col = C;
  if (s >= 2) { len = 62; w = 4; col = A; }
  if (s >= 5) { len = 72; w = 6; }
  g += `<g class="arm">
    <path d="M98 80 L110 96 L114 112" fill="none" stroke="${DK}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M98 80 L110 96 L114 112" ${edge(2, C)}/>
    <circle cx="114" cy="114" r="6" fill="${DK}" stroke="${C}" stroke-width="2"/>
    <g transform="translate(114 114) rotate(34)">
      <rect x="-3" y="-2" width="6" height="16" rx="2" fill="${DK2}" stroke="${C}" stroke-width="1.4"/>
      <rect x="-9" y="-5" width="18" height="5" rx="2" fill="${DK}" stroke="${A}" stroke-width="1.4"/>
      <g filter="url(#${id}glow)">
        <rect x="${-w - 4}" y="${-len - 4}" width="${(w + 4) * 2}" height="${len}" rx="${w + 4}" fill="${col}" opacity=".25" filter="url(#${id}soft)"/>
        <rect x="${-w}" y="${-len - 4}" width="${w * 2}" height="${len}" rx="${w}" fill="url(#${id}blade)">${s >= 5 ? anim('width', `${w * 2};${w * 2 + 2};${w * 2}`, .15) : ''}</rect>
        <rect x="-1" y="${-len - 2}" width="2" height="${len - 4}" rx="1" fill="#fff"/>
      </g>
      ${s >= 3 ? `<path d="M-${w} ${-len * .35} L${w} ${-len * .45} M-${w} ${-len * .6} L${w} ${-len * .7}" stroke="#fff" stroke-width="1" opacity=".8">${anim('opacity', '.2;1;.2', .8)}</path>` : ''}
    </g></g>`;
  // дрон-помощник
  if (s >= 3) g += `<g>${still ? '' : `<animateTransform attributeName="transform" type="translate" values="0 0;4 -6;0 0" dur="2.2s" repeatCount="indefinite"/>`}
    <ellipse cx="28" cy="48" rx="11" ry="7" fill="${DK2}" stroke="${C}" stroke-width="1.6"/>
    <circle cx="31" cy="48" r="3" fill="${A}" filter="url(#${id}glow)">${anim('opacity', '.4;1;.4', 1.2)}</circle>
    <path d="M17 44 L10 40 M39 44 L46 40" ${edge(1.2, C)}/><path d="M28 55 L28 62" stroke="${A}" stroke-width="1" stroke-dasharray="2 2" opacity=".7"/></g>`;
  // цифровые частицы
  if (s >= 2) g += `<g fill="${A}" filter="url(#${id}glow)">${[[20, 96], [140, 70], [132, 140], [26, 150], [118, 30]].map(([x, y], i) => `<rect class="spark" x="${x}" y="${y}" width="3" height="3" style="animation-delay:${-i * .4}s"/>`).join('')}</g>`;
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
    fx.insertAdjacentHTML('beforeend', `<svg class="slash" viewBox="0 0 100 60"><path d="M4 50 L30 22 L44 36 L70 8 L96 20" stroke="${crit ? '#ff4fd8' : '#7df9ff'}" stroke-width="8" fill="none" stroke-linejoin="bevel" opacity=".5"/><path d="M4 50 L30 22 L44 36 L70 8 L96 20" stroke="#fff" stroke-width="2.5" fill="none" stroke-linejoin="bevel"/></svg>`);
    const pt = arenaFX.at(toCol.querySelector('.sprite'), .45);
    arenaFX.burst(pt.x, pt.y, { n: crit ? 60 : 34, colors: crit ? ['#ffffff', '#ff4fd8', '#ffd23f', '#7df9ff'] : ['#ffffff', '#7df9ff', '#b388ff'], dir: fromCol.id === 'colMe' ? 0 : Math.PI, spread: 1.3, max: crit ? 560 : 420 });
    arenaFX.ring(pt.x, pt.y, crit ? '#ff4fd8' : '#7df9ff', crit ? 170 : 100, { width: crit ? 14 : 8 });
    if (crit) { arenaFX.flash('#ff4fd8', .22); arenaFX.ring(pt.x, pt.y + 60, '#ffd23f', 220, { flat: .25, width: 10, max: .8 }); const ab = $('arenaBox'); ab.classList.remove('quake'); void ab.offsetWidth; ab.classList.add('quake'); }
    fx.insertAdjacentHTML('beforeend', `<div class="dmg ${crit ? 'crit' : ''}">${crit ? 'КРИТ! ' : ''}-${dmg - (crit ? 0 : 0)}</div>`);
    setTimeout(() => { fx.innerHTML = ''; }, 1300);
  }, 220);
}
function trap(col) {
  const sp = col.querySelector('.spikes'); sp.classList.remove('on'); void sp.offsetWidth; sp.classList.add('on');
  Sound.trap();
  const tp = arenaFX.at(col.querySelector('.fighter'), .95);
  arenaFX.burst(tp.x, tp.y, { n: 24, colors: ['#ff3860', '#ff8fa3', '#ffffff'], dir: -Math.PI / 2, spread: .9, min: 160, max: 380 });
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
    arenaFX.pillar(wp.x, wp.y, { colors: ['#7df9ff', '#ffffff', '#ff4fd8'] }); arenaFX.ring(wp.x, wp.y, '#7df9ff', 140, { flat: .25, width: 8, max: 1 });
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
arenaFX.ambient('motes', ['#7df9ff', '#ff4fd8', '#b388ff']);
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
