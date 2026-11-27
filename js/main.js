'use strict';
// ===== Spielablauf: Zustände, Tiefen, Erfahrung, Speichern, Spielschleife =====

const GAME_VERSION = '0.4.0';
const SLOT_COUNT = 3;
const slotKey = n => 'aschenreich-slot-' + n;
// Alter Einzel-Spielstand (bis 0.2.0) wird zu Spielstand 1
(function migrate() {
  try {
    const old = localStorage.getItem('aschenreich-save-v1');
    if (old && !localStorage.getItem(slotKey(1))) {
      const d = JSON.parse(old); d.v = 2; d.cls = 'ritter'; d.bar = CLASSES.ritter.bar.slice(); d.known = d.bar.slice();
      for (const k in d.equip) { const it = d.equip[k]; if (it && it.slot === 'weapon' && !CLASSES.ritter.weapons.includes((BASE_BY_NAME[it.base] || {}).kind)) { d.inv[d.inv.indexOf(null)] = it; d.equip[k] = null; } }
      localStorage.setItem(slotKey(1), JSON.stringify(d));
    }
    if (old) localStorage.removeItem('aschenreich-save-v1');
  } catch (e) { /* egal */ }
})();

function xpNeed(l) { return Math.round(90 * Math.pow(l, 1.75)); }

const game = {
  state: 'title', paused: false, time: 0, god: false,
  hoverEnemy: null, hoverItem: null, hoverPortal: false,
  portalOpen: true, hideNormal: false, fade: 0, deathT: 0, saveT: 0,
  embers: [], slot: 1, menu: 'main', pickSlot: 1, pickCls: 'ritter',

  // ----- Start -----
  newGame(cls = 'ritter', slot = 1) {
    this.slot = slot;
    resetPlayer(cls);
    Passives.alloc = new Set([0]);
    const C = CLASSES[cls];
    player.equip.weapon = baseItem(BASE_BY_NAME[C.start[0]], 1);
    player.equip.body = baseItem(BASE_BY_NAME[C.start[1]], 1);
    recalc(); player.life = player.st.maxLife; player.mana = player.st.maxMana;
    this.enterDepth(1);
    this.state = 'play'; this.paused = false;
    UI.helpOpen = true;
    this.save();
  },
  continueGame(slot) {
    if (!this.load(slot)) return;
    this.state = 'play'; this.paused = false;
  },
  deleteSlot(n) { try { localStorage.removeItem(slotKey(n)); } catch (e) { /* egal */ } },
  toTitle() { this.save(); this.paused = false; this.state = 'title'; this.menu = 'slots'; UI.closeAll(); },

  enterDepth(d) {
    Level.generate(d);
    enemies.length = 0; projs.length = 0; ground.length = 0; zones.length = 0; FX.clear();
    player.x = Level.start.x; player.y = Level.start.y; player.path = []; player.action = null; player.z = 0;
    player.targetEnemy = null; player.targetItem = null;
    for (const r of Level.rooms) {
      if (r === Level.startRoom) continue;
      const packs = randi(1, r.w * r.h > 60 ? 3 : 2);
      for (let k = 0; k < packs; k++) spawnPack(r, d);
    }
    this.portalOpen = true;
    if (d % 3 === 0) { // Wächter
      const b = makeEnemy('boss', Level.exit.x + 1.5, Level.exit.y + 1.5, 0, d);
      if (Level.blocked(b.x, b.y, b.r)) { b.x = Level.exit.x; b.y = Level.exit.y; }
      enemies.push(b);
      this.portalOpen = false;
    }
    Level.reveal(player.x, player.y);
    camSnap(player.x, player.y);
    this.fade = 1;
    UI.msg(`Tiefe ${d}: ${Level.name}`, '#e8d6a8');
  },

  nextDepth() {
    Sfx.play('portal');
    this.enterDepth(Level.depth + 1);
    this.save();
  },

  gainXP(n) {
    const p = player;
    p.xp += n;
    while (p.xp >= xpNeed(p.level)) {
      p.xp -= xpNeed(p.level); p.level++;
      recalc(); p.life = p.st.maxLife; p.mana = p.st.maxMana;
      Sfx.play('level');
      UI.msg(`Stufe ${p.level} erreicht! +1 Passivpunkt (P)`, '#ffe070');
      FX.burst(p.x, p.y, 10, 40, '#ffd860', 3, { up: 1.5 });
      this.save();
    }
  },

  onDeath() { this.deathT = 0; Sfx.play('die'); },
  respawn() {
    const p = player;
    p.xp = Math.max(0, p.xp - Math.round(xpNeed(p.level) * 0.1));
    p.dead = false; p.form = null; p.buffs = {}; recalc(); p.life = p.st.maxLife; p.mana = p.st.maxMana;
    for (const f of p.flasks) { f.charges = f.max; f.active = 0; }
    this.enterDepth(Level.depth);
    this.save();
  },
  onBossDead() {
    this.portalOpen = true;
    UI.msg('Der Wächter ist gefallen. Das Portal ist offen!', '#ffb060');
  },

  // ----- Speichern -----
  save() {
    if (this.state !== 'play' && this.state !== 'title') return;
    if (!player.st || !player.st.maxLife) return;
    const p = player;
    const data = { v: 2, cls: p.cls, bar: p.bar, known: p.known, level: p.level, xp: p.xp, depth: Level.depth, equip: p.equip, inv: p.inv, passives: [...Passives.alloc], flasks: p.flasks.map(f => f.charges), hideNormal: this.hideNormal };
    try { localStorage.setItem(slotKey(this.slot), JSON.stringify(data)); } catch (e) { /* voll oder gesperrt */ }
  },
  savedInfo(n) { try { const d = JSON.parse(localStorage.getItem(slotKey(n))); return d && d.v === 2 && CLASSES[d.cls] ? d : null; } catch (e) { return null; } },
  load(n) {
    const d = this.savedInfo(n); if (!d) return false;
    this.slot = n;
    resetPlayer(d.cls);
    const p = player;
    p.bar = d.bar || p.bar; p.known = d.known || p.known;
    p.level = d.level; p.xp = d.xp; p.equip = Object.assign(p.equip, d.equip); p.inv = d.inv;
    while (p.inv.length < 50) p.inv.push(null);
    Passives.alloc = new Set(d.passives.filter(id => id < Passives.nodes.length)); Passives.alloc.add(0);
    p.flasks.forEach((f, i) => { f.charges = d.flasks[i] ?? f.max; });
    this.hideNormal = !!d.hideNormal;
    let maxId = 0;
    for (const it of [...Object.values(p.equip), ...p.inv]) if (it) maxId = Math.max(maxId, it.id);
    ITEM_ID = maxId + 1;
    recalc(); p.life = p.st.maxLife; p.mana = p.st.maxMana;
    this.enterDepth(d.depth);
    return true;
  },

  // ----- Aktualisieren -----
  update(dt) {
    this.time += dt;
    if (this.state === 'title' && UI.helpOpen) { if (Input.leftPressed) UI.helpOpen = false; Input.leftPressed = false; }
    if (UI.buttons.length && UI.clickButtons()) Input.leftPressed = false;
    this.updateMusic();
    if (this.state === 'title') { this.updateEmbers(dt); return; }
    UI.update();
    if (this.paused || UI.helpOpen || UI.optionsOpen) return;
    if (player.dead) { this.deathT += dt; return; }
    if (UI.treeOpen) return;

    this.findHovers();
    playerUpdate(dt);
    for (const e of enemies) updateEnemy(e, dt);
    separate();
    updateProjs(dt);
    updateZones(dt);
    FX.update(dt);
    for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive && enemies[i].deathT > 1.5) enemies.splice(i, 1);
    for (const g of ground) g.t += dt;
    Level.reveal(player.x, player.y);
    camUpdate(dt, player.x, player.y);
    if (this.portalOpen && !player.dead && dist(player.x, player.y, Level.exit.x, Level.exit.y) < 0.7) this.nextDepth();
    this.saveT += dt;
    if (this.saveT > 15) { this.saveT = 0; this.save(); }
  },

  // Musik: Menü, Umgebung der Tiefe oder Boss, sobald der Wächter erwacht
  updateMusic() {
    if (!Music.ac) return;
    let want = 'menu';
    if (this.state === 'play') {
      const boss = enemies.find(e => e.T.boss && e.alive && e.state !== 'idle');
      want = boss ? 'boss' : THEME_MUSIC[Math.floor((Level.depth - 1) / 3) % THEME_MUSIC.length];
    }
    if (Music.cur !== want) Music.play(want);
    Music.setDuck(this.state === 'play' && (this.paused || UI.optionsOpen || UI.treeOpen || player.dead) ? 0.45 : 1);
  },

  findHovers() {
    this.hoverEnemy = null; this.hoverPortal = false;
    if (UI.capture) return;
    let best = 1e9;
    for (const e of enemies) {
      if (!e.alive || !this.visible(e.x, e.y)) continue;
      const p = worldToScreen(e.x, e.y), h = e.T.h * e.scale * ZOOM, w = Math.max(14, e.r * 45) * e.scale * ZOOM * 0.7;
      if (Input.mx < p.x - w || Input.mx > p.x + w || Input.my < p.y - h || Input.my > p.y + 8 * ZOOM) continue;
      const d = Math.hypot(Input.mx - p.x, Input.my - (p.y - h / 2));
      if (d < best) { best = d; this.hoverEnemy = e; }
    }
    if (!this.hoverItem && !this.hoverEnemy) {
      const p = worldToScreen(Level.exit.x, Level.exit.y);
      if (Math.abs(Input.mx - p.x) < 20 * ZOOM && Input.my < p.y + 6 && Input.my > p.y - 56 * ZOOM) this.hoverPortal = true;
    }
  },

  updateEmbers(dt) {
    if (this.embers.length < 90) this.embers.push({ x: Math.random() * VW, y: VH + 5, vy: rand(20, 60), vx: rand(-10, 10), a: rand(0.3, 0.9), h: Math.random() });
    for (const e of this.embers) { e.y -= e.vy * dt; e.x += e.vx * dt + Math.sin(this.time + e.h * 10) * 0.3; e.a -= dt * 0.08; }
    this.embers = this.embers.filter(e => e.a > 0 && e.y > -10);
  },

  // ----- Zeichnen -----
  render(dt) {
    UI.buttons.length = 0;
    setUITransform();
    ctx.fillStyle = C_DARK; ctx.fillRect(0, 0, VW, VH);
    if (this.state === 'title') { UI.drawTitle(); drawCursor(); return; }

    lowCtx.setTransform(1, 0, 0, 1, 0, 0); lowCtx.fillStyle = C_DARK; lowCtx.fillRect(0, 0, LW, LH);
    setWorldTransform();
    Level.drawFloor();
    this.drawPortalBase();
    for (const g of ground) this.drawGroundItem(g);
    drawZones();
    FX.drawGround();
    const list = [];
    Level.collectWalls(list, player.x, player.y);
    for (const e of enemies) if (this.visible(e.x, e.y)) list.push({ d: e.x + e.y, f: () => { drawEnemy(e); drawStatus(e); } });
    list.push({ d: player.x + player.y, f: drawHero });
    for (const p of projs) list.push({ d: p.x + p.y, f: () => drawProj(p) });
    list.push({ d: Level.exit.x + Level.exit.y, f: () => this.drawPortal() });
    list.sort((a, b) => a.d - b.d);
    for (const o of list) o.f();
    FX.drawParticles();
    FX.drawTop();
    drawZonesTop();

    // Licht
    Light.add(player.x, player.y, 340, 1);
    for (const t of Level.torches) {
      const fl = 1 + Math.sin(this.time * 9 + t.phase) * 0.06;
      Light.add(t.x, t.y, 190 * fl, 0.85); Light.glow(t.x, t.y, 30, 30 * fl, 'rgba(255,130,40,0.35)');
    }
    if (this.portalOpen) { Light.add(Level.exit.x, Level.exit.y, 220, 0.9); Light.glow(Level.exit.x, Level.exit.y, 30, 50, 'rgba(70,140,255,0.3)'); }
    const PROJ_GLOW = { fire: 'rgba(255,120,30,0.5)', wave: 'rgba(255,110,30,0.55)', orb: 'rgba(200,60,255,0.45)', arcane: 'rgba(170,120,255,0.45)', ice: 'rgba(150,210,255,0.4)', poison: 'rgba(120,220,80,0.35)', tornado: 'rgba(180,230,210,0.25)' };
    for (const p of projs) if (PROJ_GLOW[p.kind]) { Light.add(p.x, p.y, 130, 0.8); Light.glow(p.x, p.y, p.zh, 26, PROJ_GLOW[p.kind]); }
    for (const z of zones) if (z.t >= z.delay && (z.kind === 'burn' || z.kind === 'lava' || z.kind === 'moon' || z.kind === 'meteor')) { Light.add(z.x, z.y, 160, 0.8); Light.glow(z.x, z.y, 6, 40, z.kind === 'moon' ? 'rgba(180,200,255,0.3)' : 'rgba(255,110,30,0.3)'); }
    if (player.cls === 'ritter' && !player.form) Light.glow(player.x, player.y, 26, 26, 'rgba(255,110,30,0.28)');
    if (player.buffs.phoenix) Light.glow(player.x, player.y, 10, 60, 'rgba(255,120,30,0.3)');
    for (const f of FX.fx) {
      if (f.type === 'explo') Light.add(f.x, f.y, 260 * (1 - f.t / f.dur), 1);
      if (f.type === 'nova') Light.add(f.x, f.y, 280 * (1 - f.t / f.dur), 0.8);
      if (f.type === 'bolt') for (const s of f.segs) Light.add(s[2], s[3], 150, 0.8);
    }
    for (const g of ground) if (g.item.rarity >= 2) Light.add(g.x, g.y, 70, 0.6);
    if (player.form) Light.add(player.x, player.y, 120, 0.6);
    Light.render(0.78);
    presentLow();

    setUITransform();
    FX.drawTexts();
    UI.drawEnemyBars();
    if (this.hoverPortal) {
      const p = worldToScreen(Level.exit.x, Level.exit.y, 70);
      text(this.portalOpen ? `Abstieg in Tiefe ${Level.depth + 1}` : 'Versiegelt – besiege den Wächter', p.x, p.y, { size: 15, color: this.portalOpen ? '#9ad0ff' : '#d08050', align: 'center', bold: true });
    }
    UI.drawLabels();
    UI.drawMinimap();
    UI.drawHud();
    if (UI.invOpen) UI.drawInventory();
    if (UI.charOpen) UI.drawChar();
    if (UI.skillsOpen) UI.drawSkills();
    if (UI.hoverInv) UI.itemTooltip(UI.hoverInv.item, UI.hoverInv.equipped);
    if (UI.treeOpen) Passives.draw();
    UI.drawMessages(dt);
    if (UI.helpOpen) UI.drawHelp();
    if (player.dead && this.deathT > 0.8) UI.drawDeath();
    if (this.paused) UI.drawPause();
    if (UI.optionsOpen) { UI.buttons.length = 0; UI.drawOptions(); }
    if (this.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${this.fade})`; ctx.fillRect(0, 0, VW, VH); this.fade = Math.max(0, this.fade - dt * 1.5); }
    drawCursor();
  },

  // Gegner nur im Lichtkreis und auf erkundetem Boden zeigen
  visible(x, y) { return dist(x, y, player.x, player.y) < 11 && Level.seen[Level.idx(Math.floor(x), Math.floor(y))]; },

  drawPortalBase() {
    const x = isoX(Level.exit.x, Level.exit.y), y = isoY(Level.exit.x, Level.exit.y);
    ctx.strokeStyle = this.portalOpen ? 'rgba(120,180,255,0.6)' : 'rgba(120,90,60,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, 30, 15, 0, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + (this.portalOpen ? this.time * 0.5 : 0);
      ctx.fillStyle = this.portalOpen ? '#8ac8ff' : '#6a5038';
      ctx.fillRect(x + Math.cos(a) * 30 - 2, y + Math.sin(a) * 15 - 2, 4, 4);
    }
  },
  drawPortal() {
    const x = isoX(Level.exit.x, Level.exit.y), y = isoY(Level.exit.x, Level.exit.y) - 30;
    // Steinbogen
    ctx.fillStyle = '#3a342e';
    ctx.fillRect(x - 22, y - 26, 6, 56); ctx.fillRect(x + 16, y - 26, 6, 56);
    ctx.beginPath(); ctx.ellipse(x, y - 26, 22, 10, 0, Math.PI, 0); ctx.lineTo(x + 16, y - 26); ctx.ellipse(x, y - 26, 16, 6, 0, 0, Math.PI, true); ctx.closePath(); ctx.fill();
    if (!this.portalOpen) return;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 26);
    g.addColorStop(0, 'rgba(230,245,255,0.95)'); g.addColorStop(0.5, 'rgba(70,140,255,0.75)'); g.addColorStop(1, 'rgba(20,40,160,0.1)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 2, 15, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,230,255,0.7)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const a = this.time * 3 + k * 2.1; ctx.beginPath(); ctx.ellipse(x, y + 2, 11 - k * 3, 22 - k * 6, 0, a, a + 2); ctx.stroke(); }
  },
  drawGroundItem(g) {
    const x = isoX(g.x, g.y), y = isoY(g.x, g.y), it = g.item, k = Math.min(1, g.t * 3);
    const hop = Math.sin(k * Math.PI) * 18;
    if (it.rarity >= 2) { // Lichtstrahl
      const col = it.rarity === 4 ? '46,216,195' : it.rarity === 3 ? '255,140,50' : '255,240,120';
      const gr = ctx.createLinearGradient(0, y - 120, 0, y);
      gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},0.35)`);
      ctx.fillStyle = gr; ctx.fillRect(x - 4, y - 120, 8, 120);
    }
    shadow(x, y, 9, 4.5, 0.3);
    ctx.save(); ctx.translate(x, y - 6 - hop); ctx.scale(1, 0.75);
    drawItemIcon(it, 0, 0, 18);
    ctx.restore();
  },
};

// ----- Gegnergruppen -----
function randomFloorIn(r) {
  for (let k = 0; k < 30; k++) {
    const x = r.x + 1 + Math.random() * (r.w - 2), y = r.y + 1 + Math.random() * (r.h - 2);
    if (!Level.blocked(x, y, 0.4)) return { x, y };
  }
  return { x: r.cx + 0.5, y: r.cy + 0.5 };
}
function findSpot(cx, cy, rad, r = 0.35) {
  for (let k = 0; k < 14; k++) {
    const x = cx + rand(-rad, rad), y = cy + rand(-rad, rad);
    if (!Level.blocked(x, y, r)) return { x, y };
  }
  return null;
}
function spawnPack(room, d) {
  const t = weighted([{ w: 34, t: 'ghul' }, { w: 20, t: 'schuetze' }, { w: 18, t: 'brut' }, { w: d < 2 ? 3 : 7 + d, t: 'koloss' }]).t;
  const size = { ghul: randi(3, 6), schuetze: randi(2, 4), brut: randi(5, 9), koloss: 1 }[t];
  const roll = Math.random(), magic = roll < 0.14 + d * 0.01, rare = !magic && roll < 0.24 + d * 0.015;
  const c = randomFloorIn(room);
  const members = new Array(size).fill(t);
  if (t === 'koloss') members.push('ghul', 'ghul');
  members.forEach((type, i) => {
    const pos = findSpot(c.x, c.y, 1.8, ENEMY_TYPES[type].r);
    if (!pos) return;
    const rarity = rare && i === 0 ? 2 : magic && type === t ? 1 : 0;
    enemies.push(makeEnemy(type, pos.x, pos.y, rarity, d));
  });
}

// ----- Start -----
Passives.build();
resize();
Light.resize();
resetPlayer();
Level.generate(1);
window.addEventListener('beforeunload', () => { if (game.state === 'play') game.save(); });

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  try {
    game.update(dt);
    game.render(dt);
  } catch (err) { console.error(err); }
  endFrameInput();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
