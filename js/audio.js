'use strict';
// =====================================================================
//  Sonido: efectos, ambiente y música generados con Web Audio (sin archivos)
//  - Efectos: con paneo y distancia según dónde pasan en la pantalla.
//  - Ambiente: viento, pájaros de día, grillos de noche, lluvia y zumbido de máquinas.
//  - Música: un secuenciador que cambia según la partida (día, noche, combate,
//    Luna, Vulcano) y suma instrumentos a medida que avanzan las eras.
// =====================================================================

const AUDIO_KEY = 'mini-fabrica-audio';
const audio = {
  ctx: null, master: null, sfxGain: null, musicGain: null, ambGain: null, reverb: null, humGain: null, noise: null,
  settings: { sfx: 0.6, music: 0.35, muted: false },
  last: {}, out: null, amb: {}, nextBird: 0,
  seq: { step: 0, next: 0, mood: 'dia', bar: 0, motif: null },
};

try { Object.assign(audio.settings, JSON.parse(localStorage.getItem(AUDIO_KEY) || '{}')); } catch (_) { /* sin almacenamiento */ }

function saveAudioSettings() {
  try { localStorage.setItem(AUDIO_KEY, JSON.stringify(audio.settings)); } catch (_) { /* sin almacenamiento */ }
}

// Arma toda la mesa de mezcla sobre un contexto de audio (sirve también para grabar pruebas)
function buildAudioGraph(c) {
  audio.ctx = c;
  audio.master = c.createGain();
  // Compresor suave: cuando suenan muchas cosas juntas no satura
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
  audio.master.connect(comp); comp.connect(c.destination);
  audio.sfxGain = c.createGain(); audio.musicGain = c.createGain(); audio.ambGain = c.createGain();
  audio.sfxGain.connect(audio.master); audio.musicGain.connect(audio.master); audio.ambGain.connect(audio.sfxGain);

  const buf = audio.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // Reverberación: un eco hecho con ruido que se apaga
  const len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const b = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  audio.reverb = c.createConvolver(); audio.reverb.buffer = ir;
  const wet = c.createGain(); wet.gain.value = 0.5;
  audio.reverb.connect(wet); wet.connect(audio.musicGain);

  // Capas de ambiente: ruido filtrado, cada una con su volumen
  const layer = (type, freq, q) => {
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(audio.ambGain); src.start(0, Math.random());
    return { f, g };
  };
  audio.amb.hum = layer('lowpass', 170, 0.7);
  audio.amb.wind = layer('bandpass', 420, 0.5);
  audio.amb.rain = layer('highpass', 1800, 0.3);
  audio.humGain = audio.amb.hum.g;
  // El motor grave de la fábrica: una nota que apenas se siente
  const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 55;
  const og = c.createGain(); og.gain.value = 0; o.connect(og); og.connect(audio.ambGain); o.start();
  audio.amb.motor = { g: og, o };

  audio.seq.next = c.currentTime + 0.4;
  audio.out = audio.sfxGain;
  applyAudioSettings();
}

// El navegador solo deja arrancar el audio después de que la persona toca algo
function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) buildAudioGraph(new AC());
}
window.addEventListener('pointerdown', initAudio);
window.addEventListener('keydown', initAudio);
// Con la pestaña tapada se hace silencio
document.addEventListener('visibilitychange', () => {
  if (!audio.ctx || !audio.ctx.suspend) return;
  if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume();
});

function applyAudioSettings() {
  if (!audio.ctx) return;
  const s = audio.settings;
  audio.master.gain.value = s.muted ? 0 : 1;
  audio.sfxGain.gain.value = s.sfx;
  audio.musicGain.gain.value = s.music * 2;
}

// --------------------------- Efectos ---------------------------

let sfxPitch = 1;   // para subir el tono de golpes o piezas seguidas
const vary = (k = 0.06) => (1 + (Math.random() * 2 - 1) * k) * sfxPitch;   // que nunca suene dos veces igual

// Nota corta con envolvente
function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0, attack = 0.008 } = {}) {
  const c = audio.ctx, t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(audio.out);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 1200, q = 1, type = 'bandpass', at = 0, slide = 0 } = {}) {
  const c = audio.ctx, t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = audio.noise; src.loop = true;
  const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(audio.out);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

const chime = (notes, gap, dur, vol) => notes.forEach((f, i) => { tone(f, dur, { type: 'triangle', vol, at: i * gap }); tone(f * 2, dur * 0.6, { vol: vol * 0.3, at: i * gap }); });

// `gap` evita que un mismo sonido se repita demasiado seguido
const SFX = {
  place:    { gap: 0.04, play: () => { const v = vary(); tone(150 * v, 0.12, { type: 'triangle', vol: 0.16, slide: 0.5 }); noise(0.05, { vol: 0.1, freq: 1500 * v, q: 0.8 }); tone(620 * v, 0.05, { type: 'square', vol: 0.018, at: 0.015 }); } },
  remove:   { gap: 0.04, play: () => { const v = vary(); noise(0.12, { vol: 0.12, freq: 900 * v, slide: 0.4 }); tone(260 * v, 0.14, { type: 'triangle', vol: 0.09, slide: 0.45 }); } },
  click:    { gap: 0.03, play: () => { tone(760 * vary(0.03), 0.045, { vol: 0.055 }); tone(1520, 0.025, { vol: 0.018 }); } },
  pick:     { gap: 0.08, play: () => { const v = vary(0.12); tone(1150 * v, 0.09, { type: 'triangle', vol: 0.05, slide: 0.8 }); tone(1830 * v, 0.06, { vol: 0.025 }); noise(0.06, { vol: 0.12, freq: 2300 * v, q: 0.8 }); } },
  chop:     { gap: 0.08, play: () => { const v = vary(0.1); noise(0.07, { vol: 0.2, freq: 520 * v, q: 1.4 }); tone(170 * v, 0.08, { type: 'triangle', vol: 0.12, slide: 0.6 }); } },
  step:     { gap: 0.2,  play: () => noise(0.05, { vol: 0.03, freq: 480 * vary(0.25), q: 0.8 }) },
  error:    { gap: 0.2,  play: () => { tone(196, 0.12, { type: 'triangle', vol: 0.12 }); tone(147, 0.18, { type: 'triangle', vol: 0.12, at: 0.09 }); } },
  research: { gap: 0.5,  play: () => chime([523, 659, 784, 1046], 0.09, 0.6, 0.085) },
  mission:  { gap: 0.4,  play: () => chime([659, 988], 0.11, 0.5, 0.09) },
  chapter:  { gap: 1,    play: () => { chime([392, 523, 659, 784, 1046], 0.13, 1.1, 0.085); [262, 330, 392].forEach((f) => tone(f, 1.8, { type: 'triangle', vol: 0.05, at: 0.65, attack: 0.1 })); } },
  levelup:  { gap: 0.5,  play: () => { chime([440, 554, 659, 880], 0.07, 0.5, 0.08); noise(0.5, { vol: 0.03, freq: 5000, slide: 1.6 }); } },
  alarm:    { gap: 4,    play: () => { for (let i = 0; i < 3; i++) { tone(622, 0.2, { type: 'triangle', vol: 0.12, at: i * 0.42 }); tone(466, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.42 + 0.2 }); } } },
  shot:     { gap: 0.06, play: () => { const v = vary(0.1); noise(0.07, { vol: 0.13, freq: 2300 * v, q: 0.6, slide: 0.3 }); tone(210 * v, 0.06, { type: 'triangle', vol: 0.1, slide: 0.4 }); } },
  laser:    { gap: 0.07, play: () => { const v = vary(0.05); tone(1500 * v, 0.13, { type: 'sawtooth', vol: 0.035, slide: 0.25 }); tone(2200 * v, 0.08, { vol: 0.03, slide: 0.4 }); } },
  hurt:     { gap: 0.25, play: () => { tone(200, 0.18, { type: 'triangle', vol: 0.16, slide: 0.45 }); noise(0.1, { vol: 0.12, freq: 500 }); } },
  boom:     { gap: 0.08, play: () => { const v = vary(0.12); noise(0.9, { vol: 0.42, freq: 700 * v, type: 'lowpass', slide: 0.1 }); tone(95 * v, 0.5, { vol: 0.28, slide: 0.35 }); noise(0.12, { vol: 0.12, freq: 3000, q: 0.5 }); } },
  thunder:  { gap: 0.6,  play: () => { noise(0.18, { vol: 0.25, freq: 3500, q: 0.4 }); noise(2.6, { vol: 0.4, freq: 420, type: 'lowpass', slide: 0.15, at: 0.08 }); tone(52, 1.8, { vol: 0.18, slide: 0.6, at: 0.1 }); } },
  cinta:    { gap: 0.03, play: () => { const v = vary(0.01); tone(392 * v, 0.09, { type: 'triangle', vol: 0.09 }); tone(784 * v, 0.05, { vol: 0.03 }); noise(0.03, { vol: 0.07, freq: 2600, q: 0.8 }); } },
  pesado:   { gap: 0.04, play: () => { const v = vary(); tone(128 * v, 0.2, { type: 'triangle', vol: 0.24, slide: 0.45, at: 0.14 }); noise(0.09, { vol: 0.16, freq: 700 * v, q: 0.7, at: 0.14 }); tone(930 * v, 0.07, { type: 'triangle', vol: 0.03, at: 0.15 }); tone(1390 * v, 0.12, { vol: 0.018, at: 0.17 }); } },
  grande:   { gap: 0.1,  play: () => { const v = vary(); tone(74 * v, 0.42, { vol: 0.32, slide: 0.5, at: 0.14 }); noise(0.3, { vol: 0.2, freq: 420 * v, type: 'lowpass', slide: 0.3, at: 0.14 }); for (const f of [410, 653, 1080]) tone(f * v, 0.3, { type: 'triangle', vol: 0.025, at: 0.16 }); } },
  cae:      { gap: 0.1,  play: () => { const v = vary(0.1); noise(0.4, { vol: 0.26, freq: 380 * v, type: 'lowpass', slide: 0.35 }); tone(82 * v, 0.28, { vol: 0.24, slide: 0.5 }); noise(0.35, { vol: 0.05, freq: 3200, q: 0.5, at: 0.05 }); } },
  golpe:    { gap: 0.05, play: () => { const v = vary(0.1); noise(0.08, { vol: 0.34, freq: 900 * v, q: 0.6, slide: 0.4 }); tone(175 * v, 0.13, { type: 'triangle', vol: 0.36, slide: 0.45 }); } },
  golpazo:  { gap: 0.05, play: () => { const v = vary(0.08); noise(0.14, { vol: 0.28, freq: 1500 * v, q: 0.6, slide: 0.25 }); tone(120 * v, 0.2, { type: 'triangle', vol: 0.3, slide: 0.4 }); tone(880 * v, 0.16, { type: 'triangle', vol: 0.05, slide: 1.5 }); } },
  fragua:   { gap: 0.7,  play: () => { const v = vary(0.08); noise(0.22, { vol: 0.045, freq: 1700 * v, q: 0.6, slide: 0.5 }); tone(1240 * v, 0.16, { type: 'triangle', vol: 0.018 }); } },
  arma:     { gap: 0.6,  play: () => { const v = vary(0.08); tone(310 * v, 0.05, { type: 'square', vol: 0.016 }); tone(465 * v, 0.07, { type: 'square', vol: 0.016, at: 0.07 }); noise(0.04, { vol: 0.05, freq: 2200, at: 0.07 }); } },
  perfora:  { gap: 0.8,  play: () => { const v = vary(0.1); noise(0.12, { vol: 0.05, freq: 420 * v, q: 1.2, slide: 0.6 }); tone(96 * v, 0.12, { type: 'triangle', vol: 0.045, slide: 0.7 }); } },
  entrega:  { gap: 0.22, play: () => { const v = vary(0.02); tone(988 * v, 0.07, { vol: 0.028 }); tone(1318 * v, 0.1, { vol: 0.022, at: 0.05 }); } },
  gota:     { gap: 0.3,  play: () => { tone(620 * vary(0.2), 0.09, { vol: 0.05, slide: 1.9 }); noise(0.09, { vol: 0.05, freq: 1500, q: 0.8, at: 0.4 }); } },
  aleteo:   { gap: 0.25, play: () => { for (let i = 0; i < 5; i++) noise(0.045, { vol: 0.05 - i * 0.007, freq: 1100 * vary(0.2), q: 0.9, at: i * 0.07 }); } },
  pasochapa: { gap: 0.2, play: () => { const v = vary(0.15); tone(240 * v, 0.05, { type: 'triangle', vol: 0.03, slide: 0.7 }); noise(0.03, { vol: 0.03, freq: 1900 * v }); } },
  pasoagua: { gap: 0.2,  play: () => noise(0.1, { vol: 0.04, freq: 900 * vary(0.25), q: 0.9, slide: 1.7 }) },
  splat:    { gap: 0.05, play: () => { noise(0.13, { vol: 0.1, freq: 480 * vary(0.2), q: 2, slide: 0.5 }); } },
  launch:   { gap: 5,    play: () => { noise(8, { vol: 0.4, freq: 90, type: 'lowpass', slide: 6 }); tone(42, 7, { type: 'sawtooth', vol: 0.07, slide: 3.5 }); } },
  win:      { gap: 2,    play: () => { chime([392, 523, 659, 784, 1046, 1318], 0.14, 1.1, 0.08); [262, 330, 392, 523].forEach((f) => tone(f, 3, { type: 'triangle', vol: 0.05, at: 0.9, attack: 0.2 })); } },
};

function sfx(name, x, y) {
  if (!audio.ctx || audio.settings.muted || audio.ctx.state !== 'running') return;
  const s = SFX[name];
  if (!s) return;
  const now = audio.ctx.currentTime;
  if (now - (audio.last[name] || 0) < s.gap) return;
  audio.out = audio.sfxGain;
  // Sonidos del mundo: más bajos cuanto más lejos, y del lado de la pantalla donde pasan
  if (x !== undefined) {
    const k = TILE * view.zoom, dx = wdx(x - view.x / TILE) * k, dy = wdy(y - view.y / TILE) * k, R = Math.max(cw, ch);
    const d = Math.hypot(dx, dy) / R;
    if (d > 1) return;
    const g = audio.ctx.createGain();
    g.gain.value = Math.pow(1 - d, 1.4) * Math.min(1, 0.45 + view.zoom * 0.55);
    if (audio.ctx.createStereoPanner) {
      const p = audio.ctx.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, dx / (cw / 2) * 0.8));
      g.connect(p); p.connect(audio.sfxGain);
    } else g.connect(audio.sfxGain);
    audio.out = g;
  }
  audio.last[name] = now;
  s.play();
  audio.out = audio.sfxGain;
}

// --------------------------- Música ---------------------------

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Cada ánimo: velocidad, acordes (uno por compás), escala de la melodía y qué tan brillante suena
const MOODS = {
  dia:     { bpm: 76, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], scale: [69, 72, 74, 76, 79, 81], cut: 1500, arp: 0.8, lead: 0.75 },
  noche:   { bpm: 62, chords: [[45, 52, 57, 60], [41, 48, 53, 60], [50, 53, 57, 60], [40, 47, 55, 59]], scale: [64, 67, 69, 72, 76], cut: 750, arp: 0.3, lead: 0.4 },
  combate: { bpm: 112, chords: [[45, 52, 57, 60], [45, 52, 58, 62], [41, 48, 53, 57], [40, 47, 52, 56]], scale: [69, 70, 72, 76, 77], cut: 1800, arp: 1, lead: 0.25, drums: 1 },
  luna:    { bpm: 54, chords: [[48, 55, 62, 66], [50, 57, 62, 66], [47, 54, 62, 67], [48, 55, 64, 66]], scale: [71, 74, 76, 78, 81, 83], cut: 1100, arp: 0.2, lead: 0.45 },
  vulcano: { bpm: 70, chords: [[40, 47, 52, 55], [41, 48, 53, 57], [40, 47, 52, 59], [38, 45, 53, 57]], scale: [64, 65, 67, 71, 72], cut: 700, arp: 0.5, lead: 0.3, drums: 0.4 },
};

function musicMood() {
  if (!S) return 'dia';
  const inFight = (lastAttack && S.playTime - lastAttack.t < 12) || (playerOn() && S.player.calmT !== undefined && S.player.calmT < 5 && S.player.hp < playerStats(S.player).maxHp);
  if (inFight) return 'combate';
  if (S.surface === 'moon') return 'luna';
  if (S.surface === 'vulcan') return 'vulcano';
  return darkness() > 0.4 ? 'noche' : 'dia';
}

// Un instrumento simple: oscilador → filtro → volumen, con algo de eco
function synth(t, freq, dur, { type = 'triangle', vol = 0.05, attack = 0.02, cut = 1500, wet = 0.4, pan = 0 } = {}) {
  const c = audio.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = (Math.random() - 0.5) * 8;
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g);
  let end = g;
  if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = pan; g.connect(end); }
  end.connect(audio.musicGain);
  if (wet) { const w = c.createGain(); w.gain.value = wet; end.connect(w); w.connect(audio.reverb); }
  o.start(t); o.stop(t + dur + 0.05);
}
function drum(t, kind, vol) {
  const c = audio.ctx, g = c.createGain();
  if (kind === 'kick') {
    const o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(audio.musicGain); o.start(t); o.stop(t + 0.3);
    return;
  }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), len = kind === 'hat' ? 0.05 : 0.16;
  s.buffer = audio.noise; f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 6500 : 1700;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f); f.connect(g); g.connect(audio.musicGain); s.start(t, Math.random()); s.stop(t + len + 0.05);
}

// Una melodía corta de dos compases que se repite con variaciones: por eso suena a canción y no a azar
function newMotif(m) {
  const out = [];
  let i = Math.floor(Math.random() * m.scale.length);
  for (let s = 0; s < 32; s += 2) {
    if (Math.random() > (s % 8 === 0 ? 0.75 : 0.3)) continue;
    i = Math.max(0, Math.min(m.scale.length - 1, i + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    out.push([s, i, s % 8 === 0 ? 4 : 2]);
  }
  return out;
}

// Programa un paso (una semicorchea) de música
function musicStep(t, era) {
  const q = audio.seq;
  const s16 = q.step % 16;
  // El ánimo cambia al empezar un compás (el combate, enseguida)
  if (s16 === 0) {
    const mood = musicMood();
    if (mood !== q.mood) { q.mood = mood; q.bar = 0; q.motif = null; }
    if (!q.motif || q.bar % 16 === 0) q.motif = newMotif(MOODS[q.mood]);
  }
  const m = MOODS[q.mood], beat = 60 / m.bpm, sd = beat / 4;
  const chord = m.chords[q.bar % 4], rest = q.bar % 16 >= 12 && q.mood !== 'combate';   // cada tanto respira
  if (s16 === 0) chord.forEach((n, i) => synth(t, midi(n), beat * 4.6, { vol: 0.036, attack: beat * 1.1, cut: m.cut * 0.7, wet: 0.5, pan: (i - 1.5) * 0.35 }));
  // Bajo: aparece con la era eléctrica (o en combate)
  if ((era >= 1 || m.drums) && (s16 === 0 || s16 === 10 || (m.drums === 1 && s16 % 2 === 0)))
    synth(t, midi(chord[0] - 12), m.drums === 1 ? sd * 1.8 : beat * 1.3, { type: 'triangle', vol: s16 === 0 ? 0.13 : 0.085, cut: 420, wet: 0, attack: 0.015 });
  // Arpegio
  if (!rest && s16 % 2 === 0 && (era >= 1 || s16 % 4 === 0) && Math.random() < m.arp) {
    const n = chord[[0, 2, 1, 3, 2, 1, 3, 2][s16 / 2]] + 12;
    synth(t, midi(n), sd * 3.5, { type: 'triangle', vol: 0.03, cut: m.cut * 1.4, attack: 0.006, pan: s16 % 4 ? 0.35 : -0.35 });
  }
  // Melodía: suena dos compases y descansa dos; de vez en cuando sube una octava
  const pos = (q.bar % 2) * 16 + s16;
  if (q.bar % 8 >= 2 && q.bar % 4 < 2 && !rest) for (const [at, i, len] of q.motif) {
    if (at !== pos || Math.random() > m.lead + 0.2) continue;
    const f = midi(m.scale[i] + (q.bar % 8 >= 4 && Math.random() < 0.3 ? 12 : 0));
    synth(t, f, sd * len * 2.4, { type: 'sine', vol: 0.062, attack: 0.012, cut: 4000, wet: 0.7 });
    synth(t, f * 2, sd * len, { type: 'sine', vol: 0.012, attack: 0.006, cut: 6000, wet: 0.7 });
  }
  // Percusión: suave desde la era química, fuerte en combate
  const dr = m.drums || (era >= 2 && q.mood === 'dia' && !rest ? 0.35 : 0);
  if (dr) {
    if (s16 % 8 === 0 || (dr === 1 && s16 === 10)) drum(t, 'kick', 0.26 * dr);
    if (s16 % 8 === 4) drum(t, 'snare', 0.09 * dr);
    if (s16 % 2 === 0) drum(t, 'hat', (s16 % 4 ? 0.035 : 0.02) * dr);
  }
  q.step++;
  if (q.step % 16 === 0) q.bar++;
  return sd;
}

// --------------------------- Ambiente ---------------------------

function bird(t) {
  const c = audio.ctx, base = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4), pan = Math.random() * 1.6 - 0.8;
  for (let i = 0; i < n; i++) {
    const o = c.createOscillator(), g = c.createGain(), at = t + i * (0.11 + Math.random() * 0.05);
    o.frequency.setValueAtTime(base * vary(0.1), at); o.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * 0.3), at + 0.07);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.018, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    o.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(audio.ambGain); } else g.connect(audio.ambGain);
    o.start(at); o.stop(at + 0.12);
  }
}
function cricket(t) {
  const c = audio.ctx, o = c.createOscillator(), g = c.createGain(), f = 4100 + Math.random() * 500;
  o.frequency.value = f; g.gain.setValueAtTime(0, t);
  for (let i = 0; i < 6; i++) { g.gain.setValueAtTime(0.008, t + i * 0.045); g.gain.setValueAtTime(0, t + i * 0.045 + 0.022); }
  o.connect(g); g.connect(audio.ambGain); o.start(t); o.stop(t + 0.32);
}

function updateAudio(activeMachines) {
  if (!audio.ctx || audio.ctx.state !== 'running' || !S) return;
  const c = audio.ctx, t = c.currentTime, soft = (p, v, k = 0.6) => p.setTargetAtTime(v, t, k);
  const earth = !S.surface || S.surface === 'earth', w = weatherNow(), wet = w.kind === 'rain' || w.kind === 'storm' ? w.k : 0, dark = darkness();
  const near = Math.min(1, view.zoom);
  soft(audio.amb.hum.g.gain, Math.min(0.16, activeMachines * 0.005) * near);
  soft(audio.amb.motor.g.gain, Math.min(0.03, activeMachines * 0.0008) * near);
  const gust = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1);
  soft(audio.amb.wind.g.gain, S.surface === 'moon' ? 0 : (0.012 + 0.022 * gust + (w.kind === 'storm' ? 0.05 * w.k : 0)) * (S.surface === 'vulcan' ? 1.8 : 1), 1);
  soft(audio.amb.wind.f.frequency, 300 + 350 * gust, 1);
  soft(audio.amb.rain.g.gain, earth ? wet * (w.kind === 'storm' ? 0.075 : 0.05) : 0, 0.8);
  if (earth && t > audio.nextBird && wet < 0.3) {
    if (dark < 0.2) { bird(t + 0.02); audio.nextBird = t + 3 + Math.random() * 9; } else { cricket(t + 0.02); audio.nextBird = t + 0.6 + Math.random() * 1.6; }
  }
  // Música: se programa un poquito por adelantado
  const q = audio.seq;
  if (audio.settings.music <= 0) { q.next = t + 0.1; return; }
  if (q.next < t - 0.3) q.next = t + 0.05;   // volvió de una pausa: no se amontonan las notas
  while (q.next < t + 0.25) q.next += musicStep(q.next, eraIndex());
}
