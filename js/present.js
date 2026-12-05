// =====================================================================
//  EXCEL QUEST – classroom presentation screen (share this in Teams/Zoom)
// =====================================================================
import { sb, rpc, joinRoom, serverClock, configured } from './supa.js';
import { MISSIONS, missionByNumber } from './missions.js';
import { fmtAnswer } from './activities.js';
import { esc, $, robotSVG, clock, trophy, confetti, sfx } from './fx.js';

const sessionId = new URLSearchParams(location.search).get('s');
let snap = null, offset = 0, room = null, lastKey = '', celebrated = false, lastSnapAt = 0;

$('#pRobot').innerHTML = robotSVG('happy', 64);
$('#fsBtn').addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());

async function boot() {
  if (!configured) return msg('Setup needed: add your Supabase details to js/config.js.');
  const { data } = await sb.auth.getSession();
  if (!data.session) return msg('Please <a href="teacher.html">sign in as the teacher</a> in this browser first, then open Presentation mode from the dashboard.');
  if (!sessionId) return msg('Open Presentation mode from the teacher dashboard.');
  await refresh();
  if (!snap) return;
  room = joinRoom(snap.session.join_code, { onPing: () => { clearTimeout(window.__q); window.__q = setTimeout(refresh, 400); } });
  setInterval(refresh, 3000);
  setInterval(tick, 1000);
}
function msg(html) { $('#pStage').innerHTML = `<div class="card hero-card">${robotSVG('think', 100)}<p>${html}</p></div>`; }

async function refresh() {
  try {
    snap = await rpc('teacher_snapshot', { p_session: sessionId });
    offset = serverClock(snap.server_now); lastSnapAt = Date.now();
    paint();
  } catch (err) { if (!snap) msg(esc(err.message)); }
}

function tick() {
  const el = $('#pTimer'); if (!el || !snap) return;
  const se = snap.session;
  const limit = snap.missions.find(x => x.mission === se.current_mission)?.time_limit_seconds || 0;
  const sec = (new Date(se.released_at).getTime() + limit * 1000 - (Date.now() + offset)) / 1000;
  el.textContent = sec > 0 ? clock(sec) : "Time's up!";
  el.parentElement.classList.toggle('danger', sec <= 10);
}

const badgeIcons = (b = []) => b.slice(-3).map(x => x.icon).join('') + (b.length > 3 ? `<small> +${b.length - 3}</small>` : '');
function lb(rows, max = 10) {
  return `<ol class="lb big">${rows.slice(0, max).map(r => `<li class="pos${r.position}"><span class="lb-pos">${trophy(r.position) || r.position}</span>
    <span class="lb-av">${r.avatar}</span><span class="lb-name">${esc(r.name)}</span>
    <span class="lb-badges">${badgeIcons(r.badges)}</span><span class="lb-pts">${r.points}</span></li>`).join('')}</ol>`;
}

function qr(el, text) {
  el.innerHTML = '';
  const draw = () => window.QRCode ? new window.QRCode(el, { text, width: 220, height: 220 })
    : (el.innerHTML = `<img alt="QR" width="220" height="220" src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(text)}">`);
  window.QRCode ? draw() : setTimeout(draw, 800);
}

function paint() {
  const se = snap.session, m = missionByNumber(se.current_mission);
  const link = new URL(`student.html?code=${se.join_code}`, location.href).href;
  $('#pClass').textContent = se.classroom_name;
  $('#pCodeMini').innerHTML = se.status === 'lobby' ? '' : `Join: <b>${esc(se.join_code)}</b>`;
  const online = snap.students.filter(s => s.online).length;
  const done = snap.students.filter(s => s.submission).length;
  const classPts = snap.leaderboard.reduce((a, r) => a + r.points, 0);

  // progress map
  $('#pMap').innerHTML = '<div class="map-path"></div>' + MISSIONS.map(x => {
    const cls = x.n < se.current_mission || (se.status === 'ended' && x.n <= se.current_mission) ? 'done' : x.n === se.current_mission && se.status === 'playing' ? 'current' : 'locked';
    return `<div class="map-node ${cls}" style="--c:${x.color}"><div class="node-icon">${cls === 'locked' ? '🔒' : x.icon}</div><div class="node-label">${x.n}. ${esc(x.title)}</div></div>`;
  }).join('');

  const key = [se.status, se.current_mission, se.activity_state, se.show_leaderboard, se.show_results].join('|');
  const stage = $('#pStage');

  if (se.status === 'lobby') {
    if (key !== lastKey) {
      stage.innerHTML = `<div class="p-lobby">
        <div class="card p-join"><div class="mini-label">JOIN THE GAME</div><div class="p-link">${esc(link.replace(/^https?:\/\//, ''))}</div>
          <div class="p-code">${esc(se.join_code)}</div><div class="p-qr" id="pQr"></div></div>
        <div class="card p-players"><h2><span id="pCount">0</span> players joined</h2><div class="p-avatars" id="pAvatars"></div></div></div>`;
      qr($('#pQr'), link);
    }
    $('#pCount').textContent = snap.students.length;
    $('#pAvatars').innerHTML = snap.students.map(s => `<div class="p-av pop-in"><span>${s.avatar}</span>${esc(s.name.split(' ')[0])}</div>`).join('');
  } else if (se.status === 'ended') {
    if (key !== lastKey) {
      const l = snap.leaderboard;
      const pod = [l[1], l[0], l[2]].map((r, i) => r ? `<div class="podium-col p${[2, 1, 3][i]}"><div class="pod-av">${r.avatar}</div><div class="pod-name">${esc(r.name)}</div><div class="pod-pts">${r.points} XP</div><div class="pod-block">${trophy(r.position)}</div></div>` : '<div class="podium-col empty"></div>').join('');
      stage.innerHTML = `<div class="p-final"><div class="card"><h1 class="p-big-title">🏆 Final Rankings 🏆</h1><div class="podium big">${pod}</div></div>
        <div class="card">${lb(l, 15)}<p class="p-classpts">Class total: <b>${classPts}</b> XP</p></div></div>`;
      if (!celebrated) { celebrated = true; confetti(5000); sfx.fanfare(); }
    }
  } else {
    if (key !== lastKey) {
      const banner = { waiting: '⏸ Get ready…', open: '🟢 Mission open – answer on your device!', locked: '🔒 Mission locked' }[se.activity_state];
      const left = se.show_results
        ? `<div class="card p-mission"><div class="mini-label">CLASS RESULTS · MISSION ${m.n}</div><h2>${m.icon} ${esc(m.title)}</h2><div id="pStats" class="q-stats"></div></div>`
        : `<div class="card p-mission" style="--c:${m.color}"><div class="mini-label">MISSION ${m.n} OF 6</div><h2>${m.icon} ${esc(m.title)}</h2>
            <p class="mission-topic">${esc(m.topic)}</p><ul class="learn big">${m.learn.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
            <p class="p-instr">👉 Complete <b>${m.questions.length} tasks</b> on your device, then press <b>Submit</b>.</p></div>`;
      stage.innerHTML = `<div class="p-play">${left}
        <div class="p-mid">
          <div class="card p-banner ${se.activity_state}">${banner}${se.activity_state === 'open' ? `<div class="p-timer"><span>⏱</span><b id="pTimer">--:--</b></div>` : ''}</div>
          <div class="card p-ring-card"><div class="p-ring" id="pRing"><div><b id="pDone">0</b><span id="pOf">/0</span><small>finished</small></div></div>
            <div class="p-mini-stats"><div><b id="pOnline">0</b><span>connected</span></div><div><b id="pPts">0</b><span>class points</span></div></div></div>
        </div>
        <div class="card p-lb">${se.show_leaderboard ? '<h2>🏆 Leaderboard</h2><div id="pLb"></div>' : `<div class="p-hidden">${robotSVG('think', 110)}<h2>Leaderboard is hidden 🤫</h2><p>Your teacher will reveal it soon!</p></div>`}</div></div>`;
    }
    $('#pDone').textContent = done; $('#pOf').textContent = `/${snap.students.length}`;
    $('#pOnline').textContent = online; $('#pPts').textContent = classPts;
    const pct = snap.students.length ? Math.round(100 * done / snap.students.length) : 0;
    $('#pRing').style.setProperty('--p', pct);
    if ($('#pLb')) $('#pLb').innerHTML = lb(snap.leaderboard);
    if ($('#pStats')) $('#pStats').innerHTML = m.questions.map((q, i) => {
      const s = snap.question_stats[q.id] || { right: 0, total: 0 }; const p = s.total ? Math.round(100 * s.right / s.total) : 0;
      return `<div class="q-stat"><div class="q-stat-top"><b>${i + 1}. ${esc(q.prompt)}</b><span>${p}%</span></div>
        <div class="bar"><i style="width:${p}%" class="${p >= 70 ? 'good' : p >= 40 ? 'mid' : 'low'}"></i></div>
        <div class="muted">✔ ${esc(fmtAnswer(q, snap.answer_key[q.id]))}</div></div>`;
    }).join('');
    tick();
  }
  lastKey = key;
}

boot();
