// =====================================================================
//  Activity renderers: multiple choice, true/false, select-all, drag-and-drop
//  matching, labels on a picture, arrange steps, fill-in-the-blank,
//  click-the-area, simulated spreadsheet (cell pick, selection, Name Box).
// =====================================================================
import { esc, sfx } from './fx.js';
import { REGION_NAMES, FILE_MENU } from './missions.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// ---------- stable shuffle (same order for the same student after refresh) ----------
function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffled(arr, seed) {
  const r = rng(hash(String(seed))); const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- answer helpers ----------
export function isAnswered(q, v) {
  if (v === undefined || v === null) return false;
  switch (q.type) {
    case 'multi': case 'select': return Array.isArray(v) && v.length > 0;
    case 'match': return Object.keys(v || {}).length === q.left.length;
    case 'labels': return Object.keys(v || {}).length === q.slots.length;
    case 'order': return Array.isArray(v) && v.length === q.items.length && v.every(Boolean);
    case 'fill': case 'namebox': return String(v).trim() !== '';
    default: return true;
  }
}

const prettyToken = t => String(t).startsWith('COL:') ? `Column ${t.slice(4)}` : String(t).startsWith('ROW:') ? `Row ${t.slice(4)}` : `Cell ${t}`;

export function fmtAnswer(q, v) {
  if (v === undefined || v === null || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)) return '(no answer)';
  switch (q.type) {
    case 'mcq': return q.options[v] ?? '?';
    case 'tf': return v === true ? 'True' : v === false ? 'False' : '?';
    case 'multi': return [...v].sort((a, b) => a - b).map(i => q.options[i]).join(', ');
    case 'match': return q.left.map((l, i) => `${l} → ${(q.right.find(r => r.id === v[i]) || {}).t || '?'}`).join(' · ');
    case 'labels': return q.slots.map(s => `${s}: ${(q.labels.find(l => l.id === v[s]) || {}).t || '?'}`).join(' · ');
    case 'order': return v.map(id => (q.items.find(i => i.id === id) || {}).t || '?').join(' → ');
    case 'fill': case 'namebox': return Array.isArray(v) ? v[0] : String(v).trim().toUpperCase();
    case 'hotspot': return REGION_NAMES[v] || v;
    case 'cell': return String(v);
    case 'select': return v.map(prettyToken).join(', ');
    default: return JSON.stringify(v);
  }
}

// ---------- pictures ----------
const ICONS = {
  bold: '<svg viewBox="0 0 24 24"><text x="6" y="18" font-size="17" font-weight="900" font-family="Arial">B</text></svg>',
  italic: '<svg viewBox="0 0 24 24"><text x="8" y="18" font-size="17" font-style="italic" font-family="Georgia">I</text></svg>',
  underline: '<svg viewBox="0 0 24 24"><text x="6" y="16" font-size="15" font-family="Arial">U</text><rect x="5" y="19" width="14" height="2"/></svg>',
  borders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16"/><path d="M12 4v16M4 12h16"/></svg>',
  fill: '<svg viewBox="0 0 24 24"><path d="M5 11l6-6 7 7-6 6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19 14c0 0 2 3 2 4a2 2 0 0 1-4 0c0-1 2-4 2-4z" fill="#1e88e5"/><rect x="3" y="20" width="18" height="3" fill="#ffd23f"/></svg>',
  fontcolor: '<svg viewBox="0 0 24 24"><text x="6" y="16" font-size="15" font-weight="700" font-family="Arial">A</text><rect x="3" y="19" width="18" height="3" fill="#e53935"/></svg>',
  center: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="8" y="4" width="8" height="5"/><rect x="7" y="13" width="10" height="7"/></svg>',
  sum: '<svg viewBox="0 0 24 24"><text x="5" y="18" font-size="18" font-family="Arial">Σ</text></svg>'
};

function miniGrid(cols, rows) {
  let h = '<table class="xl-grid mini"><tr><th class="corner"></th>';
  for (let c = 0; c < cols; c++) h += `<th>${LETTERS[c]}</th>`;
  h += '</tr>';
  for (let r = 1; r <= rows; r++) { h += `<tr><th>${r}</th>`; for (let c = 0; c < cols; c++) h += '<td></td>'; h += '</tr>'; }
  return h + '</table>';
}

function screenScene(mode) {
  const marker = (n) => mode === 'labels'
    ? `<span class="marker">${n}</span><span class="slot-box" data-slot="${n}"><span class="drop"></span></span>` : '';
  return `<div class="xl-window ${mode}">
    <div class="xl-title" data-region="title"><span class="dots"><i></i><i></i><i></i></span> Book1 – Excel</div>
    <div class="xl-menu" data-region="menu">
      <span>File</span><span>Home</span><span>Insert</span><span>Page Layout</span><span>Formulas</span><span>Data</span><span>Review</span><span>View</span>${marker(1)}
    </div>
    <div class="xl-toolbar" data-region="toolbar">
      ${['save', 'bold', 'italic', 'underline', 'borders', 'fill', 'fontcolor', 'center', 'sum'].map(k => `<span class="ico">${ICONS[k]}</span>`).join('')}${marker(2)}
    </div>
    <div class="xl-formula"><span class="xl-namebox" data-region="namebox">A1</span><span class="fx" data-region="formula"><i>fx</i></span></div>
    <div class="xl-doc" data-region="document">${miniGrid(7, 6)}${marker(3)}</div>
    <div class="xl-tabs" data-region="sheets"><span class="tab">Sheet1</span><span class="tab add">+</span></div>
  </div>`;
}

function fileMenuScene() {
  return `<div class="xl-backstage">
    <div class="bs-left"><div class="bs-back">←</div>
      ${FILE_MENU.map(n => `<button type="button" class="bs-item" data-region="${esc(n)}">${esc(n)}</button>`).join('')}
    </div>
    <div class="bs-right"><h4>Good morning</h4><div class="bs-cards"><div></div><div></div><div></div></div><p>Recent workbooks</p></div>
  </div>`;
}

function toolbarScene() {
  return `<div class="xl-toolbar big">${['bold', 'italic', 'underline', 'borders', 'fill', 'fontcolor', 'center']
    .map(k => `<button type="button" class="ico" data-region="${k}" aria-label="toolbar icon">${ICONS[k]}</button>`).join('')}</div>`;
}

// ---------- spreadsheet simulator ----------
function sheetTable(cols, rows, o = {}) {
  let h = `<div class="xl-sheet-wrap"><table class="xl-grid ${o.interactive ? 'interactive' : ''}"><tr><th class="corner"></th>`;
  for (let c = 0; c < cols; c++) {
    const L = LETTERS[c];
    h += `<th class="colh ${o.highlightCol === L ? 'hl' : ''}" data-col="${L}">${L}</th>`;
  }
  h += '</tr>';
  for (let r = 1; r <= rows; r++) {
    h += `<tr><th class="rowh" data-row="${r}">${r}</th>`;
    for (let c = 0; c < cols; c++) {
      const id = LETTERS[c] + r;
      const cls = [o.highlightCol === LETTERS[c] ? 'hl' : '', o.highlightCell === id ? 'hlcell' : ''].join(' ');
      h += `<td class="${cls}" data-cell="${id}"></td>`;
    }
    h += '</tr>';
  }
  return h + '</table></div>';
}

// ---------- drag & drop (works with mouse, touch and tap-tap) ----------
function setupDnD(root, chips, value, onChange) {
  let picked = null;
  const pool = root.querySelector('.chip-pool');
  const chipBtn = (c, from) => `<button type="button" class="chip ${from ? 'placed' : ''} ${picked === c.id ? 'picked' : ''}" data-chip="${esc(c.id)}" ${from ? `data-from="${esc(from)}"` : ''}>${esc(c.t)}</button>`;

  function draw() {
    const used = new Set(Object.values(value));
    const free = chips.filter(c => !used.has(c.id));
    pool.innerHTML = free.length ? free.map(c => chipBtn(c)).join('') : '<span class="pool-empty">All cards placed ✔ Tap a card to move it back.</span>';
    root.querySelectorAll('[data-slot]').forEach(s => {
      const c = chips.find(x => x.id === value[s.dataset.slot]);
      s.querySelector('.drop').innerHTML = c ? chipBtn(c, s.dataset.slot) : '<span class="drop-hint">drop here</span>';
      s.classList.toggle('filled', !!c);
      s.classList.toggle('ready', !!picked && !c);
    });
    root.querySelectorAll('.chip').forEach(bind);
  }
  const changed = () => { draw(); onChange({ ...value }); };
  function place(id, slot) {
    for (const k of Object.keys(value)) if (value[k] === id) delete value[k];
    value[slot] = id; picked = null; sfx.click(); changed();
  }
  function unplace(slot) { delete value[slot]; picked = null; changed(); }

  function bind(ch) {
    ch.addEventListener('pointerdown', e => {
      if (e.button) return;
      const sx = e.clientX, sy = e.clientY, id = ch.dataset.chip, from = ch.dataset.from;
      let ghost = null, over = null;
      const move = ev => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
          ghost = ch.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost); ch.classList.add('dragging');
        }
        if (ghost) {
          ev.preventDefault();
          ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
          const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-slot]');
          if (over && over !== t) over.classList.remove('over');
          over = t && root.contains(t) ? t : null; over?.classList.add('over');
        }
      };
      const up = ev => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        over?.classList.remove('over');
        if (ghost) {
          ghost.remove(); ch.classList.remove('dragging');
          const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-slot]');
          if (t && root.contains(t)) place(id, t.dataset.slot); else if (from) unplace(from);
        } else if (ev.type === 'pointerup') {
          if (from) { if (picked && picked !== id) place(picked, from); else unplace(from); }
          else { picked = picked === id ? null : id; sfx.click(); draw(); }
        }
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }
  root.querySelectorAll('[data-slot]').forEach(s => s.addEventListener('click', e => {
    if (e.target.closest('.chip')) return;
    if (picked) place(picked, s.dataset.slot);
  }));
  draw();
}

// ---------- main renderer ----------
// q: question, el: container, value: saved answer, onAnswer(newValue), seed: string for stable shuffles
export function renderQuestion(q, el, value, onAnswer, seed = '') {
  const s = seed + q.id;
  const head = `<h3 class="q-prompt">${esc(q.prompt)}</h3>`;
  const visual = q.sheet && ['mcq', 'fill'].includes(q.type) ? sheetTable(q.sheet.cols, q.sheet.rows, q.sheet) : '';

  if (q.type === 'mcq' || q.type === 'multi') {
    const order = shuffled(q.options.map((_, i) => i), s);
    const multi = q.type === 'multi';
    let sel = multi ? new Set(value || []) : value;
    el.innerHTML = `${head}${visual}${multi ? '<p class="hint">You can choose more than one.</p>' : ''}
      <div class="opts ${q.options.length > 4 ? 'many' : ''}">${order.map((i, k) => `<button type="button" class="opt" data-i="${i}">
        <span class="opt-key">${multi ? '☐' : 'ABCDEFG'[k]}</span><span>${esc(q.options[i])}</span></button>`).join('')}</div>`;
    const paint = () => el.querySelectorAll('.opt').forEach(b => {
      const i = +b.dataset.i, on = multi ? sel.has(i) : sel === i;
      b.classList.toggle('chosen', on);
      if (multi) b.querySelector('.opt-key').textContent = on ? '☑' : '☐';
    });
    el.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i; sfx.click();
      if (multi) { sel.has(i) ? sel.delete(i) : sel.add(i); onAnswer([...sel].sort((a, b2) => a - b2)); }
      else { sel = i; onAnswer(i); }
      paint();
    }));
    paint();
    return;
  }

  if (q.type === 'tf') {
    el.innerHTML = `${head}<div class="tf">
      <button type="button" class="opt tf-btn true" data-v="true"><span class="big">✔</span>TRUE</button>
      <button type="button" class="opt tf-btn false" data-v="false"><span class="big">✘</span>FALSE</button></div>`;
    const paint = v => el.querySelectorAll('.tf-btn').forEach(b => b.classList.toggle('chosen', String(v) === b.dataset.v));
    el.querySelectorAll('.tf-btn').forEach(b => b.addEventListener('click', () => { sfx.click(); const v = b.dataset.v === 'true'; paint(v); onAnswer(v); }));
    paint(value);
    return;
  }

  if (q.type === 'match') {
    const chips = shuffled(q.right, s);
    el.innerHTML = `${head}<div class="dnd match">
      <div class="match-rows">${q.left.map((l, i) => `<div class="match-row"><div class="match-left">${esc(l)}</div>
        <div class="slot-box wide" data-slot="${i}"><span class="drop"></span></div></div>`).join('')}</div>
      <div class="chip-pool"></div></div>`;
    setupDnD(el.querySelector('.dnd'), chips, { ...(value || {}) }, v => onAnswer(v));
    return;
  }

  if (q.type === 'labels') {
    el.innerHTML = `${head}<div class="dnd labels">${screenScene('labels')}<div class="chip-pool"></div></div>`;
    setupDnD(el.querySelector('.dnd'), shuffled(q.labels, s), { ...(value || {}) }, v => onAnswer(v));
    return;
  }

  if (q.type === 'order') {
    const items = shuffled(q.items, s);
    const obj = {};
    (value || []).forEach((id, i) => { if (id) obj[i] = id; });
    el.innerHTML = `${head}<div class="dnd order">
      <div class="order-slots">${q.items.map((_, i) => `<div class="order-row"><span class="step-no">${i + 1}</span>
        <div class="slot-box wide" data-slot="${i}"><span class="drop"></span></div></div>`).join('')}</div>
      <div class="chip-pool"></div></div>`;
    setupDnD(el.querySelector('.dnd'), items, obj, v => onAnswer(q.items.map((_, i) => v[i] || null)));
    return;
  }

  if (q.type === 'fill') {
    el.innerHTML = `${head}${visual}<div class="fill-line"><span>${esc(q.before || '')}</span>
      <input class="fill-input" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false"
        placeholder="${esc(q.placeholder || '')}" value="${esc(value || '')}"><span>${esc(q.after || '')}</span></div>`;
    const inp = el.querySelector('input');
    inp.addEventListener('input', () => onAnswer(inp.value.trim()));
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
    return;
  }

  if (q.type === 'hotspot') {
    const scene = q.scene === 'filemenu' ? fileMenuScene() : q.scene === 'toolbar' ? toolbarScene() : screenScene('hotspot');
    el.innerHTML = `${head}<div class="hotspot-wrap">${scene}</div><p class="hint hs-hint">Tap your answer on the picture.</p>`;
    const wrap = el.querySelector('.hotspot-wrap'), hint = el.querySelector('.hs-hint');
    const paint = v => {
      el.querySelectorAll('[data-region]').forEach(r => r.classList.toggle('picked', r.dataset.region === v));
      if (v) hint.textContent = '✔ Your choice is marked in blue. Tap another part to change it.';
    };
    // Use the exact spot under the finger. (Phone browsers sometimes "snap" a tap to a
    // nearby part of the picture, which recorded the wrong area.)
    let down = null;
    wrap.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    wrap.addEventListener('pointerup', e => {
      if (e.button || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) { down = null; return; }
      down = null;
      const r = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-region]');
      if (!r || !wrap.contains(r)) return;
      sfx.click(); paint(r.dataset.region); onAnswer(r.dataset.region);
    });
    wrap.addEventListener('pointercancel', () => { down = null; });
    paint(value);
    return;
  }

  if (q.type === 'cell') {
    el.innerHTML = `${head}<div class="xl-mini-app"><div class="xl-formula"><span class="xl-namebox nb-out">${esc(value || '')}</span><span class="fx"><i>fx</i></span></div>
      ${sheetTable(q.sheet.cols, q.sheet.rows, { interactive: true })}</div>`;
    const paint = v => { el.querySelectorAll('td').forEach(td => td.classList.toggle('sel', td.dataset.cell === v)); el.querySelector('.nb-out').textContent = v || ''; };
    el.querySelector('.xl-grid').addEventListener('click', e => {
      const td = e.target.closest('td[data-cell]'); if (!td) return;
      sfx.click(); paint(td.dataset.cell); onAnswer(td.dataset.cell);
    });
    paint(value);
    return;
  }

  if (q.type === 'select') {
    let sel = [...(value || [])];
    let ctrlOn = false;
    el.innerHTML = `${head}<div class="xl-mini-app">
      <div class="sel-tools">${q.ctrl ? '<button type="button" class="ctrl-key" aria-pressed="false">Ctrl</button>' : ''}
        <span class="hint">${q.ctrl ? 'Hold Ctrl (or switch on the Ctrl button), then click the cells.' : 'Click a heading (letter or number) or a cell.'}</span>
        <button type="button" class="link-btn clear-sel">Clear</button></div>
      <div class="xl-formula"><span class="xl-namebox nb-out"></span><span class="fx"><i>fx</i></span></div>
      ${sheetTable(q.sheet.cols, q.sheet.rows, { interactive: true })}</div>`;
    const ctrlBtn = el.querySelector('.ctrl-key');
    const paint = () => {
      el.querySelectorAll('td').forEach(td => {
        const id = td.dataset.cell, col = id.match(/[A-Z]+/)[0], row = id.match(/\d+/)[0];
        td.classList.toggle('sel', sel.includes(id) || sel.includes('COL:' + col) || sel.includes('ROW:' + row));
      });
      el.querySelectorAll('.colh').forEach(th => th.classList.toggle('sel', sel.includes('COL:' + th.dataset.col)));
      el.querySelectorAll('.rowh').forEach(th => th.classList.toggle('sel', sel.includes('ROW:' + th.dataset.row)));
      const last = sel[sel.length - 1] || '';
      el.querySelector('.nb-out').textContent = last.startsWith('COL:') ? `${last.slice(4)}:${last.slice(4)}` : last.startsWith('ROW:') ? `${last.slice(4)}:${last.slice(4)}` : last;
    };
    ctrlBtn?.addEventListener('click', () => { ctrlOn = !ctrlOn; ctrlBtn.classList.toggle('on', ctrlOn); ctrlBtn.setAttribute('aria-pressed', ctrlOn); sfx.click(); });
    el.querySelector('.clear-sel').addEventListener('click', () => { sel = []; paint(); onAnswer([]); });
    el.querySelector('.xl-grid').addEventListener('click', e => {
      const t = e.target.closest('[data-cell],[data-col],[data-row]'); if (!t) return;
      const token = t.dataset.cell || (t.dataset.col ? 'COL:' + t.dataset.col : 'ROW:' + t.dataset.row);
      const add = q.ctrl && (ctrlOn || e.ctrlKey || e.metaKey);
      if (add) sel = sel.includes(token) ? sel.filter(x => x !== token) : [...sel, token];
      else sel = [token];
      sfx.click(); paint(); onAnswer([...sel].sort());
    });
    paint();
    return;
  }

  if (q.type === 'namebox') {
    el.innerHTML = `${head}<div class="xl-mini-app namebox-app">
      <div class="xl-formula"><input class="xl-namebox nb-in" type="text" maxlength="6" autocomplete="off" autocapitalize="characters"
        spellcheck="false" placeholder="A1" aria-label="Name Box" value="${esc(value || '')}">
        <button type="button" class="enter-key">Enter ⏎</button><span class="fx"><i>fx</i></span></div>
      <p class="nb-msg hint">Click the Name Box, type the address, then press Enter.</p>
      ${sheetTable(q.sheet.cols, q.sheet.rows, { interactive: false })}</div>`;
    const inp = el.querySelector('.nb-in'), msg = el.querySelector('.nb-msg');
    const go = (v, silent) => {
      v = String(v || '').trim().toUpperCase();
      if (!/^[A-Z]{1,2}\d{1,4}$/.test(v)) { if (!silent) { msg.textContent = 'Hmm, a cell address is a letter then a number, like A1.'; sfx.wrong(); } return; }
      el.querySelectorAll('td').forEach(td => td.classList.toggle('sel', td.dataset.cell === v));
      const td = el.querySelector(`td[data-cell="${v}"]`);
      if (td) { td.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: silent ? 'auto' : 'smooth' }); msg.textContent = `Zoom! You are now in cell ${v}.`; }
      else msg.textContent = `You jumped to ${v} – it is outside this small picture.`;
      if (!silent) { sfx.click(); onAnswer(v); }
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(inp.value); } });
    el.querySelector('.enter-key').addEventListener('click', () => go(inp.value));
    if (value) go(value, true);
    return;
  }

  el.innerHTML = `${head}<p>Unknown activity type.</p>`;
}

// ---------- review after submission ----------
export function renderReview(q, value, res, index) {
  const ok = res && res.ok;
  const correct = res ? fmtAnswer(q, res.correct) : '';
  return `<div class="review ${ok ? 'ok' : 'bad'}">
    <div class="review-head"><span class="review-mark">${ok ? '✔' : '✘'}</span><b>${index + 1}. ${esc(q.prompt)}</b></div>
    <div class="review-body">
      <div>Your answer: <span class="ans">${esc(fmtAnswer(q, value))}</span></div>
      ${ok ? '' : `<div>Correct answer: <span class="ans good">${esc(correct)}</span></div>`}
      ${q.explain ? `<div class="explain">💡 ${esc(q.explain)}</div>` : ''}
    </div></div>`;
}

// ---------- random answers (used only by the classroom simulator) ----------
export function randomAnswer(q) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const cell = (cols, rows) => LETTERS[Math.floor(Math.random() * cols)] + (1 + Math.floor(Math.random() * rows));
  switch (q.type) {
    case 'mcq': return Math.floor(Math.random() * q.options.length);
    case 'tf': return Math.random() < 0.5;
    case 'multi': { const r = q.options.map((_, i) => i).filter(() => Math.random() < 0.5); return r.length ? r : [0]; }
    case 'match': { const ids = shuffled(q.right.map(r => r.id), Math.random()); return Object.fromEntries(q.left.map((_, i) => [String(i), ids[i]])); }
    case 'labels': { const ids = shuffled(q.labels.map(r => r.id), Math.random()); return Object.fromEntries(q.slots.map((s, i) => [s, ids[i]])); }
    case 'order': return shuffled(q.items.map(i => i.id), Math.random());
    case 'fill': return pick(['TABLES', 'C15', 'E2', 'CELLS', 'D3']);
    case 'hotspot': return q.scene === 'filemenu' ? pick(FILE_MENU) : q.scene === 'toolbar' ? pick(['bold', 'italic', 'underline', 'borders', 'fill', 'fontcolor', 'center']) : pick(['menu', 'toolbar', 'document', 'namebox', 'sheets']);
    case 'cell': return cell(q.sheet.cols, q.sheet.rows);
    case 'select': return pick([['COL:C'], ['ROW:3'], ['B2', 'D4', 'E6'], [cell(6, 7)], ['COL:B']]).sort();
    case 'namebox': return pick(['B7', 'F12', 'C15', 'A1']);
    default: return null;
  }
}
