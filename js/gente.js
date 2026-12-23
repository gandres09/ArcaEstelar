'use strict';
// =====================================================================
//  Lugareños: viven en una aldea cerca de la Nave. Se contratan con
//  comida, necesitan una cama en una choza y comen de lo guardado.
//  S.folk = { camp: {x, y}, day, offers: [...], list: [...] }
// =====================================================================

const TRADES = {
  recolector: { name: 'Recolector', desc: 'Junta frutos, papas y madera' },
  minero: { name: 'Minero', desc: 'Pica el mineral que menos tenés' },
  fogonero: { name: 'Fogonero', desc: 'Lleva carbón a las máquinas que se quedan sin fuego' },
  cocinero: { name: 'Cocinero', desc: 'Cocina en la fogata lo que hay guardado' },
};
const TRADE_IDS = Object.keys(TRADES);
const FOLK_NAMES = ['Amaru', 'Yara', 'Tilo', 'Naira', 'Suyai', 'Kuri', 'Anahí', 'Pehuén', 'Inti', 'Maitén', 'Lautaro', 'Ayelén', 'Nahuel', 'Irupé', 'Tabaré', 'Killa'];
const FOLK_MAX = 8, FOLK_SPEED = 3.4, FOLK_RANGE = 55;
const FOLK_FOOD_TIME = 700, FOLK_LEAVE = 600;   // segundos que aguanta sin comer, y sin comida hasta irse
const FOLK_EATS = ['papa_asada', 'guiso', 'mermelada', 'fruto', 'papa'];
const FOLK_ORES = ['iron_ore', 'copper_ore', 'coal', 'stone'];
const HUTS = [[-4, -3], [2, -4], [-3, 2]];

const hirePrice = (n) => (n < 1 ? { fruto: 8 } : n < 2 ? { papa_asada: 4 } : n < 4 ? { papa_asada: 6, mermelada: 2 } : { papa_asada: 6, guiso: n - 2 });
const folkBeds = () => S.entities.filter((e) => e.type === 'hut').length * BUILDINGS.hut.beds;
const folkOn = () => !!(S && S.character && S.folk && S.folk.camp) && !offEarth();
const nearCamp = (x, y, r) => folkOn() && wdist(S.folk.camp.x, S.folk.camp.y, x, y) < r;
// Las chozas de la aldea no se atraviesan
function campSolid(x, y) {
  const c = S.folk && S.folk.camp;
  if (!c || Math.abs(wdx(x - c.x)) > 5 || Math.abs(wdy(y - c.y)) > 5 || offEarth()) return false;
  const dx = wdx(x - c.x), dy = wdy(y - c.y);
  return HUTS.some(([hx, hy]) => dx >= hx && dx < hx + 2 && dy >= hy && dy < hy + 2);
}

const roll = (n, k) => hash((S.seed ^ (n * 7919)) & 0xffff, k, 77);
function newOffer(day, i) {
  const n = day * 3 + i, used = new Set([...S.folk.list, ...S.folk.offers].map((v) => v.name)), free = FOLK_NAMES.filter((v) => !used.has(v));
  return { id: 'v' + n, name: free[Math.floor(roll(n, 1) * free.length)] || 'Sami', job: TRADE_IDS[(day + i) % TRADE_IDS.length], look: Math.floor(roll(n, 3) * 1000) };
}
function newOffers() { S.folk.offers = []; for (let i = 0; i < 3; i++) S.folk.offers.push(newOffer(S.day, i)); S.folk.day = S.day; }

// Un claro para la aldea: ni muy cerca ni muy lejos de la Nave. También en partidas de antes.
function ensureFolk() {
  if (S.folk || !S.character || offEarth()) return;
  const hub = S.entities.find((e) => e.type === 'hub');
  if (!hub) return;
  const clear = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const tx = wrapX(x + dx), ty = wrapY(y + dy); if (at(tx, ty) || oreAt(tx, ty) || treeAt(tx, ty) || cliffAt(tx, ty)) return false; } return true; };
  const danger = (x, y) => S.entities.some((e) => (e.type === 'nest' || e.type === 'worm') && wdist(e.x, e.y, x, y) < 25);
  for (let r = 26; r < 120; r += 2) for (let i = 0; i < 24; i++) {
    const a = (i + hash(S.seed & 0xffff, r, 78)) / 24 * Math.PI * 2, x = wrapX(Math.round(hub.x + Math.cos(a) * r)), y = wrapY(Math.round(hub.y + Math.sin(a) * r));
    if (!clear(x, y) || danger(x, y) || !walkPath(hub.x + 1, hub.y + 4, x, y, 1.5, 12000)) continue;
    S.folk = { camp: { x, y }, day: 0, offers: [], list: [] };
    newOffers();
    reveal(x, y, 9);
    ensureMarkers();
    if (!S.markers.some((m) => m.id === 'aldea')) S.markers.push({ id: 'aldea', x: x + 0.5, y: y - 5, name: 'Aldea', icon: '🏠', by: null });
    return;
  }
  S.folk = { camp: null, day: 0, offers: [], list: [] };   // no hay lugar: esta partida queda sin aldea
}

// --------------------------- Lo que hacen ---------------------------

const folkStock = (k) => Math.floor(S.inv[k] || 0);
function folkGo(v, x, y, near) {
  v._path = walkPath(Math.floor(v.x), Math.floor(v.y), x, y, near, 5000);
  return !!v._path;
}
function folkStep(v, dt) {
  v.moving = false;
  if (!v._path || !v._path.length) return true;
  const w = v._path[0], dx = wdx(w.x - v.x), dy = wdy(w.y - v.y), d = Math.hypot(dx, dy), s = FOLK_SPEED * dt;
  v.moving = true; v.step = (v.step || 0) + dt * 9;
  if (d > 0.01) v.ang = Math.atan2(dy, dx);
  if (d <= s) { v.x = w.x; v.y = w.y; v._path.shift(); } else { v.x = wrapX(v.x + dx / d * s); v.y = wrapY(v.y + dy / d * s); }
  return !v._path.length;
}
const oreSpots = new Map();
function folkOre(ore, x, y) {
  const key = S.seed + ore, c = oreSpots.get(key);
  if (c && oreAt(c.x, c.y) === ore && !at(c.x, c.y)) return c;
  for (let r = 2; r < FOLK_RANGE; r++) for (let k = -r; k <= r; k++) for (const [dx, dy] of [[k, -r], [k, r], [-r, k], [r, k]]) {
    const tx = wrapX(x + dx), ty = wrapY(y + dy);
    if (oreAt(tx, ty) === ore && !at(tx, ty) && tileExplored(tx, ty)) { const o = { x: tx, y: ty }; oreSpots.set(key, o); return o; }
  }
  return null;
}
// Elige una tarea: { x, y, near, time, give, fuel, cook }
function folkTask(v, hub) {
  const hx = hub.x + 1, hy = hub.y + 1;
  if (v.job === 'minero') {
    for (const ore of FOLK_ORES.slice().sort((a, b) => folkStock(a) - folkStock(b))) { const o = folkOre(ore, hx, hy); if (o) return { ...o, near: 1.6, time: 12, give: [ore, 8] }; }
  } else if (v.job === 'recolector') {
    const b = nearestBush(hx, hy, 45);
    if (b) return { x: b.x, y: b.y, near: 1.6, time: 3, bush: true };
    const t = nearestTree(hx, hy, 40);
    if (t) return { x: t.x, y: t.y, near: 1.8, time: 10, give: ['wood', 4] };
  } else if (v.job === 'fogonero') {
    if (folkStock('coal') < 5) return null;
    const taken = new Set(S.folk.list.filter((o) => o !== v && o.task && o.task.fuel).map((o) => o.task.x + ',' + o.task.y));
    const e = S.entities.filter((m) => ['miner', 'furnace', 'generator', 'boiler'].includes(kindOf(m.type)) && !BUILDINGS[m.type].power && isPlayer(m) && (m.fuel || 0) < 3 && (!m.fuelType || m.fuelType === 'coal') && wdist(m.x, m.y, hx, hy) < FOLK_RANGE && !taken.has(m.x + ',' + m.y))
      .sort((a, b) => (a.fuel || 0) - (b.fuel || 0))[0];
    if (e) { const n = Math.min(8, folkStock('coal')); S.inv.coal -= n; return { x: e.x, y: e.y, near: 1.9, time: 1.5, fuel: n }; }
  } else if (v.job === 'cocinero') {
    const fire = S.entities.find((e) => (e.type === 'campfire' || e.type === 'kitchen') && wdist(e.x, e.y, hx, hy) < FOLK_RANGE);
    if (!fire) return null;
    for (const [raw, n, out, m] of [['papa', 4, 'papa_asada', 4], ['fruto', 6, 'mermelada', 2]]) if (folkStock(raw) >= n + 2) { S.inv[raw] -= n; return { x: fire.x, y: fire.y, near: 1.7, time: 14, give: [out, m] }; }
  }
  return null;
}
function folkDone(v) {
  const t = v.task;
  if (t.bush) { const k = pickBush(t.x, t.y); v.carry = k ? [k, BUSH_GIVES[k]] : null; }
  else if (t.fuel) {
    const e = at(t.x, t.y);
    if (e && (!e.fuelType || e.fuelType === 'coal') && e.fuel !== undefined) { e.fuelType = 'coal'; e.fuel += t.fuel; } else v.carry = ['coal', t.fuel];
  } else v.carry = t.give;
  v.task = null;
}
function folkEat(v) {
  while (v.food < 0.75) {
    const k = FOLK_EATS.find((f) => folkStock(f) >= 1);
    if (!k) return;
    S.inv[k]--;
    v.food = Math.min(1, v.food + FOODS[k].f);
  }
}

function tickFolk(dt) {
  if (!S.character || offEarth()) return;
  if (!S.folk) { ensureFolk(); return; }
  if (!S.folk.camp) return;
  if (S.folk.day !== S.day) newOffers();
  if (!S.folk.list.length) return;
  const hub = S.entities.find((e) => e.type === 'hub');
  if (!hub) return;
  const huts = S.entities.filter((e) => e.type === 'hut');
  for (const v of [...S.folk.list]) {
    v.food = Math.max(0, v.food - dt / FOLK_FOOD_TIME);
    if (v.food < 0.35) folkEat(v);
    const bed = huts[Math.floor(S.folk.list.indexOf(v) / BUILDINGS.hut.beds)];
    if (v.food <= 0 || !bed) {
      v.sad = (v.sad || 0) + dt;
      if (!v.told) { v.told = true; toast(`<b>${escapeHtml(v.name)}</b> dejó de trabajar: ${v.food <= 0 ? 'no hay comida guardada en la Nave' : 'no tiene una choza donde dormir'}.`); }
      if (v.sad > FOLK_LEAVE) { S.folk.list.splice(S.folk.list.indexOf(v), 1); toast(`<b>${escapeHtml(v.name)}</b> se volvió a la aldea.`); continue; }
    } else { v.sad = 0; v.told = false; }
    v.working = false;
    const there = folkStep(v, dt);
    if (!there) { v._lost = 0; continue; }
    if (v.task) {
      if (wdist(v.x, v.y, v.task.x + 0.5, v.task.y + 0.5) > v.task.near + 1.2) { if (!folkGo(v, v.task.x, v.task.y, v.task.near)) folkDrop(v); continue; }
      v.working = true;
      v.ang = Math.atan2(wdy(v.task.y + 0.5 - v.y), wdx(v.task.x + 0.5 - v.x));
      v.t = (v.t || 0) + dt;
      if (v.t >= v.task.time) { v.t = 0; folkDone(v); }
      continue;
    }
    if (v.carry) {
      if (wdist(v.x, v.y, hub.x + 1, hub.y + 1) > 3.6) { if (!folkGo(v, hub.x + 1, hub.y + 1, 2.6)) { v.x = hub.x + 1; v.y = hub.y + 3.5; } continue; }
      add(S.inv, v.carry[0], v.carry[1]); countProduced(v.carry[0], v.carry[1]);
      v.carry = null;
    }
    v.wait = (v.wait || 0) - dt;
    if (v.wait > 0) continue;
    v.wait = 2 + Math.random() * 2;
    v.task = v.food > 0 && bed ? folkTask(v, hub) : null;
    v.idle = !v.task;
    if (v.task) { v.t = 0; if (!folkGo(v, v.task.x, v.task.y, v.task.near)) folkDrop(v); }
    else { const o = bed || hub, a = Math.random() * 7; folkGo(v, Math.floor(o.x + 1 + Math.cos(a) * 3), Math.floor(o.y + 1 + Math.sin(a) * 3), 0.8); }
  }
}
// No puede llegar: devuelve lo que se había llevado y prueba más tarde
function folkDrop(v) {
  const t = v.task;
  if (t && t.fuel) add(S.inv, 'coal', t.fuel);
  if (t && t.give && v.job === 'cocinero') add(S.inv, t.give[0] === 'papa_asada' ? 'papa' : 'fruto', t.give[0] === 'papa_asada' ? 4 : 6);
  if (t && v.job === 'minero') oreSpots.clear();
  v.task = null; v.wait = 15;
}

// --------------------------- Contratar ---------------------------

const folkHost = () => !NET.on || NET.role === 'host';
function hire(id) {
  const o = S.folk.offers.find((v) => v.id === id), price = hirePrice(S.folk.list.length);
  if (!folkHost()) { toast('En línea, la gente la contrata quien abrió la sala.'); return; }
  if (!o) return;
  if (S.folk.list.length >= FOLK_MAX) { toast(`Ya tenés ${FOLK_MAX} personas, el máximo.`); return; }
  if (S.folk.list.length >= folkBeds()) { toast('Primero hacé una <b>Choza</b> en tu base: duermen dos en cada una.'); return; }
  if (Object.entries(price).some(([k, n]) => avail(k) < n)) { toast('Te falta comida para contratar. Tiene que estar en tu mochila.'); return; }
  for (const [k, n] of Object.entries(price)) takeItem(k, n);
  S.folk.offers.splice(S.folk.offers.indexOf(o), 1);
  S.folk.list.push({ ...o, x: S.folk.camp.x + 0.5, y: S.folk.camp.y + 1.5, ang: 1.5, food: 1, wait: 1 });
  sfx('tech');
  toast(`<b>${escapeHtml(o.name)}</b> se suma a tu base como ${TRADES[o.job].name.toLowerCase()}.`);
}
function peopleAct(act, v) {
  if (act === 'hire') { hire(v); return; }
  if (!folkHost()) { toast('En línea, esto lo maneja quien abrió la sala.'); return; }
  const w = S.folk && S.folk.list.find((o) => o.id === v);
  if (!w) return;
  if (act === 'job') { folkDrop(w); w.wait = 1; w.job = TRADE_IDS[(TRADE_IDS.indexOf(w.job) + 1) % TRADE_IDS.length]; }
  else if (act === 'bye') { if (w._bye) { folkDrop(w); S.folk.list.splice(S.folk.list.indexOf(w), 1); toast(`${escapeHtml(w.name)} se volvió a la aldea.`); } else { w._bye = true; setTimeout(() => { w._bye = false; }, 4000); } }
}
const priceHtml = (c) => Object.entries(c).map(([k, n]) => `<span class="${avail(k) >= n ? '' : 'bad'}">${itemLabel(k, n)}</span>`).join(' ');
function peopleHtml() {
  if (!S.folk || !S.folk.camp) return '';
  const l = S.folk.list, beds = folkBeds(), store = FOLK_EATS.reduce((s, k) => s + folkStock(k) * FOODS[k].f, 0);
  let h = `<section class="v-sec"><h2>Tu gente (${l.length} de ${beds} camas)</h2>`;
  if (l.length) {
    const min = Math.floor(store * FOLK_FOOD_TIME / l.length / 60);
    h += `<p class="${min < 10 ? 'bad' : 'muted'} small">Comen de lo guardado en la Nave. Alcanza para unos ${min} minutos.</p>`;
    h += l.map((v) => `<div class="v-persona"><canvas width="72" height="72" data-look="${v.look}"></canvas><div><b>${escapeHtml(v.name)}, ${TRADES[v.job].name.toLowerCase()}</b><span class="small muted">${v.food <= 0 ? 'Sin comer' : v.idle ? 'Esperando algo para hacer' : TRADES[v.job].desc}</span>${bar(v.food, v.food < 0.25 ? 'bad' : '')}</div>
      <div class="v-bot"><button type="button" class="small-btn" data-v="job:${v.id}">Cambiar oficio</button><button type="button" class="small-btn" data-v="bye:${v.id}">${v._bye ? '¿Seguro?' : 'Despedir'}</button></div></div>`).join('');
  } else h += '<p>En la <b>aldea</b> hay gente que trabaja a cambio de comida. Hacé una <b>Choza</b> en tu base, llevales algo rico y contratalos.</p>';
  h += '</section>';
  const near = playerOn() && nearCamp(S.player.x, S.player.y, 9);
  if (near) {
    const price = hirePrice(l.length);
    h += '<section class="v-sec"><h2>Buscan trabajo hoy</h2>' + (S.folk.offers.length ? S.folk.offers.map((o) => `<div class="v-persona"><canvas width="72" height="72" data-look="${o.look}"></canvas><div><b>${escapeHtml(o.name)}, ${TRADES[o.job].name.toLowerCase()}</b><span class="small muted">${TRADES[o.job].desc}</span><span class="small">${priceHtml(price)}</span></div>
      <div class="v-bot"><button type="button" class="small-btn" data-v="hire:${o.id}">Contratar</button></div></div>`).join('') : '<p class="muted">Por hoy no queda nadie. Mañana vienen otros.</p>') + '</section>';
  }
  return h;
}
// Las caras del panel se dibujan aparte
function paintFaces() {
  for (const c of document.querySelectorAll('#vida-body canvas[data-look]')) {
    if (c._ok) continue;
    c._ok = true;
    const g = c.getContext('2d');
    g.scale(2.3, 2.3); drawLocal(g, { look: +c.dataset.look, ang: 1.5 }, 15.6, 20);
  }
}

// --------------------------- Dibujo ---------------------------

const SKINS = ['#c98d5e', '#a86b42', '#e0ab7c', '#8a5534'], HAIR = ['#2b1e18', '#4b2f20', '#8f8a80', '#6b3a1e'];
const PONCHO = [['#b5432f', '#efc268'], ['#2f6761', '#efe8d6'], ['#d79b2b', '#7a2f22'], ['#544363', '#e8a27a'], ['#48623c', '#efc268']];
function drawLocal(g, v, x, y) {
  const a = v.ang ?? 1.5, c = Math.cos(a), s = Math.sin(a), side = Math.abs(c) > Math.abs(s) * 0.9, back = !side && s < 0, flip = side && c < 0 ? -1 : 1;
  const st = v.moving ? Math.sin(v.step || 0) : 0, bob = v.moving ? Math.abs(Math.cos(v.step || 0)) * 1.3 : 0;
  const L = v.look || 0, skin = SKINS[L % 4], hair = HAIR[(L >> 2) % 4], [cloth, band] = PONCHO[L % 5], hat = L % 3;
  const part = (fill, fn) => { g.beginPath(); fn(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); };
  g.save(); g.translate(x, y + 9);
  g.fillStyle = 'rgba(12,16,10,0.32)'; g.beginPath(); g.ellipse(2, 0.5, 8.6, 3.4, 0, 0, 7); g.fill();
  g.scale(flip, 1);
  for (const k of [-1, 1]) part('#5a4632', () => rrect(g, (side ? st * 3 * k : k * 2.6) - 1.9, -6 - Math.max(0, st * k) * 2, 3.8, 6, 1.4));
  g.translate(0, -bob);
  if (v.working) { g.save(); g.translate(5, -11); g.rotate(-1.1 + Math.sin(time * 11) * 0.6); part('#96683a', () => g.rect(0, -1, 11, 2)); part('#9aa09c', () => g.rect(9, -4, 3, 8)); g.restore(); }
  part(cloth, () => { g.moveTo(-3.6, -15); g.lineTo(3.6, -15); g.lineTo(8, -5); g.quadraticCurveTo(0, -2.4, -8, -5); g.closePath(); });
  g.strokeStyle = band; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-6.3, -8); g.quadraticCurveTo(0, -5.6, 6.3, -8); g.stroke();
  if (v.carry) { part('#b98a52', () => g.ellipse(side ? -6 : 6, -11, 4, 4.8, 0, 0, 7)); }
  part(skin, () => g.arc(0, -19, 5.4, 0, 7));
  if (back) part(hair, () => g.arc(0, -19.4, 5.5, 0, 7));
  else {
    part(hair, () => { g.arc(0, -19.4, 5.6, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(0, -21, -5.4, -19.5); });
    g.fillStyle = INK; if (side) g.fillRect(2.4, -19.4, 1.3, 1.8); else { g.fillRect(-2.6, -19.2, 1.3, 1.8); g.fillRect(1.3, -19.2, 1.3, 1.8); }
  }
  if (hat === 0) { part('#cda85c', () => g.ellipse(0, -22, 9, 2.8, 0, 0, 7)); part('#dcb96c', () => { g.arc(0, -22.4, 4.4, Math.PI, 0); g.closePath(); }); }
  else if (hat === 1) { g.strokeStyle = band; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-5.2, -21.4); g.lineTo(5.2, -21.4); g.stroke(); }
  else part(cloth, () => { g.arc(0, -21, 5.6, Math.PI, 0); g.quadraticCurveTo(0, -20, -5.6, -21); });
  g.restore();
}
function drawHut(g, x, y) {
  castShadow(g, x + 6, y + 22, 52, 36);
  g.strokeStyle = INK; g.lineWidth = 1.6;
  g.fillStyle = '#a8825a'; rrect(g, x + 9, y + 30, 46, 29, 4); g.fill(); g.stroke();
  g.fillStyle = 'rgba(60,40,20,0.3)'; for (let i = 0; i < 5; i++) g.fillRect(x + 15 + i * 9, y + 32, 1.4, 25);
  g.fillStyle = '#2b2019'; rrect(g, x + 25, y + 38, 14, 21, 5); g.fill(); g.stroke();
  g.fillStyle = '#b5432f'; g.fillRect(x + 25, y + 38, 14, 4);
  g.fillStyle = '#c9a154'; g.beginPath(); g.moveTo(x + 32, y + 2); g.quadraticCurveTo(x + 50, y + 16, x + 62, y + 36); g.quadraticCurveTo(x + 32, y + 45, x + 2, y + 36); g.quadraticCurveTo(x + 14, y + 16, x + 32, y + 2); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(90,60,20,0.5)'; g.lineWidth = 1.2; for (const k of [-20, -11, 0, 11, 20]) { g.beginPath(); g.moveTo(x + 32, y + 5); g.quadraticCurveTo(x + 32 + k * 0.7, y + 18, x + 32 + k * 1.3, y + 38 - Math.abs(k) * 0.05); g.stroke(); }
}
BUILD_ART.hut = (g) => drawHut(g, 0, 0);
function drawFolk(g, vx0, vy0, vx1, vy1) {
  if (!folkOn()) return;
  const c = S.folk.camp, inside = (x, y) => x > vx0 - 220 && x < vx1 + 220 && y > vy0 - 220 && y < vy1 + 220;
  if (inside(c.x * TILE, c.y * TILE) && tileExplored(c.x, c.y)) {
    for (const [hx, hy] of HUTS) drawHut(g, (c.x + hx) * TILE, (c.y + hy) * TILE);
    g.save(); g.translate(c.x * TILE, c.y * TILE); BUILD_ART.campfire(g, { active: true }, time); g.restore();
    S.folk.offers.forEach((o, i) => { const a = 0.4 + i * 1.25; drawLocal(g, { ...o, ang: a + Math.PI }, (c.x + 0.5 + Math.cos(a) * 1.9) * TILE, (c.y + 0.5 + Math.sin(a) * 1.7) * TILE); });
  }
  for (const v of S.folk.list) if (inside(v.x * TILE, v.y * TILE)) {
    drawLocal(g, v, v.x * TILE, v.y * TILE);
    if (v.sad > 0) drawIcon(g, '⚠️', v.x * TILE, v.y * TILE - 26, 13);
  }
}
