'use strict';
// ===== Oberfläche: HUD, Inventar, Werte, Karte, Hilfe, Optionen, Tooltips, Menüs =====

const INV_W = 380, INV_H = 500, CELL = 34, INV_COLS = 10, INV_ROWS = 5;
const EQUIP_SLOTS = {
  weapon: [22, 60, 72, 140, 'Waffe'], helm: [154, 52, 72, 72, 'Helm'], amulet: [246, 82, 44, 44, 'Amulett'],
  body: [144, 134, 92, 124, 'Rüstung'], ring1: [96, 160, 40, 40, 'Ring'], ring2: [246, 160, 44, 44, 'Ring'],
  gloves: [22, 214, 72, 72, 'Handschuhe'], boots: [286, 214, 72, 72, 'Stiefel'],
};
const SLOT_OF = { weapon: ['weapon'], helm: ['helm'], body: ['body'], gloves: ['gloves'], boots: ['boots'], ring: ['ring1', 'ring2'], amulet: ['amulet'] };

// Tasten der Fertigkeiten hängen von der Laufsteuerung ab (bei WASD ist W belegt)
function skillKey(i) { const w = Settings.move === 'wasd'; return ['LMT', 'RMT', 'Q', w ? 'E' : 'W', w ? 'R' : 'E'][i]; }

// Tooltip-Zeilen einer Fertigkeit
function skillLines(id, key) {
  const s = SKILLS[id], st = player.st;
  const L = [{ t: s.name, c: '#e8d6a8', size: 16, bold: true }, { t: { attack: 'Angriff', spell: 'Zauber', form: 'Gestalt-Angriff', buff: 'Fähigkeit' }[s.type] + (key ? ' · Taste ' + key : ''), c: '#888' }, { sep: true }];
  wrapText(s.desc, 300, 14).forEach(t => L.push({ t, c: '#ccc' }));
  if (s.mana) L.push({ t: 'Manakosten: ' + s.mana, c: '#8af' });
  if (s.cd) L.push({ t: 'Abklingzeit: ' + String(s.cd).replace('.', ',') + ' s', c: '#aaa' });
  if (s.base) { const m = s.type === 'form' ? st.natMult * (s.mult || 1) : st.spellMult; L.push({ t: 'Schaden: ' + Math.round(s.base[0] * m) + '–' + Math.round(s.base[1] * m), c: '#ccc' }); }
  else if (s.mult) L.push({ t: Math.round(s.mult * 100) + '% des Waffenschadens', c: '#ccc' });
  return L;
}

// Text in Zeilen umbrechen
function wrapText(str, maxW, size) {
  const out = []; let line = '';
  for (const w of str.split(' ')) { const t = line ? line + ' ' + w : w; if (textW(t, size) > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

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
  invOpen: false, charOpen: false, treeOpen: false, helpOpen: false, mapBig: false, optionsOpen: false, skillsOpen: false, skillSel: 4, confirm: null,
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
      else if (this.treeOpen || this.invOpen || this.charOpen || this.helpOpen || this.mapBig || this.skillsOpen) { this.treeOpen = this.invOpen = this.charOpen = this.helpOpen = this.mapBig = this.skillsOpen = false; }
      else game.paused = !game.paused;
    }
    if (!game.paused && !this.optionsOpen) {
      if (P.i) this.invOpen = !this.invOpen;
      if (P.k) this.skillsOpen = !this.skillsOpen;
      if (P.c) this.charOpen = !this.charOpen;
      if (P.p) this.treeOpen = !this.treeOpen;
      if (P.h) this.helpOpen = !this.helpOpen;
      if (P.tab) this.mapBig = !this.mapBig;
      if (P.z) { game.hideNormal = !game.hideNormal; this.msg(game.hideNormal ? 'Normale Gegenstände ausgeblendet (Z)' : 'Alle Gegenstände sichtbar (Z)', '#ccc'); }
    }
    const o = this.invOrigin();
    this.capture = game.paused || this.optionsOpen || this.treeOpen || this.helpOpen ||
      (this.invOpen && Input.mx >= o.x && Input.my >= o.y && Input.my <= o.y + INV_H) ||
      (this.charOpen && Input.mx <= 300 && Input.my <= 470) || (this.skillsOpen && this.inRect(this.skillsRect())) || this.overHud();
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
      if (Input.leftPressed && !Input.ctrl && it.slot === 'skill') { this.learnRune(i); continue; }
      if (Input.leftPressed && Input.ctrl) { p.inv[i] = null; this.msg(`${it.name} zerstört`, '#c88'); Sfx.play('drop'); }
      else if (Input.leftPressed) { this.equip(i); }
    }
  },

  learnRune(i) {
    const p = player, it = p.inv[i], s = SKILLS[it.skill];
    if (s.cls !== 'all' && s.cls !== p.cls) { this.msg(s.name + ' gehört zu einer anderen Klasse', '#f99'); return; }
    p.inv[i] = null;
    if (p.known.includes(it.skill)) { this.msg(s.name + ' kennst du schon', '#ccc'); return; }
    p.known.push(it.skill);
    const free = p.bar.indexOf(null);
    if (free >= 0) p.bar[free] = it.skill;
    this.msg('Neue Fertigkeit: ' + s.name + (free >= 0 ? ' (Taste ' + skillKey(free) + ')' : ' – im Fertigkeiten-Fenster (K) ablegen'), '#2ed8c3');
    Sfx.play('level'); game.save();
  },

  equip(i) {
    const p = player, it = p.inv[i], slots = SLOT_OF[it.slot];
    if (it.slot === 'weapon' && !CLASSES[p.cls].weapons.includes((BASE_BY_NAME[it.base] || {}).kind)) { this.msg(CLASSES[p.cls].name + ' kann diese Waffe nicht führen', '#f99'); return; }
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
    if (!equipped && it.slot !== 'skill') { // Vergleich mit Angelegtem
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
    const sw = 54, sx = VW / 2 - (5 * sw) / 2 + 3, sy = H.top + 20;
    for (let i = 0; i < 5; i++) this.skillSlot(sx + i * sw, sy, i);
    if (p.form) text(FORMS[p.form].name.toUpperCase(), sx - 100, H.top - 8, { size: 13, color: FORMS[p.form].col, align: 'right', bold: true });
    // Fläschchen links davon
    p.flasks.forEach((f, i) => this.flask(sx - 88 + i * 36, sy - 4, f, String(i + 1)));
    // Menü-Knöpfe rechts davon
    const mb = [['inv', 'Inventar', 'I', () => { this.invOpen = !this.invOpen; }], ['char', 'Charakter', 'C', () => { this.charOpen = !this.charOpen; }],
      ['tree', 'Passivbaum', 'P', () => { this.treeOpen = !this.treeOpen; }], ['skills', 'Fertigkeiten', 'K', () => { this.skillsOpen = !this.skillsOpen; }], ['help', 'Hilfe', 'H', () => { this.helpOpen = true; }]];
    const bx = sx + 5 * sw + 18;
    mb.forEach(([icon, name, key, fn], i) => this.menuButton(bx + (i % 3) * 30, sy + Math.floor(i / 3) * 26, icon, `${name} (${key})`, fn));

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

  skillSlot(x, y, i) {
    const id = activeBar()[i], S = 48, cx = x + S / 2, cy = y + S / 2, key = skillKey(i);
    const hov = Input.mx >= x && Input.mx < x + S && Input.my >= y && Input.my < y + S;
    ctx.fillStyle = '#050403'; ctx.fillRect(x - 3, y - 3, S + 6, S + 6);
    if (!id) {
      ctx.fillStyle = '#0e0b08'; ctx.fillRect(x, y, S, S);
      text('frei', cx, cy + 4, { size: 11, color: '#4a4030', align: 'center' });
    } else {
      const s = SKILLS[id], cd = player.cds[id] || 0;
      const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, S * 0.75);
      bg.addColorStop(0, s.col + '55'); bg.addColorStop(1, '#0e0b08');
      ctx.fillStyle = bg; ctx.fillRect(x, y, S, S);
      drawSkillIcon(id, cx, cy);
      if (cd > 0) {
        const k = Math.min(1, cd / (s.cd * (1 - player.st.cdr / 100)));
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, S, S); ctx.clip();
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, S, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.closePath(); ctx.fill();
        ctx.restore();
        text(cd.toFixed(1).replace('.', ','), cx, cy + 6, { size: 16, color: '#fff', align: 'center', bold: true });
      }
      if (player.mana < s.mana) { ctx.fillStyle = 'rgba(20,40,160,0.5)'; ctx.fillRect(x, y, S, S); }
      if (s.mana) text(String(s.mana), x + S - 3, y + 11, { size: 10, color: '#8ab0ff', align: 'right', bold: true });
      if (hov) this.hudTip = { lines: skillLines(id, key), x: x - 70, y: y - 220 };
    }
    ctx.lineWidth = 2; ctx.strokeStyle = goldGrad(x, y, x + S, y + S); ctx.strokeRect(x - 1, y - 1, S + 2, S + 2);
    if (hov) { ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, S - 3, S - 3); }
    if (hov && !id) this.hudTip = { lines: [{ t: 'Freier Platz', c: '#e8d6a8', bold: true }, { t: 'Finde Fertigkeitsrunen und lege sie', c: '#aaa' }, { t: 'im Fertigkeiten-Fenster (K) hier ab.', c: '#aaa' }], x: x - 70, y: y - 100 };
    const kw = textW(key, 10, true) + 8;
    ctx.fillStyle = 'rgba(8,6,4,0.92)'; ctx.fillRect(x + S / 2 - kw / 2, y + S - 7, kw, 13);
    ctx.strokeStyle = '#8a6a30'; ctx.lineWidth = 1; ctx.strokeRect(x + S / 2 - kw / 2 + 0.5, y + S - 6.5, kw - 1, 12);
    text(key, x + S / 2, y + S + 3, { size: 10, color: '#ffe9a8', align: 'center', bold: true, shadow: false });
    if (!player.form) this.buttons.push({ r: [x, y, S, S], fn: () => { this.skillsOpen = true; this.skillSel = i; } });
  },

  menuButton(x, y, icon, name, fn) {
    const r = [x, y, 26, 22], hov = this.inRect(r);
    ctx.fillStyle = hov ? '#3a2c1a' : '#16110c'; ctx.fillRect(...r);
    ctx.strokeStyle = hov ? '#f0d08a' : '#6a5028'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 25, 21);
    const c = hov ? '#ffe9a8' : '#b89a60', mx = x + 13, my = y + 11;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.5;
    if (icon === 'inv') { ctx.strokeRect(mx - 6, my - 3, 12, 9); ctx.beginPath(); ctx.arc(mx, my - 3, 3.5, Math.PI, 0); ctx.stroke(); }
    else if (icon === 'char') { circle(mx, my - 4, 3); ctx.beginPath(); ctx.arc(mx, my + 7, 6, Math.PI, 0); ctx.fill(); }
    else if (icon === 'skills') { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.52; ctx.lineTo(mx + Math.cos(a) * 7, my + Math.sin(a) * 7); } ctx.closePath(); ctx.stroke(); circle(mx, my, 2.2); }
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
    text(CLASSES[player.cls].name, x + w / 2, y + 32, { size: 20, color: CLASSES[player.cls].col, align: 'center', bold: true });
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
      ['W A S D', 'Laufen (auch beim Angreifen)'], ['Linksklick (halten)', 'Grundangriff Richtung Maus, Beute'], ['RMT / Q / E / R', 'Fertigkeiten der Leiste'],
    ] : [
      ['Linksklick (halten)', 'Laufen, Gegner angreifen, Beute'], ['Shift + Linksklick', 'Angreifen, ohne zu laufen'], ['RMT / Q / W / E', 'Fertigkeiten der Leiste'],
    ];
    rows.push(['1 / 2', 'Lebens- / Manafläschchen'], ['I / C / P / K', 'Inventar / Charakter / Passivbaum / Fertigk.'], ['Tab', 'Große Karte'],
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

  closeAll() { this.invOpen = this.charOpen = this.treeOpen = this.helpOpen = this.mapBig = this.optionsOpen = this.skillsOpen = false; this.confirm = null; this.msgs = []; },

  // ----- Fertigkeiten-Fenster (K) -----
  skillsRect() { const w = 540, h = 430; return [10 + (this.charOpen ? 300 : 0), Math.max(10, (VH - 150 - h) / 2), w, h]; },
  drawSkills() {
    const [x, y, w, h] = this.skillsRect(), p = player, tips = [];
    ornateFrame(x, y, w, h);
    text('Fertigkeiten', x + w / 2, y + 32, { size: 20, color: '#e8d6a8', align: 'center', bold: true });
    const locked = !!p.form;
    if (this.skillSel == null) this.skillSel = 4;
    for (let i = 0; i < 5; i++) {
      const r = [x + 34 + i * 96, y + 56, 64, 64], id = p.bar[i], sel = this.skillSel === i && !locked, hov = this.inRect(r);
      ctx.fillStyle = sel ? '#3a2c16' : '#120e0a'; ctx.fillRect(...r);
      if (id) drawSkillIcon(id, r[0] + 32, r[1] + 32, 1.2); else text('frei', r[0] + 32, r[1] + 37, { size: 13, color: '#5a5040', align: 'center' });
      ctx.strokeStyle = sel ? '#ffe9a8' : hov ? '#c9a440' : '#5a4528'; ctx.lineWidth = sel ? 2.5 : 1.5; ctx.strokeRect(r[0], r[1], r[2], r[3]);
      text(skillKey(i), r[0] + 32, r[1] + 82, { size: 12, color: '#ffe9a8', align: 'center', bold: true });
      text(id ? SKILLS[id].name : '–', r[0] + 32, r[1] + 98, { size: 11, color: '#a89878', align: 'center' });
      if (!locked) this.buttons.push({ r, fn: () => { this.skillSel = i; } });
      if (hov && id) tips.push(id);
    }
    ctx.fillStyle = 'rgba(160,120,60,0.35)'; ctx.fillRect(x + 20, y + 172, w - 40, 1);
    if (locked) text('In Gestalt sind die Fertigkeiten fest. Nimm Menschengestalt an, um zu tauschen.', x + w / 2, y + 196, { size: 13, color: '#d08a50', align: 'center' });
    else text(`Platz ${skillKey(this.skillSel)} gewählt – klicke eine Fertigkeit an, um sie dort abzulegen`, x + w / 2, y + 196, { size: 13, color: '#a89878', align: 'center' });
    const known = p.known.filter(id => SKILLS[id]);
    known.forEach((id, k) => {
      const r = [x + 30 + (k % 8) * 61, y + 214 + Math.floor(k / 8) * 64, 52, 52], hov = this.inRect(r), on = p.bar.includes(id);
      ctx.fillStyle = on ? '#1e1a12' : '#120e0a'; ctx.fillRect(...r);
      drawSkillIcon(id, r[0] + 26, r[1] + 26);
      ctx.strokeStyle = hov ? '#ffe9a8' : on ? '#8a6a30' : '#3a2e1e'; ctx.lineWidth = hov ? 2 : 1; ctx.strokeRect(r[0], r[1], r[2], r[3]);
      if (on) { ctx.fillStyle = '#c9a440'; circle(r[0] + r[2] - 6, r[1] + 6, 3); }
      if (!locked) this.buttons.push({ r, fn: () => this.assignSkill(id) });
      if (hov) tips.push(id);
    });
    const left = runePool(p.cls).filter(id => !p.known.includes(id)).length;
    text(left ? `${left} weitere Fertigkeiten warten als Runen in der Tiefe` : 'Du kennst alle Fertigkeiten deiner Klasse', x + w / 2, y + h - 20, { size: 12, color: '#2ed8c3', align: 'center' });
    if (tips.length) this.tooltip(skillLines(tips[0]), Input.mx + 18, Input.my + 10);
  },
  assignSkill(id) {
    const p = player, i = this.skillSel, j = p.bar.indexOf(id);
    if (j === i) return;
    if (j >= 0) p.bar[j] = p.bar[i];
    p.bar[i] = id; Sfx.play('pickup'); game.save();
  },

  // ----- Bestätigungsfenster -----
  drawConfirm() {
    const c = this.confirm, w = 440, h = 190, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
    this.buttons.length = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, VW, VH);
    ornateFrame(x, y, w, h, '#120e0b');
    text(c.title, VW / 2, y + 40, { size: 20, color: '#ffb080', align: 'center', bold: true });
    wrapText(c.text, w - 60, 14).forEach((l, i) => text(l, VW / 2, y + 72 + i * 19, { size: 14, color: '#ccc', align: 'center' }));
    this.button(c.yesLabel || 'Ja', VW / 2 - 180, y + h - 62, 160, 42, () => { this.confirm = null; c.yes(); });
    this.button('Abbrechen', VW / 2 + 20, y + h - 62, 160, 42, () => { this.confirm = null; });
  },

  // ----- Titel, Spielstände, Klassenwahl -----
  drawTitle() {
    ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, VW, VH);
    const g = ctx.createRadialGradient(VW / 2, VH * 0.62, 10, VW / 2, VH * 0.62, VH * 0.7);
    g.addColorStop(0, 'rgba(140,50,15,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (const e of game.embers) { ctx.fillStyle = `rgba(255,${(120 + e.h * 100) | 0},40,${e.a})`; ctx.fillRect(e.x, e.y, 2, 2); }
    if (game.menu === 'main') {
      text('ASCHENREICH', VW / 2, VH * 0.27, { size: Math.min(86, VW / 9), color: '#e8c070', align: 'center', bold: true });
      text('Ein isometrisches Action-Rollenspiel', VW / 2, VH * 0.27 + 40, { size: 18, color: '#a89878', align: 'center', italic: true });
      const bw = 300, bx = VW / 2 - bw / 2; let by = VH * 0.46;
      this.button('Spielen', bx, by, bw, 54, () => { game.menu = 'slots'; }); by += 68;
      this.button('Optionen', bx, by, bw, 48, () => { this.optionsOpen = true; }); by += 62;
      this.button('Steuerung', bx, by, bw, 48, () => { this.helpOpen = true; });
    } else {
      text('ASCHENREICH', VW / 2, 58, { size: 40, color: '#e8c070', align: 'center', bold: true });
      if (game.menu === 'slots') this.drawSlots(); else this.drawClassPick();
    }
    text(`Version ${GAME_VERSION}`, VW - 12, VH - 12, { size: 11, color: '#4a4030', align: 'right' });
    if (this.optionsOpen) { this.buttons.length = 0; this.drawOptions(); }
    if (this.helpOpen) { this.buttons.length = 0; this.drawHelp(); }
    if (this.confirm) this.drawConfirm();
  },

  drawSlots() {
    text('Wähle einen Spielstand', VW / 2, 96, { size: 18, color: '#a89878', align: 'center', italic: true });
    const cw = Math.min(300, (VW - 120) / 3), ch = Math.min(400, VH - 230), gap = 24, x0 = VW / 2 - (cw * 3 + gap * 2) / 2, y = 122;
    for (let n = 1; n <= SLOT_COUNT; n++) {
      const x = x0 + (n - 1) * (cw + gap), d = game.savedInfo(n), cx = x + cw / 2;
      ornateFrame(x, y, cw, ch, d ? 'rgba(20,15,11,0.95)' : 'rgba(12,10,8,0.9)');
      text(`SPIELSTAND ${n}`, cx, y + 28, { size: 12, color: '#8a7a5a', align: 'center', bold: true });
      if (d) {
        const C = CLASSES[d.cls];
        const g2 = ctx.createRadialGradient(cx, y + ch * 0.5, 4, cx, y + ch * 0.5, cw * 0.5);
        g2.addColorStop(0, C.col + '33'); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(x + 4, y + 40, cw - 8, ch - 150);
        drawPreview(d.cls, null, cx, y + ch - 150, Math.min(3.4, (ch - 150) / 60));
        text(C.name, cx, y + ch - 110, { size: 22, color: C.col, align: 'center', bold: true });
        text(`Stufe ${d.level}  ·  Tiefe ${d.depth}`, cx, y + ch - 88, { size: 14, color: '#cfc0a0', align: 'center' });
        this.button('Spielen', x + 20, y + ch - 68, cw - 40, 40, () => game.continueGame(n));
        const del = [x + cw - 30, y + 12, 20, 20], hov = this.inRect(del);
        text('✕', del[0] + 10, del[1] + 15, { size: 15, color: hov ? '#ff7060' : '#6a5040', align: 'center', bold: true });
        this.buttons.push({ r: del, fn: () => { this.confirm = { title: 'Spielstand löschen?', text: `${C.name}, Stufe ${d.level}, wird endgültig gelöscht. Das kann man nicht rückgängig machen.`, yesLabel: 'Löschen', yes: () => game.deleteSlot(n) }; } });
      } else {
        text('+', cx, y + ch / 2 - 10, { size: 64, color: '#3a3020', align: 'center', bold: true });
        text('Leerer Spielstand', cx, y + ch / 2 + 30, { size: 15, color: '#6a5a40', align: 'center' });
        this.button('Neuer Charakter', x + 20, y + ch - 68, cw - 40, 40, () => { game.pickSlot = n; game.menu = 'classes'; });
      }
    }
    this.button('Zurück', VW / 2 - 100, y + ch + 22, 200, 44, () => { game.menu = 'main'; });
  },

  drawClassPick() {
    text('Wähle deine Klasse', VW / 2, 96, { size: 18, color: '#a89878', align: 'center', italic: true });
    const gap = 16, cw = Math.min(280, (VW - 60 - gap * 3) / 4), ch = Math.min(480, VH - 210), x0 = VW / 2 - (cw * 4 + gap * 3) / 2, y = 116;
    CLASS_ORDER.forEach((id, i) => {
      const C = CLASSES[id], x = x0 + i * (cw + gap), cx = x + cw / 2, sel = game.pickCls === id, r = [x, y, cw, ch], hov = this.inRect(r);
      ornateFrame(x, y, cw, ch, sel ? 'rgba(34,24,14,0.97)' : 'rgba(14,11,9,0.94)');
      if (sel || hov) { ctx.strokeStyle = sel ? C.col : 'rgba(255,230,170,0.4)'; ctx.lineWidth = sel ? 3 : 1.5; ctx.strokeRect(x - 3, y - 3, cw + 6, ch + 6); }
      text(C.name, cx, y + 36, { size: 22, color: C.col, align: 'center', bold: true });
      text(C.role, cx, y + 56, { size: 12, color: '#8a7a5a', align: 'center' });
      const g2 = ctx.createRadialGradient(cx, y + 150, 4, cx, y + 150, cw * 0.55);
      g2.addColorStop(0, C.col + (sel ? '44' : '22')); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(x + 4, y + 64, cw - 8, 180);
      let form = null;
      if (id === 'druide') form = [null, 'bear', 'tiger'][Math.floor(game.time / 2.5) % 3];
      const sc = Math.min(2.9, cw / 90) * (form === 'bear' ? 0.7 : form === 'tiger' ? 0.8 : 1);
      drawPreview(id, form, cx - (form ? 6 : 0), y + 226, sc, false);
      if (form) text(FORMS[form].name, cx, y + 244, { size: 11, color: FORMS[form].col, align: 'center', italic: true });
      wrapText(C.lore, cw - 30, 13).forEach((l, k) => text(l, cx, y + 266 + k * 17, { size: 13, color: '#b8a888', align: 'center', italic: true }));
      const sy = y + ch - 118;
      ctx.fillStyle = 'rgba(160,120,60,0.3)'; ctx.fillRect(x + 16, sy - 12, cw - 32, 1);
      C.bar.filter(Boolean).forEach((sid, k) => {
        drawSkillIcon(sid, x + 30, sy + 8 + k * 22, 0.42);
        text(SKILLS[sid].name, x + 46, sy + 13 + k * 22, { size: 13, color: '#d8c8a8' });
      });
      this.buttons.push({ r, fn: () => { game.pickCls = id; } });
    });
    this.button('Zurück', VW / 2 - 330, y + ch + 22, 200, 46, () => { game.menu = 'slots'; });
    this.button(`${CLASSES[game.pickCls].name} – Abenteuer beginnen`, VW / 2 - 110, y + ch + 22, 440, 46, () => game.newGame(game.pickCls, game.pickSlot));
  },

  drawPause() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    text('Pause', VW / 2, VH * 0.3, { size: 40, color: '#e8d6a8', align: 'center', bold: true });
    const bw = 280, bx = VW / 2 - bw / 2;
    this.button('Fortsetzen', bx, VH * 0.4, bw, 48, () => { game.paused = false; });
    this.button('Optionen', bx, VH * 0.4 + 62, bw, 48, () => { this.optionsOpen = true; });
    this.button('Speichern & Hauptmenü', bx, VH * 0.4 + 124, bw, 48, () => game.toTitle());
  },

  drawDeath() {
    ctx.fillStyle = 'rgba(30,0,0,0.55)'; ctx.fillRect(0, 0, VW, VH);
    text('DU BIST GESTORBEN', VW / 2, VH * 0.36, { size: 48, color: '#d02020', align: 'center', bold: true });
    text('Du verlierst 10 % der Erfahrung dieser Stufe.', VW / 2, VH * 0.36 + 40, { size: 16, color: '#c8a8a8', align: 'center' });
    const bw = 320;
    this.button(`In Tiefe ${Level.depth} wiedererwachen`, VW / 2 - bw / 2, VH * 0.5, bw, 54, () => game.respawn());
  },
};

