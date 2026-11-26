'use strict';
// ===== Grundlagen: Canvas, Isometrie, Eingabe, Hilfsfunktionen, Töne =====

const TW = 64, TH = 32;              // Größe einer Bodenkachel (Raute) in Pixeln
const ISO_R = TW / 2 * Math.SQRT2;   // 1 Kachel Radius in Pixeln (für Kreise am Boden)
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let VW = 0, VH = 0, ZOOM = 1, DPR = 1;
const FONT = '"Palatino Linotype", "Book Antiqua", Georgia, serif';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
function weighted(list) {
  let t = 0; for (const e of list) t += e.w;
  let r = Math.random() * t;
  for (const e of list) { r -= e.w; if (r <= 0) return e; }
  return list[list.length - 1];
}
function angDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}
function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mixCol(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${(A[0] + (B[0] - A[0]) * t) | 0},${(A[1] + (B[1] - A[1]) * t) | 0},${(A[2] + (B[2] - A[2]) * t) | 0})`;
}

function resize() {
  DPR = window.devicePixelRatio || 1;
  VW = window.innerWidth; VH = window.innerHeight;
  canvas.width = Math.round(VW * DPR); canvas.height = Math.round(VH * DPR);
  ZOOM = clamp(VH / 760, 0.75, 1.7);
  if (typeof Light !== 'undefined') Light.resize();
}
window.addEventListener('resize', resize);

// ----- Isometrie -----
// Welt: x/y in Kacheln. Bildschirm: Raute, x nach rechts-unten, y nach links-unten.
function isoX(x, y) { return (x - y) * TW / 2; }
function isoY(x, y) { return (x + y) * TH / 2; }
function fromIso(ix, iy) { const a = ix / (TW / 2), b = iy / (TH / 2); return { x: (a + b) / 2, y: (b - a) / 2 }; }

const cam = { ix: 0, iy: 0, shake: 0, ox: 0, oy: 0 };
function camSnap(x, y) { cam.ix = isoX(x, y); cam.iy = isoY(x, y) - 20; }
function camUpdate(dt, x, y) {
  const k = Math.min(1, dt * 9);
  cam.ix += (isoX(x, y) - cam.ix) * k;
  cam.iy += (isoY(x, y) - 20 - cam.iy) * k;
  cam.shake = Math.max(0, cam.shake - dt * 25);
  cam.ox = (Math.random() - 0.5) * cam.shake;
  cam.oy = (Math.random() - 0.5) * cam.shake;
}
function setWorldTransform() {
  ctx.setTransform(DPR * ZOOM, 0, 0, DPR * ZOOM,
    DPR * (VW / 2 - (cam.ix + cam.ox) * ZOOM), DPR * (VH / 2 - (cam.iy + cam.oy) * ZOOM));
}
function setUITransform() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
function screenToWorld(mx, my) { return fromIso((mx - VW / 2) / ZOOM + cam.ix + cam.ox, (my - VH / 2) / ZOOM + cam.iy + cam.oy); }
function worldToScreen(x, y, z = 0) {
  return { x: (isoX(x, y) - cam.ix - cam.ox) * ZOOM + VW / 2, y: (isoY(x, y) - z - cam.iy - cam.oy) * ZOOM + VH / 2 };
}
function viewIso() { // sichtbarer Bereich in Iso-Pixeln
  const hw = VW / 2 / ZOOM, hh = VH / 2 / ZOOM;
  return [cam.ix - hw, cam.iy - hh, cam.ix + hw, cam.iy + hh];
}

// ----- Text -----
function setFont(size, bold, italic) { ctx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${FONT}`; }
function text(str, x, y, o = {}) {
  setFont(o.size || 14, o.bold, o.italic);
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.base || 'alphabetic';
  if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.9)'; ctx.fillText(str, x + 1, y + 1); }
  ctx.fillStyle = o.color || '#ddd';
  ctx.fillText(str, x, y);
}
function textW(str, size = 14, bold = false, italic = false) { setFont(size, bold, italic); return ctx.measureText(str).width; }

// ----- Eingabe -----
const Input = { mx: 0, my: 0, left: false, right: false, leftPressed: false, rightPressed: false, keys: {}, pressed: {}, shift: false, ctrl: false };
function keyName(e) { return e.code.startsWith('Digit') ? e.code.slice(5) : e.code === 'Tab' ? 'tab' : e.key.toLowerCase(); }
canvas.addEventListener('mousemove', e => { Input.mx = e.clientX; Input.my = e.clientY; });
canvas.addEventListener('mousedown', e => {
  Sfx.init();
  Input.mx = e.clientX; Input.my = e.clientY;
  if (e.button === 0) { Input.left = true; Input.leftPressed = true; }
  if (e.button === 2) { Input.right = true; Input.rightPressed = true; }
  Input.shift = e.shiftKey; Input.ctrl = e.ctrlKey;
});
window.addEventListener('mouseup', e => { if (e.button === 0) Input.left = false; if (e.button === 2) Input.right = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  Sfx.init();
  const k = keyName(e);
  if (!Input.keys[k]) Input.pressed[k] = true;
  Input.keys[k] = true; Input.shift = e.shiftKey; Input.ctrl = e.ctrlKey;
  if (k === 'tab' || k === ' ' || k === 'alt') e.preventDefault();
  if (e.ctrlKey && ['w', 'r', 'q', 'e', 's', 'd', 'p'].includes(k)) e.preventDefault(); // Strg+W schließt sonst das Fenster
});
window.addEventListener('keyup', e => { Input.keys[keyName(e)] = false; Input.shift = e.shiftKey; Input.ctrl = e.ctrlKey; });
window.addEventListener('blur', () => { Input.keys = {}; Input.left = Input.right = false; });
function endFrameInput() { Input.leftPressed = Input.rightPressed = false; Input.pressed = {}; }

// ----- Einstellungen (im localStorage) -----
const Settings = {
  move: 'mouse', sfx: 0.8, music: 0.6,
  load() { try { Object.assign(this, JSON.parse(localStorage.getItem('aschenreich-settings')) || {}); } catch (e) { /* egal */ } },
  save() { try { localStorage.setItem('aschenreich-settings', JSON.stringify({ move: this.move, sfx: this.sfx, music: this.music })); } catch (e) { /* egal */ } },
};
Settings.load();

// ----- Töne (im Code erzeugt, keine Dateien) -----
const Sfx = {
  ac: null, master: null, last: {},
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ac.createGain(); this.master.gain.value = 0.28 * Settings.sfx;
      this.master.connect(this.ac.destination);
      Music.init(this.ac, this.ac.destination); Music.setVolume(Settings.music);
    } catch (e) { this.ac = null; }
  },
  setVolume(v) { Settings.sfx = v; if (this.master) this.master.gain.value = 0.28 * v; },
  tone(freq, dur, type = 'square', vol = 0.3, slideTo = 0, delay = 0) {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.3, freq = 1200, delay = 0) {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime + delay;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  play(name) {
    if (!this.ac) return;
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < 45) return;
    this.last[name] = now;
    switch (name) {
      case 'swing': this.noise(0.12, 0.22, 2500); break;
      case 'hit': this.noise(0.08, 0.3, 900); this.tone(140, 0.08, 'square', 0.1, 70); break;
      case 'fire': this.noise(0.3, 0.18, 700); this.tone(220, 0.25, 'sawtooth', 0.07, 110); break;
      case 'boom': this.noise(0.4, 0.35, 450); this.tone(90, 0.35, 'sine', 0.35, 40); break;
      case 'frost': this.tone(1200, 0.35, 'triangle', 0.14, 500); this.noise(0.3, 0.14, 4000); break;
      case 'zap': this.tone(900, 0.12, 'sawtooth', 0.12, 300); this.noise(0.15, 0.18, 5000); break;
      case 'hurt': this.tone(200, 0.15, 'square', 0.15, 90); break;
      case 'die': this.noise(0.25, 0.22, 600); break;
      case 'pickup': this.tone(660, 0.07, 'triangle', 0.2); this.tone(990, 0.1, 'triangle', 0.2, 0, 0.06); break;
      case 'drop': this.tone(500, 0.05, 'triangle', 0.1); break;
      case 'rare': this.tone(523, 0.15, 'triangle', 0.22); this.tone(784, 0.25, 'triangle', 0.22, 0, 0.12); break;
      case 'unique': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.2, 0, i * 0.1)); break;
      case 'level': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'square', 0.1, 0, i * 0.09)); break;
      case 'flask': this.tone(300, 0.25, 'sine', 0.25, 600); break;
      case 'portal': this.tone(200, 0.8, 'sine', 0.25, 800); this.noise(0.6, 0.1, 2000); break;
      case 'arrow': this.noise(0.08, 0.14, 3000); break;
      case 'slam': this.noise(0.4, 0.45, 300); this.tone(70, 0.35, 'sine', 0.45, 35); break;
      case 'nomana': this.tone(150, 0.1, 'square', 0.1); break;
      case 'click': this.tone(800, 0.04, 'triangle', 0.12); break;
      case 'roar': this.noise(0.6, 0.35, 380); this.tone(110, 0.55, 'sawtooth', 0.12, 60); break;
    }
  }
};
