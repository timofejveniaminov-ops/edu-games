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
  const tunic = `hsl(${hue},55%,42%)`, tunicD = `hsl(${hue},55%,30%)`;
  const metal = s >= 4 ? `url(#${id}gold)` : `url(#${id}steel)`;
  const auraCol = s >= 5 ? '#ffb347' : s === 4 ? '#c77dff' : '#4cc9f0';
  let g = `<svg viewBox="0 0 140 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Герой, ступень ${s}">
  <defs>
    <linearGradient id="${id}steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef3f6"/><stop offset=".5" stop-color="#a9b7c0"/><stop offset="1" stop-color="#5f707b"/></linearGradient>
    <linearGradient id="${id}gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f4c542"/><stop offset="1" stop-color="#a86b00"/></linearGradient>
    <linearGradient id="${id}blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9fb1bc"/></linearGradient>
    <linearGradient id="${id}magic" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0fbff"/><stop offset="1" stop-color="#4cc9f0"/></linearGradient>
    <linearGradient id="${id}fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3b0"/><stop offset=".6" stop-color="#ffb347"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient>
    <radialGradient id="${id}aura"><stop offset="0" stop-color="${auraCol}" stop-opacity=".75"/><stop offset="1" stop-color="${auraCol}" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="70" cy="161" rx="36" ry="6" fill="rgba(0,0,0,.45)"/>`;
  if (s >= 3) g += `<circle class="aura" cx="70" cy="98" r="64" fill="url(#${id}aura)"/>`;
  g += `<g class="${opts.still ? '' : 'idle'}">`;
  if (s >= 5) g += `<path d="M58 82 C30 56 10 64 4 40 C22 50 34 44 44 58 C40 44 46 34 52 26 C56 46 62 60 64 78Z" fill="url(#${id}fire)" opacity=".95"/>
    <path d="M82 82 C110 56 130 64 136 40 C118 50 106 44 96 58 C100 44 94 34 88 26 C84 46 78 60 76 78Z" fill="url(#${id}fire)" opacity=".95"/>`;
  if (s >= 4) g += `<path d="M52 74 L88 74 L100 152 L40 152 Z" fill="${s >= 5 ? '#8b1e2d' : tunicD}"/><path d="M52 74 L88 74 L92 98 L48 98Z" fill="rgba(0,0,0,.18)"/>`;
  // ноги и сапоги
  const boot = s >= 4 ? `url(#${id}gold)` : s >= 1 ? '#78909c' : '#3e2a1f';
  g += `<rect x="57" y="126" width="10" height="26" rx="4" fill="#3b2f2a"/><rect x="73" y="126" width="10" height="26" rx="4" fill="#3b2f2a"/>
    <rect x="54" y="145" width="15" height="10" rx="4" fill="${boot}"/><rect x="71" y="145" width="15" height="10" rx="4" fill="${boot}"/>`;
  // щит (задняя рука)
  if (s >= 1) g += `<circle cx="47" cy="104" r="17" fill="${metal}" stroke="#2b2b2b" stroke-width="2"/><circle cx="47" cy="104" r="10" fill="${tunic}"/>
    <path d="M47 96 L49.5 102 L56 102 L51 106 L53 112 L47 108 L41 112 L43 106 L38 102 L44.5 102Z" fill="${s >= 4 ? '#fff3b0' : '#e8eef2'}"/>`;
  else g += `<rect x="44" y="80" width="9" height="30" rx="4" fill="#f1c27d"/>`;
  // туловище
  g += `<rect x="51" y="74" width="38" height="58" rx="11" fill="${tunic}"/>`;
  if (s >= 1) g += `<rect x="54" y="78" width="32" height="34" rx="8" fill="${metal}" stroke="rgba(0,0,0,.35)"/>
    <path d="M70 80 L70 110" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
    <ellipse cx="51" cy="80" rx="10" ry="7" fill="${metal}" stroke="rgba(0,0,0,.35)"/><ellipse cx="89" cy="80" rx="10" ry="7" fill="${metal}" stroke="rgba(0,0,0,.35)"/>`;
  g += `<rect x="51" y="112" width="38" height="7" rx="3" fill="#5d4037"/><rect x="66" y="111" width="8" height="9" rx="2" fill="${s >= 4 ? '#ffd966' : '#c9a227'}"/>`;
  if (s >= 3) g += `<circle cx="70" cy="95" r="4" fill="${auraCol}"><animate attributeName="r" values="3;5;3" dur="1.6s" repeatCount="indefinite"/></circle>`;
  // голова
  g += `<circle cx="70" cy="56" r="17" fill="#f1c27d"/>`;
  const eye = s >= 5 ? '#ffd54f' : '#222';
  g += `<circle cx="76" cy="55" r="2.4" fill="${eye}"/><circle cx="83" cy="55" r="2.4" fill="${eye}"/><path d="M76 64 Q80 66 84 63" stroke="#7a4a2a" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if (s === 0) g += `<path d="M53 54 C52 36 72 32 86 42 C80 40 74 42 70 46 C64 42 58 46 56 56Z" fill="#5a3a22"/>`;
  else if (s < 4) g += `<path d="M52 56 C52 34 88 34 88 52 L88 50 L52 56Z" fill="${metal}" stroke="rgba(0,0,0,.4)"/><rect x="51" y="50" width="38" height="6" rx="3" fill="${metal}" stroke="rgba(0,0,0,.4)"/>`;
  else {
    g += `<path d="M52 56 C52 32 88 32 88 52 L88 50 L52 56Z" fill="url(#${id}gold)" stroke="#7a4a00"/><rect x="51" y="50" width="38" height="6" rx="3" fill="url(#${id}gold)" stroke="#7a4a00"/>`;
    if (s === 4) g += `<path d="M64 36 C56 22 40 26 34 40 C44 32 52 34 58 40Z" fill="hsl(${hue},70%,55%)"/>`;
    else g += `<path d="M55 38 L58 24 L64 34 L70 20 L76 34 L82 24 L85 38Z" fill="url(#${id}gold)" stroke="#7a4a00"/><circle cx="70" cy="30" r="2.5" fill="#e5484d"/><circle cx="60" cy="33" r="1.8" fill="#4cc9f0"/><circle cx="80" cy="33" r="1.8" fill="#36c275"/>`;
  }
  // рука с мечом
  g += `<path d="M88 80 L99 103" stroke="${s >= 1 ? '#90a4ae' : '#f1c27d'}" stroke-width="10" stroke-linecap="round"/><circle cx="100" cy="105" r="6" fill="#f1c27d"/>`;
  let len = 34, blade = '#a1887f', glow = '';
  if (s >= 2) { len = 54; blade = `url(#${id}blade)`; }
  if (s >= 3) { blade = `url(#${id}magic)`; glow = '#4cc9f0'; }
  if (s >= 5) { len = 62; blade = `url(#${id}fire)`; glow = '#ff8c1a'; }
  g += `<g transform="translate(100 105) rotate(38)">`;
  if (glow) g += `<rect x="-7" y="${-len - 6}" width="14" height="${len + 6}" rx="7" fill="${glow}" opacity=".35"/>`;
  if (s >= 5) g += `<path class="flame" d="M-6 ${-len + 6} Q0 ${-len - 22} 6 ${-len + 6} Z" fill="#ffd966" opacity=".8"/>`;
  g += `<path d="M-3.5 0 L-3.5 ${-len + 6} L0 ${-len} L3.5 ${-len + 6} L3.5 0Z" fill="${blade}" stroke="rgba(0,0,0,.35)"/>
    <rect x="-11" y="-2" width="22" height="5" rx="2" fill="${s >= 2 ? '#d4a017' : '#6d4c41'}"/><rect x="-2.5" y="2" width="5" height="11" rx="2" fill="#4e342e"/></g>`;
  if (s >= 3) g += `<g fill="${auraCol}"><circle class="spark" cx="30" cy="70" r="2.5"/><circle class="spark" cx="112" cy="60" r="2"/><circle class="spark" cx="24" cy="120" r="2"/><circle class="spark" cx="118" cy="118" r="2.5"/><circle class="spark" cx="70" cy="24" r="2"/></g>`;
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
    case 'tournamentEnd': if (e.champion === S.you) setTimeout(Sound.win, 300); break;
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
    sparks(fx, crit ? ['#ffd966', '#ff8c1a', '#fff'] : ['#fff', '#ff5a5f', '#ffd0d1'], crit ? 22 : 14);
    if (crit) { const fl = $('flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); const ab = $('arenaBox'); ab.classList.remove('quake'); void ab.offsetWidth; ab.classList.add('quake'); }
    fx.insertAdjacentHTML('beforeend', `<div class="dmg ${crit ? 'crit' : ''}">${crit ? 'КРИТ! ' : ''}-${dmg - (crit ? 0 : 0)}</div>`);
    setTimeout(() => { fx.innerHTML = ''; }, 1300);
  }, 220);
}
function trap(col) {
  const sp = col.querySelector('.spikes'); sp.classList.remove('on'); void sp.offsetWidth; sp.classList.add('on');
  Sound.trap();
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
  setTimeout(() => { loserCol.querySelector('.sprite').classList.add('ko'); winCol.querySelector('.sprite').classList.add('victory'); }, 200);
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
  $('confetti').innerHTML = o.win ? Array.from({ length: 46 }, () => `<i style="left:${Math.random() * 100}%;background:${['#f4c542', '#ff5a5f', '#4cc9f0', '#36c275', '#c77dff'][Math.floor(Math.random() * 5)]};animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .6}s"></i>`).join('') : '';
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
