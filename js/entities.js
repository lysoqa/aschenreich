'use strict';
// ===== Held, Fertigkeiten, Gegner, Geschosse, Effekte =====

// ---------- Fertigkeiten (alle Werte hier) ----------
const SKILLS = {
  hieb:      { name: 'Klingenhieb', key: 'LMT', mana: 0,  cd: 0,   type: 'attack', mult: 1.0, desc: 'Hieb im Bogen. Trifft alle Gegner vor dir.' },
  feuerball: { name: 'Feuerball',   key: 'RMT', mana: 6,  cd: 0,   type: 'spell', base: [8, 14], cast: 0.6, radius: 1.3, desc: 'Feuerkugel, die beim Aufprall explodiert.' },
  sprung:    { name: 'Sprungschlag', key: 'Q',  mana: 12, cd: 3.5, type: 'attack', mult: 1.7, range: 6, radius: 1.9, desc: 'Springe zum Ziel und zerschmettere Gegner im Umkreis.' },
  frost:     { name: 'Frostring',   key: 'W',   mana: 16, cd: 5,   type: 'spell', base: [7, 12], cast: 0.35, radius: 3.2, slow: 2.5, desc: 'Eisige Welle um dich. Verlangsamt Gegner.' },
  blitz:     { name: 'Kettenblitz', key: 'E',   mana: 10, cd: 0,   type: 'spell', base: [5, 15], cast: 0.55, chains: 4, desc: 'Blitz, der zu bis zu 4 weiteren Gegnern springt.' },
};
const SKILL_ORDER = ['hieb', 'feuerball', 'sprung', 'frost', 'blitz'];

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
        this.isoEllipse(f.x, f.y, f.r * Math.min(1, k * 1.6));
        ctx.fillStyle = `rgba(150,210,255,${0.25 * (1 - k)})`; ctx.fill();
        ctx.strokeStyle = `rgba(220,245,255,${1 - k})`; ctx.lineWidth = 3; ctx.stroke();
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
      }
    }
  },
  drawTop() { // Effekte über den Figuren
    for (const f of this.fx) {
      const k = f.t / f.dur;
      if (f.type === 'swing') {
        ctx.strokeStyle = `rgba(255,250,235,${0.85 * (1 - k)})`; ctx.lineWidth = 5 * (1 - k) + 1; ctx.lineCap = 'round';
        ctx.beginPath();
        const span = 1.05, a0 = f.ang - span, steps = 12, prog = Math.min(1, k * 2.2);
        for (let s = 0; s <= steps; s++) {
          const a = a0 + span * 2 * prog * s / steps;
          const x = f.x + Math.cos(a) * f.r, y = f.y + Math.sin(a) * f.r;
          if (s === 0) ctx.moveTo(isoX(x, y), isoY(x, y) - 16); else ctx.lineTo(isoX(x, y), isoY(x, y) - 16);
        }
        ctx.stroke();
      } else if (f.type === 'bolt') {
        for (const [ax, ay, bx, by] of f.segs) {
          const pts = [[isoX(ax, ay), isoY(ax, ay) - 20]];
          for (let s = 1; s < 6; s++) {
            const t = s / 6, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
            pts.push([isoX(x, y) + rand(-7, 7), isoY(x, y) - 20 + rand(-7, 7)]);
          }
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
const enemies = [], projs = [], ground = [];

function resetPlayer() {
  Object.assign(player, {
    x: 0, y: 0, z: 0, r: 0.3, face: 0.8, walk: 0, moving: false,
    level: 1, xp: 0, life: 1, mana: 1, st: {}, action: null, cds: {}, path: [], repathT: 0,
    targetEnemy: null, targetItem: null, hitFlash: 0, chillT: 0, dead: false, noManaT: 0,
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

function sumStats() {
  const S = {}, add = (s, v) => { S[s] = (S[s] || 0) + v; };
  for (const k in player.equip) {
    const it = player.equip[k]; if (!it) continue;
    for (const [s, v] of it.implicit) add(s, v);
    for (const [s, v] of it.mods) add(s, v);
    if (it.arm) add('baseArmour', it.arm);
  }
  for (const [s, v] of Passives.statList()) add(s, v);
  return S;
}

// Werte des Helden aus Stufe, Ausrüstung und Passivbaum (Grundwerte hier)
function recalc() {
  const S = sumStats(), g = s => S[s] || 0, L = player.level, st = {};
  st.maxLife = Math.round((50 + 10 * (L - 1) + g('life')) * (1 + g('incLife') / 100));
  st.maxMana = Math.round((40 + 5 * (L - 1) + g('mana')) * (1 + g('incMana') / 100));
  st.lifeRegen = 0.5 + g('lifeRegen');
  st.manaRegen = 1.5 + st.maxMana * 0.025 + g('manaRegen');
  st.armour = Math.round((g('baseArmour') + g('armour')) * (1 + g('incArmour') / 100));
  st.evasion = Math.min(50, g('evasion'));
  st.moveSpeed = 4.2 * (1 + g('moveSpeed') / 100);
  const w = player.equip.weapon, wd = w ? w.dmg : [2, 5], aps = w ? w.aps : 1.2;
  const am = 1 + (g('incPhys') + g('incDmg')) / 100;
  st.atkMin = Math.max(1, Math.round((wd[0] + g('addDmg')) * am));
  st.atkMax = Math.max(st.atkMin, Math.round((wd[1] + g('addDmg')) * am));
  st.aps = aps * (1 + g('atkSpeed') / 100);
  st.spellMult = (1 + (g('incSpell') + g('incDmg')) / 100) * (1 + 0.14 * (L - 1));
  st.castMult = 1 + g('castSpeed') / 100;
  st.crit = 5 + g('crit'); st.critMulti = 150 + g('critMulti');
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
  // Glätten: so weit wie möglich geradeaus
  const out = []; let cx = sx, cy = sy, i = 0;
  while (i < pts.length) {
    let j = Math.min(pts.length - 1, i + 12);
    while (j > i && !Level.clearLine(cx, cy, pts[j].x, pts[j].y, r)) j--;
    out.push(pts[j]); cx = pts[j].x; cy = pts[j].y; i = j + 1;
  }
  return out;
}

// ---------- Held: Steuerung ----------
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
  p.hitFlash = Math.max(0, p.hitFlash - dt); p.chillT = Math.max(0, p.chillT - dt); p.noManaT = Math.max(0, p.noManaT - dt);
  for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt);
  if (Input.pressed['1']) useFlask(0);
  if (Input.pressed['2']) useFlask(1);

  const mw = screenToWorld(Input.mx, Input.my);
  if (p.action) { updateAction(dt, mw); return; }
  if (!UI.capture) handleCommands(dt, mw);
  if (p.action) return;
  const d = Settings.move === 'wasd' ? wasdDir() : null;
  if (d) { // direkt laufen mit WASD
    p.path = []; p.targetItem = null;
    const sp = st.moveSpeed * (p.chillT > 0 ? 0.65 : 1) * dt;
    moveBody(p, d.x * sp, d.y * sp);
    p.face = Math.atan2(d.y, d.x); p.moving = true; p.walk += dt * 11;
  } else moveAlongPath(dt);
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

function useFlask(i) {
  const f = player.flasks[i];
  if (f.charges < f.use) { FX.text(player.x, player.y, 'Fläschchen leer', '#aaa', 12); return; }
  f.charges -= f.use; f.active = f.dur; Sfx.play('flask');
}

function setPath(tx, ty) { player.path = findPath(player.x, player.y, tx, ty); }

function handleCommands(dt, mw) {
  const p = player, wasd = Settings.move === 'wasd';
  if (Input.right && tryCast('feuerball', mw)) return;
  if (Input.keys.q && tryCast('sprung', mw)) return;
  if (Input.keys[wasd ? 'e' : 'w'] && tryCast('frost', mw)) return;
  if (Input.keys[wasd ? 'r' : 'e'] && tryCast('blitz', mw)) return;
  if (wasd) { // Linksklick: Beute aufheben oder Richtung Maus angreifen
    if (Input.leftPressed && game.hoverItem) { p.targetItem = game.hoverItem; setPath(p.targetItem.x, p.targetItem.y); return; }
    if (Input.left && !p.targetItem) { p.path = []; startAttack(mw.x, mw.y); }
    return;
  }

  if (Input.leftPressed) {
    p.targetEnemy = null; p.targetItem = null;
    if (game.hoverItem) { p.targetItem = game.hoverItem; setPath(p.targetItem.x, p.targetItem.y); }
    else if (game.hoverEnemy) p.targetEnemy = game.hoverEnemy;
    else if (game.hoverPortal) setPath(Level.exit.x, Level.exit.y);
    else { setPath(mw.x, mw.y); p.repathT = 0.12; }
  }
  if (Input.left && Input.shift) { p.path = []; startAttack(mw.x, mw.y); return; }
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
    else if (dist(p.x, p.y, e.x, e.y) <= 1.25 + e.r) {
      p.path = []; startAttack(e.x, e.y);
      if (!Input.left) p.targetEnemy = null;
    } else {
      p.repathT -= dt;
      if (p.repathT <= 0 || !p.path.length) { setPath(e.x, e.y); p.repathT = 0.2; }
    }
  }
}

function moveAlongPath(dt) {
  const p = player;
  p.moving = false;
  if (p.path.length) {
    const wp = p.path[0], dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
    const sp = p.st.moveSpeed * (p.chillT > 0 ? 0.65 : 1) * dt;
    if (d <= sp) { if (!Level.blocked(wp.x, wp.y, p.r)) { p.x = wp.x; p.y = wp.y; } p.path.shift(); }
    else { moveBody(p, dx / d * sp, dy / d * sp); p.face = Math.atan2(dy, dx); }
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

function tryCast(id, mw) {
  const p = player, s = SKILLS[id], st = p.st;
  if (p.cds[id] > 0) return false;
  if (p.mana < s.mana) {
    if (!p.noManaT) { FX.text(p.x, p.y, 'Nicht genug Mana', '#6af', 12); Sfx.play('nomana'); p.noManaT = 1; }
    return false;
  }
  p.mana -= s.mana;
  if (s.cd) p.cds[id] = s.cd * (1 - st.cdr / 100);
  p.face = Math.atan2(mw.y - p.y, mw.x - p.x);
  p.path = [];
  if (id === 'sprung') {
    let tx = mw.x, ty = mw.y;
    const d = dist(p.x, p.y, tx, ty);
    if (d > s.range) { tx = p.x + (tx - p.x) / d * s.range; ty = p.y + (ty - p.y) / d * s.range; }
    for (let k = 0; k < 25 && Level.blocked(tx, ty, p.r); k++) { tx += (p.x - tx) * 0.15; ty += (p.y - ty) * 0.15; }
    if (Level.blocked(tx, ty, p.r)) { tx = p.x; ty = p.y; }
    p.action = { id, t: 0, dur: 0.5, hit: 1, sx: p.x, sy: p.y, tx, ty };
    Sfx.play('swing');
  } else {
    p.action = { id, t: 0, dur: s.cast / st.castMult, hit: 0.6, tx: mw.x, ty: mw.y };
  }
  return true;
}

function startAttack(tx, ty) {
  const p = player;
  if (p.action) return;
  p.face = Math.atan2(ty - p.y, tx - p.x);
  p.action = { id: 'hieb', t: 0, dur: 1 / p.st.aps, hit: 0.45 };
  Sfx.play('swing');
}

function updateAction(dt, mw) {
  const p = player, a = p.action;
  a.t += dt;
  const f = a.t / a.dur;
  if (a.id === 'sprung') {
    const k = Math.min(1, f);
    p.x = a.sx + (a.tx - a.sx) * k; p.y = a.sy + (a.ty - a.sy) * k;
    p.z = Math.sin(k * Math.PI) * 42;
  }
  if (!a.done && f >= a.hit) { a.done = true; performSkill(a); }
  if (a.t >= a.dur) { p.action = null; p.z = 0; }
}

function performSkill(a) {
  const p = player, s = SKILLS[a.id];
  if (a.id === 'hieb') {
    let any = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > 1.45 + e.r) continue;
      if (d > 0.6 && angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.face) > 1.05) continue;
      const r = rollAttack(s.mult); hitEnemy(e, r.d, r.crit, true); any = true;
    }
    FX.add({ type: 'swing', x: p.x, y: p.y, ang: p.face, r: 1.25, dur: 0.2 });
    if (any) Sfx.play('hit');
  } else if (a.id === 'feuerball') {
    const ang = Math.atan2(a.ty - p.y, a.tx - p.x), sp = 10;
    projs.push({ x: p.x + Math.cos(ang) * 0.4, y: p.y + Math.sin(ang) * 0.4, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 0.18, life: 1.3, friendly: true, kind: 'fire', zh: 18, base: s.base, radius: s.radius });
    Sfx.play('fire');
  } else if (a.id === 'frost') {
    for (const e of enemies) {
      if (!e.alive || dist(p.x, p.y, e.x, e.y) > s.radius + e.r) continue;
      const r = rollSpell(s.base); hitEnemy(e, r.d, r.crit, false); e.slowT = s.slow;
    }
    FX.add({ type: 'nova', x: p.x, y: p.y, r: s.radius, dur: 0.45 });
    FX.burst(p.x, p.y, 10, 26, '#cfefff', 4, { up: 0.5 });
    Sfx.play('frost');
  } else if (a.id === 'blitz') {
    let target = null, bd = 2.5;
    for (const e of enemies) {
      if (!e.alive || dist(p.x, p.y, e.x, e.y) > 11) continue;
      const d = dist(a.tx, a.ty, e.x, e.y); if (d < bd) { bd = d; target = e; }
    }
    if (!target) {
      bd = 7;
      const ang = Math.atan2(a.ty - p.y, a.tx - p.x);
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = dist(p.x, p.y, e.x, e.y);
        if (d < bd && angDiff(Math.atan2(e.y - p.y, e.x - p.x), ang) < 0.8) { bd = d; target = e; }
      }
    }
    const segs = [];
    if (!target) {
      const ang = Math.atan2(a.ty - p.y, a.tx - p.x);
      segs.push([p.x, p.y, p.x + Math.cos(ang) * 3, p.y + Math.sin(ang) * 3]);
    } else {
      const hitSet = new Set(); let fx = p.x, fy = p.y, cur = target;
      for (let n = 0; cur && n <= s.chains; n++) {
        hitSet.add(cur); segs.push([fx, fy, cur.x, cur.y]);
        fx = cur.x; fy = cur.y;
        const r = rollSpell(s.base); hitEnemy(cur, r.d, r.crit, false);
        let next = null, nd = 4.5;
        for (const e of enemies) {
          if (!e.alive || hitSet.has(e)) continue;
          const d = dist(fx, fy, e.x, e.y); if (d < nd) { nd = d; next = e; }
        }
        cur = next;
      }
    }
    FX.add({ type: 'bolt', segs, dur: 0.22 });
    Sfx.play('zap');
  } else if (a.id === 'sprung') {
    for (const e of enemies) {
      if (!e.alive || dist(p.x, p.y, e.x, e.y) > s.radius + e.r) continue;
      const r = rollAttack(s.mult); hitEnemy(e, r.d, r.crit, true);
    }
    FX.add({ type: 'dust', x: p.x, y: p.y, r: s.radius, dur: 0.45 });
    FX.burst(p.x, p.y, 2, 22, '#9a8a70', 3.5, { up: 0.8 });
    cam.shake = 9; Sfx.play('slam');
  }
}

function hurtPlayer(dmg, src, evadable = true) {
  const p = player;
  if (p.dead || game.god) return;
  if (evadable && Math.random() * 100 < p.st.evasion) { FX.text(p.x, p.y, 'Ausgewichen', '#ccc', 12); return; }
  const ar = p.st.armour, dr = Math.min(0.75, ar / (ar + 10 * dmg));
  dmg *= (1 - dr);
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
    slowT: 0, flash: 0, path: null, pathT: 0, xp: T.xp * Math.pow(1.1, depth - 1), alive: true, deathT: 0,
    scale: T.scale, bossCd: { burst: 3, summon: 6 },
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

function updateEnemy(e, dt) {
  if (!e.alive) { e.deathT += dt; return; }
  const T = e.T, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy);
  e.flash = Math.max(0, e.flash - dt); e.slowT = Math.max(0, e.slowT - dt); e.cd = Math.max(0, e.cd - dt);
  e.moving = false;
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
  // verfolgen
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

function hitEnemy(e, dmg, crit, isAttack) {
  if (!e.alive) return;
  e.life -= dmg; e.flash = 0.12;
  if (e.state === 'idle') wake(e);
  FX.text(e.x, e.y, String(dmg), crit ? '#ffd84a' : '#ffffff', crit ? 18 : 13);
  FX.burst(e.x, e.y, 14 * e.scale, 4, e.type === 'schuetze' || e.type === 'koloss' ? '#cfc6b0' : '#7a1010', 1.8);
  if (isAttack && player.st.leech) player.life = Math.min(player.st.maxLife, player.life + dmg * player.st.leech / 100);
  if (e.life <= 0) killEnemy(e);
}

function killEnemy(e) {
  e.alive = false; e.atk = null; e.deathT = 0;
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
  }
  if (e.T.boss) game.onBossDead();
}

function dropItem(item, x, y) {
  for (let k = 0; k < 12; k++) {
    const nx = x + rand(-0.9, 0.9), ny = y + rand(-0.9, 0.9);
    if (Level.walkable(nx, ny)) { x = nx; y = ny; break; }
  }
  ground.push({ x, y, item, t: 0 });
  Sfx.play(item.rarity === 3 ? 'unique' : item.rarity === 2 ? 'rare' : 'drop');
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
      const dx = a.x - player.x, dy = a.y - player.y, d = Math.hypot(dx, dy) || 0.01, md = a.r + player.r;
      if (d < md) { const push = md - d, nx = dx / d, ny = dy / d; moveBody(a, nx * push * 0.7, ny * push * 0.7); moveBody(player, -nx * push * 0.3, -ny * push * 0.3); }
    }
  }
}

// ---------- Geschosse ----------
function updateProjs(dt) {
  for (const p of projs) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.kind === 'fire' && Math.random() < 0.7) FX.burst(p.x, p.y, p.zh, 1, pick(['#ffb040', '#ff7020', '#ffe080']), 0.4, { up: 0.3, grav: -40, life: 0.6 });
    if (!Level.walkable(p.x, p.y)) { p.life = 0; if (p.kind === 'fire') fireExplode(p); continue; }
    if (p.friendly) {
      for (const e of enemies) {
        if (!e.alive || dist(p.x, p.y, e.x, e.y) > p.r + e.r) continue;
        p.life = 0; fireExplode(p); break;
      }
    } else if (!player.dead && player.z < 10 && dist(p.x, p.y, player.x, player.y) < p.r + player.r) {
      p.life = 0; hurtPlayer(p.dmg, p.src);
    }
    if (p.life <= 0 && p.kind === 'fire' && !p.exploded) fireExplode(p);
  }
  for (let i = projs.length - 1; i >= 0; i--) if (projs[i].life <= 0) projs.splice(i, 1);
}
function fireExplode(p) {
  if (p.exploded) return; p.exploded = true;
  const r = rollSpell(p.base);
  for (const e of enemies) if (e.alive && dist(p.x, p.y, e.x, e.y) < p.radius + e.r) hitEnemy(e, r.d, r.crit, false);
  FX.add({ type: 'explo', x: p.x, y: p.y, r: p.radius, dur: 0.35 });
  FX.burst(p.x, p.y, 15, 18, '#ff9a30', 3, { up: 0.6 });
  Sfx.play('boom');
}

// ---------- Zeichnen ----------
function shadow(x, y, rx, ry, a = 0.38) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
function faceFlip(ang) { return (Math.cos(ang) - Math.sin(ang)) < 0 ? -1 : 1; }
function faceBack(ang) { return (Math.cos(ang) + Math.sin(ang)) < -0.3; }
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

function drawHero() {
  const p = player, E = p.equip, sx = isoX(p.x, p.y), sy = isoY(p.x, p.y);
  shadow(sx, sy, 13 - p.z * 0.08, 6.5 - p.z * 0.04);
  const flip = faceFlip(p.face), back = faceBack(p.face);
  ctx.save(); ctx.translate(sx, sy - p.z); ctx.scale(flip * 1.12, 1.12);
  if (p.dead) { ctx.rotate(-1.4); ctx.translate(-14, 4); }
  const mv = p.moving && !p.action, sw = mv ? Math.sin(p.walk) * 4 : 0, by = mv ? -Math.abs(Math.cos(p.walk)) * 1.5 : 0;
  // Waffenwinkel
  let wAng = -0.9; const a = p.action;
  if (a && a.id === 'hieb') { const f = a.t / a.dur; wAng = f < 0.45 ? -0.9 - f / 0.45 * 1.3 : -2.2 + Math.min(1, (f - 0.45) / 0.25) * 3.3; }
  if (a && a.id === 'sprung') wAng = -2.4 + (a.t / a.dur) * 3.5;
  const casting = a && SKILLS[a.id].type === 'spell';
  if (casting) wAng = -1.7;
  const bodyBase = E.body ? E.body.base : '';
  const metal = bodyBase === 'Kettenhemd' || bodyBase === 'Plattenpanzer';
  const OL = 'rgba(12,8,5,0.8)';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (back) drawHeroWeapon(wAng, by);
  // Beine: Hose + Stiefel, hinteres Bein dunkler
  const boot = E.boots ? (E.boots.base === 'Eisenstiefel' ? '#8a929a' : '#6a4a2c') : '#3e2e22';
  for (const [lx, s, dark] of [[-1.5, -sw, true], [1.8, sw, false]]) {
    const kx = lx + s * 0.5 + 0.8, ky = by - 6.5, fx = lx + s, fy = -1.6;
    ctx.strokeStyle = dark ? '#1e1813' : '#30261d'; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.moveTo(lx, by - 13); ctx.lineTo(kx, ky); ctx.stroke();
    const bc = dark ? mixCol(boot, '#000000', 0.35) : boot;
    ctx.strokeStyle = bc; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(kx, ky + 1); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = bc; ctx.fillRect(fx - 1.5, fy - 1.4, 5.5, 3);
  }
  // Umhang
  ctx.fillStyle = '#5b1f1a';
  ctx.beginPath(); ctx.moveTo(-6, by - 26); ctx.lineTo(4, by - 26); ctx.lineTo(1, by - 9); ctx.lineTo(-10 - (mv ? 2 : 0), by - 8); ctx.closePath(); ctx.fill();
  // Rock unter dem Gürtel
  const bodyCol = { Gewand: '#4e3470', Lederwams: '#6e4a2a', Kettenhemd: '#7d848c', Plattenpanzer: '#a9b0b8' }[bodyBase] || '#6a5a48';
  ctx.fillStyle = mixCol(bodyCol, '#000000', 0.25);
  ctx.beginPath(); ctx.moveTo(-6, by - 14); ctx.lineTo(6, by - 14); ctx.lineTo(7.2, by - 8.5); ctx.lineTo(-6.8, by - 8.5); ctx.closePath(); ctx.fill();
  // Oberkörper
  ctx.fillStyle = bodyCol; ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.roundRect(-6, by - 27, 12, 14, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-5.5, by - 26, 3.5, 12.5);
  ctx.strokeStyle = metal ? 'rgba(255,255,255,0.22)' : bodyBase === 'Gewand' ? '#c9a440' : 'rgba(0,0,0,0.3)'; ctx.lineWidth = metal ? 0.7 : 0.9;
  ctx.beginPath();
  if (metal) for (let k = 0; k < 4; k++) { ctx.moveTo(-5, by - 24 + k * 2.8); ctx.lineTo(5.5, by - 24 + k * 2.8); }
  else if (bodyBase === 'Gewand') { ctx.moveTo(1.5, by - 26); ctx.lineTo(1.5, by - 14); }
  else { ctx.moveTo(2, by - 25); ctx.lineTo(2, by - 16); ctx.moveTo(-1, by - 23); ctx.lineTo(4.5, by - 23); }
  ctx.stroke();
  // Gürtel mit Schnalle
  ctx.fillStyle = '#2a1c10'; ctx.fillRect(-6.5, by - 15.5, 13, 2.8);
  ctx.fillStyle = '#d8b050'; ctx.fillRect(1.6, by - 15.8, 2.8, 3.2);
  // Schal / Kragen in Umhangfarbe
  ctx.fillStyle = '#7a2a20'; ctx.beginPath(); ctx.ellipse(0.5, by - 26.5, 5.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  // Kopf
  ctx.fillStyle = '#c89c78'; ctx.fillRect(0, by - 29.5, 3, 3);
  ctx.fillStyle = '#d9b08a'; ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(1.5, by - 32.5, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9b08a'; ctx.fillRect(5.6, by - 33.2, 1.8, 2);
  ctx.fillStyle = 'rgba(70,45,28,0.45)'; ctx.beginPath(); ctx.arc(2.5, by - 30.5, 3.2, 0.1, Math.PI - 0.4); ctx.fill();
  ctx.fillStyle = '#16100c'; ctx.fillRect(4, by - 34, 1.5, 1.6);
  ctx.fillStyle = '#3a2416'; ctx.fillRect(3.2, by - 35.4, 3, 0.9);
  if (E.helm) {
    const hb = E.helm.base;
    if (hb === 'Lederkappe') {
      ctx.fillStyle = '#6e4a2a'; ctx.beginPath(); ctx.arc(1.2, by - 33.5, 5.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.fillStyle = '#4e321c'; ctx.fillRect(-4.4, by - 34, 11.4, 1.5);
    } else {
      ctx.fillStyle = hb === 'Hornkrone' ? '#6e6258' : '#9aa2aa';
      ctx.beginPath(); ctx.arc(1.2, by - 33.5, 5.9, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-2, by - 38, 4, 1);
      ctx.fillStyle = hb === 'Hornkrone' ? '#6e6258' : '#8a929a'; ctx.fillRect(4.4, by - 34.5, 1.6, 5);
      if (hb === 'Hornkrone') {
        ctx.fillStyle = '#e8dcc0';
        ctx.beginPath(); ctx.moveTo(-2.5, by - 37); ctx.quadraticCurveTo(-8, by - 41, -5, by - 46); ctx.quadraticCurveTo(-5, by - 41, 0.5, by - 38.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(2.5, by - 38.5); ctx.quadraticCurveTo(5, by - 43, 3.5, by - 47); ctx.quadraticCurveTo(7, by - 43, 5.5, by - 37.5); ctx.closePath(); ctx.fill();
      }
    }
  } else { // Haare mit Strähne
    ctx.fillStyle = '#3a2618';
    ctx.beginPath(); ctx.arc(1, by - 33.5, 5.2, Math.PI * 0.95, Math.PI * 1.95); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-3, by - 32, 2.6, 4, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4.5, by - 31); ctx.quadraticCurveTo(-7, by - 27, -5.5, by - 25); ctx.lineTo(-3.5, by - 29); ctx.closePath(); ctx.fill();
  }
  // Schulterpanzer vorne
  ctx.fillStyle = metal ? '#a8b0b8' : '#5a3d22';
  ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.ellipse(2.8, by - 25.2, 4.2, 3, -0.15, Math.PI, Math.PI * 2.1); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(0.8, by - 27.4, 3.5, 0.9);
  if (!back) drawHeroWeapon(wAng, by);
  if (casting) {
    const k = a.t / a.dur, col = a.id === 'feuerball' ? '255,150,50' : a.id === 'frost' ? '170,220,255' : '190,210,255';
    const g = ctx.createRadialGradient(9, by - 22, 0, 9, by - 22, 10 + k * 6);
    g.addColorStop(0, `rgba(${col},0.9)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; circle(9, by - 22, 16);
  }
  ctx.restore();
}

function drawHeroWeapon(ang, by) {
  const E = player.equip, w = E.weapon, kind = w ? (BASE_BY_NAME[w.base] || {}).kind : null;
  const glove = E.gloves ? (E.gloves.base === 'Panzerhandschuhe' ? '#9aa2aa' : '#5a3d22') : '#d9b08a';
  ctx.save(); ctx.translate(4, by - 19); ctx.rotate(ang);
  // Unterarm und Hand
  ctx.strokeStyle = '#4a3828'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(1, 0); ctx.stroke();
  ctx.fillStyle = glove; circle(2, 0, 2);
  if (kind === 'axe') {
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-3, -1.2, 24, 2.4);
    ctx.fillStyle = '#b8bec4'; ctx.beginPath(); ctx.moveTo(16, -1); ctx.quadraticCurveTo(20, -11, 26, -8); ctx.quadraticCurveTo(24, -3, 23, 1.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(22, -8, 1, 6);
  } else if (kind === 'staff' || kind === 'wand') {
    const L = kind === 'staff' ? 28 : 18, oc = kind === 'staff' ? '127,212,255' : '192,122,255';
    ctx.fillStyle = '#5b3d22'; ctx.fillRect(-6, -1.2, L, 2.4);
    ctx.fillStyle = '#c9a440'; ctx.fillRect(L - 9, -2, 2, 4);
    const g = ctx.createRadialGradient(L - 5, 0, 0, L - 5, 0, 7); g.addColorStop(0, `rgba(${oc},1)`); g.addColorStop(1, `rgba(${oc},0)`);
    ctx.fillStyle = g; circle(L - 5, 0, 7); ctx.fillStyle = '#fff'; circle(L - 5, 0, 1.6);
  } else if (kind === 'dagger') {
    ctx.fillStyle = '#4a3020'; ctx.fillRect(-1, -1.2, 5, 2.4);
    ctx.fillStyle = '#a08040'; ctx.fillRect(3.5, -2.6, 1.6, 5.2);
    ctx.fillStyle = '#dfe4ea'; ctx.beginPath(); ctx.moveTo(5, -1.8); ctx.lineTo(15, 0); ctx.lineTo(5, 1.8); ctx.closePath(); ctx.fill();
  } else if (kind === 'sword') {
    ctx.fillStyle = '#4a3020'; ctx.fillRect(-2, -1.2, 5, 2.4);
    ctx.fillStyle = '#c9a440'; ctx.fillRect(3, -4.5, 2.5, 9); circle(-2.5, 0, 1.6);
    ctx.fillStyle = '#dfe4ea'; ctx.beginPath(); ctx.moveTo(5.5, -1.7); ctx.lineTo(22, -1.3); ctx.lineTo(25.5, 0); ctx.lineTo(22, 1.3); ctx.lineTo(5.5, 1.7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(80,90,100,0.6)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(21, 0); ctx.stroke();
  }
  ctx.restore();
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
  shadow(gx, gy, 5, 2.5, 0.25);
  if (p.kind === 'fire') {
    const g = ctx.createRadialGradient(gx, sy, 0, gx, sy, 11);
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.4, 'rgba(255,140,40,0.9)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; circle(gx, sy, 11);
  } else if (p.kind === 'orb') {
    const g = ctx.createRadialGradient(gx, sy, 0, gx, sy, 10);
    g.addColorStop(0, 'rgba(255,210,255,1)'); g.addColorStop(0.45, 'rgba(200,70,230,0.9)'); g.addColorStop(1, 'rgba(120,0,160,0)');
    ctx.fillStyle = g; circle(gx, sy, 10);
  } else {
    const ex = isoX(p.vx, p.vy), ey = isoY(p.vx, p.vy), l = Math.hypot(ex, ey) || 1, dx = ex / l * 11, dy = ey / l * 11;
    ctx.strokeStyle = '#cbbf9c'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(gx - dx, sy - dy); ctx.lineTo(gx, sy); ctx.stroke();
    ctx.fillStyle = '#e8e8e8'; circle(gx, sy, 1.6);
  }
}
