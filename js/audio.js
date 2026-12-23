'use strict';
// =====================================================================
//  Sonido: efectos, ambiente y música generados con Web Audio (sin archivos)
//  Acá están la mesa de mezcla y los efectos (con paneo y distancia según
//  dónde pasan en la pantalla). La música va en musica.js y los sonidos de
//  cada lugar, en entorno.js.
// =====================================================================

const AUDIO_KEY = 'mini-fabrica-audio';
const audio = {
  ctx: null, master: null, sfxGain: null, musicGain: null, ambGain: null, reverb: null, humGain: null, noise: null,
  duck: null, tone: null, sfxTone: null,
  settings: { sfx: 0.6, music: 0.35, amb: null, muted: false },
  last: {}, out: null, amb: {},
};

try { Object.assign(audio.settings, JSON.parse(localStorage.getItem(AUDIO_KEY) || '{}')); } catch (_) { /* sin almacenamiento */ }
if (audio.settings.amb === null) audio.settings.amb = audio.settings.sfx;   // antes iba junto con los efectos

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
  // Dos filtros para tapar el sonido: uno para todo (poca vida) y otro para los efectos (el casco en la Luna)
  const filter = () => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.3; return f; };
  audio.tone = filter(); audio.sfxTone = filter();
  audio.master.connect(audio.tone); audio.tone.connect(comp); comp.connect(c.destination);
  audio.sfxGain = c.createGain(); audio.musicGain = c.createGain(); audio.ambGain = c.createGain();
  audio.sfxGain.connect(audio.sfxTone); audio.sfxTone.connect(audio.master); audio.musicGain.connect(audio.master); audio.ambGain.connect(audio.master);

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

  buildMusic(c); buildPlace(c);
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
  audio.musicGain.gain.value = s.music * 1.6;
  audio.ambGain.gain.value = s.amb * 2.5;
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
  mission:  { gap: 0.4,  play: () => chime([392, 523, 587], 0.12, 0.6, 0.085) },
  // Los festejos usan el comienzo del tema de musica.js
  chapter:  { gap: 1,    play: () => { [[392, 0, 0.5], [523, 0.22, 0.8], [587, 0.62, 0.5], [659, 0.84, 1.9]].forEach(([f, at, d]) => { tone(f, d, { type: 'triangle', vol: 0.12, at }); tone(f * 2, d * 0.7, { vol: 0.04, at }); tone(f / 2, d, { type: 'triangle', vol: 0.05, at }); }); [262, 330, 392].forEach((f) => tone(f, 2.4, { type: 'triangle', vol: 0.05, at: 0.84, attack: 0.08 })); noise(1.4, { vol: 0.03, freq: 5200, q: 0.5, at: 0.84 }); } },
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
  aviso:    { gap: 0.3,  play: () => { tone(233, 0.5, { type: 'triangle', vol: 0.12, slide: 1.5, attack: 0.05 }); tone(349, 0.5, { type: 'triangle', vol: 0.05, slide: 1.5, attack: 0.05 }); } },
  cavar:    { gap: 0.3,  play: () => { noise(1.3, { vol: 0.24, freq: 260, type: 'lowpass', slide: 1.8 }); tone(60, 1.2, { vol: 0.14, slide: 1.4, attack: 0.2 }); } },
  embiste:  { gap: 0.2,  play: () => { noise(0.5, { vol: 0.3, freq: 500, q: 0.6, slide: 3 }); tone(120, 0.4, { type: 'sawtooth', vol: 0.05, slide: 1.8 }); } },
  pisa:     { gap: 0.1,  play: () => { const v = vary(0.08); tone(70 * v, 0.5, { vol: 0.42, slide: 0.45 }); noise(0.5, { vol: 0.32, freq: 420 * v, type: 'lowpass', slide: 0.25 }); noise(0.2, { vol: 0.1, freq: 2100, q: 0.5 }); } },
  rugido:   { gap: 1,    play: () => { const v = vary(0.05); tone(92 * v, 1.5, { type: 'sawtooth', vol: 0.13, slide: 0.55, attack: 0.12 }); tone(139 * v, 1.3, { type: 'sawtooth', vol: 0.07, slide: 0.5, attack: 0.16 }); noise(1.5, { vol: 0.3, freq: 520 * v, q: 0.7, slide: 0.45 }); tone(48, 1.4, { vol: 0.24, slide: 0.7, attack: 0.1 }); } },
  splat:    { gap: 0.05, play: () => { noise(0.13, { vol: 0.1, freq: 480 * vary(0.2), q: 2, slide: 0.5 }); } },
  launch:   { gap: 5,    play: () => { noise(8, { vol: 0.4, freq: 90, type: 'lowpass', slide: 6 }); tone(42, 7, { type: 'sawtooth', vol: 0.07, slide: 3.5 }); } },
  win:      { gap: 2,    play: () => { [[392, 0, 0.5], [523, 0.24, 0.9], [587, 0.7, 0.5], [659, 0.94, 0.7], [587, 1.3, 0.4], [784, 1.54, 2.6]].forEach(([f, at, d]) => { tone(f, d, { type: 'triangle', vol: 0.11, at }); tone(f * 2, d * 0.7, { vol: 0.04, at }); }); [[262, 330, 392, 0.94], [262, 392, 523, 1.54]].forEach(([a, b, d, at]) => [a, b, d].forEach((f) => tone(f, 2.8, { type: 'triangle', vol: 0.045, at, attack: 0.1 }))); noise(2, { vol: 0.03, freq: 5200, q: 0.5, at: 1.54 }); } },
};

function sfx(name, x, y) {
  if (!audio.ctx || audio.settings.muted || audio.ctx.state !== 'running') return;
  const s = SFX[name];
  if (!s) return;
  const now = audio.ctx.currentTime;
  if (now - (audio.last[name] || 0) < s.gap) return;
  audio.out = audio.sfxGain;
  let near = 1;
  // Sonidos del mundo: más bajos cuanto más lejos, y del lado de la pantalla donde pasan
  if (x !== undefined) {
    const k = TILE * view.zoom, dx = wdx(x - view.x / TILE) * k, dy = wdy(y - view.y / TILE) * k, R = Math.max(cw, ch);
    const d = Math.hypot(dx, dy) / R;
    if (d > 1) return;
    const g = audio.ctx.createGain();
    g.gain.value = near = Math.pow(1 - d, 1.4) * Math.min(1, 0.45 + view.zoom * 0.55);
    if (audio.ctx.createStereoPanner) {
      const p = audio.ctx.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, dx / (cw / 2) * 0.8));
      g.connect(p); p.connect(audio.sfxGain);
    } else g.connect(audio.sfxGain);
    audio.out = g;
  }
  audio.last[name] = now;
  duckMusic(name, near);
  s.play();
  audio.out = audio.sfxGain;
}

// Lo llama cada cuadro, después de dibujar
function updateAudio(activeMachines) {
  if (!audio.ctx || audio.ctx.state !== 'running' || !S) return;
  const t = audio.ctx.currentTime;
  updatePlace(t, activeMachines);
  updateMusic(t, activeMachines);
}
