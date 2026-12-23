'use strict';
// =====================================================================
//  El final: la gente que duerme en órbita baja de a tandas (capítulo 9),
//  el Arca se despide (capítulo 10) y hay dos maneras de terminar.
//  S.desp   = tandas que ya bajaron (0 a 6, de 52 personas cada una)
//  S.finals = { ida: 1, quedar: 1 }  finales vistos; S.fin = el último
// =====================================================================

const TANDA = 52, DURMIENTES = 312;
const TANDAS = [
  { name: 'Agronomía',        need: { plastic: 100, iron_plate: 200 }, pide: 'Mantas y agua para despertar sin frío.',
    quien: 'Iris', dice: '¿Eso es pasto? ¿Pasto de verdad?', gana: 'Los purificadores limpian un 50 % más.' },
  { name: 'Minería',          need: { steel: 100, brick: 150 },        pide: 'Camas y paredes para la segunda tanda.',
    quien: 'Bruno', dice: 'Soñé con piedras todo el viaje. Decime dónde cavo.', gana: 'Los taladros van un 10 % más rápido.' },
  { name: 'Laboratorio',      need: { circuit: 150, plastic: 100 },    pide: 'Luz y mesas de trabajo.',
    quien: 'Noor', dice: 'Traje mis cuadernos. No se mojó ni una hoja.', gana: 'Los laboratorios van un 10 % más rápido.' },
  { name: 'Mecánica',         need: { gear: 300, steel: 150 },         pide: 'Herramientas para todos.',
    quien: 'Dante', dice: '¿Todo esto lo armaste sin manual?', gana: 'Las ensambladoras van un 10 % más rápido.' },
  { name: 'Ingeniería naval', need: { processor: 30, battery: 60 },    pide: 'Una radio y una computadora de mapas.',
    quien: 'Olga', dice: 'El pedazo que nos golpeó era de la Constancia, la nave que salió antes. Si quedó un pedazo, quizás quedó gente.', gana: 'Los pedidos del Arca piden un 15 % menos.' },
  { name: 'Las familias',     need: { circuit: 200, plastic: 200, steel: 200 }, pide: 'Una fiesta de bienvenida. Es la última tanda.',
    quien: 'Una voz muy chiquita', dice: '¿Ya llegamos?', gana: '6 estrellas para tu árbol de habilidades.' },
];
const despTandas = () => Math.min((S && S.desp) || 0, TANDAS.length);
const allAwake = () => despTandas() >= TANDAS.length;
const tandaGana = (i) => (i === 5 && !S.player ? 'Ya no queda nadie arriba.' : TANDAS[i].gana);

// Lo que suma cada tanda a la fábrica
function despMult(e) {
  const n = despTandas(), k = kindOf(e.type);
  if (k === 'miner' || k === 'eminer') return n >= 2 ? 1.1 : 1;
  if (k === 'furnace' || k === 'efurnace') return 1;
  return n >= 4 && BUILDINGS[e.type].cat === 'producción' && !BUILDINGS[e.type].machine ? 1.1 : 1;
}

function tandaReady() {
  if (allAwake() || stageOf() < 3 || LANDING.on) return false;
  const need = TANDAS[despTandas()].need;
  for (const k in need) if (avail(k) < need[k]) return false;
  return true;
}
function callTanda() {
  if (!tandaReady()) return false;
  const need = TANDAS[despTandas()].need;
  for (const k in need) takeItem(k, need[k]);
  setTandas(despTandas() + 1);
  netPush({ k: 'dt', n: S.desp });
  return true;
}
// También llega así desde otra persona de la sala
function setTandas(n) {
  if (!(n > despTandas())) return;
  S.desp = Math.min(n, TANDAS.length);
  Object.assign(LANDING, { on: true, i: S.desp - 1, t: 0, seed: S.seed });
  if (!SERVER.on) sfx('launch');
}

// --------------------------- La bajada ---------------------------

const LANDING = { on: false, i: 0, t: 0, seed: 0 }, LAND_TIME = 6.5;
function tickLanding(dt) {
  if (!LANDING.on) return;
  if (!S || S.seed !== LANDING.seed) { LANDING.on = false; return; }   // abrió otra partida
  const was = LANDING.t;
  LANDING.t += dt;
  if (SERVER.on) { if (LANDING.t > LAND_TIME) LANDING.on = false; return; }
  if (was < LAND_TIME - 1 && LANDING.t >= LAND_TIME - 1) { sfx('boom'); if (OPT.temblor) shake = Math.max(shake, 5); }
  if (LANDING.t < LAND_TIME) return;
  LANDING.on = false;
  const d = TANDAS[LANDING.i], n = (LANDING.i + 1) * TANDA;
  cheerFx(true);
  banner(`${n} de ${DURMIENTES} despiertos`, d.name,
    `<div>«${d.dice}»</div><div class="muted small">${d.quien}</div><div>${tandaGana(LANDING.i)}</div>`, 'chapter');
  save();
}

// Seis cápsulas alrededor de la plaza: cada una se vuelve una casa
const HOMES = [[34, 46], [96, 34], [158, 46], [34, 156], [158, 156], [96, 172]];
function drawCapsule(g, x, y, open, t, i) {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(12,16,10,0.32)'; g.beginPath(); g.ellipse(4, 3, 24, 8, 0, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 1.7; g.lineJoin = 'round';
  g.fillStyle = '#d9d5c6'; g.beginPath(); g.moveTo(-20, 2); g.lineTo(-17, -22); g.quadraticCurveTo(-12, -38, 0, -39); g.quadraticCurveTo(12, -38, 17, -22); g.lineTo(20, 2); g.closePath(); g.fill(); g.stroke();
  g.save(); g.clip(); g.fillStyle = '#b3ae9d'; g.fillRect(9, -40, 14, 44); g.fillStyle = '#e0572c'; g.fillRect(-22, -23, 44, 5); g.restore();
  g.fillStyle = darkness() > 0.3 ? '#ffd68c' : '#7fb8c4'; g.beginPath(); g.arc(0, -29, 4.4, 0, 7); g.fill(); g.stroke();
  if (open) {
    g.fillStyle = '#2b2019'; g.fillRect(-6, -14, 12, 16); g.strokeRect(-6, -14, 12, 16);
    // Toldo, y ropa tendida o macetas: ya vive gente
    g.fillStyle = ['#4d7a48', '#c9a154', '#2f6f78', '#b5432f', '#7a5a9a', '#c9682c'][i % 6];
    g.beginPath(); g.moveTo(-12, -9); g.lineTo(-9, -16); g.lineTo(9, -16); g.lineTo(12, -9); g.closePath(); g.fill(); g.stroke();
    for (const k of [-1, 1]) { g.fillStyle = '#a8825a'; g.fillRect(k * 15 - 3, 0, 6, 5); g.strokeRect(k * 15 - 3, 0, 6, 5); g.fillStyle = '#5d8a4c'; g.beginPath(); g.arc(k * 15 + Math.sin(t * 1.4 + k) * 0.5, -3, 3.8, 0, 7); g.fill(); g.stroke(); }
  }
  g.restore();
}
BUILD_ART.pista = (g, e, t) => {
  const s = TILE * 6, n = despTandas() - (LANDING.on ? 1 : 0);
  castShadow(g, 6, 8, s - 12, s - 12, 6);
  g.fillStyle = '#8f8570'; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, 4, 4, s - 8, s - 8, 12); g.fill(); g.stroke();
  g.fillStyle = 'rgba(60,48,32,0.22)';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) g.fillRect(11 + x * 29 + (y % 2) * 12, 13 + y * 22, 16, 1.6);
  // El blanco del medio
  g.fillStyle = '#a89c82'; g.beginPath(); g.arc(s / 2, s / 2 + 6, 40, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = '#efe8d6'; g.lineWidth = 3; g.beginPath(); g.arc(s / 2, s / 2 + 6, 31, 0, 7); g.stroke();
  if (n < 3) { g.fillStyle = '#e0572c'; g.beginPath(); g.arc(s / 2, s / 2 + 6, 8, 0, 7); g.fill(); }
  else {   // un árbol en el centro, de este planeta y de las semillas de allá
    g.strokeStyle = INK; g.lineWidth = 1.6; g.fillStyle = '#5a4632'; g.beginPath(); g.ellipse(s / 2, s / 2 + 12, 14, 7, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#8a6038'; g.fillRect(s / 2 - 3, s / 2 - 10, 6, 22); g.strokeRect(s / 2 - 3, s / 2 - 10, 6, 22);
    const w = Math.sin(t) * 1.2, r = n >= 6 ? 21 : 15;
    g.fillStyle = '#5d8a4c'; for (const [a, b, q] of [[-0.55, 0.1, 0.62], [0.55, 0.05, 0.62], [0, -0.45, 0.75]]) { g.beginPath(); g.arc(s / 2 + a * r + w, s / 2 - 20 + b * r, r * q, 0, 7); g.fill(); g.stroke(); }
    if (n >= 6) { g.fillStyle = '#e0572c'; for (const [a, b] of [[-14, -20], [9, -16], [0, -33], [14, -27]]) { g.beginPath(); g.arc(s / 2 + a + w, s / 2 + b, 2.3, 0, 7); g.fill(); } }
  }
  for (const [i, [x, y]] of HOMES.entries()) {
    if (i < n) drawCapsule(g, x, y, true, t, i);
    else { g.strokeStyle = 'rgba(239,232,214,0.6)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(x, y - 4, 19, 11, 0, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  if (n >= 6) {   // banderines de la fiesta
    g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(34, 8); g.quadraticCurveTo(65, 24, 96, 0); g.quadraticCurveTo(127, 24, 158, 8); g.stroke();
    for (let i = 0; i < 11; i++) { const k = (i % 5.5) / 5.5, x = 34 + i * 12.4, y = (i < 5.5 ? 8 - 8 * k : 8 * k) + 32 * k * (1 - k); g.fillStyle = ['#e0572c', '#c9a154', '#2f6f78'][i % 3]; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.lineTo(x, y + 8); g.closePath(); g.fill(); g.stroke(); }
  }
  // La gente que ya bajó anda por la plaza
  const who = [];
  for (let i = 0; i < Math.min(14, n * 2 + (n ? 2 : 0)); i++) {
    const a = i * 2.4 + Math.sin(t * 0.11 + i * 1.7) * 1.3, dir = Math.cos(t * 0.11 + i * 1.7), r = 46 + (i % 3) * 9;
    who.push({ x: s / 2 + Math.cos(a) * r * 1.15, y: s / 2 + 8 + Math.sin(a) * r * 0.8, ang: a + (dir > 0 ? 1.57 : -1.57), moving: Math.abs(dir) > 0.25, step: t * 7 + i, look: i * 7 + 3 });
  }
  who.sort((a, b) => a.y - b.y);
  for (const v of who) drawLocal(g, v, v.x, v.y);
};

// La cápsula que baja, con su paracaídas, por arriba de todo
function drawLanding(g) {
  if (!LANDING.on || offEarth()) return;
  const e = S.entities.find((o) => o.type === 'pista');
  if (!e) return;
  const [hx, hy] = HOMES[LANDING.i], x = e.x * TILE + hx, y = e.y * TILE + hy, k = Math.max(0, 1 - LANDING.t / (LAND_TIME - 1));
  const up = k * 420, sway = Math.sin(LANDING.t * 2) * 14 * Math.min(1, k * 3);
  g.fillStyle = `rgba(12,16,10,${0.4 - k * 0.3})`; g.beginPath(); g.ellipse(x, y, 16 + k * 26, 7 + k * 10, 0, 0, 7); g.fill();
  if (k > 0) {
    g.save(); g.translate(x + sway, y - up); g.rotate(sway * 0.006);
    g.strokeStyle = '#efe8d6'; g.lineWidth = 1.2; for (const q of [-36, -12, 12, 36]) { g.beginPath(); g.moveTo(q * 0.25, -38); g.lineTo(q, -82); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#efe8d6' : '#e0572c'; g.beginPath(); g.moveTo(-40 + i * 20, -80); g.quadraticCurveTo(-30 + i * 20, -88, -20 + i * 20, -80); g.quadraticCurveTo((-20 + i * 20) * 0.8, -112, 0, -118); g.quadraticCurveTo((-40 + i * 20) * 0.8, -112, -40 + i * 20, -80); g.fill(); g.stroke(); }
    g.restore();
  }
  drawCapsule(g, x + sway, y - up, false, time, LANDING.i);
  if (!k) { const q = LANDING.t - (LAND_TIME - 1); g.fillStyle = `rgba(200,186,158,${Math.max(0, 0.7 - q * 0.7)})`; for (let i = 0; i < 9; i++) { const a = i * 0.7; g.beginPath(); g.arc(x + Math.cos(a) * (16 + q * 30), y + Math.sin(a) * (6 + q * 12), 6 + q * 5, 0, 7); g.fill(); } }
}

// Lo que se ve al tocar la plaza
function pistaHtml() {
  const n = despTandas(), i = Math.min(n, TANDAS.length - 1), d = TANDAS[i];
  let h = `<p><b>${n * TANDA} de ${DURMIENTES}</b> personas despiertas.</p>` + bar(n / TANDAS.length);
  if (n < TANDAS.length) {
    h += `<p><b>Tanda ${n + 1}: ${d.name}</b><br><span class="muted small">${d.pide}</span></p>`;
    for (const k in d.need) { const have = Math.floor(avail(k)); h += `<div class="row">${itemLabel(k)}<span class="${have >= d.need[k] ? 'ok' : ''}">${have} / ${d.need[k]}</span></div>` + bar(have / d.need[k]); }
    h += `<p class="small">Al bajar: ${tandaGana(n)}</p>`;
    if (stageOf() < 3) h += '<p class="muted small">Todavía no pueden bajar: primero hay que limpiar el aire.</p>';
    h += `<div class="actions"><button type="button" class="primary" data-act="tanda" ${tandaReady() ? '' : 'disabled'}>${LANDING.on ? 'Están bajando' : 'Que bajen'}</button></div>`;
  }
  if (n) h += `<p class="small muted">${TANDAS.slice(0, n).map((o, j) => `<b>${o.name}.</b> ${tandaGana(j)}`).join('<br>')}</p>`;
  return h;
}
const awakeHint = () => (!S.entities.some((e) => e.type === 'pista')
  ? 'El aire está limpio: la gente que duerme en órbita ya puede bajar. Construí la <b>Plaza de aterrizaje</b>, en Planeta.'
  : `Hay <b>${DURMIENTES - despTandas() * TANDA} personas</b> durmiendo en órbita. Tocá la <b>Plaza de aterrizaje</b> para que baje la próxima tanda: ${Object.entries(TANDAS[despTandas()].need).map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(', ')}.`);

// --------------------------- La despedida ---------------------------

const FINALES = {
  ida:    { name: 'Otro suelo',         boton: 'Viajar con el Arca',        nota: 'Vas a buscar a la Constancia, la nave que salió antes.' },
  quedar: { name: 'Una luz prendida',   boton: 'Quedarme en este planeta',  nota: 'El Arca parte. Alguien tiene que cuidar la luz.' },
};
let finalYard = null;
function askFinal(e) {
  if (!shipReady(e) || launchAnim) return;
  if (!allAwake()) { toast(`Todavía hay ${DURMIENTES - despTandas() * TANDA} personas durmiendo en órbita. El Arca no sale sin despertarlas.`); return; }
  finalYard = e;
  closeInspector();
  $('adios-body').innerHTML = '<p>Doscientas personas viajan. Ciento doce eligen quedarse. Falta saber qué hacés vos.</p><div class="v-opts">' +
    Object.entries(FINALES).map(([k, f]) => `<button type="button" data-fin="${k}">${f.boton}<span class="small muted">${f.nota}${(S.finals || {})[k] ? ' Ya viste este final.' : ''}</span></button>`).join('') +
    '</div><p class="muted small">Elijas lo que elijas, después podés seguir jugando y ver el otro final.</p>';
  openModal('adios');
}
function finishArk(fin) {
  S.fin = FINALES[fin] ? fin : 'quedar';
  (S.finals || (S.finals = {}))[S.fin] = 1;
  S.arkLaunched = (S.arkLaunched || 0) + 1;
  if (stageOf() < 4) { S.stage = 4; S.stageTimes = S.stageTimes || {}; S.stageTimes[3] = S.playTime; }
  save();
  playScene(S.fin, () => showWin(true));
}
const finalesHtml = () => (S.finals ? `<div class="hallazgos"><h2>Finales</h2>${Object.keys(FINALES).map((k) => (S.finals[k] ? `<p class="small"><b>${FINALES[k].name}.</b> <button type="button" class="small-btn" data-verfin="${k}">Ver de nuevo</button></p>` : '<p class="small muted">Falta uno. Volvé al Dique estelar y elegí distinto.</p>')).join('')}</div>` : '');

// Resumen de tu historia en la última pantalla
function finalText() {
  const ida = S.fin === 'ida', both = S.finals && S.finals.ida && S.finals.quedar;
  const pet = S.player && S.player.pet, folk = (S.folk && S.folk.list) || [];
  const names = folk.slice(0, 6).map((v) => escapeHtml(v.name)), more = folk.length - names.length;
  return `<p>${ida ? 'Encontraste a la Constancia. Y la Esperanza te guardó el lugar: podés volver a este planeta cuando quieras.' : 'El Arca llegó. Acá, la luz de la Esperanza sigue prendida.'}</p>` +
    (names.length ? `<p class="small">Con vos trabajaron ${names.join(', ')}${more > 0 ? ` y ${more} más` : ''}${pet ? `. Y ${escapeHtml(pet.name || 'Firulais')}, siempre` : ''}.</p>` : pet ? `<p class="small">Y ${escapeHtml(pet.name || 'Firulais')} estuvo todo el tiempo.</p>` : '') +
    `<p class="muted small">${both ? 'Viste los dos finales.' : 'Hay otro final: volvé al Dique estelar y elegí distinto.'} Podés seguir jugando con todo lo que construiste.</p>`;
}

// --------------------------- Escenas ---------------------------
// Usan la misma pantalla que la caída (INTRO). Cada frase espera Continuar.

const conPet = (si, no) => () => (S.player && S.player.pet ? si.replaceAll('{perro}', S.player.pet.name || 'Firulais') : no);
const SCENES = {
  orbita: [
    ['planeta', 'Por primera vez, el planeta entero entra en la ventana.', { sucio: 1 }],
    ['planeta', 'Y alrededor, trescientas doce luces.', { sucio: 1, luces: 1 }],
    ['planeta', 'Cada una es alguien durmiendo. Esperan que abajo se pueda respirar.', { sucio: 1, luces: 1 }],
  ],
  ida: [
    ['plaza', 'Suben doscientas personas. Ciento doce eligen quedarse: ya tienen casa.', { ida: 1 }],
    ['plaza', conPet('{perro} va derecho a su asiento. Es el más chico de todos.', 'Tu asiento es el de adelante. Dejás la puerta abierta hasta el final.'), { ida: 1, sube: 1 }],
    ['planeta', 'Desde arriba, el planeta se ve verde. Eso lo hiciste vos.', { arca: 1 }],
    ['salto', 'El motor dobla el espacio. Muy lejos, una señal débil repite un nombre: Constancia.'],
    ['nuevo', 'Once años después, otro suelo. La Constancia estaba ahí, esperando que alguien fuera a buscarla.'],
    ['nuevo', 'Te preguntan cómo se empieza. Con unas piedras, contestás. Y un horno.', { horno: 1 }],
  ],
  quedar: [
    ['plaza', 'Suben doscientas personas. Ciento doce eligen quedarse: ya tienen casa.', {}],
    ['plaza', conPet('{perro} se sienta a tu lado. Miran para arriba hasta que el Arca es un punto.', 'Mirás para arriba hasta que el Arca es un punto.'), { sube: 1 }],
    ['planeta', 'Desde el Arca, el planeta se ve verde. Adentro todos saben quién lo hizo.', { arca: 1 }],
    ['luz', 'La Esperanza deja una luz prendida todas las noches, por si alguien más se cae.'],
    ['luz', 'Once años después llega una señal desde otro sol: «los encontramos».', { senal: 1 }],
  ],
};
function playScene(id, done) {
  if (SERVER.on || INTRO.on) { if (done) done(); return; }
  closeModals(); closeInspector();
  Object.assign(INTRO, { on: true, t: 0, line: -1, scene: { id, i: -1, t: 0, art: 0, done } });
  document.body.classList.add('intro', 'escena');
  $('intro').hidden = false;
  sceneLine(0);
}
// Hasta dónde se dibuja a la gente: arriba de la frase más larga (se mide de nuevo al girar el teléfono)
function sceneFloor() {
  const c = INTRO.scene, el = $('intro-text'), L = SCENES[c.id], say = (l) => (typeof l[1] === 'function' ? l[1]() : l[1]);
  c.floor = ch; c.size = cw + 'x' + ch;
  for (const l of L) { el.textContent = say(l); c.floor = Math.min(c.floor, el.offsetTop); }
  el.textContent = say(L[c.i]);
}
function sceneLine(i) {
  const c = INTRO.scene, L = SCENES[c.id];
  if (i >= L.length) { endScene(); return; }
  if (!c.i || c.i < 0 || L[i][0] !== L[c.i][0]) c.art = 0;   // cambia el lugar: su reloj arranca de cero
  c.i = i; c.t = 0;
  const el = $('intro-text');
  sceneFloor();
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  $('intro-next').hidden = true;
  if (!audio.ctx) return;
  audio.out = audio.sfxGain;
  const o = L[i][2] || {};
  if (o.sube) sfx('launch');
  else if (o.luces && !L[i - 1][2].luces) chime([523, 659, 784, 988, 1175], 0.22, 2.2, 0.04);
  else if (L[i][0] === 'salto') noise(4, { vol: 0.16, freq: 200, type: 'lowpass', slide: 9 });
  else if (o.senal) chime([880, 880, 1175], 0.4, 1.4, 0.05);
  else if (audio.settings.music <= 0) [[220, 277, 330], [196, 247, 330], [175, 220, 294]][i % 3].forEach((f, j) => tone(f, 5, { type: 'triangle', vol: 0.035, attack: 1 + j * 0.4 }));
}
function sceneNext() { const c = INTRO.scene; if (c.t > 0.7) sceneLine(c.i + 1); }
function endScene() {
  const c = INTRO.scene;
  INTRO.on = false; INTRO.scene = null;
  $('intro').hidden = true; $('intro-text').textContent = '';
  document.body.classList.remove('intro', 'escena');
  updateUI();
  if (c.done) c.done();
}
function sceneTick(dt) {
  const c = INTRO.scene;
  c.t += dt; c.art += dt;
  if (c.size !== cw + 'x' + ch) sceneFloor();
  if (c.t > 0.7) $('intro-next').hidden = false;
  const cv = $('intro-cv'), d = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(cw * d) || cv.height !== Math.round(ch * d)) { cv.width = Math.round(cw * d); cv.height = Math.round(ch * d); }
  const g = cv.getContext('2d'), [art, , o] = SCENES[c.id][c.i];
  g.setTransform(d, 0, 0, d, 0, 0);
  g.save();
  SCENE_ART[art](g, c.art, o || {}, c.t);
  g.restore();
  // Cada lugar aparece desde negro
  if (c.art < 0.8) { g.fillStyle = `rgba(11,17,18,${1 - c.art / 0.8})`; g.fillRect(0, 0, cw, ch); }
}

const orbitDots = (() => { const r = mulberry32(312); return Array.from({ length: DURMIENTES }, () => [r() * 6.283, (r() - 0.5) * 2, 1.12 + r() * 0.5, r()]); })();
// Suelo y escala de las escenas con gente: que nadie quede tapado por la frase
function sceneGround() {
  const z = Math.max(1.1, Math.min(cw / 330, ch / 330)), gy = INTRO.scene.floor - 72 * z;
  return [gy, z];
}
function sceneStars(g, t, top = 1) {
  for (const [x, y, s] of introStars) { g.globalAlpha = Math.min(1, s) * (0.7 + 0.3 * Math.sin(t * s + x * 40)); g.fillStyle = '#efeee6'; g.fillRect((((x - t * 0.003 * s) % 1) + 1) % 1 * cw, y * ch * top, Math.max(1, s), Math.max(1, s)); }
  g.globalAlpha = 1;
}
const SCENE_ART = {
  planeta(g, t, o, lt) {
    g.fillStyle = '#0d1418'; g.fillRect(0, 0, cw, ch);
    sceneStars(g, t);
    const u = Math.min(cw, ch), R = Math.min(u * 0.3, INTRO.scene.floor * 0.36), x = cw / 2, y = Math.min(ch * 0.4, INTRO.scene.floor * 0.5);
    const dots = (front) => {
      if (!o.luces) return;
      const seen = lt < 6 && INTRO.scene.i === 1 ? lt / 3.5 : 1;   // se prenden de a una
      g.fillStyle = '#ffd68c';
      for (const [a, b, r, k] of orbitDots) {
        const q = a + t * 0.07 / r, z = Math.sin(q);
        if ((z > 0) !== front || k > seen) continue;
        const px = Math.cos(q) * R * r, py = z * R * r * 0.32 + b * R * 0.62, s = 1.3 + 1.3 * k;
        g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2 + k * 30);
        g.beginPath(); g.arc(x + px * 0.97 + py * 0.22, y + py - px * 0.22, s, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    };
    dots(false);
    g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = o.sucio ? '#4d6a64' : '#2f7f8a'; g.fill(); g.clip();
    g.fillStyle = o.sucio ? '#7a7048' : '#5f9a4e';
    for (const [a, b, r1, r2, rot] of [[-0.5, -0.4, 0.42, 0.26, 0.4], [0.35, -0.55, 0.36, 0.17, -0.2], [0.05, 0.12, 0.45, 0.22, 0.15], [0.7, 0.2, 0.22, 0.3, 0.3], [-0.6, 0.45, 0.32, 0.22, -0.3], [0.2, 0.72, 0.36, 0.13, 0]]) {
      const mv = ((a + t * 0.012 + 1.6) % 3.2) - 1.6; g.beginPath(); g.ellipse(x + mv * R, y + b * R, r1 * R, r2 * R, rot, 0, 7); g.fill();
    }
    g.fillStyle = o.sucio ? 'rgba(96,82,58,0.55)' : 'rgba(239,238,230,0.55)';
    for (const [a, b, w] of [[-0.3, -0.7, 0.5], [0.3, -0.25, 0.5], [-0.5, 0.05, 0.42], [0.1, 0.45, 0.6], [0.55, 0.65, 0.3]]) { g.beginPath(); g.ellipse(x + (a + Math.sin(t * 0.06 + b * 9) * 0.08) * R, y + b * R, w * R * (o.sucio ? 0.7 : 0.5), R * (o.sucio ? 0.07 : 0.03), -0.1, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(11,17,18,0.45)'; g.beginPath(); g.arc(x, y, R * 1.02, 0, Math.PI * 2); g.closePath(); g.moveTo(x - R * 0.3 + R * 1.02, y - R * 0.22); g.arc(x - R * 0.3, y - R * 0.22, R * 1.02, 0, Math.PI * 2, true); g.fill('evenodd');
    g.restore();
    dots(true);
    if (o.arca) {
      const k = Math.min(1, t / 14);
      g.save(); g.translate(x + R * (0.35 + k * 0.9), y + R * (0.35 - k * 1.1)); g.rotate(0.75); drawShip(g, 0, 0, u / 1150 * (1.25 - k * 0.6), 1, true, t, true); g.restore();
    }
  },
  // La plaza de noche: todos miran despegar
  plaza(g, t, o, lt) {
    const [gy, z] = sceneGround();
    g.fillStyle = '#16232b'; g.fillRect(0, 0, cw, ch);
    sceneStars(g, t, 0.6);
    g.fillStyle = '#2a3f42'; g.fillRect(0, gy - 26, cw, 40);
    g.fillStyle = '#1d2f30'; for (let i = 0; i < 16; i++) { const x = (i + 0.5) / 16 * cw; g.beginPath(); g.arc(x, gy - 14, cw / 26 + (i * 7) % 12, 0, 7); g.fill(); }
    const lift = o.sube ? Math.pow(Math.max(0, lt - 0.8), 2.1) * 16 : 0, sc = Math.min(1.4, gy * 0.9 / 215);
    g.fillStyle = '#4b5159'; g.fillRect(cw / 2 - 70 * sc, gy - 8, 140 * sc, 12);
    if (lift < ch * 1.4) drawShip(g, cw / 2, gy - 22 * sc - lift, sc, 1, !!o.sube, t, true);
    if (o.sube) for (let i = 0; i < 14; i++) { const q = (lt * 0.5 + i / 14) % 1, dir = i % 2 ? 1 : -1; g.fillStyle = `rgba(214,208,194,${(1 - q) * 0.5 * Math.min(1, lt)})`; g.beginPath(); g.arc(cw / 2 + dir * q * 150 * sc, gy - 4 - q * 12, 9 + q * 24, 0, 7); g.fill(); }
    g.fillStyle = '#54604a'; g.fillRect(0, gy + 2, cw, ch); g.fillStyle = '#8f8570'; g.fillRect(0, gy + 12, cw, ch);
    g.save(); g.scale(z, z);
    const w = cw / z, base = gy / z;
    for (const [i, x] of [[0, 34], [1, w - 34], [2, 82], [3, w - 82]]) drawCapsule(g, x, base + 14 - (i > 1 ? 6 : 0), true, t, i);
    const n = Math.max(9, Math.round(w / 24));
    for (let i = 0; i < n; i++) drawLocal(g, { ang: -1.57, look: i * 7 + 3 }, (i + 0.5) * w / n, base + 30 + (i * 13) % 14);
    if (!o.ida || !o.sube) scenePlayer(g, w / 2, base + 52, -1.57);
    g.restore();
  },
  salto(g, t) {
    g.fillStyle = '#0b1112'; g.fillRect(0, 0, cw, ch);
    const x = cw / 2, y = ch * 0.4, v = Math.min(1, t / 3);
    for (let i = 0; i < 150; i++) {
      const s = introStars[i], a = s[0] * 6.283, q = (s[1] + t * (0.05 + v * 0.55) * (0.5 + s[2] * 0.4)) % 1, r = q * q * Math.max(cw, ch) * 0.8, l = r * 0.3 * v + 1;
      g.strokeStyle = i % 5 ? 'rgba(239,238,230,0.75)' : 'rgba(127,184,196,0.9)'; g.lineWidth = 1 + q * 1.6; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + l), y + Math.sin(a) * (r + l)); g.stroke();
    }
    g.save(); g.translate(x, y + ch * 0.12); drawShip(g, 0, 0, Math.min(cw, ch) / 700, 1, true, t, true); g.restore();
  },
  // Otro mundo, de mañana, con la Constancia al fondo
  nuevo(g, t, o) {
    const [gy, z] = sceneGround();
    g.fillStyle = '#e8b58a'; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#efc79c'; g.fillRect(0, gy * 0.45, cw, ch); g.fillStyle = '#f6dcb4'; g.fillRect(0, gy * 0.75, cw, ch);
    g.fillStyle = '#fff4dc'; g.beginPath(); g.arc(cw * 0.74, gy * 0.72, Math.min(cw, ch) * 0.075, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,244,220,0.8)'; g.beginPath(); g.arc(cw * 0.86, gy * 0.42, Math.min(cw, ch) * 0.025, 0, 7); g.fill();
    g.fillStyle = '#b98a86'; g.beginPath(); g.moveTo(0, gy); for (let i = 0; i <= 12; i++) g.lineTo(i / 12 * cw, gy - 18 - ((i * 53) % 40)); g.lineTo(cw, gy); g.fill();
    g.fillStyle = '#8f6a7c'; g.fillRect(0, gy - 4, cw, ch); g.fillStyle = '#a57b85'; g.fillRect(0, gy + 26, cw, ch);
    g.save(); g.translate(cw * 0.27, gy - 2); g.rotate(-0.16); const s = Math.max(1, Math.min(1.8, Math.min(cw, ch) / 330)); g.scale(s, s); drawShipHull(g); g.restore();   // la otra nave, varada
    g.fillStyle = '#8f6a7c'; g.beginPath(); g.ellipse(cw * 0.27, gy + 20 * s, 74 * s, 12 * s, 0, 0, 7); g.fill();
    g.save(); g.scale(z, z);
    const w = cw / z, base = gy / z;
    for (let i = 0; i < 7; i++) drawLocal(g, { ang: o.horno ? (i < 4 ? 0 : 3.1) : i % 2 ? 0.1 : 3, look: i * 5 + 1 }, w / 2 + (i < 4 ? -30 - i * 19 : 46 + (i - 4) * 19), base + 40 + (i * 11) % 16);
    if (o.horno) drawBuilding(g, { type: 'furnace', dir: 0, active: true, fuel: 5, inType: 'iron_ore', inCount: 3 }, w / 2 + 6, base + 22, t);
    scenePlayer(g, w / 2 - 8, base + 48, o.horno ? 0 : 1.57);
    g.restore();
  },
  // La Nave de noche, con la luz prendida
  luz(g, t, o, lt) {
    const [gy, z] = sceneGround();
    g.fillStyle = '#111c24'; g.fillRect(0, 0, cw, ch);
    sceneStars(g, t, 0.58);
    const sx = cw * 0.7, sy = ch * 0.16, p = o.senal ? 0.5 + 0.5 * Math.sin(lt * 4) : 0.2;
    g.fillStyle = '#ffd68c'; g.beginPath(); g.arc(sx, sy, 2.4 + p * 2, 0, 7); g.fill();
    if (o.senal) for (let i = 0; i < 3; i++) { const q = (lt * 0.45 + i / 3) % 1; g.strokeStyle = `rgba(255,214,140,${(1 - q) * 0.8})`; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 6 + q * 46, 0, 7); g.stroke(); }
    g.fillStyle = '#22363a'; g.fillRect(0, gy, cw, ch); g.fillStyle = '#2a4242'; g.fillRect(0, gy + 24, cw, ch);
    g.fillStyle = '#1a2a2e'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i + 0.5) / 12 * cw, gy, 14 + (i * 11) % 16, Math.PI, 0); g.fill(); }
    g.save(); g.scale(z, z);
    const w = cw / z, base = gy / z, nx = w * 0.36;
    g.fillStyle = 'rgba(255,214,140,0.14)'; g.beginPath(); g.ellipse(nx + 20, base + 34, 150, 34, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,214,140,0.16)'; g.beginPath(); g.ellipse(nx + 20, base + 34, 95, 22, 0, 0, 7); g.fill();
    g.save(); g.translate(nx - 14, base + 10); g.rotate(-0.1); drawShipHull(g); g.restore();
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(nx - 6, base - 6); g.lineTo(nx - 6, base - 34); g.stroke();
    g.fillStyle = '#fff4cf'; g.beginPath(); g.arc(nx - 6, base - 37, 5.5, 0, 7); g.fill(); g.lineWidth = 1.5; g.stroke();
    drawCapsule(g, w - 30, base + 22, true, t, 1); drawCapsule(g, w - 76, base + 16, true, t, 2);
    if (o.senal) for (let i = 0; i < 5; i++) drawLocal(g, { ang: -1.57, look: i * 7 + 2 }, w / 2 + 34 + i * 17, base + 46 + (i * 7) % 11);
    scenePlayer(g, w / 2 + 4, base + 56, -1.57);
    g.restore();
  },
};
// Tu personaje y tu mascota, tal como los tenés
function scenePlayer(g, x, y, ang) {
  if (!S.player) return;
  const st = mySuit();
  drawAvatar(g, { ...S.player, x: 0, y: 0, ang, moving: false, mining: false, vehicle: null, path: null, fishing: null }, x, y, st.light, st.dark, st.visor);
  if (S.player.pet) drawPet(g, { ...S.player.pet, x: (x + 21) / TILE, y: (y + 4) / TILE, ang: Math.PI, anim: 'sit', food: 1 }, false);
}

function initFinal() {
  onTap($('adios-body'), '[data-fin]', (b) => { const e = finalYard; finalYard = null; if (e && S.entities.includes(e) && shipReady(e)) { closeModals(); startLaunch(e, b.dataset.fin); } });
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-verfin]'); if (b) { closeModals(); playScene(b.dataset.verfin, () => openModal('misiones')); } });
}
