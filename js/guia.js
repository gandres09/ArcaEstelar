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
// La casilla a la que apunta una máquina
function frontCell(e) {
  const [dx, dy] = DIRS[e.dir], s = sizeOf(e.type), m = Math.floor(s / 2);
  return { x: wrapX(dx > 0 ? e.x + s : dx < 0 ? e.x - 1 : e.x + m), y: wrapY(dy > 0 ? e.y + s : dy < 0 ? e.y - 1 : e.y + m) };
}
// Hasta dónde llega una cinta siguiéndola: la primera casilla que ya no es cinta
function beltEnd(x, y) {
  for (let i = 0; i < 400; i++) {
    const b = at(x, y);
    if (!b || !['belt', 'underground'].includes(kindOf(b.type))) return { x, y, e: b, n: i };
    const [dx, dy] = DIRS[b.dir], jump = b.type === 'underground' && b.mode === 'in' && b._dist ? b._dist : 1;
    x = wrapX(x + dx * jump); y = wrapY(y + dy * jump);
  }
  return { x, y, e: null, n: 400 };
}
const buildable = (x, y) => !at(x, y) && !oreAt(x, y) && !treeAt(x, y) && !cliffAt(x, y) && walkable(x, y);
// Un lugar libre cerca de un punto, dejando aire alrededor
function freeNear(x, y) {
  for (let r = 2; r < 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
    if (Math.max(Math.abs(dx), Math.abs(dy)) === r && buildable(wrapX(x + dx), wrapY(y + dy))) return { x: wrapX(x + dx), y: wrapY(y + dy) };
  return null;
}
// Un mineral en el borde del yacimiento con lugar adelante para el horno y la cinta
function minerSpot(ore) {
  const near = nearestOre(ore);
  if (!near) return null;
  const [dx, dy] = DIRS[toolDir];
  let best = null, bd = 1e9;
  for (let oy = -9; oy <= 9; oy++) for (let ox = -9; ox <= 9; ox++) {
    const x = wrapX(near.x + ox), y = wrapY(near.y + oy), d = ox * ox + oy * oy;
    if (d < bd && oreAt(x, y) === ore && !at(x, y) && [1, 2, 3].every((i) => buildable(wrapX(x + dx * i), wrapY(y + dy * i)))) { bd = d; best = { x, y }; }
  }
  return best || near;
}
// Una casilla libre al lado de otra, a no más de tanta distancia y sin tapar cintas
function cellBy(x, y, near, clear = 0) {
  for (let r = 1; r <= near; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const cx = wrapX(x + dx), cy = wrapY(y + dy);
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !buildable(cx, cy)) continue;
    let free = 0;
    for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) if (buildable(wrapX(cx + kx), wrapY(cy + ky))) free++;
    if (free > clear) return { x: cx, y: cy };
  }
  return null;
}
// Un claro de 5 por 5 cerca de la Nave, donde entran el generador, el poste y las primeras máquinas
function powerSite() {
  const c = shipCenter(), hx = Math.floor(c.x), hy = Math.floor(c.y);
  for (const need of [25, 18, 9]) for (let r = 5; r < 15; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !buildable(wrapX(hx + dx), wrapY(hy + dy))) continue;
    let free = 0;
    for (let ky = -2; ky <= 2; ky++) for (let kx = -2; kx <= 2; kx++) if (buildable(wrapX(hx + dx + kx), wrapY(hy + dy + ky))) free++;
    if (free >= need) return { x: wrapX(hx + dx), y: wrapY(hy + dy) };
  }
  return null;
}
// La primera vez que elegís lo que pide la guía, la flecha ya sale mirando hacia la Nave
let guideTurned = '';
function aimAtShip(type, x, y) {
  const key = S.seed + type + S.entities.length;
  if (tool !== type || guideTurned === key) return;
  guideTurned = key;
  const c = shipCenter(), dx = wdx(c.x - x), dy = wdy(c.y - y);
  toolDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
}

// Después de los dos primeros capítulos ya no hay paso a paso: cada misión se explica una vez, con Continuar.
// Para volver a leerla está en Misiones.
function missionCard() {
  const m = missionNow();
  if (!m || !m.how) return null;
  const s = { leer: true, text: m.how };
  return (S.leido || {})[stepKey(s)] ? null : s;
}
const openBuild = () => (catButtons['*'] ? 'Tocá <b>Construir</b> y elegí' : 'Elegí abajo');
function guideNow() {
  const need = guideHunger();
  if (need) return need;
  if (!playerOn() || S.player.vehicle || (S.surface && S.surface !== 'earth')) return null;
  if (chapterIdx() > 1) return missionCard();
  const have = (k) => Math.floor(avail(k)), all = (...t) => S.entities.filter((e) => t.includes(e.type));
  const dig = (k, n, goal, text) => { const o = nearestOre(k); return { ...(o && { x: o.x + 0.5, y: o.y + 0.5 }), name: goal ? `${ITEMS[k].name} ${n} de ${goal}` : ITEMS[k].name, text }; };
  const spot = (e, name, text, load) => { const h = sizeOf(e.type) / 2; return { x: e.x + h, y: e.y + h, h, name, text, load: load ? e : null }; };
  // Marca el botón del edificio y, una vez elegido, el lugar donde va
  // Lejos de la señal de la Nave se construye con lo que llevás encima: si está guardado, primero hay que buscarlo
  const many = { iron_plate: 'placas de hierro', copper_plate: 'placas de cobre', gear: 'engranajes', stone: 'piedras' };
  const label = (k) => many[k] || ITEMS[k].name.toLowerCase();
  const count = (n, k) => `${n} ${n === 1 ? ITEMS[k].name.toLowerCase() : label(k)}`;
  const pocket = (k) => Math.floor(S.pinv[k] || 0), own = (k) => pocket(k) + Math.floor(S.inv[k] || 0);
  const put = (type, cell, name, text, count = 1) => {
    const cost = BUILDINGS[type].cost, miss = Object.keys(cost).filter((k) => pocket(k) < cost[k] * count);
    if (miss.length && cell && !near(cell.x, cell.y)) return fetch1(miss, text);
    return { tool: type, ...(tool === type && cell && { x: cell.x + 0.5, y: cell.y + 0.5, name }), text };
  };
  const furnaces = all('furnace', 'steelfurnace', 'efurnace'), miners = all('miner', 'eminer');
  const panel = (tab, sel) => (getComputedStyle($('side')).display === 'none' ? '#btn-side' : sideTab !== tab ? `[data-side="${tab}"]` : sel);
  const lit = (e) => e.fuel > 0 || e.burn > 0 || BUILDINGS[e.type].power;
  const near = (x, y) => signalNodes().some((n) => wdist(x, y, n.x, n.y) < n.r - 3);
  // Buscar algo que está guardado en la Nave, para usarlo lejos de ella
  const fetch1 = (ks, text) => {
    const what = ks.map(label).join(', '), c = shipCenter();
    if (nearStorage()) return { el: panel('nave', `#inventory [data-item="${ks[0]}"]`), carry: ks, text: `Llevá los materiales encima: abrí la solapa <b>Nave</b> y tocá ${what}. ${text}` };
    return { x: c.x, y: c.y, h: 1.5, name: 'Buscá los materiales', text: `Andá a la <b>Nave</b> a buscar ${what}. ${text}` };
  };
  const feed = (e, ks, name, text, none) => {
    if (ks.some((k) => pocket(k) > 0) || (near(e.x, e.y) && ks.some((k) => own(k) > 0))) return spot(e, name, text, true);
    const k = ks.find((q) => own(q) > 0);
    return k ? fetch1([k], text) : none();
  };
  const FIRE = ['coal', 'wood'];
  // Combustible: si ya se junta en un cofre, se saca de ahí; si no, se pica
  const coalStep = (goal, why) => {
    const box = S.entities.find((e) => e.store && (e.store.coal || 0) >= 5 && wdist(S.player.x, S.player.y, e.x, e.y) < 60);
    if (box) return { ...spot(box, 'Sacá carbón de acá', `${why} En el <b>cofre</b> del taladro de carbón ya hay ${Math.floor(box.store.coal)}: tocalo y después tocá el carbón.`), box };
    return dig('coal', have('coal'), goal, `${why} Tocá el <b>carbón</b> (las piedras negras) y juntá ${goal}. La madera de los árboles también sirve.`);
  };

  // ---- Antes del primer taladro: todo a mano ----
  if (!miners.length) {
    const stone = have('stone'), wantStone = furnaces.length ? 5 : 15;
    if (stone < wantStone) return dig('stone', stone, wantStone, furnaces.length
      ? `Para el taladro te faltan piedras: juntá 5. Tenés ${stone}.` : `Tocá la <b>piedra</b> que marca la flecha. Con 15 te alcanza para el taladro y dos hornos. Tenés ${stone}.`);
    if (!furnaces.length) {
      const o = nearestOre('iron_ore');
      return put('furnace', o && freeNear(o.x, o.y), 'Poné el horno por acá', `${openBuild()} el <b>Horno de piedra</b>. Ponelo cerca del hierro, así caminás menos.`);
    }
    const f = furnaces.slice().sort((a, b) => b.inCount + b.outCount - a.inCount - a.outCount)[0];
    const making = craftQueue().filter((q) => q.id === 'gear').length, gears = have('gear') + making, plates = have('iron_plate');
    const lack = 3 + 2 * Math.max(0, 3 - gears) - plates;   // placas que faltan para el taladro
    if (lack > 0) {
      const inside = (f.inType === 'iron_ore' ? f.inCount : 0) + (f.outType === 'iron_plate' ? f.outCount : 0), ore = have('iron_ore');
      if (inside + ore < lack) return dig('iron_ore', ore, lack - inside, `Ahora <b>mineral de hierro</b>, las piedras azuladas. Necesitás ${lack - inside} para las placas del taladro. Tenés ${ore}.`);
      if (!lit(f) && have('coal') < 8 && have('wood') < 8) return coalStep(8, 'El horno necesita fuego.');
      if (f.outType === 'iron_plate' && f.outCount >= lack) return spot(f, 'Recogé las placas', 'Las placas están listas. Tocá el horno y después <b>Recoger y cargar</b>.', true);
      if (inside < lack || !lit(f)) return spot(f, 'Cargá el horno', 'Tocá el horno y después <b>Recoger y cargar</b>: pone el mineral y el carbón que tengas encima.', true);
      return { espera: true, ...spot(f, `Fundiendo: ${f.outCount} de ${lack}`, `El horno está haciendo las placas: ${f.outCount} de ${lack}. Mientras tanto podés juntar más carbón, que el taladro también lo usa.`) };
    }
    if (have('gear') < 3) {
      const text = making ? `Fabricando engranajes: tenés ${have('gear')} de 3.` : 'El taladro lleva 3 <b>engranajes</b> y se hacen a mano: abrí la <b>Mochila</b> y tocá el engranaje en Fabricar.';
      if (gears >= 3) return { text };
      return { el: panel('mochila', '[data-craft="gear"]'), text };
    }
    aimAtShip('miner', S.player.x, S.player.y);
    return put('miner', minerSpot('iron_ore'), 'Poné el taladro acá', `${openBuild()} el <b>Taladro</b> y ponelo sobre el hierro. Saca mineral solo y lo tira hacia donde apunta su flecha.`);
  }

  // ---- La primera línea: taladro, horno, cinta y Nave ----
  const dry = miners.find((e) => !lit(e) && !e.depleted);
  if (dry) return feed(dry, FIRE, 'Cargale carbón', 'El taladro funciona con carbón. Tocalo y después <b>Cargar</b>.', () => coalStep(10, 'El taladro se quedó sin combustible.'));
  // Una línea completa de un mineral: qué falta para que la placa llegue sola a la Nave
  const line = (ore, first) => {
    const m = miners.find((e) => minerArea(e)[ore]);
    const c = beltEnd(frontCell(m).x, frontCell(m).y);
    if (!c.e) {
      aimAtShip('furnace', c.x, c.y);
      const text = first ? 'El taladro tira el mineral hacia adelante. Poné un <b>horno</b> justo donde apunta la flecha y se carga solo.' : 'Poné un <b>horno</b> adelante del taladro de cobre, igual que con el hierro.';
      return own('stone') < 5 ? dig('stone', own('stone'), 5, `${text} Lleva 5 piedras: tenés ${own('stone')}.`) : put('furnace', c, 'El horno va acá', `${text} ${openBuild()} el <b>Horno de piedra</b>.`);
    }
    const f = c.e;
    if (kindOf(f.type) !== 'furnace' && kindOf(f.type) !== 'efurnace') return null;
    if (!lit(f)) return feed(f, FIRE, 'Cargale carbón', 'El mineral ya entra solo. Falta el fuego: tocá el horno y después <b>Recoger y cargar</b>.', () => coalStep(10, 'A este horno le falta fuego.'));
    const out = frontCell(f), end = beltEnd(out.x, out.y), ship = shipCenter();
    if (end.e && end.e.type === 'hub') return { leer: first, text: 'La cinta ya llega a la <b>Nave</b>. Lo que entra ahí queda guardado y te sirve para construir. Mirá cómo viajan las placas.' };
    if (end.e) return spot(end.e, 'La cinta choca acá', 'La cinta se topa con algo antes de llegar. Desviala para que termine tocando la <b>Nave</b>.');
    const left = Math.max(1, Math.round(Math.abs(wdx(end.x + 0.5 - ship.x)) + Math.abs(wdy(end.y + 0.5 - ship.y)) - 1)), plates = own('iron_plate'), batch = Math.min(left, 8);
    if (plates < batch) return first
      ? spot(f, `Placas ${plates} de ${left}`, `Falta la cinta hasta la <b>Nave</b>: son unas ${left}, a una placa cada una. Tenés ${plates}. Recogé las que va haciendo el horno.`, f.outCount > 0)
      : { text: `Falta la cinta del cobre hasta la <b>Nave</b>: son unas ${left}, a una placa de hierro cada una. Tenés ${plates}.` };
    return put('belt', end, end.n ? 'Seguí la cinta desde acá' : 'La cinta empieza acá', `${openBuild()} la <b>Cinta</b> y arrastrala desde el horno hasta la <b>Nave</b>. Faltan unas ${left}.`, batch);
  };
  if ((S.delivered.iron_plate || 0) < 1) {
    if (!miners.some((e) => minerArea(e).iron_ore)) return put('miner', minerSpot('iron_ore'), 'Poné el taladro acá', `${openBuild()} el <b>Taladro</b> y ponelo sobre el hierro.`);
    const step = line('iron_ore', true);
    if (step) return step;
  }
  const fire = furnaces.find((e) => !lit(e) && e.inCount > 0);
  if (fire) return feed(fire, FIRE, 'Cargale carbón', 'Este horno se quedó sin fuego. Tocalo y después <b>Recoger y cargar</b>.', () => coalStep(10, 'Un horno se quedó sin fuego.'));

  // ---- Crecer: carbón, cobre y electricidad ----
  // Poner algo que cuesta: primero juntar lo que falta, después llevarlo encima, después ponerlo
  const next = (type, cell, name, text) => {
    const cost = BUILDINGS[type].cost, lack = Object.keys(cost).filter((k) => own(k) < cost[k]);
    if (lack.length) {
      const list = lack.map((k) => count(cost[k] - own(k), k)).join(', ');
      const falta = `Te falta${lack.length > 1 || cost[lack[0]] - own(lack[0]) > 1 ? 'n' : ''} ${list}`;
      if (lack.includes('stone')) return dig('stone', own('stone'), cost.stone, `${text} ${falta}.`);
      const gears = lack.includes('gear') ? cost.gear - own('gear') - craftQueue().filter((q) => q.id === 'gear').length : 0;
      if (lack.includes('gear') && own('iron_plate') >= (cost.iron_plate || 0) + 2 * gears) {
        if (gears <= 0) return { text: `${text} Se están fabricando los engranajes.` };
        if (have('iron_plate') < 2 * gears) { const c = shipCenter(); return { x: c.x, y: c.y, h: 1.5, name: 'Buscá las placas', text: `${text} ${falta}, y las placas para hacerlos están en la <b>Nave</b>.` }; }
        return { el: panel('mochila', '[data-craft="gear"]'), text: `${text} ${falta}: fabricalos en la <b>Mochila</b>.` };
      }
      return { text: `${text} ${falta}. Dejá que la línea trabaje un rato.` };
    }
    aimAtShip(type, S.player.x, S.player.y);
    return put(type, cell && cell(), name, text);
  };
  const drill = (ore, text) => next('miner', () => minerSpot(ore), 'Poné el taladro acá', text);
  const wooden = (goal, text) => {
    const o = nearestTree(Math.floor(S.player.x), Math.floor(S.player.y), 25);
    return { ...(o && { x: o.x + 0.5, y: o.y + 0.5 }), name: `Madera ${own('wood')} de ${goal}`, text: `${text} Tocá un <b>árbol</b> para sacar madera.` };
  };
  if (!miners.some((e) => minerArea(e).coal)) return drill('coal', 'Poné un <b>Taladro</b> sobre el <b>carbón</b> y te olvidás de picarlo a mano.');
  const pit = miners.find((e) => minerArea(e).coal), hole = pit && frontCell(pit);
  if (pit && !at(hole.x, hole.y) && (S.delivered.copper_plate || 0) < 1) {
    if (own('wood') < BUILDINGS.woodchest.cost.wood) return wooden(BUILDINGS.woodchest.cost.wood, 'Falta un <b>cofre</b> adelante del taladro de carbón, para que se junte ahí.');
    return put('woodchest', hole, 'El cofre va acá', 'Poné un <b>Cofre de madera</b> adelante del taladro de carbón: ahí se junta para cuando lo necesites. Más adelante, una cinta puede llevarlo a tus máquinas.');
  }
  if ((S.delivered.copper_plate || 0) < 1) {
    if (!miners.some((e) => minerArea(e).copper_ore)) return drill('copper_ore', 'Ahora lo mismo con el <b>cobre</b>, el mineral naranja: taladro, horno y cinta hasta la Nave.');
    const step = line('copper_ore', false);
    if (step) return step;
  }

  // ---- Electricidad: generador, poste, ensambladora y laboratorio, todo junto y cerca de la Nave ----
  const gens = all('generator', 'steam_engine', 'solar'), poles = S.entities.filter((e) => kindOf(e.type) === 'pole');
  if (!gens.length) return next('generator', () => powerSite(), 'El generador va acá', 'Es hora de la electricidad: poné un <b>Generador a carbón</b> cerca de la Nave.');
  const cold = gens.find((e) => e.type === 'generator' && !(e.fuel > 0 || e.energy > 0));
  if (cold && chapterIdx() < 2) return feed(cold, FIRE, 'Cargale carbón', 'El generador quema carbón para dar corriente. Tocalo y después <b>Cargar</b>.', () => coalStep(10, 'El generador necesita carbón.'));
  const g = gens[0];
  if (!poles.length) {
    const text = 'La corriente viaja por <b>postes</b>. Poné uno al lado del generador: alimenta todo lo que esté a 2 casillas.';
    return own('wood') < 1 ? wooden(1, text) : next('pole', () => cellBy(g.x, g.y, 1, 2), 'El poste va acá', text);
  }
  const byPole = () => { for (const p of poles) { const c = cellBy(p.x, p.y, poleSupply(p)); if (c) return c; } return null; };
  const asm = all('assembler', 'assembler2', 'assembler3');
  if (!asm.length) return next('assembler', byPole, 'La ensambladora va acá', 'Poné una <b>Ensambladora</b> cerca del poste: fabrica piezas sola, sin que uses las manos.');
  const idle = asm.find((e) => !e.recipe);
  if (idle && !all('lab').length) return spot(idle, 'Elegí qué fabrica', 'Tocá la <b>ensambladora</b> y elegí qué fabricar. Para empezar, <b>Engranaje</b>: con placas de hierro los hace sola.');
  const labs = all('lab');
  if (!labs.length) return next('lab', byPole, 'El laboratorio va acá', 'Poné un <b>Laboratorio</b> cerca del poste: con ciencia roja, descubre cosas nuevas.');
  if (!S.research.current && nextTech()) return { el: '#btn-research', text: `Abrí <b>Investigar</b> y elegí qué descubrir. Para empezar conviene <b>${TECHS[nextTech()].name}</b>.` };
  if (Object.keys(S.techs).length < 1 && !labs.some((e) => (e.packs.sci_red || 0) > 0)) {
    if (own('sci_red') > 0) return feed(labs[0], ['sci_red'], 'Cargale ciencia', 'El laboratorio trabaja con <b>ciencia roja</b>. Tocalo y después <b>Cargar</b>.');
    const text = 'El laboratorio se quedó sin <b>ciencia roja</b>. Fabricá unas cuantas en la <b>Mochila</b>: cada una lleva un engranaje y una placa de cobre.';
    if (craftQueue().some((q) => q.id === 'sci_red')) return { text: 'Se está fabricando la <b>ciencia roja</b>. Después llevala al laboratorio.' };
    if (have('copper_plate') < 1 || (have('gear') < 1 && have('iron_plate') < 2)) {
      if (own('copper_plate') < 1 || (own('gear') < 1 && own('iron_plate') < 2)) return { text: `${text} Faltan materiales: dejá que las líneas trabajen un rato.` };
      const c = shipCenter();
      return { x: c.x, y: c.y, h: 1.5, name: 'Buscá los materiales', text: `${text} Los materiales están en la <b>Nave</b>.` };
    }
    return have('gear') < 1 ? { el: panel('mochila', '[data-craft="gear"]'), text: `${text} Primero, los engranajes.` } : { el: panel('mochila', '[data-craft="sci_red"]'), text };
  }
  return null;
}
// La máquina que hay que tocar ahora: su botón de cargar se resalta
const guideFor = (e) => !!guide && guide.load === e;

let guideStep = null, guideMarks = [];   // el paso de ahora, y los botones resaltados
// Un paso cambia cuando hiciste lo que pedía. Los que solo explican (leer) esperan a que toques Continuar,
// y los que pasan solos (espera, o sin nada para tocar) quedan a la vista el tiempo que lleva leerlos.
const stepKey = (s) => (s && s.text ? s.text.replace(/\d+/g, '') : '');
const readTime = (html) => 2000 + html.replace(/<[^>]*>/g, '').length * 65;
let toRead = null, shown = { key: '', at: 0, seed: null };
function steadyStep(s) {
  if (shown.seed !== S.seed || !playerOn()) { toRead = null; shown = { key: '', at: 0, seed: S.seed }; }
  if (!OPT.guia) return s;
  if (s && s.leer && !(S.leido || {})[stepKey(s)]) toRead = s;
  if (toRead) return toRead;
  const p = shown.step, now = performance.now(), key = stepKey(s);
  if (p && key !== shown.key && !p.leer && (p.espera || (!p.tool && !p.el && p.x === undefined)) && now - shown.at < readTime(p.text)) return p;
  if (key !== shown.key) { shown.key = key; shown.at = now; }
  shown.step = s;
  return s && s.leer ? { ...s, leer: false } : s;
}
function stepRead() {
  if (!toRead) return;
  (S.leido || (S.leido = {}))[stepKey(toRead)] = 1;
  toRead = null; guideAt = 0; sfx('click');
}
let pasoSeed = null, pasoH = 0;
// Cuánto lugar ocupa el paso, para que el mensaje de la Nave se acomode arriba
function pasoRoom() {
  const h = $('paso').hidden ? 0 : $('paso').offsetHeight + 8;
  if (h !== pasoH) { pasoH = h; document.body.style.setProperty('--paso', h + 'px'); }
}
function tickGuide() {
  if (performance.now() - guideAt < 500) return;
  guideAt = performance.now();
  guideStep = S.desafio ? null : steadyStep(guideNow());
  guide = OPT.guia ? guideStep : null;
  const want = [];
  if (guide && guide.tool && tool !== guide.tool) {
    want.push(toolButtons[guide.tool], (catButtons[BUILDINGS[guide.tool].cat] || catButtons['*'] || {}).b);
    want.push(document.querySelector(`#tool-pops [data-tab="${BUILDINGS[guide.tool].cat}"]:not(.on)`));
  }
  if (guide && guide.el) want.push(document.querySelector(guide.el));
  for (const b of guideMarks) if (!want.includes(b)) b.classList.remove('guia');
  guideMarks = want.filter(Boolean);
  for (const b of guideMarks) b.classList.add('guia');
  // Con el panel cerrado (en el celular, casi siempre) el paso se lee abajo
  // Una vez a la vista se queda: si habla la Nave, su mensaje sale arriba de este (--paso). Al empezar, primero saluda la Nave
  if (OPT.voz && pasoSeed !== S.seed && (S.playTime < 3 || radio.on || radio.queue.length)) { $('paso').hidden = true; pasoRoom(); hudSteps(); return; }
  pasoSeed = S.seed;
  const show = !!(guide && guide.text) && $('inspector').hidden && (guide.leer || getComputedStyle($('side')).display === 'none');
  $('paso').hidden = !show;
  const html = guide && guide.text + (guide.leer ? '<button type="button" class="primary seguir">Continuar</button>' : '');
  if (show && $('paso').dataset.t !== html) { $('paso').dataset.t = html; $('paso').innerHTML = html; }
  pasoRoom();
  hudSteps();
}
// Una flecha que rebota encima del lugar
function drawGuide(g) {
  if (!guide || guide.x === undefined || !guide.name) return;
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
    const on = !playerOn() || !!S.desafio || HUD_STEPS[k]();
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
  ['piedra', () => S.playTime < 400 && !has1('furnace'), 'ok', 'Tengo planos para fabricar casi cualquier cosa. Lo que no tengo son manos. Empecemos por unas piedras: te marqué dónde.'],
  ['horno', () => has1('furnace'), 'feliz', 'Un horno. Hace seis mil años que tu especie los usa y siguen funcionando. Echale hierro y carbón.'],
  ['taladro', () => has1('miner', 'eminer'), 'feliz', 'Eso que suena es tu primer empleado. No se queja, pero come carbón.'],
  ['placa', () => (S.delivered.iron_plate || 0) > 0, 'feliz', 'Llegó hierro a mi bodega sin que nadie lo cargara. Así empezaron todas las fábricas que conozco.'],
  ['noche', () => S.day <= 2 && darkness() > 0.5 && S.playTime > 60, 'ok', 'Se hizo de noche. Prendé la linterna y no te alejes mucho. Yo dejo una luz encendida.'],
  ['cap1', cap(1), 'feliz', 'Me volvió la mitad de la memoria. Me acordé de la electricidad y de un chiste muy malo sobre un tornillo.'],
  ['luz', () => has1('generator', 'steam_engine', 'solar'), 'ok', 'Corriente. Hacía días que no veía un cable con algo adentro.'],
  ['aldea', () => !!(S.folk && S.folk.camp) && S.playTime > 420, 'feliz', 'No estamos solos. Cerca hay una aldea: la marqué en el mapa. Trabajan a cambio de comida, y nosotros tenemos mucho trabajo.'],
  ['gente1', () => !!S.folk && S.folk.list.length > 0, 'feliz', 'Ya no somos dos y un perro. Cada persona tiene su carácter: tocala para conocerla y decirle en qué trabajar.'],
  ['pedido', () => !!S.folk && !!S.folk.order, 'feliz', 'La aldea nos pidió algo que sale de tu fábrica. Está en Comida y gente, en la parte de Aldea. Si les cumplís, crecen, y vos ganás estrellas para tu árbol.'],
  ['operar', () => !!S.folk && S.folk.list.length > 1 && has1('assembler', 'assembler2', 'furnace'), 'ok', 'Tu gente también puede atender máquinas: van más rápido con alguien al lado. Elegí quién en sus trabajos, y qué máquina va primero tocándola.'],
  ['gente2', () => !!S.folk && S.folk.list.some((v) => v.mood < 0.35), 'mal', 'Alguien de tu gente no está bien. Mirá sus motivos: a veces alcanza con una mesa, una cama o una charla.'],
  ['hambre', () => hungerOn() && S.playTime > 150, 'ok', 'Yo ando con electricidad, pero vos no. Juntá frutos y papas en el pasto, y tomá agua en la orilla.'],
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
  ['cap8', cap(8), 'feliz', 'El aire está limpio. Ahora sí pueden bajar. Construí una plaza donde aterricen las cápsulas, que yo les marco el camino.'],
  ['desp1', () => despTandas() >= 1, 'feliz', 'Bajaron las primeras cincuenta y dos personas. Preguntaron quién construyó todo esto y les dije tu nombre.'],
  ['desp5', () => despTandas() >= 5, 'ok', 'La Constancia. La busqué en mis registros: su última señal viene de otro sol. El Arca puede llegar hasta ahí.'],
  ['desp6', () => allAwake(), 'feliz', 'Se apagó la última luz de arriba. Trescientas doce. Me quedé sin nadie a quien cuidar dormido, y es la mejor noticia que tuve.'],
  ['arcalista', () => stageOf() === 3 && arkDone() && allAwake(), 'ok', 'El Arca está lista. No hay apuro: despedite de quien quieras y después tocá el Dique.'],
  ['finida', () => S.fin === 'ida', 'feliz', 'Volviste. Te guardé el lugar y dejé la luz prendida.'],
  ['finquedar', () => S.fin === 'quedar', 'feliz', 'El Arca va bien. Todas las noches mandan saludos para {perro}.'],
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
  if (!OPT.voz || S?.desafio || TITLE.on || INTRO.on || !S || !playerOn() || SERVER.on || (NET.on && !netInMyWorld()) || radio.queue.length > 1) return;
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
  const el = $('radio'), busy = anyModalOpen() || !$('inspector').hidden;   // tapado por un panel: espera, así no se pierde nada
  el.hidden = !radio.on || busy;
  if (!S.player) { if (radio.on || radio.queue.length) radioClear(); return; }
  if (!radio.on) {
    radio.wait -= dt;
    if (!radio.queue.length || radio.wait > 0 || bannerOn || busy) return;
    const [id, test, face, text] = radio.queue.shift();
    if (id !== 'hola' && !test()) return;   // ya no viene al caso
    radio.on = text.replaceAll('{perro}', (S.player.pet && S.player.pet.name) || 'Firulais'); radio.n = 0; radio.t = 0;
    $('radio-face').innerHTML = `<svg viewBox="0 0 48 48" class="cara ${face}">${FACES[face]}</svg>`;
    $('radio-text').textContent = '';
    el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    return;
  }
  if (busy) return;
  radio.t += dt;
  const n = Math.min(radio.on.length, Math.floor(radio.t * 42));
  if (n > radio.n) {
    radio.n = n; $('radio-text').textContent = radio.on.slice(0, n);
    if (n % 3 === 0 && audio.ctx && !audio.settings.muted && audio.ctx.state === 'running') { audio.out = audio.sfxGain; tone(560 + (radio.on.charCodeAt(n - 1) % 7) * 34, 0.035, { type: 'square', vol: 0.012 }); }
  }
}
// No se va solo: se queda hasta que lo leas y toques Continuar
function radioNext() { radio.on = null; radio.wait = 1.2; $('radio').hidden = true; }

function initGuide() {
  $('radio').addEventListener('click', () => { if (!radio.on) return; if (radio.n < radio.on.length) { radio.t = Math.max(radio.t, radio.on.length / 42); } else radioNext(); });
  $('paso').addEventListener('click', (ev) => { if (ev.target.closest('.seguir')) stepRead(); });
  setInterval(radioCheck, 1000);
}
