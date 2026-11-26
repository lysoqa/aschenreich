'use strict';
// ===== Musik: komplett im Code erzeugt (Web Audio), keine Dateien =====
// Jedes Stück: Tonart (key = MIDI-Grundton), Tonleiter, Akkorde (Stufen, 1 Takt je Eintrag),
// Schichten: Fläche (pad), Bass, Arpeggio, Melodie (lead, wird einmal aus einem Startwert erzeugt), Trommeln.
// Muster: 16 Zeichen pro Takt. Bass: x Grundton, o Oktave, 5 Quinte. Arp: 0-5 = Akkordtöne. Trommeln: k Kick, s Snare, t Tom, h/H Hi-Hat.

const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], phryg: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11] };

const TRACKS = {
  menu: {
    name: 'Hauptmenü', desc: 'Asche und Stille – ruhig, glockig', bpm: 62, key: 50, scale: 'minor',
    chords: [0, 0, 5, 5, 3, 3, 4, 4],
    pad: { v: 0.12, cut: 800 },
    bass: { p: 'x...............', v: 0.18, wave: 'triangle', cut: 500 },
    lead: { inst: 'bell', r: ['x.....x.....x...', 'x...........x...'], v: 0.09, oct: 1, seed: 3 },
  },
  gruft: {
    name: 'Gruft', desc: 'Tiefe 1–3 – düster, Ritualtrommel', bpm: 78, key: 45, scale: 'minor',
    chords: [0, 5, 2, 6, 0, 5, 3, 4],
    pad: { v: 0.09, cut: 700 },
    bass: { p: 'x.......x.....o.', v: 0.2, wave: 'triangle', cut: 500 },
    arp: { p: '0..2..1..2..0...', inst: 'pluck', wave: 'triangle', v: 0.06, oct: 1 },
    drums: 't.......t..t....',
    lead: { inst: 'lead', wave: 'triangle', r: ['x...x.x.....x...', 'x.......x...x...'], v: 0.07, oct: 1, from: 4, seed: 7 },
  },
  kluefte: {
    name: 'Klüfte', desc: 'Tiefe 4–6 – treibend, erdig', bpm: 92, key: 40, scale: 'phryg',
    chords: [0, 1, 0, 6, 0, 1, 5, 6],
    pad: { v: 0.07, cut: 600 },
    bass: { p: 'x.x.x.o.x.x.5.x.', v: 0.16, wave: 'sawtooth', cut: 450 },
    drums: 't..t..t.t..t..t.', hats: '....h.......h...',
    lead: { inst: 'lead', wave: 'sawtooth', r: ['x...x.x.x.......', 'x.....x...x.x...'], v: 0.05, oct: 1, from: 2, seed: 11 },
  },
  frost: {
    name: 'Frosthallen', desc: 'Tiefe 7–9 – kalt, gläserne Glocken', bpm: 70, key: 54, scale: 'minor',
    chords: [0, 5, 3, 4, 0, 5, 6, 4],
    pad: { v: 0.08, cut: 1800 },
    bass: { p: 'x...............', v: 0.15, wave: 'triangle', cut: 500 },
    arp: { p: '0.1.2.3.4.3.2.1.', inst: 'bell', v: 0.045, oct: 1 },
    hats: 'h.......h.......',
    lead: { inst: 'bell', r: ['x.......x...x...', 'x...............'], v: 0.06, oct: 2, from: 4, seed: 5 },
  },
  glut: {
    name: 'Glutgrube', desc: 'Tiefe 10–12 – hart, feurig', bpm: 112, key: 48, scale: 'harm',
    chords: [0, 0, 5, 4, 0, 0, 3, 4],
    pad: { v: 0.06, cut: 700 },
    bass: { p: 'x.xx.x.xx.xx.x.x', v: 0.15, wave: 'sawtooth', cut: 600 },
    drums: 'k...s...k.k.s...', hats: 'h.h.h.h.h.h.h.h.',
    lead: { inst: 'lead', wave: 'sawtooth', r: ['x..x..x.x...x...', 'x...x...x.x.x...'], v: 0.05, oct: 1, from: 2, seed: 13 },
  },
  boss: {
    name: 'Wächter', desc: 'Bosskampf – schnell, bedrohlich', bpm: 138, key: 50, scale: 'harm',
    chords: [0, 0, 5, 5, 3, 3, 4, 4],
    pad: { v: 0.06, cut: 900 },
    bass: { p: 'xoxoxoxoxoxoxoxo', v: 0.14, wave: 'sawtooth', cut: 700 },
    arp: { p: '0123012301230123', inst: 'pluck', wave: 'square', v: 0.035, oct: 1 },
    drums: 'k.k.s..kk.k.s.s.', hats: 'hhhhhhhhhhhhhhhh',
    lead: { inst: 'lead', wave: 'sawtooth', r: ['x.x.x...x.x.x...', 'x...x...x.x.x.x.'], v: 0.05, oct: 1, from: 4, seed: 17 },
  },
};
// Welche Musik in welcher Tiefe (Umgebung wechselt alle 3 Tiefen)
const THEME_MUSIC = ['gruft', 'kluefte', 'frost', 'glut'];

const Music = {
  ac: null, master: null, noise: null, ir: null, vol: 0.6,
  cur: null, T: null, bus: null, rev: null, step: 0, nextT: 0, timer: null,

  init(ac, dest) {
    if (this.ac) return;
    this.ac = ac;
    this.master = ac.createGain(); this.master.gain.value = this.vol * 0.5; this.master.connect(dest);
    const len = ac.sampleRate;
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // Hall: künstliche Raumantwort (abklingendes Rauschen)
    const rl = Math.floor(ac.sampleRate * 2.6);
    this.ir = ac.createBuffer(2, rl, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = this.ir.getChannelData(c); for (let i = 0; i < rl; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.8); }
  },
  duck: 1,
  setVolume(v) { this.vol = v; this.apply(); },
  setDuck(d) { if (this.duck !== d) { this.duck = d; this.apply(); } }, // leiser in Pause und Menüs
  apply() { if (this.master) this.master.gain.setTargetAtTime(this.vol * 0.5 * this.duck, this.ac.currentTime, 0.15); },

  play(name) {
    if (!this.ac || this.cur === name) return;
    this.stop(1.2);
    const T = TRACKS[name]; if (!T) return;
    this.cur = name; this.T = T; this.buildMelody(T);
    const ac = this.ac, now = ac.currentTime;
    this.bus = ac.createGain();
    this.bus.gain.setValueAtTime(0.0001, now); this.bus.gain.exponentialRampToValueAtTime(1, now + 1.5);
    this.bus.connect(this.master);
    this.rev = ac.createConvolver(); this.rev.buffer = this.ir; this.rev.connect(this.bus);
    this.step = 0; this.nextT = now + 0.08;
    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  },
  stop(fade = 0.8) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.bus) {
      const b = this.bus, now = this.ac.currentTime;
      b.gain.cancelScheduledValues(now); b.gain.setValueAtTime(b.gain.value || 0.0001, now);
      b.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      setTimeout(() => b.disconnect(), (fade + 3) * 1000);
    }
    this.bus = null; this.cur = null;
  },

  tick() {
    const spb = 60 / this.T.bpm / 4;
    while (this.nextT < this.ac.currentTime + 0.15) {
      this.scheduleStep(this.T, this.step, this.nextT, spb);
      this.nextT += spb; this.step++;
    }
  },

  freq(T, deg, oct) {
    const sc = SCALES[T.scale], o = Math.floor(deg / 7);
    const semi = sc[((deg % 7) + 7) % 7] + 12 * (o + oct);
    return 440 * Math.pow(2, (T.key + semi - 69) / 12);
  },
  noteLen(p, s) { let n = 1; while (s + n < 16 && p[s + n] === '.' && n < 8) n++; return n; },

  // Melodie einmal erzeugen: gleicher Startwert = gleiche Melodie, Takte 0/4, 1/5 ... ähneln sich
  buildMelody(T) {
    if (!T.lead || T._mel) return;
    T._mel = [];
    let prev = T.chords[0] + 2;
    T.chords.forEach((c, b) => {
      let seed = (T.lead.seed || 1) * 977 + (b % 4) * 131;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const r = T.lead.r[b % 2], notes = [];
      for (let s = 0; s < 16; s++) {
        if (r[s] !== 'x') continue;
        let deg;
        if (!notes.length) deg = c + [0, 2, 4][Math.floor(rnd() * 3)] + (prev - c > 5 ? 7 : 0);
        else deg = clampDeg(prev + [-2, -1, 1, 2, 3][Math.floor(rnd() * 5)], c - 3, c + 9);
        notes.push({ step: s, len: this.noteLen(r, s), deg }); prev = deg;
      }
      T._mel.push(notes);
    });
    function clampDeg(d, a, b) { return d < a ? a + 1 : d > b ? b - 1 : d; }
  },

  scheduleStep(T, step, t, spb) {
    const nb = T.chords.length, bar = Math.floor(step / 16) % nb, s = step % 16, c = T.chords[bar];
    const loop = Math.floor(step / 16 / nb);
    if (s === 0 && T.pad) for (const d of [c, c + 2, c + 4]) this.pad(t, this.freq(T, d, 0), spb * 16, T.pad.v / 3, T.pad.cut);
    if (T.bass) {
      const ch = T.bass.p[s];
      if (ch !== '.') {
        const deg = c + (ch === 'o' ? 7 : ch === '5' ? 4 : 0);
        this.bass(t, this.freq(T, deg, -1), this.noteLen(T.bass.p, s) * spb, T.bass.v, T.bass.wave, T.bass.cut);
      }
    }
    if (T.arp) {
      const ch = T.arp.p[s];
      if (ch !== '.') {
        const deg = c + [0, 2, 4, 7, 9, 11][+ch];
        this[T.arp.inst](t, this.freq(T, deg, T.arp.oct), spb * 2, T.arp.v, T.arp.wave);
      }
    }
    if (T.drums) { const ch = T.drums[s]; if (ch === 'k') this.kick(t, 0.5); else if (ch === 's') this.snare(t, 0.22); else if (ch === 't') this.tom(t, 0.35); }
    if (T.hats) { const ch = T.hats[s]; if (ch === 'h' || ch === 'H') this.hat(t, 0.05, ch === 'H'); }
    if (T.lead && (bar >= (T.lead.from || 0) || loop > 0)) {
      const n = T._mel[bar].find(x => x.step === s);
      if (n) this[T.lead.inst](t, this.freq(T, n.deg, T.lead.oct), n.len * spb, T.lead.v, T.lead.wave);
    }
  },

  // ----- Instrumente -----
  out(node, wet) {
    node.connect(this.bus);
    if (wet) { const s = this.ac.createGain(); s.gain.value = wet; node.connect(s); s.connect(this.rev); }
  },
  pad(t, f, dur, v, cut = 900) {
    const ac = this.ac, g = ac.createGain(), fl = ac.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = cut;
    for (const det of [-9, 9]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(fl); o.start(t); o.stop(t + dur + 1.3);
    }
    fl.connect(g);
    const a = Math.min(0.7, dur * 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setValueAtTime(v, t + Math.max(a, dur * 0.85)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.2);
    this.out(g, 0.5);
  },
  bass(t, f, dur, v, wave = 'triangle', cut = 600) {
    const ac = this.ac, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = wave; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut;
    o.connect(fl); fl.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(v * 0.55, t + Math.max(0.05, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    o.start(t); o.stop(t + dur + 0.1);
    this.out(g, 0.1);
  },
  pluck(t, f, dur, v, wave = 'square') {
    const ac = this.ac, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = wave; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 2400;
    o.connect(fl); fl.connect(g);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.start(t); o.stop(t + 0.4);
    this.out(g, 0.35);
  },
  bell(t, f, dur, v) {
    const ac = this.ac, g = ac.createGain();
    for (const [m, a] of [[1, 1], [2.76, 0.3], [5.4, 0.1]]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = 'sine'; o.frequency.value = f * m; og.gain.value = a;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.5);
    }
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    this.out(g, 0.6);
  },
  lead(t, f, dur, v, wave = 'triangle') {
    const ac = this.ac, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain();
    const fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = wave; o.frequency.value = f;
    lfo.frequency.value = 5.5; lg.gain.value = f * 0.007; lfo.connect(lg); lg.connect(o.frequency);
    fl.type = 'lowpass'; fl.frequency.value = 2200;
    o.connect(fl); fl.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.04);
    g.gain.setValueAtTime(v, t + Math.max(0.05, dur * 0.8)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.3); lfo.stop(t + dur + 0.3);
    this.out(g, 0.4);
  },
  kick(t, v) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); o.start(t); o.stop(t + 0.3);
    this.out(g, 0);
  },
  noiseHit(t, v, type, freq, dur, wet) {
    const ac = this.ac, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    this.out(g, wet);
  },
  snare(t, v) {
    this.noiseHit(t, v, 'bandpass', 1800, 0.18, 0.25);
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = 'triangle'; o.frequency.value = 190; g.gain.setValueAtTime(v * 0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); o.start(t); o.stop(t + 0.12); this.out(g, 0.2);
  },
  tom(t, v) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.3);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g); o.start(t); o.stop(t + 0.5);
    this.out(g, 0.35);
    this.noiseHit(t, v * 0.3, 'lowpass', 500, 0.08, 0.2);
  },
  hat(t, v, open) { this.noiseHit(t, v, 'highpass', 7000, open ? 0.18 : 0.04, 0.1); },
};
