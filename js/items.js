'use strict';
// ===== Gegenstände: Grundtypen, Affixe, Einzigartige, Erzeugung, Texte =====

const RARITY_COL = ['#c8c8c8', '#8888ff', '#ffff77', '#d0702a', '#2ed8c3'];
const RARITY_NAME = ['Normal', 'Magisch', 'Selten', 'Einzigartig', 'Fertigkeitsrune'];

// Statistik-Texte. # = Wert. "erhöht" wird bei negativen Werten zu "verringert".
const STAT_TEXT = {
  life: '+# maximales Leben', mana: '+# maximales Mana',
  incLife: '#% erhöhtes maximales Leben', incMana: '#% erhöhtes maximales Mana',
  lifeRegen: '# Leben pro Sekunde regeneriert', manaRegen: '+# Mana-Regeneration pro Sekunde',
  addDmg: '+# physischer Schaden für Angriffe', incPhys: '#% erhöhter Angriffsschaden',
  incSpell: '#% erhöhter Zauberschaden', incDmg: '#% erhöhter Schaden',
  atkSpeed: '#% erhöhtes Angriffstempo', castSpeed: '#% erhöhtes Zaubertempo',
  crit: '+#% kritische Trefferchance', critMulti: '+#% kritischer Schadensmultiplikator',
  moveSpeed: '#% erhöhtes Bewegungstempo', armour: '+# Rüstung', incArmour: '#% erhöhte Rüstung',
  evasion: '+#% Ausweichchance', leech: '#% des Angriffsschadens als Leben absaugen',
  rarity: '#% erhöhte Seltenheit gefundener Gegenstände', lifeOnKill: '+# Leben pro Tötung',
  cdr: '#% schnellere Abklingzeiten',
};
const DECIMAL_STATS = new Set(['lifeRegen', 'manaRegen', 'leech', 'crit']);

function fmtNum(v) { return Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','); }
function statText(s, v) {
  let t = STAT_TEXT[s] || s + ' #';
  if (v < 0) t = t.replace('+#', '-#').replace('erhöhte', 'verringerte').replace('erhöhtes', 'verringertes').replace('erhöhter', 'verringerter');
  return t.replace('#', fmtNum(Math.abs(v)));
}

// Grundtypen. lvl = ab welcher Gegenstandsstufe sie fallen können.
const BASES = [
  { slot: 'weapon', n: 'Kurzschwert', dmg: [4, 9], aps: 1.35, lvl: 1, kind: 'sword' },
  { slot: 'weapon', n: 'Breitschwert', dmg: [9, 17], aps: 1.2, lvl: 8, kind: 'sword' },
  { slot: 'weapon', n: 'Kriegsaxt', dmg: [11, 22], aps: 1.0, lvl: 4, kind: 'axe' },
  { slot: 'weapon', n: 'Dolch', dmg: [3, 8], aps: 1.6, lvl: 1, kind: 'dagger', imp: { crit: 3 } },
  { slot: 'weapon', n: 'Zauberstab', dmg: [2, 6], aps: 1.4, lvl: 1, kind: 'wand', imp: { incSpell: 15 } },
  { slot: 'weapon', n: 'Runenstab', dmg: [4, 10], aps: 1.25, lvl: 10, kind: 'staff', imp: { incSpell: 30 } },
  { slot: 'weapon', n: 'Kurzbogen', dmg: [3, 9], aps: 1.35, lvl: 1, kind: 'bow' },
  { slot: 'weapon', n: 'Jagdbogen', dmg: [6, 14], aps: 1.25, lvl: 6, kind: 'bow', imp: { crit: 2 } },
  { slot: 'weapon', n: 'Kompositbogen', dmg: [9, 20], aps: 1.2, lvl: 11, kind: 'bow', imp: { atkSpeed: 8 } },
  { slot: 'weapon', n: 'Eichenstab', dmg: [4, 9], aps: 1.2, lvl: 1, kind: 'staff', imp: { lifeRegen: 1 } },
  { slot: 'helm', n: 'Lederkappe', arm: 6, lvl: 1 },
  { slot: 'helm', n: 'Eisenhelm', arm: 16, lvl: 5 },
  { slot: 'helm', n: 'Hornkrone', arm: 28, lvl: 12 },
  { slot: 'body', n: 'Gewand', arm: 8, lvl: 1, imp: { mana: 15 } },
  { slot: 'body', n: 'Lederwams', arm: 16, lvl: 1 },
  { slot: 'body', n: 'Kettenhemd', arm: 36, lvl: 6 },
  { slot: 'body', n: 'Plattenpanzer', arm: 70, lvl: 13 },
  { slot: 'gloves', n: 'Handschuhe', arm: 4, lvl: 1 },
  { slot: 'gloves', n: 'Panzerhandschuhe', arm: 14, lvl: 8 },
  { slot: 'boots', n: 'Stiefel', arm: 4, lvl: 1 },
  { slot: 'boots', n: 'Eisenstiefel', arm: 14, lvl: 8 },
  { slot: 'ring', n: 'Eisenring', lvl: 1, imp: { addDmg: 1 } },
  { slot: 'ring', n: 'Rubinring', lvl: 3, imp: { life: 10 } },
  { slot: 'ring', n: 'Saphirring', lvl: 3, imp: { mana: 12 } },
  { slot: 'amulet', n: 'Bernsteinamulett', lvl: 1, imp: { incPhys: 8 } },
  { slot: 'amulet', n: 'Jadeamulett', lvl: 1, imp: { evasion: 3 } },
  { slot: 'amulet', n: 'Lapisamulett', lvl: 1, imp: { incSpell: 8 } },
];
const BASE_BY_NAME = Object.fromEntries(BASES.map(b => [b.n, b]));

// Affixe: p = Präfix (1) oder Suffix (0). n = Namensteil. a..b = Wertebereich auf Stufe 1, g = Wachstum pro Stufe.
const AFFIXES = [
  { s: 'life', p: 1, n: 'Kraft', a: 8, b: 15, g: 0.12, slots: 'helm body gloves boots ring amulet' },
  { s: 'mana', p: 1, n: 'Azur', a: 6, b: 12, g: 0.1, slots: 'helm gloves ring amulet weapon' },
  { s: 'addDmg', p: 1, n: 'Wut', a: 1, b: 3, g: 0.12, slots: 'weapon gloves ring' },
  { s: 'incPhys', p: 1, n: 'Wucht', a: 10, b: 20, g: 0.06, slots: 'weapon amulet' },
  { s: 'incSpell', p: 1, n: 'Glut', a: 10, b: 20, g: 0.06, slots: 'weapon amulet ring' },
  { s: 'armour', p: 1, n: 'Fels', a: 5, b: 12, g: 0.15, slots: 'helm body gloves boots' },
  { s: 'incArmour', p: 1, n: 'Erz', a: 10, b: 25, g: 0.04, slots: 'helm body' },
  { s: 'incLife', p: 1, n: 'Lebens', a: 4, b: 8, g: 0.03, slots: 'body amulet' },
  { s: 'atkSpeed', p: 0, n: 'der Eile', a: 4, b: 8, g: 0.03, slots: 'weapon gloves ring' },
  { s: 'castSpeed', p: 0, n: 'der Beschwörung', a: 4, b: 8, g: 0.03, slots: 'weapon amulet ring' },
  { s: 'crit', p: 0, n: 'der Schärfe', a: 1, b: 2, g: 0.03, slots: 'weapon amulet ring gloves' },
  { s: 'critMulti', p: 0, n: 'des Henkers', a: 10, b: 20, g: 0.04, slots: 'weapon amulet' },
  { s: 'moveSpeed', p: 0, n: 'des Wanderers', a: 5, b: 10, g: 0.03, slots: 'boots' },
  { s: 'evasion', p: 0, n: 'des Schattens', a: 2, b: 4, g: 0.03, slots: 'body boots helm gloves' },
  { s: 'lifeRegen', p: 0, n: 'der Erneuerung', a: 0.5, b: 1.5, g: 0.1, slots: 'body ring amulet helm' },
  { s: 'manaRegen', p: 0, n: 'der Klarheit', a: 0.5, b: 1.5, g: 0.08, slots: 'ring amulet helm' },
  { s: 'leech', p: 0, n: 'des Blutegels', a: 0.5, b: 1, g: 0.02, slots: 'weapon ring gloves amulet' },
  { s: 'rarity', p: 0, n: 'der Elster', a: 6, b: 14, g: 0.05, slots: 'helm boots ring amulet' },
  { s: 'lifeOnKill', p: 0, n: 'des Aasfressers', a: 2, b: 5, g: 0.1, slots: 'weapon gloves' },
];

const RARE_A = ['Grab', 'Blut', 'Aschen', 'Dorn', 'Schatten', 'Sturm', 'Seelen', 'Knochen', 'Nacht', 'Gift', 'Frost', 'Glut', 'Rache', 'Zorn'];
const RARE_B = ['zahn', 'biss', 'ruf', 'hülle', 'wacht', 'fluch', 'klinge', 'krone', 'griff', 'pfad', 'schwur', 'auge', 'herz', 'kralle'];

const UNIQUES = [
  { name: 'Die Glutkrone', base: 'Hornkrone', mods: [['life', 30], ['incSpell', 25], ['manaRegen', 2]], flavor: 'Wer sie trägt, brennt nie aus.' },
  { name: 'Wanderers letzter Schritt', base: 'Stiefel', mods: [['moveSpeed', 25], ['evasion', 8], ['life', 20]], flavor: 'Er ging, bis der Weg ihn ging.' },
  { name: 'Knochenbrecher', base: 'Kriegsaxt', mods: [['incPhys', 80], ['atkSpeed', -10], ['addDmg', 6], ['leech', 2]], flavor: 'Jeder Schlag ein Urteil.' },
  { name: 'Auge der Tiefe', base: 'Lapisamulett', mods: [['rarity', 40], ['crit', 2], ['mana', 20]], flavor: 'Es blinzelt nie.' },
  { name: 'Blutsiegel', base: 'Rubinring', mods: [['leech', 3], ['life', 25], ['lifeOnKill', 6]], flavor: 'Ein Schwur, mit Blut besiegelt.' },
  { name: 'Mantel der Stille', base: 'Gewand', mods: [['evasion', 15], ['incDmg', 20], ['mana', 40]], flavor: 'Kein Laut. Kein Schatten. Kein Zeuge.' },
  { name: 'Flüsternde Sehne', base: 'Jagdbogen', mods: [['atkSpeed', 20], ['addDmg', 5], ['moveSpeed', 10], ['evasion', 6]], flavor: 'Der Pfeil ist schon da, bevor der Bogen singt.' },
  { name: 'Wurzel der Welt', base: 'Eichenstab', mods: [['incPhys', 40], ['life', 40], ['lifeRegen', 3]], flavor: 'Älter als die Tiefe selbst.' },
  { name: 'Stab des Sternenfalls', base: 'Runenstab', mods: [['incSpell', 50], ['castSpeed', 12], ['mana', 30]], flavor: 'Er erinnert sich an den Himmel.' },
  { name: 'Splitterzahn', base: 'Dolch', mods: [['crit', 4], ['critMulti', 40], ['atkSpeed', 15]], flavor: 'Klein. Schnell. Endgültig.' },
];

let ITEM_ID = 1;

function rollRarity(bonus) {
  const m = 1 + bonus / 100, r = Math.random() * 100;
  if (r < 1.0 * m) return 3;
  if (r < 10 * m) return 2;
  if (r < 40 * m) return 1;
  return 0;
}

function rollVal(a, ilvl) {
  const v = rand(a.a, a.b) * (1 + a.g * (ilvl - 1));
  return DECIMAL_STATS.has(a.s) ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
}

function baseItem(b, ilvl) {
  const sc = 1 + 0.07 * (ilvl - 1);
  return {
    id: ITEM_ID++, base: b.n, slot: b.slot, ilvl, rarity: 0, name: b.n, mods: [],
    implicit: b.imp ? Object.entries(b.imp) : [],
    dmg: b.dmg ? [Math.round(b.dmg[0] * sc), Math.round(b.dmg[1] * sc)] : null,
    aps: b.aps || 0, arm: b.arm ? Math.round(b.arm * (1 + 0.06 * (ilvl - 1))) : 0,
  };
}

// Waffen nur passend zur Klasse des Helden
function baseAllowed(b) { return b.slot !== 'weapon' || !player.cls || CLASSES[player.cls].weapons.includes(b.kind); }

function makeUnique(ilvl) {
  const u = pick(UNIQUES.filter(u => baseAllowed(BASE_BY_NAME[u.base]))), b = BASE_BY_NAME[u.base];
  const it = baseItem(b, Math.max(ilvl, b.lvl));
  it.rarity = 3; it.name = u.name; it.flavor = u.flavor;
  it.mods = u.mods.map(([s, v]) => [s, v]);
  return it;
}

function makeItem(ilvl, bonus = 0, force = null) {
  let rar = force ?? rollRarity(bonus);
  if (rar === 3) return makeUnique(ilvl);
  const pool = BASES.filter(b => b.lvl <= ilvl + 1 && baseAllowed(b));
  const b = pick(pool);
  const it = baseItem(b, ilvl);
  it.rarity = rar;
  const n = rar === 0 ? 0 : rar === 1 ? randi(1, 2) : randi(3, 5);
  const maxEach = rar === 1 ? 1 : 3;
  const used = new Set(); let pre = null, suf = null, np = 0, ns = 0;
  const cand = AFFIXES.filter(a => a.slots.split(' ').includes(b.slot));
  for (let k = 0; k < n; k++) {
    const opts = cand.filter(a => !used.has(a.s) && (a.p ? np < maxEach : ns < maxEach));
    if (!opts.length) break;
    const a = pick(opts); used.add(a.s);
    if (a.p) { np++; pre = pre || a; } else { ns++; suf = suf || a; }
    it.mods.push([a.s, rollVal(a, ilvl)]);
  }
  if (rar === 1) it.name = (pre ? pre.n + b.n.toLowerCase() : b.n) + (suf ? ' ' + suf.n : '');
  else if (rar === 2) { const a = pick(RARE_A); it.name = a + pick(RARE_B); }
  return it;
}

// Fertigkeitsrune: eine Fertigkeit, die man lernen kann (bevorzugt noch unbekannte)
function makeRune(ilvl) {
  const pool = runePool(player.cls), unknown = pool.filter(id => !player.known.includes(id));
  const id = pick(unknown.length && Math.random() < 0.85 ? unknown : pool);
  if (!id) return null;
  return { id: ITEM_ID++, slot: 'skill', skill: id, base: 'Fertigkeitsrune', name: 'Rune: ' + SKILLS[id].name, rarity: 4, ilvl, mods: [], implicit: [] };
}

// Zeilen für den Tooltip
function itemLines(it) {
  const L = [], col = RARITY_COL[it.rarity];
  if (it.slot === 'skill') {
    const s = SKILLS[it.skill], who = s.cls === 'all' ? 'Alle Klassen' : CLASSES[s.cls] ? CLASSES[s.cls].name : s.cls;
    L.push({ t: s.name, c: col, size: 16, bold: true }, { t: 'Fertigkeitsrune · ' + who, c: '#7ab8b0' }, { sep: true }, { t: s.desc, c: '#cfcfcf' });
    if (s.mana) L.push({ t: 'Manakosten: ' + s.mana, c: '#8af' });
    if (s.cd) L.push({ t: 'Abklingzeit: ' + String(s.cd).replace('.', ',') + ' s', c: '#aaa' });
    L.push({ sep: true }, { t: player.known.includes(it.skill) ? 'Schon bekannt' : 'Im Inventar anklicken zum Lernen', c: player.known.includes(it.skill) ? '#c88' : '#7c7' });
    return L;
  }
  L.push({ t: it.name, c: col, size: 16, bold: true });
  if (it.rarity >= 2) L.push({ t: it.base, c: col, size: 15 });
  L.push({ sep: true });
  if (it.dmg) {
    L.push({ t: `Physischer Schaden: ${it.dmg[0]}–${it.dmg[1]}`, c: '#cfcfcf' });
    L.push({ t: `Angriffe pro Sekunde: ${it.aps.toFixed(2).replace('.', ',')}`, c: '#cfcfcf' });
  }
  if (it.arm) L.push({ t: `Rüstung: ${it.arm}`, c: '#cfcfcf' });
  L.push({ t: `Gegenstandsstufe: ${it.ilvl}`, c: '#8a8a8a' });
  if (it.implicit.length) { L.push({ sep: true }); for (const [s, v] of it.implicit) L.push({ t: statText(s, v), c: '#8888ff' }); }
  if (it.mods.length) { L.push({ sep: true }); for (const [s, v] of it.mods) L.push({ t: statText(s, v), c: '#8888ff' }); }
  if (it.flavor) { L.push({ sep: true }); L.push({ t: it.flavor, c: '#c0703a', italic: true }); }
  return L;
}

// ----- Symbol eines Gegenstands (gezeichnet, keine Bilder) -----
function gemColor(base) {
  if (base.startsWith('Rubin')) return '#d8303a';
  if (base.startsWith('Saphir') || base.startsWith('Lapis')) return '#3a6ae0';
  if (base.startsWith('Bernstein')) return '#e0a030';
  if (base.startsWith('Jade')) return '#3ac080';
  return '#a0a4aa';
}
function drawItemIcon(it, cx, cy, size) { pixelated('it|' + it.base + '|' + it.rarity + '|' + (it.skill || '') + '|' + Math.round(size), size * 1.3, size * 1.3, cx, cy, (x, y) => drawItemIconRaw(it, x, y, size)); }
function drawItemIconRaw(it, cx, cy, size) {
  const s = size / 40, b = BASE_BY_NAME[it.base] || {};
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const metal = it.rarity === 3 ? '#d8a070' : '#c4cad0';
  switch (it.slot) {
    case 'skill':
      ctx.fillStyle = '#16302c'; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.52; ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2ed8c3'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore(); drawSkillIconRaw(it.skill, cx, cy, s * 0.75); return;
    case 'weapon':
      ctx.rotate(-Math.PI / 4);
      if (b.kind === 'bow') {
        ctx.rotate(Math.PI / 4); ctx.strokeStyle = '#6a4424'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-6, -17); ctx.quadraticCurveTo(12, 0, -6, 17); ctx.stroke();
        ctx.strokeStyle = '#e0d8c0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, -17); ctx.lineTo(-6, 17); ctx.stroke();
      } else if (b.kind === 'axe') {
        ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-2, -18, 4, 36);
        ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(2, -16); ctx.quadraticCurveTo(16, -12, 14, 2); ctx.lineTo(2, -4); ctx.closePath(); ctx.fill();
      } else if (b.kind === 'wand' || b.kind === 'staff') {
        ctx.fillStyle = '#5b3d22'; ctx.fillRect(-2, -14, 4, b.kind === 'staff' ? 34 : 26);
        ctx.fillStyle = b.kind === 'staff' ? '#7fd4ff' : '#c07aff'; ctx.beginPath(); ctx.arc(0, -16, 5, 0, Math.PI * 2); ctx.fill();
      } else {
        const len = b.kind === 'dagger' ? 18 : 28;
        ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3, 8 - len); ctx.lineTo(0, 4 - len); ctx.lineTo(3, 8 - len); ctx.lineTo(3, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a08040'; ctx.fillRect(-8, 8, 16, 3);
        ctx.fillStyle = '#4a3020'; ctx.fillRect(-2, 11, 4, 8);
      }
      break;
    case 'helm':
      ctx.fillStyle = metal; ctx.beginPath(); ctx.arc(0, 4, 14, Math.PI, 0); ctx.lineTo(14, 10); ctx.lineTo(-14, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222'; ctx.fillRect(-8, 2, 16, 3); ctx.fillRect(-1.5, 2, 3, 9);
      if (it.base === 'Hornkrone') { ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-18, -16); ctx.lineTo(-8, -8); ctx.moveTo(12, -4); ctx.lineTo(18, -16); ctx.lineTo(8, -8); ctx.fill(); }
      break;
    case 'body':
      ctx.fillStyle = it.base === 'Gewand' ? '#5a3a7a' : it.base === 'Lederwams' ? '#7a5530' : metal;
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-5, -16); ctx.lineTo(0, -12); ctx.lineTo(5, -16); ctx.lineTo(14, -14); ctx.lineTo(18, -2); ctx.lineTo(11, 0); ctx.lineTo(10, 16); ctx.lineTo(-10, 16); ctx.lineTo(-11, 0); ctx.lineTo(-18, -2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, 4); ctx.lineTo(9, 4); ctx.stroke();
      break;
    case 'gloves':
      ctx.fillStyle = b.n === 'Panzerhandschuhe' ? metal : '#7a5530';
      ctx.fillRect(-9, -2, 18, 16);
      for (let f = 0; f < 4; f++) ctx.fillRect(-9 + f * 4.6, -14, 3.8, 13);
      ctx.fillRect(9, -2, 6, 4);
      break;
    case 'boots':
      ctx.fillStyle = b.n === 'Eisenstiefel' ? metal : '#6a4a2a';
      ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(4, -16); ctx.lineTo(4, 4); ctx.lineTo(16, 8); ctx.lineTo(16, 14); ctx.lineTo(-8, 14); ctx.closePath(); ctx.fill();
      break;
    case 'ring':
      ctx.strokeStyle = it.base === 'Eisenring' ? '#9aa0a6' : '#d0b050'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 3, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = gemColor(it.base); ctx.beginPath(); ctx.arc(0, -8, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'amulet':
      ctx.strokeStyle = '#b09040'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-12, -16); ctx.quadraticCurveTo(0, 6, 12, -16); ctx.stroke();
      ctx.fillStyle = gemColor(it.base); ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(7, 7); ctx.lineTo(0, 16); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
      break;
  }
  ctx.restore();
}
