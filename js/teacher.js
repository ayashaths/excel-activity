// =====================================================================
//  EXCEL QUEST – teacher dashboard
// =====================================================================
import { sb, rpc, joinRoom, serverClock, configured } from './supa.js';
import { MISSIONS, missionByNumber } from './missions.js';
import { fmtAnswer } from './activities.js';
import { esc, $, $$, robotSVG, toast, fmtTime, clock, trophy, sfx, confetti } from './fx.js';

const POLL_MS = 3000;
let session = null;     // current session id
let snap = null;        // last teacher_snapshot
let offset = 0;
let room = null;
let pollId = null, tickId = null;
let lastOk = 0;
let busy = false;
let finalShown = false;

const show = id => ['login', 'home', 'dash'].forEach(s => $('#' + s).classList.toggle('hidden', s !== id));

// ---------------- auth ----------------
async function boot() {
  if (!configured) { $('#setupWarn').classList.remove('hidden'); return; }
  $('#loginRobot').innerHTML = robotSVG('happy', 100);
  const { data } = await sb.auth.getSession();
  if (data.session) afterLogin(data.session); else show('login');
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT' || !s) { stopDash(); show('login'); } });
}

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#loginBtn'); btn.disabled = true; $('#loginMsg').textContent = '';
  const { data, error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
  btn.disabled = false;
  if (error) { $('#loginMsg').textContent = 'Sign-in failed: check your email and password.'; return; }
  $('#password').value = '';
  afterLogin(data.session);
});
$('#forgotBtn').addEventListener('click', async () => {
  const email = $('#email').value.trim();
  if (!email) { $('#loginMsg').textContent = 'Type your email first, then press “Forgot password?”.'; return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
  $('#loginMsg').textContent = error ? error.message : 'If this email is a teacher account, a reset link has been sent.';
});
$('#logoutBtn').addEventListener('click', async () => { await sb.auth.signOut(); });

function afterLogin(s) {
  $('#tEmail').textContent = s.user.email;
  const m = location.hash.match(/s=([0-9a-f-]{36})/);
  if (m) openSession(m[1]); else goHome();
}

// ---------------- home ----------------
async function goHome() {
  stopDash();
  history.replaceState(null, '', location.pathname);
  show('home');
  try {
    const list = await rpc('teacher_list_sessions');
    $('#sessions').innerHTML = list.length ? list.map(s => `<div class="session-item">
      <div><b>${esc(s.classroom_name)}</b> <span class="code-pill">${esc(s.join_code)}</span>
        <div class="muted">${new Date(s.created_at).toLocaleString()} · ${s.student_count} students · ${statusText(s)}</div></div>
      <button class="btn btn-sm ${s.status === 'ended' ? 'btn-ghost' : 'btn-go'}" data-open="${s.id}" type="button">${s.status === 'ended' ? 'View results' : 'Open'}</button></div>`).join('')
      : '<p class="muted">No game rooms yet. Create your first one above! 👆</p>';
  } catch (err) { $('#sessions').innerHTML = `<p class="form-msg">${esc(err.message)}</p>`; }
}
$('#sessions').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openSession(b.dataset.open); });
$('#newForm').addEventListener('submit', async e => {
  e.preventDefault();
  try { const s = await rpc('teacher_create_session', { p_classroom_name: $('#className').value }); $('#className').value = ''; openSession(s.id); }
  catch (err) { toast(err.message, 'bad'); }
});
$('#backBtn').addEventListener('click', goHome);

function statusText(s) {
  if (s.status === 'lobby') return 'Waiting to start';
  if (s.status === 'ended') return 'Finished';
  return `Mission ${s.current_mission} · ${s.activity_state}`;
}

// ---------------- dashboard ----------------
async function openSession(id) {
  stopDash();
  session = id; snap = null; finalShown = false;
  history.replaceState(null, '', `#s=${id}`);
  show('dash');
  await refresh();
  if (!snap) return;
  const code = snap.session.join_code;
  const link = new URL(`student.html?code=${code}`, location.href).href;
  $('#dCode').textContent = code;
  $('#dLink').value = link;
  drawQR(link);
  room = joinRoom(code, {
    onPing: p => { if (p.kind === 'student') queueRefresh(); },
    onStatus: st => { $('#tConn').classList.toggle('bad', st !== 'SUBSCRIBED'); }
  });
  pollId = setInterval(refresh, POLL_MS);
  tickId = setInterval(paintClock, 1000);
}

function stopDash() {
  clearInterval(pollId); clearInterval(tickId); room?.close(); room = null; session = null;
}

function drawQR(link) {
  const box = $('#dQr'); box.innerHTML = '';
  const draw = () => {
    if (window.QRCode) new window.QRCode(box, { text: link, width: 132, height: 132, correctLevel: window.QRCode.CorrectLevel.M });
    else box.innerHTML = `<img alt="QR code" width="132" height="132" src="https://api.qrserver.com/v1/create-qr-code/?size=132x132&data=${encodeURIComponent(link)}">`;
  };
  window.QRCode ? draw() : setTimeout(draw, 800);
}
$('#copyBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#dLink').value); toast('Link copied! Paste it in the Teams/Zoom chat.', 'good'); }
  catch { $('#dLink').select(); document.execCommand('copy'); toast('Link copied!', 'good'); }
});
$('#presentBtn').addEventListener('click', () => window.open(`present.html?s=${session}`, 'excelquest_present'));

let qTimer = null;
function queueRefresh() { clearTimeout(qTimer); qTimer = setTimeout(refresh, 400); }

async function refresh() {
  if (!session) return;
  try {
    const s = await rpc('teacher_snapshot', { p_session: session });
    if (s.session.id !== session) return;
    snap = s; offset = serverClock(s.server_now); lastOk = Date.now();
    paint();
  } catch (err) {
    if (err.code === 'NOT_AUTHORIZED') { toast('That game room is not yours or no longer exists.', 'bad'); goHome(); }
  }
  $('#tConn').classList.toggle('bad', Date.now() - lastOk > POLL_MS * 3);
}

// ---------------- controls ----------------
$('.controls').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled || !snap) return;
  const act = b.dataset.act;
  if (busy) { if (act.startsWith('toggle')) return; while (busy) await new Promise(r => setTimeout(r, 60)); }
  const working = snap.students.filter(st => st.online && !st.submission).length;
  if (act === 'next' && snap.session.activity_state === 'open' && working > 0 &&
      !await confirmBox(`${working} student${working > 1 ? 's are' : ' is'} still working.`, 'Their chosen answers will be saved and marked, then Mission ' + (snap.session.current_mission + 1) + ' opens on every screen.', 'Go to next activity')) return;
  if (act === 'lock' && working > 0 &&
      !await confirmBox(`Lock Mission ${snap.session.current_mission}?`, `${working} student${working > 1 ? 's are' : ' is'} still working. Answers they have chosen so far will be saved and marked.`, 'Lock now')) return;
  if (act === 'end' && !await confirmBox('End the game?', 'Students will see their final rank and badges. This cannot be undone.', 'End game')) return;
  busy = true; b.classList.add('loading');
  try {
    await rpc('teacher_control', { p_session: session, p_action: act });
    room?.send({ kind: act.startsWith('toggle') ? 'leaderboard' : 'state' });
    if (act === 'next' || act === 'release' || act === 'start') sfx.start();
    await refresh();
    room?.send({ kind: 'state' }); // second ping in case a student was mid-reconnect
  } catch (err) { toast(err.message, 'bad'); }
  finally { busy = false; b.classList.remove('loading'); }
});

function confirmBox(title, text, yes) {
  return new Promise(res => {
    $('#modalCard').innerHTML = `<h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="modal-actions"><button class="btn btn-ghost" id="cNo" type="button">Cancel</button><button class="btn btn-go" id="cYes" type="button">${esc(yes)}</button></div>`;
    $('#modal').classList.remove('hidden');
    $('#cNo').onclick = () => { $('#modal').classList.add('hidden'); res(false); };
    $('#cYes').onclick = () => { $('#modal').classList.add('hidden'); res(true); };
  });
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('#cYes')) $('#modal').classList.add('hidden'); });

// ---------------- painting ----------------
function paint() {
  const se = snap.session;
  const m = missionByNumber(se.current_mission);
  $('#dClass').textContent = se.classroom_name;
  const online = snap.students.filter(s => s.online);
  const done = snap.students.filter(s => s.submission);
  const working = se.status === 'playing' && se.activity_state === 'open' ? online.filter(s => !s.submission) : [];
  $('#cConnected').textContent = `${online.length}/${snap.students.length}`;
  $('#cDone').textContent = se.current_mission ? `${done.length}/${snap.students.length}` : '–';
  $('#cWorking').textContent = working.length;
  $('#cClass').textContent = snap.leaderboard.reduce((a, r) => a + r.points, 0);

  // buttons
  const playing = se.status === 'playing';
  const set = (act, on, label) => { const b = $(`.ctl[data-act="${act}"]`); b.disabled = !on; if (label) b.textContent = label; };
  set('start', se.status === 'lobby');
  set('release', playing && se.activity_state !== 'open', se.activity_state === 'locked' ? '🔓 REOPEN (+60 s)' : '🚦 RELEASE ACTIVITY');
  set('next', playing && se.current_mission < 6);
  set('lock', playing && se.activity_state === 'open');
  set('toggle_results', se.current_mission > 0, se.show_results ? '📊 HIDE RESULTS' : '📊 SHOW RESULTS');
  set('toggle_leaderboard', true, se.show_leaderboard ? '🙈 HIDE LEADERBOARD' : '🏆 SHOW LEADERBOARD');
  set('end', se.status !== 'ended');
  $('#lbVis').textContent = se.show_leaderboard ? 'Visible to students' : 'Hidden from students';
  $('#lbVis').classList.toggle('off', !se.show_leaderboard);

  paintClock();
  paintMap();
  paintRows();
  paintLeaderboard();
  $('#resultsPanel').classList.toggle('hidden', !se.show_results && se.status !== 'ended');
  if (!$('#resultsPanel').classList.contains('hidden')) paintResults();
  if (se.status === 'ended' && !finalShown) { finalShown = true; showFinal(); }
}

function paintClock() {
  if (!snap) return;
  const se = snap.session, m = missionByNumber(se.current_mission);
  let txt;
  if (se.status === 'lobby') txt = `🟡 Lobby – students are joining. Press <b>START GAME</b> when everyone is in.`;
  else if (se.status === 'ended') txt = '🏁 Game over – final rankings are on every screen.';
  else {
    const st = { waiting: '⏸ Ready – press RELEASE ACTIVITY', open: '🟢 OPEN', locked: '🔒 LOCKED' }[se.activity_state];
    let left = '';
    if (se.activity_state === 'open' && se.released_at) {
      const limit = snap.missions.find(x => x.mission === se.current_mission).time_limit_seconds;
      const sec = (new Date(se.released_at).getTime() + limit * 1000 - (Date.now() + offset)) / 1000;
      left = sec > 0 ? ` · ⏱ ${clock(sec)} left` : ' · ⏱ time is up (press LOCK or NEXT)';
    }
    txt = `<b>Mission ${m.n}: ${esc(m.title)}</b><br>${st}${left}`;
  }
  $('#dStatus').innerHTML = txt;
}

function paintMap() {
  const se = snap.session;
  $('#dMap').innerHTML = '<div class="map-path"></div>' + MISSIONS.map(m => {
    const stats = snap.mission_stats[m.n] || { completed: 0 };
    const cls = m.n < se.current_mission || (se.status === 'ended' && m.n <= se.current_mission) ? 'done' : m.n === se.current_mission ? 'current' : 'locked';
    return `<div class="map-node ${cls}" style="--c:${m.color}"><div class="node-icon">${cls === 'locked' ? '🔒' : m.icon}</div>
      <div class="node-label">${m.n}. ${esc(m.title)}</div><div class="node-stars">${cls !== 'locked' ? `${stats.completed} done` : ''}</div></div>`;
  }).join('');
}

function studentStatus(st) {
  const se = snap.session;
  if (se.status === 'lobby') return st.online ? ['Ready', 'ready'] : ['Offline', 'off'];
  if (st.submission) return [st.submission.auto_submitted ? 'Completed (auto-saved)' : 'Completed', 'done'];
  if (!st.online) return ['Offline', 'off'];
  if (se.status === 'ended') return ['—', 'off'];
  if (se.activity_state === 'waiting') return ['Waiting', 'ready'];
  if (se.activity_state === 'locked') return ['Not submitted', 'miss'];
  const total = missionByNumber(se.current_mission).questions.length;
  return [`Working ${st.answered}/${total}`, 'work'];
}

function chips(st) {
  if (!st.submission) return '';
  const m = missionByNumber(snap.session.current_mission);
  return m.questions.map((q, i) => { const ok = st.submission.results[q.id]?.ok; return `<span class="ans-chip ${ok ? 'ok' : 'bad'}" title="Task ${i + 1}">${ok ? '✓' : '✗'}</span>`; }).join('');
}

function paintRows() {
  const se = snap.session;
  const m = missionByNumber(se.current_mission);
  const rows = [...snap.students].sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
  $('#dTableNote').textContent = `${snap.students.length} joined`;
  $('#dRows').innerHTML = rows.length ? rows.map(st => {
    const [label, cls] = studentStatus(st);
    const sub = st.submission;
    return `<tr data-id="${st.id}" class="${st.online ? '' : 'is-off'}">
      <td><span class="dot ${st.online ? 'on' : ''}" title="${st.online ? 'Connected' : 'Disconnected'}"></span><span class="s-av">${st.avatar}</span><b>${esc(st.name)}</b></td>
      <td>${m ? `Mission ${m.n}` : '—'}</td>
      <td><span class="status ${cls}">${label}</span></td>
      <td>${sub ? `<b>${sub.total_points}</b>` : '—'}</td>
      <td>${sub ? fmtTime(sub.time_seconds) : '—'}</td>
      <td class="chips">${chips(st)}${sub ? `<button class="link-btn" data-detail="${st.id}" type="button">view</button>` : ''}</td>
      <td><b>${st.points || 0}</b> <span class="muted">· ${st.accuracy || 0}%</span></td>
      <td><button class="icon-btn small" data-remove="${st.id}" title="Remove student" type="button">✕</button></td></tr>`;
  }).join('') : '<tr><td colspan="8" class="muted">Waiting for students to join… Share the code or QR on your screen.</td></tr>';
}

$('#dRows').addEventListener('click', async e => {
  const d = e.target.closest('[data-detail]');
  if (d) return showDetail(d.dataset.detail);
  const r = e.target.closest('[data-remove]');
  if (r) {
    const st = snap.students.find(x => x.id === r.dataset.remove);
    if (!await confirmBox(`Remove ${st.name}?`, 'Their points will be deleted. They can join again with the code.', 'Remove')) return;
    try { await rpc('teacher_remove_student', { p_student: st.id }); refresh(); } catch (err) { toast(err.message, 'bad'); }
  }
});

function showDetail(id) {
  const st = snap.students.find(x => x.id === id); if (!st?.submission) return;
  const m = missionByNumber(snap.session.current_mission);
  const sub = st.submission;
  $('#modalCard').innerHTML = `<div class="card-head"><h3>${st.avatar} ${esc(st.name)} – Mission ${m.n}</h3><button class="icon-btn" id="dClose" type="button">✕</button></div>
    <p><b>${sub.total_points} points</b> · ${sub.correct_count}/${sub.question_count} correct · perfect +${sub.perfect_bonus} · speed +${sub.speed_bonus} · ${fmtTime(sub.time_seconds)}</p>
    ${m.questions.map((q, i) => { const r = sub.results[q.id] || {}; return `<div class="review ${r.ok ? 'ok' : 'bad'}">
      <div class="review-head"><span class="review-mark">${r.ok ? '✔' : '✘'}</span><b>${i + 1}. ${esc(q.prompt)}</b></div>
      <div class="review-body"><div>Answer: <span class="ans">${esc(fmtAnswer(q, sub.answers[q.id]))}</span></div>
      ${r.ok ? '' : `<div>Correct: <span class="ans good">${esc(fmtAnswer(q, r.correct))}</span></div>`}</div></div>`; }).join('')}`;
  $('#modal').classList.remove('hidden');
  $('#dClose').onclick = () => $('#modal').classList.add('hidden');
}

function lbHTML(rows) {
  if (!rows.length) return '<p class="muted">No players yet.</p>';
  return `<ol class="lb">${rows.map(r => `<li class="pos${r.position}"><span class="lb-pos">${trophy(r.position) || r.position}</span>
    <span class="lb-av">${r.avatar}</span><span class="lb-name">${esc(r.name)}<small>${r.completed} missions · ${r.accuracy}%</small></span>
    <span class="lb-badges" title="${esc((r.badges || []).map(b => b.name).join(', '))}">${(r.badges || []).slice(-3).map(b => b.icon).join('')}${(r.badges || []).length > 3 ? `<small> +${r.badges.length - 3}</small>` : ''}</span><span class="lb-pts">${r.points}</span></li>`).join('')}</ol>`;
}
function paintLeaderboard() { $('#dLb').innerHTML = lbHTML(snap.leaderboard); }

function paintResults() {
  const se = snap.session, m = missionByNumber(se.current_mission);
  if (!m) { $('#rBody').innerHTML = '<p class="muted">Results appear after the first mission.</p>'; return; }
  $('#rTitle').textContent = `Mission ${m.n}: ${m.title}`;
  const subs = snap.students.filter(s => s.submission);
  $('#rBody').innerHTML = `<div class="q-stats">${m.questions.map((q, i) => {
    const s = snap.question_stats[q.id] || { right: 0, total: 0 };
    const pct = s.total ? Math.round(100 * s.right / s.total) : 0;
    return `<div class="q-stat"><div class="q-stat-top"><b>${i + 1}. ${esc(q.prompt)}</b><span>${s.right}/${s.total} correct</span></div>
      <div class="bar"><i style="width:${pct}%" class="${pct >= 70 ? 'good' : pct >= 40 ? 'mid' : 'low'}"></i></div>
      <div class="muted">✔ Answer: ${esc(fmtAnswer(q, snap.answer_key[q.id]))}</div></div>`;
  }).join('')}</div>
  ${subs.length ? `<div class="table-scroll"><table class="matrix"><thead><tr><th>Student</th>${m.questions.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>Points</th></tr></thead><tbody>
    ${subs.map(st => `<tr><td>${st.avatar} ${esc(st.name)}</td>${m.questions.map(q => { const ok = st.submission.results[q.id]?.ok; return `<td class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'}</td>`; }).join('')}<td><b>${st.submission.total_points}</b></td></tr>`).join('')}
  </tbody></table></div>` : '<p class="muted">No submissions yet.</p>'}`;
}

$('#csvBtn').addEventListener('click', () => {
  const rows = [['Rank', 'Student', 'Total points', 'Missions completed', 'Correct', 'Questions', 'Accuracy %', 'Stars', 'Badges']];
  snap.leaderboard.forEach(r => rows.push([r.position, r.name, r.points, r.completed, r.correct, r.questions, r.accuracy, r.stars, (r.badges || []).map(b => b.name).join('; ')]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
  a.download = `excel-quest-${snap.session.classroom_name.replace(/[^\w-]+/g, '_')}-${snap.session.join_code}.csv`;
  a.click();
});

function showFinal() {
  const lb = snap.leaderboard;
  const podium = [lb[1], lb[0], lb[2]].map((r, i) => r ? `<div class="podium-col p${[2, 1, 3][i]}">
    <div class="pod-av">${r.avatar}</div><div class="pod-name">${esc(r.name)}</div><div class="pod-pts">${r.points} XP</div>
    <div class="pod-block">${trophy(r.position)}</div></div>` : '<div class="podium-col empty"></div>').join('');
  $('#modalCard').innerHTML = `<div class="card-head"><h2>🏁 Final Rankings</h2><button class="icon-btn" id="fClose" type="button">✕</button></div>
    <div class="podium">${podium}</div>${lbHTML(lb)}
    <div class="modal-actions"><button class="btn" id="fCsv" type="button">⬇ Download results (CSV)</button></div>`;
  $('#modal').classList.remove('hidden');
  $('#fClose').onclick = () => $('#modal').classList.add('hidden');
  $('#fCsv').onclick = () => $('#csvBtn').click();
  if (Date.now() - new Date(snap.session.ended_at).getTime() < 60000) { confetti(3500); sfx.fanfare(); }
}

boot();
