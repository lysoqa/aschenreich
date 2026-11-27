'use strict';
// ===== Pixel-Sprites: Helden, Druiden-Gestalten, Gegner, Waffen =====
// Jede Zeile ist eine Pixelreihe, jedes Zeichen eine Farbe aus SP ('.' = durchsichtig).
// Alle Figuren schauen nach rechts und werden beim Zeichnen gespiegelt. Füße unten in der Mitte.

const SP = {
  k: '#14081f', x: '#24262e', t: '#3a3e4a', S: '#5a6070', s: '#8a90a8',
  o: '#ff8a2a', O: '#ffc04a', y: '#ffd84a', e: '#fff4c0',
  r: '#a3202e', R: '#d9453b', d: '#5c0d1c',
  B: '#3a2416', b: '#5a3a24', n: '#8a6040', c: '#d8b890', h: '#c8946a',
  z: '#1a2e20', Z: '#2e4a36', q: '#5ad0a0', Q: '#c8ffe8', g: '#b8ff3c', G: '#62d62a',
  U: '#151a36', u: '#232850', v: '#3a4a90', i: '#9ad0ff', I: '#e0f2ff',
  f: '#e8dcc0', F: '#b9a892', w: '#efe4d2',
  p: '#2e1247', P: '#4a1f78', m: '#7b3fb8', l: '#a86ae0',
};

function tinted(src, color, alpha = 1) {
  const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in';
  g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function buildSpr(rows, pal) {
  const base = spriteFromRows(rows, Object.assign({}, SP, pal || {}));
  const ice = makeCanvas(base.width, base.height), g = ice.getContext('2d');
  g.drawImage(base, 0, 0); g.globalAlpha = 0.5; g.drawImage(tinted(base, '#9ad0ff'), 0, 0);
  return { base, white: tinted(base, '#ffffff'), ice, w: base.width, h: base.height };
}
const legsOf = (rows, from, legs) => rows.slice(0, from).concat(legs);

// ---------- Helden ----------
const RITTER_A = [
  '......kkkk......',
  '.....ktSStk.....',
  '....ktSSSStk....',
  '....ktoOOotk....',
  '....kttottxk....',
  '...rkxttttxk....',
  '..rRkkxxxxkk....',
  '.rRkSStttttSk...',
  '.rRktttottttk...',
  'rRdkxttottttk...',
  'rRdkxtttottxk...',
  'rRdkxttottxxk...',
  'rRdkkBBByBBkk...',
  'rRd.kxtttttxk...',
  'rd..kxtk.ktxk...',
  'r...kxtk.ktxk...',
  '....kxtk.ktxk...',
  '....ktSk.kStk...',
  '...kSSSk.kSSSk..',
  '...kkkkk.kkkkk..',
];
const RITTER_B = legsOf(RITTER_A, 14, [
  'rd..kxtkktxk....',
  'r..kxtk..ktxk...',
  '..kxtk....ktxk..',
  '..ktSk....kStk..',
  '.kSSSk...kSSSk..',
  '.kkkkk...kkkkk..',
]);
const JAEGER_A = [
  '..f.kkkk........',
  '..fkzZZZk.......',
  '..kzZZZZZk......',
  '..kzZkkkZk......',
  '.kzZkkkgkk......',
  '.kzZkwwwkk......',
  '.kzzkkkkkk......',
  'kzzkbbnbbk......',
  'kzkbbnbbbBk.....',
  'kzkbbbnbbBk.....',
  'kz.kbbbnbBk.....',
  'kz.kbbbbnBk.....',
  '.z.kBBcBBBk.....',
  '...kbBkkbBk.....',
  '...kBBk.kBk.....',
  '...kBBk.kBk.....',
  '...kbBk.kbk.....',
  '...kbBk.kbbk....',
  '..kbbBk.kbbbk...',
  '..kkkkk.kkkkk...',
];
const JAEGER_B = legsOf(JAEGER_A, 14, [
  '...kBBkkBk......',
  '..kBBk..kBk.....',
  '..kbBk...kbk....',
  '.kbBk....kbbk...',
  '.kbbBk...kbbbk..',
  '.kkkkk...kkkkk..',
]);
const MAGIER_A = [
  '.....kkk........',
  '....kUUUk.......',
  '...kUuuuUk......',
  '..kUukkkuUk.....',
  '..kUkkikiUk.....',
  '.kUukkkkkuk.....',
  '.kUUukkkuUk.....',
  'kUmmmmymmmmk....',
  'kUuuuuyuuuuk....',
  '.kUuuuyuuuuk....',
  '.kUuuuyuuuuk....',
  '.kUrrrrrrrUk....',
  '.kUuuuyuuuuk....',
  'kUuuuuyuuuuUk...',
  'kUuuuuyuuuuUk...',
  'kUuuuuyuuuuuUk..',
  'kUuuuuyuuuuuUk..',
  'kUuuuuyuuuuuUk..',
  'kUilUuyuUliUUk..',
  'kkkkkkkkkkkkkk..',
];
const MAGIER_B = legsOf(MAGIER_A, 15, [
  '.kUuuuyuuuuuUk..',
  '.kUuuuyuuuuuuUk.',
  '.kUuuuyuuuuuuUk.',
  '.kUilUyuUliUUUk.',
  '.kkkkkkkkkkkkkk.',
]);
const DRUIDE_A = [
  '..f...f.........',
  '..ff.ff.........',
  '...fff..........',
  '...kkkk.........',
  '..kZZZZk........',
  '.kZkkkZZk.......',
  '.kZkqkkZk.......',
  '.kZkFfkZk.......',
  'kbnbnbnbbk......',
  'knbnbnbnbnk.....',
  '.kzZZqZZzk......',
  '.kzZZZqZzk......',
  '.kzZZqZZzk......',
  '.kBBBcBBBk......',
  '..kzZkkZzk......',
  '..kBbk.kBk......',
  '..kBbk.kBk......',
  '..kbbk.kbbk.....',
  '.knnbk.knnbk....',
  '.kkkkk.kkkkk....',
];
const DRUIDE_B = legsOf(DRUIDE_A, 15, [
  '..kBbkkBk.......',
  '.kBbk..kBk......',
  '.kbbk...kbbk....',
  'knnbk...knnbk...',
  'kkkkk...kkkkk...',
]);

// Anker: ax = Mitte der Füße, hand = Position der Waffenhand
const HERO_SPR = {
  ritter: { frames: [buildSpr(RITTER_A), buildSpr(RITTER_B)], ax: 8, hand: [12, 10] },
  jaeger: { frames: [buildSpr(JAEGER_A), buildSpr(JAEGER_B)], ax: 7, hand: [11, 10] },
  magier: { frames: [buildSpr(MAGIER_A), buildSpr(MAGIER_B)], ax: 7, hand: [11, 10] },
  druide: { frames: [buildSpr(DRUIDE_A), buildSpr(DRUIDE_B)], ax: 6, hand: [10, 11] },
};

// ---------- Waffen (zeigen nach oben, Drehpunkt = Griff) ----------
const WEAPON_SPR = {
  sword: { s: buildSpr(['...k...', '..kek..', '..kOk..', '.koxok.', '.koxok.', '.koxok.', '.koxok.', '.koxok.', '.koxok.', '.koxok.', '.koxok.', '.koxok.',
    'kOyyyOk', 'kkkBkkk', '..kBk..', '..kBk..', '..kyk..', '...k...']), px: 3.5, py: 14.5 },
  bow: { s: buildSpr(['.kk...', 'kbbk..', '.kbbk.', '..kbk.', '..kbk.', '...kbk', '...kbk', '...kck', '...kck', '...kbk', '...kbk', '..kbk.', '..kbk.', '.kbbk.', 'kbbk..', '.kk...']), px: 4.5, py: 8 },
  staff: { s: buildSpr(['..k..', '.kik.', 'kiIik', '.kik.', '..k..', '.k.k.', 'kb.bk', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.',
    '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kBk.', '..k..']), px: 2.5, py: 14 },
  oak: { s: buildSpr(['.kkk.', 'kqQqk', 'kQqQk', 'kqQqk', '.kbk.', 'zkbkz', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.', '.kbk.',
    '.kbk.', '.kbk.', '.kbk.', '.kBk.', '..k..']), px: 2.5, py: 11 },
};

// ---------- Druiden-Gestalten ----------
const BEAR_A = [
  '...........kfk.kfk..........',
  '.........kkBBBkBBBkk....kk..',
  '........kBBbbbbbbbBBk..kbBk.',
  '.......kBbbbbbbbbbbbBkkbbbbk',
  '......kBbbqbbbbbbbbbbBbbbqbk',
  '.....kBbbqqqbbbbbbbbbbbbbbnnk',
  '....kBbbbbqbbbbbbbbbbbbbbbnBk',
  '...kBbbbbbbbbbbbbbbbbbbbbkkk.',
  '..kBbbbbbbbbbbbbbbbbbbbbk....',
  '..kBBbbbbbbbbbbbbbbbbbBk.....',
  '..kBBBbbbbbbbbbbbbbbBBk......',
  '...kBBkBBBkkkkkkBBkBBk.......',
  '...kBk.kBk......kBk.kBk......',
  '...kBk.kBk......kBk.kBk......',
  '..kffk.kffk....kffk.kffk.....',
];
const BEAR_B = legsOf(BEAR_A, 11, [
  '...kBBBBkkkkkkkkBBBBk........',
  '..kBk..kBk....kBk..kBk.......',
  '.kBk....kBk..kBk....kBk......',
  'kffk....kffkkffk....kffk.....',
]);
const TIGER_PAL = { O: '#e08a30' };
const TIGER_A = [
  '......................kk.kk.',
  'k....................kOOkOOk',
  '.k...kkkkkkkkkkkkkkk.kOOOOOk',
  '.Ok.kOOkOOOkOOOkOOOOkOOqOOOk',
  '..OkOOOkOOkOOOkOOOkOOOOOOwwk',
  '...kOOOOkOOOkOOOkOOOOOOOwwk.',
  '...kOwwwwwwwwwwwwwwwOOOkkk..',
  '....kOOk.......kOOk.kOk.....',
  '....kOk.......kOk...kOk.....',
  '...kwk.......kwk...kwk......',
];
const TIGER_B = legsOf(TIGER_A, 7, [
  '...kOOk.........kOOkOk......',
  '..kOk..kOk....kOk..kOk......',
  '.kwk...kwk...kwk....kwk.....',
]);
const FORM_SPR = {
  bear: { frames: [buildSpr(BEAR_A), buildSpr(BEAR_B)], ax: 14 },
  tiger: { frames: [buildSpr(TIGER_A, TIGER_PAL), buildSpr(TIGER_B, TIGER_PAL)], ax: 14 },
};

// ---------- Gegner ----------
const GHUL_PAL = { G: '#6f7d62', h: '#4f5c46' };
const KOLOSS_ROWS = [
  '......kkkkk.........',
  '.....kSSSSSk........',
  '.....kSSSoSk........',
  '...kkkSSSSSkkk......',
  '..kSSSSSSSSSSSk.....',
  '.kSSStSSSSSSSStk....',
  'kSSStSoSSSStSSStk...',
  'kSSttSSoSSSSStStSk..',
  'kSStSSSoSSSStSSStk..',
  'kStSSSSSoSSSSSSStk..',
  '.kkSSSSSSSSSSSSkSSk.',
  '..kSStSSSSStSSkSSSSk',
  '..kSSSSSSSSSSSkSSSSk',
  '...kSSSSSSSSSk.kkkk.',
  '...kttttkkttttk.....',
  '...kttk...kttk......',
  '...kttk...kttk......',
  '..kSSSk...kSSSk.....',
  '..kkkkk...kkkkk.....',
];
const ENEMY_SPR = {
  ghul: buildSpr([
    '....kkkk....', '...kGGGGk...', '..kGGGRGGk..', '..kGGGGkkk..', '.kGhGGGkwk..', 'kGhhGGGGkk..', 'khhhGGGGGGk.', 'khhGGGGkGGGk',
    '.khGGGGk.kwk', '.khhGGGk....', '..khhhhk....', '..khk.khk...', '..khk.khk...', '.khhk.khhk..', '.kkkk.kkkk..'], GHUL_PAL),
  schuetze: buildSpr([
    '...kkkk.....', '..kffffk....', '..kfkikk....', '..kffffk....', '...kFfFk....', '..kkfkk..kk.', '.kfkfkfk.kbk', '.kFkkkFkkfbk',
    '.kfkfkfk.kbk', '..kkfkk...k.', '...kfk......', '..kfkfk.....', '..kf.fk.....', '..kf.kf.....', '.kf...kf....', '.kk...kk....']),
  brut: buildSpr([
    '....kkkkk.....', '..kkPPPPPkk.k.', '.kPmPPPPPPkPPk', 'kPPPPPPPPPPRPk', '.kPPPPPPPPPPRk', 'k.kkPkkPkkPkk.', '.k..k..k..k...']),
  koloss: buildSpr(KOLOSS_ROWS, { S: '#6d6a64', t: '#46433f' }),
  boss: buildSpr(['.....y.y.y..........', '.....yyyyy..........'].concat(KOLOSS_ROWS), { S: '#5a4a78', t: '#2e2540', o: '#e070ff' }),
};

// ---------- Zeichnen ----------
// Zeichnet die Figur im aktuellen Koordinatensystem: 1 Einheit = 1 Sprite-Pixel, Füße bei (0,0)
function drawFigure(cls, form, S) {
  if (form) {
    const F = FORM_SPR[form], fr = F.frames[S.mv ? Math.floor(S.t * 9) % 2 : 0];
    const k = S.act ? Math.sin(Math.min(1, S.f) * Math.PI) : 0;
    ctx.drawImage(S.flash ? fr.white : fr.base, Math.round(-F.ax + k * (form === 'tiger' ? 5 : 2)), Math.round(-fr.h - (form === 'bear' ? k * 2 : 0)));
    return;
  }
  const H = HERO_SPR[cls], fr = H.frames[S.mv ? Math.floor(S.t * 7) % 2 : 0];
  const hx = H.hand[0] - H.ax, hy = H.hand[1] - fr.h;
  if (S.back) drawWeapon(cls, S, hx, hy);
  ctx.drawImage(S.flash ? fr.white : fr.base, -H.ax, -fr.h);
  if (!S.back) drawWeapon(cls, S, hx, hy);
}

function drawWeapon(cls, S, hx, hy) {
  const casting = S.act && S.act.type === 'spell';
  if (cls === 'ritter') {
    const W = WEAPON_SPR.sword;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(S.wAng + Math.PI / 2);
    ctx.drawImage(W.s.base, -W.px, -W.py); ctx.restore();
    ctx.fillStyle = SP.S; ctx.fillRect(hx - 1, hy - 1, 3, 3); ctx.fillStyle = SP.k; ctx.fillRect(hx - 1, hy + 2, 3, 1);
  } else if (cls === 'jaeger') {
    const W = WEAPON_SPR.bow, x = hx - W.px + 1, y = hy - W.py;
    ctx.drawImage(W.s.base, x, y);
    const draw = S.act && S.act.type === 'attack' && S.f < 0.6 ? Math.min(1, S.f / 0.5) : 0, pull = Math.round(draw * 5);
    ctx.fillStyle = 'rgba(239,228,210,0.85)';
    for (let r = 1; r < 15; r++) { const off = Math.round(pull * (1 - Math.abs(r - 8) / 7)); ctx.fillRect(x + 1 - off, y + r, 1, 1); }
    if (draw > 0) { ctx.fillStyle = SP.c; ctx.fillRect(x + 1 - pull, y + 8, 12 + pull, 1); ctx.fillStyle = SP.s; ctx.fillRect(x + 12, y + 7, 2, 3); }
    ctx.fillStyle = SP.n; ctx.fillRect(hx - 1, hy - 1, 2, 2);
  } else {
    const W = cls === 'druide' ? WEAPON_SPR.oak : WEAPON_SPR.staff;
    const ang = casting ? -0.5 * Math.sin(Math.min(1, S.f * 1.4) * Math.PI / 2) : 0.08;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    ctx.drawImage(W.s.base, -W.px, -W.py); ctx.restore();
    ctx.fillStyle = cls === 'druide' ? SP.h : SP.u; ctx.fillRect(hx - 1, hy - 1, 2, 2);
  }
}
