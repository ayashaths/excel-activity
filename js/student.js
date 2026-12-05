// =====================================================================
//  EXCEL QUEST – student interface
// =====================================================================
import { rpc, joinRoom, serverClock, configured } from './supa.js';
import { MISSIONS, missionByNumber } from './missions.js';
import { renderQuestion, renderReview, isAnswered } from './activities.js';
import { esc, $, $$, AVATARS, robotSVG, sfx, confetti, toast, titleFor, clock, fmtTime, trophy, isMuted, setMuted } from './fx.js';

const STORE = 'eq_student';
const POLL_MS = 6000;

let me = null;            // { student_id, secret, code, name, avatar }
let state = null;         // last student_state()
let offset = 0;           // server clock - device clock
let room = null;
let stageKey = '';
let lastOk = 0;
let refreshing = false, refreshAgain = false;
let play = null;          // current mission play session
let timerId = null;
let shownBadges = new Set();
let badgesInit = false;
let lastMissionSplash = 0;

// ---------------- join screen ----------------
const params = new URLSearchParams(location.search);
$('#joinRobot').innerHTML = robotSVG('happy', 110);
let avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
$('#avatars').innerHTML = AVATARS.map(a => `<button type="button" class="avatar-opt" role="radio" data-a="${a}">${a}</button>`).join('');
const paintAvatar = () => $$('.avatar-opt').forEach(b => { b.classList.toggle('on', b.dataset.a === avatar); b.setAttribute('aria-checked', b.dataset.a === avatar); });
$('#avatars').addEventListener('click', e => { const b = e.target.closest('.avatar-opt'); if (b) { avatar = b.dataset.a; sfx.click(); paintAvatar(); } });
paintAvatar();
if (params.get('code')) $('#code').value = params.get('code').toUpperCase().slice(0, 6);
$('#code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

function readStore() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { return null; } }
function writeStore(v) { try { v ? localStorage.setItem(STORE, JSON.stringify(v)) : localStorage.removeItem(STORE); } catch { /* ignore */ } }

$('#joinForm').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = $('#joinMsg'), btn = $('#joinBtn');
  msg.textContent = '';
  if (!configured) { msg.textContent = 'This game is not connected to its database yet. Tell your teacher.'; return; }
  const code = $('#code').value.trim().toUpperCase(), name = $('#name').value.trim();
  if (code.length < 4) { msg.textContent = 'Please type the classroom code.'; return; }
  if (name.length < 2) { msg.textContent = 'Please type your full name.'; return; }
  btn.disabled = true; btn.textContent = 'Joining…';
  try {
    const r = await rpc('join_session', { p_code: code, p_name: name, p_avatar: avatar });
    me = r; writeStore(r);
    sfx.start();
    enterGame();
  } catch (err) {
    msg.textContent = err.message; sfx.wrong();
  } finally { btn.disabled = false; btn.textContent = 'JOIN THE QUEST 🚀'; }
});

// ---------------- game ----------------
function enterGame() {
  $('#join').classList.add('hidden');
  $('#game').classList.remove('hidden');
  history.replaceState(null, '', `?code=${encodeURIComponent(me.code)}`);
  room?.close();
  room = joinRoom(me.code, {
    onPing: p => { if (p.kind === 'state' || p.kind === 'leaderboard') scheduleRefresh(); },
    onStatus: s => { if (s === 'SUBSCRIBED') room.send({ kind: 'student', id: me.student_id }); }
  });
  refresh();
  clearInterval(window.__poll);
  window.__poll = setInterval(refresh, POLL_MS);
  clearInterval(window.__conn);
  window.__conn = setInterval(paintConn, 1000);
}

let pingTimer = null;
function scheduleRefresh() {
  clearTimeout(pingTimer);
  pingTimer = setTimeout(refresh, 150 + Math.random() * 600); // spread the class's requests
}

async function refresh() {
  if (!me) return;
  if (refreshing) { refreshAgain = true; return; }
  refreshing = true;
  try {
    const s = await rpc('student_state', { p_student: me.student_id, p_secret: me.secret });
    offset = serverClock(s.server_now);
    lastOk = Date.now();
    state = s;
    render();
  } catch (err) {
    if (err.code === 'NOT_AUTHORIZED') {
      writeStore(null); me = null; room?.close(); clearInterval(window.__poll);
      $('#game').classList.add('hidden'); $('#join').classList.remove('hidden');
      $('#joinMsg').textContent = 'Please join again.';
    }
  } finally {
    refreshing = false;
    paintConn();
    if (refreshAgain) { refreshAgain = false; refresh(); }
  }
}

function paintConn() {
  const el = $('#conn'); if (!el) return;
  const fresh = Date.now() - lastOk < POLL_MS * 2 + 2000 && navigator.onLine !== false;
  el.classList.toggle('ok', fresh); el.classList.toggle('bad', !fresh);
  el.querySelector('span').textContent = fresh ? 'Connected' : 'Reconnecting…';
}
window.addEventListener('online', () => refresh());
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

// ---------------- rendering ----------------
const now = () => Date.now() + offset;
function deadline() {
  const se = state.session;
  if (!se.released_at || !se.time_limit) return null;
  return new Date(se.released_at).getTime() + se.time_limit * 1000;
}

function render() {
  paintTop();
  paintMap();
  const se = state.session;
  const expired = se.activity_state === 'open' && deadline() && now() >= deadline() && !state.submission;
  let view;
  if (se.status === 'lobby') view = 'lobby';
  else if (se.status === 'ended') view = 'ended';
  else if (state.submission) view = 'results';
  else if (se.activity_state === 'waiting') view = 'waiting';
  else if (se.activity_state === 'locked') view = 'locked';
  else if (expired) view = 'timeup';
  else view = 'play';
  const key = view + '|' + se.current_mission;
  if (key !== stageKey) {
    stageKey = key;
    stopTimer();
    ({ lobby: viewLobby, waiting: viewWaiting, play: viewPlay, results: viewResults, locked: viewLocked, timeup: viewTimeUp, ended: viewEnded })[view]();
  }
  paintLive();
  showNewBadges();
}

// parts of the screen that update without redrawing (so students never lose their place)
function paintLive() {
  const box = $('#lbBox');
  if (box) {
    const html = state.session.show_leaderboard || state.session.status === 'ended' ? leaderboardHTML(state.leaderboard, { compact: state.session.status !== 'ended' }) : '';
    if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
  }
  const cs = $('#classSize');
  if (cs) cs.textContent = `${state.session.class_size} player${state.session.class_size === 1 ? '' : 's'} joined`;
}

function paintTop() {
  const m = state.me;
  $('#pAvatar').textContent = m.avatar;
  $('#pName').textContent = m.name;
  $('#pTitle').textContent = titleFor(m.points || 0);
  $('#pStars').textContent = m.stars || 0;
  $('#pPoints').textContent = m.points || 0;
  $('#pBadges').innerHTML = (state.badges || []).map(b => `<span title="${esc(b.name)}">${b.icon}</span>`).join('');
  $('#muteBtn').textContent = isMuted() ? '🔇' : '🔊';
}
$('#muteBtn').addEventListener('click', () => { setMuted(!isMuted()); $('#muteBtn').textContent = isMuted() ? '🔇' : '🔊'; });

function paintMap() {
  const done = new Map((state.completed || []).map(c => [c.mission, c]));
  const cur = state.session.current_mission;
  $('#map').innerHTML = `<div class="map-path"></div>` + MISSIONS.map(m => {
    const d = done.get(m.n);
    const cls = d ? 'done' : m.n === cur && state.session.status === 'playing' ? 'current' : m.n < cur ? 'missed' : 'locked';
    return `<div class="map-node ${cls}" style="--c:${m.color}">
      <div class="node-icon">${d ? m.icon : cls === 'current' ? m.icon : cls === 'missed' ? '⏰' : '🔒'}</div>
      <div class="node-label">${m.n}. ${esc(m.title)}</div>
      <div class="node-stars">${d ? '⭐'.repeat(d.stars) : ''}</div></div>`;
  }).join('');
}

function leaderboardHTML(rows, opts = {}) {
  if (!rows || !rows.length) return '';
  return `<div class="card lb-card ${opts.compact ? 'compact' : ''}"><h3>🏆 Class Leaderboard</h3><ol class="lb">
    ${rows.map(r => `<li class="${r.me ? 'me' : ''} pos${r.position}"><span class="lb-pos">${trophy(r.position) || r.position}</span>
      <span class="lb-av">${r.avatar}</span><span class="lb-name">${esc(r.name)}${r.me ? ' (you)' : ''}</span>
      <span class="lb-badges">${(r.badges || []).map(b => b.icon).join('')}</span><span class="lb-pts">${r.points}</span></li>`).join('')}
  </ol></div>`;
}

function robotSays(text, mood = 'happy') {
  return `<div class="robot-row">${robotSVG(mood, 96)}<div class="bubble">${text}</div></div>`;
}

function viewLobby() {
  $('#stage').innerHTML = `<div class="center-col pop-in">
    <div class="card hero-card">
      ${robotSays(`Welcome, <b>${esc(state.me.name)}</b>! I’m <b>Gridly</b>, your robot guide. 🤖<br>Six Excel missions are waiting for you.`)}
      <div class="big-avatar bounce">${state.me.avatar}</div>
      <h2>You’re in! 🎉</h2>
      <p class="waiting-dots">Waiting for your teacher to start the game<span>.</span><span>.</span><span>.</span></p>
      <p class="muted">Room code <b>${esc(state.session.code)}</b> · <span id="classSize"></span></p>
    </div></div>`;
}

function missionCard(m, extra = '') {
  return `<div class="card mission-card" style="--c:${m.color}">
    <div class="mission-badge">${m.icon}</div>
    <div class="mission-kicker">MISSION ${m.n} OF 6</div>
    <h2>${esc(m.title)}</h2><p class="mission-topic">${esc(m.topic)}</p>
    <ul class="learn">${m.learn.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${extra}</div>`;
}

function viewWaiting() {
  const m = missionByNumber(state.session.current_mission);
  $('#stage').innerHTML = `<div class="center-col pop-in">
    ${robotSays(esc(m.robot))}
    ${missionCard(m, `<p class="waiting-dots strong">Get ready! Your teacher will release this mission soon<span>.</span><span>.</span><span>.</span></p>`)}
    <div id="lbBox"></div></div>`;
}

function viewLocked() {
  const m = missionByNumber(state.session.current_mission);
  $('#stage').innerHTML = `<div class="center-col pop-in"><div class="card hero-card">
    ${robotSays(`Mission ${m.n} is locked. You did not send any answers this time – that’s OK!<br>Get ready for the next mission. 💪`, 'think')}
    <p class="waiting-dots">Waiting for your teacher<span>.</span><span>.</span><span>.</span></p></div></div>`;
}

function viewTimeUp() {
  $('#stage').innerHTML = `<div class="center-col pop-in"><div class="card hero-card">
    ${robotSays('⏰ Time’s up! Your answers are being saved…', 'wow')}
    <p class="waiting-dots">Waiting for your teacher<span>.</span><span>.</span><span>.</span></p></div></div>`;
  if (play && !play.submitting && Object.keys(play.answers).length) submit(true);
}

// ---------------- play a mission ----------------
function draftKey(n) { return `eq_draft_${me.student_id}_${n}`; }

function viewPlay() {
  const n = state.session.current_mission;
  const m = missionByNumber(n);
  if (!play || play.mission !== n) {
    let answers = state.draft && Object.keys(state.draft).length ? state.draft : null;
    if (!answers) { try { answers = JSON.parse(localStorage.getItem(draftKey(n)) || 'null'); } catch { answers = null; } }
    answers = answers || {};
    const first = m.questions.findIndex(q => !isAnswered(q, answers[q.id]));
    play = { mission: n, answers, qi: first < 0 ? 0 : first, submitting: false, saveTimer: null, warned: false };
  }
  if (lastMissionSplash !== n) {
    lastMissionSplash = n;
    sfx.start();
    $('#stage').innerHTML = `<div class="splash" style="--c:${m.color}"><div class="splash-icon">${m.icon}</div>
      <div class="splash-kicker">NEW MISSION!</div><div class="splash-title">${esc(m.title)}</div></div>`;
    setTimeout(() => { if (stageKey.startsWith('play|' + n)) drawPlay(); }, 1600);
    return;
  }
  drawPlay();
}

function drawPlay() {
  const m = missionByNumber(play.mission);
  const total = m.questions.length;
  $('#stage').innerHTML = `<div class="play pop-in" style="--c:${m.color}">
    <div class="play-head">
      <div class="play-title"><span class="play-icon">${m.icon}</span><div><div class="mission-kicker">MISSION ${m.n}</div><b>${esc(m.title)}</b></div></div>
      <div class="timer" id="timer"><span>⏱</span><b id="timerTxt">--:--</b></div>
    </div>
    <div class="q-dots" id="qdots"></div>
    <div class="card q-card" id="qcard"></div>
    <div class="play-nav">
      <button class="btn btn-ghost" id="prevBtn" type="button">◀ Back</button>
      <span class="q-count" id="qcount"></span>
      <button class="btn btn-go" id="nextBtn" type="button">Next ▶</button>
    </div></div>`;
  $('#prevBtn').onclick = () => go(play.qi - 1);
  $('#nextBtn').onclick = () => play.qi < total - 1 ? go(play.qi + 1) : confirmSubmit();
  $('#qdots').addEventListener('click', e => { const d = e.target.closest('[data-i]'); if (d) go(+d.dataset.i); });
  drawQuestion();
  startTimer();
}

function go(i) {
  const m = missionByNumber(play.mission);
  if (i < 0 || i >= m.questions.length) return;
  play.qi = i; sfx.click(); drawQuestion();
}

function drawQuestion() {
  const m = missionByNumber(play.mission);
  const q = m.questions[play.qi];
  const total = m.questions.length;
  renderQuestion(q, $('#qcard'), play.answers[q.id], v => {
    play.answers[q.id] = v;
    paintDots(); queueSave();
  }, me.student_id);
  $('#qcard').classList.remove('slide-in'); void $('#qcard').offsetWidth; $('#qcard').classList.add('slide-in');
  $('#qcount').textContent = `Task ${play.qi + 1} of ${total}`;
  $('#prevBtn').style.visibility = play.qi === 0 ? 'hidden' : 'visible';
  $('#nextBtn').textContent = play.qi === total - 1 ? 'Submit Mission 🚀' : 'Next ▶';
  $('#nextBtn').classList.toggle('btn-submit', play.qi === total - 1);
  paintDots();
}

function paintDots() {
  const m = missionByNumber(play.mission);
  $('#qdots').innerHTML = m.questions.map((q, i) =>
    `<button type="button" class="q-dot ${isAnswered(q, play.answers[q.id]) ? 'done' : ''} ${i === play.qi ? 'now' : ''}" data-i="${i}" aria-label="Task ${i + 1}">${i + 1}</button>`).join('');
}

function queueSave() {
  try { localStorage.setItem(draftKey(play.mission), JSON.stringify(play.answers)); } catch { /* ignore */ }
  clearTimeout(play.saveTimer);
  const p = play;
  play.saveTimer = setTimeout(async () => {
    try {
      await rpc('save_progress', { p_student: me.student_id, p_secret: me.secret, p_mission: p.mission, p_answers: p.answers });
      room?.send({ kind: 'student', id: me.student_id });
    } catch { /* will retry on next change or submit */ }
  }, 700);
}

function startTimer() {
  stopTimer();
  const tick = () => {
    const d = deadline(); if (!d) return;
    const left = (d - now()) / 1000;
    const el = $('#timerTxt'); if (!el) return stopTimer();
    el.textContent = clock(left);
    $('#timer').classList.toggle('warn', left <= 30);
    $('#timer').classList.toggle('danger', left <= 10);
    if (left <= 10 && left > 0) sfx.tick();
    if (left <= 30 && !play.warned) { play.warned = true; toast('⏳ 30 seconds left!', 'warn'); }
    if (left <= 0) { stopTimer(); if (!play.submitting) { stageKey = ''; render(); } }
  };
  tick();
  timerId = setInterval(tick, 1000);
}
function stopTimer() { clearInterval(timerId); timerId = null; }

function modal(html) { $('#modalCard').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }

function confirmSubmit() {
  const m = missionByNumber(play.mission);
  const missing = m.questions.filter(q => !isAnswered(q, play.answers[q.id])).length;
  modal(`${robotSVG(missing ? 'think' : 'happy', 90)}
    <h3>${missing ? `You still have ${missing} unfinished task${missing > 1 ? 's' : ''}.` : 'Ready to send your answers?'}</h3>
    <p>You can submit <b>only once</b>. Check your answers first!</p>
    <div class="modal-actions"><button class="btn btn-ghost" id="mNo" type="button">Check again</button>
    <button class="btn btn-go" id="mYes" type="button">Submit 🚀</button></div>`);
  $('#mNo').onclick = () => { closeModal(); if (missing) go(m.questions.findIndex(q => !isAnswered(q, play.answers[q.id]))); };
  $('#mYes').onclick = () => { closeModal(); submit(false); };
}

async function submit(auto) {
  if (!play || play.submitting) return;
  play.submitting = true;
  clearTimeout(play.saveTimer);
  const btn = $('#nextBtn'); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    const res = await rpc('submit_mission', { p_student: me.student_id, p_secret: me.secret, p_mission: play.mission, p_answers: play.answers });
    room?.send({ kind: 'student', id: me.student_id });
    try { localStorage.removeItem(draftKey(play.mission)); } catch { /* ignore */ }
    play.justSubmitted = res;
    await refresh();
  } catch (err) {
    play.submitting = false;
    if (['ALREADY_SUBMITTED', 'ACTIVITY_LOCKED', 'NOT_CURRENT_MISSION', 'GAME_NOT_ACTIVE'].includes(err.code)) { toast(err.message, 'warn'); stageKey = ''; refresh(); return; }
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Mission 🚀'; }
    toast(auto ? 'Could not send – retrying…' : 'Could not send your answers. Check your internet and press Submit again.', 'bad', 4000);
    if (auto) setTimeout(() => submit(true), 3000);
  }
}

// ---------------- results ----------------
function viewResults() {
  const sub = state.submission;
  const m = missionByNumber(sub.mission);
  const fresh = play && play.justSubmitted && play.mission === sub.mission;
  const answers = (play && play.mission === sub.mission ? play.answers : null) || state.draft || {};
  const pct = Math.round(100 * sub.correct_count / sub.question_count);
  const msg = pct === 100 ? 'PERFECT! You are an Excel superstar! 🌟' : pct >= 80 ? 'Amazing work! 🎉' : pct >= 60 ? 'Great job! Keep going! 💪' : 'Good try! Let’s learn from the answers below. 📘';
  $('#stage').innerHTML = `<div class="center-col pop-in">
    <div class="card result-card" style="--c:${m.color}">
      <div class="mission-kicker">MISSION ${m.n} COMPLETE ${sub.auto_submitted ? '(saved automatically)' : ''}</div>
      <h2>${msg}</h2>
      <div class="stars-row">${[1, 2, 3].map(i => `<span class="star ${i <= sub.stars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
      <div class="score-big"><span class="count-up" data-to="${sub.total_points}">${fresh ? 0 : sub.total_points}</span> <small>XP</small></div>
      <div class="breakdown">
        <span>✔ ${sub.correct_count}/${sub.question_count} correct = <b>${sub.base_points}</b></span>
        <span>💯 Perfect bonus <b>+${sub.perfect_bonus}</b></span>
        <span>⚡ Speed bonus <b>+${sub.speed_bonus}</b></span>
        <span>⏱ ${fmtTime(sub.time_seconds)}</span>
      </div>
      <div class="badge-earned">${robotSVG('happy', 60)}<div>Badge unlocked: <b>${m.icon} ${esc(m.badge)}</b></div></div>
    </div>
    <div class="card review-card"><h3>📋 Check your answers</h3>
      ${m.questions.map((q, i) => renderReview(q, answers[q.id], sub.results[q.id], i)).join('')}</div>
    <p class="waiting-dots strong">Waiting for your teacher to release the next mission<span>.</span><span>.</span><span>.</span></p>
    <div id="lbBox"></div>
  </div>`;
  if (fresh) {
    play.justSubmitted = null;
    pct >= 60 ? sfx.correct() : sfx.wrong();
    if (pct >= 80) { setTimeout(() => { confetti(); sfx.fanfare(); }, 400); }
    countUp($('.count-up'));
  }
}

function countUp(el) {
  if (!el) return;
  const to = +el.dataset.to, t0 = performance.now();
  (function f(t) { const k = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(f); })(t0);
}

function showNewBadges() {
  const list = state.badges || [];
  if (!badgesInit) { badgesInit = true; list.forEach(b => shownBadges.add(b.code)); return; } // first load: don't replay old badges
  const fresh = list.filter(b => !shownBadges.has(b.code));
  fresh.forEach(b => shownBadges.add(b.code));
  fresh.forEach((b, i) => setTimeout(() => { sfx.badge(); toast(`${b.icon} New badge: ${b.name}!`, 'good', 3500); }, 1200 + i * 900));
}

// ---------------- final screen ----------------
function viewEnded() {
  const m = state.me;
  const pos = m.position;
  if (pos && pos <= 3) setTimeout(() => { confetti(4000); sfx.fanfare(); }, 300);
  $('#stage').innerHTML = `<div class="center-col pop-in">
    <div class="card final-card">
      <div class="final-trophy bounce">${trophy(pos) || '🏆'}</div>
      <h2>Quest complete, ${esc(m.name)}!</h2>
      <p class="final-title">You are a <b>${esc(titleFor(m.points || 0))}</b></p>
      <div class="final-stats">
        <div><b>${pos || '-'}</b><span>Rank</span></div>
        <div><b>${m.points || 0}</b><span>XP points</span></div>
        <div><b>${m.stars || 0}</b><span>Stars</span></div>
        <div><b>${m.accuracy || 0}%</b><span>Accuracy</span></div>
      </div>
      <div class="final-badges">${(state.badges || []).map(b => `<div class="badge-tile"><span>${b.icon}</span>${esc(b.name)}</div>`).join('') || '<p class="muted">No badges this time – try again next lesson!</p>'}</div>
      ${robotSays('Thank you for playing Excel Quest! See you next time. 👋')}
    </div>
    <div id="lbBox"></div></div>`;
  clearInterval(window.__poll);
  window.__poll = setInterval(refresh, 20000);
}

// ---------------- start ----------------
(function boot() {
  if (!configured) { $('#joinMsg').textContent = 'Setup needed: add your Supabase details to js/config.js.'; return; }
  const saved = readStore();
  const code = (params.get('code') || '').toUpperCase();
  if (saved && (!code || saved.code === code)) { me = saved; enterGame(); }
})();
