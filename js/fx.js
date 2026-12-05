// Shared helpers: safe HTML, robot guide, sounds, confetti, titles.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐧', '🦄', '🐙', '🐨', '🐰', '🐲', '🦉', '🐬', '🐝', '🦖'];

export function fmtTime(sec) {
  if (sec == null || isNaN(sec)) return '—';
  sec = Math.max(0, Math.round(Number(sec)));
  if (sec < 60) return `${sec} sec`;
  return `${Math.floor(sec / 60)} min ${String(sec % 60).padStart(2, '0')} s`;
}
export const clock = sec => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

// Achievement title grows with points
export function titleFor(points = 0) {
  if (points >= 380) return 'Spreadsheet Superstar';
  if (points >= 300) return 'Toolbar Expert';
  if (points >= 220) return 'Selection Champion';
  if (points >= 150) return 'Cell Master';
  if (points >= 70) return 'Excel Explorer';
  return 'Rookie Explorer';
}

// Gridly – the friendly robot guide (original drawing)
export function robotSVG(mood = 'happy', size = 120) {
  const mouth = mood === 'wow'
    ? '<ellipse cx="60" cy="66" rx="7" ry="8" fill="#14532d"/>'
    : mood === 'think'
      ? '<path d="M50 67 h20" stroke="#14532d" stroke-width="4" stroke-linecap="round"/>'
      : '<path d="M47 63 q13 12 26 0" stroke="#14532d" stroke-width="4" fill="none" stroke-linecap="round"/>';
  return `<svg class="robot ${mood}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
    <line x1="60" y1="8" x2="60" y2="22" stroke="#0f7a43" stroke-width="4"/>
    <circle cx="60" cy="7" r="6" fill="#ffd23f" class="robot-bulb"/>
    <rect x="22" y="22" width="76" height="60" rx="16" fill="#2ecc71" stroke="#0f7a43" stroke-width="4"/>
    <rect x="32" y="32" width="56" height="40" rx="10" fill="#eafff2"/>
    <g class="robot-eyes"><circle cx="47" cy="48" r="6" fill="#14532d"/><circle cx="73" cy="48" r="6" fill="#14532d"/>
    <circle cx="49" cy="46" r="2" fill="#fff"/><circle cx="75" cy="46" r="2" fill="#fff"/></g>
    ${mouth}
    <rect x="14" y="44" width="8" height="18" rx="4" fill="#0f7a43"/><rect x="98" y="44" width="8" height="18" rx="4" fill="#0f7a43"/>
    <rect x="38" y="84" width="44" height="26" rx="8" fill="#27ae60" stroke="#0f7a43" stroke-width="4"/>
    <g fill="#eafff2"><rect x="44" y="90" width="9" height="6" rx="1"/><rect x="55.5" y="90" width="9" height="6" rx="1"/><rect x="67" y="90" width="9" height="6" rx="1"/>
    <rect x="44" y="98" width="9" height="6" rx="1"/><rect x="55.5" y="98" width="9" height="6" rx="1"/><rect x="67" y="98" width="9" height="6" rx="1"/></g>
  </svg>`;
}

// ---------- Sound effects (made with Web Audio, no files needed) ----------
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('eq_muted') === '1'; } catch { /* storage may be blocked */ }
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem('eq_muted', v ? '1' : '0'); } catch { /* ignore */ } }
function tone(freq, start, dur, type = 'sine', vol = 0.15) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    const t = ctx.currentTime + start;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  } catch { /* audio not available */ }
}
export const sfx = {
  click: () => tone(660, 0, 0.08, 'triangle', 0.08),
  correct: () => { tone(784, 0, 0.15, 'triangle'); tone(1047, 0.12, 0.25, 'triangle'); },
  wrong: () => { tone(220, 0, 0.18, 'sawtooth', 0.06); tone(180, 0.15, 0.22, 'sawtooth', 0.05); },
  tick: () => tone(1200, 0, 0.05, 'square', 0.04),
  start: () => { [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.18, 'triangle')); },
  fanfare: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.22, 'triangle', 0.14)); },
  badge: () => { [880, 1175, 1568].forEach((f, i) => tone(f, i * 0.09, 0.2, 'sine', 0.12)); }
};

// ---------- Confetti ----------
export function confetti(duration = 2500) {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const resize = () => { c.width = innerWidth; c.height = innerHeight; };
  resize();
  const colors = ['#21a366', '#ffd23f', '#ff6b6b', '#4dabf7', '#b197fc', '#ff922b'];
  const parts = Array.from({ length: 140 }, () => ({
    x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5,
    vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4, r: 4 + Math.random() * 6,
    a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3, col: colors[(Math.random() * colors.length) | 0]
  }));
  const t0 = performance.now();
  (function frame(t) {
    g.clearRect(0, 0, c.width, c.height);
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.a += p.va; p.vy += 0.04;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.col;
      g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore();
    });
    if (t - t0 < duration) requestAnimationFrame(frame); else c.remove();
  })(t0);
}

export function toast(msg, kind = 'info', ms = 2600) {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
}

export const trophy = pos => pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : '';
