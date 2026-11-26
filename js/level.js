'use strict';
// ===== Karte: Erzeugung (Räume + Gänge), Boden, Wände, Fackeln, Licht =====

const THEMES = [
  { name: 'Gruft',       floor: [62, 57, 52], wallTop: '#6c645b', wallL: '#2b2724', wallR: '#3d3732', line: 'rgba(0,0,0,0.28)' },
  { name: 'Klüfte',      floor: [66, 52, 40], wallTop: '#7a6249', wallL: '#33271c', wallR: '#473626', line: 'rgba(0,0,0,0.3)' },
  { name: 'Frosthallen', floor: [50, 60, 70], wallTop: '#8193a0', wallL: '#27313b', wallR: '#38454f', line: 'rgba(0,0,0,0.25)' },
  { name: 'Glutgrube',   floor: [64, 40, 35], wallTop: '#744238', wallL: '#2e1612', wallR: '#45221b', line: 'rgba(0,0,0,0.3)' },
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

  // ----- Zeichnen -----
  drawFloor() {
    const t = this.theme, [x0, y0, x1, y1] = viewIso();
    ctx.lineWidth = 1;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const k = j * this.w + i;
      if (this.tiles[k] !== 1 || !this.seen[k]) continue;
      const cx = isoX(i + 0.5, j + 0.5), cy = isoY(i + 0.5, j + 0.5);
      if (cx < x0 - 40 || cx > x1 + 40 || cy < y0 - 30 || cy > y1 + 30) continue;
      const s = this.shade[k], f = 0.82 + s * 0.32;
      ctx.fillStyle = `rgb(${(t.floor[0] * f) | 0},${(t.floor[1] * f) | 0},${(t.floor[2] * f) | 0})`;
      ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx + 32, cy); ctx.lineTo(cx, cy + 16); ctx.lineTo(cx - 32, cy); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.stroke();
      if (this.deco[k]) this.drawDeco(this.deco[k], cx, cy, s);
    }
  },

  drawDeco(type, cx, cy, s) {
    const ox = (s - 0.5) * 20, oy = (s - 0.5) * 8;
    ctx.save(); ctx.translate(cx + ox, cy + oy);
    if (type === 1) { // Knochen
      ctx.strokeStyle = '#b9b09a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(6, 2); ctx.moveTo(-4, 3); ctx.lineTo(3, -3); ctx.stroke();
    } else if (type === 2) { // Geröll
      ctx.fillStyle = 'rgba(20,18,16,0.55)';
      for (const [x, y, r] of [[-5, 0, 3], [2, -2, 2.5], [5, 2, 2]]) { ctx.beginPath(); ctx.ellipse(x, y, r * 1.4, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (type === 3) { // Riss
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(-4, 1); ctx.lineTo(2, -1); ctx.lineTo(10, 3); ctx.stroke();
    } else { // Fleck
      ctx.fillStyle = 'rgba(70,10,10,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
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
      // Wände vor dem Helden werden durchsichtig
      if (d > pd + 0.4 && Math.abs(cx - pix) < 64 && cy - piy < 80 && cy > piy - 8) a = 0.28;
      list.push({ d, f: () => this.drawWall(i, j, a) });
    }
  },

  drawWall(i, j, alpha) {
    const t = this.theme, H = WALL_H;
    const Tx = isoX(i, j), Ty = isoY(i, j), Rx = isoX(i + 1, j), Ry = isoY(i + 1, j);
    const Bx = isoX(i + 1, j + 1), By = isoY(i + 1, j + 1), Lx = isoX(i, j + 1), Ly = isoY(i, j + 1);
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let n = 2; n < pts.length; n += 2) ctx.lineTo(pts[n], pts[n + 1]); ctx.closePath(); ctx.fill(); };
    ctx.globalAlpha = alpha;
    const showL = !this.isWallDrawn(i, j + 1), showR = !this.isWallDrawn(i + 1, j);
    if (showL) poly([Lx, Ly, Bx, By, Bx, By - H, Lx, Ly - H], t.wallL);
    if (showR) poly([Bx, By, Rx, Ry, Rx, Ry - H, Bx, By - H], t.wallR);
    // Steinfugen
    ctx.strokeStyle = t.line; ctx.lineWidth = 1; ctx.beginPath();
    for (const h of [H * 0.33, H * 0.66]) {
      if (showL) { ctx.moveTo(Lx, Ly - h); ctx.lineTo(Bx, By - h); }
      if (showR) { ctx.moveTo(Bx, By - h); ctx.lineTo(Rx, Ry - h); }
    }
    if (showL) { const mx = (Lx + Bx) / 2, my = (Ly + By) / 2; ctx.moveTo(mx, my - H * 0.33); ctx.lineTo(mx, my - H * 0.66); }
    if (showR) { const mx = (Bx * 0.3 + Rx * 0.7), my = (By * 0.3 + Ry * 0.7); ctx.moveTo(mx, my); ctx.lineTo(mx, my - H * 0.33); ctx.moveTo(mx - 6, my + 3 - H * 0.66); ctx.lineTo(mx - 6, my + 3 - H); }
    ctx.stroke();
    const s = this.shade[this.idx(i, j)];
    poly([Tx, Ty - H, Rx, Ry - H, Bx, By - H, Lx, Ly - H], t.wallTop);
    ctx.fillStyle = `rgba(0,0,0,${s * 0.18})`; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(Lx, Ly - H); ctx.lineTo(Bx, By - H); ctx.lineTo(Rx, Ry - H); ctx.stroke();
    ctx.globalAlpha = 1;
    const torch = this.torchAt.get(this.idx(i, j));
    if (torch) this.drawTorch(torch, alpha);
  },
  isWallDrawn(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h && this.tiles[this.idx(i, j)] !== 1 && this.edge[this.idx(i, j)] === 1; },

  drawTorch(t, alpha) {
    const sx = isoX(t.x, t.y), sy = isoY(t.x, t.y) - 26;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(sx - 1.5, sy, 3, 9);
    const fl = Math.sin(game.time * 13 + t.phase) * 1.5 + Math.sin(game.time * 7.3 + t.phase) * 1;
    ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.ellipse(sx, sy - 3, 3.5, 6 + fl * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(sx, sy - 1.5, 1.8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  },
};

// ----- Finsternis und Licht -----
const Light = {
  c: document.createElement('canvas'), g: null, lights: [], glows: [],
  resize() { this.c.width = canvas.width; this.c.height = canvas.height; this.g = this.c.getContext('2d'); },
  add(x, y, r, a = 1) { this.lights.push([x, y, r, a]); },
  glow(x, y, z, r, col) { this.glows.push([x, y, z, r, col]); },
  render(ambient) {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, this.c.width, this.c.height);
    g.fillStyle = `rgba(3,2,7,${ambient})`;
    g.fillRect(0, 0, this.c.width, this.c.height);
    g.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, a] of this.lights) {
      const p = worldToScreen(x, y), rr = r * ZOOM * DPR, px = p.x * DPR, py = p.y * DPR;
      if (px < -rr || py < -rr || px > this.c.width + rr || py > this.c.height + rr) continue;
      g.save(); g.translate(px, py); g.scale(1, 0.62);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rr);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-rr, -rr, rr * 2, rr * 2);
      g.restore();
    }
    this.lights.length = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.c, 0, 0);
    // farbiges Leuchten obendrauf
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, z, r, col] of this.glows) {
      const p = worldToScreen(x, y, z), rr = r * ZOOM * DPR, px = p.x * DPR, py = p.y * DPR;
      const gr = ctx.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    this.glows.length = 0;
  },
};
