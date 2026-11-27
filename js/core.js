'use strict';
// ===== Grundlagen: Pixel-Darstellung, Isometrie, Pixelschrift, Eingabe, Töne =====
// Die Welt wird in niedriger Auflösung (ca. 360 Pixel hoch) gezeichnet und pixelig hochskaliert.
// Die Oberfläche liegt darüber, mit eigener Pixelschrift.

const TW = 64, TH = 32;              // Größe einer Bodenkachel (Raute) in Iso-Einheiten (= 32×16 Pixel)
const ISO_R = TW / 2 * Math.SQRT2;   // 1 Kachel Radius in Iso-Einheiten (für Kreise am Boden)
const WS = 0.5;                      // Welt-Pixel pro Iso-Einheit
const canvas = document.getElementById('game');
const mainCtx = canvas.getContext('2d');
const low = document.createElement('canvas');
let lowCtx = low.getContext('2d');
let ctx = mainCtx;                   // aktuelles Zeichenziel (Welt: lowCtx, Oberfläche: mainCtx)
let VW = 0, VH = 0, ZOOM = 1, DPR = 1, PX = 2, UIS = 1, LW = 0, LH = 0;

// Farben im Stil: dunkles Lila, Limettengrün als Akzent
const C_DARK = '#14081f', C_PANEL = '#1c0b2e', C_PANEL2 = '#2e1247', C_BORDER = '#7b3fb8', C_BORDER2 = '#4a1f78',
  C_LIGHT = '#a86ae0', C_LIME = '#b8ff3c', C_LIME2 = '#62d62a', C_TEXT = '#efe4d2', C_GOLD = '#ffd84a';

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
  const cw = window.innerWidth, ch = window.innerHeight;
  canvas.width = Math.round(cw * DPR); canvas.height = Math.round(ch * DPR);
  PX = Math.max(1, Math.round(ch / 360));            // Größe eines Welt-Pixels in Bildschirmpunkten
  UIS = Math.max(1, Math.floor(ch / 720 + 0.15));    // Skalierung der Oberfläche
  LW = Math.ceil(cw / PX); LH = Math.ceil(ch / PX);
  low.width = LW; low.height = LH; lowCtx = low.getContext('2d');
  lowCtx.imageSmoothingEnabled = false; mainCtx.imageSmoothingEnabled = false;
  VW = cw / UIS; VH = ch / UIS;
  ZOOM = WS * PX / UIS;                               // Oberflächen-Punkte pro Iso-Einheit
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
// Kamera in ganzen Welt-Pixeln (kein Flimmern)
function camLX() { return Math.round((cam.ix + cam.ox) * WS) - (LW >> 1); }
function camLY() { return Math.round((cam.iy + cam.oy) * WS) - (LH >> 1); }
function setWorldTransform() { ctx = lowCtx; ctx.setTransform(WS, 0, 0, WS, -camLX(), -camLY()); }
function setUITransform() { ctx = mainCtx; ctx.setTransform(DPR * UIS, 0, 0, DPR * UIS, 0, 0); ctx.imageSmoothingEnabled = false; }
function presentLow() { mainCtx.setTransform(1, 0, 0, 1, 0, 0); mainCtx.imageSmoothingEnabled = false; mainCtx.drawImage(low, 0, 0, LW * PX * DPR, LH * PX * DPR); }
function worldToLow(x, y, z = 0) { return { x: isoX(x, y) * WS - camLX(), y: (isoY(x, y) - z) * WS - camLY() }; }
function worldToScreen(x, y, z = 0) { const p = worldToLow(x, y, z); return { x: p.x * PX / UIS, y: p.y * PX / UIS }; }
function screenToWorld(mx, my) { return fromIso((mx * UIS / PX + camLX()) / WS, (my * UIS / PX + camLY()) / WS); }
function viewIso() { const x0 = camLX() / WS, y0 = camLY() / WS; return [x0, y0, x0 + LW / WS, y0 + LH / WS]; }
// Bild pixelgenau in die Welt setzen (ix/iy in Iso-Einheiten, Bild in Welt-Pixeln)
function blit(img, ix, iy, flip = false) {
  const x = Math.round(ix * WS) / WS, y = Math.round(iy * WS) / WS;
  if (!flip) ctx.drawImage(img, x, y, img.width / WS, img.height / WS);
  else { ctx.save(); ctx.translate(x + img.width / WS, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, img.width / WS, img.height / WS); ctx.restore(); }
}

// ----- Pixelschrift (5×7, nur Großbuchstaben) -----
const GLYPH_SRC = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', B: '####.|#...#|#...#|####.|#...#|#...#|####.', C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '###..|#..#.|#...#|#...#|#...#|#..#.|###..', E: '#####|#....|#....|####.|#....|#....|#####', F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.####', H: '#...#|#...#|#...#|#####|#...#|#...#|#...#', I: '###|.#.|.#.|.#.|.#.|.#.|###',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..', K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|#...#|##..#|#.#.#|#..##|#...#|#...#', O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....', Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..', U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..', W: '#...#|#...#|#...#|#.#.#|#.#.#|#.#.#|.#.#.', X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  'Ä': '#...#|.###.|#...#|#####|#...#|#...#|#...#', 'Ö': '#...#|.###.|#...#|#...#|#...#|#...#|.###.', 'Ü': '#...#|.....|#...#|#...#|#...#|#...#|.###.',
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '.#.|##.|.#.|.#.|.#.|.#.|###', 2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
  3: '####.|....#|....#|.###.|....#|....#|####.', 4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '.###.|#....|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  9: '.###.|#...#|#...#|.####|....#|....#|.###.',
  ' ': '...|...|...|...|...|...|...', '.': '.|.|.|.|.|.|#', ',': '..|..|..|..|..|.#|#.', ':': '.|.|#|.|.|#|.', ';': '..|..|.#|..|..|.#|#.',
  '!': '#|#|#|#|#|.|#', '?': '.###.|#...#|....#|...#.|..#..|.....|..#..', '-': '...|...|...|###|...|...|...', '–': '....|....|....|####|....|....|....',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....', '%': '##..#|##.#.|...#.|..#..|.#...|.#.##|#..##', '/': '....#|...#.|...#.|..#..|.#...|.#...|#....',
  '(': '.#|#.|#.|#.|#.|#.|.#', ')': '#.|.#|.#|.#|.#|.#|#.', "'": '#|#|.|.|.|.|.', '"': '#.#|#.#|...|...|...|...|...', '·': '.|.|.|#|.|.|.',
  '×': '.....|.....|#...#|.#.#.|..#..|.#.#.|#...#', '=': '....|....|####|....|####|....|....', '→': '.....|..#..|...#.|#####|...#.|..#..|.....',
  '_': '.....|.....|.....|.....|.....|.....|#####', '[': '##|#.|#.|#.|#.|#.|##', ']': '##|.#|.#|.#|.#|.#|##', '&': '.#...|#.#..|#.#..|.#...|#.#.#|#..#.|.##.#',
  '♪': '..##|..#.|..#.|..#.|###.|###.|....', '<': '...#|..#.|.#..|#...|.#..|..#.|...#', '>': '#...|.#..|..#.|...#|..#.|.#..|#...',
};
const GLYPHS = {};
for (const ch in GLYPH_SRC) { const rows = GLYPH_SRC[ch].split('|'); GLYPHS[ch] = { rows, w: rows[0].length }; }
GLYPHS['✕'] = GLYPHS['×']; GLYPHS['⚔'] = GLYPHS['×']; GLYPHS['…'] = GLYPHS['.'];
function glyphOf(ch) { return GLYPHS[ch] || GLYPHS['?']; }
function fontK(size) { return size >= 44 ? Math.round(size / 11) : size >= 24 ? 3 : size >= 15 ? 2 : 1; }
function textW(str, size = 14) {
  const k = fontK(size); let w = 0;
  for (const ch of String(str).toUpperCase()) w += (glyphOf(ch).w + 1) * k;
  return Math.max(0, w - k);
}
const TEXT_CACHE = new Map();
function textImg(str, k, color, shadow) {
  const key = str + '|' + k + '|' + color + '|' + shadow;
  let c = TEXT_CACHE.get(key);
  if (c) return c;
  if (TEXT_CACHE.size > 900) TEXT_CACHE.clear();
  let w = 0; for (const ch of str) w += (glyphOf(ch).w + 1) * k;
  c = document.createElement('canvas'); c.width = Math.max(1, w + k); c.height = 8 * k;
  const g = c.getContext('2d');
  for (const pass of shadow ? [0, 1] : [1]) {
    g.fillStyle = pass ? color : C_DARK;
    let x = pass ? 0 : k;
    const oy = pass ? 0 : k;
    for (const ch of str) {
      const gl = glyphOf(ch);
      for (let r = 0; r < 7; r++) for (let q = 0; q < gl.w; q++) if (gl.rows[r][q] === '#') g.fillRect(x + q * k, oy + r * k, k, k);
      x += (gl.w + 1) * k;
    }
  }
  TEXT_CACHE.set(key, c);
  return c;
}
function text(str, x, y, o = {}) {
  const k = fontK(o.size || 14), s = String(str).toUpperCase(), sh = o.shadow !== false;
  const img = textImg(s, k, o.color || C_TEXT, sh), w = img.width - k;
  const dx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const dy = o.base === 'middle' ? y - 3.5 * k : o.base === 'top' ? y : y - 7 * k;
  ctx.drawImage(img, Math.round(dx), Math.round(dy));
}

// Vektor-Zeichnung halb so groß zeichnen und pixelig vergrößern (für Symbole)
const PIX_CACHE = new Map();
function pixelated(key, w, h, x, y, draw) {
  let c = PIX_CACHE.get(key);
  if (!c) {
    if (PIX_CACHE.size > 600) PIX_CACHE.clear();
    c = document.createElement('canvas'); c.width = Math.ceil(w / 2); c.height = Math.ceil(h / 2);
    const g = c.getContext('2d'), old = ctx;
    ctx = g; ctx.scale(0.5, 0.5);
    try { draw(w / 2, h / 2); } finally { ctx = old; }
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 3; i < a.length; i += 4) a[i] = a[i] < 110 ? 0 : 255;  // harte Kanten
    g.putImageData(d, 0, 0);
    PIX_CACHE.set(key, c);
  }
  ctx.drawImage(c, Math.round(x - w / 2), Math.round(y - h / 2), c.width * 2, c.height * 2);
}

// ----- Eingabe -----
const Input = { mx: 0, my: 0, left: false, right: false, leftPressed: false, rightPressed: false, keys: {}, pressed: {}, shift: false, ctrl: false };
function keyName(e) { return e.code.startsWith('Digit') ? e.code.slice(5) : e.code === 'Tab' ? 'tab' : e.key.toLowerCase(); }
canvas.addEventListener('mousemove', e => { Input.mx = e.clientX / UIS; Input.my = e.clientY / UIS; });
canvas.addEventListener('mousedown', e => {
  Sfx.init();
  Input.mx = e.clientX / UIS; Input.my = e.clientY / UIS;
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
