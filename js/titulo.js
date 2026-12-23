'use strict';
// =====================================================================
//  Pantalla de título, partidas guardadas, opciones y la caída de la nave
//  (el comienzo). El título muestra tu propio mundo de fondo, en pausa.
// =====================================================================

// --------------------------- Opciones ---------------------------

const OPT_KEY = 'arca-opciones';
const OPT = { temblor: true, voz: true, guia: true, detalle: 'auto', cuanto: 'todo' };
try { Object.assign(OPT, JSON.parse(localStorage.getItem(OPT_KEY) || '{}')); } catch (_) { /* sin almacenamiento */ }
if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem(OPT_KEY)) OPT.temblor = false;
const saveOpt = () => { try { localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); } catch (_) { /* nada */ } };

function initOptions() {
  for (const k of ['temblor', 'voz', 'guia']) {
    $('opt-' + k).checked = OPT[k];
    $('opt-' + k).addEventListener('change', (ev) => { OPT[k] = ev.target.checked; saveOpt(); if (k === 'voz' && !OPT.voz) radioClear(); });
  }
  $('opt-detalle').value = OPT.detalle;
  $('opt-detalle').addEventListener('change', (ev) => { OPT.detalle = ev.target.value; saveOpt(); applyDetail(); });
  applyDetail();
  $('btn-options').addEventListener('click', () => openModal('opciones'));
}
function applyDetail() {
  adorn = true; fpsMeter.off = 0;
  if (OPT.detalle === 'bajo') quality = 0.75;
  else quality = Math.min(2, window.devicePixelRatio || 1);
  resize();
}

// --------------------------- Las tres partidas ---------------------------
// La primera usa el lugar de siempre (SAVE_KEY); las otras dos, uno propio.

const SLOTS_KEY = 'arca-partidas', SLOTS_N = 3, DESA_SLOT = 3;   // el cuarto lugar es para los desafíos
let saveSlot = 0, slotInfo = {}, slotBusy = false;   // slotBusy: cambiando de partida, no guardar
try { const d = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}'); saveSlot = d.on > 0 && d.on < SLOTS_N ? d.on : 0; slotInfo = d.info || {}; } catch (_) { /* sin almacenamiento */ }
let backSlot = saveSlot;   // la partida a la que se vuelve al salir de un desafío
const slotKey = (i = saveSlot) => (i ? SAVE_KEY + '-p' + (i + 1) : SAVE_KEY);
function slotHas(i) { try { return !!localStorage.getItem(slotKey(i)); } catch (_) { return false; } }
const slotEmpty = (i) => !slotHas(i) || !!(slotInfo[i] && slotInfo[i].fresh);
const writeSlots = () => { try { localStorage.setItem(SLOTS_KEY, JSON.stringify({ on: saveSlot < SLOTS_N ? saveSlot : backSlot, info: slotInfo })); } catch (_) { /* nada */ } };

// Ficha de la partida: lo que se lee en la lista sin tener que abrirla
function noteSlot() {
  if (!S) return;
  slotInfo[saveSlot] = { day: S.day, cap: Math.min(CHAPTERS.length, chapterIdx() + 1), lvl: S.player ? S.player.lvl || 1 : 0, min: Math.round(S.playTime / 60), at: Date.now(), fresh: !S.begun && S.playTime < 1 };
  writeSlots();
}
const slotLine = (i) => {
  const d = slotInfo[i];
  if (!d) return 'Partida guardada';
  const h = d.min >= 60 ? `${Math.floor(d.min / 60)} h ${d.min % 60} min` : `${d.min} min`;
  return `Día ${d.day}, capítulo ${d.cap}${d.lvl ? `, nivel ${d.lvl}` : ''}. ${h} de juego`;
};

// Deja la partida de ahora guardada (comprimida, para que entren las tres) y pasa a otro lugar
async function leaveSlot() {
  save();
  if (S.begun || S.playTime > 1) { try { localStorage.setItem(slotKey(), await gzipBase64(serialize())); } catch (_) { /* queda como estaba */ } }
}
async function playSlot(i) {
  if (i === saveSlot) return true;
  if (i === DESA_SLOT) backSlot = saveSlot;
  await leaveSlot();
  const was = saveSlot;
  saveSlot = i; slotBusy = true;
  const ok = await loadAsync();
  slotBusy = false;
  if (!ok) { saveSlot = was; toast('No pude abrir esa partida.'); return false; }
  writeSlots(); refreshAll();
  return true;
}
function deleteSlot(i) {
  try { localStorage.removeItem(slotKey(i)); } catch (_) { /* nada */ }
  delete slotInfo[i];
  writeSlots();
}
function refreshAll() { toolbarKey = ''; trackerHtml = ''; closeInspector(); clearPlans(); selectTool('hand'); buildInventory(); updateUI(); radioClear(); }

// Elegir dónde se guarda la partida nueva
function renderSlotPick() {
  const box = $('new-slot');
  box.hidden = NET.on;
  if (NET.on) return;
  let on = [...Array(SLOTS_N).keys()].find(slotEmpty);
  if (on === undefined) on = saveSlot;
  box.innerHTML = '<legend>Dónde se guarda</legend>' + [...Array(SLOTS_N).keys()].map((i) => `<label><input type="radio" name="slot" value="${i}"${i === on ? ' checked' : ''}> <span>Partida ${i + 1}: ${slotEmpty(i) ? 'libre' : `<span class="bad">se borra la que hay (${slotLine(i)})</span>`}</span></label>`).join('');
}
async function newGameFromForm(start) {
  const pick = document.querySelector('#new-slot input:checked'), i = !NET.on && pick ? +pick.value : saveSlot;
  if (i !== saveSlot) { await leaveSlot(); saveSlot = i; }
  start();
  refreshAll();
  if (NET.on) { closeModals(); updateUI(); } else beginGame();
}

// --------------------------- Título ---------------------------

const TITLE = { on: false, t: 0, page: '' };
function showTitle() {
  TITLE.on = true; TITLE.page = '';
  closeModals(); closeToolPop(); radioClear();
  document.body.classList.add('titulo');
  $('titulo').hidden = false;
  renderTitle();
}
function hideTitle() {
  if (!TITLE.on) return;
  TITLE.on = false;
  document.body.classList.remove('titulo');
  $('titulo').hidden = true;
  const p = S.player;
  if (p) { followCam = true; view.x = p.x * TILE; view.y = p.y * TILE; }
  if (view.zoom < 0.5) view.zoom = window.innerWidth < 760 ? 0.85 : 1.1;
}
// Quien llega por un link de sala o a un servidor entra directo
const skipTitle = () => typeof ARCA_SERVER !== 'undefined' && !!ARCA_SERVER || /[?&#](sala|servidor|room|p2p|directo)\b/.test(location.search + location.hash);

function renderTitle() {
  const has = !slotEmpty(saveSlot), others = [...Array(SLOTS_N).keys()].some((i) => !slotEmpty(i));
  let h;
  if (TITLE.page === 'partidas') {
    h = '<h2>Tus partidas</h2>' + [...Array(SLOTS_N).keys()].map((i) => (slotEmpty(i)
      ? `<button type="button" class="t-slot" data-t="nueva"><b>Partida ${i + 1}</b><span>Libre. Empezar una nueva</span></button>`
      : `<div class="t-row"><button type="button" class="t-slot${i === saveSlot ? ' on' : ''}" data-t="jugar" data-i="${i}"><b>Partida ${i + 1}</b><span>${slotLine(i)}</span></button><button type="button" class="t-del" data-t="borrar" data-i="${i}" title="Borrar la partida ${i + 1}" aria-label="Borrar la partida ${i + 1}">${icon('tacho')}</button></div>`)).join('') +
      '<button type="button" data-t="volver">Volver</button>';
  } else if (TITLE.page === 'desafios') h = desafiosTitulo();
  else {
    h = (has ? `<button type="button" class="primary t-main" data-t="seguir"><b>${S.desafio ? 'Seguir el desafío' : 'Continuar'}</b><span>${S.desafio ? DESAFIOS[S.desafio.id].name : slotLine(saveSlot)}</span></button>`
      : '<button type="button" class="primary t-main" data-t="empezar"><b>Empezar</b><span>La caída de la Esperanza</span></button>') +
      (has ? '<button type="button" data-t="nueva">Nueva partida</button>' : '<button type="button" data-t="nueva">Elegir modo y mapa</button>') +
      (others ? '<button type="button" data-t="partidas">Tus partidas</button>' : '') +
      `<button type="button" data-t="desafios">Desafíos${desaPuntos() ? `<span>${desaPuntos()} de ${Object.keys(DESAFIOS).length * 3} puntos</span>` : ''}</button>` +
      '<button type="button" data-t="amigos">Jugar con amigos</button><button type="button" data-t="opciones">Opciones</button>';
  }
  $('t-menu').innerHTML = h;
}

async function titleClick(ev) {
  const b = ev.target.closest('[data-t]');
  if (!b) return;
  initAudio(); sfx('click');
  const k = b.dataset.t, i = +b.dataset.i;
  if (k === 'seguir') { S.begun = 1; hideTitle(); updateUI(); }
  else if (k === 'empezar') { hideTitle(); beginGame(); }
  else if (k === 'nueva') openModal('newgame');
  else if (k === 'amigos') { S.begun = 1; hideTitle(); openModal('online'); }
  else if (k === 'opciones') openModal('opciones');
  else if (k === 'desafio') { b.disabled = true; startDesafio(b.dataset.i); }
  else if (k === 'desa-seguir') { b.disabled = true; if (saveSlot === DESA_SLOT || (await playSlot(DESA_SLOT))) { hideTitle(); updateUI(); } else renderTitle(); }
  else if (k === 'partidas' || k === 'desafios' || k === 'volver') { TITLE.page = k === 'volver' ? '' : k; renderTitle(); }
  else if (k === 'jugar') { b.disabled = true; if (await playSlot(i)) { S.begun = 1; hideTitle(); updateUI(); } else renderTitle(); }
  else if (k === 'borrar') {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '¿Borrar?'; return; }
    deleteSlot(i);
    // Si se borró la que estaba abierta, queda un mundo nuevo esperando en su lugar
    if (i === saveSlot) { startNewGame((Math.random() * 2 ** 31) | 0, false); refreshAll(); }
    renderTitle();
  }
}

// La cámara del título pasea despacio alrededor de la Nave
function titleCamera(dt) {
  TITLE.t += dt;
  const c = shipCenter(), wide = cw > 760, z = wide ? 1.55 : 1.25, t = TITLE.t * 0.06;
  view.zoom = z;
  view.x = c.x * TILE + Math.sin(t) * 70 - (wide ? Math.min(230, cw * 0.17) / z : 0);
  view.y = c.y * TILE + Math.cos(t * 0.8) * 26 + (wide ? 0 : ch * 0.24 / z);
}

// --------------------------- La caída ---------------------------
// Tres momentos en el espacio y un despertar en el mundo de verdad.

const INTRO = { on: false, t: 0, cue: 0, read: 0, drift: 0 };
const INTRO_HOLD = [4.3, 7.4];   // hasta acá llega cada frase si todavía no tocaste Continuar
const INTRO_LINES = [
  [0.6, 'Año 2389. La nave colonia Esperanza busca un mundo nuevo.'],
  [4.6, 'Algo golpea el casco.'],
  [7.8, 'Caemos.'],
];
const INTRO_END = 15.5, INTRO_WAKE = 11.6;
function beginGame() {
  S.begun = 1;
  hideTitle(); closeModals();
  if (S.player && !NET.on) startIntro(); else { updateUI(); if (!S.player) openModal('help'); }
  save();
}
function startIntro() {
  Object.assign(INTRO, { on: true, t: 0, cue: 0, line: -1, read: 0, drift: 0 });
  document.body.classList.add('intro');
  $('intro').hidden = false;
  view.x = S.player.x * TILE; view.y = S.player.y * TILE - 20;
  INTRO.zoom = view.zoom;
}
function endIntro() {
  if (!INTRO.on) return;
  if (INTRO.scene) { endScene(); return; }
  INTRO.on = false;
  $('intro').hidden = true;
  document.body.classList.remove('intro');
  document.body.classList.add('hud-in');
  setTimeout(() => document.body.classList.remove('hud-in'), 900);
  view.zoom = INTRO.zoom;
  followCam = true;
  updateUI();
}
function introNext() {
  if (INTRO.scene) { sceneNext(); return; }
  const i = INTRO.line;
  if (!INTRO.on || i < 0 || INTRO.read > i || i >= INTRO_HOLD.length) return;
  INTRO.read = i + 1;
  if (INTRO.t < INTRO_HOLD[i]) { INTRO.drift -= INTRO_HOLD[i] - INTRO.t; INTRO.t = INTRO_HOLD[i]; }
}
function cue(n, at, fn) { if (INTRO.cue === n && INTRO.t >= at) { INTRO.cue++; if (audio.ctx) fn(); } }

function introTick(dt) {
  if (!INTRO.on) return;
  if (INTRO.scene) { sceneTick(dt); return; }
  const hold = INTRO_HOLD[INTRO.read] ?? Infinity;
  if (INTRO.t + dt > hold) { INTRO.drift += dt; INTRO.t = hold; } else INTRO.t += dt;   // espera, pero las estrellas siguen pasando
  const t = INTRO.t;
  if (t >= INTRO_END) { endIntro(); return; }
  cue(0, 0.1, () => { audio.out = audio.sfxGain; noise(5, { vol: 0.07, freq: 110, type: 'lowpass' }); });
  cue(1, 4.5, () => sfx('boom'));
  cue(2, 5, () => sfx('alarm'));
  cue(3, 7.6, () => { audio.out = audio.sfxGain; noise(3.2, { vol: 0.34, freq: 160, type: 'lowpass', slide: 7 }); });
  cue(4, 10.6, () => { sfx('thunder'); });
  cue(5, 12.6, () => { audio.out = audio.sfxGain; if (audio.settings.music <= 0) chime([392, 494, 587], 0.28, 1.6, 0.05); });
  cue(6, 14, () => { audio.out = audio.sfxGain; for (const a of [0, 0.22]) { tone(520, 0.09, { type: 'square', vol: 0.05, slide: 0.6, at: a }); noise(0.07, { vol: 0.08, freq: 900, at: a }); } });   // dos ladridos
  let line = -1;
  INTRO_LINES.forEach(([at], i) => { if (t >= at) line = i; });
  if (t > 10.6) line = -1;
  if (line !== INTRO.line) { INTRO.line = line; $('intro-text').textContent = line < 0 ? '' : INTRO_LINES[line][1]; $('intro-text').classList.remove('in'); void $('intro-text').offsetWidth; $('intro-text').classList.add('in'); }
  $('intro-next').hidden = line < 0 || INTRO.read > line || line >= INTRO_HOLD.length;
  if (t > INTRO_WAKE) {   // el mundo se acerca de a poco mientras abrís los ojos
    const k = Math.min(1, (t - INTRO_WAKE) / (INTRO_END - INTRO_WAKE)), e = 1 - (1 - k) ** 3;
    view.zoom = INTRO.zoom * (1.7 - 0.7 * e);
  }
  drawIntro(t);
}

const introStars = (() => { const r = mulberry32(11); return Array.from({ length: 170 }, () => [r(), r(), 0.3 + r() * r() * 2.2]); })();
function drawIntro(t) {
  const c = $('intro-cv'), d = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(cw * d) || c.height !== Math.round(ch * d)) { c.width = Math.round(cw * d); c.height = Math.round(ch * d); }
  const g = c.getContext('2d'), u = Math.min(cw, ch);
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, cw, ch);
  if (t > INTRO_WAKE) { drawEyelids(g, t - INTRO_WAKE); return; }
  if (t > 10.6) { g.fillStyle = t < 10.85 ? '#fff4dc' : '#0b1112'; g.fillRect(0, 0, cw, ch); return; }
  const hit = t > 4.5, fall = Math.max(0, t - 7.6), quake = OPT.temblor ? (hit ? Math.max(0, 9 - (t - 4.5) * 7) : 0) + Math.min(10, fall * 4) : 0;
  const sx = (Math.random() - 0.5) * quake, sy = (Math.random() - 0.5) * quake;
  g.save(); g.translate(sx, sy);
  // Cielo: de noche negra a la atmósfera del planeta
  const k = Math.min(1, fall / 2.2), mix = (a, b) => Math.round(a + (b - a) * k);
  g.fillStyle = `rgb(${mix(13, 58)},${mix(20, 112)},${mix(24, 118)})`; g.fillRect(-20, -20, cw + 40, ch + 40);
  const speed = hit ? 0.012 + fall * 0.05 : 0.018;
  for (const [x, y, s] of introStars) {
    const px = ((x - (t + INTRO.drift) * speed * s) % 1 + 1) % 1 * cw, py = ((y - fall * fall * 0.05 * s) % 1 + 1) % 1 * ch;
    g.globalAlpha = Math.min(1, s) * (1 - k); g.fillStyle = '#efeee6'; g.fillRect(px, py, Math.max(1, s), Math.max(1, s));
  }
  g.globalAlpha = 1;
  // El planeta, que crece
  const near = Math.min(1, t / 7.6), R = u * (0.5 + near * 0.35 + fall * fall * 0.5), pxx = cw * (0.86 - near * 0.12), pyy = ch * (1.08) + fall * fall * u * 0.32;
  if (k < 1) {
    g.save(); g.globalAlpha = 1 - k * 0.8;
    g.beginPath(); g.arc(pxx, pyy, R, 0, Math.PI * 2); g.fillStyle = '#2f6f78'; g.fill(); g.clip();
    g.fillStyle = '#4c8a4a';
    for (const [a, b, r1, r2, rot] of [[-0.45, -0.55, 0.4, 0.2, 0.4], [0.15, -0.72, 0.3, 0.13, -0.2], [-0.05, -0.25, 0.42, 0.18, 0.15], [0.55, -0.4, 0.22, 0.26, 0.3], [-0.72, -0.1, 0.2, 0.3, 0]]) { g.beginPath(); g.ellipse(pxx + a * R, pyy + b * R, r1 * R, r2 * R, rot, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(239,238,230,0.5)';
    for (const [a, b, w] of [[-0.3, -0.8, 0.5], [0.3, -0.5, 0.45], [-0.55, -0.35, 0.4], [0, -0.05, 0.6]]) { g.beginPath(); g.ellipse(pxx + (a + Math.sin(t * 0.05 + b * 9) * 0.05) * R, pyy + b * R, w * R * 0.5, 0.022 * R, -0.1, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(11,17,18,0.45)'; g.beginPath(); g.arc(pxx, pyy, R, 0, Math.PI * 2); g.arc(pxx - R * 0.28, pyy - R * 0.2, R * 1.02, 0, Math.PI * 2, true); g.fill('evenodd');
    g.restore();
  }
  // Rayas de aire al entrar
  if (fall > 0.3) {
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) { const s = introStars[i], q = (s[0] + t * (1.3 + s[2] * 0.5)) % 1, x = s[1] * cw * 1.5 - q * cw * 0.5, y = ch * (1.15 - q * 1.4); g.strokeStyle = i % 3 ? 'rgba(239,238,230,0.35)' : 'rgba(255,170,90,0.7)'; g.lineWidth = 1 + s[2]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26 * s[2] + 20, y - 60 * s[2] - 30); g.stroke(); }
  }
  // La nave
  const cruise = t < 4.5 ? t / 4.5 : 1, nx = cw * (0.2 + cruise * 0.24 + Math.min(0.06, fall * 0.03)), ny = ch * (0.36 - Math.sin(t * 1.3) * 0.008 + Math.min(0.12, fall * 0.05));
  const spin = hit ? Math.min(0.75, (t - 4.5) * 0.12 + fall * 0.12) : 0, sc = Math.max(1.3, u / 330) * (1 + fall * 0.12);
  g.save(); g.translate(nx, ny); g.rotate(-0.06 + spin + (hit ? Math.sin(t * 9) * 0.02 : 0)); g.scale(sc, sc);
  // Motores: chorro parejo, y después a los tirones
  if (!hit || (Math.sin(t * 31) > 0.5 && fall === 0)) { const f = 26 + Math.sin(t * 40) * 5; g.fillStyle = '#ff7a4d'; g.beginPath(); g.moveTo(-40, -8); g.lineTo(-40 - f, 0); g.lineTo(-40, 8); g.closePath(); g.fill(); g.fillStyle = '#fff4cf'; g.beginPath(); g.moveTo(-40, -4); g.lineTo(-40 - f * 0.5, 0); g.lineTo(-40, 4); g.closePath(); g.fill(); }
  if (fall > 0) {   // el fuego de la entrada envuelve la trompa
    const f = Math.min(1, fall / 1.2);
    for (const [col, w, l] of [['rgba(228,87,46,0.75)', 27, 120], ['rgba(255,160,80,0.85)', 21, 84], ['rgba(255,236,190,0.9)', 14, 40]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(54, 0); g.quadraticCurveTo(46, -w * f, 0, -w * f);
      for (let i = 0; i < 5; i++) { g.lineTo(-(l * f) * (0.55 + 0.45 * Math.abs(Math.sin(t * 21 + i * 2.1))) - 20, -w * f + (i + 0.5) * w * f * 0.4); g.lineTo(-20, -w * f + (i + 1) * w * f * 0.4); }
      g.lineTo(0, w * f); g.quadraticCurveTo(46, w * f, 54, 0); g.fill();
    }
  }
  drawShipHull(g);
  g.restore();
  // El golpe: fogonazo y pedazos
  if (hit && t < 7.4) {
    const q = t - 4.5;
    if (q < 0.35) { g.fillStyle = `rgba(255,244,207,${1 - q / 0.35})`; g.beginPath(); g.arc(nx - 12 * sc, ny - 6 * sc, (12 + q * 160) * sc, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 16; i++) { const s = introStars[i + 40], a = s[0] * 6.28, v = (20 + s[2] * 45) * sc; g.save(); g.translate(nx - 12 * sc + Math.cos(a) * v * q, ny - 6 * sc + Math.sin(a) * v * q); g.rotate(q * (2 + s[2]) + i); g.fillStyle = i % 3 ? '#9aa3ad' : '#e4572e'; g.fillRect(-3 * sc, -1.5 * sc, (3 + s[2] * 2) * sc, 3 * sc); g.restore(); }
  }
  g.restore();
  // Alarma: el borde rojo late
  if (hit) { g.strokeStyle = `rgba(228,87,46,${0.35 + 0.35 * Math.sin(t * 8)})`; g.lineWidth = 12; g.strokeRect(0, 0, cw, ch); }
}
// La Esperanza entera, de costado, con la trompa a la derecha
function drawShipHull(g) {
  g.strokeStyle = '#0b1112'; g.lineWidth = 2; g.lineJoin = 'round';
  const part = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke(); };
  part('#e4572e', [[-30, -14], [-44, -30], [-26, -30], [-6, -15]]);
  part('#4a525c', [[-34, -10], [-44, -12], [-44, 12], [-34, 10]]);
  g.fillStyle = '#c3cad1'; g.beginPath(); g.moveTo(-34, -15); g.lineTo(16, -16); g.quadraticCurveTo(46, -13, 58, 2); g.quadraticCurveTo(44, 14, 14, 15); g.lineTo(-34, 14); g.closePath(); g.fill(); g.stroke();
  g.save(); g.clip();
  g.fillStyle = '#929ba5'; g.fillRect(-40, 5, 110, 14);
  g.fillStyle = '#e4572e'; g.fillRect(-23, -20, 6, 40); g.fillRect(-40, 1, 110, 3);
  g.restore();
  g.fillStyle = '#2f6f78'; g.beginPath(); g.moveTo(26, -11); g.quadraticCurveTo(42, -9, 49, -1); g.lineTo(28, -1); g.closePath(); g.fill(); g.stroke();
  for (const x of [-8, 3, 14]) { g.fillStyle = '#ffd68c'; g.beginPath(); g.arc(x, -6, 3.2, 0, Math.PI * 2); g.fill(); g.stroke(); }
  part('#7d8691', [[-22, 9], [-38, 25], [-18, 24], [4, 10]]);
}
// Los párpados: se abren, parpadean y se abren del todo
function drawEyelids(g, t) {
  const open = t < 0.9 ? 0.22 * Math.sin(t / 0.9 * Math.PI) : t < 1.7 ? 0.5 * Math.sin((t - 0.9) / 0.8 * Math.PI) : Math.min(1.25, (t - 1.7) * 1.1);
  if (open >= 1.25) return;
  const h = ch * 0.5 * open, bulge = ch * 0.2 * Math.min(1, open * 2);
  g.fillStyle = '#0b1112';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(cw, 0); g.lineTo(cw, ch / 2 - h); g.quadraticCurveTo(cw / 2, ch / 2 - h - bulge, 0, ch / 2 - h); g.fill();
  g.beginPath(); g.moveTo(0, ch); g.lineTo(cw, ch); g.lineTo(cw, ch / 2 + h); g.quadraticCurveTo(cw / 2, ch / 2 + h + bulge, 0, ch / 2 + h); g.fill();
}

function initTitle(fresh) {
  initOptions();
  $('titulo').addEventListener('click', titleClick);
  $('btn-title').addEventListener('click', () => { if (NET.on) { toast('Estás en una sala. Salí de En línea para volver al título.'); return; } save(); showTitle(); });
  $('intro-skip').addEventListener('click', (ev) => { ev.stopPropagation(); endIntro(); });
  $('intro').addEventListener('click', introNext);
  window.addEventListener('keydown', (ev) => { if (INTRO.on && (ev.key === 'Escape' || ev.key === 'Enter')) { ev.stopImmediatePropagation(); if (ev.key === 'Enter') introNext(); else endIntro(); } else if (TITLE.on && !anyModalOpen()) ev.stopImmediatePropagation(); }, true);
  noteSlot();
  if (skipTitle()) { S.begun = 1; if (fresh) openModal('help'); } else showTitle();
}
