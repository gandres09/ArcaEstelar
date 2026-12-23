'use strict';
// =====================================================================
//  Misiones: el camino del juego, en capítulos.
//  Cada misión cumplida trae un envío chico de la Nave; cada capítulo
//  completo desbloquea algo para el guardarropa o una mascota.
//  S.mis = { id: segundos de juego en que se cumplió }
// =====================================================================

const mHas = (type, n = 1) => ({ test: () => countOf(type) >= n, prog: n > 1 ? () => [countOf(type), n] : null });
const mAny = (types, n = 1) => { const c = () => types.reduce((s, t) => s + countOf(t), 0); return { test: () => c() >= n, prog: n > 1 ? () => [c(), n] : null }; };
const mTech = (id) => ({ test: () => !!S.techs[id], prog: () => (S.research.current === id ? [Math.floor(S.research.progress), techUnits(id)] : null) });
const mMade = (item, n) => ({ test: () => (S.produced[item] || 0) >= n, prog: () => [Math.floor(S.produced[item] || 0), n] });
const mSent = (item, n) => ({ test: () => (S.delivered[item] || 0) >= n, prog: () => [Math.floor(S.delivered[item] || 0), n] });
const mOrders = (n) => ({ test: () => stageOf() >= 4 || (stageOf() >= 3 && arkOrderIdx() >= n), prog: () => [stageOf() >= 3 ? arkOrderIdx() : 0, n] });

const CHAPTERS = [
  { name: 'Los primeros pasos', icon: '⛏️', intro: 'Estás solo, con las manos y una Nave rota. Que las máquinas trabajen por vos.', prize: '🐕 Color «Colorado» para tu mascota', missions: [
    { id: 'horno', name: 'Poné un horno de piedra', ...mAny(['furnace', 'steelfurnace', 'efurnace']), give: { coal: 15 } },
    { id: 'taladro', name: 'Poné tu primer taladro', ...mAny(['miner', 'eminer']), give: { iron_plate: 10 } },
    { id: 'placas', name: 'Llevá 20 placas de hierro a la Nave con cintas', ...mSent('iron_plate', 20), give: { gear: 8 } },
    { id: 'carbon', name: 'Extraé 60 de carbón', ...mMade('coal', 60), give: { stone: 20 } },
    { id: 'cintas', name: 'Tendé 20 cintas', ...mAny(['belt', 'fastbelt', 'expressbelt', 'turbobelt'], 20), give: { iron_plate: 20 } },
  ] },
  { name: 'Corriente eléctrica', icon: '💡', intro: 'Con electricidad, la fábrica empieza a fabricar cosas sola.', prize: '🧑‍🚀 Traje Neón', missions: [
    { id: 'cobre', name: 'Llevá 20 placas de cobre a la Nave con cintas', ...mSent('copper_plate', 20), give: { wood: 10 } },
    { id: 'energia', name: 'Poné un generador', ...mAny(['generator', 'steam_engine', 'solar', 'fusion_plant']), give: { copper_plate: 15 } },
    { id: 'ensambla', name: 'Poné una ensambladora', ...mAny(['assembler', 'assembler2', 'assembler3']), give: { gear: 10 } },
    { id: 'lab', name: 'Poné un laboratorio', ...mHas('lab'), give: { sci_red: 5 } },
    { id: 'primeratec', name: 'Terminá una investigación', test: () => Object.keys(S.techs).length > 0, give: { copper_plate: 25 } },
    { id: 'brazo', name: 'Investigá Brazos', ...mTech('inserters'), give: { circuit: 8 } },
  ] },
  { name: 'Una fábrica de verdad', icon: '🏭', intro: 'Más máquinas, más ciencia y las primeras defensas.', prize: '🤖 Mascota Robo-perro', missions: [
    { id: 'verde', name: 'Investigá Ciencia verde', ...mTech('logistic_science'), give: { circuit: 15 } },
    { id: 'acero', name: 'Producí 20 de acero', ...mMade('steel', 20), give: { steel: 10 } },
    { id: 'labs3', name: 'Tené 3 laboratorios', ...mHas('lab', 3), give: { sci_red: 15 } },
    { id: 'mil', name: 'Producí 1.000 placas de hierro', ...mMade('iron_plate', 1000), give: { gear: 40 } },
    { id: 'verdes', name: 'Producí 30 packs de ciencia verde', ...mMade('sci_green', 30), give: { circuit: 25 } },
  ] },
  { name: 'A todo vapor', icon: '♨️', intro: 'La red eléctrica crece y el mapa se achica.', prize: '🏴‍☠️ Traje Pirata espacial', missions: [
    { id: 'electricidad', name: 'Investigá Electricidad', ...mTech('electricity'), give: { copper_plate: 50 } },
    { id: 'vapor', name: 'Poné una máquina de vapor', ...mHas('steam_engine'), give: { steel: 15 } },
    { id: 'eminer', name: 'Tené 5 taladros eléctricos', ...mAny(['eminer', 'bigminer'], 5), give: { gear: 40 } },
    { id: 'receptor', name: 'Poné un receptor lejos de la Nave', ...mHas('receiver'), give: { circuit: 30 } },
    { id: 'avanzada', name: 'Investigá Ensamblaje avanzado', ...mTech('advanced_assembly'), give: { steel: 30 } },
  ] },
  { name: 'Oro negro', icon: '🛢️', intro: 'El petróleo abre la puerta a la química: plástico, silicio y ciencia azul.', prize: '🥷 Traje Sombra y Nave Furtiva', missions: [
    { id: 'petroleo', name: 'Investigá Petróleo', ...mTech('oil'), give: { steel: 30 } },
    { id: 'bomba', name: 'Poné una bomba de petróleo', ...mHas('pumpjack'), give: { circuit: 40 } },
    { id: 'plastico', name: 'Producí 50 de plástico', ...mMade('plastic', 50), give: { plastic: 25 } },
    { id: 'silicio', name: 'Investigá Electrónica avanzada', ...mTech('silicon'), give: { circuit: 50 } },
    { id: 'azul', name: 'Producí 30 packs de ciencia azul', ...mMade('sci_blue', 30), give: { sci_blue: 10 } },
  ] },
  { name: 'Mentes de silicio', icon: '🧠', intro: 'Módulos, robots y materiales livianos: todo lo que hace falta para volar.', prize: '🐉 Mascota Dragoncito', missions: [
    { id: 'modulos', name: 'Poné un módulo en una máquina', test: () => S.entities.some((e) => e.modules && e.modules.length), give: { circuit: 60 } },
    { id: 'baterias', name: 'Investigá Baterías', ...mTech('batteries'), give: { plastic: 40 } },
    { id: 'titanio', name: 'Investigá Metalurgia de titanio', ...mTech('titanium'), give: { steel: 60 } },
    { id: 'control', name: 'Investigá Unidades de control', ...mTech('control_units'), give: { processor: 10 } },
    { id: 'violeta', name: 'Investigá Ciencia espacial', ...mTech('space_science'), give: { processor: 20 } },
  ] },
  { name: 'Volver al espacio', icon: '🚀', intro: 'La nave se arma pieza por pieza. Mirá para arriba.', prize: '🐧 Mascota Pingüino espacial', missions: [
    { id: 'coheteria', name: 'Investigá Cohetería', ...mTech('rocketry'), give: { steel: 80 } },
    { id: 'astillero', name: 'Construí el Astillero', test: () => stageOf() >= 2 || countOf('shipyard') > 0, give: { plastic: 60 } },
    { id: 'mitad', name: 'Armá la mitad de la nave', test: () => stageOf() >= 2 || (S.launched || 0) > 0 || shipProgress().frac >= 0.5, prog: () => [Math.floor(shipProgress().frac * 100), 50], give: { processor: 25 } },
    { id: 'despegue', name: '¡Despegá!', test: () => (S.launched || 0) >= 1 || stageOf() >= 2, give: { circuit: 200 } },
  ] },
  { name: 'Un planeta que respira', icon: '🌱', intro: 'Desde la órbita se ve todo lo que ensuciaste. Es hora de devolverle el aire a este lugar.', prize: '✨ Colores «Plata» y «Cósmico» para tu mascota', missions: [
    { id: 'purificar', name: 'Investigá Purificación del aire', ...mTech('air_purification'), give: { steel: 100 } },
    { id: 'purificadores', name: 'Tené 5 purificadores', ...mHas('purifier', 5), give: { plastic: 80 } },
    { id: 'nidos', name: 'Dejá el mapa sin nidos', test: () => stageOf() >= 3 || (stageOf() === 2 && countOf('nest') === 0), give: { processor: 30 } },
    { id: 'limpio', name: 'Aire limpio durante 5 minutos', test: () => stageOf() >= 3, prog: () => [Math.min(CLEAN_TIME, S.cleanTime || 0), CLEAN_TIME], give: { circuit: 200 } },
  ] },
  { name: 'Trescientas doce luces', icon: '🛰️', intro: 'Arriba duermen 312 personas. Ya hay aire, comida y techo: es hora de que bajen.', prize: '🧑‍🚀 Traje Tripulación', missions: [
    { id: 'plaza', name: 'Construí la Plaza de aterrizaje', test: () => despTandas() > 0 || countOf('pista') > 0, give: { steel: 100 } },
    { id: 'bajan1', name: 'Que bajen las primeras 52 personas', test: () => despTandas() >= 1, give: { plastic: 100 } },
    { id: 'bajan3', name: 'Llegá a 156 personas despiertas', test: () => despTandas() >= 3, prog: () => [despTandas() * TANDA, 3 * TANDA], give: { gear: 150 } },
    { id: 'bajan6', name: 'Despertá a las 312', test: () => allAwake(), prog: () => [despTandas() * TANDA, DURMIENTES], give: { processor: 40 } },
  ] },
  { name: 'Más allá de las estrellas', icon: '🌌', intro: 'El Arca espera. El último viaje se construye entre dos mundos.', prize: '👑 Traje Dorado y Nave De lujo', missions: [
    { id: 'superc', name: 'Investigá Superconductores', ...mTech('superconductors'), give: { processor: 40 } },
    { id: 'dique', name: 'Construí el Dique estelar', test: () => stageOf() >= 4 || countOf('starport') > 0, give: { steel: 200 } },
    { id: 'pedidos3', name: 'Entregá 3 pedidos del Arca', ...mOrders(3), give: { processor: 50 } },
    { id: 'pedidos6', name: 'Entregá 6 pedidos del Arca', ...mOrders(6), give: { processor: 80 } },
    { id: 'arca', name: 'Despedí al Arca', test: () => stageOf() >= 4, give: {} },
  ] },
];

// Quién lleva la cuenta: tu partida; en el mundo de otro, el anfitrión (acá solo se mira)
const misOwner = () => !(typeof NET !== 'undefined' && NET.on && NET.role !== 'host');
const misDone = (m) => (S.mis && S.mis[m.id] !== undefined) || (!misOwner() && m.test());
const chapterDone = (c) => c.missions.every(misDone);
function chapterIdx() { const i = CHAPTERS.findIndex((c) => !chapterDone(c)); return i < 0 ? CHAPTERS.length : i; }

// --------------------------- Premios de los capítulos ---------------------------
// Quedan ganados en este dispositivo, para todas tus partidas

const CAP_KEY = 'arca-capitulos';
let capsWon = 0;
try {
  capsWon = +localStorage.getItem(CAP_KEY) || 0;
  // Antes había 9 capítulos: el del Arca pasó a ser el 10 y nadie pierde sus premios
  if (!localStorage.getItem(CAP_KEY + '-v')) { if (capsWon === 9) localStorage.setItem(CAP_KEY, String(capsWon = 10)); localStorage.setItem(CAP_KEY + '-v', '2'); }
} catch (_) { /* nada */ }
const chapterWon = (n) => capsWon >= n;
function winChapter(n) {
  if (n <= capsWon) return;
  capsWon = n;
  try { localStorage.setItem(CAP_KEY, String(n)); } catch (_) { /* nada */ }
}

// --------------------------- Control ---------------------------

function checkMissions() {
  if (!S || (typeof SERVER !== 'undefined' && SERVER.on) || (typeof NET !== 'undefined' && (NET.busy || NET.loading)) || (S.surface && S.surface !== 'earth')) return;
  if (misOwner()) {
    // Partida de antes de las misiones: lo que ya hiciste cuenta, sin avisos ni envíos atrasados
    const old = !S.mis;
    if (old) S.mis = {};
    const cap = chapterIdx();
    for (const c of CHAPTERS) for (const m of c.missions) {
      if (S.mis[m.id] !== undefined || !m.test()) continue;
      S.mis[m.id] = Math.round(S.playTime);
      if (!old) rewardMission(m);
    }
    const now = chapterIdx();
    if (now > cap && !old) for (let i = cap; i < now; i++) celebrateChapter(i);
  }
  winChapter(chapterIdx());
  if (!$('misiones').hidden) renderMissions();
}

function rewardMission(m) {
  const before = { ...S.inv };
  for (const k in m.give) add(S.inv, k, m.give[k]);
  if (typeof netInvDelta === 'function') netInvDelta(before);
  const items = Object.entries(m.give).map(([k, n]) => `${itemImg(k, 'ico-s')} ${n}`).join(' ');
  toast(`✅ <b>${m.name}</b>${items ? `<br><span class="small">La Nave recibió ${items}</span>` : ''}`);
  sfx('mission');
}

function celebrateChapter(i) {
  cheerFx(true);
  const c = CHAPTERS[i], next = CHAPTERS[i + 1];
  banner(`Capítulo ${i + 1} completo`, `${c.icon} ${c.name}`, `<div>Ganaste: <b>${c.prize}</b></div>` + (next ? `<div class="muted small">Sigue: ${next.icon} ${next.name}</div>` : ''), 'chapter');
}

// --------------------------- Cartel grande ---------------------------
// Para lo importante: capítulos, eras e investigaciones. Si hay varios, esperan su turno.

const bannerQueue = [];
let bannerOn = false, bannerTimer = 0;
function banner(kicker, title, body = '', sound = 'research') {
  if (typeof SERVER !== 'undefined' && SERVER.on) return;
  bannerQueue.push({ kicker, title, body, sound });
  if (bannerQueue.length > 8) bannerQueue.splice(1, 1);
  if (!bannerOn) nextBanner();
}
function nextBanner() {
  clearTimeout(bannerTimer);
  const b = bannerQueue.shift(), el = $('banner');
  bannerOn = !!b;
  el.hidden = !b;
  if (!b) return;
  el.innerHTML = `<div class="kicker">${b.kicker}</div><div class="big">${b.title}</div>${b.body}<button type="button" class="primary seguir">Continuar</button>`;
  el.querySelector('.seguir').addEventListener('click', nextBanner);
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  sfx(b.sound);
  // Se queda hasta que toques Continuar. Pasado el tutorial, las investigaciones se van solas después de un buen rato
  if (b.sound === 'research' && chapterIdx() > 1) bannerTimer = setTimeout(nextBanner, 10000);
}

// Lo que se desbloquea con una investigación, en íconos
function techUnlocks(id) {
  const b = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].tech === id).map((k) => `<span class="unl"><img class="ico-s" src="${buildingIcon(k)}" alt=""> ${BUILDINGS[k].name}</span>`);
  const r = RECIPE_ORDER.filter((k) => RECIPES[k].tech === id && !BUILDINGS[RECIPES[k].out]).map((k) => `<span class="unl">${itemImg(RECIPES[k].out, 'ico-s')} ${ITEMS[RECIPES[k].out].name}</span>`);
  return [...new Set([...b, ...r])].slice(0, 6).join('');
}

function celebrateTech(id, name, eraBefore) {
  const era = eraIndex();
  const u = TECHS[id].infinite ? '' : techUnlocks(id);
  banner('Investigación terminada', `🔬 ${name}`, u ? `<div class="unls">${u}</div>` : `<div class="muted small">${TECHS[id].desc || ''}</div>`);
  if (era > eraBefore) banner('Empieza una nueva era', `✨ ${ERAS[era].name}`, '', 'chapter');
}

// --------------------------- Pantallas ---------------------------

function missionRow(m, small) {
  const ok = misDone(m), p = !ok && m.prog ? m.prog() : null;
  const pct = p ? Math.max(0, Math.min(100, 100 * p[0] / p[1])) : 0;
  const give = !small && !ok ? Object.entries(m.give).map(([k, n]) => `${itemImg(k, 'ico-s')} ${n}`).join(' ') : '';
  return `<div class="mis${ok ? ' done' : ''}"><span class="mis-tick">${ok ? '✓' : ''}</span><div class="grow"><div>${m.name}${p ? ` <span class="muted small">${fmt(Math.min(p[0], p[1]))} / ${fmt(p[1])}</span>` : ''}</div>${p ? `<div class="bar"><div style="width:${pct.toFixed(0)}%"></div></div>` : ''}</div>${give ? `<span class="mis-give small">${give}</span>` : ''}</div>`;
}

// Resumen del capítulo en el panel lateral
let trackerHtml = '';
function updateTracker() {
  const i = chapterIdx(), c = CHAPTERS[i];
  let h = '<h2>Misiones</h2><p class="ok">🌌 Completaste todos los capítulos.</p>';
  if (c) {
    const left = c.missions.filter((m) => !misDone(m));
    h = `<h2>Capítulo ${i + 1}: ${c.name}</h2>` + left.slice(0, 3).map((m) => missionRow(m, true)).join('') +
      `<button type="button" class="small-btn" data-misiones="1">Ver misiones (${c.missions.length - left.length} de ${c.missions.length})</button>`;
  }
  if (h !== trackerHtml) { trackerHtml = h; $('tracker').innerHTML = h; }
}

let missionsHtml = '';
function renderMissions(force) {
  const cur = chapterIdx(), st = Math.min(3, stageOf());
  let h = `<div class="stages">${STAGES.map((s, i) => `<div class="stage${i + 1 < stageOf() ? ' done' : i + 1 === st ? ' on' : ''}"><span>${s.icon}</span><b>${s.name}</b></div>`).join('')}</div>`;
  CHAPTERS.forEach((c, i) => {
    const n = c.missions.filter(misDone).length, open = i === cur;
    h += `<details class="cap${n === c.missions.length ? ' done' : ''}${open ? ' on' : ''}"${open ? ' open' : ''}><summary><span class="cap-ico">${c.icon}</span><span class="grow"><b>${i + 1}. ${c.name}</b><span class="bar"><span style="width:${100 * n / c.missions.length}%"></span></span></span><span class="small muted">${n}/${c.missions.length}</span></summary>
      <p class="muted small">${c.intro}</p>${c.missions.map((m) => missionRow(m)).join('')}<p class="small cap-prize">🎁 Al completarlo: <b>${c.prize}</b></p></details>`;
  });
  h = perksHtml() + finalesHtml() + h;
  if (!force && h === missionsHtml) return;
  // Al refrescar se respeta lo que la persona abrió o cerró
  const box = $('misiones-body'), was = force ? null : [...box.querySelectorAll('details')].map((d) => d.open);
  missionsHtml = h;
  box.innerHTML = h;
  if (was && was.length) box.querySelectorAll('details').forEach((d, i) => { d.open = was[i]; });
}

function initMissions() {
  document.addEventListener('click', (ev) => { if (ev.target.closest('[data-misiones]')) openModal('misiones'); });
  $('ship-mini').addEventListener('click', () => openModal('misiones'));
  $('btn-misiones').addEventListener('click', () => openModal('misiones'));
  setInterval(checkMissions, 1500);
}
