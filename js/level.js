'use strict';
// ===== Karte: Erzeugung (Räume + Gänge), Boden, Wände, Fackeln, Licht =====

const THEMES = [
  { name: 'Gruft',       mortar: '#1a0a2a', stone: '#2e1247', light: '#3c1a5c', dark: '#24103a', accent: '#2a3a24', wallTop: '#4a1f78', wallTopD: '#3e1a66', wallEdge: '#5a2a8a', wallL: '#3a1860', wallR: '#2a1048' },
  { name: 'Klüfte',      mortar: '#1a0c12', stone: '#3e1e2e', light: '#4e2838', dark: '#301624', accent: '#4a2a1a', wallTop: '#5a2a40', wallTopD: '#4c2236', wallEdge: '#6a3450', wallL: '#46203a', wallR: '#34162a' },
  { name: 'Frosthallen', mortar: '#0c0c26', stone: '#1e2252', light: '#2a3068', dark: '#181a42', accent: '#3a5a8a', wallTop: '#2e3a7a', wallTopD: '#26306a', wallEdge: '#3e4c94', wallL: '#262c66', wallR: '#1a1e4c' },
  { name: 'Glutgrube',   mortar: '#1a0410', stone: '#3a0e26', light: '#4a1430', dark: '#2c0a1c', accent: '#8a2a10', wallTop: '#5a1430', wallTopD: '#4a1028', wallEdge: '#6e1c3a', wallL: '#46102a', wallR: '#320a1e' },
];
const AREA_ADJ = ['Verfluchte', 'Vergessene', 'Stille', 'Hungrige', 'Verlorene', 'Ewige', 'Bleiche', 'Flüsternde'];
const WALL_H = 46;

const Level = {
  w: 64, h: 64, tiles: null, seen: null, edge: null, shade: null, deco: null,
  rooms: [], startRoom: null, exitRoom: null, torches: [], torchAt: new Map(),
  start: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, depth: 1, theme: THEMES[0], name: '',

  idx(i, j) { return j * this.w + i; },
  isFloor(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h && this.tiles[j * this.w + i] === 1; },
  walkable(x, y) { return this.isFloor(Math.floor(x), Math.floor(y)); },
  blocked(x, y, r) {
    return !this.walkable(x - r, y - r) || !this.walkable(x + r, y - r) ||
           !this.walkable(x - r, y + r) || !this.walkable(x + r, y + r);
  },
  clearLine(ax, ay, bx, by, r = 0) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.25);
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (r ? this.blocked(x, y, r) : !this.walkable(x, y)) return false;
    }
    return true;
  },
  set(i, j) { if (i > 0 && j > 0 && i < this.w - 1 && j < this.h - 1) this.tiles[this.idx(i, j)] = 1; },
  carve(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j); },
  corridor(a, b) {
    const hline = (x1, x2, y) => { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2) + 1; x++) { this.set(x, y); this.set(x, y + 1); } };
    const vline = (y1, y2, x) => { for (let y = Math.min(y1, y2); y <= Math.max(y1, y2) + 1; y++) { this.set(x, y); this.set(x + 1, y); } };
    if (Math.random() < 0.5) { hline(a.cx, b.cx, a.cy); vline(a.cy, b.cy, b.cx); }
    else { vline(a.cy, b.cy, a.cx); hline(a.cx, b.cx, b.cy); }
  },

  generate(depth) {
    this.depth = depth;
    this.theme = THEMES[Math.floor((depth - 1) / 3) % THEMES.length];
    this.name = pick(AREA_ADJ) + ' ' + this.theme.name;
    const W = this.w, H = this.h;
    this.tiles = new Uint8Array(W * H);
    this.seen = new Uint8Array(W * H);
    this.edge = new Uint8Array(W * H);
    this.shade = new Float32Array(W * H).map(() => Math.random());
    this.deco = new Uint8Array(W * H);

    // Räume
    const rooms = [];
    for (let a = 0; a < 500 && rooms.length < 14; a++) {
      const w = randi(5, 11), h = randi(5, 11), x = randi(2, W - w - 3), y = randi(2, H - h - 3);
      if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
      rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    }
    for (const r of rooms) this.carve(r.x, r.y, r.w, r.h);
    for (const r of rooms) { // Ecken abrunden
      if (Math.random() < 0.7) for (const [cx, cy] of [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) this.tiles[this.idx(cx, cy)] = 0;
    }
    for (const r of rooms) { // Säulen in großen Räumen
      if (r.w >= 9 && r.h >= 9 && Math.random() < 0.6)
        for (const [px, py] of [[r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]]) this.tiles[this.idx(px, py)] = 0;
    }
    // Gänge: jeder Raum zum nächsten früheren, plus 2 Schleifen
    for (let i = 1; i < rooms.length; i++) {
      let best = 0, bd = 1e9;
      for (let k = 0; k < i; k++) { const d = Math.abs(rooms[k].cx - rooms[i].cx) + Math.abs(rooms[k].cy - rooms[i].cy); if (d < bd) { bd = d; best = k; } }
      this.corridor(rooms[i], rooms[best]);
    }
    for (let n = 0; n < 2; n++) { const a = pick(rooms), b = pick(rooms); if (a !== b) this.corridor(a, b); }

    // Start und Ausgang (am weitesten entfernter Raum)
    this.rooms = rooms; this.startRoom = rooms[0];
    this.start = { x: rooms[0].cx + 0.5, y: rooms[0].cy + 0.5 };
    const dist = this.bfs(rooms[0].cx, rooms[0].cy);
    let far = rooms[1] || rooms[0], fd = -1;
    for (const r of rooms) { const d = dist[this.idx(r.cx, r.cy)]; if (d > fd) { fd = d; far = r; } }
    this.exitRoom = far;
    this.exit = { x: far.cx + 0.5, y: far.cy + 0.5 };

    // Randwände, Deko, Fackeln
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = this.idx(i, j);
      if (this.tiles[k] === 1) { if (Math.random() < 0.08) this.deco[k] = randi(1, 4); continue; }
      let e = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (this.isFloor(i + di, j + dj)) e = 1;
      this.edge[k] = e;
    }
    this.makeTextures();
    this.torches = []; this.torchAt = new Map();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (this.tiles[this.idx(i, j)] === 1) continue;
      const faceL = this.isFloor(i, j + 1), faceR = this.isFloor(i + 1, j);
      if (!faceL && !faceR) continue;
      if (Math.random() > 0.05) continue;
      if (this.torches.some(t => Math.abs(t.i - i) + Math.abs(t.j - j) < 6)) continue;
      const face = faceL ? 'L' : 'R';
      const t = { i, j, face, phase: Math.random() * 10, x: face === 'L' ? i + 0.5 : i + 1.08, y: face === 'L' ? j + 1.08 : j + 0.5 };
      this.torches.push(t); this.torchAt.set(this.idx(i, j), t);
    }
  },

  bfs(si, sj) {
    const d = new Int32Array(this.w * this.h).fill(-1), q = [this.idx(si, sj)];
    d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % this.w, j = (k / this.w) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (!this.isFloor(ni, nj)) continue;
        const nk = this.idx(ni, nj);
        if (d[nk] < 0) { d[nk] = d[k] + 1; q.push(nk); }
      }
    }
    return d;
  },

  reveal(x, y, r = 10) {
    const r2 = r * r;
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
      const dx = i + 0.5 - x, dy = j + 0.5 - y;
      if (dx * dx + dy * dy < r2) this.seen[this.idx(i, j)] = 1;
    }
  },

  // ----- Pixel-Kacheln (einmal pro Ebene erzeugt) -----
  makeTextures() {
    const t = this.theme, key = t.name;
    if (TEX_CACHE[key]) { this.tex = TEX_CACHE[key]; return; }
    const tex = { floor: [], wall: [] };
    // Boden: Raute 32×16, 2×2 Steine mit Fugen
    for (let v = 0; v < 4; v++) {
      const c = makeCanvas(32, 16), g = c.getContext('2d');
      for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
        const dx = Math.abs(x + 0.5 - 16) / 16, dy = Math.abs(y + 0.5 - 8) / 8;
        if (dx + dy > 1) continue;
        const fx = (x + 0.5 - 16) / 32 + (y + 0.5) / 16, fy = (y + 0.5) / 16 - (x + 0.5 - 16) / 32;
        const sx = (fx * 2) % 1, sy = (fy * 2) % 1;
        let col = t.stone;
        if (sx < 0.09 || sy < 0.09 || dx + dy > 0.93) col = t.mortar;
        else if (sx < 0.22 || sy < 0.22) col = t.light;
        else if (sx > 0.85 || sy > 0.85) col = t.dark;
        else if (Math.random() < 0.06) col = t.dark;
        else if (Math.random() < 0.03) col = t.light;
        if (v === 3 && col === t.stone && Math.random() < 0.2) col = t.accent;
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
      if (v === 2) { g.fillStyle = t.mortar; let x = 10, y = 6; for (let k = 0; k < 9; k++) { g.fillRect(x, y, 1, 1); x += 1; y += Math.random() < 0.5 ? 1 : 0; } }
      tex.floor.push(c);
    }
    // Wand: Block 32 breit, Deckfläche + zwei Seiten (23 Pixel hoch)
    for (let v = 0; v < 3; v++) {
      const H = 23, c = makeCanvas(32, 16 + H), g = c.getContext('2d');
      for (let y = 0; y < 16 + H; y++) for (let x = 0; x < 32; x++) {
        const dx = Math.abs(x + 0.5 - 16) / 16, dy = Math.abs(y + 0.5 - 8) / 8;
        let col = null;
        if (dx + dy <= 1) { col = dx + dy > 0.9 ? t.wallEdge : (Math.random() < 0.08 ? t.wallTopD : t.wallTop); }
        else {
          const left = x < 16, ty = left ? 8 + x / 2 : 16 - (x - 16) / 2, by = ty + H;
          if (y >= ty && y < by) {
            const fy = y - ty, row = Math.floor(fy / 6), off = (row % 2) * 4 + v * 2;
            const joint = fy % 6 === 0 || ((left ? x : 32 - x) + off) % 8 === 0;
            col = joint ? t.mortar : left ? t.wallL : t.wallR;
            if (!joint && Math.random() < 0.07) col = t.mortar;
            if (fy >= H - 1) col = C_DARK;
          }
        }
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
      g.fillStyle = 'rgba(255,255,255,0.18)';
      for (let x = 0; x < 32; x++) { const y = x < 16 ? 8 + x / 2 : 16 - (x - 16) / 2; g.fillRect(x, Math.floor(y), 1, 1); }
      tex.wall.push(c);
    }
    TEX_CACHE[key] = tex; this.tex = tex;
  },

  // ----- Zeichnen -----
  drawFloor() {
    const [x0, y0, x1, y1] = viewIso();
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const k = j * this.w + i;
      if (this.tiles[k] !== 1 || !this.seen[k]) continue;
      const cx = isoX(i + 0.5, j + 0.5), cy = isoY(i + 0.5, j + 0.5);
      if (cx < x0 - 40 || cx > x1 + 40 || cy < y0 - 30 || cy > y1 + 30) continue;
      const s = this.shade[k];
      blit(this.tex.floor[s < 0.06 ? 2 : s < 0.14 ? 3 : s < 0.55 ? 0 : 1], cx - 32, cy - 16);
      if (this.deco[k]) this.drawDeco(this.deco[k], cx, cy, s);
    }
  },

  drawDeco(type, cx, cy, s) {
    const spr = DECO_SPR[(type - 1) % DECO_SPR.length];
    blit(spr, cx - spr.width + (s - 0.5) * 16, cy - spr.height / 2 * 2 + (s - 0.5) * 6);
  },

  collectWalls(list, px, py) {
    const [x0, y0, x1, y1] = viewIso();
    const pix = isoX(px, py), piy = isoY(px, py), pd = px + py;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const k = j * this.w + i;
      if (!this.edge[k] || !this.seen[k]) continue;
      const cx = isoX(i + 0.5, j + 0.5), cy = isoY(i + 0.5, j + 0.5);
      if (cx < x0 - 40 || cx > x1 + 40 || cy < y0 - 20 || cy > y1 + WALL_H + 30) continue;
      const d = i + j + 1;
      let a = 1;
      if (d > pd + 0.4 && Math.abs(cx - pix) < 64 && cy - piy < 80 && cy > piy - 8) a = 0.3;
      list.push({ d, f: () => this.drawWall(i, j, a) });
    }
  },

  drawWall(i, j, alpha) {
    ctx.globalAlpha = alpha;
    blit(this.tex.wall[(i * 7 + j * 3) % 3], isoX(i, j) - 32, isoY(i, j) - WALL_H);
    ctx.globalAlpha = 1;
    const torch = this.torchAt.get(this.idx(i, j));
    if (torch) this.drawTorch(torch, alpha);
  },

  drawTorch(t, alpha) {
    ctx.globalAlpha = alpha;
    const x = isoX(t.x, t.y), y = isoY(t.x, t.y) - 26, f = Math.floor(game.time * 8 + t.phase) % 2;
    blit(TORCH_SPR[f], x - 4, y - 10);
    ctx.globalAlpha = 1;
  },
};

// Sprites für Deko und Fackeln
const TEX_CACHE = {};
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function spriteFromRows(rows, pal) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, c = makeCanvas(w, h), g = c.getContext('2d');
  for (let j = 0; j < h; j++) for (let i = 0; i < rows[j].length; i++) {
    const ch = rows[j][i]; if (ch === '.' || ch === ' ') continue;
    g.fillStyle = pal[ch] || '#f0f'; g.fillRect(i, j, 1, 1);
  }
  return c;
}
const DECO_PAL = { w: '#c9bfa8', W: '#8a8070', k: '#14081f', g: '#62d62a', G: '#2a8f3a', r: '#5c0d1c', s: '#3a2a50', S: '#4e3a6a' };
const DECO_SPR = [
  spriteFromRows(['w....', '.w.w.', '..W..', '.w.w.', 'w....'], DECO_PAL),
  spriteFromRows(['.ss..', 'sSSs.', '.ss.s', '...sS'], DECO_PAL),
  spriteFromRows(['.g.g', '.g.g', 'GgGg'], DECO_PAL),
  spriteFromRows(['.rr..', 'rrrr.', '.rrrr', '..rr.'], DECO_PAL),
];
const TORCH_PAL = { k: '#14081f', b: '#5a3a24', o: '#ff8a2a', y: '#ffd84a', w: '#fff4c0' };
const TORCH_SPR = [
  spriteFromRows(['..o..', '.oyo.', '.ywo.', '..y..', '.kbk.', '..b..', '..b..', '..b..'], TORCH_PAL),
  spriteFromRows(['...o.', '..oo.', '.oyo.', '.oyw.', '.kbk.', '..b..', '..b..', '..b..'], TORCH_PAL),
];

// ----- Finsternis und Licht (in Welt-Pixeln) -----
const Light = {
  c: document.createElement('canvas'), g: null, lights: [], glows: [],
  resize() { this.c.width = LW; this.c.height = LH; this.g = this.c.getContext('2d', { willReadFrequently: true }); },
  add(x, y, r, a = 1) { this.lights.push([x, y, r, a]); },
  glow(x, y, z, r, col) { this.glows.push([x, y, z, r, col]); },
  render(ambient) {
    const g = this.g;
    if (this.c.width !== LW || this.c.height !== LH) this.resize();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, LW, LH);
    g.fillStyle = `rgba(10,3,20,${ambient})`;
    g.fillRect(0, 0, LW, LH);
    g.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, a] of this.lights) {
      const p = worldToLow(x, y), rr = r * WS;
      if (p.x < -rr || p.y < -rr || p.x > LW + rr || p.y > LH + rr) continue;
      g.save(); g.translate(p.x, p.y); g.scale(1, 0.62);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rr);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-rr, -rr, rr * 2, rr * 2);
      g.restore();
    }
    this.lights.length = 0;
    // Stufen statt weicher Verläufe (Pixel-Look)
    const d = g.getImageData(0, 0, LW, LH), px = d.data;
    for (let i = 3; i < px.length; i += 4) px[i] = Math.round(px[i] / 32) * 32;
    g.putImageData(d, 0, 0);
    lowCtx.setTransform(1, 0, 0, 1, 0, 0);
    lowCtx.drawImage(this.c, 0, 0);
    lowCtx.globalCompositeOperation = 'lighter';
    for (const [x, y, z, r, col] of this.glows) {
      const p = worldToLow(x, y, z), rr = r * WS;
      const gr = lowCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lowCtx.fillStyle = gr; lowCtx.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
    }
    lowCtx.globalCompositeOperation = 'source-over';
    this.glows.length = 0;
  },
};
