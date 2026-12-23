// Dungeon Progress 3D – сервер игры (HTTP + WebSocket).
// Сервер – единственный источник истины: он выдаёт вопросы, ведёт таймер,
// проверяет ответы, считает урон и определяет победителей.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { WebSocketServer } = require('ws');
const QUESTIONS = require('./questions');

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS = 20;
const MAX_HP = 100;
const Q_TIME = 10000;          // время на ответ, мс
const REVEAL_TIME = 5600;      // показ результата вопроса и 3D-сцены удара
const INTRO_TIME = 5400;       // пролёт камеры и представление бойцов
const ROUND_PAUSE = 9500;      // пауза между раундами турнира
const FORFEIT_AFTER = 20000;   // отключился во время дуэли дольше – техническое поражение
const ROOM_TTL = 15 * 60000;   // пустая комната удаляется
const HIT = { 1: 20, 2: 25, 3: 30 };   // урон за правильный ответ по сложности
const CRIT = 5;                // бонус тому, кто ответил верно быстрее соперника
const TRAP = 10;               // урон самому себе за ошибку или молчание
const ARENAS = ['alps', 'port', 'berlin'];   // финал турнира из нескольких раундов – всегда в Берлине
const BOT_NAMES = ['Лукас', 'Грета', 'Йонас', 'Эмма', 'Феликс', 'Мия', 'Леон', 'Клара', 'Эмиль', 'Лина'];
const BOT_SKILL = { 1: .7, 2: .58, 3: .45 };  // вероятность верного ответа бота
const STAGES = ['Новичок', 'Улучшенная броня', 'Новый меч', 'Магические силы', 'Элитный воин', 'Легенда'];

// ---------- статические файлы (отдаём только клиентские файлы, без server.js и вопросов)
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
// Список файлов строится один раз при запуске: наружу попадает только папка public.
const STATIC = {};
for (const f of fs.readdirSync(PUB)) {
  const data = fs.readFileSync(path.join(PUB, f)), type = TYPES[path.extname(f)];
  if (!type) continue;
  STATIC['/' + f] = { data, type, gz: f.endsWith('.woff2') ? null : zlib.gzipSync(data), tag: '"' + crypto.createHash('sha1').update(data).digest('hex').slice(0, 16) + '"' };
}
STATIC['/'] = STATIC['/index.html'];
const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  const f = STATIC[url];
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  const head = { 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.tag, 'X-Content-Type-Options': 'nosniff' };
  if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); }
  if (f.gz && /gzip/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, { ...head, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }); return res.end(f.gz); }
  res.writeHead(200, head); res.end(f.data);
});

// ---------- утилиты
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join(''); } while (rooms.has(c)); return c; };
const newId = () => crypto.randomBytes(6).toString('hex');
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cleanName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
const now = () => Date.now();

function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

// Вопросы дуэли: из каждого уровня сложности, от лёгких к сложным.
// Сначала берём те, что эти два игрока в комнате ещё не видели. Остаток – запас на случай ничьей.
const MIX = { 3: [1, 1, 1], 5: [2, 2, 1], 7: [2, 3, 2] };
function questionOrder(room, a, b) {
  const seen = room.seen || (room.seen = new Map());   // id игрока -> сколько раз видел каждый вопрос
  const times = id => [a, b].reduce((n, p) => n + ((seen.get(p) || {})[id] || 0), 0);
  const mix = MIX[room.settings.questions] || MIX[5], main = [], rest = [];
  for (const l of [1, 2, 3]) {
    const list = shuffle(QUESTIONS.filter(q => q.level === l).map(q => q.id)).sort((x, y) => times(x) - times(y));
    main.push(...list.slice(0, mix[l - 1])); rest.push(...list.slice(mix[l - 1]));
  }
  rest.sort((x, y) => times(x) - times(y));
  return [...main, ...rest];
}
function markSeen(room, d, qid) { for (const p of [d.a, d.b]) { const m = room.seen.get(p) || {}; m[qid] = (m[qid] || 0) + 1; room.seen.set(p, m); } }
const Q = id => QUESTIONS.find(q => q.id === id);

// ---------- комната
function createRoom(hostWs, name) {
  const room = { code: newCode(), players: new Map(), hostId: null, state: 'lobby', settings: { questions: 5 },
    tournament: null, duels: new Map(), timers: new Set(), emptySince: null, champion: null, tourNo: 0 };
  rooms.set(room.code, room);
  const p = addPlayer(room, hostWs, name);
  room.hostId = p.id;
  return { room, p };
}
function addPlayer(room, ws, name) {
  const p = { id: newId(), secret: newId() + newId(), name: cleanName(name) || 'Герой', ws, online: true,
    wins: 0, stage: 0, hue: (room.players.size * 47 + 200) % 360, offlineSince: null, byes: 0, joinedTour: room.tourNo };
  // уникальное имя
  const names = new Set([...room.players.values()].map(x => x.name));
  if (names.has(p.name)) { let i = 2; while (names.has(p.name + ' ' + i)) i++; p.name = p.name + ' ' + i; }
  room.players.set(p.id, p);
  if (ws) { ws.roomCode = room.code; ws.playerId = p.id; }
  return p;
}
// Бот – обычный участник на сервере: отвечает на те же вопросы, иногда ошибается.
function addBot(room) {
  if (room.players.size >= MAX_PLAYERS) return;
  const used = new Set([...room.players.values()].map(p => p.name)), free = BOT_NAMES.filter(n => !used.has(n));
  addPlayer(room, null, free.length ? free[crypto.randomInt(free.length)] : 'Бот').bot = true;
}
function botsAnswer(room, d) {
  const num = d.num, q = Q(d.current.qid);
  for (const id of [d.a, d.b]) {
    const p = room.players.get(id); if (!p || !p.bot) continue;
    const ok = crypto.randomInt(1000) / 1000 < BOT_SKILL[q.level];
    const wrong = [0, 1, 2, 3].filter(i => i !== q.correct);
    later(room, () => handleAnswer(room, p, { duelId: d.id, num, choice: ok ? q.correct : wrong[crypto.randomInt(3)] }), 2600 + crypto.randomInt(5200));
  }
}
function later(room, fn, ms) { const t = setTimeout(() => { room.timers.delete(t); fn(); }, ms); room.timers.add(t); return t; }
function destroyRoom(room) { for (const t of room.timers) clearTimeout(t); rooms.delete(room.code); }

// ---------- снимок состояния для конкретного игрока
function snapshot(room, pid) {
  const players = [...room.players.values()].map(p => ({ id: p.id, name: p.name, wins: p.wins, stage: p.stage, hue: p.hue, online: p.online, bot: !!p.bot }));
  const t = room.tournament;
  const bracket = t ? t.rounds.map(r => r.map(m => ({ id: m.id, a: m.a, b: m.b, winner: m.winner, status: m.status,
    hpA: m.duel ? m.duel.hp[m.a] : null, hpB: m.duel && m.b ? m.duel.hp[m.b] : null }))) : null;
  let myDuel = null;
  const d = [...room.duels.values()].find(x => !x.finished && (x.a === pid || x.b === pid));
  if (d) myDuel = duelView(d, pid);
  const w = !d && watchedDuel(room, pid);   // у кого нет своего боя – тот зритель
  const me = room.players.get(pid);
  return { t: 'state', serverNow: now(), code: room.code, state: room.state, hostId: room.hostId, you: pid,
    settings: room.settings, players, bracket, round: t ? t.rounds.length : 0, champion: room.champion,
    eliminated: t ? t.eliminated.includes(pid) : false, inTournament: t ? t.participants.includes(pid) : false,
    nextRoundAt: t ? t.nextRoundAt : null, myDuel, watch: w ? duelView(w, pid) : null, stageNames: STAGES, myStage: me ? me.stage : 0,
    standings: t && room.state === 'finished' ? t.standings : null };
}
// Какой бой показывать игроку, который сейчас не сражается: первый незаконченный.
function watchedDuel(room, pid) {
  if (room.state !== 'tournament') return null;
  const all = [...room.duels.values()].filter(x => !x.finished);
  if (all.some(x => x.a === pid || x.b === pid)) return null;
  // бой с живыми игроками интереснее боя двух ботов
  return all.find(x => [x.a, x.b].some(id => room.players.get(id) && !room.players.get(id).bot)) || all[0] || null;
}
// Зритель, который ещё участвует в турнире, не должен подсматривать верные ответы.
function hideFor(room, d, pid) {
  const t = room.tournament;
  return pid !== d.a && pid !== d.b && t && t.participants.includes(pid) && !t.eliminated.includes(pid);
}
function revealFor(room, d, pid) {
  if (!d.lastReveal || !hideFor(room, d, pid)) return d.lastReveal;
  const res = {}; for (const id in d.lastReveal.res) res[id] = { ...d.lastReveal.res[id], choice: null };
  return { ...d.lastReveal, correct: null, explain: '', res };
}
function duelView(d, pid) {
  const cur = d.current;
  const v = { id: d.id, a: d.a, b: d.b, hp: d.hp, num: d.num, total: d.total, sudden: d.sudden, phase: d.phase, arena: d.arena, isFinal: d.isFinal };
  if (cur && d.phase === 'question') {
    const q = Q(cur.qid);
    v.question = { text: q.text, options: q.options, level: q.level, endsAt: cur.endsAt };
    v.myAnswer = cur.answers[pid] ? cur.answers[pid].choice : null;
    const opp = pid === d.a ? d.b : d.a;
    v.oppAnswered = !!cur.answers[opp];
    v.answered = { [d.a]: !!cur.answers[d.a], [d.b]: !!cur.answers[d.b] };
  }
  if (d.lastReveal && d.phase === 'reveal') v.reveal = revealFor(d.room, d, pid);
  return v;
}
function broadcast(room) { for (const p of room.players.values()) if (p.online) send(p.ws, snapshot(room, p.id)); }
function emit(room, msg, only) { for (const p of room.players.values()) if (p.online && (!only || only.includes(p.id))) send(p.ws, msg); }

// Событие дуэли получают оба бойца и все, кто смотрит этот бой.
function emitDuel(room, d, make) {
  for (const p of room.players.values()) if (p.online && !p.bot && (p.id === d.a || p.id === d.b || watchedDuel(room, p.id) === d)) send(p.ws, make(p.id));
}

// ---------- турнир
function startTournament(room) {
  const parts = [...room.players.values()].filter(p => p.online).map(p => p.id);
  if (parts.length < 2) return 'Нужно минимум 2 игрока онлайн';
  // отключённых в лобби убираем, чтобы не мешали
  for (const p of [...room.players.values()]) if (!p.online) room.players.delete(p.id);
  room.tourNo++;
  room.state = 'tournament'; room.champion = null; room.duels.clear();
  room.tournament = { participants: shuffle(parts), rounds: [], eliminated: [], standings: [], nextRoundAt: null };
  for (const id of parts) room.players.get(id).byes = 0;
  emit(room, { t: 'event', kind: 'tournamentStart' });
  startRound(room, room.tournament.participants.slice());
  return null;
}
function startRound(room, alive) {
  const t = room.tournament;
  t.nextRoundAt = null;
  let list = alive.slice();
  const matches = [];
  let bye = null;
  if (list.length % 2 === 1) {
    // пропуск раунда – тому, у кого их меньше
    const min = Math.min(...list.map(id => room.players.get(id).byes));
    const cands = shuffle(list.filter(id => room.players.get(id).byes === min));
    bye = cands[0];
    list = list.filter(id => id !== bye);
    room.players.get(bye).byes++;
  }
  for (let i = 0; i < list.length; i += 2) matches.push({ id: newId(), a: list[i], b: list[i + 1], winner: null, status: 'live', duel: null });
  if (bye) matches.push({ id: newId(), a: bye, b: null, winner: bye, status: 'bye', duel: null });
  t.rounds.push(matches);
  emit(room, { t: 'event', kind: 'roundStart', round: t.rounds.length });
  const live = matches.filter(m => m.status === 'live'), isFinal = matches.length === 1;
  const arena = isFinal && t.rounds.length > 1 ? 'berlin' : ARENAS[(room.tourNo - 1 + t.rounds.length - 1) % (isFinal ? 3 : 2)];
  for (const m of live) startDuel(room, m, arena, isFinal);
  broadcast(room);
  checkRoundEnd(room);
}
function startDuel(room, m, arena, isFinal) {
  const d = { id: m.id, room, arena, isFinal, match: m, a: m.a, b: m.b, hp: { [m.a]: MAX_HP, [m.b]: MAX_HP }, order: questionOrder(room, m.a, m.b), num: 0,
    total: room.settings.questions, sudden: false, suddenCount: 0, stats: { [m.a]: { ok: 0, time: 0 }, [m.b]: { ok: 0, time: 0 } }, phase: 'intro', current: null, lastReveal: null, finished: false, timer: null };
  m.duel = d;
  room.duels.set(d.id, d);
  emit(room, { t: 'event', kind: 'duelStart', duelId: d.id, a: d.a, b: d.b }, [d.a, d.b]);
  d.timer = later(room, () => nextQuestion(room, d), INTRO_TIME);
}
function nextQuestion(room, d) {
  if (d.finished) return;
  d.num++;
  const qid = d.order[(d.num - 1) % d.order.length];
  d.phase = 'question';
  markSeen(room, d, qid);
  d.current = { qid, endsAt: now() + Q_TIME, answers: {} };
  d.timer = later(room, () => resolveQuestion(room, d), Q_TIME + 250);
  botsAnswer(room, d);
  broadcast(room);
}
function handleAnswer(room, p, msg) {
  const d = room.duels.get(msg.duelId);
  if (!d || d.finished || d.phase !== 'question' || !d.current) return;
  if (p.id !== d.a && p.id !== d.b) return;
  if (msg.num !== d.num) return;                          // ответ на старый вопрос
  if (d.current.answers[p.id]) return;                    // повторный ответ запрещён
  if (now() > d.current.endsAt + 300) return;             // время вышло
  const choice = Number(msg.choice);
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) return;
  d.current.answers[p.id] = { choice, at: now() };
  if (d.current.answers[d.a] && d.current.answers[d.b]) {
    clearTimeout(d.timer); room.timers.delete(d.timer);
    d.timer = later(room, () => resolveQuestion(room, d), 400);
  }
  broadcast(room);
}
function resolveQuestion(room, d) {
  if (d.finished || d.phase !== 'question') return;
  const q = Q(d.current.qid);
  const ans = d.current.answers;
  const ok = id => !!ans[id] && ans[id].choice === q.correct;
  const res = {};
  for (const id of [d.a, d.b]) res[id] = { choice: ans[id] ? ans[id].choice : null, correct: ok(id), timeout: !ans[id], dealt: 0, taken: 0, crit: false };
  // атаки правильно ответивших
  const okA = ok(d.a), okB = ok(d.b);
  const fasterCorrect = okA && okB ? (ans[d.a].at <= ans[d.b].at ? d.a : d.b) : (okA ? d.a : okB ? d.b : null);
  for (const [me, opp] of [[d.a, d.b], [d.b, d.a]]) {
    if (res[me].correct) {
      let dmg = HIT[q.level];
      if (me === fasterCorrect && (!res[opp].correct || ans[me].at < ans[opp].at)) { dmg += CRIT; res[me].crit = true; }
      res[me].dealt = dmg; res[opp].taken += dmg;
    } else {
      res[me].taken += TRAP;  // ловушка подземелья за ошибку или молчание
    }
  }
  for (const id of [d.a, d.b]) {
    d.hp[id] = Math.max(0, d.hp[id] - res[id].taken);
    if (res[id].correct) d.stats[id].ok++;
    d.stats[id].time += ans[id] ? ans[id].at - (d.current.endsAt - Q_TIME) : Q_TIME;
  }
  d.phase = 'reveal';
  d.lastReveal = { num: d.num, correct: q.correct, explain: q.explain, res, hp: { ...d.hp } };
  emitDuel(room, d, pid => ({ t: 'event', kind: 'reveal', duelId: d.id, reveal: revealFor(room, d, pid) }));
  broadcast(room);
  d.timer = later(room, () => afterReveal(room, d), REVEAL_TIME);
}
function afterReveal(room, d) {
  if (d.finished) return;
  const hA = d.hp[d.a], hB = d.hp[d.b];
  if (hA <= 0 || hB <= 0) {
    if (hA === hB) return suddenDeath(room, d);           // оба пали одновременно
    return finishDuel(room, d, hA > hB ? d.a : d.b, 'ko');
  }
  if (d.num >= d.total) {
    if (hA === hB) return suddenDeath(room, d);           // ничья по здоровью – дополнительный вопрос
    return finishDuel(room, d, hA > hB ? d.a : d.b, 'hp');
  }
  nextQuestion(room, d);
}
function suddenDeath(room, d) {
  // после трёх решающих вопросов ничью решают точность и скорость за всю дуэль
  if (d.suddenCount >= 3) {
    const A = d.stats[d.a], B = d.stats[d.b];
    const w = A.ok !== B.ok ? (A.ok > B.ok ? d.a : d.b) : A.time !== B.time ? (A.time < B.time ? d.a : d.b) : (crypto.randomInt(2) ? d.a : d.b);
    return finishDuel(room, d, w, 'tiebreak');
  }
  d.suddenCount++;
  d.sudden = true;
  d.total = d.num + 1;
  for (const id of [d.a, d.b]) if (d.hp[id] <= 0) d.hp[id] = 10;
  emitDuel(room, d, () => ({ t: 'event', kind: 'sudden', duelId: d.id }));
  nextQuestion(room, d);
}
function finishDuel(room, d, winner, reason) {
  if (d.finished) return;
  const viewers = [...room.players.values()].filter(p => watchedDuel(room, p.id) === d).map(p => p.id);
  d.finished = true; d.phase = 'done';
  clearTimeout(d.timer);
  const loser = winner === d.a ? d.b : d.a;
  const m = d.match; m.winner = winner; m.status = 'done';
  const w = room.players.get(winner);
  let levelUp = false;
  if (w) { w.wins++; const ns = Math.min(STAGES.length - 1, w.wins); levelUp = ns > w.stage; w.stage = ns; }
  room.tournament.eliminated.push(loser);
  room.tournament.standings.unshift({ id: loser, round: room.tournament.rounds.length });
  const round = room.tournament.rounds[room.tournament.rounds.length - 1];
  const isFinal = round.length === 1 && round[0].status !== 'bye';
  emit(room, { t: 'event', kind: 'duelEnd', duelId: d.id, winner, loser, reason, levelUp, isFinal, stage: w ? w.stage : 0, stageName: w ? STAGES[w.stage] : '' }, [d.a, d.b, ...viewers]);
  room.duels.delete(d.id);
  broadcast(room);
  checkRoundEnd(room);
}
function checkRoundEnd(room) {
  const t = room.tournament;
  if (!t || room.state !== 'tournament' || t.nextRoundAt) return;
  const round = t.rounds[t.rounds.length - 1];
  if (round.some(m => m.status === 'live')) return;
  const alive = round.map(m => m.winner).filter(Boolean);
  if (alive.length <= 1) {
    room.state = 'finished';
    room.champion = alive[0] || null;
    if (room.champion) t.standings.unshift({ id: room.champion, round: t.rounds.length + 1 });
    emit(room, { t: 'event', kind: 'tournamentEnd', champion: room.champion });
    broadcast(room);
    return;
  }
  t.nextRoundAt = now() + ROUND_PAUSE;
  broadcast(room);
  later(room, () => { if (room.state === 'tournament') startRound(room, alive); }, ROUND_PAUSE);
}

// Отключения во время дуэли: даём время вернуться, потом техническое поражение.
setInterval(() => {
  for (const room of rooms.values()) {
    const online = [...room.players.values()].some(p => p.online && !p.bot);
    if (!online) { if (!room.emptySince) room.emptySince = now(); else if (now() - room.emptySince > ROOM_TTL) { destroyRoom(room); continue; } }
    else room.emptySince = null;
    for (const d of [...room.duels.values()]) {
      const pa = room.players.get(d.a), pb = room.players.get(d.b);
      const goneA = !pa || (!pa.online && now() - pa.offlineSince > FORFEIT_AFTER);
      const goneB = !pb || (!pb.online && now() - pb.offlineSince > FORFEIT_AFTER);
      if (goneA && goneB) finishDuel(room, d, d.hp[d.a] >= d.hp[d.b] ? d.a : d.b, 'forfeit');
      else if (goneA) finishDuel(room, d, d.b, 'forfeit');
      else if (goneB) finishDuel(room, d, d.a, 'forfeit');
    }
  }
}, 1000);

// ---------- WebSocket
const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', ws => {
  ws.isAlive = true; ws.msgCount = 0; ws.msgWindow = now();
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', raw => {
    // простое ограничение частоты сообщений
    if (now() - ws.msgWindow > 1000) { ws.msgWindow = now(); ws.msgCount = 0; }
    if (++ws.msgCount > 30) return;
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.t !== 'string') return;
    try { onMessage(ws, msg); } catch (e) { console.error(e); }
  });
  ws.on('close', () => onClose(ws));
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch {} } }, 25000);

function current(ws) {
  const room = rooms.get(ws.roomCode); if (!room) return {};
  const p = room.players.get(ws.playerId); if (!p || p.ws !== ws) return {};
  return { room, p };
}
function onMessage(ws, msg) {
  switch (msg.t) {
    case 'ping': return send(ws, { t: 'pong', serverNow: now() });
    case 'create': {
      if (ws.roomCode) return;
      const { room, p } = createRoom(ws, msg.name);
      send(ws, { t: 'joined', code: room.code, id: p.id, secret: p.secret });
      return broadcast(room);
    }
    case 'solo': {   // тренировка: комната сразу с тремя ботами
      if (ws.roomCode) return;
      const { room, p } = createRoom(ws, msg.name);
      for (let i = 0; i < 3; i++) addBot(room);
      send(ws, { t: 'joined', code: room.code, id: p.id, secret: p.secret });
      return broadcast(room);
    }
    case 'join': {
      if (ws.roomCode) return;
      const room = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!room) return send(ws, { t: 'error', msg: 'Комната не найдена. Проверьте код.' });
      if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'Комната заполнена (максимум 20 игроков).' });
      const p = addPlayer(room, ws, msg.name);
      if (!room.hostId || !room.players.get(room.hostId)) room.hostId = p.id;
      send(ws, { t: 'joined', code: room.code, id: p.id, secret: p.secret });
      return broadcast(room);
    }
    case 'resume': {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      const p = room && room.players.get(msg.id);
      if (!p || p.secret !== msg.secret) return send(ws, { t: 'resumeFail' });
      if (p.ws && p.ws !== ws) { try { p.ws.roomCode = null; p.ws.close(); } catch {} }
      p.ws = ws; p.online = true; p.offlineSince = null;
      ws.roomCode = room.code; ws.playerId = p.id;
      send(ws, { t: 'joined', code: room.code, id: p.id, secret: p.secret, resumed: true });
      return broadcast(room);
    }
  }
  const { room, p } = current(ws);
  if (!room) return;
  switch (msg.t) {
    case 'settings': {
      if (p.id !== room.hostId || room.state === 'tournament') return;
      const q = Number(msg.questions);
      if ([3, 5, 7].includes(q)) room.settings.questions = q;
      return broadcast(room);
    }
    case 'bots': {
      if (p.id !== room.hostId || room.state !== 'lobby') return;
      if (msg.d > 0) addBot(room);
      else { const b = [...room.players.values()].filter(x => x.bot).pop(); if (b) room.players.delete(b.id); }
      return broadcast(room);
    }
    case 'start': {
      if (p.id !== room.hostId) return;
      if (room.state === 'tournament') return;
      const err = startTournament(room);
      if (err) send(ws, { t: 'error', msg: err });
      return;
    }
    case 'answer': return handleAnswer(room, p, msg);
    case 'toLobby': {
      if (p.id !== room.hostId || room.state !== 'finished') return;
      room.state = 'lobby'; room.tournament = null; room.champion = null;
      return broadcast(room);
    }
    case 'leave': {
      leave(room, p, true);
      ws.roomCode = null; ws.playerId = null;
      return;
    }
  }
}
function leave(room, p, explicit) {
  p.online = false; p.offlineSince = now();
  if (explicit) {
    // явный выход: в дуэли – сразу поражение, в лобби – удаляем
    const d = [...room.duels.values()].find(x => x.a === p.id || x.b === p.id);
    if (d) finishDuel(room, d, d.a === p.id ? d.b : d.a, 'forfeit');
    if (room.state !== 'tournament') room.players.delete(p.id);
  }
  if (room.hostId === p.id || !room.players.get(room.hostId)) {
    const next = [...room.players.values()].find(x => x.online && !x.bot);
    if (next) room.hostId = next.id;
  }
  broadcast(room);
}
function onClose(ws) {
  const { room, p } = current(ws);
  if (!room) return;
  leave(room, p, false);
}

server.listen(PORT, () => console.log(`Dungeon Progress 3D: http://localhost:${PORT}`));
