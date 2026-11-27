'use strict';
// ===== Fertigkeiten aller Klassen (alle Werte hier) =====
// type: attack = Waffenschaden × mult, Tempo aus Angriffstempo
//       spell  = Grundschaden (base) × Zauberschaden, Zauberzeit (cast)
//       form   = Naturkraft des Druiden (base) × mult, Tempo der Gestalt
//       buff   = sofort, ohne Animation
// mobile: false = man bleibt dabei stehen. range: Reichweite beim Klick auf einen Gegner.
// cls: Klasse oder 'all' (für alle), 'bear' / 'tiger' = nur in der Gestalt.
// Runen: Fertigkeiten, die nicht in der Startleiste sind, kann man als Runen finden.

function buffMul(kind) {
  const b = player.buffs || {}; let m = 1;
  if (kind === 'dmg' && b.kriegsschrei) m *= 1.3;
  if (kind === 'speed' && b.instinkt) m *= 1.4;
  if (kind === 'move' && b.instinkt) m *= 1.15;
  if (kind === 'taken') { if (b.phoenix) m *= 0.6; if (b.bruellen) m *= 0.75; if (b.steinhaut) m *= 0.7; }
  return m;
}
const ATK = mult => () => rollAttack(mult * buffMul('dmg'));
const SPL = (base, mult = 1) => () => rollSpell(base, mult * buffMul('dmg'));
const NAT = (base, mult = 1) => () => rollCrit(rand(base[0], base[1]) * player.st.natMult * mult * buffMul('dmg'));

function aimAng(p, a) { return Math.atan2(a.ty - p.y, a.tx - p.x); }
function arc(p, range, half, roll, o, ang = p.face) {
  let n = 0;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > range + e.r) continue;
    if (d > 0.6 && angDiff(Math.atan2(e.y - p.y, e.x - p.x), ang) > half) continue;
    strike(e, roll(), o); n++;
  }
  return n;
}
function area(x, y, r, roll, o) {
  let n = 0;
  for (const e of enemies) if (e.alive && dist(x, y, e.x, e.y) <= r + e.r) { strike(e, roll ? roll() : null, o); n++; }
  return n;
}
function shoot(p, ang, o) {
  projs.push(Object.assign({ x: p.x + Math.cos(ang) * 0.4, y: p.y + Math.sin(ang) * 0.4, vx: Math.cos(ang) * o.speed, vy: Math.sin(ang) * o.speed,
    friendly: true, r: 0.16, life: 1, zh: 18, pierce: 0, aoe: 0, hitSet: new Set(), t: 0 }, o));
}
// Zielpunkt für Sprünge: höchstens max Kacheln weit, auf begehbarem Boden
function landing(p, tx, ty, max, walkThrough = true) {
  const d = dist(p.x, p.y, tx, ty);
  if (d > max) { tx = p.x + (tx - p.x) / d * max; ty = p.y + (ty - p.y) / d * max; }
  if (!walkThrough) { // nur bis zur ersten Wand
    const n = Math.ceil(dist(p.x, p.y, tx, ty) / 0.2); let lx = p.x, ly = p.y;
    for (let k = 1; k <= n; k++) { const x = p.x + (tx - p.x) * k / n, y = p.y + (ty - p.y) * k / n; if (Level.blocked(x, y, p.r)) break; lx = x; ly = y; }
    return { x: lx, y: ly };
  }
  for (let k = 0; k < 25 && Level.blocked(tx, ty, p.r); k++) { tx += (p.x - tx) * 0.15; ty += (p.y - ty) * 0.15; }
  if (Level.blocked(tx, ty, p.r)) return { x: p.x, y: p.y };
  return { x: tx, y: ty };
}
function moveTick(p, a, f, height) {
  const k = Math.min(1, f);
  p.x = a.sx + (a.ex - a.sx) * k; p.y = a.sy + (a.ey - a.sy) * k;
  p.z = height ? Math.sin(k * Math.PI) * height : 0;
}
function prepMove(p, a, max, through) {
  const t = landing(p, a.tx, a.ty, max, through);
  a.sx = p.x; a.sy = p.y; a.ex = t.x; a.ey = t.y;
}
function nearestTo(x, y, maxD, from = null, fromMax = 99) {
  let best = null, bd = maxD;
  for (const e of enemies) {
    if (!e.alive || (from && dist(from.x, from.y, e.x, e.y) > fromMax)) continue;
    const d = dist(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function setForm(form) {
  const p = player, ratio = p.life / p.st.maxLife;
  p.form = form; p.action = null;
  recalc(); p.life = Math.max(1, ratio * p.st.maxLife);
  const col = form === 'bear' ? '#8a6a40' : form === 'tiger' ? '#f0a040' : '#5ad0a0';
  FX.burst(p.x, p.y, 15, 30, col, 3, { up: 1.2 }); FX.burst(p.x, p.y, 15, 14, '#7af0c0', 2);
  Sfx.play(form ? 'roar' : 'flask');
}
function addBuff(name, t, extra = {}) { player.buffs[name] = Object.assign({ t, max: t }, extra); }

const SKILLS = {
  // ================= Glutritter =================
  glutschlag: { name: 'Glutschlag', cls: 'ritter', type: 'attack', mana: 0, cd: 0, mult: 1.0, range: 1.3, hit: 0.45, icon: 'slash', col: '#ff8a30',
    desc: 'Hieb mit der brennenden Klinge. Trifft alle Gegner vor dir und setzt sie in Brand.',
    use(p) { const n = arc(p, 1.55, 1.05, ATK(this.mult), { attack: true, burn: 0.3, el: 'fire' }); FX.add({ type: 'swing', x: p.x, y: p.y, ang: p.face, r: 1.3, dur: 0.2, col: '255,170,90' }); if (n) Sfx.play('hit'); } },
  flammenwelle: { name: 'Flammenwelle', cls: 'ritter', type: 'attack', mana: 8, cd: 0, mult: 1.3, range: 7, hit: 0.4, icon: 'wave', col: '#ff6a1a',
    desc: 'Schleudert eine Feuersichel aus der Klinge. Durchschlägt alle Gegner auf ihrem Weg.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'wave', speed: 11, r: 0.55, life: 0.7, pierce: 99, roll: ATK(this.mult), opts: { attack: true, burn: 0.3, el: 'fire' } }); Sfx.play('fire'); } },
  glutsprung: { name: 'Glutsprung', cls: 'ritter', type: 'attack', mana: 12, cd: 4, mult: 1.8, range: 6, mobile: false, dur: 0.55, hit: 1, icon: 'leap', col: '#ff8a30',
    desc: 'Springt zum Ziel, zerschmettert alles im Umkreis und hinterlässt brennenden Boden.',
    prep(p, a) { prepMove(p, a, 6, true); }, tick(p, a, f) { moveTick(p, a, f, 44); },
    use(p) {
      area(p.x, p.y, 2, ATK(this.mult), { attack: true, burn: 0.4, el: 'fire' });
      addZone({ kind: 'burn', x: p.x, y: p.y, r: 1.8, dur: 3, tick: 0.5, roll: ATK(0.25), opts: { el: 'fire' } });
      FX.add({ type: 'explo', x: p.x, y: p.y, r: 2, dur: 0.4 }); FX.burst(p.x, p.y, 2, 26, '#ff8a30', 3.5, { up: 0.8 });
      cam.shake = 9; Sfx.play('slam');
    } },
  feuerwirbel: { name: 'Feuerwirbel', cls: 'ritter', type: 'attack', mana: 10, cd: 2.5, mult: 1.4, range: 2, hit: 0.5, icon: 'spin', col: '#ffb040',
    desc: 'Eine Drehung mit der Flammenklinge. Trifft alle Gegner rund um dich.',
    use(p) { area(p.x, p.y, 2.2, ATK(this.mult), { attack: true, burn: 0.4, el: 'fire' }); FX.add({ type: 'spin', x: p.x, y: p.y, r: 2.1, dur: 0.3 }); Sfx.play('fire'); } },
  phoenix: { name: 'Phönixschild', cls: 'ritter', type: 'buff', mana: 15, cd: 12, icon: 'shield', col: '#ffb040',
    desc: '5 Sekunden lang: 40% weniger Schaden, und Flammen verbrennen Gegner in deiner Nähe.',
    use(p) { addBuff('phoenix', 5); FX.burst(p.x, p.y, 20, 30, '#ffb040', 3, { up: 1.2 }); Sfx.play('fire'); } },
  lavariss: { name: 'Lavariss', cls: 'ritter', type: 'attack', mana: 14, cd: 3, mult: 1.2, range: 6, hit: 0.4, icon: 'lava', col: '#ff5a1a',
    desc: 'Rammt die Klinge in den Boden. Ein Riss aus Lava bricht in einer Linie vor dir auf.',
    use(p, a) {
      const ang = aimAng(p, a);
      for (let k = 1; k <= 6; k++) {
        const x = p.x + Math.cos(ang) * k, y = p.y + Math.sin(ang) * k;
        if (!Level.walkable(x, y)) break;
        addZone({ kind: 'lava', x, y, r: 0.95, once: true, delay: k * 0.07, dur: k * 0.07 + 0.45, roll: ATK(this.mult), opts: { attack: true, burn: 0.3, el: 'fire' } });
      }
      cam.shake = 4; Sfx.play('slam');
    } },

  // ================= Waldläufer =================
  pfeilschuss: { name: 'Pfeilschuss', cls: 'jaeger', type: 'attack', mana: 0, cd: 0, mult: 1.0, range: 9, hit: 0.5, icon: 'arrow', col: '#d8c890',
    desc: 'Ein schneller, präziser Pfeil.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'arrow', speed: 17, life: 0.65, roll: ATK(this.mult), opts: { attack: true } }); Sfx.play('arrow'); } },
  mehrfachschuss: { name: 'Mehrfachschuss', cls: 'jaeger', type: 'attack', mana: 7, cd: 0, mult: 0.8, range: 8, hit: 0.5, icon: 'multi', col: '#e8d8a0',
    desc: 'Fünf Pfeile auf einmal, im Fächer.',
    use(p, a) { const g = aimAng(p, a); for (let k = -2; k <= 2; k++) shoot(p, g + k * 0.17, { kind: 'arrow', speed: 16, life: 0.6, roll: ATK(this.mult), opts: { attack: true } }); Sfx.play('arrow'); } },
  schattenrolle: { name: 'Schattenrolle', cls: 'jaeger', type: 'buff', mana: 5, cd: 2.5, mobile: false, dur: 0.32, hit: 1, icon: 'roll', col: '#8ad070',
    desc: 'Rollt blitzschnell zum Mauszeiger. Während der Rolle bist du nicht zu treffen.',
    prep(p, a) { prepMove(p, a, 4.2, false); }, tick(p, a, f) { moveTick(p, a, f, 0); p.invulnT = 0.1; if (Math.random() < 0.6) FX.burst(p.x, p.y, 8, 1, '#2a3a2a', 0.5, { up: 0.2 }); },
    use() {} },
  giftpfeil: { name: 'Giftpfeil', cls: 'jaeger', type: 'attack', mana: 9, cd: 0, mult: 0.9, range: 9, hit: 0.5, icon: 'poison', col: '#8ae060',
    desc: 'Ein Pfeil, der beim Aufprall eine Giftwolke freisetzt.',
    use(p, a) {
      shoot(p, aimAng(p, a), { kind: 'poison', speed: 14, life: 0.7, roll: ATK(this.mult), opts: { attack: true, poison: 0.4, el: 'poison' },
        onEnd: (x, y) => addZone({ kind: 'poison', x, y, r: 1.7, dur: 4, tick: 0.5, roll: ATK(0.22), opts: { el: 'poison' } }) });
      Sfx.play('arrow');
    } },
  pfeilregen: { name: 'Pfeilregen', cls: 'jaeger', type: 'attack', mana: 14, cd: 4, mult: 0.35, range: 10, hit: 0.4, icon: 'rain', col: '#e8d8a0',
    desc: 'Ein Hagel aus Pfeilen fällt auf das Zielgebiet.',
    use(p, a) { const t = landing(p, a.tx, a.ty, 10); addZone({ kind: 'rain', x: t.x, y: t.y, r: 2, delay: 0.3, dur: 2.7, tick: 0.25, roll: ATK(this.mult), opts: { attack: true } }); Sfx.play('arrow'); } },
  durchbohrer: { name: 'Durchbohrender Schuss', cls: 'jaeger', type: 'attack', mana: 8, cd: 0, mult: 2.1, range: 10, hit: 0.6, icon: 'pierce', col: '#ffffff',
    desc: 'Ein gewaltiger Schuss, der durch jeden Gegner in der Linie geht.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'arrow', big: true, speed: 24, life: 0.55, pierce: 99, roll: ATK(this.mult), opts: { attack: true } }); Sfx.play('arrow'); cam.shake = 2; } },
  rueckzug: { name: 'Rückzugsschuss', cls: 'jaeger', type: 'attack', mana: 8, cd: 3, mult: 0.9, range: 8, mobile: false, dur: 0.42, hit: 0.15, icon: 'retreat', col: '#8ad070',
    desc: 'Springt zurück und feuert dabei drei Pfeile nach vorn.',
    prep(p, a) { const g = aimAng(p, a); const b = { tx: p.x - Math.cos(g) * 3.5, ty: p.y - Math.sin(g) * 3.5 }; prepMove(p, Object.assign(a, { ax: a.tx, ay: a.ty, tx: b.tx, ty: b.ty }), 3.5, false); a.tx = a.ax; a.ty = a.ay; },
    tick(p, a, f) { moveTick(p, a, f, 18); p.face = aimAng(p, a); },
    use(p, a) { const g = aimAng(p, a); for (let k = -1; k <= 1; k++) shoot(p, g + k * 0.15, { kind: 'arrow', speed: 16, life: 0.6, roll: ATK(this.mult), opts: { attack: true } }); Sfx.play('arrow'); } },

  // ================= Runenmagier =================
  arkangeschoss: { name: 'Arkangeschoss', cls: 'magier', type: 'spell', base: [4, 8], mana: 1, cd: 0, cast: 0.45, range: 9, icon: 'orb', col: '#b08aff',
    desc: 'Ein suchendes Geschoss aus reiner Arkankraft.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'arcane', speed: 11, life: 1, homing: 6, roll: SPL(this.base), opts: { el: 'arcane' } }); Sfx.play('zap'); } },
  feuerball: { name: 'Feuerball', cls: 'magier', type: 'spell', base: [9, 16], mana: 7, cd: 0, cast: 0.6, range: 9, icon: 'fireball', col: '#ff7a20',
    desc: 'Feuerkugel, die beim Aufprall explodiert und Gegner in Brand setzt.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'fire', speed: 10, life: 1.3, aoe: 1.4, roll: SPL(this.base), opts: { burn: 0.3, el: 'fire' } }); Sfx.play('fire'); } },
  blinzeln: { name: 'Blinzeln', cls: 'magier', type: 'spell', mana: 8, cd: 3, cast: 0.2, mobile: false, hit: 0.9, icon: 'blink', col: '#9ad0ff',
    desc: 'Teleportiert dich zum Mauszeiger (höchstens 7 Kacheln).',
    prep(p, a) { const t = landing(p, a.tx, a.ty, 7); a.ex = t.x; a.ey = t.y; },
    use(p, a) { FX.burst(p.x, p.y, 15, 20, '#9ad0ff', 2.5); p.x = a.ex; p.y = a.ey; p.path = []; FX.burst(p.x, p.y, 15, 20, '#9ad0ff', 2.5); Sfx.play('zap'); } },
  frostring: { name: 'Frostring', cls: 'magier', type: 'spell', base: [7, 12], mana: 14, cd: 4, cast: 0.35, icon: 'nova', col: '#7cc8ff',
    desc: 'Eisige Welle um dich herum. Verlangsamt alle getroffenen Gegner.',
    use(p) { area(p.x, p.y, 3.2, SPL(this.base), { slow: 2.5, el: 'cold' }); FX.add({ type: 'nova', x: p.x, y: p.y, r: 3.2, dur: 0.45 }); FX.burst(p.x, p.y, 10, 26, '#cfefff', 4, { up: 0.5 }); Sfx.play('frost'); } },
  kettenblitz: { name: 'Kettenblitz', cls: 'magier', type: 'spell', base: [5, 15], mana: 10, cd: 0, cast: 0.55, range: 9, chains: 4, icon: 'bolt', col: '#a88cff',
    desc: 'Ein Blitz, der zu bis zu 4 weiteren Gegnern springt.',
    use(p, a) {
      let cur = nearestTo(a.tx, a.ty, 2.5, p, 11);
      if (!cur) { const g = aimAng(p, a); let bd = 7; for (const e of enemies) { if (!e.alive) continue; const d = dist(p.x, p.y, e.x, e.y); if (d < bd && angDiff(Math.atan2(e.y - p.y, e.x - p.x), g) < 0.8) { bd = d; cur = e; } } }
      const segs = [], seen = new Set(); let fx = p.x, fy = p.y;
      if (!cur) { const g = aimAng(p, a); segs.push([p.x, p.y, p.x + Math.cos(g) * 3, p.y + Math.sin(g) * 3]); }
      for (let n = 0; cur && n <= this.chains; n++) {
        seen.add(cur); segs.push([fx, fy, cur.x, cur.y]); fx = cur.x; fy = cur.y;
        strike(cur, SPL(this.base)(), { el: 'light' });
        let next = null, nd = 4.5;
        for (const e of enemies) { if (!e.alive || seen.has(e)) continue; const d = dist(fx, fy, e.x, e.y); if (d < nd) { nd = d; next = e; } }
        cur = next;
      }
      FX.add({ type: 'bolt', segs, dur: 0.22 }); Sfx.play('zap');
    } },
  meteor: { name: 'Meteor', cls: 'magier', type: 'spell', base: [30, 48], mana: 24, cd: 6, cast: 0.7, range: 10, icon: 'meteor', col: '#ff5020',
    desc: 'Ruft einen brennenden Meteor herab. Riesiger Schaden im Einschlaggebiet.',
    use(p, a) {
      const t = landing(p, a.tx, a.ty, 10);
      addZone({ kind: 'meteor', x: t.x, y: t.y, r: 2.2, once: true, delay: 0.9, dur: 1.3, roll: SPL(this.base), opts: { burn: 0.3, el: 'fire' },
        onFire: z => { cam.shake = 12; Sfx.play('slam'); FX.add({ type: 'explo', x: z.x, y: z.y, r: 2.4, dur: 0.5 }); FX.burst(z.x, z.y, 4, 40, '#ff8a30', 5, { up: 1.5 }); addZone({ kind: 'burn', x: z.x, y: z.y, r: 2, dur: 3, tick: 0.5, roll: SPL([3, 5]), opts: { el: 'fire' } }); } });
    } },
  eislanze: { name: 'Eislanze', cls: 'magier', type: 'spell', base: [12, 20], mana: 9, cd: 0, cast: 0.5, range: 10, icon: 'ice', col: '#bfe8ff',
    desc: 'Eine Lanze aus Eis, die alle Gegner durchbohrt und verlangsamt.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'ice', speed: 15, life: 0.8, r: 0.25, pierce: 99, roll: SPL(this.base), opts: { slow: 2, el: 'cold' } }); Sfx.play('frost'); } },

  // ================= Druide =================
  rankenpeitsche: { name: 'Rankenpeitsche', cls: 'druide', type: 'spell', base: [5, 10], mana: 0, cd: 0, cast: 0.5, range: 3.2, icon: 'whip', col: '#5ad0a0',
    desc: 'Eine dornige Ranke peitscht nach vorn und vergiftet alle Gegner in der Linie.',
    use(p, a) {
      const g = aimAng(p, a), cx = Math.cos(g), cy = Math.sin(g);
      for (const e of enemies) {
        if (!e.alive) continue;
        const dx = e.x - p.x, dy = e.y - p.y, along = dx * cx + dy * cy, perp = Math.abs(-dx * cy + dy * cx);
        if (along > 0 && along < 3.5 && perp < 0.6 + e.r) strike(e, SPL(this.base)(), { poison: 0.3, el: 'poison' });
      }
      FX.add({ type: 'whip', x: p.x, y: p.y, ang: g, dur: 0.25 }); Sfx.play('swing');
    } },
  dornenranken: { name: 'Dornenranken', cls: 'druide', type: 'spell', base: [4, 7], mana: 12, cd: 5, cast: 0.5, range: 9, icon: 'thorns', col: '#4ab070',
    desc: 'Ranken brechen aus dem Boden, halten Gegner 2 Sekunden fest und vergiften sie.',
    use(p, a) { const t = landing(p, a.tx, a.ty, 9); addZone({ kind: 'thorns', x: t.x, y: t.y, r: 2, dur: 3.5, tick: 0.5, roll: SPL(this.base), opts: { poison: 0.3, el: 'poison' }, first: { stun: 2 } }); Sfx.play('swing'); } },
  baerform: { name: 'Bärengestalt', cls: 'druide', type: 'buff', mana: 8, cd: 1, icon: 'bear', col: '#c08a50',
    desc: 'Verwandelt dich in einen Geisterbären: viel Leben und Rüstung, schwere Prankenhiebe, Erdstampfer und Brüllen.',
    use() { setForm('bear'); } },
  tigerform: { name: 'Tigergestalt', cls: 'druide', type: 'buff', mana: 8, cd: 1, icon: 'tiger', col: '#f0a040',
    desc: 'Verwandelt dich in einen Geistertiger: sehr schnell, rasende Klauen, Ansprung und Blutungen.',
    use() { setForm('tiger'); } },
  wirbelsturm: { name: 'Wirbelsturm', cls: 'druide', type: 'spell', base: [6, 10], mana: 12, cd: 0, cast: 0.5, range: 8, icon: 'tornado', col: '#bfe8d0',
    desc: 'Ein langsamer Wirbelsturm, der Gegner immer wieder trifft.',
    use(p, a) { shoot(p, aimAng(p, a), { kind: 'tornado', speed: 4.5, life: 2.2, r: 0.7, pierce: 999, rehit: 0.45, zh: 0, roll: SPL(this.base), opts: { el: 'nature' } }); Sfx.play('frost'); } },
  mondfeuer: { name: 'Mondfeuer', cls: 'druide', type: 'spell', base: [14, 24], mana: 10, cd: 1.5, cast: 0.5, range: 9, icon: 'moon', col: '#d8e8ff',
    desc: 'Ein Strahl aus Mondlicht schlägt am Ziel ein.',
    use(p, a) { const t = landing(p, a.tx, a.ty, 9); addZone({ kind: 'moon', x: t.x, y: t.y, r: 1.3, once: true, delay: 0.35, dur: 0.8, roll: SPL(this.base), opts: { el: 'arcane' }, onFire: () => Sfx.play('zap') }); } },

  // ----- Bärengestalt -----
  prankenhieb: { name: 'Prankenhieb', cls: 'bear', type: 'form', base: [9, 15], mana: 0, cd: 0, range: 1.4, hit: 0.45, icon: 'claw', col: '#c08a50',
    desc: 'Ein schwerer Prankenschlag gegen alle Gegner vor dir.',
    use(p) { const n = arc(p, 1.8, 1.1, NAT(this.base), { attack: true }); FX.add({ type: 'swing', x: p.x, y: p.y, ang: p.face, r: 1.5, dur: 0.2, col: '200,170,130' }); if (n) Sfx.play('hit'); } },
  erdstampfer: { name: 'Erdstampfer', cls: 'bear', type: 'form', base: [8, 13], mana: 10, cd: 3, mobile: false, dur: 0.55, hit: 0.6, icon: 'stomp', col: '#a08a60',
    desc: 'Stampft auf den Boden. Schadet und betäubt alle Gegner im Umkreis.',
    use(p) { area(p.x, p.y, 2.4, NAT(this.base), { attack: true, stun: 1.2 }); FX.add({ type: 'dust', x: p.x, y: p.y, r: 2.4, dur: 0.45 }); FX.burst(p.x, p.y, 2, 24, '#8a7a60', 3.5); cam.shake = 8; Sfx.play('slam'); } },
  bruellen: { name: 'Brüllen', cls: 'bear', type: 'buff', mana: 8, cd: 10, icon: 'roar', col: '#e0c080',
    desc: 'Ein markerschütterndes Brüllen: Gegner in der Nähe sind kurz betäubt, du nimmst 6 s lang 25% weniger Schaden.',
    use(p) { addBuff('bruellen', 6); area(p.x, p.y, 3.5, null, { stun: 1.5 }); FX.add({ type: 'nova', x: p.x, y: p.y, r: 3.5, dur: 0.4, col: '230,200,140' }); cam.shake = 5; Sfx.play('roar'); } },
  ansturm: { name: 'Ansturm', cls: 'bear', type: 'form', base: [10, 16], mana: 10, cd: 4, mobile: false, dur: 0.45, hit: 2, range: 5, icon: 'charge', col: '#c08a50',
    desc: 'Stürmt nach vorn und schleudert alle Gegner auf dem Weg zur Seite.',
    prep(p, a) { prepMove(p, a, 5.5, false); a.hitSet = new Set(); },
    tick(p, a, f) {
      moveTick(p, a, f, 0);
      for (const e of enemies) if (e.alive && !a.hitSet.has(e) && dist(p.x, p.y, e.x, e.y) < 1.1 + e.r) { a.hitSet.add(e); strike(e, NAT(this.base)(), { attack: true, knock: 1.5, stun: 0.6 }); Sfx.play('hit'); }
      if (Math.random() < 0.5) FX.burst(p.x, p.y, 2, 2, '#8a7a60', 1);
    }, use() {} },
  menschenform: { name: 'Menschengestalt', cls: 'form', type: 'buff', mana: 0, cd: 0.5, icon: 'human', col: '#5ad0a0',
    desc: 'Nimmt wieder menschliche Gestalt an.',
    use() { setForm(null); } },

  // ----- Tigergestalt -----
  klauenhieb: { name: 'Klauenhieb', cls: 'tiger', type: 'form', base: [5, 9], mana: 0, cd: 0, range: 1.3, hit: 0.4, icon: 'claw', col: '#f0a040',
    desc: 'Blitzschnelle Klauen. Lässt Gegner bluten.',
    use(p) { const n = arc(p, 1.5, 1.0, NAT(this.base), { attack: true, bleed: 0.25 }); FX.add({ type: 'claws', x: p.x, y: p.y, ang: p.face, dur: 0.18 }); if (n) Sfx.play('hit'); } },
  ansprung: { name: 'Ansprung', cls: 'tiger', type: 'form', base: [8, 13], mult: 1.6, mana: 6, cd: 2, mobile: false, dur: 0.35, hit: 1, range: 6, icon: 'pounce', col: '#f0a040',
    desc: 'Springt auf den Gegner am Mauszeiger und reißt ihn nieder.',
    prep(p, a) {
      const e = nearestTo(a.tx, a.ty, 2.5, p, 7);
      if (e) { const d = dist(p.x, p.y, e.x, e.y) || 1; a.tx = e.x - (e.x - p.x) / d * (e.r + 0.4); a.ty = e.y - (e.y - p.y) / d * (e.r + 0.4); }
      prepMove(p, a, 6, true);
    },
    tick(p, a, f) { moveTick(p, a, f, 22); },
    use(p) { area(p.x, p.y, 1.4, NAT(this.base, this.mult), { attack: true, bleed: 0.3 }); FX.add({ type: 'claws', x: p.x, y: p.y, ang: p.face, dur: 0.2 }); Sfx.play('hit'); cam.shake = 4; } },
  zerfleischen: { name: 'Zerfleischen', cls: 'tiger', type: 'form', base: [8, 12], mult: 1.2, mana: 8, cd: 1, range: 1.3, hit: 0.45, icon: 'bleed', col: '#d02020',
    desc: 'Reißt tiefe Wunden. Getroffene Gegner bluten stark.',
    use(p) { arc(p, 1.5, 1.0, NAT(this.base, this.mult), { attack: true, bleed: 1.2 }); FX.add({ type: 'claws', x: p.x, y: p.y, ang: p.face, dur: 0.25, col: '220,40,40' }); Sfx.play('hit'); } },
  instinkt: { name: 'Raubtierinstinkt', cls: 'tiger', type: 'buff', mana: 10, cd: 12, icon: 'eye', col: '#7af0c0',
    desc: '6 Sekunden lang: 40% schnellere Angriffe und 15% schneller laufen.',
    use(p) { addBuff('instinkt', 6); FX.burst(p.x, p.y, 15, 20, '#7af0c0', 2.5, { up: 1 }); Sfx.play('roar'); } },

  // ================= Für alle Klassen =================
  verjuengung: { name: 'Verjüngung', cls: 'all', type: 'buff', mana: 14, cd: 14, icon: 'heal', col: '#7af090',
    desc: 'Heilt 45% deines Lebens über 4 Sekunden.',
    use(p) { addBuff('regen', 4, { rate: p.st.maxLife * 0.45 / 4 }); FX.burst(p.x, p.y, 15, 20, '#7af090', 2, { up: 1.3, grav: -60 }); Sfx.play('flask'); } },
  steinhaut: { name: 'Steinhaut', cls: 'all', type: 'buff', mana: 12, cd: 15, icon: 'stone', col: '#b0a898',
    desc: '6 Sekunden lang: 30% weniger erlittener Schaden.',
    use(p) { addBuff('steinhaut', 6); FX.burst(p.x, p.y, 15, 20, '#b0a898', 2); Sfx.play('slam'); } },
  kriegsschrei: { name: 'Kriegsschrei', cls: 'all', type: 'buff', mana: 10, cd: 12, icon: 'shout', col: '#ff6040',
    desc: '6 Sekunden lang: 30% mehr Schaden. Gegner in der Nähe werden verlangsamt.',
    use(p) { addBuff('kriegsschrei', 6); area(p.x, p.y, 4, null, { slow: 2 }); FX.add({ type: 'nova', x: p.x, y: p.y, r: 4, dur: 0.4, col: '255,110,70' }); Sfx.play('roar'); } },
};
for (const id in SKILLS) SKILLS[id].id = id;

// Fertigkeiten, die man als Rune finden kann (alles außer Gestalt-Fertigkeiten)
function runePool(cls) {
  return Object.values(SKILLS).filter(s => (s.cls === cls || s.cls === 'all') && !['bear', 'tiger', 'form'].includes(s.cls)).map(s => s.id);
}

// ---------- Symbole ----------
function drawSkillIcon(id, x, y, size = 1) { pixelated('sk|' + id + '|' + size.toFixed(2), 44 * size, 44 * size, x, y, (a, c) => drawSkillIconRaw(id, a, c, size)); }
function drawSkillIconRaw(id, x, y, size = 1) {
  const s = SKILLS[id]; if (!s) return;
  const c = s.col;
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const L = (pts, w = 2.5, col = c) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.stroke(); };
  const glow = (gx, gy, r) => glowDot(gx, gy, r, hexRgb(c).join(','), 0.8);
  switch (s.icon) {
    case 'slash': L([[-10, 12], [10, -10]], 3.5, '#dfe4ea'); L([[-13, 6], [-5, 14]], 3, '#c09040'); ctx.globalAlpha = 0.7; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-4, 6, 16, -1.6, -0.1); ctx.stroke(); ctx.globalAlpha = 1; break;
    case 'wave': for (let k = 0; k < 3; k++) { ctx.globalAlpha = 1 - k * 0.3; ctx.strokeStyle = c; ctx.lineWidth = 4 - k; ctx.beginPath(); ctx.arc(-8 + k * 7, 0, 12, -1.1, 1.1); ctx.stroke(); } ctx.globalAlpha = 1; break;
    case 'leap': L([[-14, 10], [-4, -14], [10, 6]], 3, '#e8d8b0'); glow(10, 10, 10); L([[2, 13], [18, 13]], 2, c); break;
    case 'spin': for (let k = 0; k < 3; k++) { ctx.strokeStyle = c; ctx.globalAlpha = 1 - k * 0.25; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 6 + k * 5, k, k + 3.6); ctx.stroke(); } ctx.globalAlpha = 1; break;
    case 'shield': glow(0, 0, 18); poly([0, -14, 11, -8, 9, 6, 0, 14, -9, 6, -11, -8], '#3a2a20'); L([[0, -14], [11, -8], [9, 6], [0, 14], [-9, 6], [-11, -8], [0, -14]], 2, c); L([[-4, 4], [0, -6], [4, 4]], 2.5, '#ffe0a0'); break;
    case 'lava': L([[-14, 10], [-6, 2], [-8, -2], [2, -6], [0, -10], [12, -14]], 4, '#3a1a10'); L([[-14, 10], [-6, 2], [-8, -2], [2, -6], [0, -10], [12, -14]], 2, c); glow(-6, 2, 7); glow(2, -6, 7); break;
    case 'arrow': L([[-13, 13], [11, -11]], 2.2, '#c8b890'); poly([13, -13, 5, -11, 11, -5], '#dfe4ea'); L([[-13, 13], [-9, 15]], 2, '#e8e0d0'); L([[-13, 13], [-15, 9]], 2, '#e8e0d0'); break;
    case 'multi': for (let k = -2; k <= 2; k++) { const a = -Math.PI / 2 + k * 0.32; L([[0, 14], [Math.cos(a) * 16, 14 + Math.sin(a) * 26]], 1.8, '#d8c890'); } break;
    case 'roll': ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-2, 2, 9, 0.5, 5.5); ctx.stroke(); poly([5, -8, 12, -5, 5, -1], c); L([[-16, 12], [-8, 12]], 2, '#4a6a4a'); break;
    case 'poison': glow(4, -4, 14); L([[-13, 13], [6, -6]], 2.2, '#c8b890'); for (const [a, b] of [[6, -8], [10, -2], [2, -12], [12, -10]]) { ctx.fillStyle = c; circle(a, b, 2.6); } break;
    case 'rain': for (let k = 0; k < 5; k++) L([[-12 + k * 6, -14 + (k % 2) * 5], [-14 + k * 6, -4 + (k % 2) * 5]], 1.8, '#d8c890'); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 10, 14, 4, 0, 0, Math.PI * 2); ctx.stroke(); break;
    case 'pierce': L([[-15, 0], [15, 0]], 3, '#ffffff'); poly([16, 0, 9, -4, 9, 4], '#ffffff'); for (const xx of [-6, 3]) L([[xx, -8], [xx, 8]], 2, 'rgba(255,255,255,0.4)'); break;
    case 'retreat': L([[10, 10], [-4, -6], [-12, 4]], 3, '#8ad070'); poly([-14, 6, -12, -2, -6, 4], '#8ad070'); L([[0, 0], [14, -10]], 2, '#d8c890'); break;
    case 'orb': glow(0, 0, 15); ctx.fillStyle = '#e8dcff'; circle(0, 0, 5); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0.6, 0, Math.PI * 2); ctx.stroke(); break;
    case 'fireball': { const g = ctx.createRadialGradient(2, 2, 1, 2, 2, 15); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.5, '#ff8a20'); g.addColorStop(1, 'rgba(200,40,0,0)'); ctx.fillStyle = g; circle(2, 2, 15); poly([-4, -4, -16, -14, -8, 2], 'rgba(255,120,30,0.6)'); break; }
    case 'blink': for (let k = 0; k < 3; k++) { ctx.globalAlpha = 0.3 + k * 0.35; ctx.fillStyle = c; circle(-10 + k * 9, 4 - k * 4, 3 + k); } ctx.globalAlpha = 1; glow(8, -4, 10); break;
    case 'nova': ctx.strokeStyle = '#d8f2ff'; ctx.lineWidth = 2.5; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.stroke(); } break;
    case 'bolt': { const pts = [[-12, -15], [-2, -3], [-8, 0], [4, 14], [1, 2], [8, -1], [-2, -15]]; L(pts, 6, 'rgba(140,170,255,0.55)'); L(pts, 2, '#eef6ff'); break; }
    case 'meteor': L([[-14, -14], [2, 2]], 5, 'rgba(255,120,40,0.5)'); glow(5, 5, 13); ctx.fillStyle = '#5a3020'; circle(5, 5, 6); ctx.fillStyle = '#ffb040'; circle(3, 3, 2); break;
    case 'ice': poly([-14, 10, 10, -10, 16, -16, 10, -6], '#bfe8ff'); L([[-14, 10], [16, -16]], 1, '#ffffff'); break;
    case 'whip': ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-14, 12); ctx.bezierCurveTo(-4, -16, 6, 16, 15, -10); ctx.stroke(); for (const [a, b] of [[-6, 0], [4, 2], [11, -4]]) L([[a, b], [a + 3, b - 3]], 1.5, '#a0e0b0'); break;
    case 'thorns': for (let k = -2; k <= 2; k++) poly([k * 6 - 3, 14, k * 6, -6 - Math.abs(k) * -2 - 6, k * 6 + 3, 14], k % 2 ? '#2e7a4a' : c); break;
    case 'bear': ell(0, 3, 13, 10, '#5a3d24'); ell(-9, -7, 4, 4, '#5a3d24'); ell(9, -7, 4, 4, '#5a3d24'); ell(0, 8, 5, 3.5, '#7a5a3a'); glow(-5, 0, 4); glow(5, 0, 4); break;
    case 'tiger': ell(0, 2, 12, 11, '#c8782a'); poly([-12, -4, -9, -14, -4, -8], '#c8782a'); poly([12, -4, 9, -14, 4, -8], '#c8782a'); L([[-6, -8], [-3, -2]], 2, '#1a120c'); L([[6, -8], [3, -2]], 2, '#1a120c'); ell(0, 8, 5, 3, '#ecd4b0'); glow(-5, 1, 4); glow(5, 1, 4); break;
    case 'tornado': for (let k = 0; k < 5; k++) { ctx.strokeStyle = c; ctx.globalAlpha = 0.5 + k * 0.1; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(k * 1.5 - 3, -12 + k * 6, 13 - k * 2.4, 3, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.globalAlpha = 1; break;
    case 'moon': glow(0, 0, 16); ctx.fillStyle = '#e8f0ff'; circle(0, 0, 9); ctx.fillStyle = '#1a1c2a'; circle(4, -3, 8); break;
    case 'claw': for (let k = -1; k <= 1; k++) L([[-10 + k * 6, -12], [6 + k * 6, 12]], 2.6, c); break;
    case 'stomp': L([[-14, 10], [14, 10]], 2, '#8a7a60'); ell(0, 0, 9, 7, '#5a3d24'); for (let k = 0; k < 4; k++) ell(-6 + k * 4, -7, 1.8, 2.2, '#e8e0d0'); break;
    case 'roar': for (let k = 0; k < 3; k++) { ctx.strokeStyle = c; ctx.globalAlpha = 1 - k * 0.25; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-8, 0, 6 + k * 6, -0.8, 0.8); ctx.stroke(); } ctx.globalAlpha = 1; break;
    case 'charge': L([[-14, 0], [8, 0]], 4, c); poly([15, 0, 6, -7, 6, 7], c); L([[-14, -7], [-4, -7]], 2, 'rgba(255,255,255,0.4)'); L([[-14, 7], [-4, 7]], 2, 'rgba(255,255,255,0.4)'); break;
    case 'human': ctx.fillStyle = c; circle(0, -9, 5); poly([-7, 14, -5, -2, 5, -2, 7, 14], c); break;
    case 'pounce': L([[-14, 12], [-2, -10], [12, 4]], 3, c); for (let k = -1; k <= 1; k++) L([[10 + k * 3, -2], [14 + k * 3, 8]], 1.8, '#ffffff'); break;
    case 'bleed': for (let k = -1; k <= 1; k++) L([[-8 + k * 6, -12], [4 + k * 6, 10]], 2.6, '#f0a040'); for (const [a, b] of [[-4, 12], [4, 14], [10, 10]]) { ctx.fillStyle = '#d02020'; circle(a, b, 2); } break;
    case 'eye': ctx.fillStyle = '#1a2a22'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill(); glow(0, 0, 9); ctx.fillStyle = '#0a0806'; ctx.fillRect(-1.2, -6, 2.4, 12); break;
    case 'heal': glow(0, 0, 16); L([[0, -11], [0, 11]], 5, c); L([[-11, 0], [11, 0]], 5, c); break;
    case 'stone': poly([-12, 6, -8, -10, 4, -13, 13, -2, 9, 11, -4, 13], '#7a7268'); L([[-6, -4], [2, 2], [8, -6]], 1.2, '#4a443c'); break;
    case 'shout': poly([-12, -5, -4, -5, 4, -12, 4, 12, -4, 5, -12, 5], '#a08060'); for (let k = 0; k < 2; k++) { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, 0, 7 + k * 5, -0.8, 0.8); ctx.stroke(); } break;
  }
  ctx.restore();
}
