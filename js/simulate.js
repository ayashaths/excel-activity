// Classroom simulator: fake students that use exactly the same public functions as real ones.
import { rpc, joinRoom } from './supa.js';
import { missionByNumber } from './missions.js';
import { randomAnswer } from './activities.js';
import { $, esc, AVATARS } from './fx.js';

const FIRST = ['Aisha', 'Omar', 'Lina', 'Yusuf', 'Sara', 'Adam', 'Noor', 'Zaid', 'Maryam', 'Hamza', 'Layla', 'Ali', 'Huda', 'Khalid', 'Reem', 'Faris', 'Dana', 'Tariq', 'Salma', 'Ibrahim', 'Jana', 'Bilal', 'Rania', 'Hassan', 'Mona', 'Sami', 'Farah', 'Karim', 'Leen', 'Nabil'];
const LAST = ['Ali', 'Hassan', 'Khan', 'Saleh', 'Nasser', 'Rahman', 'Aziz', 'Haddad', 'Mansour', 'Yousef'];
let kids = [];
let room = null;
const log = t => { $('#simLog').textContent = t; };

$('#simForm').addEventListener('submit', async e => {
  e.preventDefault();
  const code = $('#simCode').value.trim().toUpperCase();
  const n = Math.min(40, Math.max(1, +$('#simCount').value || 25));
  room?.close(); room = joinRoom(code, { onPing: () => kids.forEach(k => setTimeout(() => poll(k), Math.random() * 800)) });
  log(`Joining ${n} students…`);
  for (let i = 0; i < n; i++) {
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]} (sim)`;
    try {
      const r = await rpc('join_session', { p_code: code, p_name: name, p_avatar: AVATARS[i % AVATARS.length] });
      const k = { ...r, online: true, state: null, plannedFor: 0 };
      kids.push(k); room.send({ kind: 'student' });
      k.timer = setInterval(() => poll(k), 6000 + Math.random() * 1000);
      poll(k);
    } catch (err) { log(`${name}: ${err.message}`); }
  }
  log(`${kids.length} simulated students connected.`);
});

async function poll(k) {
  if (!k.online) return;
  try {
    k.state = await rpc('student_state', { p_student: k.student_id, p_secret: k.secret });
    const se = k.state.session;
    if ($('#simAuto').checked && se.status === 'playing' && se.activity_state === 'open' && !k.state.submission && k.plannedFor !== se.current_mission) {
      k.plannedFor = se.current_mission;
      const delay = 10000 + Math.random() * 50000;
      setTimeout(() => answer(k, se.current_mission, true), delay / 2);
      setTimeout(() => answer(k, se.current_mission, false), delay);
    }
  } catch (err) { k.err = err.message; }
  paint();
}

async function answer(k, mission, draftOnly) {
  if (!k.online) return;
  const m = missionByNumber(mission);
  const qs = draftOnly ? m.questions.slice(0, Math.ceil(m.questions.length / 2)) : m.questions;
  k.answers = k.answers && k.answersFor === mission ? k.answers : {};
  k.answersFor = mission;
  qs.forEach(q => { if (!(q.id in k.answers)) k.answers[q.id] = randomAnswer(q); });
  try {
    if (draftOnly) await rpc('save_progress', { p_student: k.student_id, p_secret: k.secret, p_mission: mission, p_answers: k.answers });
    else await rpc('submit_mission', { p_student: k.student_id, p_secret: k.secret, p_mission: mission, p_answers: k.answers });
    room?.send({ kind: 'student' });
  } catch (err) { k.err = err.message; }
  poll(k);
}

$('#simNow').addEventListener('click', () => kids.forEach(k => {
  const se = k.state?.session;
  if (se && se.activity_state === 'open' && !k.state.submission) { k.plannedFor = se.current_mission; answer(k, se.current_mission, false); }
}));
$('#simDrop').addEventListener('click', () => { kids.filter(k => k.online).slice(0, 5).forEach(k => { k.online = false; }); paint(); log('5 students disconnected – watch them turn grey on the dashboard after ~25 s.'); });
$('#simBack').addEventListener('click', () => { kids.forEach(k => { k.online = true; poll(k); }); log('Everyone reconnected.'); });

function paint() {
  $('#simRows').innerHTML = kids.map(k => {
    const s = k.state; const se = s?.session;
    return `<tr><td>${k.avatar} ${esc(k.name)}</td><td>${k.online ? '🟢 online' : '⚪ offline'}</td>
      <td>${se ? (se.current_mission || '–') : '…'}</td>
      <td>${!se ? '…' : se.status !== 'playing' ? se.status : s.submission ? 'submitted' : se.activity_state}${k.err ? ` <span class="muted">(${esc(k.err)})</span>` : ''}</td>
      <td>${s?.me?.points ?? 0}</td></tr>`;
  }).join('');
}
