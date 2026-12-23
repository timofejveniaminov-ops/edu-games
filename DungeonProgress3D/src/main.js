// Dungeon Progress 3D – клиент. Состояние игры приходит с сервера; клиент показывает его и отправляет выбранный ответ.
import * as THREE from 'three';
import qrcode from 'qrcode-generator';
import { Stage } from './stage.js';
import { ARENAS } from './arenas.js';
import { Hero, GLOW } from './hero.js';
import { Battle, DX } from './battle.js';
import { Kit, uber, cyl, tor, V } from './kit.js';
import { Snd } from './audio.js';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem('dp3.' + k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('dp3.' + k) : localStorage.setItem('dp3.' + k, v); } catch {} } };
const STAGES = ['Новичок', 'Улучшенная броня', 'Новый меч', 'Магические силы', 'Элитный воин', 'Легенда'], LV = { 1: 'Лёгкий вопрос', 2: 'Средний вопрос', 3: 'Сложный вопрос' }, ABC = 'АБВГ';
let S = null, ws = null, offset = 0, retry = 500, want = null, st, bt;
const now = () => Date.now() + offset, pl = id => S?.players.find(p => p.id === id), nm = id => pl(id)?.name || '—';
const hueCss = h => `hsl(${h} 80% 62%)`;

try { st = new Stage($('gl')); } catch (e) { $('nogl').classList.remove('hidden'); $('boot').remove(); throw e; }
bt = new Battle(st, onHit);

// ================= сцены вне боя =================
let mode = '', actors = new Map(), extra = [];
function clearActors() { for (const a of actors.values()) dropActor(a); actors.clear(); extra.forEach(o => { st.scene.remove(o); o.geometry?.dispose(); }); extra = []; $('labels').innerHTML = ''; }
function dropActor(a) { st.updaters.delete(a.up); a.dispose(); a.tag?.remove(); }
function actor(key, stage, hue, pose, x, z, ry = 0, y = 0) { const h = new Hero(stage, hue, { pose }); h.root.position.set(x, y, z); h.root.rotation.y = ry; h.up = dt => { h.update(dt); bt.aura(h, dt); }; st.scene.add(h.root); st.updaters.add(h.up); actors.set(key, h); return h; }
function enter(m, arena) { if (mode === m) return false; mode = m; clearActors(); bt.clear(); st.flush(); st.arena(arena); st.black = 1; st.rimA.intensity = st.rimB.intensity = 14; document.body.dataset.mode = m; Snd.mode(m === 'duel' ? 'battle' : 'calm'); return true; }
let demoI = 0, demoT = null;
function sceneHome() {
  if (!enter('home', 'alps')) return; const show = first => { if (mode !== 'home') return; const old = actors.get('d'); if (old) { dropActor(old); actors.delete('d'); } const h = actor('d', demoI, 215, demoI % 2 ? 'guard' : 'hero', 0, .6, -.35); if (!first) { h.flash(1.4, GLOW[demoI]); st.fx.beam(h.at(0), GLOW[demoI], .7, 12, .9); st.fx.ring(h.at(.05), GLOW[demoI], 3, .8); st.fx.burst(h.at(1.1), 60, [GLOW[demoI], 0xffffff], { sp: 4, g: 1, size: .12, life: 1.2 }); } $('demoStage').innerHTML = `<b>${demoI + 1}<i>/6</i></b><span>${STAGES[demoI]}</span>`; demoI = (demoI + 1) % 6; };
  show(true); clearInterval(demoT); demoT = setInterval(() => { if (mode === 'home') show(); else clearInterval(demoT); }, 3600); st.look({ at: V(0, 1.3, .6), az: .15, el: .03, w: 3, h: 3.1, drift: .35 }, true);
}
const spots = n => { const rows = [[5, 2.1, 1.25], [7, .5, 1.3], [8, -1.2, 1.32]], out = []; let left = n; for (const [cap, z, gap] of rows) { const k = Math.min(cap, left); for (let i = 0; i < k; i++) { const c = k % 2 ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : (i % 2 ? 1 : -1) * (Math.floor(i / 2) + .5); out.push([c * gap, z - Math.abs(c) * .1]); } left -= k; if (left <= 0) break; } return out; };
function squad(list, drop) {
  const o = [...list].sort((a, b) => (b.id === S.you) - (a.id === S.you)), P = spots(o.length); for (const [k, h] of actors) if (!list.some(p => p.id === k)) { st.fx.burst(h.at(1), 30, [0xffffff, 0xffc04a], { sp: 3, size: .12 }); dropActor(h); actors.delete(k); }
  o.forEach((p, i) => { let h = actors.get(p.id); if (h && h.stage !== p.stage) { dropActor(h); actors.delete(p.id); h = null; } const [x, z] = P[i];
    if (!h) { h = actor(p.id, p.stage, p.hue, 'hero', x, z, -x * .07); h.tag = document.createElement('div'); h.tag.className = 'tag'; $('labels').append(h.tag);
      if (drop) { h.body.position.y = 9; h.snap('leap'); const q = h; st.wait(.05 + i * .05).then(() => st.tween(.45, k => { q.body.position.y = 9 * (1 - k * k); })).then(() => { q.snap('kneel'); Snd.land(); st.fx.ring(q.at(.05), GLOW[q.stage], 1.9, .6); st.fx.beam(q.at(0), 0xffd36a, .45, 10, .7); st.fx.burst(q.at(.1), 24, [0xffe2a0, 0xffffff], { sp: 3, size: .1 }); return st.wait(.5); }).then(() => { q.pose('cheer', 6); return st.wait(1.1); }).then(() => q.pose('hero', 5)); } }
    h.tx = x; h.tz = z; h.tag.innerHTML = `${p.id === S.hostId ? '<i>★</i>' : ''}${esc(p.name)}${p.bot ? '<small>бот</small>' : ''}`; h.tag.classList.toggle('me', p.id === S.you); h.tag.classList.toggle('off', !p.online); h.tag.style.setProperty('--h', hueCss(p.hue)); });
  const n = o.length, half = Math.max(1.5, ...P.map(p => Math.abs(p[0]))) + .9; st.look({ at: V(0, 1.15, .7), az: 0, el: n > 5 ? .2 : .05, w: half * 2, h: n > 5 ? 3.7 : 3, drift: .14, rate: 2.5 }, false);
}
st.updaters.add(dt => { for (const h of actors.values()) if (h.tx !== undefined) { const k = 1 - Math.exp(-6 * dt); h.root.position.x += (h.tx - h.root.position.x) * k; h.root.position.z += (h.tz - h.root.position.z) * k; } });

// ================= сеть =================
function connect() {
  if (location.protocol === 'file:') return toast('Это онлайн-игра: запустите npm start и откройте http://localhost:3000', 15000);
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host); } catch { return setTimeout(connect, 3000); }
  ws.onopen = () => { document.body.classList.add('online'); retry = 500; const s = JSON.parse(store.get('session') || 'null'); if (s) send({ t: 'resume', ...s }); else if (want) { send(want); want = null; } };
  ws.onclose = () => { document.body.classList.remove('online'); setTimeout(connect, retry); retry = Math.min(5000, retry * 1.6); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
}
const send = m => ws?.readyState === 1 && (ws.send(JSON.stringify(m)), true); setInterval(() => send({ t: 'ping' }), 20000);
function onMsg(m) {
  if (m.serverNow) offset = m.serverNow - Date.now();
  if (m.t === 'joined') { store.set('session', JSON.stringify({ code: m.code, id: m.id, secret: m.secret })); history.replaceState(null, '', '?room=' + m.code); if (m.resumed) toast('Вы снова в игре'); }
  else if (m.t === 'resumeFail') { store.set('session', null); S = null; render(); if (want) { send(want); want = null; } }
  else if (m.t === 'error') { toast(m.msg); busy(false); } else if (m.t === 'state') { S = m; busy(false); render(); } else if (m.t === 'event') onEvent(m);
}
// ================= бой =================
let D = null, hold = 0, holdT = null, shownQ = '', revealed = '', hpShown = {}, last = null;
const view = () => S?.myDuel || S?.watch, mine = d => !!d && (d.a === S.you || d.b === S.you), leftId = d => d.b === S.you ? d.b : d.a, rightId = d => d.b === S.you ? d.a : d.b;
function startDuel(d) {
  D = { id: d.id, l: leftId(d), r: rightId(d), mine: mine(d) }; mode = ''; enter('duel', d.arena); const a = pl(D.l), b = pl(D.r); bt.setup(a, b); bt.frame({}, true); hpShown = { ...d.hp }; shownQ = ''; setHud(d); hp(true); $('quiz').classList.remove('up'); layout();
  $('hud').classList.remove('on'); const A = ARENAS.find(x => x.key === d.arena);
  if (d.phase === 'intro') { big(d.isFinal ? 'Финал' : 'Раунд ' + S.round, A.name + ' · ' + A.place, 1700); const id = d.id; bt.intro(h => { const el = $('plate'); if (!h) { el.classList.remove('on'); $('hud').classList.add('on'); big('В бой!', '', 1300, 'go'); Snd.start(); return; } el.classList.remove('on'); void el.offsetWidth; el.style.setProperty('--h', hueCss(h.hue)); el.className = 'plate on ' + (h === bt.L ? 'l' : 'r'); el.innerHTML = `<b>${esc(h.p.name)}</b><span>${STAGES[h.stage]}</span>`; }); }
  else { $('hud').classList.add('on'); $('plate').className = 'plate'; }
}
function setHud(d) { for (const [s, id] of [['L', D.l], ['R', D.r]]) { const p = pl(id); $('nm' + s).textContent = p?.name || '—'; $('st' + s).textContent = STAGES[p?.stage || 0] + (p?.bot ? ' · бот' : ''); $('hud' + s).style.setProperty('--h', hueCss(p?.hue || 0)); } $('watching').classList.toggle('hidden', D.mine); }
function hp(now) { for (const [s, id] of [['L', D.l], ['R', D.r]]) { const v = Math.max(0, hpShown[id]), b = $('hp' + s); b.style.setProperty('--v', v / 100); b.classList.toggle('low', v <= 30); if (now) { b.classList.add('now'); requestAnimationFrame(() => b.classList.remove('now')); } $('hpt' + s).textContent = v; } }
function onHit(h, dmg, crit, kind) { hpShown[h.id] = Math.max(0, hpShown[h.id] - dmg); hp(); const p = st.project(h.at(2.15)), e = document.createElement('div'); e.className = 'dmg' + (crit ? ' crit' : '') + (kind ? ' trap' : ''); e.innerHTML = `${crit ? '<small>крит!</small>' : kind ? '<small>ошибка</small>' : ''}−${dmg}`; e.style.left = Math.min(innerWidth - 70, Math.max(70, p.x)) + 'px'; e.style.top = Math.max(110, p.y) + 'px'; $('labels').append(e); setTimeout(() => e.remove(), 1500); const b = $('hud' + (h === bt.L ? 'L' : 'R')); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
function onEvent(e) {
  if (!S) return; const d = view();
  if (e.kind === 'tournamentStart') { Snd.bell(); }
  else if (e.kind === 'sudden') { big('Ничья!', 'Решающий вопрос', 1600); Snd.bell(); }
  else if (e.kind === 'reveal') { if (D && e.duelId === D.id) reveal(e.reveal); }
  else if (e.kind === 'duelEnd' && D && e.duelId === D.id && mode === 'duel') {
    const me = D.mine, won = e.winner === S.you, W = nm(e.winner), why = { ko: 'Соперник повержен', hp: 'Больше здоровья после всех вопросов', forfeit: 'Соперник покинул бой', tiebreak: 'Точнее и быстрее отвечал' }[e.reason] || '';
    $('hud').classList.remove('on'); hold = Date.now() + (e.levelUp ? 6700 : 4700); $('quiz').classList.remove('up'); layout(); clearTimeout(holdT); holdT = setTimeout(() => { hold = 0; D = null; render(); }, e.levelUp ? 6750 : 4750); me && !won ? setTimeout(Snd.lose, 1200) : setTimeout(Snd.win, 1200);
    bt.finale(e.winner, e.stage, e.levelUp, n => n ? big(e.stageName, (me && won ? 'Ваш герой' : W) + ' – новая ступень ' + (e.stage + 1) + '/6', 2900, 'evo') : big(me ? (won ? (e.isFinal ? 'Чемпион!' : 'Победа!') : 'Поражение') : 'Победа!', me ? (won ? why : W + ' проходит дальше') : W + (e.isFinal ? ' – чемпион' : ' проходит дальше'), e.levelUp ? 1900 : 2600, me && !won ? 'lose' : 'win'));
  }
  else if (e.kind === 'tournamentEnd') last = null;
}
function reveal(r) {
  const key = D.id + ':' + r.num; if (revealed === key) return; revealed = key; const m = r.res[S.you], O = [...$('opts').children];
  O.forEach((b, i) => { b.disabled = true; if (r.correct === null) return; if (i === r.correct) b.classList.add('right'); else if (m && i === m.choice) b.classList.add('wrong'); else b.classList.add('dim'); });
  const x = $('explain'); if (r.correct !== null) { x.innerHTML = `<b>${!m ? 'Верный ответ: ' + ABC[r.correct] + '.' : m.correct ? 'Верно!' : m.timeout ? 'Время вышло.' : 'Неверно.'}</b> ${esc(r.explain)}`; x.className = 'explain on ' + (!m ? '' : m.correct ? 'ok' : 'no'); }
  if (m) m.correct ? Snd.right() : Snd.wrong(); $('quiz').classList.add('min'); layout(); bt.reset(); const id = D.id; bt.reveal(r).then(() => { if (D && D.id === id && !hold) { hpShown = { ...r.hp }; hp(); } });
}
function question(d) {
  const key = d.id + ':' + d.num, q = d.question; if (shownQ !== key) { shownQ = key; hpShown = { ...d.hp }; hp(); bt.reset(); $('plate').className = 'plate'; bt.frame(); bt.L.pose('guard', 8); bt.R.pose('guard', 8); $('qtext').textContent = q.text; $('qmeta').textContent = (d.sudden ? 'Решающий вопрос' : `Вопрос ${d.num} из ${d.total}`) + ' · ' + LV[q.level]; $('explain').className = 'explain'; $('explain').textContent = ''; $('quiz').classList.remove('min'); $('opts').innerHTML = q.options.map((o, i) => `<button class="opt" style="--i:${i}"><i>${ABC[i]}</i><span>${esc(o)}</span></button>`).join(''); [...$('opts').children].forEach((b, i) => b.onclick = () => answer(i)); $('quiz').classList.add('up'); $('hud').classList.add('on'); D.ready = {}; Snd.pop(); layout(); }
  [...$('opts').children].forEach((b, i) => { b.disabled = !D.mine || d.myAnswer !== null; b.classList.toggle('picked', D.mine && d.myAnswer === i); });
  for (const id of [d.a, d.b]) if (d.answered?.[id] && !D.ready[id]) { D.ready[id] = 1; bt.ready(id); Snd.pop(); } $('rdL').classList.toggle('on', !!d.answered?.[D.l]); $('rdR').classList.toggle('on', !!d.answered?.[D.r]);
}
function answer(i) { const d = S?.myDuel; if (!d || d.phase !== 'question' || d.myAnswer !== null || $('opts').children[i]?.disabled) return; Snd.click(); if (send({ t: 'answer', duelId: d.id, num: d.num, choice: i })) [...$('opts').children].forEach((b, j) => { b.disabled = true; b.classList.toggle('picked', j === i); }); }

// ================= экраны =================
function render() {
  if (!S) { D = null; show('home'); sceneHome(); layout(); return; }
  if (hold > Date.now()) return; $('room').textContent = S.code;
  if (S.state === 'lobby') { D = null; show('lobby'); const f = enter('lobby', ARENAS[(S.players.length ? 0 : 0)].key); lobby(); layout(); squad(S.players, true); if (f) st.look(st.shot, true); return; }
  if (S.state === 'finished') { D = null; show('final'); final(); layout(); return; }
  const d = view();
  if (d) { show('duel'); if (!D || D.id !== d.id) startDuel(d); if (d.phase === 'question') question(d); else { $('rdL').classList.remove('on'); $('rdR').classList.remove('on'); if (d.phase === 'reveal' && d.reveal) reveal(d.reveal); } bracket(); return; }
  D = null; show('between'); const alive = S.bracket.at(-1).filter(m => m.winner).map(m => pl(m.winner)).filter(Boolean); const f = enter('between', st.A?.key || 'alps'); layout(); squad(alive.length ? alive : S.players, false); if (f) { st.look(st.shot, true); actors.forEach(h => h.pose('cheer', 5)); } bracket(); betweenText();
}
function show(id) { for (const s of ['home', 'lobby', 'duel', 'between', 'final']) $(s).classList.toggle('hidden', s !== id); $('room').classList.toggle('hidden', !S); $('leave').classList.toggle('hidden', !S); }
let qrFor = '';
function lobby() {
  const host = S.hostId === S.you, link = `${location.origin}${location.pathname}?room=${S.code}`, n = S.players.filter(p => p.online).length; $('code').innerHTML = [...S.code].map(c => `<span>${c}</span>`).join(''); if (qrFor !== link) { qrFor = link; const q = qrcode(0, 'M'); q.addData(link); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } $('link').value = link;
  $('count').textContent = `${S.players.length} / 20`; $('hostBox').classList.toggle('hidden', !host); $('guestBox').classList.toggle('hidden', host); [...$('qseg').children].forEach(b => b.classList.toggle('on', +b.dataset.q === S.settings.questions)); $('start').disabled = n < 2; $('hint').textContent = n < 2 ? 'Нужен ещё один игрок – или добавьте бота.' : 'Пары составятся случайно.'; const bots = S.players.filter(p => p.bot).length; $('botN').textContent = bots; $('botM').disabled = !bots; $('botP').disabled = S.players.length >= 20;
}
const roundName = (r, i, all) => r.length === 1 ? 'Финал' : 'Раунд ' + (i + 1);
function bracketHtml() { if (!S?.bracket) return ''; let h = S.bracket.map((r, i) => `<div class="rd"><h4>${roundName(r, i)}</h4>${r.map(m => { const s = (id, v) => `<div class="sl ${m.winner ? m.winner === id ? 'w' : 'x' : ''} ${id === S.you ? 'me' : ''}"><span>${esc(nm(id))}</span>${m.status === 'live' ? `<em style="--v:${(v ?? 100) / 100}"></em>` : ''}</div>`; return `<div class="mt ${m.status}">${s(m.a, m.hpA)}${m.b ? s(m.b, m.hpB) : '<div class="sl n">без боя</div>'}</div>`; }).join('')}</div>`).join(''); let n = S.bracket.at(-1).length; while (n > 1 && S.state !== 'finished') { n = Math.ceil(n / 2); h += `<div class="rd"><h4>${n === 1 ? 'Финал' : 'Далее'}</h4>${'<div class="mt q"><div class="sl n">?</div><div class="sl n">?</div></div>'.repeat(n)}</div>`; } return h; }
function bracket() { const h = bracketHtml(); for (const id of ['brA', 'brB']) $(id).innerHTML = h; }
function betweenText() { if (mode !== 'between' || !S) return; const s = S.nextRoundAt ? Math.max(0, Math.ceil((S.nextRoundAt - now()) / 1000)) : null, last = S.bracket?.at(-1) || [], bye = last.find(m => m.status === 'bye' && m.a === S.you); $('btT').textContent = !S.inTournament ? 'Вы зритель' : S.eliminated ? 'Вы выбыли' : bye ? 'Проход без боя' : 'Вы проходите дальше!'; $('btS').textContent = s !== null ? `Следующий раунд через ${s} с` : 'Ждём окончания боёв'; }
setInterval(betweenText, 400);
let fwT = null;
function final() {
  bracket(); const T = (S.standings || []).slice(0, 3).map(s => pl(s.id)), ch = pl(S.champion); $('chName').textContent = ch?.name || 'Турнир завершён'; $('chSub').textContent = ch ? (ch.id === S.you ? 'Вы – чемпион турнира!' : 'Чемпион турнира') + ' · ' + STAGES[ch.stage] : ''; $('stand').innerHTML = (S.standings || []).map((s, i) => `<li class="${s.id === S.you ? 'me' : ''}"><b>${i + 1}</b><span>${esc(nm(s.id))}</span><small>${i ? 'раунд ' + s.round : 'чемпион'}</small></li>`).join(''); const host = S.hostId === S.you; $('again').classList.toggle('hidden', !host); $('againW').classList.toggle('hidden', host);
  if (!enter('final', 'berlin')) return; const pos = [[0, 1.05, .2, 1.05], [-1.9, .62, .5, .62], [1.9, .38, .5, .38]], C = [0xffbe45, 0xc9d3e0, 0xc67a3d]; T.forEach((p, i) => { if (!p) return; const [x, y, z, h] = pos[i], K = new Kit(), g = { c: C[i], m: 1, r: .24 }; K.add(cyl(.85, .95, h, 40), { c: 0x20223a, r: .35, m: .4 }, [x, h / 2, z]).add(tor(.86, .05, Math.PI * 2, 48), g, [x, h, z], [Math.PI / 2, 0, 0]).add(tor(.95, .05, Math.PI * 2, 48), g, [x, .05, z], [Math.PI / 2, 0, 0]); const m = K.mesh(uber()); st.scene.add(m); extra.push(m); const a = actor(p.id, p.stage, p.hue, i ? 'hero' : 'cheer', x, z, -x * .12, y); a.tag = document.createElement('div'); a.tag.className = 'tag' + (p.id === S.you ? ' me' : ''); a.tag.style.setProperty('--h', hueCss(p.hue)); a.tag.innerHTML = `<i>${i + 1}</i>${esc(p.name)}`; $('labels').append(a.tag); });
  st.look({ at: V(0, 1.75, .3), az: .1, el: .0, w: 5.6, h: 4.2, drift: .4, from: 1.6 }, true); st.A.cheer(3); Snd.win(); const pop = () => { if (mode !== 'final') return clearInterval(fwT); st.fx.confetti(V(0, 5, .5), 90, 3.5); st.A.cheer(2); const c = actors.get(S?.champion); if (c) st.fx.beam(c.at(0), 0xffd36a, .8, 18, 2); }; clearInterval(fwT); fwT = setInterval(pop, 4200); setTimeout(pop, 350);
}
// свободная область экрана (не закрытая интерфейсом) – туда камера вписывает сцену
function layout() {
  const w = innerWidth, h = innerHeight, F = { l: 0, r: 0, t: 0, b: 0 }, port = w < 860 && h > w * .75, R = id => $(id).getBoundingClientRect(); if (mode === 'home') port ? F.b = 1 - Math.max(.28, R('homeCard').top / h) : F.l = R('homeCard').right / w; else if (mode === 'lobby') port ? F.b = 1.05 - Math.max(.3, R('lobbyCard').top / h) : F.l = R('lobbyCard').right / w; else if (mode === 'between') F.b = Math.min(.55, 1 - R('btCard').top / h); else if (mode === 'final') port ? F.b = 1.05 - Math.max(.38, R('finCard').top / h) : F.r = 1 - R('finCard').left / w; else if (mode === 'duel') { F.t = $('hud').classList.contains('on') ? 82 / h : 0; if ($('quiz').classList.contains('up')) F.b = Math.min(.62, $('quiz').offsetHeight / h); }
  if (mode !== 'duel') F.t = 60 / h; st.free = F;
}
addEventListener('resize', layout);
let bigT; function big(t, s, ms, cls = '') { const e = $('big'); e.className = 'big'; void e.offsetWidth; e.innerHTML = `<b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}`; e.className = 'big on ' + cls; clearTimeout(bigT); bigT = setTimeout(() => e.className = 'big', ms); }
let toT; function toast(t, ms = 3200) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toT); toT = setTimeout(() => $('toast').classList.remove('on'), ms); }
const busy = b => ['create', 'solo', 'join'].forEach(i => $(i).disabled = b);

// ================= кнопки =================
function go(m) { Snd.unlock(); const n = $('name').value.trim(); if (!n) { toast('Введите имя героя'); $('name').focus(); return; } store.set('name', n); if (ws?.readyState !== 1) return toast('Сервер просыпается, это занимает до минуты. Попробуйте ещё раз чуть позже.', 6000); Snd.click(); store.set('session', null); busy(true); setTimeout(() => busy(false), 6000); send({ ...m, name: n }); }
$('create').onclick = () => go({ t: 'create' }); $('solo').onclick = () => go({ t: 'solo' }); $('join').onclick = () => { const c = $('cin').value.trim().toUpperCase(); if (c.length !== 4) return toast('Код комнаты – 4 символа'); go({ t: 'join', code: c }); };
$('cin').onkeydown = e => { if (e.key === 'Enter') $('join').click(); }; $('name').onkeydown = e => { if (e.key === 'Enter') $($('cin').value ? 'join' : 'create').click(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('link').value); toast('Ссылка скопирована'); } catch { $('link').select(); toast('Скопируйте ссылку вручную'); } };
[...$('qseg').children].forEach(b => b.onclick = () => { Snd.click(); send({ t: 'settings', questions: +b.dataset.q }); }); $('botP').onclick = () => { Snd.click(); send({ t: 'bots', d: 1 }); }; $('botM').onclick = () => { Snd.click(); send({ t: 'bots', d: -1 }); };
$('start').onclick = () => { Snd.unlock(); Snd.click(); send({ t: 'start' }); }; $('again').onclick = () => { Snd.click(); send({ t: 'toLobby' }); }; $('leave').onclick = () => { if (S?.state === 'tournament' && S.myDuel && !$('leave').dataset.sure) { $('leave').dataset.sure = 1; toast('Нажмите ещё раз, чтобы выйти. Бой будет проигран.'); setTimeout(() => delete $('leave').dataset.sure, 3200); return; } send({ t: 'leave' }); store.set('session', null); S = null; hold = 0; document.body.classList.remove('invited'); $('join').textContent = 'Войти'; clearTimeout(holdT); history.replaceState(null, '', location.pathname); $('quiz').classList.remove('up'); render(); };
const sIcon = () => $('snd').classList.toggle('mute', !Snd.on); $('snd').onclick = () => { Snd.toggle(); sIcon(); }; sIcon();
const QN = ['Авто', 'Высокая', 'Низкая']; let qi = +(store.get('q') || 0); const setQ = () => { $('gfx').textContent = 'Графика: ' + QN[qi].toLowerCase(); if (qi === 0) st.quality(matchMedia('(pointer:coarse)').matches ? 2 : 3, true); else st.quality(qi === 1 ? 3 : 0); }; $('gfx').onclick = () => { qi = (qi + 1) % 3; store.set('q', qi); setQ(); }; setQ();
$('brBtn').onclick = () => $('brPanel').classList.toggle('on');
addEventListener('pointerdown', () => Snd.unlock(), { once: true }); addEventListener('keydown', e => { if (!S?.myDuel || e.target.tagName === 'INPUT') return; const i = '1234'.indexOf(e.key); if (i >= 0) answer(i); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { D = null; if (mode === 'duel' && !hold) { mode = ''; } render(); } });

// экран телефона не гаснет, пока идёт игра
let lock = null; const awake = async () => { try { if (S && !document.hidden && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { lock = null; } };
document.addEventListener('visibilitychange', awake); addEventListener('pointerup', awake); setInterval(awake, 5000);

// ================= кадр =================
let tick = -1; const vv = new THREE.Vector3();
function frame(dt) {
  st.step(dt); for (const h of actors.values()) if (h.tag) { const p = st.project(h.at(-.12, vv)); h.tag.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,0)`; }
  const d = mode === 'duel' ? view() : null; if (d?.phase === 'question' && d.question && D) { const l = Math.max(0, d.question.endsAt - now()), s = Math.ceil(l / 1000); $('ring').style.strokeDashoffset = 100 - l / 100; $('sec').textContent = s; const hot = s <= 3 && l > 0; $('timer').classList.toggle('hot', hot); document.body.classList.toggle('danger', hot && D.mine && d.myAnswer === null); if (s !== tick && hot) Snd.tick(); tick = s; if (!l && D.mine) [...$('opts').children].forEach(b => b.disabled = true); } else if (tick !== -1) { tick = -1; document.body.classList.remove('danger'); $('sec').textContent = ''; $('ring').style.strokeDashoffset = 100; $('timer').classList.remove('hot'); }
  st.render();
}
let T0 = performance.now(); function loop(t) { requestAnimationFrame(loop); const dt = Math.max(0, (t - T0) / 1000); T0 = t; frame(dt); }
$('name').value = store.get('name') || ''; if (Q.get('room')) { const c = Q.get('room').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); $('cin').value = c; if (c.length === 4) { document.body.classList.add('invited'); $('join').textContent = 'Войти в игру'; } }
$('other').onclick = () => { document.body.classList.remove('invited'); $('join').textContent = 'Войти'; $('cin').value = ''; layout(); };
window.DP3 = { st, bt, frame, get S() { return S; }, get mode() { return mode; } };
(document.fonts?.load ? Promise.race([Promise.all([document.fonts.load('700 30px Unbounded', 'WИ'), document.fonts.load('500 16px Manrope', 'Wи')]), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve()).catch(() => {}).then(() => { render(); connect(); requestAnimationFrame(t => { T0 = t; loop(t); $('boot').classList.add('done'); setTimeout(() => $('boot').remove(), 900); }); });
