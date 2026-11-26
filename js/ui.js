'use strict';
// ===== Oberfläche: HUD, Inventar, Werte, Karte, Hilfe, Optionen, Tooltips, Menüs =====

const INV_W = 380, INV_H = 500, CELL = 34, INV_COLS = 10, INV_ROWS = 5;
const EQUIP_SLOTS = {
  weapon: [22, 60, 72, 140, 'Waffe'], helm: [154, 52, 72, 72, 'Helm'], amulet: [246, 82, 44, 44, 'Amulett'],
  body: [144, 134, 92, 124, 'Rüstung'], ring1: [96, 160, 40, 40, 'Ring'], ring2: [246, 160, 44, 44, 'Ring'],
  gloves: [22, 214, 72, 72, 'Handschuhe'], boots: [286, 214, 72, 72, 'Stiefel'],
};
const SLOT_OF = { weapon: ['weapon'], helm: ['helm'], body: ['body'], gloves: ['gloves'], boots: ['boots'], ring: ['ring1', 'ring2'], amulet: ['amulet'] };
const SKILL_COL = { hieb: '#9aa4b0', feuerball: '#ff7a20', sprung: '#c8a060', frost: '#7cc8ff', blitz: '#a88cff' };

// Tasten der Fertigkeiten hängen von der Laufsteuerung ab (bei WASD ist W belegt)
function skillKey(id) { const w = Settings.move === 'wasd'; return { hieb: 'LMT', feuerball: 'RMT', sprung: 'Q', frost: w ? 'E' : 'W', blitz: w ? 'R' : 'E' }[id]; }

// Gold-Farbverlauf für Rahmen
function goldGrad(x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#f0d08a'); g.addColorStop(0.45, '#a27a3a'); g.addColorStop(1, '#4a3418');
  return g;
}
function diamond(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); }
// Verzierter Rahmen (Doppelrand + Rauten in den Ecken)
function ornateFrame(x, y, w, h, bg = 'rgba(14,11,9,0.94)') {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, bg); g.addColorStop(1, 'rgba(6,5,4,0.96)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = goldGrad(x, y, x + w, y + h); ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(160,120,60,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { diamond(cx, cy, 6, '#2a1e10'); diamond(cx, cy, 4, '#d8b060'); }
}

const UI = {
  invOpen: false, charOpen: false, treeOpen: false, helpOpen: false, mapBig: false, optionsOpen: false,
  capture: false, buttons: [], hoverInv: null, msgs: [], hudTip: null,

  msg(t, col = '#ffe9a8') { this.msgs.push({ t, col, time: 3.5 }); },

  invOrigin() { return { x: VW - INV_W - 10, y: Math.max(10, Math.min(60, (VH - 150 - INV_H) / 2)) }; },
  gridRect(i) { const o = this.invOrigin(); return [o.x + 20 + (i % INV_COLS) * CELL, o.y + 310 + Math.floor(i / INV_COLS) * CELL, CELL - 2, CELL - 2]; },
  slotRect(k) { const o = this.invOrigin(), s = EQUIP_SLOTS[k]; return [o.x + s[0], o.y + s[1], s[2], s[3]]; },
  inRect(r) { return Input.mx >= r[0] && Input.mx < r[0] + r[2] && Input.my >= r[1] && Input.my < r[1] + r[3]; },

  update() {
    const P = Input.pressed;
    if (P.escape) {
      if (this.optionsOpen) this.optionsOpen = false;
      else if (this.treeOpen || this.invOpen || this.charOpen || this.helpOpen || this.mapBig) { this.treeOpen = this.invOpen = this.charOpen = this.helpOpen = this.mapBig = false; }
      else game.paused = !game.paused;
    }
    if (!game.paused && !this.optionsOpen) {
      if (P.i) this.invOpen = !this.invOpen;
      if (P.c) this.charOpen = !this.charOpen;
      if (P.p) this.treeOpen = !this.treeOpen;
      if (P.h) this.helpOpen = !this.helpOpen;
      if (P.tab) this.mapBig = !this.mapBig;
      if (P.z) { game.hideNormal = !game.hideNormal; this.msg(game.hideNormal ? 'Normale Gegenstände ausgeblendet (Z)' : 'Alle Gegenstände sichtbar (Z)', '#ccc'); }
    }
    const o = this.invOrigin();
    this.capture = game.paused || this.optionsOpen || this.treeOpen || this.helpOpen ||
      (this.invOpen && Input.mx >= o.x && Input.my >= o.y && Input.my <= o.y + INV_H) ||
      (this.charOpen && Input.mx <= 300 && Input.my <= 470) || this.overHud();
    if (this.helpOpen && Input.leftPressed) this.helpOpen = false;
    this.hoverInv = null;
    if (this.treeOpen) { Passives.update(); return; }
    if (this.invOpen) this.updateInventory();
  },

  // ----- Maße der unteren Leiste -----
  hud() {
    const R = 64, lx = R + 22, cy = VH - R - 12, rx = VW - R - 22;
    const x0 = lx + R - 6, x1 = rx - R + 6, top = VH - 80;
    return { R, lx, rx, cy, x0, x1, top };
  },
  overHud() {
    const h = this.hud(), mx = Input.mx, my = Input.my;
    if (my >= h.top && mx >= h.x0 && mx <= h.x1) return true;
    if (Math.hypot(mx - h.lx, my - h.cy) < h.R + 8 || Math.hypot(mx - h.rx, my - h.cy) < h.R + 8) return true;
    return Passives.points() > 0 && Math.hypot(mx - (VW / 2), my - (h.top - 22)) < 16;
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
        let x2 = box.x - 240; if (x2 < 6) x2 = box.x + box.w + 8;
        this.tooltip(itemLines(cur), x2, box.y, 'Angelegt');
      }
    }
  },

  // ----- HUD -----
  drawHud() {
    const p = player, st = p.st, H = this.hud();
    this.hudTip = null;
    // Rote Ränder bei wenig Leben
    if (p.life / st.maxLife < 0.3 || p.hitFlash > 0) {
      const a = p.hitFlash > 0 ? p.hitFlash * 1.6 : (0.3 - p.life / st.maxLife) * 1.5;
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VH * 0.85);
      g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, `rgba(140,0,0,${Math.min(0.6, a)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    this.drawPanel(H);
    this.globe(H.lx, H.cy, H.R, p.life / st.maxLife, ['#ff6a50', '#9a1010', '#2a0404'], Math.ceil(p.life), st.maxLife, 'Leben', p.flasks[0].active > 0);
    this.globe(H.rx, H.cy, H.R, p.mana / st.maxMana, ['#6a9aff', '#1a2e9a', '#05092a'], Math.floor(p.mana), st.maxMana, 'Mana', p.flasks[1].active > 0);

    // Fertigkeiten in der Mitte
    const sw = 54, sx = VW / 2 - (SKILL_ORDER.length * sw) / 2 + 3, sy = H.top + 20;
    SKILL_ORDER.forEach((id, i) => this.skillSlot(sx + i * sw, sy, id));
    // Fläschchen links davon
    p.flasks.forEach((f, i) => this.flask(sx - 88 + i * 36, sy - 4, f, String(i + 1)));
    // Menü-Knöpfe rechts davon
    const mb = [['inv', 'Inventar', 'I', () => { this.invOpen = !this.invOpen; }], ['char', 'Charakter', 'C', () => { this.charOpen = !this.charOpen; }],
      ['tree', 'Passivbaum', 'P', () => { this.treeOpen = !this.treeOpen; }], ['help', 'Hilfe', 'H', () => { this.helpOpen = true; }]];
    const bx = sx + SKILL_ORDER.length * sw + 22;
    mb.forEach(([icon, name, key, fn], i) => this.menuButton(bx + (i % 2) * 32, sy + Math.floor(i / 2) * 26, icon, `${name} (${key})`, fn));

    // Passivpunkte
    const pts = Passives.points();
    if (pts > 0) {
      const x = VW / 2, y = H.top - 22, a = 0.55 + Math.sin(game.time * 4) * 0.35;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 30); g.addColorStop(0, `rgba(255,210,90,${a * 0.6})`); g.addColorStop(1, 'rgba(255,180,60,0)');
      ctx.fillStyle = g; circle(x, y, 30);
      ctx.fillStyle = '#1a1208'; circle(x, y, 13);
      ctx.strokeStyle = goldGrad(x - 13, y - 13, x + 13, y + 13); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
      text('+', x, y + 7, { size: 22, color: '#ffe070', align: 'center', bold: true });
      text(`${pts} Passivpunkt${pts > 1 ? 'e' : ''}`, x + 22, y + 5, { size: 13, color: '#ffe070', bold: true });
      this.buttons.push({ r: [x - 14, y - 14, 28, 28], fn: () => { this.treeOpen = true; } });
    }
    this.drawAreaPlaque();
    if (this.hudTip) this.tooltip(this.hudTip.lines, this.hudTip.x, this.hudTip.y);
  },

  drawPanel(H) {
    const { x0, x1, top } = H;
    // Steinleiste
    ctx.beginPath(); ctx.moveTo(x0, VH); ctx.lineTo(x0, top + 16); ctx.lineTo(x0 + 26, top); ctx.lineTo(x1 - 26, top); ctx.lineTo(x1, top + 16); ctx.lineTo(x1, VH); ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, VH);
    g.addColorStop(0, '#2e261e'); g.addColorStop(0.5, '#1a1511'); g.addColorStop(1, '#0c0a08');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let x = x0 + 40; x < x1; x += 80) { ctx.beginPath(); ctx.moveTo(x, top + 14); ctx.lineTo(x, VH); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = goldGrad(0, top, 0, top + 16); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x0, top + 16); ctx.lineTo(x0 + 26, top); ctx.lineTo(x1 - 26, top); ctx.lineTo(x1, top + 16); ctx.stroke();
    // Erfahrungsleiste in der Oberkante
    const p = player, need = xpNeed(p.level), xa = x0 + 44, xw = x1 - x0 - 88, xy = top + 6;
    ctx.fillStyle = '#0a0806'; ctx.fillRect(xa - 1, xy - 1, xw + 2, 6);
    const k = Math.min(1, p.xp / need), xg = ctx.createLinearGradient(xa, 0, xa + xw, 0);
    xg.addColorStop(0, '#7a5a20'); xg.addColorStop(1, '#f0c860');
    ctx.fillStyle = xg; ctx.fillRect(xa, xy, xw * k, 4);
    ctx.fillStyle = 'rgba(255,240,180,0.8)'; ctx.fillRect(xa + xw * k - 1, xy - 1, 2, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (let t = 1; t < 10; t++) ctx.fillRect(xa + xw * t / 10, xy, 1, 4);
    // Stufen-Abzeichen
    const bx = x0 + 26, by = top + 8;
    diamond(bx, by, 15, '#2a1e10'); diamond(bx, by, 13, goldGrad(bx - 13, by - 13, bx + 13, by + 13)); diamond(bx, by, 10, '#16100a');
    text(String(p.level), bx, by + 5, { size: 13, color: '#ffe9a8', align: 'center', bold: true });
    if (Math.abs(Input.mx - bx) < 14 && Math.abs(Input.my - by) < 14 || (Input.my > xy - 4 && Input.my < xy + 8 && Input.mx > xa && Input.mx < xa + xw))
      this.hudTip = { lines: [{ t: `Stufe ${p.level}`, c: '#ffe9a8', bold: true }, { t: `Erfahrung: ${p.xp} / ${need} (${Math.floor(k * 100)}%)`, c: '#ccc' }], x: Input.mx - 100, y: top - 70 };
  },

  globe(x, y, r, ratio, cols, cur, max, name, active) {
    ratio = clamp(ratio, 0, 1);
    // Hörner / Verzierung
    ctx.fillStyle = '#1e160c';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * 0.45, y - r * 0.8); ctx.quadraticCurveTo(x + s * r * 0.95, y - r * 1.35, x + s * r * 0.35, y - r * 1.42); ctx.quadraticCurveTo(x + s * r * 0.6, y - r * 1.15, x + s * r * 0.15, y - r * 0.95); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#8a6a30'; ctx.lineWidth = 1.2;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * 0.45, y - r * 0.8); ctx.quadraticCurveTo(x + s * r * 0.95, y - r * 1.35, x + s * r * 0.35, y - r * 1.42); ctx.stroke(); }
    // Rahmen
    ctx.fillStyle = '#0a0806'; circle(x, y, r + 9);
    ctx.lineWidth = 7; ctx.strokeStyle = goldGrad(x - r, y - r, x + r, y + r); ctx.beginPath(); ctx.arc(x, y, r + 4.5, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ctx.fillStyle = '#2a1e10'; circle(x + Math.cos(a) * (r + 4.5), y + Math.sin(a) * (r + 4.5), 2.2); ctx.fillStyle = '#f0d08a'; circle(x + Math.cos(a) * (r + 4.5) - 0.5, y + Math.sin(a) * (r + 4.5) - 0.5, 1); }
    // Inhalt
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = cols[2]; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    const top = y + r - ratio * r * 2;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.2, 2, x, y, r * 1.25);
    g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - r, y + r);
    for (let k = 0; k <= 24; k++) ctx.lineTo(x - r + k * r / 12, top + Math.sin(game.time * 2.6 + k * 0.6) * 2.2 + Math.sin(game.time * 1.3 + k * 0.25) * 1.2);
    ctx.lineTo(x + r, y + r); ctx.closePath(); ctx.fill();
    // wirbelnde Schlieren
    ctx.globalAlpha = 0.18; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) { const a = game.time * (0.4 + k * 0.15) + k * 2; ctx.beginPath(); ctx.arc(x, y + r * 0.2, r * (0.35 + k * 0.18), a, a + 1.1); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (active) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    // Glas
    const gl = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
    gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = gl; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.48, r * 0.42, r * 0.2, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; circle(x - r * 0.45, y - r * 0.55, 2.5);
    text(`${cur} / ${max}`, x, y + r * 0.62, { size: 13, color: '#fff', align: 'center', bold: true });
    if (Math.hypot(Input.mx - x, Input.my - y) < r) this.hudTip = { lines: [{ t: name, c: '#ffe9a8', bold: true }, { t: `${cur} / ${max}`, c: '#ccc' }], x: x - 60, y: y - r - 80 };
  },

  flask(x, y, f, key) {
    const w = 26, h = 44, ratio = f.charges / f.max, usable = f.charges >= f.use;
    const liquid = f.kind === 'life' ? ['#ff5a40', '#7a0808'] : ['#5a8aff', '#0a1a7a'];
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 2); ctx.lineTo(x + 18, y + 2); ctx.lineTo(x + 18, y + 11);
      ctx.quadraticCurveTo(x + w + 1, y + 16, x + w, y + 30); ctx.quadraticCurveTo(x + w, y + h, x + w / 2, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + 30); ctx.quadraticCurveTo(x - 1, y + 16, x + 8, y + 11); ctx.closePath();
    };
    ctx.fillStyle = 'rgba(10,8,6,0.9)'; shape(); ctx.fill();
    ctx.save(); shape(); ctx.clip();
    const lt = y + 12 + (h - 12) * (1 - ratio);
    const g = ctx.createLinearGradient(x, lt, x, y + h); g.addColorStop(0, liquid[0]); g.addColorStop(1, liquid[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 2, y + h + 2);
    for (let k = 0; k <= 8; k++) ctx.lineTo(x - 2 + k * (w + 4) / 8, lt + Math.sin(game.time * 4 + k + (f.kind === 'life' ? 0 : 2)) * 1.2);
    ctx.lineTo(x + w + 2, y + h + 2); ctx.closePath(); ctx.fill();
    if (f.active > 0) { ctx.fillStyle = `rgba(255,255,255,${0.15 + Math.sin(game.time * 10) * 0.08})`; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 5, y + 18, 3, 22);
    ctx.restore();
    ctx.strokeStyle = usable ? '#b8944a' : '#4a3a24'; ctx.lineWidth = 1.5; shape(); ctx.stroke();
    ctx.fillStyle = '#6a4a28'; ctx.fillRect(x + 7, y - 3, 12, 6);
    ctx.fillStyle = '#0a0806'; ctx.fillRect(x + 5, y + h + 2, 16, 13);
    text(key, x + w / 2, y + h + 12, { size: 11, color: usable ? '#ffe9a8' : '#6a5a40', align: 'center', bold: true });
    if (Input.mx > x && Input.mx < x + w && Input.my > y && Input.my < y + h) {
      this.hudTip = { lines: [{ t: f.name, c: '#ffe9a8', bold: true }, { t: `Ladungen: ${f.charges} / ${f.max} (verbraucht ${f.use})`, c: '#ccc' },
        { t: `Stellt ${Math.round(f.amount * 100)}% ${f.kind === 'life' ? 'Leben' : 'Mana'} in ${String(f.dur).replace('.', ',')} s wieder her`, c: '#8888ff' }, { t: 'Lädt sich durch Tötungen auf', c: '#888' }], x: x - 80, y: y - 130 };
    }
  },

  skillSlot(x, y, id) {
    const s = SKILLS[id], cd = player.cds[id] || 0, S = 48, cx = x + S / 2, cy = y + S / 2;
    const col = SKILL_COL[id];
    ctx.fillStyle = '#050403'; ctx.fillRect(x - 3, y - 3, S + 6, S + 6);
    const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, S * 0.75);
    bg.addColorStop(0, col + '55'); bg.addColorStop(1, '#0e0b08');
    ctx.fillStyle = bg; ctx.fillRect(x, y, S, S);
    drawSkillIcon(id, cx, cy);
    if (cd > 0) {
      const k = cd / (s.cd * (1 - player.st.cdr / 100));
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, S, S); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, S, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.closePath(); ctx.fill();
      ctx.restore();
      text(cd.toFixed(1).replace('.', ','), cx, cy + 6, { size: 16, color: '#fff', align: 'center', bold: true });
    }
    if (player.mana < s.mana) { ctx.fillStyle = 'rgba(20,40,160,0.5)'; ctx.fillRect(x, y, S, S); }
    // abgeschrägter Rahmen
    ctx.lineWidth = 2; ctx.strokeStyle = goldGrad(x, y, x + S, y + S); ctx.strokeRect(x - 1, y - 1, S + 2, S + 2);
    const hov = Input.mx >= x && Input.mx < x + S && Input.my >= y && Input.my < y + S;
    if (hov) { ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, S - 3, S - 3); }
    // Taste
    const key = skillKey(id), kw = textW(key, 10, true) + 8;
    ctx.fillStyle = 'rgba(8,6,4,0.92)'; ctx.fillRect(x + S / 2 - kw / 2, y + S - 7, kw, 13);
    ctx.strokeStyle = '#8a6a30'; ctx.lineWidth = 1; ctx.strokeRect(x + S / 2 - kw / 2 + 0.5, y + S - 6.5, kw - 1, 12);
    text(key, x + S / 2, y + S + 3, { size: 10, color: '#ffe9a8', align: 'center', bold: true, shadow: false });
    if (s.mana) text(String(s.mana), x + S - 3, y + 11, { size: 10, color: '#8ab0ff', align: 'right', bold: true });
    if (hov) {
      const L = [{ t: s.name, c: '#e8d6a8', size: 16, bold: true }, { t: (s.type === 'attack' ? 'Angriff' : 'Zauber') + ' · Taste ' + key, c: '#888' }, { sep: true }, { t: s.desc, c: '#ccc' }];
      if (s.mana) L.push({ t: `Manakosten: ${s.mana}`, c: '#8af' });
      if (s.cd) L.push({ t: `Abklingzeit: ${String(s.cd).replace('.', ',')} s`, c: '#aaa' });
      if (s.base) { const a = Math.round(s.base[0] * player.st.spellMult), b = Math.round(s.base[1] * player.st.spellMult); L.push({ t: `Schaden: ${a}–${b}`, c: '#ccc' }); }
      if (s.mult) L.push({ t: `${Math.round(s.mult * 100)}% des Waffenschadens`, c: '#ccc' });
      this.hudTip = { lines: L, x: x - 70, y: y - 200 };
    }
  },

  menuButton(x, y, icon, name, fn) {
    const r = [x, y, 26, 22], hov = this.inRect(r);
    ctx.fillStyle = hov ? '#3a2c1a' : '#16110c'; ctx.fillRect(...r);
    ctx.strokeStyle = hov ? '#f0d08a' : '#6a5028'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 25, 21);
    const c = hov ? '#ffe9a8' : '#b89a60', mx = x + 13, my = y + 11;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.5;
    if (icon === 'inv') { ctx.strokeRect(mx - 6, my - 3, 12, 9); ctx.beginPath(); ctx.arc(mx, my - 3, 3.5, Math.PI, 0); ctx.stroke(); }
    else if (icon === 'char') { circle(mx, my - 4, 3); ctx.beginPath(); ctx.arc(mx, my + 7, 6, Math.PI, 0); ctx.fill(); }
    else if (icon === 'tree') { for (const [a, b] of [[0, -6], [-6, 4], [6, 4]]) { ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + a, my + b); ctx.stroke(); circle(mx + a, my + b, 2); } circle(mx, my, 2.5); }
    else text('?', mx, my + 5, { size: 14, color: c, align: 'center', bold: true, shadow: false });
    if (hov) this.hudTip = { lines: [{ t: name, c: '#ffe9a8' }], x: x - 60, y: y - 50 };
    this.buttons.push({ r, fn });
  },

  drawAreaPlaque() {
    const w = 250, h = 64, x = 12, y = 12;
    ornateFrame(x, y, w, h);
    text(`TIEFE ${Level.depth}`, x + 16, y + 24, { size: 12, color: '#c9a440', bold: true });
    text(Level.name, x + 16, y + 46, { size: 18, color: '#f0e0b8', bold: true });
    const left = enemies.filter(e => e.alive).length;
    text(`${left} Monster`, x + w - 14, y + 24, { size: 11, color: '#8a8070', align: 'right' });
    if (!game.portalOpen) {
      const a = 0.6 + Math.sin(game.time * 3) * 0.3; ctx.globalAlpha = a;
      text('⚔ Besiege den Wächter, um das Portal zu öffnen', x + 4, y + h + 20, { size: 12, color: '#e08a50' });
      ctx.globalAlpha = 1;
    }
  },

  // ----- Inventar -----
  drawInventory() {
    const o = this.invOrigin(), p = player;
    ornateFrame(o.x, o.y, INV_W, INV_H);
    text('Inventar', o.x + INV_W / 2, o.y + 32, { size: 20, color: '#e8d6a8', align: 'center', bold: true });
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
    text('Klick: anlegen/ablegen · Strg+Klick: zerstören · I: schließen', o.x + INV_W / 2, o.y + INV_H - 14, { size: 11, color: '#6a6050', align: 'center' });
  },
  rarityBg(it) { return ['#1e1b18', '#18183a', '#33301a', '#3a2412'][it.rarity]; },

  // ----- Werte -----
  drawChar() {
    const st = player.st, x = 10, y = 10, w = 290, h = 460;
    ornateFrame(x, y, w, h);
    text('Charakter', x + w / 2, y + 32, { size: 20, color: '#e8d6a8', align: 'center', bold: true });
    const dr = Math.round(Math.min(0.75, st.armour / (st.armour + 10 * 10 * Math.pow(1.15, Level.depth - 1))) * 100);
    const rows = [
      ['Stufe', player.level], ['Erfahrung', `${player.xp} / ${xpNeed(player.level)}`], null,
      ['Leben', st.maxLife], ['Mana', st.maxMana], ['Lebensregeneration', `${st.lifeRegen.toFixed(1).replace('.', ',')} /s`], ['Manaregeneration', `${st.manaRegen.toFixed(1).replace('.', ',')} /s`], null,
      ['Rüstung', `${st.armour} (~${dr}% weniger Schaden)`], ['Ausweichchance', `${st.evasion}%`], ['Bewegungstempo', `${Math.round(st.moveSpeed / 4.2 * 100)}%`], null,
      ['Angriffsschaden', `${st.atkMin}–${st.atkMax}`], ['Angriffe pro Sekunde', st.aps.toFixed(2).replace('.', ',')], ['Zauberschaden', `${Math.round(st.spellMult * 100)}%`], ['Zaubertempo', `${Math.round(st.castMult * 100)}%`],
      ['Kritische Trefferchance', `${fmtNum(Math.round(st.crit * 10) / 10)}%`], ['Kritischer Multiplikator', `${st.critMulti}%`], null,
      ['Lebensabsaugung', `${fmtNum(Math.round(st.leech * 10) / 10)}%`], ['Leben pro Tötung', st.lifeOnKill], ['Gegenstandsseltenheit', `+${st.rarity}%`], ['Schnellere Abklingzeiten', `${st.cdr}%`],
    ];
    let cy = y + 60;
    for (const r of rows) {
      if (!r) { cy += 8; continue; }
      text(r[0], x + 18, cy, { size: 13, color: '#a89878' });
      text(String(r[1]), x + w - 18, cy, { size: 13, color: '#eee', align: 'right' });
      cy += 17;
    }
  },

  // ----- Minikarte -----
  drawMinimap() {
    const big = this.mapBig, s = big ? 4.5 : 2.2;
    let cx, cy;
    const w = 220, h = 150, x0 = VW - w - 14, y0 = 14;
    if (big) { cx = VW / 2; cy = VH / 2; }
    else {
      cx = x0 + w / 2; cy = y0 + h / 2;
      ornateFrame(x0, y0, w, h, 'rgba(6,5,4,0.75)');
      ctx.save(); ctx.beginPath(); ctx.rect(x0 + 6, y0 + 6, w - 12, h - 12); ctx.clip();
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
    if (!big) { ctx.restore(); text('Tab: große Karte', x0 + w / 2, y0 + h + 14, { size: 10, color: '#6a6050', align: 'center' }); }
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
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 5);
      ctx.fillStyle = '#b01818'; ctx.fillRect(p.x - w / 2, p.y, w * e.life / e.maxLife, 3);
    }
    // Ziel oben in der Mitte (oder Boss)
    const boss = enemies.find(e => e.T.boss && e.alive && e.state !== 'idle');
    const e = game.hoverEnemy || boss;
    if (!e || !e.alive) return;
    const big = !!e.T.boss, w = big ? 460 : 320, h = big ? 18 : 14, x = VW / 2 - w / 2, y = big ? 40 : 34;
    const col = ['#e8e8e8', '#8888ff', '#ffff77', '#ff9a4a'][e.rarity];
    text(big ? e.name.toUpperCase() : e.name, VW / 2, y - 8, { size: big ? 18 : 15, color: col, align: 'center', bold: true });
    ctx.fillStyle = '#050303'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#2a0505'; ctx.fillRect(x, y, w, h);
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#d03030'); g.addColorStop(1, '#6a0a0a');
    ctx.fillStyle = g; ctx.fillRect(x, y, w * e.life / e.maxLife, h);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x, y, w * e.life / e.maxLife, 2);
    ctx.strokeStyle = goldGrad(x, y, x + w, y + h); ctx.lineWidth = 2; ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
    for (const ex of [x - 2, x + w + 2]) { diamond(ex, y + h / 2, 9, '#2a1e10'); diamond(ex, y + h / 2, 6, '#d8b060'); }
    if (big) text(`${Math.ceil(e.life)} / ${Math.round(e.maxLife)}`, VW / 2, y + 14, { size: 12, color: '#fff', align: 'center', bold: true });
    if (e.mods.length) text(e.mods.join(' · '), VW / 2, y + h + 20, { size: 12, color: '#c8b8e8', align: 'center' });
  },

  drawMessages(dt) {
    let y = VH * 0.26;
    for (const m of this.msgs) {
      m.time -= dt;
      ctx.globalAlpha = clamp(m.time, 0, 1);
      const w = textW(m.t, 20, true) + 120;
      const g = ctx.createLinearGradient(VW / 2 - w / 2, 0, VW / 2 + w / 2, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, 'rgba(0,0,0,0.65)'); g.addColorStop(0.8, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(VW / 2 - w / 2, y - 22, w, 32);
      const lg = ctx.createLinearGradient(VW / 2 - w / 2, 0, VW / 2 + w / 2, 0);
      lg.addColorStop(0, 'rgba(200,160,80,0)'); lg.addColorStop(0.5, 'rgba(220,180,100,0.7)'); lg.addColorStop(1, 'rgba(200,160,80,0)');
      ctx.fillStyle = lg; ctx.fillRect(VW / 2 - w / 2, y - 22, w, 1); ctx.fillRect(VW / 2 - w / 2, y + 9, w, 1);
      text(m.t, VW / 2, y, { size: 20, color: m.col, align: 'center', bold: true });
      y += 40;
    }
    ctx.globalAlpha = 1;
    this.msgs = this.msgs.filter(m => m.time > 0);
  },

  // ----- Hilfe -----
  drawHelp() {
    const w = 540, h = 460, x = VW / 2 - w / 2, y = VH / 2 - h / 2, wasd = Settings.move === 'wasd';
    ornateFrame(x, y, w, h);
    text('Steuerung', VW / 2, y + 40, { size: 24, color: '#e8d6a8', align: 'center', bold: true });
    const rows = wasd ? [
      ['W A S D', 'Laufen'], ['Linksklick (halten)', 'Klingenhieb Richtung Maus, Beute aufheben'], ['Rechtsklick', 'Feuerball'],
      ['Q / E / R', 'Sprungschlag / Frostring / Kettenblitz'],
    ] : [
      ['Linksklick (halten)', 'Laufen, Gegner angreifen, Beute aufheben'], ['Shift + Linksklick', 'Angreifen, ohne zu laufen'], ['Rechtsklick', 'Feuerball'],
      ['Q / W / E', 'Sprungschlag / Frostring / Kettenblitz'],
    ];
    rows.push(['1 / 2', 'Lebens- / Manafläschchen'], ['I / C / P', 'Inventar / Charakter / Passivbaum'], ['Tab', 'Große Karte'],
      ['Z', 'Normale Gegenstände ausblenden'], ['Esc', 'Fenster schließen / Pause / Optionen']);
    rows.forEach((r, i) => {
      text(r[0], x + 40, y + 88 + i * 28, { size: 15, color: '#ffe9a8', bold: true });
      text(r[1], x + 215, y + 88 + i * 28, { size: 15, color: '#ccc' });
    });
    text(`Laufen mit ${wasd ? 'WASD' : 'der Maus'} – umstellbar in den Optionen.`, VW / 2, y + h - 64, { size: 13, color: '#c9a440', align: 'center' });
    text('Finde das Portal in jeder Tiefe. Alle 3 Tiefen wartet ein Wächter.', VW / 2, y + h - 42, { size: 13, color: '#a89878', align: 'center' });
    text('Klicken zum Schließen', VW / 2, y + h - 18, { size: 12, color: '#777', align: 'center' });
  },

  // ----- Optionen -----
  drawOptions() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    const w = 480, h = 390, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
    ornateFrame(x, y, w, h, '#120e0b');
    text('Optionen', VW / 2, y + 42, { size: 26, color: '#e8d6a8', align: 'center', bold: true });
    text('Laufen', x + 40, y + 98, { size: 16, color: '#c9a440', bold: true });
    const bw = 140;
    this.toggle('Maus', x + w - 40 - bw * 2 - 8, y + 76, bw, 34, Settings.move === 'mouse', () => { Settings.move = 'mouse'; Settings.save(); });
    this.toggle('WASD', x + w - 40 - bw, y + 76, bw, 34, Settings.move === 'wasd', () => { Settings.move = 'wasd'; Settings.save(); });
    text(Settings.move === 'wasd' ? 'Fertigkeiten: Q / E / R  ·  Angriff: Linksklick' : 'Fertigkeiten: Q / W / E  ·  Laufen: Linksklick', VW / 2, y + 132, { size: 12, color: '#8a8070', align: 'center' });
    text('Effekte', x + 40, y + 182, { size: 16, color: '#c9a440', bold: true });
    const vx = x + w - 40 - bw * 2 - 8;
    this.toggle('−', vx, y + 160, 40, 34, false, () => { Sfx.setVolume(Math.max(0, Math.round((Settings.sfx - 0.1) * 10) / 10)); Settings.save(); Sfx.play('pickup'); });
    text(`${Math.round(Settings.sfx * 100)} %`, vx + 154, y + 183, { size: 18, color: '#fff', align: 'center', bold: true });
    this.toggle('+', vx + 268, y + 160, 40, 34, false, () => { Sfx.setVolume(Math.min(1, Math.round((Settings.sfx + 0.1) * 10) / 10)); Settings.save(); Sfx.play('pickup'); });
    text('Musik', x + 40, y + 240, { size: 16, color: '#c9a440', bold: true });
    const setMusic = v => { Settings.music = Math.round(clamp(v, 0, 1) * 10) / 10; Music.setVolume(Settings.music); Settings.save(); };
    this.toggle('−', vx, y + 218, 40, 34, false, () => setMusic(Settings.music - 0.1));
    text(`${Math.round(Settings.music * 100)} %`, vx + 154, y + 241, { size: 18, color: '#fff', align: 'center', bold: true });
    this.toggle('+', vx + 268, y + 218, 40, 34, false, () => setMusic(Settings.music + 0.1));
    this.button('Zurück', VW / 2 - 100, y + h - 74, 200, 46, () => { this.optionsOpen = false; });
  },
  toggle(label, x, y, w, h, on, fn) {
    const r = [x, y, w, h], hov = this.inRect(r);
    ctx.fillStyle = on ? '#4a3818' : hov ? '#2e2418' : '#16110c'; ctx.fillRect(...r);
    ctx.strokeStyle = on ? '#f0d08a' : hov ? '#c9a440' : '#5a4528'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(label, x + w / 2, y + h / 2 + 6, { size: 16, color: on ? '#fff4d0' : '#c8b898', align: 'center', bold: true });
    this.buttons.push({ r, fn });
  },

  // ----- Knöpfe -----
  button(label, x, y, w, h, fn, sub) {
    const r = [x, y, w, h], hov = this.inRect(r);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hov ? '#4a3820' : '#241c14'); g.addColorStop(1, hov ? '#2a1e10' : '#100c08');
    ctx.fillStyle = g; ctx.fillRect(...r);
    ctx.strokeStyle = hov ? '#f0d08a' : goldGrad(x, y, x + w, y + h); ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    for (const ex of [x, x + w]) { diamond(ex, y + h / 2, 6, '#2a1e10'); diamond(ex, y + h / 2, 4, hov ? '#ffe9a8' : '#c9a440'); }
    text(label, x + w / 2, y + (sub ? h / 2 : h / 2 + 6), { size: 18, color: hov ? '#fff4d0' : '#e8d6a8', align: 'center', bold: true });
    if (sub) text(sub, x + w / 2, y + h / 2 + 18, { size: 12, color: '#a89878', align: 'center' });
    this.buttons.push({ r, fn });
  },
  clickButtons() {
    if (!Input.leftPressed) return false;
    for (let i = this.buttons.length - 1; i >= 0; i--) { const b = this.buttons[i]; if (this.inRect(b.r)) { Sfx.play('click'); b.fn(); return true; } }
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
    let by = VH * 0.44;
    const save = game.savedInfo();
    if (save) { this.button('Weiterspielen', bx, by, bw, 56, () => game.continueGame(), `Stufe ${save.level} · Tiefe ${save.depth}`); by += 70; }
    this.button('Neuer Charakter', bx, by, bw, 48, () => {
      if (save && !game.confirmNew) { game.confirmNew = true; UI.msg('Nochmal klicken: alter Spielstand wird überschrieben!', '#f99'); return; }
      game.newGame();
    }); by += 62;
    this.button('Optionen', bx, by, bw, 48, () => { this.optionsOpen = true; }); by += 62;
    this.button('Steuerung', bx, by, bw, 48, () => { this.helpOpen = true; });
    text(`Version ${GAME_VERSION}`, VW - 12, VH - 12, { size: 11, color: '#4a4030', align: 'right' });
    if (this.optionsOpen) { this.buttons.length = 0; this.drawOptions(); }
    if (this.helpOpen) this.drawHelp();
  },

  drawPause() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    text('Pause', VW / 2, VH * 0.3, { size: 40, color: '#e8d6a8', align: 'center', bold: true });
    const bw = 280, bx = VW / 2 - bw / 2;
    this.button('Fortsetzen', bx, VH * 0.4, bw, 48, () => { game.paused = false; });
    this.button('Optionen', bx, VH * 0.4 + 62, bw, 48, () => { this.optionsOpen = true; });
    this.button('Speichern & Hauptmenü', bx, VH * 0.4 + 124, bw, 48, () => { game.save(); game.paused = false; game.state = 'title'; });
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
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, 6, 16, -1.6, -0.1); ctx.stroke();
    ctx.strokeStyle = '#dfe4ea'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(10, -10); ctx.stroke();
    ctx.strokeStyle = '#c09040'; ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(-5, 14); ctx.stroke();
  } else if (id === 'feuerball') {
    const g = ctx.createRadialGradient(2, 2, 1, 2, 2, 15); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.5, '#ff8a20'); g.addColorStop(1, 'rgba(200,40,0,0)');
    ctx.fillStyle = g; circle(2, 2, 15);
    ctx.fillStyle = 'rgba(255,120,30,0.6)'; ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-16, -14); ctx.lineTo(-8, 2); ctx.fill();
  } else if (id === 'sprung') {
    ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, 10); ctx.quadraticCurveTo(-2, -22, 12, 6); ctx.stroke();
    ctx.fillStyle = '#e8d8b0'; ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(6, 2); ctx.lineTo(16, 2); ctx.fill();
    ctx.strokeStyle = '#a08a60'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(10, 14, 10, 3, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (id === 'frost') {
    ctx.strokeStyle = '#d8f2ff'; ctx.lineWidth = 2.5;
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.moveTo(Math.cos(a) * 9 + Math.cos(a + 0.8) * 4, Math.sin(a) * 9 + Math.sin(a + 0.8) * 4); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 9 + Math.cos(a - 0.8) * 4, Math.sin(a) * 9 + Math.sin(a - 0.8) * 4); ctx.stroke(); }
  } else if (id === 'blitz') {
    ctx.strokeStyle = 'rgba(140,170,255,0.55)'; ctx.lineWidth = 6;
    const pts = [[-12, -15], [-2, -3], [-8, 0], [4, 14], [1, 2], [8, -1], [-2, -15]];
    ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.stroke();
    ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}
