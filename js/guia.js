'use strict';
// =====================================================================
//  Guía: la flecha que marca a dónde ir, los controles que aparecen a
//  medida que hacen falta y la voz de la Nave, que comenta lo que pasa.
// =====================================================================

// --------------------------- A dónde ir ---------------------------
// { x, y, name } marca un lugar del mapa; { tool } marca un botón de construir; { el } marca otro botón

let guide = null, guideAt = 0;
function nearestOre(ore, max = 60) {
  const p = S.player, px = Math.floor(p.x), py = Math.floor(p.y);
  let best = null, bd = 1e9;
  for (let r = 1; r <= max && r * r <= bd; r++) for (let k = -r; k <= r; k++) for (const [dx, dy] of [[k, -r], [k, r], [-r, k], [r, k]]) {
    const d = dx * dx + dy * dy, x = wrapX(px + dx), y = wrapY(py + dy);
    if (d < bd && oreAt(x, y) === ore && !at(x, y) && tileExplored(x, y)) { bd = d; best = { x, y }; }
  }
  return best;
}
function guideNow() {
  if (!OPT.guia || !playerOn() || S.player.vehicle || (S.surface && S.surface !== 'earth') || chapterIdx() > 1) return null;
  const pv = (k) => (S.pinv[k] || 0) + (nearStorage() ? S.inv[k] || 0 : 0), ofType = (...t) => S.entities.find((e) => t.includes(e.type));
  const ore = (k) => { const o = nearestOre(k); return o && { x: o.x + 0.5, y: o.y + 0.5, name: ITEMS[k].name }; };
  const spot = (e, name) => { const h = sizeOf(e.type) / 2; return { x: e.x + h, y: e.y + h, h, name: name || BUILDINGS[e.type].name }; };
  const furnace = ofType('furnace', 'steelfurnace', 'efurnace'), miner = ofType('miner', 'eminer');
  if (!furnace) return pv('stone') < 5 ? ore('stone') : { tool: 'furnace' };
  if (!miner) {
    if (canAfford(BUILDINGS.miner.cost)) return { tool: 'miner' };
    if (furnace.outCount > 0 && furnace.outCount + pv('iron_plate') >= 5) return spot(furnace, 'Recogé las placas');
    if (pv('iron_plate') + pv('gear') * 2 < 9) {
      if (pv('iron_ore') < 4 && !furnace.inType) return ore('iron_ore');
      if (pv('coal') < 1 && !furnace.fuel && !(furnace.burn > 0)) return ore('coal');
      return spot(furnace, furnace.inType && (furnace.fuel || furnace.burn > 0) ? 'Fundiendo' : 'Cargá el horno');
    }
    if (pv('stone') < 5) return ore('stone');
    return { el: 'btn-side', name: 'Fabricá engranajes' };
  }
  const dry = S.entities.find((e) => e.type === 'miner' && !e.fuel && e.burn <= 0 && !e.depleted);
  if (dry) return pv('coal') < 1 ? ore('coal') : spot(dry, 'Cargale carbón');
  if ((S.delivered.iron_plate || 0) < 5) return { tool: 'belt' };
  if (!hasOreMiner('copper_ore')) return ore('copper_ore');
  if (!ofType('generator', 'steam_engine', 'solar')) return { tool: 'generator' };
  if (!ofType('assembler', 'assembler2', 'assembler3')) return { tool: 'assembler' };
  if (!ofType('lab')) return { tool: 'lab' };
  if (!S.research.current && nextTech()) return { el: 'btn-research' };
  return null;
}
const hasOreMiner = (ore) => S.entities.some((e) => (e.type === 'miner' || e.type === 'eminer') && oreAt(e.x, e.y) === ore);

function tickGuide() {
  if (performance.now() - guideAt < 700) return;
  guideAt = performance.now();
  guide = TITLE.on || INTRO.on ? null : guideNow();
  const cat = guide && guide.tool && BUILDINGS[guide.tool].cat, mark = (b, on) => b && b.classList.toggle('guia', !!on);
  for (const id in toolButtons) mark(toolButtons[id], guide && guide.tool === id && tool !== id);
  for (const c in catButtons) mark(catButtons[c].b, cat && tool !== guide.tool && (c === cat || c === '*'));
  for (const id of ['btn-side', 'btn-research']) mark($(id), guide && guide.el === id);
  hudSteps();
}
// Una flecha que rebota encima del lugar
function drawGuide(g) {
  if (!guide || guide.x === undefined) return;
  const x = guide.x * TILE, y = (guide.y - (guide.h || 0.5)) * TILE, s = 1 / Math.min(1.2, view.zoom), b = Math.abs(Math.sin(time * 3.2)) * 7 * s;
  g.save();
  g.strokeStyle = 'rgba(255,122,77,0.9)'; g.lineWidth = 2.5 * s;
  const q = time * 0.9 % 1, r = ((guide.h || 0.5) * TILE + 4) * (1 + q * 0.5);
  g.globalAlpha = 1 - q; g.beginPath(); g.ellipse(x, guide.y * TILE, r, r * 0.8, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  g.translate(x, y - 8 * s - b); g.scale(s, s);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-11, -13); g.lineTo(-4.5, -13); g.lineTo(-4.5, -25); g.lineTo(4.5, -25); g.lineTo(4.5, -13); g.lineTo(11, -13); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#1d2a2c'; g.stroke(); g.fillStyle = '#ff7a4d'; g.fill();
  g.font = '700 12px Punto, Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.lineWidth = 4; g.strokeText(guide.name, 0, -32); g.fillStyle = '#efeee6'; g.fillText(guide.name, 0, -32);
  g.restore();
}

// --------------------------- Los controles, de a poco ---------------------------
// Al principio solo lo que sirve para el primer paso. Cada cosa aparece cuando ya tiene sentido.
// Depende de la partida: en una avanzada está todo desde el arranque.

const HUD_STEPS = {
  construir: () => S.entities.length > 2 && S.entities.some((e) => BUILDINGS[e.type] && e.type !== 'hub' && e.type !== 'woodchest' && e.type !== 'worm'),
  copiar: () => S.entities.filter((e) => BUILDINGS[e.type] && !isEnemyB(e)).length > 9,
  investigar: () => Object.keys(S.techs).length > 0 || !!S.research.current || S.entities.some((e) => e.type === 'miner' || e.type === 'eminer'),
  peligro: () => S.playTime > 900 || S.evo > 0.004 || (S.kills || 0) > 0 || !!lastAttack,
  humo: () => S.playTime > 900 || S.entities.some((e) => e.type === 'miner'),
  velocidad: () => chapterIdx() > 0,
};
const hudOn = {};
function hudSteps() {
  const c = document.body.classList, other = hudOn.seed !== S.seed;   // otra partida: se acomoda sin animar
  for (const k in HUD_STEPS) {
    if (hudOn[k] && !other) continue;
    const on = !playerOn() || HUD_STEPS[k]();
    if (on && !other) { c.add('nace-' + k); setTimeout(() => c.remove('nace-' + k), 1200); }
    hudOn[k] = on; c.toggle('sin-' + k, !on);
  }
  hudOn.seed = S.seed;
}

// --------------------------- La voz de la Nave ---------------------------
// La computadora de la Esperanza. Cada frase se dice una sola vez por partida (S.radio).
// [id, cuándo, cara, texto]; {perro} es el nombre de tu mascota

const has1 = (...t) => S.entities.some((e) => t.includes(e.type));
const cap = (n) => () => chapterIdx() >= n;
const RADIO = [
  ['hola', () => S.playTime < 60, 'ok', '¿Me escuchás? Soy la Esperanza, tu nave. O lo que queda de mí. {perro} te estuvo cuidando todo este rato.'],
  ['piedra', () => S.playTime > 9 && S.playTime < 400 && !has1('furnace'), 'ok', 'Tengo planos para fabricar casi cualquier cosa. Lo que no tengo son manos. Empecemos por unas piedras: te marqué dónde.'],
  ['horno', () => has1('furnace'), 'feliz', 'Un horno. Hace seis mil años que tu especie los usa y siguen funcionando. Echale hierro y carbón.'],
  ['taladro', () => has1('miner', 'eminer'), 'feliz', 'Eso que suena es tu primer empleado. No se queja, pero come carbón.'],
  ['placa', () => (S.delivered.iron_plate || 0) > 0, 'feliz', 'Llegó hierro a mi bodega sin que nadie lo cargara. Así empezaron todas las fábricas que conozco.'],
  ['noche', () => S.day <= 2 && darkness() > 0.5 && S.playTime > 60, 'ok', 'Se hizo de noche. Prendé la linterna y no te alejes mucho. Yo dejo una luz encendida.'],
  ['cap1', cap(1), 'feliz', 'Me volvió la mitad de la memoria. Me acordé de la electricidad y de un chiste muy malo sobre un tornillo.'],
  ['luz', () => has1('generator', 'steam_engine', 'solar'), 'ok', 'Corriente. Hacía días que no veía un cable con algo adentro.'],
  ['humo', () => !S.peaceful && has1('generator', 'boiler') && S.playTime > 900, 'mal', 'Los sensores marcan humo en el aire. Hay nidos cerca y no les gusta nada. Conviene ir pensando en defensas.'],
  ['ataque', () => !!lastAttack, 'mal', '¡Nos atacan! Torretas con munición y muros. Y vos, detrás de los muros.'],
  ['ciencia', () => Object.keys(S.techs).length > 0, 'feliz', 'Primera investigación terminada. Guardé los resultados en tres lugares distintos, por si volvemos a caernos.'],
  ['cap2', cap(2), 'ok', 'Recuperé la lista de pasajeros. Trescientas doce cápsulas se soltaron antes del golpe. Siguen en órbita y siguen dormidos.'],
  ['nivel', () => S.player && S.player.lvl >= 3, 'ok', 'Estás más fuerte que cuando caímos. En el árbol de habilidades podés elegir hacia dónde seguir.'],
  ['kill', () => (S.kills || 0) >= 1, 'ok', 'Eso tenía muchas patas. Anoto: evitar.'],
  ['cap3', cap(3), 'feliz', 'Desde afuera esto ya no parece un accidente. Parece un pueblo.'],
  ['muerte', () => (S.markers || []).some((m) => String(m.id).startsWith('mdeath_')), 'mal', 'Te traje de vuelta. Lo voy a hacer siempre, pero me gusta más cuando no hace falta.'],
  ['cap4', cap(4), 'ok', 'Capté una señal. Una cápsula respondió desde arriba. Una sola palabra: «esperamos».'],
  ['petroleo', () => has1('pumpjack'), 'ok', 'Petróleo. Antes de caer, en casa lo habíamos dejado de usar. Vamos a usarlo poco y a limpiar después. Prometido.'],
  ['cap5', cap(5), 'ok', 'Con estos chips puedo pensar más rápido. Ya sé por qué nos caímos: no fue una piedra. Fue un pedazo de otra nave.'],
  ['tren', () => (S.trains || []).length > 0, 'feliz', 'Un tren. {perro} no lo va a dejar pasar sin ladrarle.'],
  ['robots', () => has1('roboport'), 'feliz', 'Ahora tengo manos. Muchas, y vuelan. Gracias.'],
  ['cap6', cap(6), 'ok', 'Los planos de la nave nueva están listos. Le dejé un asiento de más, chico, para {perro}.'],
  ['espacio', () => (S.launched || 0) > 0, 'feliz', 'Lo lograste. Desde acá arriba se ven las trescientas doce luces. Están todas.'],
  ['cap7', cap(7), 'mal', 'Pueden bajar, pero no a un planeta con este aire. Antes de despertarlos hay que limpiarlo.'],
  ['luna', () => S.surface === 'moon', 'ok', 'La Luna. Sin viento y sin bichos. La señal tarda un segundo en llegar, así que no te apures.'],
  ['vulcano', () => S.surface === 'vulcan', 'mal', 'Vulcano. Todo lo que ves naranja quema. Lo que no ves naranja, también.'],
  ['cap8', cap(8), 'feliz', 'El aire está limpio. Abrí las primeras cápsulas. Preguntaron quién construyó todo esto y les dije tu nombre.'],
  ['cap9', cap(9), 'feliz', 'El Arca salió. Los llevás a todos. Yo me quedo a cuidar la luz, por si alguien más se cae.'],
];
const radio = { queue: [], on: null, n: 0, t: 0, wait: 0 };

// En partidas de antes, lo que ya pasó no se comenta
function radioSeed() {
  S.radio = {};
  if (S.playTime <= 90) return;
  for (const [id, test] of RADIO) if (test()) S.radio[id] = 1;
  S.radio.hola = S.radio.piedra = S.radio.noche = 1;
}
function radioClear() { radio.queue.length = 0; radio.on = null; $('radio').hidden = true; }
function radioCheck() {
  if (!OPT.voz || TITLE.on || INTRO.on || !S || !playerOn() || SERVER.on || (NET.on && !netInMyWorld()) || radio.queue.length > 1) return;
  if (!S.radio) radioSeed();
  for (const r of RADIO) {
    if (S.radio[r[0]] || !r[1]()) continue;
    S.radio[r[0]] = 1;
    radio.queue.push(r);
    break;
  }
}
const FACES = { ok: '<rect x="13" y="17" width="5" height="9"/><rect x="30" y="17" width="5" height="9"/><rect x="18" y="32" width="12" height="3"/>', feliz: '<path d="M11 24q4-8 8 0" /><path d="M29 24q4-8 8 0"/><path d="M16 30q8 8 16 0"/>', mal: '<path d="M11 17l8 4M37 17l-8 4"/><rect x="13" y="22" width="5" height="5"/><rect x="30" y="22" width="5" height="5"/><path d="M17 36q7-6 14 0"/>' };
function radioTick(dt) {
  const el = $('radio');
  if (!S.player) { if (radio.on || radio.queue.length) radioClear(); return; }
  if (!radio.on) {
    radio.wait -= dt;
    if (!radio.queue.length || radio.wait > 0 || bannerOn || anyModalOpen()) return;
    const [, , face, text] = radio.queue.shift();
    radio.on = text.replaceAll('{perro}', (S.player.pet && S.player.pet.name) || 'Firulais'); radio.n = 0; radio.t = 0;
    $('radio-face').innerHTML = `<svg viewBox="0 0 48 48" class="cara ${face}">${FACES[face]}</svg>`;
    $('radio-text').textContent = '';
    el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    return;
  }
  radio.t += dt;
  const n = Math.min(radio.on.length, Math.floor(radio.t * 42));
  if (n > radio.n) {
    radio.n = n; $('radio-text').textContent = radio.on.slice(0, n);
    if (n % 3 === 0 && audio.ctx && !audio.settings.muted && audio.ctx.state === 'running') { audio.out = audio.sfxGain; tone(560 + (radio.on.charCodeAt(n - 1) % 7) * 34, 0.035, { type: 'square', vol: 0.012 }); }
  }
  if (radio.t > radio.on.length / 42 + 3.5 + radio.on.length / 26) radioNext();
}
function radioNext() { radio.on = null; radio.wait = 1.2; $('radio').hidden = true; }

function initGuide() {
  $('radio').addEventListener('click', () => { if (!radio.on) return; if (radio.n < radio.on.length) { radio.t = Math.max(radio.t, radio.on.length / 42); } else radioNext(); });
  setInterval(radioCheck, 1000);
}
