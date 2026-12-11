// Pet Evolution – сервер игры (HTTP + WebSocket).
// Каждый игрок проходит боссов в своём темпе, но все в одной комнате и видят общую таблицу гонки.
// Сервер выдаёт вопросы, держит таймер, проверяет ответы и засчитывает победы над боссами.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QUESTIONS = require('./questions');

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS = 20;
const Q_TIME = 10000;
const REVEAL_TIME = 2600;
const ROOM_TTL = 15 * 60000;
const SPECIES = ['dragon', 'fox', 'slime'];
const STAGES = ['Малыш', 'Юный', 'Сильный', 'Элитный', 'Легендарный'];
// 4 босса, 10 ударов всего – ровно по числу вопросов в базе
const BOSSES = [
  { key: 'golem', name: 'Таможенный голем', hp: 2, levels: [1] },
  { key: 'octopus', name: 'Долговой спрут', hp: 2, levels: [1, 2] },
  { key: 'storm', name: 'Шторм раздора', hp: 3, levels: [2] },
  { key: 'dragon', name: 'Дракон хаоса', hp: 3, levels: [3] }
];

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'], '/game.js': ['game.js', 'application/javascript; charset=utf-8'],
  '/fx.js': ['fx.js', 'application/javascript; charset=utf-8'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml']
};
const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  const f = STATIC[url];
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, f[0]), (err, data) => {
    if (err) { res.writeHead(500); return res.end('Error'); }
    res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache' }); res.end(data);
  });
});

const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join(''); } while (rooms.has(c)); return c; };
const newId = () => crypto.randomBytes(6).toString('hex');
const pick = a => a[crypto.randomInt(a.length)];
const cleanName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
const now = () => Date.now();
const Q = id => QUESTIONS.find(q => q.id === id);
function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

function createRoom(ws, name, species) {
  const room = { code: newCode(), players: new Map(), hostId: null, state: 'lobby', raceStart: null, raceNo: 0, timers: new Set(), emptySince: null, results: null };
  rooms.set(room.code, room);
  const p = addPlayer(room, ws, name, species);
  room.hostId = p.id;
  return { room, p };
}
function addPlayer(room, ws, name, species) {
  const p = { id: newId(), secret: newId() + newId(), name: cleanName(name) || 'Игрок', ws, online: true, offlineSince: null,
    species: SPECIES.includes(species) ? species : 'dragon', run: null, timer: null };
  const names = new Set([...room.players.values()].map(x => x.name));
  if (names.has(p.name)) { let i = 2; while (names.has(p.name + ' ' + i)) i++; p.name += ' ' + i; }
  room.players.set(p.id, p);
  ws.roomCode = room.code; ws.playerId = p.id;
  return p;
}
function newRun() {
  // phase: ready – ждёт начала боя; question; reveal; lost – уровень проигран; cleared – босс побеждён; finished
  return { boss: 0, bossHp: BOSSES[0].hp, stage: 0, phase: 'ready', solved: new Set(), q: null, last: null,
    attempts: 0, mistakes: 0, finishedAt: null, hits: 0 };
}
function later(room, fn, ms) { const t = setTimeout(() => { room.timers.delete(t); fn(); }, ms); room.timers.add(t); return t; }
function clearPT(room, p) { if (p.timer) { clearTimeout(p.timer); room.timers.delete(p.timer); p.timer = null; } }

// ---------- снимок
function publicRun(r) { return r ? { boss: r.boss, bossHp: r.bossHp, stage: r.stage, phase: r.phase, finishedAt: r.finishedAt, mistakes: r.mistakes } : null; }
function leaderboard(room) {
  return [...room.players.values()].filter(p => p.run).map(p => ({ id: p.id, name: p.name, species: p.species, online: p.online, ...publicRun(p.run),
    hitsDone: p.run.hits })).sort((a, b) => {
      if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
      if (a.finishedAt) return -1; if (b.finishedAt) return 1;
      return b.hitsDone - a.hitsDone || a.mistakes - b.mistakes || a.name.localeCompare(b.name);
    });
}
function snapshot(room, pid) {
  const p = room.players.get(pid);
  const r = p && p.run;
  let me = null;
  if (r) {
    me = { ...publicRun(r), attempts: r.attempts };
    if (r.phase === 'question' && r.q) { const q = Q(r.q.qid); me.question = { text: q.text, options: q.options, level: q.level, endsAt: r.q.endsAt, num: r.q.num }; me.myAnswer = r.q.choice; }
    if ((r.phase === 'reveal' || r.phase === 'lost' || r.phase === 'cleared' || r.phase === 'finished') && r.last) me.last = r.last;
  }
  return { t: 'state', serverNow: now(), code: room.code, state: room.state, hostId: room.hostId, you: pid,
    players: [...room.players.values()].map(x => ({ id: x.id, name: x.name, species: x.species, online: x.online })),
    me, raceStart: room.raceStart, board: leaderboard(room), bosses: BOSSES.map(b => ({ key: b.key, name: b.name, hp: b.hp })), stageNames: STAGES,
    species: p ? p.species : 'dragon' };
}
function broadcast(room) { for (const p of room.players.values()) if (p.online) send(p.ws, snapshot(room, p.id)); }
function emitTo(p, msg) { if (p.online) send(p.ws, msg); }

// ---------- гонка
function startRace(room) {
  room.state = 'race'; room.raceStart = now(); room.raceNo++; room.results = null;
  for (const p of room.players.values()) { clearPT(room, p); p.run = p.online ? newRun() : null; }
  for (const p of [...room.players.values()]) if (!p.online) room.players.delete(p.id);
  for (const p of room.players.values()) emitTo(p, { t: 'event', kind: 'raceStart' });
  broadcast(room);
}
function chooseQuestion(r) {
  const b = BOSSES[r.boss];
  const pool = QUESTIONS.filter(q => b.levels.includes(q.level));
  const fresh = pool.filter(q => !r.solved.has(q.id) && (!r.last || q.id !== r.last.qid));
  const any = pool.filter(q => !r.last || q.id !== r.last.qid);
  return pick(fresh.length ? fresh : any.length ? any : pool).id;
}
function ask(room, p) {
  const r = p.run;
  r.phase = 'question';
  r.q = { qid: chooseQuestion(r), endsAt: now() + Q_TIME, choice: null, num: (r.q ? r.q.num : 0) + 1 };
  clearPT(room, p);
  p.timer = later(room, () => resolve(room, p, null), Q_TIME + 250);
  broadcast(room);
}
function resolve(room, p, choice) {
  const r = p.run;
  if (!r || r.phase !== 'question') return;
  clearPT(room, p);
  const q = Q(r.q.qid);
  const ok = choice === q.correct;
  r.last = { qid: q.id, choice, correct: q.correct, ok, timeout: choice === null, explain: q.explain };
  if (ok) {
    r.solved.add(q.id); r.hits++; r.bossHp--;
    if (r.bossHp <= 0) {
      r.stage = Math.min(STAGES.length - 1, r.stage + 1);
      r.last.bossDown = true; r.last.newStage = r.stage;
      if (r.boss === BOSSES.length - 1) { r.phase = 'finished'; r.finishedAt = now() - room.raceStart; r.last.final = true; }
      else r.phase = 'cleared';
    } else {
      r.phase = 'reveal';
      p.timer = later(room, () => { if (p.run === r && r.phase === 'reveal') ask(room, p); }, REVEAL_TIME);
    }
  } else {
    // ошибка или молчание – уровень проигран, босс восстанавливает здоровье
    r.mistakes++;
    r.hits -= (BOSSES[r.boss].hp - r.bossHp); // удары по этому боссу сгорают
    r.bossHp = BOSSES[r.boss].hp;
    r.phase = 'lost';
  }
  emitTo(p, { t: 'event', kind: 'result', last: r.last, phase: r.phase, stage: r.stage, boss: r.boss });
  broadcast(room);
  if (r.phase === 'finished') checkRaceEnd(room);
}
function checkRaceEnd(room) {
  const runners = [...room.players.values()].filter(p => p.run && p.online);
  if (runners.length && runners.every(p => p.run.phase === 'finished')) endRace(room);
}
function endRace(room) {
  if (room.state !== 'race') return;
  room.state = 'finished';
  for (const p of room.players.values()) clearPT(room, p);
  for (const p of room.players.values()) emitTo(p, { t: 'event', kind: 'raceEnd' });
  broadcast(room);
}

setInterval(() => {
  for (const room of rooms.values()) {
    const online = [...room.players.values()].some(p => p.online);
    if (!online) { if (!room.emptySince) room.emptySince = now(); else if (now() - room.emptySince > ROOM_TTL) { for (const t of room.timers) clearTimeout(t); rooms.delete(room.code); } }
    else room.emptySince = null;
  }
}, 5000);

// ---------- WebSocket
const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', ws => {
  ws.isAlive = true; ws.msgCount = 0; ws.msgWindow = now();
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', raw => {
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
      const { room, p } = createRoom(ws, msg.name, msg.species);
      send(ws, { t: 'joined', code: room.code, id: p.id, secret: p.secret });
      if (msg.solo) startRace(room); else broadcast(room);
      return;
    }
    case 'join': {
      if (ws.roomCode) return;
      const room = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!room) return send(ws, { t: 'error', msg: 'Комната не найдена. Проверьте код.' });
      if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'Комната заполнена (максимум 20 игроков).' });
      const p = addPlayer(room, ws, msg.name, msg.species);
      if (!room.players.get(room.hostId)) room.hostId = p.id;
      // зашёл во время гонки – сразу в бой, но время считается от общего старта
      if (room.state === 'race') p.run = newRun();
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
    case 'species':
      if (room.state === 'race' || !SPECIES.includes(msg.species)) return;
      p.species = msg.species; return broadcast(room);
    case 'start':
      if (p.id !== room.hostId || room.state === 'race') return;
      return startRace(room);
    case 'fight': {      // начать или повторить бой с текущим боссом / перейти к следующему
      const r = p.run; if (!r || room.state !== 'race') return;
      if (r.phase === 'ready' || r.phase === 'lost') { r.attempts++; return ask(room, p); }
      if (r.phase === 'cleared') { r.boss++; r.bossHp = BOSSES[r.boss].hp; r.attempts++; return ask(room, p); }
      return;
    }
    case 'answer': {
      const r = p.run;
      if (!r || r.phase !== 'question' || !r.q) return;
      if (msg.num !== r.q.num || r.q.choice !== null) return;   // повтор или старый вопрос
      if (now() > r.q.endsAt + 300) return;
      const c = Number(msg.choice); if (!Number.isInteger(c) || c < 0 || c > 3) return;
      r.q.choice = c;
      return resolve(room, p, c);
    }
    case 'endRace':
      if (p.id !== room.hostId) return;
      return endRace(room);
    case 'toLobby':
      if (p.id !== room.hostId || room.state !== 'finished') return;
      // один игрок (режим «Играть одному») – сразу новая гонка, без лобби
      if ([...room.players.values()].filter(x => x.online).length === 1) return startRace(room);
      room.state = 'lobby'; for (const x of room.players.values()) x.run = null;
      return broadcast(room);
    case 'leave':
      clearPT(room, p); room.players.delete(p.id); ws.roomCode = null;
      if (room.hostId === p.id) { const n = [...room.players.values()].find(x => x.online); if (n) room.hostId = n.id; }
      if (room.state === 'race') checkRaceEnd(room);
      return broadcast(room);
  }
}
function onClose(ws) {
  const { room, p } = current(ws);
  if (!room) return;
  p.online = false; p.offlineSince = now();
  if (room.hostId === p.id) { const n = [...room.players.values()].find(x => x.online); if (n) room.hostId = n.id; }
  if (room.state === 'race') checkRaceEnd(room);
  broadcast(room);
}

server.listen(PORT, () => console.log(`Pet Evolution: http://localhost:${PORT}`));
