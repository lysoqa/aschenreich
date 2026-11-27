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
  const L = [{ t: s.name, c: C_TEXT, size: 16, bold: true }, { t: { attack: 'Angriff', spell: 'Zauber', form: 'Gestalt-Angriff', buff: 'Fähigkeit' }[s.type] + (key ? ' · Taste ' + key : ''), c: '#888' }, { sep: true }];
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

// ----- Pixel-Rahmen im Stil: Lila mit Limetten-Ecken -----
function goldGrad() { return C_BORDER; }
function diamond(x, y, r, fill) { // kleine Pixel-Raute
  const light = typeof fill === 'string' && /d8b060|c9a440|ffe9a8|f0d08a|d8b050/.test(fill);
  ctx.fillStyle = light ? C_LIME : C_DARK;
  r = Math.max(1, Math.round(r / 2));
  for (let dy = -r; dy <= r; dy++) { const w = r - Math.abs(dy); ctx.fillRect(Math.round(x) - w * 2, Math.round(y) + dy * 2, w * 4 + 2, 2); }
}
function pframe(x, y, w, h, o = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = C_DARK; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = o.fill || C_PANEL; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = o.border || C_BORDER;
  ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
  if (o.inner !== false) { ctx.fillStyle = C_BORDER2; ctx.fillRect(x + 2, y + 2, w - 4, 2); }
  if (o.corners !== false) {
    ctx.fillStyle = o.corner || C_LIME; const L = o.cl || 8;
    for (const [cx, cy, sx, sy] of [[x - 2, y - 2, 1, 1], [x + w + 2, y - 2, -1, 1], [x - 2, y + h + 2, 1, -1], [x + w + 2, y + h + 2, -1, -1]]) {
      ctx.fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - 2, L, 2);
      ctx.fillRect(sx > 0 ? cx : cx - 2, sy > 0 ? cy : cy - L, 2, L);
    }
  }
}
function ornateFrame(x, y, w, h, bg) { pframe(x, y, w, h, { fill: bg && bg.startsWith('#') ? bg : C_PANEL }); }
function pbar(x, y, w, h, k, col, dark) {
  ctx.fillStyle = C_DARK; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = dark; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  const fw = Math.round((w - 4) * clamp(k, 0, 1));
  ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, fw, h - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, y + 2, fw, 2);
}

const UI = {
  invOpen: false, charOpen: false, treeOpen: false, helpOpen: false, mapBig: false, optionsOpen: false, skillsOpen: false, skillSel: 4, confirm: null,
  capture: false, buttons: [], hoverInv: null, msgs: [], hudTip: null,

  msg(t, col = C_LIME) { const old = this.msgs.find(m => m.t === t); if (old) { old.time = 3.5; return; } this.msgs.push({ t, col, time: 3.5 }); if (this.msgs.length > 4) this.msgs.shift(); },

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

  // ----- Maße der Leisten -----
  hud() {
    const sw = 50, bw = 5 * sw + 14, bx = Math.round(VW / 2 - bw / 2), by = Math.round(VH - 74);
    return { sw, bar: [bx, by, bw, 64], hp: [14, VH - 66, 250, 52], menu: [bx + bw + 14, by + 6, 92, 50] };
  },
  overHud() {
    const h = this.hud();
    if (this.inRect(h.bar) || this.inRect(h.hp) || this.inRect(h.menu) || this.inRect([h.hp[0] + h.hp[2] + 4, h.hp[1], 80, h.hp[3]])) return true;
    return Passives.points() > 0 && this.inRect([h.bar[0], h.bar[1] - 28, 200, 22]);
  },

  // ----- Tooltip -----
  tooltip(lines, x, y, header) {
    const pad = 10, lh = l => l.sep ? 8 : fontK(l.size || 14) * 7 + 6;
    let w = 0, h = pad * 2;
    for (const l of lines) { if (!l.sep) w = Math.max(w, textW(l.t, l.size || 14)); h += lh(l); }
    if (header) h += 16;
    w = Math.max(w + pad * 2, 180);
    x = Math.round(clamp(x, 6, VW - w - 6)); y = Math.round(clamp(y, 6, VH - h - 6));
    const border = lines[0] && lines[0].c && lines[0].c.startsWith('#') ? lines[0].c : C_BORDER;
    pframe(x, y, w, h, { border, corners: false, fill: '#170926' });
    let cy = y + pad;
    if (header) { text(header, x + w / 2, cy + 7, { size: 12, color: C_LIGHT, align: 'center' }); cy += 16; }
    for (const l of lines) {
      if (l.sep) { ctx.fillStyle = C_BORDER2; ctx.fillRect(x + 10, cy + 3, w - 20, 2); cy += 8; continue; }
      text(l.t, x + w / 2, cy + fontK(l.size || 14) * 7, { size: l.size || 14, color: l.c, align: 'center' });
      cy += lh(l);
    }
    return { w, h, x, y };
  },

  itemTooltip(it, equipped) {
    const L = itemLines(it);
    if (!equipped && this.invOpen) L.push({ sep: true }, { t: 'Klick: anlegen · Strg+Klick: zerstören', c: '#8a6ab0', size: 12 });
    const box = this.tooltip(L, Input.mx + 18, Input.my + 12);
    if (!equipped && it.slot !== 'skill') {
      const cur = SLOT_OF[it.slot].map(s => player.equip[s]).find(Boolean);
      if (cur) {
        const L2 = itemLines(cur); let w2 = 180; for (const l of L2) if (!l.sep) w2 = Math.max(w2, textW(l.t, l.size || 14) + 20);
        let x2 = box.x - w2 - 10; if (x2 < 6) x2 = box.x + box.w + 10;
        this.tooltip(L2, x2, box.y, 'Angelegt');
      }
    }
  },

  // ----- HUD -----
  drawHud() {
    const p = player, st = p.st, H = this.hud();
    this.hudTip = null;
    // Roter Rand bei wenig Leben oder Treffer
    const danger = p.hitFlash > 0 ? p.hitFlash * 2.4 : p.life / st.maxLife < 0.3 ? (0.35 + Math.sin(game.time * 6) * 0.2) : 0;
    if (danger > 0) { ctx.fillStyle = `rgba(217,69,59,${Math.min(0.7, danger)})`; ctx.fillRect(0, 0, VW, 6); ctx.fillRect(0, VH - 6, VW, 6); ctx.fillRect(0, 0, 6, VH); ctx.fillRect(VW - 6, 0, 6, VH); }

    // Oben links: Stufe + Erfahrung + Gebiet
    const need = xpNeed(p.level), k = Math.min(1, p.xp / need);
    pframe(14, 14, 64, 28);
    text('LV ' + p.level, 46, 35, { size: 15, color: C_LIME, align: 'center' });
    pbar(86, 22, 200, 14, k, C_LIME, '#1a2a0e');
    text(Math.floor(k * 100) + '%', 186, 33, { size: 12, color: C_DARK, align: 'center', shadow: false });
    if (this.inRect([14, 14, 272, 28])) this.hudTip = { lines: [{ t: 'Stufe ' + p.level, c: C_LIME }, { t: 'Erfahrung: ' + p.xp + ' / ' + need, c: C_TEXT }], x: 20, y: 50 };
    text(`Tiefe ${Level.depth} · ${Level.name}`, 16, 62, { size: 15, color: C_LIGHT });
    text(`${enemies.filter(e => e.alive).length} Monster`, 16, 78, { size: 12, color: '#8a6ab0' });
    if (!game.portalOpen) { ctx.globalAlpha = 0.6 + Math.sin(game.time * 3) * 0.35; text('Besiege den Wächter, um das Portal zu öffnen', 16, 94, { size: 12, color: '#ff8a2a' }); ctx.globalAlpha = 1; }

    // Unten links: Leben, Mana, Fläschchen
    const [hx, hy, hw, hh] = H.hp;
    pframe(hx, hy, hw, hh);
    pbar(hx + 8, hy + 8, hw - 16, 18, p.life / st.maxLife, p.flasks[0].active > 0 ? '#ff6a5a' : '#d9453b', '#3a0a14');
    text(`${Math.ceil(p.life)}/${st.maxLife}`, hx + hw / 2, hy + 22, { size: 12, color: C_TEXT, align: 'center' });
    pbar(hx + 8, hy + 30, hw - 16, 14, p.mana / st.maxMana, p.flasks[1].active > 0 ? '#8ab0ff' : '#4a6ae0', '#0e1240');
    text(`${Math.floor(p.mana)}/${st.maxMana}`, hx + hw / 2, hy + 41, { size: 12, color: C_TEXT, align: 'center' });
    if (this.inRect([hx, hy, hw, 28])) this.hudTip = { lines: [{ t: 'Leben', c: '#d9453b' }, { t: `${Math.ceil(p.life)} / ${st.maxLife}`, c: C_TEXT }], x: hx, y: hy - 70 };
    else if (this.inRect([hx, hy + 28, hw, 24])) this.hudTip = { lines: [{ t: 'Mana', c: '#8ab0ff' }, { t: `${Math.floor(p.mana)} / ${st.maxMana}`, c: C_TEXT }], x: hx, y: hy - 70 };
    p.flasks.forEach((f, i) => this.flask(hx + hw + 12 + i * 34, hy + 4, f, String(i + 1)));

    // Unten Mitte: Fertigkeiten
    const [bx, by, bw, bh] = H.bar;
    pframe(bx, by, bw, bh);
    for (let i = 0; i < 5; i++) this.skillSlot(bx + 9 + i * H.sw, by + 8, i);
    if (p.form) text(FORMS[p.form].name, bx, by - 12, { size: 12, color: FORMS[p.form].col });

    // Menü-Knöpfe rechts daneben
    const mb = [['inv', 'Inventar', 'I', () => { this.invOpen = !this.invOpen; }], ['char', 'Charakter', 'C', () => { this.charOpen = !this.charOpen; }],
      ['tree', 'Passivbaum', 'P', () => { this.treeOpen = !this.treeOpen; }], ['skills', 'Fertigkeiten', 'K', () => { this.skillsOpen = !this.skillsOpen; }], ['help', 'Hilfe', 'H', () => { this.helpOpen = true; }]];
    const [mx, my] = H.menu;
    mb.forEach(([icon, name, key, fn], i) => this.menuButton(mx + (i % 3) * 32, my + Math.floor(i / 3) * 28, icon, `${name} (${key})`, fn));

    // Passivpunkte
    const pts = Passives.points();
    if (pts > 0) {
      const x = bx + bw - 190, y = by - 30, on = Math.floor(game.time * 3) % 2;
      pframe(x, y, 190, 20, { fill: on ? '#2a3a0e' : C_PANEL, border: C_LIME, corners: false });
      text(`+${pts} Passivpunkt${pts > 1 ? 'e' : ''} (P)`, x + 95, y + 14, { size: 12, color: C_LIME, align: 'center' });
      this.buttons.push({ r: [x, y, 190, 20], fn: () => { this.treeOpen = true; } });
    }
    if (this.hudTip) this.tooltip(this.hudTip.lines, this.hudTip.x, this.hudTip.y);
  },

  flask(x, y, f, key) {
    const w = 26, h = 34, ratio = f.charges / f.max, usable = f.charges >= f.use;
    const col = f.kind === 'life' ? '#d9453b' : '#4a6ae0', dark = f.kind === 'life' ? '#3a0a14' : '#0e1240';
    // Flasche aus Pixel-Blöcken
    ctx.fillStyle = C_DARK; ctx.fillRect(x + 7, y - 2, 12, 10); ctx.fillRect(x - 2, y + 6, w + 4, h - 4);
    ctx.fillStyle = '#8a6040'; ctx.fillRect(x + 9, y, 8, 4);
    ctx.fillStyle = usable ? C_BORDER : C_BORDER2; ctx.fillRect(x + 9, y + 4, 8, 4); ctx.fillRect(x, y + 8, w, h - 8);
    ctx.fillStyle = dark; ctx.fillRect(x + 2, y + 10, w - 4, h - 12);
    const fh = Math.round((h - 12) * ratio);
    ctx.fillStyle = f.active > 0 && Math.floor(game.time * 8) % 2 ? '#ffffff' : col; ctx.fillRect(x + 2, y + h - 2 - fh, w - 4, fh);
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x + 4, y + 12, 2, h - 16);
    text(key, x + w / 2, y + h + 12, { size: 12, color: usable ? C_LIME : '#5a3a7a', align: 'center' });
    if (this.inRect([x, y, w, h])) {
      this.hudTip = { lines: [{ t: f.name, c: col }, { t: `Ladungen: ${f.charges} / ${f.max} (verbraucht ${f.use})`, c: C_TEXT },
        { t: `Stellt ${Math.round(f.amount * 100)}% ${f.kind === 'life' ? 'Leben' : 'Mana'} in ${String(f.dur).replace('.', ',')} s wieder her`, c: '#8888ff' }, { t: 'Lädt sich durch Tötungen auf', c: '#8a6ab0' }], x: x - 80, y: y - 110 };
    }
  },

  skillSlot(x, y, i) {
    const id = activeBar()[i], S = 40, cx = x + S / 2, cy = y + S / 2, key = skillKey(i);
    const hov = this.inRect([x, y, S, S]);
    ctx.fillStyle = C_DARK; ctx.fillRect(x - 2, y - 2, S + 4, S + 4);
    ctx.fillStyle = hov ? C_LIGHT : C_BORDER; ctx.fillRect(x, y, S, S);
    ctx.fillStyle = id ? '#241040' : '#170926'; ctx.fillRect(x + 2, y + 2, S - 4, S - 4);
    if (id) {
      const s = SKILLS[id], cd = player.cds[id] || 0;
      drawSkillIcon(id, cx, cy, 0.85);
      if (cd > 0) {
        const k = Math.min(1, cd / (s.cd * (1 - player.st.cdr / 100)));
        ctx.fillStyle = 'rgba(20,8,31,0.75)'; ctx.fillRect(x + 2, y + 2 + Math.round((S - 4) * (1 - k)), S - 4, Math.round((S - 4) * k));
        text(cd < 10 ? cd.toFixed(1).replace('.', ',') : String(Math.ceil(cd)), cx, cy + 4, { size: 12, color: C_TEXT, align: 'center' });
      }
      if (player.mana < s.mana) { ctx.fillStyle = 'rgba(40,60,200,0.45)'; ctx.fillRect(x + 2, y + 2, S - 4, S - 4); }
      if (s.mana) text(String(s.mana), x + S - 3, y + 10, { size: 12, color: '#8ab0ff', align: 'right' });
      if (hov) this.hudTip = { lines: skillLines(id, key), x: x - 70, y: y - 210 };
    } else {
      text('frei', cx, cy + 4, { size: 12, color: '#5a3a7a', align: 'center' });
      if (hov) this.hudTip = { lines: [{ t: 'Freier Platz', c: C_LIME }, { t: 'Finde Fertigkeitsrunen und lege sie', c: C_TEXT }, { t: 'im Fertigkeiten-Fenster (K) hier ab.', c: C_TEXT }], x: x - 70, y: y - 100 };
    }
    text(key, cx, y + S + 13, { size: 12, color: C_LIME, align: 'center' });
    if (!player.form) this.buttons.push({ r: [x, y, S, S], fn: () => { this.skillsOpen = true; this.skillSel = i; } });
  },

  menuButton(x, y, icon, name, fn) {
    const r = [x, y, 28, 24], hov = this.inRect(r);
    pframe(x, y, 28, 24, { border: hov ? C_LIME : C_BORDER, corners: false, inner: false, fill: hov ? '#2e1247' : C_PANEL });
    const c = hov ? C_LIME : C_LIGHT, mx = x + 14, my = y + 12;
    ctx.fillStyle = c;
    const px = (a, b, w = 2, h = 2) => ctx.fillRect(mx + a, my + b, w, h);
    if (icon === 'inv') { px(-6, -2, 12, 2); px(-6, -2, 2, 8); px(4, -2, 2, 8); px(-6, 4, 12, 2); px(-2, -6, 4, 2); px(-4, -6, 2, 4); px(2, -6, 2, 4); }
    else if (icon === 'char') { px(-2, -7, 4, 4); px(-6, 0, 12, 6); }
    else if (icon === 'skills') { px(-4, -6, 8, 2); px(-6, -4, 2, 8); px(4, -4, 2, 8); px(-4, 4, 8, 2); px(-1, -1, 2, 2); }
    else if (icon === 'tree') { px(-1, -1, 3, 3); px(-1, -7, 2, 6); px(-7, 3, 6, 2); px(2, 3, 6, 2); px(-2, -8, 4, 2); px(-8, 2, 2, 4); px(7, 2, 2, 4); }
    else text('?', mx, my + 7, { size: 15, color: c, align: 'center', shadow: false });
    if (hov) this.hudTip = { lines: [{ t: name, c: C_LIME }], x: x - 60, y: y - 44 };
    this.buttons.push({ r, fn });
  },

  drawAreaPlaque() {},

  // ----- Inventar -----
  drawInventory() {
    const o = this.invOrigin(), p = player;
    ornateFrame(o.x, o.y, INV_W, INV_H);
    text('Inventar', o.x + INV_W / 2, o.y + 32, { size: 20, color: C_TEXT, align: 'center', bold: true });
    for (const k in EQUIP_SLOTS) {
      const r = this.slotRect(k), it = p.equip[k];
      ctx.fillStyle = it ? this.rarityBg(it) : '#170926'; ctx.fillRect(...r);
      ctx.strokeStyle = this.inRect(r) ? C_LIME : C_BORDER2; ctx.lineWidth = 1; ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      if (it) drawItemIcon(it, r[0] + r[2] / 2, r[1] + r[3] / 2, Math.min(r[2], r[3]) * 0.8);
      else text(EQUIP_SLOTS[k][4], r[0] + r[2] / 2, r[1] + r[3] / 2 + 4, { size: 10, color: '#5a3a7a', align: 'center', shadow: false });
    }
    for (let i = 0; i < p.inv.length; i++) {
      const r = this.gridRect(i), it = p.inv[i];
      ctx.fillStyle = it ? this.rarityBg(it) : '#170926'; ctx.fillRect(...r);
      ctx.strokeStyle = this.inRect(r) && it ? C_LIME : C_BORDER2; ctx.lineWidth = 1; ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      if (it) drawItemIcon(it, r[0] + r[2] / 2, r[1] + r[3] / 2, 26);
    }
    text('Klick: anlegen/ablegen · Strg+Klick: zerstören · I: schließen', o.x + INV_W / 2, o.y + INV_H - 14, { size: 11, color: '#5a3a7a', align: 'center' });
  },
  rarityBg(it) { return ['#241040', '#1c1a4a', '#3a3018', '#3a1a14', '#103a34'][it.rarity]; },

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
      text(r[0], x + 18, cy, { size: 13, color: C_LIGHT });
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
    ctx.fillStyle = C_LIME; circle(cx, cy, big ? 4 : 3);
    ctx.globalAlpha = 1;
    if (!big) { ctx.restore(); text('Tab: große Karte', x0 + w / 2, y0 + h + 14, { size: 10, color: '#5a3a7a', align: 'center' }); }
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
    const big = !!e.T.boss, w = big ? 420 : 280, h = big ? 18 : 14, x = Math.round(VW / 2 - w / 2), y = big ? 48 : 40;
    const col = ['#efe4d2', '#8888ff', '#ffd84a', '#ff8a2a'][e.rarity];
    text(e.name, VW / 2, y - 8, { size: big ? 16 : 15, color: col, align: 'center' });
    pframe(x, y, w, h, { corners: big, inner: false, fill: '#3a0a14' });
    ctx.fillStyle = '#d9453b'; ctx.fillRect(x + 2, y + 2, Math.round((w - 4) * e.life / e.maxLife), h - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, y + 2, Math.round((w - 4) * e.life / e.maxLife), 2);
    if (big) text(`${Math.ceil(e.life)} / ${Math.round(e.maxLife)}`, VW / 2, y + 13, { size: 12, color: C_TEXT, align: 'center' });
    if (e.mods.length) text(e.mods.join(' · '), VW / 2, y + h + 16, { size: 12, color: C_LIGHT, align: 'center' });
  },

  drawMessages(dt) {
    let y = VH * 0.26;
    for (const m of this.msgs) {
      m.time -= dt;
      ctx.globalAlpha = clamp(m.time, 0, 1);
      const w = textW(m.t, 18) + 40, x = Math.round(VW / 2 - w / 2);
      pframe(x, y - 22, w, 30, { corners: false, inner: false, fill: 'rgba(20,8,31,0.85)', border: C_BORDER2 });
      text(m.t, VW / 2, y - 1, { size: 18, color: m.col, align: 'center' });
      y += 40;
    }
    ctx.globalAlpha = 1;
    this.msgs = this.msgs.filter(m => m.time > 0);
  },

  // ----- Hilfe -----
  drawHelp() {
    const w = 540, h = 460, x = VW / 2 - w / 2, y = VH / 2 - h / 2, wasd = Settings.move === 'wasd';
    ornateFrame(x, y, w, h);
    text('Steuerung', VW / 2, y + 40, { size: 24, color: C_TEXT, align: 'center', bold: true });
    const rows = wasd ? [
      ['W A S D', 'Laufen (auch beim Angreifen)'], ['Linksklick (halten)', 'Grundangriff Richtung Maus, Beute'], ['RMT / Q / E / R', 'Fertigkeiten der Leiste'],
    ] : [
      ['Linksklick (halten)', 'Laufen, Gegner angreifen, Beute'], ['Shift + Linksklick', 'Angreifen, ohne zu laufen'], ['RMT / Q / W / E', 'Fertigkeiten der Leiste'],
    ];
    rows.push(['1 / 2', 'Lebens- / Manafläschchen'], ['I / C / P / K', 'Inventar / Charakter / Passivbaum / Fertigk.'], ['Tab', 'Große Karte'],
      ['Z', 'Normale Gegenstände ausblenden'], ['Esc', 'Fenster schließen / Pause / Optionen']);
    rows.forEach((r, i) => {
      text(r[0], x + 40, y + 88 + i * 28, { size: 15, color: C_LIME, bold: true });
      text(r[1], x + 215, y + 88 + i * 28, { size: 15, color: '#ccc' });
    });
    text(`Laufen mit ${wasd ? 'WASD' : 'der Maus'} – umstellbar in den Optionen.`, VW / 2, y + h - 64, { size: 13, color: C_LIME, align: 'center' });
    text('Finde das Portal in jeder Tiefe. Alle 3 Tiefen wartet ein Wächter.', VW / 2, y + h - 42, { size: 13, color: C_LIGHT, align: 'center' });
    text('Klicken zum Schließen', VW / 2, y + h - 18, { size: 12, color: '#777', align: 'center' });
  },

  // ----- Optionen -----
  drawOptions() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    const w = 480, h = 390, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
    ornateFrame(x, y, w, h, '#120e0b');
    text('Optionen', VW / 2, y + 42, { size: 26, color: C_TEXT, align: 'center', bold: true });
    text('Laufen', x + 40, y + 98, { size: 16, color: C_LIME, bold: true });
    const bw = 140;
    this.toggle('Maus', x + w - 40 - bw * 2 - 8, y + 76, bw, 34, Settings.move === 'mouse', () => { Settings.move = 'mouse'; Settings.save(); });
    this.toggle('WASD', x + w - 40 - bw, y + 76, bw, 34, Settings.move === 'wasd', () => { Settings.move = 'wasd'; Settings.save(); });
    text(Settings.move === 'wasd' ? 'Fertigkeiten: Q / E / R  ·  Angriff: Linksklick' : 'Fertigkeiten: Q / W / E  ·  Laufen: Linksklick', VW / 2, y + 132, { size: 12, color: '#8a6ab0', align: 'center' });
    text('Effekte', x + 40, y + 182, { size: 16, color: C_LIME, bold: true });
    const vx = x + w - 40 - bw * 2 - 8;
    this.toggle('−', vx, y + 160, 40, 34, false, () => { Sfx.setVolume(Math.max(0, Math.round((Settings.sfx - 0.1) * 10) / 10)); Settings.save(); Sfx.play('pickup'); });
    text(`${Math.round(Settings.sfx * 100)} %`, vx + 154, y + 183, { size: 18, color: '#fff', align: 'center', bold: true });
    this.toggle('+', vx + 268, y + 160, 40, 34, false, () => { Sfx.setVolume(Math.min(1, Math.round((Settings.sfx + 0.1) * 10) / 10)); Settings.save(); Sfx.play('pickup'); });
    text('Musik', x + 40, y + 240, { size: 16, color: C_LIME, bold: true });
    const setMusic = v => { Settings.music = Math.round(clamp(v, 0, 1) * 10) / 10; Music.setVolume(Settings.music); Settings.save(); };
    this.toggle('−', vx, y + 218, 40, 34, false, () => setMusic(Settings.music - 0.1));
    text(`${Math.round(Settings.music * 100)} %`, vx + 154, y + 241, { size: 18, color: '#fff', align: 'center', bold: true });
    this.toggle('+', vx + 268, y + 218, 40, 34, false, () => setMusic(Settings.music + 0.1));
    this.button('Zurück', VW / 2 - 100, y + h - 74, 200, 46, () => { this.optionsOpen = false; });
  },
  toggle(label, x, y, w, h, on, fn) {
    const r = [x, y, w, h], hov = this.inRect(r);
    pframe(x, y, w, h, { fill: on ? '#2a3a0e' : hov ? '#2e1247' : C_PANEL, border: on || hov ? C_LIME : C_BORDER, corners: false, inner: false });
    text(label, x + w / 2, y + h / 2 + 6, { size: 16, color: on ? C_LIME : C_TEXT, align: 'center', bold: true });
    this.buttons.push({ r, fn });
  },

  // ----- Knöpfe -----
  button(label, x, y, w, h, fn, sub) {
    const r = [x, y, w, h], hov = this.inRect(r);
    pframe(x, y, w, h, { fill: hov ? '#2e1247' : C_PANEL, border: hov ? C_LIME : C_BORDER });
    text(label, x + w / 2, y + (sub ? h / 2 : h / 2 + 7), { size: 18, color: hov ? C_LIME : C_TEXT, align: 'center', bold: true });
    if (sub) text(sub, x + w / 2, y + h / 2 + 18, { size: 12, color: C_LIGHT, align: 'center' });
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
    text('Fertigkeiten', x + w / 2, y + 32, { size: 20, color: C_TEXT, align: 'center', bold: true });
    const locked = !!p.form;
    if (this.skillSel == null) this.skillSel = 4;
    for (let i = 0; i < 5; i++) {
      const r = [x + 34 + i * 96, y + 56, 64, 64], id = p.bar[i], sel = this.skillSel === i && !locked, hov = this.inRect(r);
      ctx.fillStyle = sel ? '#2e1247' : '#170926'; ctx.fillRect(...r);
      if (id) drawSkillIcon(id, r[0] + 32, r[1] + 32, 1.2); else text('frei', r[0] + 32, r[1] + 37, { size: 13, color: '#5a3a7a', align: 'center' });
      ctx.strokeStyle = sel ? C_LIME : hov ? C_LIME : C_BORDER; ctx.lineWidth = sel ? 2.5 : 1.5; ctx.strokeRect(r[0], r[1], r[2], r[3]);
      text(skillKey(i), r[0] + 32, r[1] + 82, { size: 12, color: C_LIME, align: 'center', bold: true });
      text(id ? SKILLS[id].name : '–', r[0] + 32, r[1] + 98, { size: 11, color: C_LIGHT, align: 'center' });
      if (!locked) this.buttons.push({ r, fn: () => { this.skillSel = i; } });
      if (hov && id) tips.push(id);
    }
    ctx.fillStyle = 'rgba(160,120,60,0.35)'; ctx.fillRect(x + 20, y + 172, w - 40, 1);
    if (locked) text('In Gestalt sind die Fertigkeiten fest. Nimm Menschengestalt an, um zu tauschen.', x + w / 2, y + 196, { size: 13, color: '#ff8a2a', align: 'center' });
    else text(`Platz ${skillKey(this.skillSel)} gewählt – klicke eine Fertigkeit an, um sie dort abzulegen`, x + w / 2, y + 196, { size: 13, color: C_LIGHT, align: 'center' });
    const known = p.known.filter(id => SKILLS[id]);
    known.forEach((id, k) => {
      const r = [x + 30 + (k % 8) * 61, y + 214 + Math.floor(k / 8) * 64, 52, 52], hov = this.inRect(r), on = p.bar.includes(id);
      ctx.fillStyle = on ? '#241040' : '#170926'; ctx.fillRect(...r);
      drawSkillIcon(id, r[0] + 26, r[1] + 26);
      ctx.strokeStyle = hov ? C_LIME : on ? C_BORDER : C_BORDER2; ctx.lineWidth = hov ? 2 : 1; ctx.strokeRect(r[0], r[1], r[2], r[3]);
      if (on) { ctx.fillStyle = C_LIME; circle(r[0] + r[2] - 6, r[1] + 6, 3); }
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
    text(c.title, VW / 2, y + 40, { size: 20, color: '#ff8a2a', align: 'center', bold: true });
    wrapText(c.text, w - 60, 14).forEach((l, i) => text(l, VW / 2, y + 72 + i * 19, { size: 14, color: '#ccc', align: 'center' }));
    this.button(c.yesLabel || 'Ja', VW / 2 - 180, y + h - 62, 160, 42, () => { this.confirm = null; c.yes(); });
    this.button('Abbrechen', VW / 2 + 20, y + h - 62, 160, 42, () => { this.confirm = null; });
  },

  // ----- Titel, Spielstände, Klassenwahl -----
  drawTitle() {
    drawTitleBg();
    for (const e of game.embers) { ctx.fillStyle = `rgba(255,${(120 + e.h * 100) | 0},40,${e.a})`; ctx.fillRect(Math.round(e.x / 2) * 2, Math.round(e.y / 2) * 2, 2, 2); }
    if (game.menu === 'main') {
      drawLogo(VW / 2, VH * 0.12, 8);
      // Zwei Helden links und rechts im Lichtkegel
      for (const [cls, x, fl] of [[game.titleL || 'ritter', VW * 0.2, 1], [game.titleR || 'magier', VW * 0.8, -1]]) {
        ctx.fillStyle = 'rgba(184,255,60,0.06)'; for (let r = 5; r > 0; r--) { ctx.beginPath(); ctx.ellipse(x, VH * 0.78, r * 28, r * 12, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.save(); ctx.translate(x, 0); ctx.scale(fl, 1); drawPreview(cls, null, 0, VH * 0.8, 4.6); ctx.restore();
      }
      const bw = 300, bx = VW / 2 - bw / 2; let by = VH * 0.46;
      this.button('Spielen', bx, by, bw, 54, () => { game.menu = 'slots'; }); by += 68;
      this.button('Optionen', bx, by, bw, 48, () => { this.optionsOpen = true; }); by += 62;
      this.button('Steuerung', bx, by, bw, 48, () => { this.helpOpen = true; });
    } else {
      drawLogo(VW / 2, 14, 3);
      if (game.menu === 'slots') this.drawSlots(); else this.drawClassPick();
    }
    text(`Version ${GAME_VERSION}`, VW - 12, VH - 12, { size: 11, color: '#5a3a7a', align: 'right' });
    if (this.optionsOpen) { this.buttons.length = 0; this.drawOptions(); }
    if (this.helpOpen) { this.buttons.length = 0; this.drawHelp(); }
    if (this.confirm) this.drawConfirm();
  },

  drawSlots() {
    text('Wähle einen Spielstand', VW / 2, 96, { size: 18, color: C_LIGHT, align: 'center', italic: true });
    const cw = Math.min(300, (VW - 120) / 3), ch = Math.min(400, VH - 230), gap = 24, x0 = VW / 2 - (cw * 3 + gap * 2) / 2, y = 122;
    for (let n = 1; n <= SLOT_COUNT; n++) {
      const x = x0 + (n - 1) * (cw + gap), d = game.savedInfo(n), cx = x + cw / 2;
      ornateFrame(x, y, cw, ch, d ? 'rgba(20,15,11,0.95)' : 'rgba(12,10,8,0.9)');
      text(`SPIELSTAND ${n}`, cx, y + 28, { size: 12, color: '#8a6ab0', align: 'center', bold: true });
      if (d) {
        const C = CLASSES[d.cls];
        ctx.fillStyle = C.col + '22'; ctx.beginPath(); ctx.ellipse(cx, y + ch - 150, cw * 0.32, 14, 0, 0, Math.PI * 2); ctx.fill();
        drawPreview(d.cls, null, cx, y + ch - 150, Math.min(3.4, (ch - 150) / 60));
        text(C.name, cx, y + ch - 110, { size: 22, color: C.col, align: 'center', bold: true });
        text(`Stufe ${d.level}  ·  Tiefe ${d.depth}`, cx, y + ch - 88, { size: 14, color: C_TEXT, align: 'center' });
        this.button('Spielen', x + 20, y + ch - 68, cw - 40, 40, () => game.continueGame(n));
        const del = [x + cw - 30, y + 12, 20, 20], hov = this.inRect(del);
        text('✕', del[0] + 10, del[1] + 15, { size: 15, color: hov ? '#ff5a4a' : '#5a3a7a', align: 'center', bold: true });
        this.buttons.push({ r: del, fn: () => { this.confirm = { title: 'Spielstand löschen?', text: `${C.name}, Stufe ${d.level}, wird endgültig gelöscht. Das kann man nicht rückgängig machen.`, yesLabel: 'Löschen', yes: () => game.deleteSlot(n) }; } });
      } else {
        text('+', cx, y + ch / 2 - 10, { size: 64, color: '#3a1a5c', align: 'center', bold: true });
        text('Leerer Spielstand', cx, y + ch / 2 + 30, { size: 15, color: '#5a3a7a', align: 'center' });
        this.button('Neuer Charakter', x + 20, y + ch - 68, cw - 40, 40, () => { game.pickSlot = n; game.menu = 'classes'; });
      }
    }
    this.button('Zurück', VW / 2 - 100, y + ch + 22, 200, 44, () => { game.menu = 'main'; });
  },

  drawClassPick() {
    text('Wähle deine Klasse', VW / 2, 96, { size: 18, color: C_LIGHT, align: 'center', italic: true });
    const gap = 16, cw = Math.min(280, (VW - 60 - gap * 3) / 4), ch = Math.min(480, VH - 210), x0 = VW / 2 - (cw * 4 + gap * 3) / 2, y = 116;
    CLASS_ORDER.forEach((id, i) => {
      const C = CLASSES[id], x = x0 + i * (cw + gap), cx = x + cw / 2, sel = game.pickCls === id, r = [x, y, cw, ch], hov = this.inRect(r);
      ornateFrame(x, y, cw, ch, sel ? 'rgba(34,24,14,0.97)' : 'rgba(14,11,9,0.94)');
      if (sel || hov) { ctx.strokeStyle = sel ? C.col : 'rgba(255,230,170,0.4)'; ctx.lineWidth = sel ? 3 : 1.5; ctx.strokeRect(x - 3, y - 3, cw + 6, ch + 6); }
      text(C.name, cx, y + 36, { size: 22, color: C.col, align: 'center', bold: true });
      text(C.role, cx, y + 56, { size: 12, color: '#8a6ab0', align: 'center' });
      ctx.fillStyle = C.col + (sel ? '33' : '18'); ctx.beginPath(); ctx.ellipse(cx, y + 226, cw * 0.34, 16, 0, 0, Math.PI * 2); ctx.fill();
      let form = null;
      if (id === 'druide') form = [null, 'bear', 'tiger'][Math.floor(game.time / 2.5) % 3];
      const sc = Math.min(2.9, cw / 90) * (form === 'bear' ? 0.7 : form === 'tiger' ? 0.8 : 1);
      drawPreview(id, form, cx - (form ? 6 : 0), y + 226, sc, false);
      if (form) text(FORMS[form].name, cx, y + 244, { size: 11, color: FORMS[form].col, align: 'center', italic: true });
      wrapText(C.lore, cw - 30, 13).forEach((l, k) => text(l, cx, y + 266 + k * 17, { size: 13, color: C_LIGHT, align: 'center', italic: true }));
      const sy = y + ch - 118;
      ctx.fillStyle = 'rgba(160,120,60,0.3)'; ctx.fillRect(x + 16, sy - 12, cw - 32, 1);
      C.bar.filter(Boolean).forEach((sid, k) => {
        drawSkillIcon(sid, x + 30, sy + 8 + k * 22, 0.42);
        text(SKILLS[sid].name, x + 46, sy + 13 + k * 22, { size: 13, color: C_TEXT });
      });
      this.buttons.push({ r, fn: () => { game.pickCls = id; } });
    });
    this.button('Zurück', VW / 2 - 330, y + ch + 22, 200, 46, () => { game.menu = 'slots'; });
    this.button(`${CLASSES[game.pickCls].name} – Abenteuer beginnen`, VW / 2 - 110, y + ch + 22, 440, 46, () => game.newGame(game.pickCls, game.pickSlot));
  },

  drawPause() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
    text('Pause', VW / 2, VH * 0.3, { size: 40, color: C_TEXT, align: 'center', bold: true });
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


// ----- Titel: Pixel-Logo und Steinboden -----
function drawLogo(cx, y, k) {
  const a = 'ASCHEN', b = 'REICH', sa = k * 11, sb = Math.max(15, Math.round(k * 0.7) * 11);
  const wa = textW(a, sa), x0 = Math.round(cx - wa / 2);
  ctx.fillStyle = C_DARK; ctx.fillRect(x0 - k * 3, y - k, wa + k * 6, 9 * k);
  text(a, cx, y + 7 * k, { size: sa, color: C_LIME, align: 'center' });
  // tropfende Glut unter den Buchstaben
  for (let i = 0; i < 9; i++) {
    const dx = x0 + ((i * 37) % Math.max(1, wa - k)), len = (2 + ((i * 7) % 4)) * k + Math.round(Math.sin(game.time * 2 + i) * k * 0.5 + k);
    ctx.fillStyle = C_LIME2; ctx.fillRect(dx, y + 7 * k, k, len); ctx.fillRect(dx - (k > 2 ? k / 2 : 0), y + 7 * k + len, k + (k > 2 ? k : 0), k);
  }
  text(b, cx, y + 9 * k + Math.round(sb / 11) * 7 + k * 2, { size: sb, color: C_LIGHT, align: 'center' });
}
let TITLE_BG = null;
function drawTitleBg() {
  const w = Math.ceil(VW / 2), h = Math.ceil(VH / 2);
  if (!TITLE_BG || TITLE_BG.width !== w || TITLE_BG.height !== h) {
    TITLE_BG = makeCanvas(w, h); const g = TITLE_BG.getContext('2d');
    g.fillStyle = '#26103e'; g.fillRect(0, 0, w, h);
    for (let n = 0; n < w * h / 70; n++) {
      const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h), bw = 5 + Math.floor(Math.random() * 6);
      g.fillStyle = '#1e0c32'; g.fillRect(x, y + 3, bw, 1);
      g.fillStyle = Math.random() < 0.5 ? '#2e1247' : '#34195a'; g.fillRect(x, y, bw, 3);
    }
    for (let n = 0; n < w * h / 1400; n++) { const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h); g.fillStyle = '#2a8f3a'; g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillStyle = '#62d62a'; g.fillRect(x + 1, y - 1, 1, 3); }
    for (let r = 0; r < 4; r++) { g.fillStyle = 'rgba(20,8,31,0.35)'; g.fillRect(0, 0, w, 6 + r * 6); g.fillRect(0, h - 6 - r * 6, w, 6 + r * 6); g.fillRect(0, 0, 10 + r * 10, h); g.fillRect(w - 10 - r * 10, 0, 10 + r * 10, h); }
  }
  ctx.drawImage(TITLE_BG, 0, 0, w * 2, h * 2);
}

// Pixel-Fadenkreuz statt Mauszeiger
function drawCursor() {
  const x = Math.round(Input.mx), y = Math.round(Input.my), over = game.hoverEnemy && !UI.capture;
  const c = over ? '#d9453b' : C_LIME;
  for (const [col, o] of [[C_DARK, 1], [c, 0]]) {
    ctx.fillStyle = col;
    ctx.fillRect(x - 7 + o, y - 1 + o, 5, 2); ctx.fillRect(x + 3 + o, y - 1 + o, 5, 2);
    ctx.fillRect(x - 1 + o, y - 7 + o, 2, 5); ctx.fillRect(x - 1 + o, y + 3 + o, 2, 5);
  }
}
