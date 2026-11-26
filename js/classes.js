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
function heroLegs(S, thigh, thighFar, boot, bootW = 4.2) {
  for (const [lx, s, far] of [[-1.5, -S.sw, true], [1.8, S.sw, false]]) {
    const kx = lx + s * 0.5 + 0.8, ky = S.by - 6.5, fx = lx + s, fy = -1.6;
    limb(lx, S.by - 13, kx, ky, 3.9, far ? thighFar : thigh);
    const bc = far ? mixCol(boot, '#000000', 0.35) : boot;
    limb(kx, ky + 1, fx, fy, bootW, bc);
    ctx.fillStyle = bc; ctx.fillRect(fx - 1.5, fy - 1.4, 5.5, 3);
  }
}

function drawFigure(cls, form, S) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (form === 'bear') return figBear(S);
  if (form === 'tiger') return figTiger(S);
  if (cls === 'ritter') figRitter(S);
  else if (cls === 'jaeger') figJaeger(S);
  else if (cls === 'magier') figMagier(S);
  else figDruide(S);
}

// ----- Glutritter: schwarze Platte, glühende Risse, Topfhelm, Flammenschwert -----
function figRitter(S) {
  const { by, t, mv } = S;
  const flap = mv ? Math.sin(t * 10) * 1.5 : Math.sin(t * 2) * 0.6, tr = mv ? 3 : 0;
  poly([-6, by - 28, 4, by - 28, 1, by - 7, -2, by - 4 + flap, -5, by - 7, -8, by - 3 + flap, -10 - tr, by - 7, -12 - tr, by - 5 + flap, -11 - tr, by - 12], '#4a1210');
  if (S.back) ritterSword(S);
  heroLegs(S, '#30343c', '#202228', '#454a55', 4.6);
  // Plattenrock
  poly([-7, by - 15, 7, by - 15, 8.2, by - 8.5, -7.6, by - 8.5], '#2a2d34');
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-7.2, by - 11.8); ctx.lineTo(7.6, by - 11.8); ctx.stroke();
  // Brustpanzer
  ctx.fillStyle = '#353943'; ctx.strokeStyle = OL; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.roundRect(-7, by - 29, 14, 15, 3.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-6.5, by - 28, 4, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(2, by - 28, 4, 3);
  const pulse = 0.7 + Math.sin(t * 4) * 0.3;
  glowLine([[-2.5, by - 27.5], [-0.5, by - 24], [-1.8, by - 20.5], [0.8, by - 16.5]], '#ff7a2a', pulse);
  glowLine([[3.5, by - 26], [2, by - 22.5]], '#ff9a40', pulse * 0.8);
  ctx.fillStyle = '#1a1210'; ctx.fillRect(-7.4, by - 16, 14.8, 2.8);
  ctx.fillStyle = '#c08040'; ctx.fillRect(1.5, by - 16.3, 3, 3.4);
  // Topfhelm mit Federbusch
  const pl = Math.sin(t * 3) * 1.2 + (mv ? -2 : 0);
  ctx.fillStyle = '#5a1410'; ctx.beginPath(); ctx.moveTo(0, by - 41); ctx.quadraticCurveTo(-7, by - 44, -12, by - 36 + pl); ctx.quadraticCurveTo(-6, by - 39, -1, by - 37); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#383c46'; ctx.strokeStyle = OL;
  ctx.beginPath(); ctx.roundRect(-4, by - 41.5, 10.5, 12, [4, 4, 1.5, 1.5]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(-2.5, by - 40.5, 5, 1);
  ctx.fillStyle = '#9a7a40'; ctx.fillRect(1.6, by - 41.5, 1.2, 12);
  glowDot(5, by - 35.5, 5, '255,140,50', 0.5 * pulse);
  ctx.fillStyle = '#ffc070'; ctx.fillRect(2.6, by - 36.2, 4, 1.3); ctx.fillRect(4.6, by - 36.2, 1.2, 4);
  // Schulterpanzer
  ell(3, by - 26, 5.2, 3.8, '#454a55', -0.15); ctx.strokeStyle = OL; ctx.stroke();
  ell(3.4, by - 24.5, 4.2, 2.6, '#3a3e48', -0.15);
  ctx.strokeStyle = '#9a7a40'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.ellipse(3, by - 26, 5.2, 3.8, -0.15, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  if (!S.back) ritterSword(S);
}
function ritterSword(S) {
  ctx.save(); ctx.translate(4, S.by - 20); ctx.rotate(S.wAng);
  ctx.fillStyle = '#454a55'; circle(1.5, 0, 2.5);
  ctx.fillStyle = '#2a1a10'; ctx.fillRect(-3.5, -1.2, 5, 2.4);
  ctx.fillStyle = '#c08040'; circle(-4, 0, 1.8);
  poly([3, -5.5, 5.5, -4, 5.5, 4, 3, 5.5], '#8a6a38');
  const fl = 0.75 + Math.sin(S.t * 17) * 0.15 + Math.sin(S.t * 7) * 0.1;
  ctx.globalAlpha *= 0.4 * fl; poly([5, -3.4, 25, -3, 32, 0, 25, 3, 5, 3.4], '#ff6a1a'); ctx.globalAlpha /= 0.4 * fl;
  poly([5.5, -1.9, 25, -1.5, 29.5, 0, 25, 1.5, 5.5, 1.9], '#2a2220');
  ctx.strokeStyle = '#ff8a30'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(5.5, -1.9); ctx.lineTo(25, -1.5); ctx.lineTo(29.5, 0); ctx.lineTo(25, 1.5); ctx.lineTo(5.5, 1.9); ctx.stroke();
  ctx.globalAlpha *= fl; ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(26, 0); ctx.stroke(); ctx.globalAlpha /= fl;
  ctx.restore();
}

// ----- Waldläufer: Kapuze, Gesicht im Schatten, Köcher, Reflexbogen -----
function figJaeger(S) {
  const { by, t, mv } = S;
  ctx.save(); ctx.translate(-4.5, by - 22); ctx.rotate(-0.45);
  ctx.fillStyle = '#3a2618'; ctx.fillRect(-2.2, -11, 4.6, 14);
  for (let k = 0; k < 3; k++) poly([-1.6 + k * 1.6, -11, -0.6 + k * 1.6, -14.5, 0.4 + k * 1.6, -11], '#d8d0c0');
  ctx.restore();
  const flap = mv ? Math.sin(t * 10) * 1.2 : 0;
  poly([-5.5, by - 28, 3, by - 28, 0, by - 11, -4, by - 10 + flap, -9 - (mv ? 2 : 0), by - 13 + flap], '#1c2e20');
  if (S.back) jaegerBow(S);
  heroLegs(S, '#2a2722', '#1c1a17', '#3a2c1e', 4);
  ctx.fillStyle = '#463624'; ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.roundRect(-5.5, by - 27, 11, 14, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-5, by - 26, 3, 12.5);
  limb(-4.5, by - 26, 4.5, by - 15.5, 1.6, '#24180e');
  ctx.fillStyle = '#24180e'; ctx.fillRect(-6, by - 15.5, 12, 2.4);
  ctx.fillStyle = '#8a8a7a'; ctx.fillRect(-1, by - 15.7, 2, 2.8);
  // Kapuze
  ctx.fillStyle = '#1f3324'; ctx.strokeStyle = OL;
  ctx.beginPath(); ctx.moveTo(-5, by - 27.5); ctx.quadraticCurveTo(-8, by - 31, -10, by - 37); ctx.quadraticCurveTo(-4, by - 41.5, 1, by - 41);
  ctx.quadraticCurveTo(7, by - 39, 6.8, by - 32); ctx.lineTo(5.5, by - 27.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ell(3.2, by - 33.5, 3.1, 4, '#090b09');
  ctx.fillStyle = '#2e2a22'; ctx.fillRect(1.2, by - 31.8, 5.2, 3);
  glowDot(4.6, by - 34.5, 2.2, '200,240,160', 0.7);
  ctx.fillStyle = '#e8ffd0'; ctx.fillRect(4.2, by - 35, 1.3, 1);
  ell(2.5, by - 26.5, 4, 2.6, '#2a3a2a', -0.1);
  if (!S.back) jaegerBow(S);
}
function jaegerBow(S) {
  const draw = S.act && S.act.type === 'attack' ? Math.min(1, S.f / 0.55) * (S.f < 0.6 ? 1 : 0) : 0;
  const aim = S.act ? -0.05 : 0.5;
  limb(3, S.by - 25, 7, S.by - 21, 2.4, '#463624');
  ctx.save(); ctx.translate(8, S.by - 21); ctx.rotate(aim);
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-2, -14); ctx.quadraticCurveTo(1.5, -12, 2, -8); ctx.quadraticCurveTo(4.5, -2, 2.5, 0); ctx.quadraticCurveTo(4.5, 2, 2, 8); ctx.quadraticCurveTo(1.5, 12, -2, 14); ctx.stroke();
  ctx.strokeStyle = '#c9a440'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(2.8, -1.6); ctx.lineTo(2.8, 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,225,200,0.85)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(-2, -14); ctx.lineTo(-draw * 7, 0); ctx.lineTo(-2, 14); ctx.stroke();
  if (draw > 0) { limb(-draw * 7, 0, 13, 0, 0.9, '#c8b890'); poly([13, -1.6, 16, 0, 13, 1.6], '#dfe4ea'); }
  ctx.fillStyle = '#3a2c1e'; circle(2.6, 0, 1.8);
  ctx.restore();
}

// ----- Runenmagier: tiefe Kapuze, leuchtende Augen, Runenrobe, Kristallstab -----
function figMagier(S) {
  const { by, t, mv } = S;
  const fl = mv ? Math.sin(t * 10) * 1.5 : Math.sin(t * 2) * 0.5;
  // Runen kreisen hinter dem Körper
  for (let k = 0; k < 2; k++) { const a = t * 2 + k * Math.PI; if (Math.sin(a) < 0) glowDot(Math.cos(a) * 10, by - 16 + Math.sin(a) * 3, 3, '120,170,255', 0.9); }
  if (S.back) magierStaff(S);
  ctx.fillStyle = '#16192e'; ctx.fillRect(-2.5 + S.sw * 0.3, -2.5, 4, 2.5); ctx.fillRect(1 - S.sw * 0.3, -2.5, 4, 2.5);
  // Robe
  ctx.fillStyle = '#1c1f3a'; ctx.strokeStyle = OL; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-6, by - 28); ctx.lineTo(6, by - 28); ctx.quadraticCurveTo(8, by - 14, 9.5 + fl * 0.3, -1.5); ctx.lineTo(-10 - fl, -1.5); ctx.quadraticCurveTo(-8, by - 14, -6, by - 28); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.moveTo(-6, by - 27); ctx.lineTo(-2, by - 27); ctx.lineTo(-3, -1.5); ctx.lineTo(-10 - fl, -1.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9a440'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-9.8 - fl, -2.5); ctx.lineTo(9.3 + fl * 0.3, -2.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1.5, by - 27); ctx.lineTo(2.5, -2.5); ctx.stroke();
  const rp = 0.5 + Math.sin(t * 3) * 0.4;
  glowLine([[-6, -5], [-5, -7], [-4, -5]], '#7aa8ff', rp); glowLine([[4, -5], [5, -7.5], [6, -5], [5, -4]], '#7aa8ff', rp);
  ctx.fillStyle = '#5a1a2a'; ctx.fillRect(-6.5, by - 17, 13.5, 2.4);
  // Schultermantel und Kapuze
  ctx.fillStyle = '#262a4c'; ctx.beginPath(); ctx.ellipse(0, by - 27, 7.5, 3.5, 0, Math.PI, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#c9a440'; circle(3.5, by - 26, 1.3);
  ctx.fillStyle = '#14162a'; ctx.strokeStyle = OL;
  ctx.beginPath(); ctx.moveTo(-5, by - 27); ctx.quadraticCurveTo(-11, by - 35, -6, by - 44); ctx.quadraticCurveTo(2, by - 43, 6.5, by - 37);
  ctx.quadraticCurveTo(7.5, by - 31, 5.5, by - 27.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ell(3.4, by - 33, 3, 4.2, '#05060c');
  glowDot(4.6, by - 34, 3, '130,190,255', 0.8);
  ctx.fillStyle = '#d8ecff'; ctx.fillRect(4, by - 34.6, 1.5, 1.1);
  if (!S.back) magierStaff(S);
  for (let k = 0; k < 2; k++) { const a = t * 2 + k * Math.PI; if (Math.sin(a) >= 0) { glowDot(Math.cos(a) * 10, by - 16 + Math.sin(a) * 3, 3.5, '120,170,255', 0.9); ctx.fillStyle = '#e0ecff'; ctx.fillRect(Math.cos(a) * 10 - 0.6, by - 16.6 + Math.sin(a) * 3, 1.2, 1.2); } }
}
function magierStaff(S) {
  const casting = S.act && S.act.type === 'spell';
  const ang = casting ? -0.55 * Math.sin(Math.min(1, S.f * 1.4) * Math.PI / 2) : 0.12;
  limb(2, S.by - 25, 6.5, S.by - 19, 2.6, '#1c1f3a');
  ctx.save(); ctx.translate(7, S.by - 18); ctx.rotate(ang);
  ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, 17); ctx.quadraticCurveTo(1, 2, -0.5, -12); ctx.quadraticCurveTo(0.8, -20, 0, -25); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -25); ctx.quadraticCurveTo(-3.5, -28, -2, -32); ctx.moveTo(0, -25); ctx.quadraticCurveTo(3.5, -28, 2, -32); ctx.stroke();
  const cy = -31 + Math.sin(S.t * 3) * 1.2;
  glowDot(0, cy, casting ? 10 : 7, '140,200,255', 0.8);
  poly([0, cy - 4, 2.4, cy, 0, cy + 4, -2.4, cy], '#bfe4ff');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-0.5, cy - 2, 1, 2);
  ctx.fillStyle = '#d8ecff'; circle(0.2, 0, 1.8);
  ctx.restore();
}

// ----- Druide: Geweihkapuze, Fellmantel, grüne Runen, Rankenstab -----
function figDruide(S) {
  const { by, t, mv } = S;
  const flap = mv ? Math.sin(t * 10) * 1.2 : 0;
  poly([-6, by - 28, 4, by - 28, 0, by - 10, -4, by - 9 + flap, -10 - (mv ? 2 : 0), by - 12 + flap], '#3a2c1e');
  if (S.back) druideStaff(S);
  heroLegs(S, '#3a3026', '#28221a', '#5a4630', 4.4);
  ctx.fillStyle = '#2e4a36'; ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.roundRect(-5.5, by - 27, 11, 14, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-5, by - 26, 3, 12.5);
  ctx.fillStyle = '#3a2618'; ctx.fillRect(-6, by - 15.5, 12, 2.4);
  ctx.fillStyle = '#5a4630'; ctx.fillRect(2.5, by - 14, 3, 3.5);
  glowLine([[1, by - 24], [2.5, by - 21], [1, by - 18]], '#5ad0a0', 0.6 + Math.sin(t * 2.5) * 0.3);
  // Knochenkette
  ctx.fillStyle = '#e8dcc0'; for (let k = 0; k < 4; k++) ctx.fillRect(-1 + k * 1.8, by - 25 + Math.abs(k - 1.5) * 0.8, 1.1, 1.8);
  // Fellmantel
  ctx.fillStyle = '#5a4630'; ctx.beginPath(); ctx.ellipse(0, by - 26.5, 8, 4.2, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.strokeStyle = '#8a7258'; ctx.lineWidth = 0.7; ctx.beginPath();
  for (let k = 0; k < 7; k++) { const x = -7 + k * 2.3; ctx.moveTo(x, by - 25); ctx.lineTo(x + 0.6, by - 23); } ctx.stroke();
  // Kapuze mit Geweih
  ctx.strokeStyle = '#d8cca8'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-1, by - 40); ctx.quadraticCurveTo(-3, by - 46, -7, by - 51); ctx.moveTo(-2.6, by - 44.5); ctx.lineTo(0, by - 49);
  ctx.moveTo(-5, by - 48.5); ctx.lineTo(-4.5, by - 53); ctx.moveTo(2, by - 40); ctx.quadraticCurveTo(3, by - 46, 1, by - 52); ctx.moveTo(2.4, by - 45); ctx.lineTo(5, by - 48); ctx.stroke();
  ctx.fillStyle = '#26362a'; ctx.strokeStyle = OL; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-5, by - 27.5); ctx.quadraticCurveTo(-8.5, by - 33, -6, by - 39); ctx.quadraticCurveTo(0, by - 43, 5, by - 39);
  ctx.quadraticCurveTo(7.5, by - 33, 5.5, by - 27.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ell(3.2, by - 33.5, 2.9, 3.8, '#0a0d0a');
  ctx.fillStyle = '#d8cca8'; ctx.fillRect(2, by - 31, 4, 1.4);
  glowDot(4.5, by - 34.4, 2.6, '120,240,190', 0.8);
  ctx.fillStyle = '#d0ffe8'; ctx.fillRect(4, by - 35, 1.4, 1);
  if (!S.back) druideStaff(S);
}
function druideStaff(S) {
  const casting = S.act && S.act.type === 'spell';
  const ang = casting ? -0.5 * Math.sin(Math.min(1, S.f * 1.4) * Math.PI / 2) : 0.15;
  limb(2, S.by - 25, 6.5, S.by - 19, 2.6, '#2e4a36');
  ctx.save(); ctx.translate(7, S.by - 18); ctx.rotate(ang);
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(0, 17); ctx.quadraticCurveTo(-1, 0, 0, -22); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-2.5, -24, 3.2, 0, Math.PI * 1.6); ctx.stroke();
  glowDot(-2.5, -24, 6, '90,220,160', 0.8); ell(-2.5, -24, 1.6, 1.6, '#c8ffe8');
  ell(2, -18, 2.4, 1.1, '#3a8a4a', 0.6); ell(-2, -14, 2.2, 1, '#2e7a3e', -0.5);
  ctx.fillStyle = '#d9b08a'; circle(0, 0, 1.8);
  ctx.restore();
}

// ----- Bär: Geisterbär mit Knochenstacheln und grünen Runen -----
function figBear(S) {
  const { t, mv } = S, f = S.act ? S.f : 0;
  const g = mv ? t * 9 : 0, rear = S.act ? Math.sin(Math.min(1, f * 1.3) * Math.PI) : 0;
  ctx.save(); ctx.scale(1.3, 1.3);
  const legs = [[-11, 0, true], [6, 1.6, true], [-7, 3.1, false], [10, 4.7, false]];
  for (const [x, ph, far] of legs.filter(l => l[2])) bearLeg(x, mv ? Math.sin(g + ph) * 3 : 0, far, x > 0 ? rear : 0);
  ctx.translate(-10, -6); ctx.rotate(-rear * 0.22); ctx.translate(10, 6);
  ell(-2, -15, 15, 9, '#2e1f14');
  ell(6, -20, 9.5, 7.5, '#36251a');
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (let k = 0; k < 7; k++) { const x = -13 + k * 3.6; ctx.moveTo(x, -20 + Math.abs(k - 4) * 0.6); ctx.lineTo(x - 1, -16); } ctx.stroke();
  for (let k = 0; k < 4; k++) poly([-6 + k * 3.6, -23 + Math.abs(k - 2) * 1.2, -4.6 + k * 3.6, -28.5 + Math.abs(k - 2) * 1.6, -3.4 + k * 3.6, -22.5 + Math.abs(k - 2) * 1.2], '#d8cca8');
  const rp = 0.6 + Math.sin(t * 2.5) * 0.3;
  glowLine([[2, -18], [5, -21], [8, -18], [5, -15], [3, -17]], '#5ad0a0', rp);
  glowLine([[-8, -14], [-5, -16], [-2, -13]], '#5ad0a0', rp * 0.8);
  ell(15, -18, 6.5, 5.5, '#36251a');
  ell(20.5, -16, 3.8, 2.9, '#4a3424');
  ctx.fillStyle = '#0a0806'; circle(23.6, -16.6, 1.1);
  ctx.fillStyle = '#36251a'; circle(12.5, -23, 2.2);
  glowDot(16.8, -19.5, 3, '120,240,190', 0.9);
  ctx.fillStyle = '#d0ffe8'; ctx.fillRect(16.3, -20, 1.3, 1);
  if (rear > 0.1) { ctx.fillStyle = '#e8e0d0'; for (let k = 0; k < 3; k++) poly([21 + k, -18 + k * 1.4 + rear * 4, 24 + k, -17 + k * 1.4 + rear * 4, 21 + k, -16 + k * 1.4 + rear * 4], '#e8e0d0'); }
  for (const [x, ph, far] of legs.filter(l => !l[2])) bearLeg(x, mv ? Math.sin(g + ph) * 3 : 0, far, x > 0 ? rear : 0);
  ctx.restore();
}
function bearLeg(x, s, far, rear) {
  const col = far ? '#21160e' : '#30211a';
  if (rear > 0.1) { ctx.save(); ctx.translate(x, -10); ctx.rotate(-rear * 1.3); limb(0, 0, 0, 9, 5.5, col); ctx.fillStyle = '#e8e0d0'; ctx.fillRect(-1, 9, 4, 1.2); ctx.restore(); return; }
  limb(x, -10, x + s, -1, 5.5, col);
  ctx.fillStyle = far ? '#1a110a' : '#26190f'; ctx.fillRect(x + s - 3, -2.4, 6.5, 2.6);
  ctx.fillStyle = '#d8d0c0'; ctx.fillRect(x + s + 3, -1.6, 1.4, 1);
}

// ----- Tiger: Geistertiger, schlank, dunkle Streifen, grüne Augen -----
function figTiger(S) {
  const { t, mv } = S, f = S.act ? S.f : 0;
  const g = mv ? t * 13 : 0, lunge = S.act ? Math.sin(Math.min(1, f) * Math.PI) * 6 : 0;
  ctx.save(); ctx.scale(1.15, 1.15); ctx.translate(lunge, 0);
  const tw = Math.sin(t * 4) * 2;
  ctx.strokeStyle = '#c8782a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -13); ctx.quadraticCurveTo(-22, -12 + tw, -25, -19 + tw); ctx.stroke();
  ctx.strokeStyle = '#1a120c'; ctx.lineWidth = 2.7; ctx.beginPath(); ctx.moveTo(-22.5, -14.5 + tw * 0.7); ctx.lineTo(-23, -16 + tw * 0.8); ctx.moveTo(-24.6, -18 + tw); ctx.lineTo(-25, -19.4 + tw); ctx.stroke();
  const legs = [[-10, 0, true], [8, 1.6, true], [-7, 3.1, false], [11, 4.7, false]];
  for (const [x, ph, far] of legs.filter(l => l[2])) tigerLeg(x, mv ? Math.sin(g + ph) * 4 : 0, far);
  ell(0, -12.5, 15, 5.8, '#c8782a');
  ell(1, -9.5, 12, 3, '#ecd4b0');
  ctx.strokeStyle = '#1a120c'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let k = 0; k < 6; k++) { const x = -11 + k * 4; ctx.moveTo(x, -18); ctx.quadraticCurveTo(x + 1.5, -14, x - 0.5, -10.5); } ctx.stroke();
  ell(15, -15, 5.2, 4.6, '#c8782a');
  ell(19, -13.2, 3, 2.3, '#ecd4b0');
  ctx.fillStyle = '#0a0806'; circle(21.8, -14, 0.9);
  poly([12, -18.5, 13, -22, 15, -19], '#c8782a');
  ctx.strokeStyle = '#1a120c'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(13, -19); ctx.lineTo(15, -17.5); ctx.moveTo(14, -20); ctx.lineTo(16.5, -18.6); ctx.stroke();
  glowDot(17.4, -16.2, 2.8, '120,240,190', 0.9);
  ctx.fillStyle = '#d0ffe8'; ctx.fillRect(16.9, -16.7, 1.4, 0.9);
  for (const [x, ph, far] of legs.filter(l => !l[2])) tigerLeg(x, mv ? Math.sin(g + ph) * 4 : 0, far);
  ctx.restore();
}
function tigerLeg(x, s, far) {
  limb(x, -10, x + s, -1, 3.3, far ? '#8a4a1e' : '#b8682a');
  ctx.fillStyle = far ? '#6a3a18' : '#ecd4b0'; ctx.fillRect(x + s - 1.5, -2, 4.5, 2);
}
