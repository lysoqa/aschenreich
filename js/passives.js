'use strict';
// ===== Passiver Fertigkeitenbaum =====
// Drei Äste (Stärke oben, Geschick rechts unten, Intelligenz links unten), ein Ring verbindet sie.
// Pro Stufe 1 Punkt. Linksklick vergibt, Rechtsklick nimmt zurück (wenn der Baum verbunden bleibt).

const TREE_STEP = 58; // Abstand der Knoten

const TREE_ARMS = [
  { ang: -Math.PI / 2, col: '#d0493a',
    small: [['Zähigkeit', ['life', 8]], ['Kraft', ['incPhys', 6]], ['Panzerung', ['armour', 12]], ['Heilfleisch', ['lifeRegen', 0.4]]],
    notable: ['Eisenhaut', [['armour', 40], ['incArmour', 15], ['life', 15]]],
    side: ['Schlächter', [['incPhys', 20], ['leech', 0.6]]],
    key: ['Unbeugsam', [['incLife', 15], ['incArmour', 30], ['moveSpeed', -5]]] },
  { ang: Math.PI / 6, col: '#4fb84a',
    small: [['Flinkheit', ['atkSpeed', 3]], ['Scharfsinn', ['crit', 0.5]], ['Ausweichen', ['evasion', 1.5]], ['Leichtfuß', ['moveSpeed', 2]]],
    notable: ['Windfuß', [['moveSpeed', 8], ['evasion', 4]]],
    side: ['Präzision', [['crit', 2], ['critMulti', 25]]],
    key: ['Klingentanz', [['atkSpeed', 15], ['incPhys', 15], ['crit', 1]]] },
  { ang: Math.PI * 5 / 6, col: '#4a7ae0',
    small: [['Geist', ['mana', 8]], ['Zauberkraft', ['incSpell', 6]], ['Sammlung', ['manaRegen', 0.4]], ['Schnelle Zunge', ['castSpeed', 3]]],
    notable: ['Arkaner Fluss', [['mana', 30], ['manaRegen', 1.5]]],
    side: ['Zornfeuer', [['incSpell', 22], ['castSpeed', 6]]],
    key: ['Geistesstrom', [['incSpell', 30], ['incMana', 20], ['cdr', 10]]] },
];
const TREE_RING = [
  ['Kampfgeist', [['incDmg', 12], ['life', 10]]],
  ['Jägerinstinkt', [['incDmg', 10], ['crit', 1], ['castSpeed', 4]]],
  ['Urkraft', [['incDmg', 12], ['mana', 15]]],
];

const Passives = {
  nodes: [], alloc: new Set([0]), hover: null,

  build() {
    const N = this.nodes; N.length = 0;
    const add = (x, y, type, name, stats, col) => { const n = { id: N.length, x, y, type, name, stats, col, links: [] }; N.push(n); return n; };
    const link = (a, b) => { a.links.push(b.id); b.links.push(a.id); };
    const pol = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const R = TREE_STEP;
    const start = add(0, 0, 'start', 'Ursprung', [], '#e8dcc0');
    const armNodes = [];
    for (const A of TREE_ARMS) {
      let prev = start; const list = [];
      for (let k = 1; k <= 8; k++) {
        const [x, y] = pol(A.ang, k * R);
        let n;
        if (k === 4) n = add(x, y, 'notable', A.notable[0], A.notable[1], A.col);
        else if (k === 8) n = add(x, y, 'keystone', A.key[0], A.key[1], A.col);
        else { const s = A.small[(k - 1) % A.small.length]; n = add(x, y, 'small', s[0], [s[1]], A.col); }
        link(prev, n); prev = n; list.push(n);
      }
      // Seitenast
      let bp = list[2];
      [3.4, 4.2, 5.0].forEach((rad, k) => {
        const [x, y] = pol(A.ang - 0.3, rad * R);
        let n;
        if (k === 2) n = add(x, y, 'notable', A.side[0], A.side[1], A.col);
        else { const s = A.small[(k + 1) % A.small.length]; n = add(x, y, 'small', s[0], [s[1]], A.col); }
        link(bp, n); bp = n;
      });
      armNodes.push(list);
    }
    // Ring zwischen den Ästen
    for (let i = 0; i < 3; i++) {
      const a = TREE_ARMS[i];
      let prev = armNodes[i][4];
      for (let k = 1; k <= 3; k++) {
        const [x, y] = pol(a.ang + k * (Math.PI * 2 / 3) / 4, 5 * R);
        const n = k === 2 ? add(x, y, 'notable', TREE_RING[i][0], TREE_RING[i][1], '#c9b27a')
                          : add(x, y, 'small', 'Schaden', [['incDmg', 4]], '#c9b27a');
        link(prev, n); prev = n;
      }
      link(prev, armNodes[(i + 1) % 3][4]);
    }
  },

  points() { return player.level - 1 - (this.alloc.size - 1); },
  statList() { const out = []; for (const id of this.alloc) out.push(...this.nodes[id].stats); return out; },
  canAlloc(n) { return !this.alloc.has(n.id) && this.points() > 0 && n.links.some(l => this.alloc.has(l)); },
  canRefund(n) {
    if (n.id === 0 || !this.alloc.has(n.id)) return false;
    const rest = new Set(this.alloc); rest.delete(n.id);
    const seen = new Set([0]), q = [0];
    while (q.length) { const c = q.pop(); for (const l of this.nodes[c].links) if (rest.has(l) && !seen.has(l)) { seen.add(l); q.push(l); } }
    return seen.size === rest.size;
  },

  // ----- Oberfläche -----
  layout() {
    const sc = Math.min(VW, VH - 100) / (2 * 8 * TREE_STEP + 110);
    return { cx: VW / 2, cy: VH / 2 + 22, sc };
  },
  nodeRadius(n) { return n.type === 'keystone' ? 16 : n.type === 'notable' ? 12 : n.type === 'start' ? 14 : 7; },

  update() {
    const { cx, cy, sc } = this.layout();
    this.hover = null;
    for (const n of this.nodes) {
      const x = cx + n.x * sc, y = cy + n.y * sc;
      if (Math.hypot(Input.mx - x, Input.my - y) < (this.nodeRadius(n) + 4) * Math.max(sc, 0.8)) this.hover = n;
    }
    const h = this.hover;
    if (h && Input.leftPressed && this.canAlloc(h)) { this.alloc.add(h.id); recalc(); Sfx.play('click'); game.save(); }
    if (h && Input.rightPressed && this.canRefund(h)) { this.alloc.delete(h.id); recalc(); Sfx.play('drop'); game.save(); }
  },

  draw() {
    const { cx, cy, sc } = this.layout();
    ctx.fillStyle = 'rgba(20,8,31,0.96)'; ctx.fillRect(0, 0, VW, VH);
    // Baum halb so groß zeichnen und pixelig vergrößern
    const main = ctx, half = this.half || (this.half = makeCanvas(1, 1));
    if (half.width !== Math.ceil(VW / 2) || half.height !== Math.ceil(VH / 2)) { half.width = Math.ceil(VW / 2); half.height = Math.ceil(VH / 2); }
    ctx = half.getContext('2d'); ctx.setTransform(0.5, 0, 0, 0.5, 0, 0); ctx.clearRect(0, 0, VW, VH);
    // Hintergrund-Ringe
    ctx.strokeStyle = 'rgba(168,106,224,0.12)'; ctx.lineWidth = 1;
    for (let r = 1; r <= 8; r++) { ctx.beginPath(); ctx.arc(cx, cy, r * TREE_STEP * sc, 0, Math.PI * 2); ctx.stroke(); }
    // Verbindungen
    for (const n of this.nodes) for (const l of n.links) {
      if (l < n.id) continue;
      const m = this.nodes[l], a = this.alloc.has(n.id), b = this.alloc.has(m.id);
      ctx.strokeStyle = a && b ? C_LIME : (a || b) ? 'rgba(184,255,60,0.4)' : 'rgba(123,63,184,0.5)';
      ctx.lineWidth = a && b ? 4 : 2.5;
      ctx.beginPath(); ctx.moveTo(cx + n.x * sc, cy + n.y * sc); ctx.lineTo(cx + m.x * sc, cy + m.y * sc); ctx.stroke();
    }
    // Knoten
    for (const n of this.nodes) {
      const x = cx + n.x * sc, y = cy + n.y * sc, r = this.nodeRadius(n) * Math.max(sc, 0.8);
      const on = this.alloc.has(n.id), can = this.canAlloc(n);
      if (on) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, n.col + '88'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4); }
      ctx.fillStyle = on ? n.col : '#170926';
      ctx.beginPath();
      if (n.type === 'keystone') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
      else ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = n.type === 'small' ? 2 : 3;
      ctx.strokeStyle = on ? C_LIME : can ? (Math.sin(game.time * 5) > 0 ? C_LIME : '#8a6ab0') : C_BORDER2;
      ctx.stroke();
      if (!on) { ctx.fillStyle = n.col + '55'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx = main; ctx.drawImage(half, 0, 0, half.width * 2, half.height * 2);
    const pts = this.points();
    text('Passiver Fertigkeitenbaum', VW / 2, 34, { size: 24, color: C_TEXT, align: 'center', bold: true });
    text(pts > 0 ? `${pts} Punkt${pts === 1 ? '' : 'e'} zu vergeben` : 'Keine Punkte übrig – steige Stufen auf', VW / 2, 58, { size: 15, color: pts > 0 ? C_LIME : '#999', align: 'center' });
    text('Linksklick: vergeben   ·   Rechtsklick: zurücknehmen   ·   P / Esc: schließen', VW / 2, VH - 16, { size: 13, color: '#8a6ab0', align: 'center' });
    // Legende
    text('Stärke', cx, cy - 8.7 * TREE_STEP * sc, { size: 13, color: '#d0493a', align: 'center' });
    if (this.hover) {
      const n = this.hover;
      const L = [{ t: n.name, c: n.type === 'keystone' ? '#ffcc66' : n.type === 'notable' ? C_LIME : '#ddd', size: 16, bold: true }];
      if (n.type !== 'small') L.push({ t: n.type === 'keystone' ? 'Schlüsselstein' : n.type === 'notable' ? 'Besonderer Knoten' : 'Startpunkt', c: '#8a6ab0' });
      if (n.stats.length) L.push({ sep: true });
      for (const [s, v] of n.stats) L.push({ t: statText(s, v), c: '#8888ff' });
      if (this.canAlloc(n)) L.push({ t: 'Linksklick zum Vergeben', c: '#7c7' });
      else if (!this.alloc.has(n.id) && this.points() <= 0) L.push({ t: 'Keine Punkte übrig', c: '#c77' });
      else if (!this.alloc.has(n.id)) L.push({ t: 'Nicht verbunden', c: '#c77' });
      UI.tooltip(L, Input.mx + 16, Input.my + 10);
    }
  },
};
