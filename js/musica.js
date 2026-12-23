'use strict';
// =====================================================================
//  La música: un tema propio que cambia de ropa según lo que pasa.
//  - TEMA son dos melodías escritas (A y B). Cada ánimo las toca con otros
//    acordes, otra escala, otra velocidad y otros instrumentos: de día, de
//    noche, en la Luna o contra un jefe se reconoce la misma canción.
//  - Suena por capas (cuerdas, bajo, arpegio, melodía, percusión y tensión)
//    que suben y bajan solas. Las máquinas andando ponen el ritmo.
//  - Cada tanto se calla, para que se escuche el lugar.
//  Todo se calcula mientras suena: no hay archivos ni se guarda nada.
// =====================================================================

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// --------------------------- El tema ---------------------------
// [paso, grado, largo]: 16 pasos por compás, 8 compases. El grado 0 es la nota principal de la escala
const TEMA = {
  A: [[0, -3, 4], [4, 0, 8], [12, 1, 4], [16, 2, 6], [22, 1, 2], [24, -1, 8], [32, 0, 4], [36, 2, 8], [44, 4, 4], [48, 5, 8], [56, 4, 4], [60, 2, 4],
    [64, 4, 6], [70, 2, 2], [72, 0, 8], [80, -1, 4], [84, 1, 4], [88, -3, 8], [96, -2, 4], [100, 0, 4], [104, 3, 6], [110, 2, 2], [112, 1, 14]],
  B: [[0, 0, 6], [6, -2, 2], [8, 0, 4], [12, 3, 4], [16, 1, 12], [28, -1, 4], [32, -1, 6], [38, -3, 2], [40, -1, 4], [44, 2, 4], [48, 0, 14],
    [64, -2, 4], [68, 0, 4], [72, 3, 4], [76, 5, 4], [80, 4, 8], [88, 1, 8], [96, 2, 4], [100, 1, 4], [104, 0, 14]],
  // Después de una pelea, y al vencer a un jefe
  alivio: [[0, -3, 4], [4, 0, 4], [8, 2, 8]],
  triunfo: [[0, -3, 4], [4, 0, 8], [12, 1, 4], [16, 2, 6], [22, 1, 2], [24, -1, 8], [32, 3, 4], [36, 5, 8], [44, 3, 4], [48, 4, 14]],
};
const ESCALA = { mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], oscura: [0, 2, 3, 5, 7, 8, 11], brillante: [0, 2, 4, 6, 7, 9, 11], fuego: [0, 1, 3, 5, 7, 8, 10] };
const nota = (m, deg) => { const n = ESCALA[m.esc].length, o = Math.floor(deg / n); return m.raiz + ESCALA[m.esc][deg - o * n] + 12 * o; };

// Acordes: el primero es el bajo
const AC = {
  C: [48, 55, 60, 64], G: [43, 50, 55, 59], GB: [47, 55, 59, 62], Am: [45, 52, 57, 60], F: [41, 53, 57, 60], Em: [40, 52, 55, 59], Dm: [38, 50, 53, 57], E: [40, 47, 56, 59],
  Am7: [45, 52, 55, 60], Em7: [40, 50, 55, 59], F7: [41, 52, 57, 60], Dm7: [38, 48, 53, 57], Gs: [43, 50, 55, 60], G7: [43, 50, 53, 59],
  EB: [47, 55, 59, 64], C6: [48, 52, 55, 57], C9: [48, 55, 62, 64], D: [50, 57, 62, 66], dm: [38, 45, 50, 53], A: [45, 49, 52, 57], Bb: [46, 50, 53, 58], gm: [43, 50, 55, 58],
};
const ac = (s) => s.split(' ').map((k) => AC[k]);

// Los momentos de cada ánimo se tocan en orden y vuelven a empezar.
// [melodía, instrumento, compases, volumen de cada capa]. 'M' es una melodía que se inventa en el momento
const CLARO = { A: ac('C EB Am F C Em F G'), B: ac('F G Em Am F G C C') };
const TENUE = { A: ac('Am7 Em7 F7 C6 Am7 G Dm7 Gs'), B: ac('Dm7 G Em7 Am7 F7 G Am7 Am7') };
const CALLA = ['', '', 10, { pad: 0.22 }];       // un rato de silencio
const MOODS = {
  dia: { bpm: 84, raiz: 72, esc: 'mayor', ...CLARO, ritmo: 1, plan: [
    ['', '', 4, { pad: 1, arp: 0.7 }], ['A', 'tecla', 8, { pad: 0.8, bass: 0.6, arp: 0.35, lead: 1 }], ['B', 'flauta', 8, { pad: 1, bass: 0.8, arp: 0.8, lead: 1 }],
    ['', '', 4, { pad: 0.9, bass: 0.7, arp: 1 }], ['A', 'duo', 8, { pad: 1, bass: 1, arp: 0.7, lead: 1 }], ['M', 'campana', 8, { pad: 0.8, arp: 0.6, lead: 0.8 }], CALLA] },
  alba: { bpm: 76, raiz: 72, esc: 'mayor', ...CLARO, plan: [['', '', 2, { pad: 1.1 }], ['A', 'orquesta', 8, { pad: 1.3, bass: 0.9, arp: 0.6, lead: 1.1 }]], unaVez: 1 },
  alivio: { bpm: 76, raiz: 72, esc: 'mayor', unaVez: 1, A: ac('F C'), plan: [['alivio', 'campana', 1, { pad: 1, lead: 1 }], ['', '', 1, { pad: 0.6 }]] },
  triunfo: { bpm: 92, raiz: 72, esc: 'mayor', unaVez: 1, golpes: 1, A: ac('C EB F C'), plan: [['triunfo', 'orquesta', 4, { pad: 1.3, bass: 1, lead: 1.1, perc: 1 }], ['', '', 1, { pad: 0.4 }]] },
  tarde: { bpm: 76, raiz: 72, esc: 'mayor', ...CLARO, ritmo: 0.7, plan: [
    ['B', 'pulsada', 8, { pad: 0.8, bass: 0.6, lead: 1 }], ['A', 'flauta', 8, { pad: 1, bass: 0.7, arp: 0.5, lead: 0.9 }], ['', '', 6, { pad: 0.7, arp: 0.4 }]] },
  noche: { bpm: 66, raiz: 72, esc: 'mayor', ...TENUE, ritmo: 0.4, plan: [
    ['', '', 4, { pad: 1 }], ['A', 'campana', 8, { pad: 0.9, bass: 0.4, lead: 0.8 }], ['M', 'tecla', 8, { pad: 1, arp: 0.35, lead: 0.7 }], CALLA, ['B', 'flauta', 8, { pad: 1, bass: 0.5, lead: 0.75 }], CALLA] },
  lluvia: { bpm: 70, raiz: 72, esc: 'mayor', ...TENUE, ritmo: 0.6, plan: [
    ['M', 'tecla', 8, { pad: 0.7, lead: 0.9 }], ['A', 'tecla', 8, { pad: 0.9, bass: 0.6, arp: 0.3, lead: 1 }], CALLA] },
  aldea: { bpm: 92, raiz: 72, esc: 'mayor', ...CLARO, ritmo: 0.8, arpI: 'pulsada', plan: [
    ['', '', 4, { pad: 0.4, bass: 0.7, arp: 1.3 }], ['B', 'flauta', 8, { pad: 0.5, bass: 0.9, arp: 1.2, lead: 1 }], ['A', 'pulsada', 8, { pad: 0.6, bass: 0.9, arp: 0.8, lead: 1.1 }], CALLA] },
  luna: { bpm: 60, raiz: 72, esc: 'brillante', lento: 2, cut: 1300, A: ac('C9 EB Am7 Am7 C9 G D D'), B: ac('Am7 D GB Am7 D G C9 C9'), plan: [
    ['', '', 4, { pad: 1 }], ['A', 'campana', 16, { pad: 1, lead: 1 }], CALLA, ['B', 'campana', 16, { pad: 1, arp: 0.25, lead: 0.8 }]] },
  vulcano: { bpm: 74, raiz: 64, esc: 'fuego', cut: 700, tambor: 0.5, A: ac('Em Dm Em C Em G7 Am F'), B: ac('Am Dm G Em Am G7 Em Em'), plan: [
    ['', '', 4, { pad: 1, bass: 1, perc: 0.7 }], ['A', 'corno', 8, { pad: 0.9, bass: 1, lead: 0.8, perc: 1 }], ['M', 'pulsada', 8, { pad: 1, bass: 0.7, lead: 0.7, perc: 0.5 }], CALLA, ['B', 'cuerdas', 8, { pad: 0.7, bass: 1, lead: 0.8, perc: 1 }]] },
  combate: { bpm: 126, raiz: 69, esc: 'menor', pelea: 1, A: ac('Am C Am F Am Em Dm E'), B: ac('Dm G C F Dm E Am Am'), plan: [
    ['', '', 2, { pad: 0.8, bass: 1, arp: 0.8, perc: 1 }], ['A', 'corno', 8, { pad: 0.8, bass: 1, arp: 0.7, lead: 1, perc: 1 }], ['', '', 4, { pad: 0.6, bass: 1, arp: 1, perc: 1.1 }], ['B', 'cuerdas', 8, { pad: 0.8, bass: 1, arp: 0.8, lead: 1, perc: 1 }]] },
  jefe: { bpm: 136, raiz: 62, esc: 'oscura', pelea: 2, A: ac('dm A dm Bb dm A gm A'), B: ac('gm A A dm gm A dm dm'), plan: [
    ['', '', 2, { pad: 1, bass: 1, perc: 1.2 }], ['A', 'metal', 8, { pad: 1, bass: 1.1, arp: 0.7, lead: 1.1, perc: 1.2 }], ['', '', 4, { pad: 0.6, bass: 1.2, arp: 1, perc: 1.3 }], ['B', 'metal', 8, { pad: 1, bass: 1.1, arp: 0.9, lead: 1.1, perc: 1.2 }]] },
  titulo: { bpm: 72, raiz: 72, esc: 'mayor', ...CLARO, plan: [
    ['A', 'tecla', 8, { pad: 1, lead: 1 }], ['B', 'flauta', 8, { pad: 1.1, bass: 0.7, arp: 0.6, lead: 1 }], ['A', 'orquesta', 8, { pad: 1.3, bass: 1, arp: 0.8, lead: 1.1 }], ['', '', 6, { pad: 0.8, arp: 0.4 }]] },
  espacio: { bpm: 60, raiz: 72, esc: 'mayor', ...TENUE, plan: [['A', 'campana', 8, { pad: 1, lead: 1 }]] },
  escena: { bpm: 63, raiz: 72, esc: 'mayor', ...CLARO, plan: [
    ['A', 'tecla', 8, { pad: 1.1, lead: 1 }], ['B', 'orquesta', 8, { pad: 1.2, bass: 0.8, arp: 0.4, lead: 1 }], ['A', 'orquesta', 8, { pad: 1.3, bass: 1, arp: 0.6, lead: 1.1 }]] },
  nada: { bpm: 60, raiz: 72, esc: 'mayor', ...TENUE, plan: [['', '', 8, {}]] },
};
const YA = new Set(['combate', 'jefe', 'luna', 'vulcano']);                       // estos no esperan a que termine la frase
const CORTA = new Set(['nada', 'titulo', 'espacio', 'escena']);          // y estos cortan lo que esté sonando

const MUS = { step: 0, next: 0, mood: '', sec: 0, bar: 0, motif: null, lay: null, danger: 0, foes: 0, fightT: -99, scanT: 0, boss: null, bossK: 1, factory: 0, trailer: null };

// --------------------------- Instrumentos ---------------------------

// Un timbre por instrumento: qué tan fuerte suena cada armónico
const TIMBRES = {
  tecla: [1, 0.42, 0.2, 0.12, 0.05, 0.03], cuerdas: [1, 0.55, 0.38, 0.27, 0.2, 0.15, 0.11, 0.08, 0.06, 0.04], flauta: [1, 0.22, 0.12, 0.03],
  corno: [1, 0.75, 0.55, 0.36, 0.2, 0.11, 0.05], pulsada: [1, 0.62, 0.34, 0.3, 0.16, 0.1, 0.07, 0.04], metal: [1, 0.9, 0.8, 0.62, 0.45, 0.3, 0.2, 0.12, 0.08],
};
// Capas: [corte del filtro, cuánto eco, volumen]
const CAPAS = { pad: [1100, 0.5, 1], bass: [480, 0, 1], arp: [2300, 0.45, 1], lead: [4200, 0.55, 1], perc: [9000, 0.06, 1], tens: [520, 0.35, 0] };

function buildMusic(c) {
  audio.duck = c.createGain(); audio.duck.connect(audio.musicGain);
  MUS.wave = {};
  for (const k in TIMBRES) { const im = new Float32Array(TIMBRES[k].length + 1); TIMBRES[k].forEach((v, i) => { im[i + 1] = v; }); MUS.wave[k] = c.createPeriodicWave(new Float32Array(im.length), im); }
  // Vibrato: uno solo para todos los instrumentos que lo usan
  const lfo = c.createOscillator(); lfo.frequency.value = 5.1; MUS.vib = c.createGain(); MUS.vib.gain.value = 9; lfo.connect(MUS.vib); lfo.start();
  MUS.lay = {};
  for (const k in CAPAS) {
    const [cut, wet, v] = CAPAS[k], f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.4; g.gain.value = v; f.connect(g); g.connect(audio.duck);
    if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(audio.reverb); }
    const side = (p) => { if (!c.createStereoPanner) return f; const n = c.createStereoPanner(); n.pan.value = p; n.connect(f); return n; };
    MUS.lay[k] = { f, g, L: side(-0.45), R: side(0.45), C: f, want: -1 };
  }
  Object.assign(MUS, { step: 0, sec: 0, bar: 0, mood: '', motif: null, next: c.currentTime + 0.4 });
}

// Una nota: `sost` la mantiene (cuerdas, vientos); si no, se apaga sola (teclas, campanas)
function voz(capa, t, n, dur, wave, vol, { sost = 0, attack = 0.006, lado = 'C', vib = 0, desaf = 0 } = {}) {
  const c = audio.ctx, o = c.createOscillator(), g = c.createGain(), e = g.gain;
  if (wave === 'sine' || wave === 'triangle') o.type = wave; else o.setPeriodicWave(MUS.wave[wave]);
  o.frequency.value = midi(n); o.detune.value = desaf + (Math.random() - 0.5) * 5;
  e.setValueAtTime(0.0001, t);
  let end = t + dur;
  if (sost) {
    const a = Math.min(attack, dur * 0.6);
    e.linearRampToValueAtTime(vol, t + a); e.setValueAtTime(vol, Math.max(t + a, end - 0.02)); end += sost; e.linearRampToValueAtTime(0.0001, end);
  } else { e.exponentialRampToValueAtTime(vol, t + attack); e.exponentialRampToValueAtTime(0.0001, end); }
  o.connect(g); g.connect(MUS.lay[capa][lado]);
  if (vib) MUS.vib.connect(o.detune);
  o.start(t); o.stop(end + 0.03);
  o.onended = () => { if (vib) try { MUS.vib.disconnect(o.detune); } catch (_) { /* ya estaba suelto */ } g.disconnect(); };
}
const INST = {
  tecla: (t, n, d) => { voz('lead', t, n, Math.max(0.9, d * 1.9), 'tecla', 0.095); voz('lead', t, n + 12, 0.35, 'sine', 0.014); },
  campana: (t, n, d) => { voz('lead', t, n, Math.max(1.6, d * 2.4), 'sine', 0.075); voz('lead', t, n + 19, 0.7, 'sine', 0.014); voz('lead', t, n + 29, 0.16, 'sine', 0.007); },
  flauta: (t, n, d) => voz('lead', t, n, d * 0.92, 'flauta', 0.07, { sost: 0.14, attack: 0.07, vib: 1 }),
  pulsada: (t, n, d) => voz('lead', t, n, Math.max(0.6, d * 1.5), 'pulsada', 0.1),
  corno: (t, n, d) => { voz('lead', t, n - 12, d * 0.9, 'corno', 0.085, { sost: 0.12, attack: 0.045, lado: 'L' }); voz('lead', t, n, d * 0.9, 'corno', 0.045, { sost: 0.12, attack: 0.05, lado: 'R' }); },
  metal: (t, n, d) => { voz('lead', t, n, d * 0.85, 'metal', 0.075, { sost: 0.1, attack: 0.03, lado: 'L' }); voz('lead', t, n - 12, d * 0.85, 'metal', 0.075, { sost: 0.1, attack: 0.03, lado: 'R' }); },
  cuerdas: (t, n, d) => { voz('lead', t, n, d, 'cuerdas', 0.05, { sost: 0.2, attack: 0.09, vib: 1, desaf: -6, lado: 'L' }); voz('lead', t, n, d, 'cuerdas', 0.05, { sost: 0.2, attack: 0.09, vib: 1, desaf: 6, lado: 'R' }); },
  duo: (t, n, d) => { INST.tecla(t, n, d); voz('lead', t, n - 12, d, 'cuerdas', 0.036, { sost: 0.2, attack: 0.1, vib: 1 }); },
  orquesta: (t, n, d) => { INST.cuerdas(t, n, d); voz('lead', t, n - 12, d * 0.95, 'corno', 0.05, { sost: 0.2, attack: 0.08 }); if (d > 0.7) voz('lead', t, n + 12, 1.4, 'sine', 0.018); },
};

function tambor(t, kind, vol) {
  if (vol < 0.004) return;
  const c = audio.ctx, g = c.createGain(), out = MUS.lay.perc;
  const golpe = (f0, f1, len) => { const o = c.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out.C); o.start(t); o.stop(t + len + 0.03); };
  const ruido = (type, freq, len, lado) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = audio.noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(out[lado]); s.start(t, Math.random()); s.stop(t + len + 0.03); };
  if (kind === 'bombo') golpe(118, 42, 0.26);
  else if (kind === 'parche') golpe(150, 62, 0.42);
  else if (kind === 'caja') ruido('bandpass', 1700, 0.16, 'C');
  else if (kind === 'plato') ruido('highpass', 6500, 0.05, 'R');
  else if (kind === 'choque') ruido('highpass', 3800, 1.9, 'L');
  else if (kind === 'chapa') { golpe(910, 860, 0.09); }   // la fábrica marca el compás
}

// --------------------------- Qué está pasando ---------------------------

// Mira alrededor dos veces por segundo: cuánto peligro hay y si hay un jefe despierto
function scanDanger() {
  const now = S.playTime, me = playerOn() ? S.player : { x: view.x / TILE, y: view.y / TILE };
  let near = 0, close = 0, hot = false, boss = null;
  if (!S.peaceful) for (const b of S.biters || []) { if (b.dead) continue; const d = wdist(me.x, me.y, b.x, b.y); if (d < 16) near += 1 - d / 16; if (d < 11) close++; }
  for (const c of S.creatures || []) {
    if (c.dead) continue;
    const d = wdist(me.x, me.y, c.x, c.y);
    if (d > 16) continue;
    near += (1 - d / 16) * (c.angry ? 1.4 : 0.7);
    if (d < 9) close++;
    if (c.hitT > 0) hot = true;
    if (CREATURES[c.k].boss && (d < 13 || c.hp < c.mh * 0.98)) boss = c;
  }
  const p = playerOn() ? S.player : null;
  if (p && p.calmT !== undefined && p.calmT < 4 && p.hp < playerStats(p).maxHp) hot = near > 0 || hot;
  const siege = lastAttack && now - lastAttack.t < 10, far = siege && wdist(me.x, me.y, lastAttack.x, lastAttack.y) > 40;
  if (hot || close >= 3 || (siege && !far) || boss) MUS.fightT = now;
  if (boss) { MUS.boss = boss; MUS.bossK = boss.hp / boss.mh; }
  else if (MUS.boss) { if (MUS.boss.dead || MUS.boss.hp <= 0) { MUS.won = true; if (close < 3) MUS.fightT = -99; } MUS.boss = null; }
  MUS.foes = close;
  MUS.danger = Math.max(Math.min(1, near * 0.45), far ? 0.7 : 0);
}

function musicMood() {
  if (MUS.trailer) return MUS.trailer;
  if (!S) return 'dia';
  if (TITLE.on) return 'titulo';
  if (INTRO.on) return INTRO.scene ? 'escena' : INTRO.t < 4.5 ? 'espacio' : INTRO.t < INTRO_WAKE ? 'nada' : 'alba';
  if (launchAnim) return 'escena';
  if (MUS.boss) return 'jefe';
  if (S.playTime >= MUS.fightT && S.playTime - MUS.fightT < 7) return 'combate';
  if (S.surface === 'moon') return 'luna';
  if (S.surface === 'vulcan') return 'vulcano';
  const w = weatherNow(), dark = darkness();
  if ((w.kind === 'rain' || w.kind === 'storm') && w.k > 0.5) return 'lluvia';
  if (dark > 0.4) return 'noche';
  if (LUGAR.gente >= 3) return 'aldea';
  return ((S.dayTime + 0.15) % 1) / 0.75 > 0.8 ? 'tarde' : 'dia';
}

// --------------------------- El que toca ---------------------------

// La melodía inventada: corta y con repetición, para que suene a canción y no a azar
function newMotif() {
  const out = [];
  let i = [0, 2, 4][Math.floor(Math.random() * 3)];
  for (let s = 0; s < 32; s += 2) {
    if (Math.random() > (s % 8 === 0 ? 0.8 : 0.28)) continue;
    i = Math.max(-3, Math.min(6, i + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
    out.push([s, i, s % 8 === 0 ? 5 : 3]);
  }
  return out;
}

function goMood(mood) { Object.assign(MUS, { mood, sec: 0, bar: 0, step: 0, motif: null }); }

// Programa un paso (una semicorchea) y devuelve cuánto dura
function musicStep(t, era) {
  const q = MUS;
  let s16 = q.step % 16;
  if (s16 % 4 === 0) {
    const mood = musicMood(), now = MOODS[q.mood], fight = MOODS[mood].pelea, corte = CORTA.has(mood) || CORTA.has(q.mood);
    // Una pelea o una escena entran en el próximo golpe; lo demás espera el compás, y los cambios chicos, el final de la frase
    if (mood !== q.mood && (!now || (fight && !(now.pelea >= fight)) || corte || (s16 === 0 && !now.unaVez && (YA.has(mood) || YA.has(q.mood) || q.bar % 4 === 0)))) {
      if (fight && !now?.pelea) { tambor(t, 'choque', 0.16); tambor(t, 'parche', 0.5); }
      const next = corte || fight ? mood : now && now.pelea && !now.unaVez ? (q.won ? 'triunfo' : 'alivio') : q.mood === 'noche' && mood === 'dia' ? 'alba' : mood;
      if (next === 'triunfo') tambor(t, 'choque', 0.16);
      if (!fight) q.won = false;
      goMood(next); s16 = 0;
    }
  }
  const m = MOODS[q.mood], P = m.plan[q.sec % m.plan.length], [th, inst, bars, lv] = P;
  const furia = q.mood === 'jefe' ? 1 - Math.max(0, Math.min(1, q.bossK)) : 0;
  const sd = 60 / (m.bpm * (1 + furia * 0.1)) / 4, bl = sd * 16, L = m.lento || 1;
  const prog = m[th === 'B' ? 'B' : 'A'], chord = prog[(Math.floor(q.bar / L) + (m.unaVez && !th ? prog.length - 1 : 0)) % prog.length], bajo = chord[0] > 45 ? chord[0] - 12 : chord[0];
  const grow = era >= 1 ? 1 : 0.65, tens = m.pelea ? 0 : q.danger, calm = 1 - tens * 0.75;
  if (s16 === 0) {
    const talk = typeof radio !== 'undefined' && radio.on && radio.n < radio.on.length ? 0.55 : 1;
    setLayer('pad', lv.pad || 0, t); setLayer('bass', (lv.bass || 0) * (m.pelea ? 1 : grow), t); setLayer('arp', (lv.arp || 0) * (m.pelea ? 1 : grow * calm), t);
    setLayer('lead', (lv.lead || 0) * calm * talk, t); setLayer('perc', 1, t); setLayer('tens', tens > 0.12 ? tens : 0, t);
    MUS.lay.pad.f.frequency.setTargetAtTime((m.cut || 1100) * (m.pelea ? 1.5 : 1), t, 0.5);
    // Cuerdas de fondo: dos por nota, apenas desafinadas entre sí
    if (lv.pad) chord.forEach((n, i) => {
      const o = { sost: m.pelea ? 0.15 : bl * 0.28, attack: m.pelea ? 0.05 : bl * 0.3, lado: i % 2 ? 'R' : 'L' };
      voz('pad', t, n, bl * 0.96, 'cuerdas', 0.034, { ...o, desaf: i % 2 ? 6 : -6 });
      if (i > 1) voz('pad', t, n, bl * 0.96, 'cuerdas', 0.02, { ...o, desaf: i % 2 ? -8 : 8, lado: i % 2 ? 'L' : 'R' });
    });
    if (tens > 0.12) { voz('tens', t, bajo > 40 ? bajo - 12 : bajo, bl, 'metal', 0.09, { sost: 0.4, attack: bl * 0.4, vib: 1 }); voz('tens', t, bajo + 13, bl * 0.8, 'cuerdas', 0.018, { sost: 0.5, attack: bl * 0.5, vib: 1 }); }
  }
  if (tens > 0.3 && (s16 === 0 || s16 === 3)) tambor(t, 'bombo', (s16 ? 0.16 : 0.24) * tens);   // un latido
  // Bajo
  if (lv.bass) {
    if (m.pelea) { if (s16 % 2 === 0) voz('bass', t, bajo + (s16 === 6 || s16 === 14 ? 12 : 0), sd * 1.8, 'corno', s16 % 8 === 0 ? 0.17 : 0.11); }
    else if (s16 === 0 || s16 === 10) voz('bass', t, bajo, s16 ? sd * 5 : sd * 9, 'triangle', s16 ? 0.11 : 0.16, { attack: 0.015 });
  }
  // Arpegio: en pelea, una nota que insiste
  if (lv.arp) {
    const lado = s16 % 4 ? 'R' : 'L';
    if (m.pelea) voz('arp', t, chord[[0, 2, 1, 2, 3, 2, 1, 2][s16 % 8]] + 12, sd * 1.3, 'cuerdas', s16 % 4 ? 0.028 : 0.044, { lado });
    else if (s16 % 2 === 0 && (era >= 1 || s16 % 4 === 0)) voz('arp', t, chord[[1, 2, 3, 2, 1, 3, 2, 3][s16 / 2]] + 12, sd * 5, m.arpI || 'tecla', s16 % 8 ? 0.027 : 0.036, { lado });
  }
  // Melodía
  if (lv.lead) {
    if (th === 'M') {
      if (s16 === 0 && (!q.motif || q.bar % 8 === 0)) q.motif = newMotif();
      if (q.bar % 4 < 2) for (const [at, d, len] of q.motif) if (at === (q.bar % 2) * 16 + s16) INST[inst](t + Math.random() * 0.012, enAcorde(m, d, chord, at), sd * len);
    } else {
      const pos = ((q.bar % (8 * L)) * 16 + s16) / L;
      for (const [at, d, len] of TEMA[th]) if (at === pos) INST[inst](t + (m.pelea ? 0 : Math.random() * 0.012), nota(m, d), sd * len * L);
    }
  }
  percusion(t, s16, m, lv, era, furia, calm);
  q.step++;
  if (q.step % 16 === 0) {
    q.bar++;
    if (q.bar >= bars) {
      q.bar = 0; q.sec++; q.motif = null;
      if (m.unaVez && q.sec >= m.plan.length) goMood(musicMood());
    }
  }
  return sd;
}
// En los tiempos fuertes, la melodía inventada cae en una nota del acorde
function enAcorde(m, d, chord, at) {
  const n = nota(m, d);
  if (at % 8) return n;
  for (const k of [0, -1, 1, -2, 2]) if (chord.some((c) => (c - n - k) % 12 === 0)) return n + k;
  return n;
}
function setLayer(k, v, t) { const l = MUS.lay[k]; if (l.want === v) return; l.want = v; l.g.gain.setTargetAtTime(v, t, 0.5); }

function percusion(t, s, m, lv, era, furia, calm) {
  const v = lv.perc || 0;
  if (m.pelea) {
    const pata = m.pelea === 2 ? [0, 3, 6, 8, 11, 14] : [0, 6, 8, 14];
    if (pata.includes(s)) tambor(t, 'parche', (s % 8 ? 0.2 : 0.34) * v);
    if (s % 8 === 4) tambor(t, 'caja', 0.12 * v);
    if (s % 2 === 0 || furia > 0.5) tambor(t, 'plato', (s % 4 ? 0.026 : 0.045) * v);
    if (MUS.bar % 4 === 3 && s >= 12) tambor(t, 'parche', (0.1 + (s - 12) * 0.05) * v);   // redoble que lleva a la vuelta
    if (s === 0 && MUS.bar === 0) tambor(t, 'choque', 0.09);
    return;
  }
  if (m.tambor) { if (s === 0 || s === 10) tambor(t, 'parche', (s ? 0.14 : 0.26) * v); if (s === 6) tambor(t, 'chapa', 0.02 * v); return; }
  if (m.golpes) { if (s === 0) tambor(t, 'parche', 0.3 * v); return; }
  if (!m.ritmo) return;
  // Cuantas más máquinas andan, más se arma el ritmo
  const f = Math.max(era >= 2 ? 0.3 : 0, MUS.factory) * m.ritmo * calm * (lv.pad > 0.3 ? 1 : 0.35);
  if (f < 0.08) return;
  if (s === 0 || s === 8 || (f > 0.6 && s === 11)) tambor(t, 'bombo', 0.17 * f);
  if (s % 4 === 2 || (f > 0.5 && s % 2 === 0)) tambor(t, 'plato', (s % 4 === 2 ? 0.026 : 0.012) * f);
  if (f > 0.35 && (s === 4 || s === 12)) tambor(t, 'caja', 0.05 * f);
  if (f > 0.55 && (s === 3 || s === 7 || s === 14)) tambor(t, 'chapa', 0.022 * f);
}

// La música se corre un momento cuando pasa algo importante
const CORRE = { boom: [0.6, 0.2], thunder: [0.55, 1.2], research: [0.45, 0.7], mission: [0.5, 0.6], levelup: [0.4, 0.7], chapter: [0.12, 2.8], win: [0.08, 4.2], launch: [0.5, 5], alarm: [0.55, 1], rugido: [0.4, 1.2] };
function duckMusic(name, near = 1) {
  const d = CORRE[name];
  if (!d || !audio.duck) return;
  const g = audio.duck.gain, t = audio.ctx.currentTime;
  if (t < (MUS.duckT || 0) && d[0] >= MUS.duckK) return;   // ya está más baja que eso
  MUS.duckT = t + d[1]; MUS.duckK = d[0];
  g.cancelScheduledValues(t); g.setTargetAtTime(1 - (1 - d[0]) * near, t, 0.05); g.setTargetAtTime(1, t + d[1], 0.7);
}

function updateMusic(t, activeMachines) {
  const q = MUS;
  if (Math.abs(t - q.scanT) > 0.5) {
    q.scanT = t; scanDanger();
    q.factory += (Math.min(1, activeMachines / 30) * Math.min(1, view.zoom * 1.4) - q.factory) * 0.08;
  }
  if (audio.settings.music <= 0) { q.next = t + 0.1; return; }
  if (q.next < t - 0.3) q.next = t + 0.05;   // volvió de una pausa: no se amontonan las notas
  while (q.next < t + 0.25) q.next += musicStep(q.next, eraIndex());
}
