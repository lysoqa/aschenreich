'use strict';
// ===== Klassen: Werte, Startausrüstung, Fertigkeitsleisten, Aussehen =====
// life/mana: [Grundwert, pro Stufe]. bonus: feste Werte der Klasse. weapons: erlaubte Waffenarten.
// bar: Start-Fertigkeiten auf LMT, RMT, Q, W/E, E/R (null = frei für gefundene Fertigkeiten).

const CLASSES = {
  ritter: {
    name: 'Glutritter', role: 'Nahkampf · Feuer', col: '#ff7a2a',
    lore: 'Sein Schwur wurde in Flammen geschmiedet. Die Klinge brennt, solange sein Herz schlägt.',
    life: [64, 12], mana: [34, 4], bonus: { armour: 15 },
    weapons: ['sword', 'axe', 'dagger'], start: ['Kurzschwert', 'Lederwams'],
    bar: ['glutschlag', 'flammenwelle', 'glutsprung', 'feuerwirbel', 'phoenix'],
  },
  jaeger: {
    name: 'Waldläufer', role: 'Fernkampf · Beweglich', col: '#8ad070',
    lore: 'Ein Schatten zwischen toten Bäumen. Er trifft, bevor du ihn siehst – und ist fort, bevor du zurückschlägst.',
    life: [50, 9], mana: [40, 5], bonus: { evasion: 8, moveSpeed: 6 },
    weapons: ['bow'], start: ['Kurzbogen', 'Lederwams'],
    bar: ['pfeilschuss', 'mehrfachschuss', 'schattenrolle', 'giftpfeil', 'pfeilregen'],
  },
  magier: {
    name: 'Runenmagier', role: 'Zauber · Elemente', col: '#7aa8ff',
    lore: 'Er las die verbotenen Runen der Tiefe und überlebte. Feuer, Eis und Sturm gehorchen ihm – noch.',
    life: [42, 8], mana: [62, 8], bonus: { manaRegen: 1 },
    weapons: ['staff', 'wand'], start: ['Zauberstab', 'Gewand'],
    bar: ['arkangeschoss', 'feuerball', 'blinzeln', 'frostring', 'kettenblitz'],
  },
  druide: {
    name: 'Druide', role: 'Gestaltwandler · Natur', col: '#5ad0a0',
    lore: 'Hüter des alten Waldes. In ihm schlafen der Bär und der Tiger. Beide sind hungrig.',
    life: [56, 10], mana: [46, 6], bonus: { lifeRegen: 1 },
    weapons: ['staff'], start: ['Eichenstab', 'Gewand'],
    bar: ['rankenpeitsche', 'dornenranken', 'baerform', 'tigerform', null],
  },
};
const CLASS_ORDER = ['ritter', 'jaeger', 'magier', 'druide'];

// Gestalten des Druiden: feste Leisten, eigene Werte
const FORMS = {
  bear: { name: 'Bärengestalt', col: '#c08a50', bar: ['prankenhieb', 'erdstampfer', 'bruellen', 'ansturm', 'menschenform'], life: 1.4, armour: 2, armourAdd: 30, move: 0.92, aps: 1.05 },
  tiger: { name: 'Tigergestalt', col: '#f0a040', bar: ['klauenhieb', 'ansprung', 'zerfleischen', 'instinkt', 'menschenform'], life: 1.0, armour: 1, armourAdd: 0, move: 1.25, aps: 1.7, crit: 5 },
};

// ---------- Zeichnen ----------
// Alle Figuren schauen nach rechts, Füße bei y = 0. S: { sw (Beinschwung), by (Wippen), wAng (Waffenwinkel),
// back (schaut weg), t (Zeit), mv (läuft), act (Fertigkeit oder null), f (Fortschritt 0..1) }

const OL = 'rgba(10,7,5,0.85)';
function poly(pts, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); }
function ell(x, y, rx, ry, col, rot = 0) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill(); }
function limb(x1, y1, x2, y2, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function glowLine(pts, col, a) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, al] of [[3.2, 0.25 * a], [1, a]]) {
    ctx.globalAlpha *= al; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.globalAlpha /= al;
  }
}
function glowDot(x, y, r, rgb, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
