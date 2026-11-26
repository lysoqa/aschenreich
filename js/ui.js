'use strict';
// ===== Oberfläche: HUD, Inventar, Werte, Karte, Hilfe, Tooltips, Menüs =====

const INV_W = 380, INV_H = 500, CELL = 34, INV_COLS = 10, INV_ROWS = 5;
const EQUIP_SLOTS = {
  weapon: [22, 60, 72, 140, 'Waffe'], helm: [154, 52, 72, 72, 'Helm'], amulet: [246, 82, 44, 44, 'Amulett'],
  body: [144, 134, 92, 124, 'Rüstung'], ring1: [96, 160, 40, 40, 'Ring'], ring2: [246, 160, 44, 44, 'Ring'],
  gloves: [22, 214, 72, 72, 'Handschuhe'], boots: [286, 214, 72, 72, 'Stiefel'],
};
const SLOT_OF = { weapon: ['weapon'], helm: ['helm'], body: ['body'], gloves: ['gloves'], boots: ['boots'], ring: ['ring1', 'ring2'], amulet: ['amulet'] };

const UI = {
  invOpen: false, charOpen: false, treeOpen: false, helpOpen: false, mapBig: false,
  capture: false, buttons: [], hoverInv: null, msgs: [],

  msg(t, col = '#ffe9a8') { this.msgs.push({ t, col, time: 3.5 }); },

  invOrigin() { return { x: VW - INV_W - 10, y: Math.max(10, Math.min(60, (VH - 150 - INV_H) / 2)) }; },
  gridRect(i) { const o = this.invOrigin(); return [o.x + 20 + (i % INV_COLS) * CELL, o.y + 310 + Math.floor(i / INV_COLS) * CELL, CELL - 2, CELL - 2]; },
  slotRect(k) { const o = this.invOrigin(), s = EQUIP_SLOTS[k]; return [o.x + s[0], o.y + s[1], s[2], s[3]]; },
  inRect(r) { return Input.mx >= r[0] && Input.mx < r[0] + r[2] && Input.my >= r[1] && Input.my < r[1] + r[3]; },

  update() {
    const P = Input.pressed;
    if (P.escape) {
      if (this.treeOpen || this.invOpen || this.charOpen || this.helpOpen || this.mapBig) { this.treeOpen = this.invOpen = this.charOpen = this.helpOpen = this.mapBig = false; }
      else game.paused = !game.paused;
    }
    if (!game.paused) {
      if (P.i) this.invOpen = !this.invOpen;
      if (P.c) this.charOpen = !this.charOpen;
      if (P.p) this.treeOpen = !this.treeOpen;
      if (P.h) this.helpOpen = !this.helpOpen;
      if (P.tab) this.mapBig = !this.mapBig;
      if (P.z) { game.hideNormal = !game.hideNormal; this.msg(game.hideNormal ? 'Normale Gegenstände ausgeblendet (Z)' : 'Alle Gegenstände sichtbar (Z)', '#ccc'); }
    }
    const o = this.invOrigin();
    this.capture = game.paused || this.treeOpen || this.helpOpen ||
      (this.invOpen && Input.mx >= o.x && Input.my >= o.y && Input.my <= o.y + INV_H) ||
      (this.charOpen && Input.mx <= 300 && Input.my <= 470) || this.overHud();
    if (this.helpOpen && Input.leftPressed) this.helpOpen = false;
    this.hoverInv = null;
    if (this.treeOpen) { Passives.update(); return; }
    if (this.invOpen) this.updateInventory();
  },

  overHud() { // Fertigkeitsleiste unten
    const bx = VW / 2 - 140, by = VH - 72;
    return Input.mx >= bx && Input.mx <= bx + 280 && Input.my >= by;
  },

  updateInventory() {
    const p = player;
    for (const k in EQUIP_SLOTS) if (this.inRect(this.slotRect(k)) && p.equip[k]) {
      this.hoverInv = { item: p.equip[k], equipped: true };
      if (Input.leftPressed) {
        const i = p.inv.indexOf(null);
        if (i < 0) { this.msg('Inventar voll', '#f88'); return; }
        p.inv[i] = p.equip[k]; p.equip[k] = null; recalc(); Sfx.play('drop');
      }
    }
    for (let i = 0; i < p.inv.length; i++) {
      const it = p.inv[i];
      if (!it || !this.inRect(this.gridRect(i))) continue;
      this.hoverInv = { item: it, equipped: false };
      if (Input.leftPressed && Input.ctrl) { p.inv[i] = null; this.msg(`${it.name} zerstört`, '#c88'); Sfx.play('drop'); }
      else if (Input.leftPressed) { this.equip(i); }
    }
  },

  equip(i) {
    const p = player, it = p.inv[i], slots = SLOT_OF[it.slot];
    const slot = slots.find(s => !p.equip[s]) || slots[0];
    p.inv[i] = p.equip[slot]; p.equip[slot] = it;
    recalc(); Sfx.play('pickup');
  },

  // ----- Tooltip -----
  tooltip(lines, x, y, header) {
    const pad = 10, lh = l => l.sep ? 9 : (l.size || 14) + 6;
    let w = 0, h = pad * 2;
    for (const l of lines) { if (!l.sep) w = Math.max(w, textW(l.t, l.size || 14, l.bold, l.italic)); h += lh(l); }
    if (header) h += 20;
    w = Math.max(w + pad * 2, 200);
    x = Math.min(x, VW - w - 6); y = Math.min(y, VH - h - 6); x = Math.max(6, x); y = Math.max(6, y);
    const border = lines[0] && lines[0].c || '#888';
    ctx.fillStyle = 'rgba(10,8,7,0.96)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = border; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    let cy = y + pad;
    if (header) { text(header, x + w / 2, cy + 12, { size: 12, color: '#999', align: 'center' }); cy += 20; }
    for (const l of lines) {
      if (l.sep) { ctx.fillStyle = 'rgba(160,140,100,0.35)'; ctx.fillRect(x + 12, cy + 4, w - 24, 1); cy += 9; continue; }
      text(l.t, x + w / 2, cy + (l.size || 14), { size: l.size || 14, color: l.c, align: 'center', bold: l.bold, italic: l.italic });
      cy += lh(l);
    }
    return { w, h, x, y };
  },

  itemTooltip(it, equipped) {
    const L = itemLines(it);
    if (!equipped && this.invOpen) L.push({ sep: true }, { t: 'Klick: anlegen   ·   Strg+Klick: zerstören', c: '#777', size: 12 });
    const box = this.tooltip(L, Input.mx + 18, Input.my + 12);
    if (!equipped) { // Vergleich mit Angelegtem
      const cur = SLOT_OF[it.slot].map(s => player.equip[s]).find(Boolean);
      if (cur) {
        const L2 = itemLines(cur);
        const w2 = 210;
        let x2 = box.x - w2 - 30; if (x2 < 6) x2 = box.x + box.w + 8;
        this.tooltip(L2, x2, box.y, 'Angelegt');
      }
    }
  },

  // ----- HUD -----
  drawHud() {
    const p = player, st = p.st;
    // Erfahrungsleiste
    const need = xpNeed(p.level), xw = Math.min(560, VW - 360), xx = VW / 2 - xw / 2, xy = VH - 10;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(xx, xy, xw, 6);
    ctx.fillStyle = '#c9a440'; ctx.fillRect(xx, xy, xw * Math.min(1, p.xp / need), 6);
    ctx.strokeStyle = '#4a3a20'; ctx.strokeRect(xx + 0.5, xy + 0.5, xw - 1, 5);
    // Kugeln
    this.globe(78, VH - 78, 62, p.life / st.maxLife, ['#ff5040', '#8a0d0d', '#3a0505'], `${Math.ceil(p.life)} / ${st.maxLife}`, 'Leben');
    this.globe(VW - 78, VH - 78, 62, p.mana / st.maxMana, ['#5a8aff', '#152a8a', '#060c3a'], `${Math.floor(p.mana)} / ${st.maxMana}`, 'Mana');
    // Fläschchen
    p.flasks.forEach((f, i) => this.flask(160 + i * 40, VH - 64, f, String(i + 1)));
    // Fertigkeiten
    const bx = VW / 2 - (SKILL_ORDER.length * 54) / 2;
    SKILL_ORDER.forEach((id, i) => this.skillSlot(bx + i * 54, VH - 68, id));
    text(`Stufe ${p.level}`, xx - 8, xy + 6, { size: 13, color: '#c9a440', align: 'right' });
    const pts = Passives.points();
    if (pts > 0) {
      const a = 0.6 + Math.sin(game.time * 4) * 0.4;
      ctx.globalAlpha = a;
      text(`+${pts} Passivpunkt${pts > 1 ? 'e' : ''} (P)`, VW / 2, VH - 80, { size: 15, color: '#ffe070', align: 'center', bold: true });
      ctx.globalAlpha = 1;
    }
    // Gebiet oben links
    text(`Tiefe ${Level.depth}`, 16, 26, { size: 18, color: '#e8d6a8', bold: true });
    text(Level.name, 16, 46, { size: 14, color: '#b8a888' });
    const left = enemies.filter(e => e.alive).length;
    text(`Verbleibende Monster: ${left}`, 16, 66, { size: 12, color: '#8a8070' });
    if (!game.portalOpen) text('Besiege den Wächter, um das Portal zu öffnen', 16, 84, { size: 12, color: '#d08050' });
    text('H: Hilfe', 16, VH - 160, { size: 12, color: '#6a6050' });
    // Rote Ränder bei wenig Leben
    if (p.life / st.maxLife < 0.3 || p.hitFlash > 0) {
      const a = p.hitFlash > 0 ? p.hitFlash * 1.6 : (0.3 - p.life / st.maxLife) * 1.5;
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VH * 0.85);
      g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, `rgba(140,0,0,${Math.min(0.6, a)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
  },

  globe(x, y, r, ratio, cols, label, name) {
    ratio = clamp(ratio, 0, 1);
    ctx.fillStyle = '#0a0806'; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = cols[2]; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    const top = y + r - ratio * r * 2;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r * 1.2);
    g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - r, y + r);
    for (let k = 0; k <= 20; k++) ctx.lineTo(x - r + k * r / 10, top + Math.sin(game.time * 3 + k * 0.7) * 2);
    ctx.lineTo(x + r, y + r); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.45, r * 0.45, r * 0.25, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6a5530'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.stroke();
    if (Math.hypot(Input.mx - x, Input.my - y) < r) text(label, x, y + 5, { size: 14, color: '#fff', align: 'center', bold: true });
    else text(label, x, y + r + 2 - 8, { size: 11, color: '#ddd', align: 'center' });
  },

  flask(x, y, f, key) {
    const w = 26, h = 46, ratio = f.charges / f.max;
    ctx.fillStyle = '#0a0806'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = f.kind === 'life' ? '#3a0808' : '#08103a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = f.kind === 'life' ? '#c02020' : '#2a50d0'; ctx.fillRect(x, y + h * (1 - ratio), w, h * ratio);
    if (f.active > 0) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, w, h); }
    ctx.strokeStyle = f.charges >= f.use ? '#8a7040' : '#3a3020'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    text(key, x + w / 2, y + h + 14, { size: 12, color: '#bbb', align: 'center' });
  },

  skillSlot(x, y, id) {
    const s = SKILLS[id], cd = player.cds[id] || 0, s48 = 48;
    ctx.fillStyle = '#0a0806'; ctx.fillRect(x - 2, y - 2, s48 + 4, s48 + 4);
    ctx.fillStyle = '#1c1712'; ctx.fillRect(x, y, s48, s48);
    drawSkillIcon(id, x + 24, y + 24);
    if (cd > 0) { ctx.fillStyle = 'rgba(0,0,0,0.65)'; const k = cd / (s.cd * (1 - player.st.cdr / 100)); ctx.fillRect(x, y + s48 * (1 - k), s48, s48 * k); text(cd.toFixed(1).replace('.', ','), x + 24, y + 30, { size: 14, color: '#fff', align: 'center', bold: true }); }
    if (player.mana < s.mana) { ctx.fillStyle = 'rgba(20,40,140,0.5)'; ctx.fillRect(x, y, s48, s48); }
    ctx.strokeStyle = '#6a5530'; ctx.lineWidth = 2; ctx.strokeRect(x, y, s48, s48);
    text(s.key, x + 3, y + 12, { size: 11, color: '#e8d6a8', bold: true });
    if (Input.mx >= x && Input.mx < x + s48 && Input.my >= y && Input.my < y + s48) {
      const L = [{ t: s.name, c: '#e8d6a8', size: 16, bold: true }, { t: s.type === 'attack' ? 'Angriff' : 'Zauber', c: '#888' }, { sep: true }, { t: s.desc, c: '#ccc' }];
      if (s.mana) L.push({ t: `Manakosten: ${s.mana}`, c: '#8af' });
      if (s.cd) L.push({ t: `Abklingzeit: ${String(s.cd).replace('.', ',')} s`, c: '#aaa' });
      if (s.base) { const a = Math.round(s.base[0] * player.st.spellMult), b = Math.round(s.base[1] * player.st.spellMult); L.push({ t: `Schaden: ${a}–${b}`, c: '#ccc' }); }
      if (s.mult) L.push({ t: `${Math.round(s.mult * 100)}% des Waffenschadens`, c: '#ccc' });
      this.tooltip(L, x - 60, y - 190);
    }
  },

  // ----- Inventar -----
  drawInventory() {
    const o = this.invOrigin(), p = player;
    ctx.fillStyle = 'rgba(14,11,9,0.96)'; ctx.fillRect(o.x, o.y, INV_W, INV_H);
    ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = 2; ctx.strokeRect(o.x, o.y, INV_W, INV_H);
    text('Inventar', o.x + INV_W / 2, o.y + 30, { size: 20, color: '#e8d6a8', align: 'center', bold: true });
    for (const k in EQUIP_SLOTS) {
      const r = this.slotRect(k), it = p.equip[k];
      ctx.fillStyle = it ? this.rarityBg(it) : '#18140f'; ctx.fillRect(...r);
      ctx.strokeStyle = this.inRect(r) ? '#c9a440' : '#4a3d28'; ctx.lineWidth = 1; ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      if (it) drawItemIcon(it, r[0] + r[2] / 2, r[1] + r[3] / 2, Math.min(r[2], r[3]) * 0.8);
      else text(EQUIP_SLOTS[k][4], r[0] + r[2] / 2, r[1] + r[3] / 2 + 4, { size: 10, color: '#4a4030', align: 'center', shadow: false });
    }
    for (let i = 0; i < p.inv.length; i++) {
      const r = this.gridRect(i), it = p.inv[i];
      ctx.fillStyle = it ? this.rarityBg(it) : '#18140f'; ctx.fillRect(...r);
      ctx.strokeStyle = this.inRect(r) && it ? '#c9a440' : '#2e261a'; ctx.lineWidth = 1; ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      if (it) drawItemIcon(it, r[0] + r[2] / 2, r[1] + r[3] / 2, 26);
    }
    text('Klick: anlegen/ablegen · Strg+Klick: zerstören · I: schließen', o.x + INV_W / 2, o.y + INV_H - 12, { size: 11, color: '#6a6050', align: 'center' });
  },
  rarityBg(it) { return ['#1e1b18', '#18183a', '#33301a', '#3a2412'][it.rarity]; },

  // ----- Werte -----
  drawChar() {
    const st = player.st, x = 10, y = 10, w = 290, h = 460;
    ctx.fillStyle = 'rgba(14,11,9,0.96)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    text('Charakter', x + w / 2, y + 30, { size: 20, color: '#e8d6a8', align: 'center', bold: true });
    const dr = Math.round(Math.min(0.75, st.armour / (st.armour + 10 * 10 * Math.pow(1.15, Level.depth - 1))) * 100);
    const rows = [
      ['Stufe', player.level], ['Erfahrung', `${player.xp} / ${xpNeed(player.level)}`], null,
      ['Leben', st.maxLife], ['Mana', st.maxMana], ['Lebensregeneration', `${st.lifeRegen.toFixed(1).replace('.', ',')} /s`], ['Manaregeneration', `${st.manaRegen.toFixed(1).replace('.', ',')} /s`], null,
      ['Rüstung', `${st.armour} (~${dr}% weniger Schaden)`], ['Ausweichchance', `${st.evasion}%`], ['Bewegungstempo', `${Math.round(st.moveSpeed / 4.2 * 100)}%`], null,
      ['Angriffsschaden', `${st.atkMin}–${st.atkMax}`], ['Angriffe pro Sekunde', st.aps.toFixed(2).replace('.', ',')], ['Zauberschaden', `${Math.round(st.spellMult * 100)}%`], ['Zaubertempo', `${Math.round(st.castMult * 100)}%`],
      ['Kritische Trefferchance', `${fmtNum(Math.round(st.crit * 10) / 10)}%`], ['Kritischer Multiplikator', `${st.critMulti}%`], null,
      ['Lebensabsaugung', `${fmtNum(Math.round(st.leech * 10) / 10)}%`], ['Leben pro Tötung', st.lifeOnKill], ['Gegenstandsseltenheit', `+${st.rarity}%`], ['Schnellere Abklingzeiten', `${st.cdr}%`],
    ];
    let cy = y + 58;
    for (const r of rows) {
      if (!r) { cy += 8; continue; }
      text(r[0], x + 16, cy, { size: 13, color: '#a89878' });
      text(String(r[1]), x + w - 16, cy, { size: 13, color: '#eee', align: 'right' });
      cy += 17;
    }
  },

  // ----- Minikarte -----
  drawMinimap() {
    const big = this.mapBig, s = big ? 4.5 : 2.2;
    let cx, cy, w = 220, h = 150, x0 = VW - w - 12, y0 = 12;
    if (big) { cx = VW / 2; cy = VH / 2; }
    else {
      cx = x0 + w / 2; cy = y0 + h / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = '#4a3d28'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    }
    const px = player.x, py = player.y, mx = (i, j) => cx + (i - j - (px - py)) * s, my = (i, j) => cy + (i + j - (px + py)) * s / 2;
    ctx.globalAlpha = big ? 0.75 : 1;
    for (let j = 0; j < Level.h; j++) for (let i = 0; i < Level.w; i++) {
      const k = j * Level.w + i;
      if (!Level.seen[k]) continue;
      if (Level.tiles[k] === 1) { ctx.fillStyle = 'rgba(120,110,95,0.55)'; ctx.fillRect(mx(i, j) - s, my(i, j) - s / 2, s * 2, s); }
      else if (Level.edge[k]) { ctx.fillStyle = 'rgba(200,180,140,0.8)'; ctx.fillRect(mx(i, j) - s * 0.6, my(i, j) - s * 0.3, s * 1.2, s * 0.6); }
    }
    const ex = Level.exit.x - 0.5, ey = Level.exit.y - 0.5;
    if (Level.seen[Level.idx(Math.floor(ex), Math.floor(ey))]) { ctx.fillStyle = game.portalOpen ? '#6ac0ff' : '#806040'; circle(mx(ex, ey), my(ex, ey), big ? 6 : 4); }
    for (const g of ground) if (g.item.rarity >= 2) { ctx.fillStyle = RARITY_COL[g.item.rarity]; ctx.fillRect(mx(g.x - 0.5, g.y - 0.5) - 1.5, my(g.x - 0.5, g.y - 0.5) - 1.5, 3, 3); }
    ctx.fillStyle = '#ffe070'; circle(cx, cy, big ? 4 : 3);
    ctx.globalAlpha = 1;
    if (!big) ctx.restore();
  },

  // ----- Bodenbeschriftungen -----
  drawLabels() {
    const placed = [];
    game.hoverItem = null;
    const list = ground.filter(g => !(game.hideNormal && g.item.rarity === 0))
      .map(g => ({ g, p: worldToScreen(g.x, g.y, 18) })).sort((a, b) => b.p.y - a.p.y);
    for (const { g, p } of list) {
      if (p.x < -100 || p.x > VW + 100 || p.y < -50 || p.y > VH + 50) continue;
      const it = g.item, w = textW(it.name, 13, it.rarity >= 2) + 14, h = 19;
      let r = [p.x - w / 2, p.y - h, w, h];
      for (let n = 0; n < 20 && placed.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]); n++) r[1] -= h + 2;
      placed.push(r); g.rect = r;
      if (this.inRect(r) && !this.capture) game.hoverItem = g;
    }
    for (const { g } of list) {
      if (!g.rect) continue;
      const r = g.rect, it = g.item, hov = game.hoverItem === g;
      ctx.fillStyle = hov ? 'rgba(60,50,40,0.95)' : 'rgba(0,0,0,0.78)'; ctx.fillRect(...r);
      if (it.rarity >= 2) { ctx.strokeStyle = RARITY_COL[it.rarity]; ctx.lineWidth = 1; ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1); }
      text(it.name, r[0] + r[2] / 2, r[1] + 14, { size: 13, color: RARITY_COL[it.rarity], align: 'center', bold: it.rarity >= 2, shadow: false });
      g.rect = null;
    }
    if (game.hoverItem && !this.capture) this.itemTooltip(game.hoverItem.item, false);
  },

  drawEnemyBars() {
    for (const e of enemies) {
      if (!e.alive || (e.life >= e.maxLife && e !== game.hoverEnemy) || e.T.boss || !game.visible(e.x, e.y)) continue;
      const p = worldToScreen(e.x, e.y, e.T.h * e.scale + 8), w = 34 * Math.max(1, e.scale) * ZOOM;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 5);
      ctx.fillStyle = '#b01818'; ctx.fillRect(p.x - w / 2, p.y, w * e.life / e.maxLife, 3);
    }
    // Ziel oben in der Mitte (oder Boss)
    const boss = enemies.find(e => e.T.boss && e.alive && e.state !== 'idle');
    const e = game.hoverEnemy || boss;
    if (e && e.alive) {
      const w = e.T.boss ? 420 : 300, x = VW / 2 - w / 2, y = 14;
      const col = ['#e8e8e8', '#8888ff', '#ffff77', '#d0702a'][e.rarity];
      ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(x - 2, y - 2, w + 4, 22);
      ctx.fillStyle = '#2a0505'; ctx.fillRect(x, y, w, 18);
      ctx.fillStyle = '#8a1414'; ctx.fillRect(x, y, w * e.life / e.maxLife, 18);
      text(e.name, VW / 2, y + 14, { size: 14, color: col, align: 'center', bold: true });
      if (e.mods.length) text(e.mods.join(' · '), VW / 2, y + 38, { size: 12, color: '#b8a8d8', align: 'center' });
    }
  },

  drawMessages(dt) {
    let y = VH * 0.28;
    for (const m of this.msgs) {
      m.time -= dt;
      ctx.globalAlpha = clamp(m.time, 0, 1);
      text(m.t, VW / 2, y, { size: 18, color: m.col, align: 'center', bold: true });
      y += 26;
    }
    ctx.globalAlpha = 1;
    this.msgs = this.msgs.filter(m => m.time > 0);
  },

  // ----- Hilfe -----
  drawHelp() {
    const w = 520, h = 440, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
    ctx.fillStyle = 'rgba(12,10,8,0.97)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#8a7040'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    text('Steuerung', VW / 2, y + 36, { size: 24, color: '#e8d6a8', align: 'center', bold: true });
    const rows = [
      ['Linksklick (halten)', 'Laufen, Gegner angreifen, Beute aufheben'],
      ['Shift + Linksklick', 'Angreifen, ohne zu laufen'],
      ['Rechtsklick', 'Feuerball'],
      ['Q / W / E', 'Sprungschlag / Frostring / Kettenblitz'],
      ['1 / 2', 'Lebens- / Manafläschchen'],
      ['I', 'Inventar'], ['C', 'Charakterwerte'], ['P', 'Passiver Fertigkeitenbaum'],
      ['Tab', 'Große Karte'], ['Z', 'Normale Gegenstände ausblenden'], ['Esc', 'Fenster schließen / Pause'],
    ];
    rows.forEach((r, i) => {
      text(r[0], x + 40, y + 82 + i * 26, { size: 15, color: '#ffe9a8', bold: true });
      text(r[1], x + 215, y + 82 + i * 26, { size: 15, color: '#ccc' });
    });
    text('Finde das Portal in jeder Tiefe, um tiefer hinabzusteigen. Alle 3 Tiefen wartet ein Wächter.', VW / 2, y + h - 46, { size: 13, color: '#a89878', align: 'center' });
    text('Klicken zum Schließen', VW / 2, y + h - 20, { size: 12, color: '#777', align: 'center' });
  },

  // ----- Knöpfe -----
  button(label, x, y, w, h, fn, sub) {
    const r = [x, y, w, h], hov = this.inRect(r);
    ctx.fillStyle = hov ? 'rgba(80,60,35,0.95)' : 'rgba(30,24,18,0.92)'; ctx.fillRect(...r);
    ctx.strokeStyle = hov ? '#e8c070' : '#6a5530'; ctx.lineWidth = 2; ctx.strokeRect(...r);
    text(label, x + w / 2, y + (sub ? h / 2 : h / 2 + 6), { size: 18, color: hov ? '#fff4d0' : '#e8d6a8', align: 'center', bold: true });
    if (sub) text(sub, x + w / 2, y + h / 2 + 18, { size: 12, color: '#a89878', align: 'center' });
    this.buttons.push({ r, fn });
  },
  clickButtons() {
    if (!Input.leftPressed) return false;
    for (const b of this.buttons) if (this.inRect(b.r)) { Sfx.play('click'); b.fn(); return true; }
    return false;
  },

  drawTitle() {
    ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, VW, VH);
    const g = ctx.createRadialGradient(VW / 2, VH * 0.62, 10, VW / 2, VH * 0.62, VH * 0.7);
    g.addColorStop(0, 'rgba(140,50,15,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (const e of game.embers) { ctx.fillStyle = `rgba(255,${(120 + e.h * 100) | 0},40,${e.a})`; ctx.fillRect(e.x, e.y, 2, 2); }
    text('ASCHENREICH', VW / 2, VH * 0.27, { size: Math.min(86, VW / 9), color: '#e8c070', align: 'center', bold: true });
    text('Ein isometrisches Action-Rollenspiel', VW / 2, VH * 0.27 + 40, { size: 18, color: '#a89878', align: 'center', italic: true });
    const bw = 300, bx = VW / 2 - bw / 2;
    let by = VH * 0.46;
    const save = game.savedInfo();
    if (save) { this.button('Weiterspielen', bx, by, bw, 56, () => game.continueGame(), `Stufe ${save.level} · Tiefe ${save.depth}`); by += 72; }
    this.button('Neuer Charakter', bx, by, bw, 50, () => {
      if (save && !game.confirmNew) { game.confirmNew = true; UI.msg('Nochmal klicken: alter Spielstand wird überschrieben!', '#f99'); return; }
      game.newGame();
    }); by += 66;
    this.button('Steuerung', bx, by, bw, 50, () => { this.helpOpen = true; });
    if (this.helpOpen) this.drawHelp();
  },

  drawPause() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    text('Pause', VW / 2, VH * 0.32, { size: 40, color: '#e8d6a8', align: 'center', bold: true });
    const bw = 280, bx = VW / 2 - bw / 2;
    this.button('Fortsetzen', bx, VH * 0.42, bw, 50, () => { game.paused = false; });
    this.button('Speichern & Hauptmenü', bx, VH * 0.42 + 66, bw, 50, () => { game.save(); game.paused = false; game.state = 'title'; });
  },

  drawDeath() {
    ctx.fillStyle = 'rgba(30,0,0,0.55)'; ctx.fillRect(0, 0, VW, VH);
    text('DU BIST GESTORBEN', VW / 2, VH * 0.36, { size: 48, color: '#d02020', align: 'center', bold: true });
    text('Du verlierst 10 % der Erfahrung dieser Stufe.', VW / 2, VH * 0.36 + 40, { size: 16, color: '#c8a8a8', align: 'center' });
    const bw = 320;
    this.button(`In Tiefe ${Level.depth} wiedererwachen`, VW / 2 - bw / 2, VH * 0.5, bw, 54, () => game.respawn());
  },
};

// ----- Fertigkeits-Symbole -----
function drawSkillIcon(id, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id === 'hieb') {
    ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, 6, 16, -1.6, -0.1); ctx.stroke();
    ctx.strokeStyle = '#c9cfd6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(10, -10); ctx.stroke();
    ctx.strokeStyle = '#a08040'; ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(-5, 14); ctx.stroke();
  } else if (id === 'feuerball') {
    const g = ctx.createRadialGradient(2, 2, 1, 2, 2, 15); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.5, '#ff8a20'); g.addColorStop(1, 'rgba(200,40,0,0)');
    ctx.fillStyle = g; circle(2, 2, 15);
    ctx.fillStyle = 'rgba(255,120,30,0.6)'; ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-16, -14); ctx.lineTo(-8, 2); ctx.fill();
  } else if (id === 'sprung') {
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, 10); ctx.quadraticCurveTo(-2, -22, 12, 6); ctx.stroke();
    ctx.fillStyle = '#d8c8a0'; ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(6, 2); ctx.lineTo(16, 2); ctx.fill();
    ctx.strokeStyle = '#8a7a60'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(10, 14, 10, 3, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (id === 'frost') {
    ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 2.5;
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.moveTo(Math.cos(a) * 9 + Math.cos(a + 0.8) * 4, Math.sin(a) * 9 + Math.sin(a + 0.8) * 4); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 9 + Math.cos(a - 0.8) * 4, Math.sin(a) * 9 + Math.sin(a - 0.8) * 4); ctx.stroke(); }
  } else if (id === 'blitz') {
    ctx.strokeStyle = 'rgba(120,170,255,0.5)'; ctx.lineWidth = 6;
    const pts = [[-12, -15], [-2, -3], [-8, 0], [4, 14], [1, 2], [8, -1], [-2, -15]];
    ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.stroke();
    ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}
