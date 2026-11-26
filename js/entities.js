'use strict';
// ===== Held, Gegner, Geschosse, Bodenzonen, Effekte =====
// Fertigkeiten stehen in skills.js, Klassen und ihr Aussehen in classes.js.

// ---------- Gegnertypen (alle Werte hier) ----------
const ENEMY_TYPES = {
  ghul:     { name: 'Ghul',           life: 22,  dmg: [2, 4],   speed: 2.5, r: 0.3,  range: 0.75, atkTime: 1.1, xp: 9,   h: 30, scale: 1 },
  schuetze: { name: 'Knochenschütze', life: 18,  dmg: [3, 5],   speed: 2.2, r: 0.28, range: 6.5,  atkTime: 1.6, xp: 11,  h: 32, scale: 1, ranged: true },
  brut:     { name: 'Höhlenbrut',     life: 10,  dmg: [1, 3],   speed: 4.0, r: 0.22, range: 0.55, atkTime: 0.75, xp: 5,  h: 14, scale: 1 },
  koloss:   { name: 'Steinkoloss',    life: 90,  dmg: [8, 14],  speed: 1.6, r: 0.5,  range: 1.2,  atkTime: 1.7, xp: 32,  h: 54, scale: 1, slam: true },
  boss:     { name: 'Boss',           life: 650, dmg: [12, 20], speed: 1.9, r: 0.85, range: 1.6,  atkTime: 1.5, xp: 400, h: 92, scale: 1.75, slam: true, boss: true },
};
const BOSS_NAMES = ['Morvath, der Hohle König', 'Ysgara, Mutter der Brut', 'Kael-Thurim, das Aschenherz', 'Vezra, die Frostwitwe'];
const MON_MODS = [
  { id: 'schnell', name: 'Schnell', apply: e => { e.speed *= 1.4; e.atkTime *= 0.75; } },
  { id: 'robust', name: 'Robust', apply: e => { e.maxLife *= 1.7; } },
  { id: 'brutal', name: 'Brutal', apply: e => { e.dmgMult *= 1.4; } },
  { id: 'vampir', name: 'Vampirisch', apply: e => { e.vamp = true; } },
  { id: 'explosiv', name: 'Explosiv', apply: e => { e.explode = true; } },
  { id: 'eisig', name: 'Eisig', apply: e => { e.chill = true; } },
];
const RARE_MON_A = ['Grab', 'Moder', 'Blut', 'Schatten', 'Knochen', 'Aschen', 'Kummer', 'Wurm'];
const RARE_MON_B = ['fresser', 'schlund', 'klaue', 'fürst', 'mahr', 'brecher', 'weber', 'hauch'];
// Chance auf eine Fertigkeitsrune pro Tötung (normal, magisch, selten); Bosse immer
const RUNE_CHANCE = [0.012, 0.06, 0.25];
// Farben der Schadenszahlen nach Element
const EL_COL = { fire: '#ffb060', cold: '#a8e0ff', light: '#d8dcff', poison: '#9ae060', arcane: '#d0b0ff', nature: '#a0f0c0' };

// ---------- Effekte ----------
const FX = {
  parts: [], texts: [], fx: [],
  clear() { this.parts.length = 0; this.texts.length = 0; this.fx.length = 0; },
  burst(x, y, z, n, col, speed = 2.5, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * speed, life = rand(0.3, 0.8) * (o.life || 1);
      this.parts.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rand(20, 110) * (o.up ?? 1), life, max: life, col, size: o.size || rand(1.5, 3), grav: o.grav ?? 300 });
    }
  },
  text(x, y, str, col, size = 14) { this.texts.push({ x: x + rand(-0.2, 0.2), y: y + rand(-0.2, 0.2), z: 40, str, col, size, t: 0 }); },
  add(e) { e.t = 0; this.fx.push(e); return e; },
  update(dt) {
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.grav * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; }
      p.life -= dt;
    }
    this.parts = this.parts.filter(p => p.life > 0);
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
    for (const t of this.texts) { t.t += dt; t.z += 34 * dt; }
    this.texts = this.texts.filter(t => t.t < 0.9);
    for (const f of this.fx) { f.t += dt; if (f.t >= f.dur && f.onEnd && !f.ended) { f.ended = true; f.onEnd(); } }
    this.fx = this.fx.filter(f => f.t < f.dur);
  },
  drawParticles() {
    for (const p of this.parts) {
      ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
      ctx.fillStyle = p.col;
      ctx.fillRect(isoX(p.x, p.y) - p.size / 2, isoY(p.x, p.y) - p.z - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  },
  isoEllipse(x, y, r, z = 0) { ctx.beginPath(); ctx.ellipse(isoX(x, y), isoY(x, y) - z, r * ISO_R, r * ISO_R / 2, 0, 0, Math.PI * 2); },
  drawGround() { // Effekte am Boden (unter den Figuren)
    for (const f of this.fx) {
      const k = f.t / f.dur;
      if (f.type === 'nova') {
        const c = f.col || '170,220,255';
        this.isoEllipse(f.x, f.y, f.r * Math.min(1, k * 1.6));
        ctx.fillStyle = `rgba(${c},${0.22 * (1 - k)})`; ctx.fill();
        ctx.strokeStyle = `rgba(${c},${1 - k})`; ctx.lineWidth = 3; ctx.stroke();
      } else if (f.type === 'explo') {
        this.isoEllipse(f.x, f.y, f.r * (0.4 + k * 0.6));
        ctx.fillStyle = `rgba(255,${(150 - k * 100) | 0},40,${0.55 * (1 - k)})`; ctx.fill();
      } else if (f.type === 'dust') {
        this.isoEllipse(f.x, f.y, f.r * (0.3 + k * 0.9));
        ctx.strokeStyle = `rgba(180,160,130,${0.8 * (1 - k)})`; ctx.lineWidth = 4; ctx.stroke();
      } else if (f.type === 'warn') {
        this.isoEllipse(f.x, f.y, f.r);
        ctx.fillStyle = `rgba(255,60,30,${0.12 + 0.3 * k})`; ctx.fill();
        this.isoEllipse(f.x, f.y, f.r * k);
        ctx.strokeStyle = 'rgba(255,120,60,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      } else if (f.type === 'spin') {
        for (let s = 0; s < 2; s++) {
          ctx.strokeStyle = `rgba(255,${150 + s * 60},60,${(1 - k) * (0.9 - s * 0.3)})`; ctx.lineWidth = 5 - s * 2;
          ctx.beginPath();
          for (let q = 0; q <= 24; q++) { const a = q / 24 * Math.PI * 2 * Math.min(1, k * 2) + f.t * 6, rr = f.r * (0.7 + s * 0.3); const x = f.x + Math.cos(a) * rr, y = f.y + Math.sin(a) * rr; q ? ctx.lineTo(isoX(x, y), isoY(x, y) - 10) : ctx.moveTo(isoX(x, y), isoY(x, y) - 10); }
          ctx.stroke();
        }
      }
    }
  },
  drawTop() { // Effekte über den Figuren
    for (const f of this.fx) {
      const k = f.t / f.dur;
      if (f.type === 'swing') {
        ctx.strokeStyle = `rgba(${f.col || '255,250,235'},${0.85 * (1 - k)})`; ctx.lineWidth = 5 * (1 - k) + 1; ctx.lineCap = 'round';
        ctx.beginPath();
        const span = 1.05, a0 = f.ang - span, steps = 12, prog = Math.min(1, k * 2.2);
        for (let s = 0; s <= steps; s++) {
          const a = a0 + span * 2 * prog * s / steps, x = f.x + Math.cos(a) * f.r, y = f.y + Math.sin(a) * f.r;
          s ? ctx.lineTo(isoX(x, y), isoY(x, y) - 16) : ctx.moveTo(isoX(x, y), isoY(x, y) - 16);
        }
        ctx.stroke();
      } else if (f.type === 'claws') {
        ctx.strokeStyle = `rgba(${f.col || '255,240,220'},${1 - k})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let c = -1; c <= 1; c++) {
          const a = f.ang + c * 0.25, x1 = f.x + Math.cos(a) * 0.6, y1 = f.y + Math.sin(a) * 0.6, x2 = f.x + Math.cos(a) * 1.4, y2 = f.y + Math.sin(a) * 1.4;
          ctx.beginPath(); ctx.moveTo(isoX(x1, y1), isoY(x1, y1) - 24); ctx.lineTo(isoX(x2, y2), isoY(x2, y2) - 8); ctx.stroke();
        }
      } else if (f.type === 'whip') {
        const cx = Math.cos(f.ang), cy = Math.sin(f.ang), len = 3.5 * Math.min(1, k * 3);
        ctx.strokeStyle = `rgba(90,210,150,${1 - k})`; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
        for (let s = 0; s <= 16; s++) { const t = s / 16, w = Math.sin(t * Math.PI * 3 + f.t * 30) * 0.25 * (1 - t), x = f.x + cx * len * t - cy * w, y = f.y + cy * len * t + cx * w; s ? ctx.lineTo(isoX(x, y), isoY(x, y) - 16) : ctx.moveTo(isoX(x, y), isoY(x, y) - 16); }
        ctx.stroke();
      } else if (f.type === 'bolt') {
        for (const [ax, ay, bx, by] of f.segs) {
          const pts = [[isoX(ax, ay), isoY(ax, ay) - 20]];
          for (let s = 1; s < 6; s++) { const t = s / 6, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; pts.push([isoX(x, y) + rand(-7, 7), isoY(x, y) - 20 + rand(-7, 7)]); }
          pts.push([isoX(bx, by), isoY(bx, by) - 20]);
          for (const [w, col] of [[6, `rgba(120,170,255,${0.35 * (1 - k)})`], [2, `rgba(230,245,255,${1 - k})`]]) {
            ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
            pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
          }
        }
      }
    }
  },
  drawTexts() {
    for (const t of this.texts) {
      const p = worldToScreen(t.x, t.y, t.z);
      ctx.globalAlpha = Math.min(1, (0.9 - t.t) * 3);
      text(t.str, p.x, p.y, { size: t.size * Math.min(1.3, 0.8 + ZOOM * 0.3), color: t.col, align: 'center', bold: true });
    }
    ctx.globalAlpha = 1;
  },
};

// ---------- Held ----------
const player = {};
const enemies = [], projs = [], ground = [], zones = [];

function resetPlayer(cls = 'ritter') {
  const C = CLASSES[cls];
  Object.assign(player, {
    cls, form: null, x: 0, y: 0, z: 0, r: 0.3, face: 0.8, walk: 0, moving: false,
    level: 1, xp: 0, life: 1, mana: 1, st: {}, action: null, cds: {}, path: [], repathT: 0,
    targetEnemy: null, targetItem: null, hitFlash: 0, chillT: 0, invulnT: 0, dead: false, noManaT: 0,
    buffs: {}, auraT: 0, emberT: 0,
    bar: C.bar.slice(), known: C.bar.filter(Boolean),
    equip: { weapon: null, helm: null, body: null, gloves: null, boots: null, ring1: null, ring2: null, amulet: null },
    inv: new Array(50).fill(null),
    flasks: [
      { kind: 'life', name: 'Lebensfläschchen', charges: 30, max: 30, use: 15, amount: 0.55, dur: 2.2, active: 0 },
      { kind: 'mana', name: 'Manafläschchen', charges: 30, max: 30, use: 12, amount: 0.6, dur: 2.2, active: 0 },
    ],
  });
  recalc();
  player.life = player.st.maxLife; player.mana = player.st.maxMana;
}
function activeBar() { return player.form ? FORMS[player.form].bar : player.bar; }

function sumStats() {
  const S = {}, add = (s, v) => { S[s] = (S[s] || 0) + v; };
  for (const k in player.equip) {
    const it = player.equip[k]; if (!it) continue;
    for (const [s, v] of it.implicit) add(s, v);
    for (const [s, v] of it.mods) add(s, v);
    if (it.arm) add('baseArmour', it.arm);
  }
  for (const [s, v] of Passives.statList()) add(s, v);
  const C = CLASSES[player.cls];
  for (const s in C.bonus) add(s, C.bonus[s]);
  return S;
}

// Werte des Helden aus Klasse, Stufe, Ausrüstung, Passivbaum und Gestalt
function recalc() {
  const S = sumStats(), g = s => S[s] || 0, L = player.level, C = CLASSES[player.cls], F = player.form ? FORMS[player.form] : null, st = {};
  st.maxLife = Math.round((C.life[0] + C.life[1] * (L - 1) + g('life')) * (1 + g('incLife') / 100) * (F ? F.life : 1));
  st.maxMana = Math.round((C.mana[0] + C.mana[1] * (L - 1) + g('mana')) * (1 + g('incMana') / 100));
  st.lifeRegen = 0.5 + g('lifeRegen');
  st.manaRegen = 1.5 + st.maxMana * 0.025 + g('manaRegen');
  st.armour = Math.round(((g('baseArmour') + g('armour')) * (1 + g('incArmour') / 100) + (F ? F.armourAdd : 0)) * (F ? F.armour : 1));
  st.evasion = Math.min(50, g('evasion'));
  st.moveSpeed = 4.2 * (1 + g('moveSpeed') / 100) * (F ? F.move : 1);
  const w = player.equip.weapon, wd = w ? w.dmg : [2, 5], aps = w ? w.aps : 1.2;
  const am = 1 + (g('incPhys') + g('incDmg')) / 100;
  st.atkMin = Math.max(1, Math.round((wd[0] + g('addDmg')) * am));
  st.atkMax = Math.max(st.atkMin, Math.round((wd[1] + g('addDmg')) * am));
  st.aps = aps * (1 + g('atkSpeed') / 100);
  st.formAps = (F ? F.aps : 1.2) * (1 + g('atkSpeed') / 100);
  st.natMult = (1 + 0.14 * (L - 1)) * am;
  st.spellMult = (1 + (g('incSpell') + g('incDmg')) / 100) * (1 + 0.14 * (L - 1));
  st.castMult = 1 + g('castSpeed') / 100;
  st.crit = 5 + g('crit') + (F && F.crit ? F.crit : 0); st.critMulti = 150 + g('critMulti');
  st.leech = g('leech'); st.lifeOnKill = g('lifeOnKill'); st.rarity = g('rarity'); st.cdr = Math.min(40, g('cdr'));
  player.st = st;
  player.life = Math.min(player.life, st.maxLife);
  player.mana = Math.min(player.mana, st.maxMana);
}

function rollCrit(d) {
  const crit = Math.random() * 100 < player.st.crit;
  return { d: Math.max(1, Math.round(crit ? d * player.st.critMulti / 100 : d)), crit };
}
function rollAttack(mult = 1) { return rollCrit(rand(player.st.atkMin, player.st.atkMax) * mult); }
function rollSpell(base, mult = 1) { return rollCrit(rand(base[0], base[1]) * player.st.spellMult * mult); }

function moveBody(b, mx, my) {
  const nx = b.x + mx; if (!Level.blocked(nx, b.y, b.r)) b.x = nx;
  const ny = b.y + my; if (!Level.blocked(b.x, ny, b.r)) b.y = ny;
}

// ---------- Wegfindung (A*) ----------
function findPath(sx, sy, tx, ty, maxIter = 4000, r = 0.3) {
  const W = Level.w;
  let ti = Math.floor(tx), tj = Math.floor(ty);
  if (!Level.isFloor(ti, tj)) {
    let best = null, bd = 1e9;
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
      if (!Level.isFloor(ti + di, tj + dj)) continue;
      const d = Math.hypot(ti + di + 0.5 - tx, tj + dj + 0.5 - ty);
      if (d < bd) { bd = d; best = [ti + di, tj + dj]; }
    }
    if (!best) return [];
    [ti, tj] = best; tx = ti + 0.5; ty = tj + 0.5;
  }
  if (Level.clearLine(sx, sy, tx, ty, r)) return [{ x: tx, y: ty }];
  const si = Math.floor(sx), sj = Math.floor(sy);
  const N = W * Level.h, g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const start = sj * W + si, goal = tj * W + ti;
  const heap = [], push = (f, k) => {
    heap.push([f, k]); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  }, pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) { const l = i * 2 + 1, rr = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
    }
    return top;
  };
  const h = (i, j) => { const dx = Math.abs(i - ti), dy = Math.abs(j - tj); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  g[start] = 0; push(h(si, sj), start);
  let found = false, iter = 0;
  while (heap.length && iter++ < maxIter) {
    const [, k] = pop();
    if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { found = true; break; }
    const i = k % W, j = (k / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (!Level.isFloor(ni, nj)) continue;
      if (di && dj && (!Level.isFloor(i + di, j) || !Level.isFloor(i, j + dj))) continue;
      const nk = nj * W + ni, ng = g[k] + (di && dj ? 1.414 : 1);
      if (ng < g[nk]) { g[nk] = ng; came[nk] = k; push(ng + h(ni, nj), nk); }
    }
  }
  if (!found) return [];
  const pts = [];
  for (let k = goal; k !== start && k >= 0; k = came[k]) pts.push({ x: (k % W) + 0.5, y: ((k / W) | 0) + 0.5 });
  pts.reverse();
  if (pts.length) pts[pts.length - 1] = { x: tx, y: ty };
  const out = []; let cx = sx, cy = sy, i = 0;
  while (i < pts.length) {
    let j = Math.min(pts.length - 1, i + 12);
    while (j > i && !Level.clearLine(cx, cy, pts[j].x, pts[j].y, r)) j--;
    out.push(pts[j]); cx = pts[j].x; cy = pts[j].y; i = j + 1;
  }
  return out;
}

// ---------- Held: Steuerung ----------
// Tasten der 5 Plätze: LMT, RMT, Q, W/E, E/R (bei WASD ist W zum Laufen)
function slotKeyDown(i) {
  const w = Settings.move === 'wasd';
  return [Input.left, Input.right, Input.keys.q, Input.keys[w ? 'e' : 'w'], Input.keys[w ? 'r' : 'e']][i];
}

function playerUpdate(dt) {
  const p = player, st = p.st;
  if (p.dead) return;
  p.life = Math.min(st.maxLife, p.life + st.lifeRegen * dt);
  p.mana = Math.min(st.maxMana, p.mana + st.manaRegen * dt);
  for (const f of p.flasks) if (f.active > 0) {
    const k = Math.min(dt, f.active); f.active -= dt;
    if (f.kind === 'life') p.life = Math.min(st.maxLife, p.life + st.maxLife * f.amount * k / f.dur);
    else p.mana = Math.min(st.maxMana, p.mana + st.maxMana * f.amount * k / f.dur);
  }
  updateBuffs(dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt); p.chillT = Math.max(0, p.chillT - dt); p.noManaT = Math.max(0, p.noManaT - dt); p.invulnT = Math.max(0, p.invulnT - dt);
  for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt);
  if (Input.pressed['1']) useFlask(0);
  if (Input.pressed['2']) useFlask(1);
  if (p.cls === 'ritter' && !p.form) { // Glut der Klinge
    p.emberT -= dt;
    if (p.emberT <= 0) { p.emberT = 0.07; const a = p.face; FX.burst(p.x + Math.cos(a) * 0.45 + rand(-0.15, 0.15), p.y + Math.sin(a) * 0.45 + rand(-0.15, 0.15), rand(18, 34), 1, pick(['#ff8a30', '#ffc060', '#ff5a1a']), 0.25, { up: 0.5, grav: -50, life: 0.7, size: 1.6 }); }
  }

  const mw = screenToWorld(Input.mx, Input.my);
  if (p.action) updateAction(dt, mw);
  if (p.action && !p.action.mobile) return;
  if (!UI.capture) handleCommands(dt, mw);
  if (p.action && !p.action.mobile) return;
  const d = Settings.move === 'wasd' ? wasdDir() : null;
  const slow = (p.chillT > 0 ? 0.65 : 1) * buffMul('move') * (p.action ? 0.8 : 1);
  if (d) { // direkt laufen mit WASD
    p.path = []; p.targetItem = null;
    moveBody(p, d.x * st.moveSpeed * slow * dt, d.y * st.moveSpeed * slow * dt);
    if (!p.action) p.face = Math.atan2(d.y, d.x);
    p.moving = true; p.walk += dt * 11;
  } else moveAlongPath(dt, slow);
}

// WASD in Bildschirmrichtungen: W = nach oben, D = nach rechts (Welt ist um 45° gedreht)
function wasdDir() {
  const K = Input.keys; let x = 0, y = 0;
  if (K.w) { x -= 1; y -= 1; }
  if (K.s) { x += 1; y += 1; }
  if (K.a) { x -= 1; y += 1; }
  if (K.d) { x += 1; y -= 1; }
  const l = Math.hypot(x, y);
  return l ? { x: x / l, y: y / l } : null;
}

function updateBuffs(dt) {
  const p = player;
  for (const k in p.buffs) {
    const b = p.buffs[k]; b.t -= dt;
    if (k === 'regen') p.life = Math.min(p.st.maxLife, p.life + b.rate * dt);
    if (b.t <= 0) delete p.buffs[k];
  }
  if (p.buffs.phoenix) { // brennende Aura
    p.auraT -= dt;
    if (p.auraT <= 0) { p.auraT = 0.5; area(p.x, p.y, 2, () => rollSpell([3, 6]), { el: 'fire' }); }
    if (Math.random() < 0.5) FX.burst(p.x + rand(-1, 1), p.y + rand(-1, 1), 4, 1, '#ff8a30', 0.3, { up: 0.8, grav: -80 });
  }
}

function useFlask(i) {
  const f = player.flasks[i];
  if (f.charges < f.use) { FX.text(player.x, player.y, 'Fläschchen leer', '#aaa', 12); return; }
  f.charges -= f.use; f.active = f.dur; Sfx.play('flask');
}

function setPath(tx, ty) { player.path = findPath(player.x, player.y, tx, ty); }

function handleCommands(dt, mw) {
  const p = player, wasd = Settings.move === 'wasd', bar = activeBar();
  const canAct = !p.action;
  // Fertigkeiten auf RMT, Q, W/E, E/R
  if (canAct) for (let i = 1; i < 5; i++) if (slotKeyDown(i) && useSlot(i, mw)) return;
  const basic = bar[0] ? SKILLS[bar[0]] : null, range = basic ? (basic.range || 1.3) : 1.3;
  if (wasd) { // Linksklick: Beute aufheben oder Richtung Maus angreifen (im Laufen)
    if (Input.leftPressed && game.hoverItem) { p.targetItem = game.hoverItem; setPath(p.targetItem.x, p.targetItem.y); return; }
    if (Input.left && !p.targetItem && canAct) {
      const e = game.hoverEnemy;
      useSlot(0, e ? { x: e.x, y: e.y } : mw);
    }
    return;
  }
  if (Input.leftPressed) {
    p.targetEnemy = null; p.targetItem = null;
    if (game.hoverItem) { p.targetItem = game.hoverItem; setPath(p.targetItem.x, p.targetItem.y); }
    else if (game.hoverEnemy) p.targetEnemy = game.hoverEnemy;
    else if (game.hoverPortal) setPath(Level.exit.x, Level.exit.y);
    else { setPath(mw.x, mw.y); p.repathT = 0.12; }
  }
  if (Input.left && Input.shift) { p.path = []; if (canAct) useSlot(0, mw); return; }
  if (Input.left && !p.targetItem) {
    if (game.hoverEnemy) p.targetEnemy = game.hoverEnemy;
    else if (!p.targetEnemy && !game.hoverPortal) {
      p.repathT -= dt;
      if (p.repathT <= 0) { setPath(mw.x, mw.y); p.repathT = 0.12; }
    }
  }
  const e = p.targetEnemy;
  if (e) {
    if (!e.alive) p.targetEnemy = null;
    else if (dist(p.x, p.y, e.x, e.y) <= range + e.r && (range < 2 || Level.clearLine(p.x, p.y, e.x, e.y))) {
      p.path = [];
      if (canAct) useSlot(0, { x: e.x, y: e.y });
      if (!Input.left) p.targetEnemy = null;
    } else {
      p.repathT -= dt;
      if (p.repathT <= 0 || !p.path.length) { setPath(e.x, e.y); p.repathT = 0.2; }
    }
  }
}

function moveAlongPath(dt, slow) {
  const p = player;
  p.moving = false;
  if (p.path.length) {
    const wp = p.path[0], dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
    const sp = p.st.moveSpeed * slow * dt;
    if (d <= sp) { if (!Level.blocked(wp.x, wp.y, p.r)) { p.x = wp.x; p.y = wp.y; } p.path.shift(); }
    else { moveBody(p, dx / d * sp, dy / d * sp); if (!p.action) p.face = Math.atan2(dy, dx); }
    p.moving = true; p.walk += dt * 11;
  }
  if (p.targetItem) {
    const g = p.targetItem;
    if (!ground.includes(g)) p.targetItem = null;
    else if (dist(p.x, p.y, g.x, g.y) < 1.0) { pickUp(g); p.targetItem = null; p.path = []; }
  }
}

function pickUp(g) {
  const i = player.inv.indexOf(null);
  if (i < 0) { FX.text(player.x, player.y, 'Inventar voll', '#f88', 13); return; }
  player.inv[i] = g.item;
  ground.splice(ground.indexOf(g), 1);
  Sfx.play('pickup');
}

// Dauer einer Fertigkeit: Angriffe nach Angriffstempo, Zauber nach Zaubertempo, Gestalt nach Gestalt-Tempo
function skillDur(s) {
  const st = player.st;
  if (s.dur) return s.dur;
  if (s.type === 'attack') return 1 / (st.aps * buffMul('speed'));
  if (s.type === 'form') return 1 / (st.formAps * buffMul('speed'));
  return (s.cast || 0.5) / st.castMult;
}

function useSlot(i, target) {
  const p = player, id = activeBar()[i];
  if (!id || p.action) return false;
  const s = SKILLS[id], st = p.st;
  if (p.cds[id] > 0) return false;
  if (p.mana < s.mana) {
    if (!p.noManaT) { FX.text(p.x, p.y, 'Nicht genug Mana', '#6af', 12); Sfx.play('nomana'); p.noManaT = 1; }
    return false;
  }
  const a = { id, s, t: 0, tx: target.x, ty: target.y, mobile: s.mobile !== false, hit: s.hit ?? 0.6 };
  if (s.prep && s.prep(p, a) === false) return false;
  p.mana -= s.mana;
  if (s.cd) p.cds[id] = s.cd * (1 - st.cdr / 100);
  p.face = Math.atan2(target.y - p.y, target.x - p.x);
  if (s.type === 'buff' && !s.prep) { s.use(p, a); return true; }
  a.dur = skillDur(s);
  if (!a.mobile) p.path = [];
  p.action = a;
  if (s.type === 'attack' || s.type === 'form') Sfx.play('swing');
  return true;
}

function updateAction(dt) {
  const p = player, a = p.action;
  a.t += dt;
  const f = a.t / a.dur;
  p.face = Math.atan2(a.ty - p.y, a.tx - p.x);
  if (a.s.tick) a.s.tick(p, a, f, dt);
  if (!a.done && f >= a.hit) { a.done = true; a.s.use(p, a); }
  if (a.t >= a.dur) {
    if (!a.done) { a.done = true; a.s.use(p, a); }
    if (p.action === a) p.action = null;
    p.z = 0;
  }
}

function hurtPlayer(dmg, src, evadable = true) {
  const p = player;
  if (p.dead || game.god || p.invulnT > 0) return;
  if (evadable && Math.random() * 100 < p.st.evasion) { FX.text(p.x, p.y, 'Ausgewichen', '#ccc', 12); return; }
  const ar = p.st.armour, dr = Math.min(0.75, ar / (ar + 10 * dmg));
  dmg *= (1 - dr) * buffMul('taken');
  p.life -= dmg; p.hitFlash = 0.25;
  Sfx.play('hurt');
  if (src && src.vamp && src.alive) src.life = Math.min(src.maxLife, src.life + dmg * 2);
  if (src && src.chill) p.chillT = 2;
  if (p.life <= 0) { p.life = 0; p.dead = true; p.action = null; p.z = 0; FX.burst(p.x, p.y, 12, 40, '#8a1010', 3); game.onDeath(); }
}

// ---------- Gegner ----------
function makeEnemy(type, x, y, rarity, depth) {
  const T = ENEMY_TYPES[type];
  const e = {
    type, T, x, y, r: T.r, maxLife: T.life * Math.pow(1.25, depth - 1), dmgMult: Math.pow(1.15, depth - 1),
    speed: T.speed * rand(0.92, 1.08), atkTime: T.atkTime, rarity, mods: [], name: T.name,
    state: 'idle', atk: null, cd: rand(0, 0.6), face: rand(0, 6.28), walk: rand(0, 10), moving: false,
    slowT: 0, stunT: 0, dots: [], dotAcc: 0, dotShow: 0, flash: 0, path: null, pathT: 0,
    xp: T.xp * Math.pow(1.1, depth - 1), alive: true, deathT: 0, scale: T.scale, bossCd: { burst: 3, summon: 6 },
  };
  if (rarity === 1) { e.maxLife *= 2.2; e.xp *= 3; e.scale *= 1.08; addMonMods(e, 1); }
  if (rarity === 2) { e.maxLife *= 5; e.dmgMult *= 1.25; e.xp *= 8; e.scale *= 1.15; addMonMods(e, randi(2, 3)); e.name = pick(RARE_MON_A) + pick(RARE_MON_B); }
  if (T.boss) { e.rarity = 3; e.name = BOSS_NAMES[Math.floor(depth / 3 - 1) % BOSS_NAMES.length]; }
  e.life = e.maxLife;
  return e;
}
function addMonMods(e, n) {
  const pool = MON_MODS.slice();
  for (let i = 0; i < n && pool.length; i++) { const m = pool.splice(randi(0, pool.length - 1), 1)[0]; m.apply(e); e.mods.push(m.name); }
}

function wake(e) {
  if (e.state !== 'idle') return;
  e.state = 'chase';
  for (const o of enemies) if (o.alive && o.state === 'idle' && dist(o.x, o.y, e.x, e.y) < 6) wake(o);
}

function enemyDmg(e, mult = 1) { return rand(e.T.dmg[0], e.T.dmg[1]) * e.dmgMult * mult; }

function updateDots(e, dt) {
  if (!e.dots.length) return;
  let dmg = 0, kind = null;
  for (const d of e.dots) { const k = Math.min(dt, d.t); dmg += d.dps * k; d.t -= dt; kind = d.kind; }
  e.dots = e.dots.filter(d => d.t > 0);
  e.life -= dmg; e.dotAcc += dmg; e.dotShow -= dt;
  if (e.dotShow <= 0 && e.dotAcc >= 1) {
    FX.text(e.x, e.y, String(Math.round(e.dotAcc)), kind === 'burn' ? '#ff9a40' : kind === 'bleed' ? '#e04040' : '#8ae060', 11);
    e.dotAcc = 0; e.dotShow = 0.6;
  }
  if (Math.random() < dt * 8) FX.burst(e.x, e.y, 12 * e.scale, 1, kind === 'burn' ? '#ff8a30' : kind === 'bleed' ? '#a01010' : '#7ac040', 0.4, { up: kind === 'burn' ? 0.6 : 0.2, grav: kind === 'burn' ? -60 : 200 });
  if (e.life <= 0) killEnemy(e);
}

function updateEnemy(e, dt) {
  if (!e.alive) { e.deathT += dt; return; }
  const T = e.T, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy);
  e.flash = Math.max(0, e.flash - dt); e.slowT = Math.max(0, e.slowT - dt); e.cd = Math.max(0, e.cd - dt);
  e.moving = false;
  updateDots(e, dt);
  if (!e.alive) return;
  if (e.stunT > 0) { e.stunT -= dt; return; }
  if (d > 24) return;
  const slow = e.slowT > 0 ? 0.5 : 1;
  if (e.state === 'idle') {
    if (!player.dead && d < 9 && Level.clearLine(e.x, e.y, player.x, player.y)) wake(e);
    return;
  }
  if (player.dead) return;
  if (e.atk) {
    const a = e.atk;
    a.t += dt * slow;
    if (!a.done && a.t >= a.hit) { a.done = true; enemyStrike(e, a); }
    if (a.t >= a.dur) { e.atk = null; e.cd = T.boss ? 0.5 : 0.25; }
    return;
  }
  e.face = Math.atan2(dy, dx);
  const see = d < 13 && Level.clearLine(e.x, e.y, player.x, player.y);
  if (T.boss) {
    for (const k in e.bossCd) e.bossCd[k] -= dt;
    if (see && e.cd <= 0) {
      if (d < T.range + e.r + 0.6) return startEnemyAttack(e, 'slam');
      if (e.bossCd.summon <= 0 && d < 10) { e.bossCd.summon = 12; return startEnemyAttack(e, 'summon'); }
      if (e.bossCd.burst <= 0 && d < 10) { e.bossCd.burst = e.life < e.maxLife / 2 ? 3.5 : 5.5; return startEnemyAttack(e, 'burst'); }
    }
  } else if (T.ranged) {
    if (see && d < T.range && e.cd <= 0) return startEnemyAttack(e, 'shot');
    if (see && d < 3.2) { moveEnemy(e, -dx / d, -dy / d, dt * slow * 0.8); e.face = Math.atan2(dy, dx); return; }
    if (see && d < T.range) return;
  } else if (d < T.range + e.r + player.r && e.cd <= 0) {
    return startEnemyAttack(e, T.slam ? 'slam' : 'melee');
  }
  if (see && Level.clearLine(e.x, e.y, player.x, player.y, e.r)) { e.path = null; moveEnemy(e, dx / d, dy / d, dt * slow); return; }
  e.pathT -= dt;
  if (!e.path || e.pathT <= 0) { e.path = findPath(e.x, e.y, player.x, player.y, 600, e.r); e.pathT = 0.7; }
  if (e.path && e.path.length) {
    const wp = e.path[0], wx = wp.x - e.x, wy = wp.y - e.y, wd = Math.hypot(wx, wy);
    if (wd < 0.2) e.path.shift();
    else { moveEnemy(e, wx / wd, wy / wd, dt * slow); e.face = Math.atan2(wy, wx); }
  }
}

function moveEnemy(e, nx, ny, dt) {
  moveBody(e, nx * e.speed * dt, ny * e.speed * dt);
  e.moving = true; e.walk += dt * e.speed * 3.2;
}

function startEnemyAttack(e, kind) {
  const dur = e.atkTime * (e.T.boss && e.life < e.maxLife / 2 ? 0.75 : 1);
  if (kind === 'slam') {
    const reach = e.T.boss ? 1.6 : 1.1, rad = e.T.boss ? 2.3 : 1.6;
    const a = { kind, t: 0, hit: dur * 0.65, dur, tx: e.x + Math.cos(e.face) * reach, ty: e.y + Math.sin(e.face) * reach, rad };
    a.warn = FX.add({ type: 'warn', x: a.tx, y: a.ty, r: rad, dur: a.hit / (e.slowT > 0 ? 0.5 : 1) });
    e.atk = a;
  } else if (kind === 'burst' || kind === 'summon') e.atk = { kind, t: 0, hit: 0.7, dur: 1.1 };
  else e.atk = { kind, t: 0, hit: dur * (kind === 'shot' ? 0.55 : 0.5), dur };
}

function enemyStrike(e, a) {
  const T = e.T;
  if (a.kind === 'melee') {
    if (dist(e.x, e.y, player.x, player.y) <= T.range + e.r + player.r + 0.35) hurtPlayer(enemyDmg(e), e);
  } else if (a.kind === 'shot') {
    const ang = Math.atan2(player.y - e.y, player.x - e.x), sp = 8;
    const shots = e.rarity === 2 ? [-0.2, 0, 0.2] : [0];
    for (const o of shots) projs.push({ x: e.x, y: e.y, vx: Math.cos(ang + o) * sp, vy: Math.sin(ang + o) * sp, r: 0.15, life: 1.4, friendly: false, kind: 'arrow', zh: 20, dmg: enemyDmg(e), src: e });
    Sfx.play('arrow');
  } else if (a.kind === 'slam') {
    if (dist(a.tx, a.ty, player.x, player.y) < a.rad + player.r) hurtPlayer(enemyDmg(e, T.boss ? 1 : 1.3), e, false);
    FX.add({ type: 'dust', x: a.tx, y: a.ty, r: a.rad, dur: 0.45 });
    FX.burst(a.tx, a.ty, 2, 16, '#8a7a60', 3);
    cam.shake = T.boss ? 12 : 6; Sfx.play('slam');
  } else if (a.kind === 'burst') {
    const n = 14, off = Math.random();
    for (let i = 0; i < n; i++) {
      const ang = off + i / n * Math.PI * 2;
      projs.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 5, vy: Math.sin(ang) * 5, r: 0.25, life: 3, friendly: false, kind: 'orb', zh: 24, dmg: enemyDmg(e, 0.55), src: e });
    }
    Sfx.play('fire');
  } else if (a.kind === 'summon') {
    for (let i = 0; i < 4; i++) {
      const ang = Math.random() * 6.28, x = e.x + Math.cos(ang) * 1.6, y = e.y + Math.sin(ang) * 1.6;
      if (Level.blocked(x, y, 0.25)) continue;
      const m = makeEnemy('brut', x, y, 0, Level.depth); m.state = 'chase'; m.noLoot = true; enemies.push(m);
      FX.burst(x, y, 4, 10, '#6a3a80', 2);
    }
  }
}

// Treffer mit Zusatzwirkung. roll = { d, crit } oder null (nur Wirkung, kein Schaden)
// o: attack (zählt als Angriff, Lebensabsaugung), burn/poison/bleed (Anteil des Treffers als Schaden über Zeit),
//    slow / stun (Sekunden), knock (Rückstoß in Kacheln), el (Element für die Zahlenfarbe)
function strike(e, roll, o = {}) {
  if (!e.alive) return;
  if (roll) hitEnemy(e, roll.d, roll.crit, !!o.attack, o.el);
  else if (e.state === 'idle') wake(e);
  if (!e.alive) return;
  const base = roll ? roll.d : 0;
  if (o.burn) addDot(e, base * o.burn, 3, 'burn');
  if (o.poison) addDot(e, base * o.poison, 4, 'poison');
  if (o.bleed) addDot(e, base * o.bleed, 4, 'bleed');
  if (o.slow) e.slowT = Math.max(e.slowT, o.slow);
  if (o.stun) { const s = e.T.boss ? o.stun * 0.3 : o.stun; if (s > e.stunT) { e.stunT = s; e.atk = null; } }
  if (o.knock && !e.T.boss) {
    const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy) || 1;
    for (let k = 0; k < 6; k++) moveBody(e, dx / d * o.knock / 6, dy / d * o.knock / 6);
  }
}
function addDot(e, total, dur, kind) { if (total > 0.5) e.dots.push({ dps: total / dur, t: dur, kind }); }

function hitEnemy(e, dmg, crit, isAttack, el) {
  if (!e.alive) return;
  e.life -= dmg; e.flash = 0.12;
  if (e.state === 'idle') wake(e);
  FX.text(e.x, e.y, String(dmg), crit ? '#ffd84a' : (EL_COL[el] || '#ffffff'), crit ? 18 : 13);
  FX.burst(e.x, e.y, 14 * e.scale, 4, e.type === 'schuetze' || e.type === 'koloss' ? '#cfc6b0' : '#7a1010', 1.8);
  if (isAttack && player.st.leech) player.life = Math.min(player.st.maxLife, player.life + dmg * player.st.leech / 100);
  if (e.life <= 0) killEnemy(e);
}

function killEnemy(e) {
  if (!e.alive) return;
  e.alive = false; e.atk = null; e.deathT = 0; e.dots = [];
  Sfx.play('die');
  FX.burst(e.x, e.y, 14 * e.scale, 14 * e.scale, e.type === 'schuetze' ? '#d8d2bf' : '#6a1010', 3);
  game.gainXP(Math.round(e.xp));
  const charges = e.rarity === 0 ? 1 : e.rarity === 1 ? 3 : 8;
  for (const f of player.flasks) f.charges = Math.min(f.max, f.charges + charges);
  if (player.st.lifeOnKill) player.life = Math.min(player.st.maxLife, player.life + player.st.lifeOnKill);
  if (e.explode) {
    const x = e.x, y = e.y, dmg = enemyDmg(e, 1.5);
    FX.add({ type: 'warn', x, y, r: 1.8, dur: 0.8, onEnd: () => {
      FX.add({ type: 'explo', x, y, r: 1.8, dur: 0.4 }); Sfx.play('boom'); cam.shake = 5;
      if (dist(x, y, player.x, player.y) < 1.8 + player.r) hurtPlayer(dmg, null, false);
    } });
  }
  if (!e.noLoot) {
    const ilvl = Level.depth * 2 + (e.rarity ? 1 : 0);
    let n = 0, bonus = player.st.rarity;
    if (e.T.boss) { n = 5; bonus += 300; }
    else if (e.rarity === 2) { n = randi(2, 3); bonus += 120; }
    else if (e.rarity === 1) { n = (Math.random() < 0.6 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0); bonus += 40; }
    else n = Math.random() < 0.13 ? 1 : 0;
    for (let i = 0; i < n; i++) dropItem(makeItem(ilvl, bonus), e.x, e.y);
    if (e.T.boss || Math.random() < RUNE_CHANCE[Math.min(2, e.rarity)]) { const r = makeRune(ilvl); if (r) dropItem(r, e.x, e.y); }
  }
  if (e.T.boss) game.onBossDead();
}

function dropItem(item, x, y) {
  for (let k = 0; k < 12; k++) {
    const nx = x + rand(-0.9, 0.9), ny = y + rand(-0.9, 0.9);
    if (Level.walkable(nx, ny)) { x = nx; y = ny; break; }
  }
  ground.push({ x, y, item, t: 0 });
  Sfx.play(item.rarity >= 3 ? 'unique' : item.rarity === 2 ? 'rare' : 'drop');
}

function separate() {
  const act = enemies.filter(e => e.alive && Math.abs(e.x - player.x) < 20 && Math.abs(e.y - player.y) < 20);
  for (let i = 0; i < act.length; i++) {
    const a = act[i];
    for (let j = i + 1; j < act.length; j++) {
      const b = act[j], dx = b.x - a.x, dy = b.y - a.y, md = a.r + b.r;
      if (Math.abs(dx) > md || Math.abs(dy) > md) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d < md) { const push = (md - d) / 2, nx = dx / d, ny = dy / d; moveBody(a, -nx * push, -ny * push); moveBody(b, nx * push, ny * push); }
    }
    if (!player.dead && player.z < 5) {
      const dx = a.x - player.x, dy = a.y - player.y, d = Math.hypot(dx, dy) || 0.01, md = a.r + player.r * (player.form === 'bear' ? 1.6 : 1);
      if (d < md) { const push = md - d, nx = dx / d, ny = dy / d; moveBody(a, nx * push * 0.7, ny * push * 0.7); moveBody(player, -nx * push * 0.3, -ny * push * 0.3); }
    }
  }
}

// ---------- Geschosse ----------
function updateProjs(dt) {
  for (const p of projs) {
    p.t = (p.t || 0) + dt;
    if (p.homing) { // Arkangeschoss sucht Gegner
      const e = nearestTo(p.x, p.y, 6);
      if (e) {
        const want = Math.atan2(e.y - p.y, e.x - p.x), cur = Math.atan2(p.vy, p.vx), sp = Math.hypot(p.vx, p.vy);
        let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        const na = cur + clamp(d, -p.homing * dt, p.homing * dt);
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
    }
    if (p.rehit) { p.rehitT = (p.rehitT || 0) - dt; if (p.rehitT <= 0) { p.rehitT = p.rehit; p.hitSet.clear(); } }
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.kind === 'fire' && Math.random() < 0.7) FX.burst(p.x, p.y, p.zh, 1, pick(['#ffb040', '#ff7020', '#ffe080']), 0.4, { up: 0.3, grav: -40, life: 0.6 });
    if (p.kind === 'wave' && Math.random() < 0.9) FX.burst(p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), 14, 1, pick(['#ffb040', '#ff6a1a']), 0.3, { up: 0.4, grav: -60, life: 0.5 });
    if (!Level.walkable(p.x, p.y)) { projEnd(p); continue; }
    if (p.friendly) {
      for (const e of enemies) {
        if (!e.alive || p.hitSet.has(e) || dist(p.x, p.y, e.x, e.y) > p.r + e.r) continue;
        if (p.aoe) { projEnd(p); break; }
        p.hitSet.add(e); strike(e, p.roll(), p.opts);
        if (p.pierce-- <= 0) { projEnd(p); break; }
      }
    } else if (!player.dead && player.z < 10 && dist(p.x, p.y, player.x, player.y) < p.r + player.r) {
      p.life = 0; hurtPlayer(p.dmg, p.src);
    }
    if (p.life <= 0 && !p.ended) projEnd(p);
  }
  for (let i = projs.length - 1; i >= 0; i--) if (projs[i].life <= 0) projs.splice(i, 1);
}
function projEnd(p) {
  if (p.ended) return;
  p.ended = true; p.life = 0;
  if (!p.friendly) return;
  if (p.aoe) {
    area(p.x, p.y, p.aoe, p.roll, p.opts);
    FX.add({ type: 'explo', x: p.x, y: p.y, r: p.aoe, dur: 0.35 });
    FX.burst(p.x, p.y, 15, 18, '#ff9a30', 3, { up: 0.6 });
    Sfx.play('boom');
  }
  if (p.onEnd) p.onEnd(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
  if (p.kind === 'ice') FX.burst(p.x, p.y, 15, 10, '#cfefff', 2);
}

// ---------- Bodenzonen (brennender Boden, Gift, Pfeilregen, Ranken, Meteor) ----------
function addZone(o) { zones.push(Object.assign({ t: 0, acc: 0, tick: 0.5, delay: 0 }, o)); }
function updateZones(dt) {
  for (const z of zones) {
    z.t += dt;
    if (z.t < z.delay) continue;
    if (z.once) {
      if (!z.fired) { z.fired = true; area(z.x, z.y, z.r, z.roll, z.opts); if (z.onFire) z.onFire(z); else if (z.kind === 'lava') { FX.burst(z.x, z.y, 4, 10, '#ff7a20', 2.5, { up: 1.2 }); } }
      continue;
    }
    z.acc += dt;
    if (z.acc >= z.tick || !z.started) {
      z.acc = z.started ? z.acc - z.tick : 0;
      const o = !z.started && z.first ? Object.assign({}, z.opts, z.first) : z.opts;
      z.started = true;
      area(z.x, z.y, z.r, z.roll, o);
    }
  }
  for (let i = zones.length - 1; i >= 0; i--) if (zones[i].t >= zones[i].dur) zones.splice(i, 1);
}

// ---------- Zeichnen ----------
function shadow(x, y, rx, ry, a = 0.38) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
function faceFlip(ang) { return (Math.cos(ang) - Math.sin(ang)) < 0 ? -1 : 1; }
function faceBack(ang) { return (Math.cos(ang) + Math.sin(ang)) < -0.3; }
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

function heroPose() {
  const p = player, a = p.action, f = a ? Math.min(1, a.t / a.dur) : 0, mv = p.moving;
  let wAng = -0.9;
  if (a && (a.s.type === 'attack' || a.s.type === 'form')) wAng = f < 0.45 ? -0.9 - f / 0.45 * 1.3 : -2.2 + Math.min(1, (f - 0.45) / 0.25) * 3.3;
  if (a && (a.id === 'glutsprung')) wAng = -2.4 + f * 3.5;
  return { sw: mv ? Math.sin(p.walk) * 4 : 0, by: mv ? -Math.abs(Math.cos(p.walk)) * 1.5 : Math.sin(game.time * 2) * 0.4, wAng, back: faceBack(p.face) && !p.form, t: game.time, mv, act: a ? a.s : null, f };
}

function drawHero() {
  const p = player, sx = isoX(p.x, p.y), sy = isoY(p.x, p.y);
  const big = p.form === 'bear' ? 1.9 : p.form === 'tiger' ? 1.6 : 1;
  shadow(sx, sy, 13 * big - p.z * 0.08, 6.5 * big - p.z * 0.04);
  if (p.buffs.phoenix || p.buffs.steinhaut || p.buffs.bruellen) {
    const c = p.buffs.phoenix ? '255,130,40' : p.buffs.steinhaut ? '200,190,170' : '230,200,140';
    ctx.strokeStyle = `rgba(${c},${0.5 + Math.sin(game.time * 6) * 0.2})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, 22 * big, 11 * big, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (p.invulnT > 0) ctx.globalAlpha = 0.5;
  const S = heroPose();
  const fs = p.form === 'bear' ? 1.4 : p.form === 'tiger' ? 1.2 : 1;
  ctx.save(); ctx.translate(sx, sy - p.z); ctx.scale(faceFlip(p.face) * 1.12 * fs, 1.12 * fs);
  if (p.dead) { ctx.rotate(-1.4); ctx.translate(-14, 4); }
  drawFigure(p.cls, p.form, S);
  const a = p.action;
  if (a && a.s.type === 'spell' && !p.form) {
    const k = a.t / a.dur, col = hexRgb(a.s.col).join(',');
    glowDot(10, S.by - 24, 10 + k * 8, col, 0.85);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Figur für Menüs (Klassenwahl, Spielstände)
function drawPreview(cls, form, x, y, sc, mv = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  shadow(0, 0, form ? 20 : 13, form ? 8 : 5.5, 0.5);
  drawFigure(cls, form, { sw: mv ? Math.sin(game.time * 8) * 4 : 0, by: Math.sin(game.time * 2) * 0.5, wAng: -0.9, back: false, t: game.time, mv, act: null, f: 0 });
  ctx.restore();
}

function drawStatus(e) {
  if (!e.alive || !(e.stunT > 0)) return;
  const x = isoX(e.x, e.y), y = isoY(e.x, e.y) - e.T.h * e.scale - 6;
  for (let k = 0; k < 3; k++) {
    const a = game.time * 5 + k * 2.1;
    ctx.fillStyle = '#ffe070'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 3, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEnemy(e) {
  const sx = isoX(e.x, e.y), sy = isoY(e.x, e.y), s = e.scale;
  const fade = e.alive ? 1 : Math.max(0, 1 - e.deathT / 1.4);
  ctx.globalAlpha = fade;
  shadow(sx, sy, e.r * 42, e.r * 21);
  if (e.alive && e.rarity > 0) {
    ctx.strokeStyle = e.rarity === 1 ? 'rgba(120,140,255,0.85)' : e.rarity === 2 ? 'rgba(255,225,90,0.9)' : 'rgba(230,120,50,0.95)';
    ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx, sy, e.r * 48, e.r * 24, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save(); ctx.translate(sx, sy);
  if (!e.alive) ctx.scale(1, Math.max(0.3, 1 - e.deathT * 2.5));
  ctx.scale(faceFlip(e.face) * s, s);
  const C = c => e.flash > 0 ? '#ffffff' : e.slowT > 0 ? mixCol(c, '#a8dcff', 0.45) : c;
  const f = e.atk ? e.atk.t / e.atk.dur : 0;
  if (e.type === 'ghul') drawGhul(e, C, f);
  else if (e.type === 'schuetze') drawSkel(e, C, f);
  else if (e.type === 'brut') drawBrut(e, C, f);
  else drawKoloss(e, C, f);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawGhul(e, C, f) {
  const sw = e.moving ? Math.sin(e.walk) * 3.5 : 0;
  const reach = e.atk ? Math.sin(Math.min(1, f * 1.6) * Math.PI) * 8 : 0;
  ctx.fillStyle = C('#3b4536'); ctx.fillRect(-5 + sw * 0.5, -12, 4, 12); ctx.fillRect(1 - sw * 0.5, -12, 4, 12);
  ctx.lineCap = 'round';
  ctx.strokeStyle = C('#4f5c46'); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-1, -20); ctx.lineTo(6 + reach * 0.6, -9 + sw * 0.3); ctx.stroke();
  ctx.fillStyle = C('#68765c'); ctx.beginPath(); ctx.ellipse(0, -19, 7, 9, 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C('#53604a'); circle(-4, -24, 3);
  ctx.fillStyle = C('#7b8a69'); circle(6, -25, 4.5);
  ctx.fillStyle = C('#2a1f1a'); ctx.fillRect(7, -23, 4, 2);
  ctx.fillStyle = '#ff4030'; ctx.fillRect(8, -27, 2, 2);
  ctx.strokeStyle = C('#5d6b52'); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(3, -20); ctx.lineTo(10 + reach, -11); ctx.stroke();
  ctx.strokeStyle = C('#e6e0cc'); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(10 + reach, -11); ctx.lineTo(13 + reach, -13); ctx.moveTo(10 + reach, -11); ctx.lineTo(13 + reach, -9); ctx.stroke();
}

function drawSkel(e, C, f) {
  const sw = e.moving ? Math.sin(e.walk) * 3 : 0;
  ctx.lineCap = 'round'; ctx.strokeStyle = C('#cfc8b2'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-2, -13); ctx.lineTo(-3 + sw, 0); ctx.moveTo(2, -13); ctx.lineTo(3 - sw, 0); ctx.moveTo(0, -14); ctx.lineTo(0, -24); ctx.stroke();
  ctx.fillStyle = C('#cfc8b2'); ctx.fillRect(-4, -15, 8, 2);
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, -22 + k * 2.5, 4.5, 1.2, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = C('#e4dfcc'); circle(1, -28, 4.5);
  ctx.fillStyle = '#111'; ctx.fillRect(2, -29.5, 2, 2);
  ctx.fillStyle = '#5ff0ff'; ctx.fillRect(2.5, -29, 1, 1);
  const draw = e.atk ? Math.min(1, f / 0.55) : 0;
  ctx.strokeStyle = C('#cfc8b2'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(7, -20); ctx.stroke();
  ctx.strokeStyle = C('#6b4a2a'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, -20, 9, -1.15, 1.15); ctx.stroke();
  const ex = 4 + Math.cos(1.15) * 9, ey1 = -20 - Math.sin(1.15) * 9, ey2 = -20 + Math.sin(1.15) * 9;
  ctx.strokeStyle = 'rgba(230,230,210,0.8)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(ex, ey1); ctx.lineTo(ex - draw * 7, -20); ctx.lineTo(ex, ey2); ctx.stroke();
}

function drawBrut(e, C, f) {
  const lunge = e.atk ? Math.sin(Math.min(1, f) * Math.PI) * 6 : 0;
  ctx.translate(lunge, 0);
  ctx.strokeStyle = C('#2a1830'); ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const ph = e.walk * 1.5 + k * 1.6, lx = -6 + k * 4, w = e.moving ? Math.sin(ph) * 2 : 0;
    ctx.beginPath(); ctx.moveTo(lx * 0.5, -6); ctx.lineTo(lx + w, -9); ctx.lineTo(lx * 1.3 + w, 0); ctx.stroke();
  }
  ctx.fillStyle = C('#3a2045'); ctx.beginPath(); ctx.ellipse(-6, -8, 5.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C('#4a2a55'); ctx.beginPath(); ctx.ellipse(1, -7, 6.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C('#5e3a6a'); circle(-7, -10, 1.5);
  ctx.fillStyle = '#ff5a3a'; ctx.fillRect(5, -9, 1.6, 1.6); ctx.fillRect(6.5, -7, 1.4, 1.4); ctx.fillRect(4.5, -6.5, 1.2, 1.2);
}

function drawKoloss(e, C, f) {
  const boss = e.T.boss;
  const P = boss ? { stone: '#4b3f5e', dark: '#2e2540', glow: '#d070ff' } : { stone: '#6d6a64', dark: '#46433f', glow: '#ff8a30' };
  const sw = e.moving ? Math.sin(e.walk) * 2.5 : 0;
  let arm = 0.25;
  if (e.atk && e.atk.kind === 'slam') { const h = e.atk.hit / e.atk.dur; arm = f < h ? -2.4 * (f / h) : Math.min(0.3, -2.4 + (f - h) / 0.08 * 2.7); }
  else if (e.atk) arm = -1.5 + Math.sin(f * Math.PI) * -0.8;
  ctx.fillStyle = C(P.dark); ctx.fillRect(-9 + sw * 0.4, -14, 7, 14); ctx.fillRect(2 - sw * 0.4, -14, 7, 14);
  ctx.fillStyle = C(P.stone); ctx.beginPath(); ctx.roundRect(-13, -42, 26, 30, 5); ctx.fill();
  ctx.strokeStyle = P.glow; ctx.globalAlpha *= 0.8; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-6, -36); ctx.lineTo(-1, -29); ctx.lineTo(-4, -22); ctx.moveTo(4, -38); ctx.lineTo(6, -30); ctx.stroke();
  ctx.globalAlpha /= 0.8;
  ctx.fillStyle = C(P.stone); ctx.fillRect(1, -50, 11, 9);
  ctx.fillStyle = P.glow; ctx.fillRect(8, -47, 2.5, 2.5);
  if (boss) {
    ctx.fillStyle = '#c9a440';
    ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(1, -57); ctx.lineTo(4, -52); ctx.lineTo(6.5, -58); ctx.lineTo(9, -52); ctx.lineTo(12, -57); ctx.lineTo(13, -50); ctx.closePath(); ctx.fill();
  }
  ctx.save(); ctx.translate(7, -37); ctx.rotate(arm);
  ctx.fillStyle = C(P.dark); ctx.fillRect(-4, 0, 8, 20);
  ctx.fillStyle = C(P.stone); ctx.fillRect(-6, 18, 12, 10);
  ctx.restore();
}


function drawProj(p) {
  const gx = isoX(p.x, p.y), gy = isoY(p.x, p.y), sy = gy - p.zh;
  const ia = Math.atan2(isoY(p.vx, p.vy), isoX(p.vx, p.vy));
  if (p.kind !== 'tornado') shadow(gx, gy, 5, 2.5, 0.25);
  if (p.kind === 'fire') {
    const g = ctx.createRadialGradient(gx, sy, 0, gx, sy, 11);
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.4, 'rgba(255,140,40,0.9)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; circle(gx, sy, 11);
  } else if (p.kind === 'orb') {
    const g = ctx.createRadialGradient(gx, sy, 0, gx, sy, 10);
    g.addColorStop(0, 'rgba(255,210,255,1)'); g.addColorStop(0.45, 'rgba(200,70,230,0.9)'); g.addColorStop(1, 'rgba(120,0,160,0)');
    ctx.fillStyle = g; circle(gx, sy, 10);
  } else if (p.kind === 'wave') {
    ctx.save(); ctx.translate(gx, sy); ctx.rotate(ia);
    const a = Math.min(1, p.life * 3);
    for (const [w, col] of [[9, `rgba(255,90,20,${0.35 * a})`], [5, `rgba(255,150,50,${0.8 * a})`], [2, `rgba(255,240,190,${a})`]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-8, 0, 20, -1.0, 1.0); ctx.stroke();
    }
    ctx.restore();
  } else if (p.kind === 'arcane') {
    for (let k = 1; k < 5; k++) { ctx.globalAlpha = 0.5 - k * 0.1; ctx.fillStyle = '#b08aff'; circle(gx - Math.cos(ia) * k * 4, sy - Math.sin(ia) * k * 4, 4 - k * 0.6); }
    ctx.globalAlpha = 1; glowDot(gx, sy, 10, '190,150,255', 0.9); ctx.fillStyle = '#f4eaff'; circle(gx, sy, 2.6);
  } else if (p.kind === 'ice') {
    ctx.save(); ctx.translate(gx, sy); ctx.rotate(ia);
    glowDot(0, 0, 12, '170,220,255', 0.5);
    ctx.fillStyle = '#d8f2ff'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-4, -3.5); ctx.lineTo(-14, 0); ctx.lineTo(-4, 3.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-12, 0); ctx.stroke();
    ctx.restore();
  } else if (p.kind === 'tornado') {
    const a = Math.min(1, p.life * 2);
    for (let k = 0; k < 7; k++) {
      const r = 6 + k * 3, y = gy - k * 6, ph = game.time * 12 + k;
      ctx.strokeStyle = `rgba(200,235,215,${(0.55 - k * 0.05) * a})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(gx + Math.sin(ph) * 2, y, r, r * 0.35, 0, ph, ph + 4.5); ctx.stroke();
    }
  } else { // Pfeile (eigene und gegnerische), Giftpfeil
    const L = p.big ? 16 : 11, dx = Math.cos(ia) * L, dy = Math.sin(ia) * L;
    if (p.kind === 'poison') glowDot(gx, sy, 9, '140,230,90', 0.6);
    if (p.big) glowDot(gx, sy, 10, '255,255,255', 0.5);
    ctx.strokeStyle = p.friendly ? '#e0d4b0' : '#cbbf9c'; ctx.lineWidth = p.big ? 2.4 : 1.6;
    ctx.beginPath(); ctx.moveTo(gx - dx, sy - dy); ctx.lineTo(gx, sy); ctx.stroke();
    ctx.fillStyle = p.kind === 'poison' ? '#9ae060' : '#e8e8e8'; circle(gx, sy, p.big ? 2.4 : 1.6);
  }
}

// Bodenzonen
function drawZones() {
  for (const z of zones) {
    const x = isoX(z.x, z.y), y = isoY(z.x, z.y), k = z.t / z.dur, fade = Math.min(1, (z.dur - z.t) * 2), on = z.t >= z.delay;
    const ell = (r, fill, stroke, w = 2) => { ctx.beginPath(); ctx.ellipse(x, y, r * ISO_R, r * ISO_R / 2, 0, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.stroke(); } };
    if (z.kind === 'burn') {
      ell(z.r, `rgba(255,${90 + Math.sin(game.time * 9) * 20 | 0},20,${0.22 * fade})`);
      if (Math.random() < 0.5) FX.burst(z.x + rand(-z.r, z.r) * 0.7, z.y + rand(-z.r, z.r) * 0.7, 2, 1, pick(['#ff8a30', '#ffc060']), 0.2, { up: 0.6, grav: -80, life: 0.6 });
    } else if (z.kind === 'poison') {
      for (let b = 0; b < 5; b++) {
        const a = b * 1.3 + game.time * 0.6, bx = z.x + Math.cos(a) * z.r * 0.5, by = z.y + Math.sin(a) * z.r * 0.5;
        ctx.fillStyle = `rgba(110,200,70,${0.16 * fade})`; ctx.beginPath(); ctx.ellipse(isoX(bx, by), isoY(bx, by) - 6, z.r * 22, z.r * 12, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (z.kind === 'rain') {
      ell(z.r, `rgba(220,200,150,${0.1 * fade})`, `rgba(230,210,160,${0.5 * fade})`);
      if (on) for (let n = 0; n < 6; n++) {
        const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * z.r, ax = isoX(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r), ay = isoY(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r);
        const h = Math.random() * 60;
        ctx.strokeStyle = 'rgba(230,220,190,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(ax - 4, ay - h - 14); ctx.lineTo(ax, ay - h); ctx.stroke();
      }
    } else if (z.kind === 'thorns') {
      ell(z.r, `rgba(40,90,50,${0.25 * fade})`, `rgba(90,210,150,${0.5 * fade})`);
      const grow = Math.min(1, z.t * 4);
      for (let n = 0; n < 12; n++) {
        const a = n * 2.4, r = (n % 4 + 1) / 4.5 * z.r, tx = isoX(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r), ty = isoY(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r);
        ctx.globalAlpha = fade; poly([tx - 2.5, ty, tx + Math.sin(n) * 3, ty - (10 + n % 3 * 5) * grow, tx + 2.5, ty], n % 2 ? '#2e6a3e' : '#4a9a5a'); ctx.globalAlpha = 1;
      }
    } else if (z.kind === 'meteor' && !on) {
      const q = z.t / z.delay;
      ell(z.r, `rgba(255,80,20,${0.1 + q * 0.25})`, 'rgba(255,140,60,0.8)');
      ell(z.r * q, null, 'rgba(255,200,120,0.7)', 1.5);
    } else if (z.kind === 'lava') {
      if (!on) ell(z.r * 0.6, 'rgba(255,90,20,0.35)');
      else { const q = (z.t - z.delay) / (z.dur - z.delay); ell(z.r * (0.5 + q * 0.5), `rgba(255,${120 - q * 80 | 0},30,${0.6 * (1 - q)})`); }
    } else if (z.kind === 'moon') {
      ell(z.r, `rgba(200,220,255,${on ? 0.4 * fade : 0.15})`, `rgba(220,235,255,${0.7 * fade})`);
    }
  }
}
function drawZonesTop() { // fallende Meteore, Mondstrahlen
  for (const z of zones) {
    const x = isoX(z.x, z.y), y = isoY(z.x, z.y);
    if (z.kind === 'meteor' && z.t < z.delay) {
      const q = z.t / z.delay, h = (1 - q) * 320, mx = x + (1 - q) * 160, my = y - h;
      ctx.strokeStyle = 'rgba(255,120,40,0.45)'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx + 50, my - 100); ctx.lineTo(mx, my); ctx.stroke();
      glowDot(mx, my, 24, '255,150,60', 1);
      ctx.fillStyle = '#4a2a1a'; circle(mx, my, 9); ctx.fillStyle = '#ffb040'; circle(mx - 2, my - 2, 3);
    }
    if (z.kind === 'moon') {
      const on = z.t >= z.delay, a = on ? Math.max(0, 1 - (z.t - z.delay) / (z.dur - z.delay)) : z.t / z.delay * 0.5;
      const w = on ? 26 : 10, g = ctx.createLinearGradient(0, y - 400, 0, y);
      g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(1, `rgba(220,235,255,${a})`);
      ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - 400, w, 400);
    }
  }
}
