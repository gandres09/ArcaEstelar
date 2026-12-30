'use strict';
// =====================================================================
//  Lugareños: viven en una aldea cerca de la Nave. Se contratan con
//  comida, necesitan una cama en una choza y comen de lo guardado.
//  S.folk = { camp: {x, y}, day, offers: [...], list: [...] }
// =====================================================================

const FOLK_MAX = 12, FOLK_SPEED = 3.4, FOLK_RANGE = 55;
const FOLK_FOOD_TIME = 540, FOLK_LEAVE = 600;   // segundos que aguanta sin comer, y sin comida hasta irse
const FOLK_EATS = ['papa_asada', 'guiso', 'mermelada', 'fruto', 'papa'];
const FOLK_ORES = ['iron_ore', 'copper_ore', 'coal', 'stone'];
const HUTS = [[-4, -3], [2, -4], [-3, 2], [3, 1], [-1, -5]];
const hutsNow = () => HUTS.slice(0, townLevel() >= 5 ? 5 : townLevel() >= 3 ? 4 : 3);   // la aldea crece con los pedidos

const basePrice = (n) => (n < 1 ? { fruto: 8 } : n < 2 ? { papa_asada: 4 } : n < 4 ? { papa_asada: 6, mermelada: 2 } : { papa_asada: 6, guiso: n - 2 });
// La aldea se acuerda de cómo la tratás: con buena fama, piden menos
const folkRep = () => S.folk.rep ?? 50;
const hirePrice = (n) => { const o = {}, f = 1.3 - folkRep() * 0.006, b = basePrice(n); for (const k in b) o[k] = Math.max(1, Math.round(b[k] * f)); return o; };
const folkBeds = () => S.entities.filter((e) => e.type === 'hut').length * BUILDINGS.hut.beds;
const folkOn = () => !!(S && S.character && S.folk && S.folk.camp) && !offEarth();
const nearCamp = (x, y, r) => folkOn() && wdist(S.folk.camp.x, S.folk.camp.y, x, y) < r;
// Las chozas de la aldea no se atraviesan
function campSolid(x, y) {
  const c = S.folk && S.folk.camp;
  if (!c || Math.abs(wdx(x - c.x)) > 5 || Math.abs(wdy(y - c.y)) > 5 || offEarth()) return false;
  const dx = wdx(x - c.x), dy = wdy(y - c.y);
  return hutsNow().some(([hx, hy]) => dx >= hx && dx < hx + 2 && dy >= hy && dy < hy + 2);
}

const roll = (n, k) => hash((S.seed ^ (n * 7919)) & 0xffff, k, 77);
function newOffer(day, i) {
  const n = i < 3 ? day * 3 + i : 90000 + day, used = new Set([...S.folk.list, ...S.folk.offers].map((v) => v.name)), free = FOLK_NAMES.filter((v) => !used.has(v));
  return fillPerson({ id: 'v' + n, name: free[Math.floor(roll(n, 1) * free.length)] || 'Sami', look: Math.floor(roll(n, 3) * 1000), plus: [0, 1, 1, 2, 3, 4][townLevel()] });
}
function newOffers() {
  S.folk.offers = [];
  for (let i = 0; i < (townLevel() >= 3 ? 4 : 3); i++) { const o = newOffer(S.day, i); if (!S.folk.list.some((v) => v.id === o.id)) S.folk.offers.push(o); }   // quien ya se contrató hoy no vuelve a ofrecerse
  S.folk.day = S.day;
}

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
// Lo que hay en la base, contado una vez por segundo
let fCache = { t: -9 };
function folkCache() {
  if (fCache.s === S && Math.abs(S.playTime - fCache.t) < 1) return fCache;
  const c = fCache = { s: S, t: S.playTime, hub: null, huts: [], fires: [], tables: [], games: [], labs: [], machines: [], flowers: 0, infirmary: null, hurt: [], fuel: [] };
  for (const e of S.entities) {
    const t = e.type;
    if (t === 'hub') { if (!c.hub) c.hub = e; } else if (t === 'hut') c.huts.push(e); else if (t === 'campfire' || t === 'kitchen') c.fires.push(e);
    else if (t === 'mesa') c.tables.push(e); else if (t === 'bochas') c.games.push(e); else if (t === 'lab') c.labs.push(e); else if (t === 'cantero') c.flowers++; else if (t === 'enfermeria') c.infirmary = c.infirmary || e;
    if (OPER_KINDS.has(kindOf(t)) && isPlayer(e) && !BUILDINGS[t].cook && !BUILDINGS[t].farm) c.machines.push(e);
    if (e.hp !== undefined && e.hp < maxHp(e) - 1 && isPlayer(e)) c.hurt.push(e);
    if (e.fuel !== undefined && e.fuel < 3 && !BUILDINGS[t].power && BURN_KINDS.has(kindOf(t)) && !BUILDINGS[t].cook && (!e.fuelType || e.fuelType === 'coal')) c.fuel.push(e);
  }
  return c;
}
const BURN_KINDS = new Set(['miner', 'furnace', 'generator', 'boiler']);
const taken = (v, key) => S.folk.list.some((o) => o !== v && o.task && o.task.key === key);

// Una tarea por oficio: { x, y, near, time, give, back }. back: lo que se devuelve si no llega
const WORK = {
  recolectar(v, hx, hy) {
    const b = nearestBush(hx, hy, 45, folkStock('yuyo') < 4 && S.folk.list.some((o) => untreated(o).length) ? 'yuyo' : null) || nearestBush(hx, hy, 45);
    return b && { x: b.x, y: b.y, near: 1.6, time: 4, bush: true };
  },
  cocinar(v, hx, hy) {
    const fire = folkCache().fires.find((e) => wdist(e.x, e.y, hx, hy) < FOLK_RANGE);
    if (!fire) return null;
    const list = [[{ papa: 4 }, 'papa_asada', 4], [{ fruto: 6 }, 'mermelada', 2]];
    if (v.skill.cocinar >= 5 && folkStock('guiso') < 12) list.unshift([{ papa: 4, fruto: 3 }, 'guiso', 2]);
    for (const [raw, out, m] of list) {
      if (folkStock(out) > 12 + S.folk.list.length * 6) continue;   // ya hay de sobra
      if (Object.keys(raw).some((k) => folkStock(k) < raw[k] + 2)) continue;
      for (const k in raw) S.inv[k] -= raw[k];
      return { x: fire.x, y: fire.y, near: 1.7, time: 15, give: [out, m], back: raw, fire: true };
    }
    return null;
  },
  minar(v, hx, hy) {
    for (const ore of FOLK_ORES.slice().sort((a, b) => folkStock(a) - folkStock(b))) { const o = folkOre(ore, hx, hy); if (o) return { x: o.x, y: o.y, near: 1.6, time: 13, give: [ore, 8] }; }
    return null;
  },
  talar(v, hx, hy) { const t = folkStock('wood') < 400 && nearestTree(hx, hy, 40); return t ? { x: t.x, y: t.y, near: 1.8, time: 11, give: ['wood', 5] } : null; },
  avivar(v, hx, hy) {
    if (folkStock('coal') < 5) return null;
    const e = folkCache().fuel.filter((m) => !m._dead && m.fuel < 3 && wdist(m.x, m.y, hx, hy) < FOLK_RANGE && !taken(v, 'f' + m.id)).sort((a, b) => a.fuel - b.fuel)[0];
    if (!e) return null;
    const n = Math.min(8, folkStock('coal')); S.inv.coal -= n;
    return { x: e.x, y: e.y, near: 1.9, time: 1.5, fuel: n, back: { coal: n }, key: 'f' + e.id };
  },
  reparar(v, hx, hy) {
    const e = folkCache().hurt.find((m) => !m._dead && wdist(m.x, m.y, hx, hy) < FOLK_RANGE && !taken(v, 'r' + m.id));
    return e ? { x: e.x, y: e.y, near: 1.6 + sizeOf(e.type) / 2, time: 6, fix: true, key: 'r' + e.id } : null;
  },
  curar(v) {
    const o = S.folk.list.filter((q) => !q.away && untreated(q).length && !taken(v, 'c' + q.id)).sort((a, b) => health(a) - health(b))[0];
    return o ? { x: Math.floor(o.x), y: Math.floor(o.y), near: 1.9, time: 7, heal: o.id, key: 'c' + o.id } : null;
  },
  cuidar(v, hx, hy) { const a = Math.random() * 7, r = 7 + Math.random() * 8; return { x: wrapX(Math.round(hx + Math.cos(a) * r)), y: wrapY(Math.round(hy + Math.sin(a) * r)), near: 2, time: 7, guard: true }; },
  estudiar(v, hx, hy) {
    const cur = S.research.current;
    if (!cur || S.research._done) return null;
    const e = folkCache().labs.find((m) => !m._dead && wdist(m.x, m.y, hx, hy) < FOLK_RANGE);
    return e ? { x: e.x, y: e.y, near: 2, time: 20, study: true } : null;
  },
};
function folkTask(v, hub) {
  const jobs = JOB_IDS.filter((j) => v.prio[j] > 0).sort((a, b) => v.prio[b] - v.prio[a] || v.skill[b] - v.skill[a]);
  for (const j of jobs) {
    if (j === 'cuidar' && v.prio.cuidar < 3 && !nearFoe(hub.x, hub.y, 25)) continue;   // la ronda, solo quien la tiene primero
    const t = WORK[j](v, hub.x + 1, hub.y + 1);
    if (t) { t.job = j; return t; }
  }
  return null;
}
function folkDone(v) {
  const t = v.task, sk = v.skill[t.job];
  v.task = null;
  learn(v, t.job, t.time);
  if (t.bush) { const k = pickBush(t.x, t.y); v.carry = k ? [k, BUSH_GIVES[k] + (sk >= 6 ? 1 : 0) + (sk >= 12 ? 1 : 0)] : null; }
  else if (t.fuel) {
    const e = at(t.x, t.y);
    if (e && e.fuel !== undefined && (!e.fuelType || e.fuelType === 'coal')) { e.fuelType = 'coal'; e.fuel += t.fuel; } else v.carry = ['coal', t.fuel];
  } else if (t.fix) { const e = at(t.x, t.y); if (e && e.hp !== undefined) { e.hp += maxHp(e) * (0.2 + sk * 0.03); if (e.hp >= maxHp(e)) delete e.hp; } }
  else if (t.heal) {
    const o = S.folk.list.find((q) => q.id === t.heal);
    if (o && untreated(o).length && wdist(v.x, v.y, o.x, o.y) < 5) {
      const herb = folkStock('yuyo') >= 1; if (herb) S.inv.yuyo--;
      if (herb || Math.random() < 0.25 + sk * 0.05) { treat(o, herb || sk > 7); if (o !== v) bond(v, o, 0.08); folkLog(`${v.name} atendió ${o === v ? 'sus propias heridas' : 'a ' + o.name}.`); }
    }
  } else if (t.study) {
    v.study = (v.study || 0) + 0.25 + sk * 0.06;
    if (v.study >= 1 && S.research.current && S.research.progress < techUnits(S.research.current) - 1) { v.study--; S.research.progress++; }
  } else if (t.man) { if (v.wait > 0.5) v.wait = 0.5; }
  else if (t.give) v.carry = [t.give[0], t.give[1] + (sk >= 6 ? 1 : 0)];
  if (!t.guard && !t.heal && !t.study && !t.man && Math.random() < 0.007 * (hasKit(v, 'ropa') ? 0.5 : 1) * tr(v, 'risk') * (1 - sk * 0.04)) {
    const k = t.fire || t.fuel ? 'quemadura' : 'herida';
    hurtFolk(v, 0.12 + Math.random() * 0.2, k); say(v, '¡Ay!');
    folkLog(`${v.name} se lastimó trabajando.`, true);
  }
}
function folkEat(v) {
  const table = folkCache().tables.length > 0;
  let ate = null;
  while (v.food < 0.75) {
    const k = FOLK_EATS.find((f) => folkStock(f) >= 1);
    if (!k) break;
    S.inv[k]--;
    v.food = Math.min(1, v.food + FOODS[k].f); ate = k;
  }
  if (!ate) return;
  remember(v, ate === 'guiso' ? 'guiso' : ate === 'papa' || ate === 'fruto' ? 'crudo' : 'rico');
  if (table) remember(v, 'mesa');
}

// --------------------------- Peligro ---------------------------

function nearFoe(x, y, r) {
  let best = null, bd = r;
  for (const c of S.creatures || []) { const d = wdist(x, y, c.x, c.y); if (d < bd && !c.dead) { bd = d; best = { kind: 'c', o: c, x: c.x, y: c.y, d }; } }
  for (const b of S.biters) { const d = wdist(x, y, b.x, b.y); if (d < bd && !b.dead && b.state !== 'idle') { bd = d; best = { kind: 'b', o: b, x: b.x, y: b.y, d }; } }
  return best;
}
// Devuelve true si está escapando
function folkDanger(v, dt, hub) {
  v._scan = (v._scan || 0) - dt;
  if (v._scan <= 0) { v._scan = 0.4; v._foe = nearFoe(v.x, v.y, 9); }
  v.cd = Math.max(0, (v.cd || 0) - dt);
  const f = v._foe;
  if (!f || f.o.dead) { v._run = false; return false; }
  const guard = v.prio.cuidar >= 2 || has(v, 'valiente'), d = wdist(v.x, v.y, f.o.x, f.o.y);
  if (f.kind === 'b' && d < 1.4 && !(v._bit > S.playTime)) { v._bit = S.playTime + 1.1; hurtFolk(v, 0.06); }
  if (guard && health(v) > 0.35 && !has(v, 'miedoso')) {
    if (d < 8 && v.cd <= 0) {
      v.cd = 1.5; v.ang = Math.atan2(wdy(f.o.y - v.y), wdx(f.o.x - v.x));
      shots.push({ x1: v.x, y1: v.y - 0.4, x2: v.x + wdx(f.o.x - v.x), y2: v.y + wdy(f.o.y - v.y), t: 0 });
      hitTarget(f, (7 + v.skill.cuidar * 2.2) * tr(v, 'hit') * (1 + S.evo * 2) * (1 + folkFx().folkHit), false);
      learn(v, 'cuidar', 6);
      if (f.o.dead || f.o.hp <= 0) remember(v, 'defensa');
    }
    return false;
  }
  if (!v._run) { v._run = true; if (v.task) folkDrop(v); v.wait = 0; v._path = null; v.in = false; remember(v, 'susto'); say(v, pick(['¡Bichos!', '¡Corran!', '¡A la Nave!'])); }
  goNear(v, hub.x + 1, hub.y + 1, 2.8, dt, 1.5);
  return true;
}

// --------------------------- Un rato en la vida de cada uno ---------------------------

// Camina hasta quedar cerca. Devuelve true al llegar
function goNear(v, x, y, near, dt, sp = 1) {
  if (wdist(v.x, v.y, x + 0.5, y + 0.5) <= near + 0.7 && !(v._path && v._path.length)) { v.moving = false; return true; }
  v._no = Math.max(0, (v._no || 0) - dt);
  const g = v._goal;
  if (!v._path || !v._path.length || !g || Math.abs(wdx(g.x - x)) + Math.abs(wdy(g.y - y)) > 3) {
    if (v._no > 0) { v.moving = false; return false; }
    if (!folkGo(v, x, y, near)) { v._no = 8; v.moving = false; return null; }
    v._goal = { x, y };
  }
  folkStep(v, dt * sp * (health(v) < 0.5 ? 0.6 : 1));
  return false;
}
const nightFor = (v) => { const t = has(v, 'nocturno') ? (S.dayTime + 0.5) % 1 : S.dayTime; return t > 0.62 && t < 0.88; };
const eveningNow = () => S.dayTime > 0.5 && S.dayTime < 0.62;

function folkRest(v, dt, hub, sick) {
  const spot = sick && folkCache().infirmary ? folkCache().infirmary : folkCache().huts.find((h) => h.id === v.bed), o = spot || hub;
  if (!v.in) {
    v.act = sick ? 'Va a recostarse' : 'Se va a dormir';
    const there = goNear(v, o.x, o.y + 1, spot ? 1.8 : 3, dt);
    if (there === null) { v.x = o.x + 1; v.y = o.y + 2.5; }
    if (!there) return;
    v.in = true; v._path = null; v.floor = !spot;
  }
  v.moving = false; v.act = sick ? 'Haciendo reposo' : 'Durmiendo';
  v.rest = Math.min(1, v.rest + dt / (v.floor ? 190 : 115));
}
function folkWake(v) {
  if (!v.in) return;
  v.in = false; remember(v, v.floor ? 'piso' : 'sueno');
}
function folkLeisure(v, dt, hub) {
  const c = folkCache(), n = S.folk.list.indexOf(v);
  const o = c.games.length && (n + S.day) % 2 ? c.games[0] : c.tables[0] || c.fires[0] || c.games[0] || hub, h = sizeOf(o.type) / 2;
  const a = n * 2.4 + S.day, r = h + 1.3;
  const x = Math.floor(o.x + h + Math.cos(a) * r), y = Math.floor(o.y + h + Math.sin(a) * r);
  const there = goNear(v, x, y, 0.9, dt);
  v.act = o.type === 'bochas' ? 'Jugando a las bochas' : has(v, 'musica') ? 'Tocando música' : 'Pasando el rato';
  if (there === false) return;
  v.ang = Math.atan2(wdy(o.y + h - v.y), wdx(o.x + h - v.x));
  const music = S.folk.list.some((q) => has(q, 'musica') && !q.in && !q.away && wdist(q.x, q.y, v.x, v.y) < 6);
  v.fun = Math.min(1, v.fun + dt / (o === hub ? 160 : 80) * (music ? 1.5 : 1));
  v.play = has(v, 'musica');
  if (o.type === 'bochas' && Math.random() < dt / 90) { remember(v, 'bochas'); say(v, '¡Esa bocha fue mía!'); }
}
function folkCrisis(v, dt, hub) {
  const k = v.crisis.k;
  v.act = CRISIS[k].doing;
  if (k === 'encierro') { folkRest(v, dt, hub, false); v.act = CRISIS[k].doing; return; }
  if (k === 'atracon') {
    if (!goNear(v, hub.x + 1, hub.y + 1, 2.8, dt)) return;
    v.t = (v.t || 0) + dt;
    if (v.t > 7) { v.t = 0; const f = FOLK_EATS.find((q) => folkStock(q) >= 1); if (f) { S.inv[f]--; v.food = Math.min(1, v.food + FOODS[f].f); say(v, pick(['Una más…', 'No me miren.'])); } }
    return;
  }
  const o = k === 'bronca' && S.folk.list.filter((q) => q !== v && !q.in && !q.away).sort((a, b) => rel(v, a) - rel(v, b))[0];
  if (o) { if (goNear(v, Math.floor(o.x), Math.floor(o.y), 1.2, dt) && !(v._soc > 8)) { bond(v, o, -0.1); say(v, pick(RUDE)); remember(o, 'insulto'); v._soc = 30; if (Math.random() < 0.4) { hurtFolk(o, 0.1, 'golpe'); hurtFolk(v, 0.08, 'golpe'); folkLog(`${v.name} le pegó a ${o.name}.`, true); } } return; }
  if (!v._path || !v._path.length) { const a = Math.random() * 7; folkGo(v, wrapX(Math.floor(v.x + Math.cos(a) * 9)), wrapY(Math.floor(v.y + Math.sin(a) * 9)), 1.5); }
  folkStep(v, dt * 0.6);
}

function folkLeave(v, how) {
  const l = S.folk.list;
  if (v.task) folkDrop(v);
  l.splice(l.indexOf(v), 1);
  for (const o of l) { const r = rel(v, o); if (how === 'murio' ? r > 0.1 : r > 0.45) remember(o, how === 'murio' ? 'duelo' : 'despedida'); }
  for (const m of [S.folk.rel, S.folk.pairs]) if (m) for (const k in m) if (k.split('|').includes(v.id)) delete m[k];
}
function folkFall(v) {
  if (S.hunger === 2) {
    folkLeave(v, 'murio');
    (S.folk.graves || (S.folk.graves = [])).push({ x: v.x, y: v.y, name: v.name, day: S.day });
    folkLog(`${v.name} murió. Vas a encontrar su lápida donde cayó.`, true); sfx('alarm');
  } else { folkLeave(v, 'volvio'); folkLog(`${v.name} quedó muy mal y la aldea vino a buscarle.`, true); S.folk.rep = Math.max(0, folkRep() - 8); }
}

function folkLife(v, dt, hub) {
  const host = folkHost();
  if (v.away) { if (host && S.playTime >= v.away.until) expeditionBack(v, hub); return; }
  if (v._say && (v._say.t -= dt) <= 0) v._say = null;
  if (v.hitT) v.hitT = Math.max(0, v.hitT - dt);
  v.working = v.play = false;
  // Necesidades
  v.food = Math.max(0, v.food - dt / FOLK_FOOD_TIME * tr(v, 'eat') * (1 - Math.min(0.6, folkFx().folkFood)) * (v.in ? 0.5 : 1));
  v.fun = Math.max(0, v.fun - dt / (hasKit(v, 'radio') ? 1240 : 620));
  if (!v.in) v.rest = Math.max(0, v.rest - dt / 440);
  if (v.food < 0.35 && !(v.in && v.food > 0.05)) folkEat(v);
  if (host) {
    tickIlls(v, dt, v.in);
    v.mem = v.mem.filter((m) => m.until > S.playTime);
    v._mt = (v._mt || 0) - dt;
    if (v._mt <= 0) { v._mt = 1; v._goalMood = moodTarget(v); }
    v.mood += ((v._goalMood ?? v.mood) - v.mood) * Math.min(1, dt / 25);
    if (v.food <= 0) { const s = v.ills.find((i) => i.k === 'hambre'); if (s) s.s += dt / 500; else v.ills.push({ k: 'hambre', s: 0.02, t: 0 }); } else v.ills = v.ills.filter((i) => i.k !== 'hambre' || (i.s -= dt / 60) > 0);
    if (health(v) <= 0.02) { folkFall(v); return; }
    // Se cansa de vivir mal
    if (v.food <= 0 || !v.bed || v.mood < 0.12) {
      v.sad = (v.sad || 0) + dt;
      if (!v.told && v.sad > 5) { v.told = true; toast(`<b>${escapeHtml(v.name)}</b> piensa en irse: ${v.food <= 0 ? 'no hay comida guardada en la Nave' : !v.bed ? 'no tiene una choza donde dormir' : 'no la pasa nada bien acá'}.`); }
      if (v.sad > FOLK_LEAVE) { folkLeave(v, 'volvio'); folkLog(`${v.name} se cansó y volvió a la aldea.`, true); S.folk.rep = Math.max(0, folkRep() - 4); return; }
    } else { v.sad = Math.max(0, (v.sad || 0) - dt * 2); if (!v.sad) v.told = false; }
    maybeCrisis(v, dt);
  }
  // Qué hace ahora
  if (folkDanger(v, dt, hub)) { v.act = '¡Escapa de los bichos!'; return; }
  if (v._talk > 0) { v._talk -= dt; v.moving = false; return; }
  if (v.crisis) { folkCrisis(v, dt, hub); return; }
  const hp = health(v), sick = hp < (v.in ? 0.62 : 0.45);
  // Quien ya está en la cama no se levanta hasta que termina su noche, aunque haya descansado del todo
  const sleep = v.rest < 0.08 || (nightFor(v) && (v.in || v.rest < 0.97)) || (v.in && v.rest < 0.6);
  if (sick || (sleep && !v.carry)) { if (v.task) folkDrop(v); folkRest(v, dt, hub, sick); return; }
  folkWake(v);
  if (!v.task && !v.carry && (v.fun < 0.12 || v._fun || (eveningNow() && v.fun < 0.95))) { v._fun = v.fun < 0.8 && (v._fun || v.fun < 0.12); folkLeisure(v, dt, hub); return; }
  if (v.food <= 0) { v.act = 'No tiene fuerzas: no hay comida'; if (v.task) folkDrop(v); goNear(v, hub.x + 1, hub.y + 1, 3, dt); return; }
  if (v.task) {
    const t = v.task;
    v.act = JOBS[t.job].doing;
    const there = goNear(v, t.x, t.y, t.near, dt);
    if (there === null) { const m = t.man && at(t.x, t.y); if (m) m._noReach = S.playTime + 90; folkDrop(v); return; }
    if (!there) return;
    v.working = !t.guard && !t.study;
    if (!t.guard) v.ang = Math.atan2(wdy(t.y + 0.5 - v.y), wdx(t.x + 0.5 - v.x));
    if (t.man && !operStep(v, t)) { folkDrop(v); return; }
    v.t = (v.t || 0) + dt * workRate(v, t.job);
    if (v.t >= t.time) { v.t = 0; folkDone(v); }
    return;
  }
  if (v.carry) {
    v.act = 'Llevando cosas a la Nave';
    const there = goNear(v, hub.x + 1, hub.y + 1, 2.6, dt);
    if (there === null) { v.x = hub.x + 1; v.y = hub.y + 3.5; }
    if (!there) return;
    add(S.inv, v.carry[0], v.carry[1]); countProduced(v.carry[0], v.carry[1]);
    v.carry = null;
  }
  if (v._path && v._path.length) folkStep(v, dt * 0.7); else v.moving = false;
  v.wait = (v.wait || 0) - dt;
  if (v.wait > 0) return;
  v.wait = 2 + Math.random() * 2;
  v.t = 0;
  v.task = folkTask(v, hub);
  if (v.task) { v._path = null; v._no = 0; return; }
  v.act = 'Sin nada para hacer';
  const o = folkCache().huts.find((h) => h.id === v.bed) || hub, a = Math.random() * 7;
  folkGo(v, wrapX(Math.floor(o.x + 1 + Math.cos(a) * 3)), wrapY(Math.floor(o.y + 1 + Math.sin(a) * 3)), 0.8);
}

// Reparte las camas: las parejas, juntas
function folkBedsAssign(huts) {
  const free = new Map(huts.map((h) => [h.id, BUILDINGS.hut.beds]));
  for (const v of S.folk.list) { if (free.get(v.bed) > 0) free.set(v.bed, free.get(v.bed) - 1); else v.bed = null; }
  for (const v of S.folk.list) if (!v.bed) { const p = partnerOf(v), id = p && free.get(p.bed) > 0 ? p.bed : [...free.keys()].find((k) => free.get(k) > 0); if (id) { v.bed = id; free.set(id, free.get(id) - 1); } }
}

let socialT = 0;
function tickFolk(dt) {
  if (!S.character || offEarth() || S.desafio) return;
  if (!S.folk) { ensureFolk(); return; }
  if (!S.folk.camp) return;
  if (S.folk.day !== S.day) newOffers();
  for (const v of S.folk.offers) fillPerson(v);
  const c = folkCache();
  if (!c.hub) return;
  if (folkHost()) { tickStories(dt); tickTown(dt); }
  if (!S.folk.list.length) return;
  for (const v of S.folk.list) fillPerson(v);
  if (S.playTime - (fCache.beds || -9) > 1) { fCache.beds = S.playTime; folkBedsAssign(c.huts); }
  for (const v of [...S.folk.list]) folkLife(v, dt, c.hub);
  if (!folkHost()) return;
  for (const v of S.folk.list) if (v._soc) v._soc = Math.max(0, v._soc - dt);
  if ((socialT -= dt) > 0) return;
  socialT = 1.5;
  const up = S.folk.list.filter((v) => !v.in && !v.away && !v.crisis && !v._run && !(v._soc > 0));
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) if (!(up[i]._soc > 0) && !(up[j]._soc > 0) && wdist(up[i].x, up[i].y, up[j].x, up[j].y) < 3.5) chatPair(up[i], up[j]);
}
// No puede seguir: devuelve lo que se había llevado y prueba más tarde
function folkDrop(v) {
  const t = v.task;
  if (t && t.back) for (const k in t.back) add(S.inv, k, t.back[k]);
  if (t && t.job === 'minar') oreSpots.clear();
  v.task = null; v._path = null; v.t = 0; v.wait = 6;
}

// --------------------------- Contratar ---------------------------

const folkHost = () => !NET.on || NET.role === 'host';
// Quien sabe más, pide más
const priceOf = (o) => { const p = hirePrice(S.folk.list.length), m = Math.max(...JOB_IDS.map((j) => o.skill[j])); for (const k in p) p[k] = Math.max(1, Math.round(p[k] * (0.7 + m * 0.07))); return p; };
function hire(id) {
  const o = S.folk.offers.find((v) => v.id === id), price = o ? priceOf(o) : {};
  if (!folkHost()) { toast('En línea, la gente la contrata quien abrió la sala.'); return; }
  if (!o) return;
  if (S.folk.list.length >= folkMax()) { toast(`Ya tenés ${folkMax()} personas, el máximo.`); return; }
  if (S.folk.list.length >= folkBeds()) { toast('Primero hacé una <b>Choza</b> en tu base: duermen dos en cada una.'); return; }
  if (Object.entries(price).some(([k, n]) => avail(k) < n)) { toast('Te falta comida para contratar. Tiene que estar en tu mochila.'); return; }
  for (const [k, n] of Object.entries(price)) takeItem(k, n);
  joinFolk(o);
  sfx('tech');
}
function joinFolk(o, x, y) {
  const i = S.folk.offers.indexOf(o);
  if (i >= 0) S.folk.offers.splice(i, 1);
  S.folk.list.push({ ...o, x: x ?? S.folk.camp.x + 0.5, y: y ?? S.folk.camp.y + 1.5, ang: 1.5, food: 1, wait: 1 });
  folkLog(`${o.name} se sumó a tu base.`, true);
}
// Las caras del panel se dibujan aparte
function paintFaces() {
  for (const c of document.querySelectorAll('#vida-body canvas[data-look], #inspector canvas[data-look]')) {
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
    for (const [hx, hy] of hutsNow()) drawHut(g, (c.x + hx) * TILE, (c.y + hy) * TILE);
    g.save(); g.translate(c.x * TILE, c.y * TILE); BUILD_ART.campfire(g, { active: true }, time); g.restore();
    drawTown(g, c);
    S.folk.offers.forEach((o, i) => { const a = 0.4 + i * 1.25; drawLocal(g, { ...o, ang: a + Math.PI }, (c.x + 0.5 + Math.cos(a) * 1.9) * TILE, (c.y + 0.5 + Math.sin(a) * 1.7) * TILE); });
  }
  for (const q of S.folk.graves || []) if (inside(q.x * TILE, q.y * TILE)) drawGrave(g, q.x * TILE, q.y * TILE);
  const zs = new Map();
  for (const v of S.folk.list) {
    if (v.away || !inside(v.x * TILE, v.y * TILE)) continue;
    const x = v.x * TILE, y = v.y * TILE;
    if (v.in) { const h = !v.floor && S.entities.find((e) => e.id === v.bed); if (h) zs.set(h.id, h); if (h) continue; }
    drawLocal(g, v, x, y);
    if (v.play) { g.save(); g.translate(x + 9 + Math.sin(time * 2) * 2, y - 22 - (time * 8) % 9); drawIcon(g, '🎵', 0, 0, 10); g.restore(); }
    const ic = v.crisis ? '💔' : health(v) < 0.6 ? '🩸' : v.sad > 5 ? '⚠️' : v.spark > S.playTime ? '⭐' : null;
    if (v._say) drawSay(g, v._say, x, y - 24); else if (ic) drawIcon(g, ic, x, y - 26, 12);
  }
  for (const h of zs.values()) drawSay(g, { txt: 'z z z', t: 1 }, (h.x + 1) * TILE + Math.sin(time) * 2, h.y * TILE + 4);
}
function drawSay(g, s, x, y) {
  g.save();
  g.font = '600 9.5px Overpass, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(s.txt).width + 10;
  g.globalAlpha = Math.min(1, s.t * 3);
  g.fillStyle = '#f3f3ed'; g.strokeStyle = INK; g.lineWidth = 1.2;
  rrect(g, x - w / 2, y - 15, w, 15, 3); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 3, y - 0.8); g.lineTo(x, y + 4); g.lineTo(x + 3, y - 0.8); g.fill(); g.stroke();
  g.fillRect(x - 2.6, y - 2, 5.2, 1.8);
  g.fillStyle = INK; g.fillText(s.txt, x, y - 7);
  g.restore();
}
function drawGrave(g, x, y) {
  g.fillStyle = 'rgba(12,16,10,0.3)'; g.beginPath(); g.ellipse(x + 2, y + 8, 10, 3.6, 0, 0, 7); g.fill();
  g.fillStyle = '#8d918a'; g.strokeStyle = INK; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x - 6, y + 8); g.lineTo(x - 6, y - 3); g.arc(x, y - 3, 6, Math.PI, 0); g.lineTo(x + 6, y + 8); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(29,42,44,0.5)'; g.fillRect(x - 3, y - 2, 6, 1.2); g.fillRect(x - 3, y + 1, 6, 1.2);
  g.fillStyle = '#d8433a'; g.beginPath(); g.arc(x - 6, y + 8, 2, 0, 7); g.fill(); g.fillStyle = '#efc268'; g.beginPath(); g.arc(x - 2, y + 9, 1.8, 0, 7); g.fill();
}
BUILD_ART.mesa = (g) => {
  castShadow(g, 6, 14, 52, 38, 4);
  const w = (x, y, a, b, c) => { g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 1.4; rrect(g, x, y, a, b, 2); g.fill(); g.stroke(); };
  w(8, 8, 48, 9, '#8a5c34'); w(5, 20, 54, 24, '#b98a52'); w(8, 48, 48, 9, '#8a5c34');
  g.fillStyle = 'rgba(70,40,15,0.35)'; for (const y of [27, 34]) g.fillRect(7, y, 50, 1.2);
  for (const [x, c] of [[17, '#c9682c'], [33, '#d8433a'], [48, '#c79a5b']]) { g.beginPath(); g.ellipse(x, 31, 5, 3.8, 0, 0, 7); g.fillStyle = '#efe8d6'; g.fill(); g.lineWidth = 1; g.stroke(); g.beginPath(); g.ellipse(x, 31, 3, 2.1, 0, 0, 7); g.fillStyle = c; g.fill(); }
};
BUILD_ART.bochas = (g, e, t) => {
  g.fillStyle = '#75502c'; g.strokeStyle = INK; g.lineWidth = 1.6; rrect(g, 2, 10, 60, 44, 3); g.fill(); g.stroke();
  g.fillStyle = '#c9a878'; rrect(g, 6, 14, 52, 36, 2); g.fill(); g.lineWidth = 1; g.stroke();
  g.fillStyle = 'rgba(90,60,30,0.25)'; for (const y of [22, 30, 38, 46]) g.fillRect(8, y, 48, 1);
  for (const [x, y, r, c] of [[44, 31, 2, '#efe8d6'], [39, 26, 3.8, '#b5432f'], [48, 38, 3.8, '#b5432f'], [36, 36, 3.8, '#2f6761'], [14 + Math.max(0, Math.sin(t * 0.8)) * 14, 32, 3.8, '#2f6761']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
};
BUILD_ART.cantero = (g, e, t) => {
  g.strokeStyle = INK; g.lineWidth = 1.3; g.fillStyle = '#a8825a'; rrect(g, 3, 12, 26, 16, 3); g.fill(); g.stroke(); g.fillStyle = '#4b3424'; rrect(g, 6, 14, 20, 7, 2); g.fill();
  [[8, '#d8433a'], [13, '#efc268'], [18, '#b45fe0'], [23, '#efe8d6']].forEach(([x, c], i) => { const w = Math.sin(t * 1.5 + i) * 0.8, y = 9 - (i % 2) * 3; g.strokeStyle = '#4d7a48'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, 18); g.lineTo(x + w, y); g.stroke(); g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath(); g.arc(x + w, y, 3, 0, 7); g.fill(); g.stroke(); });
};
BUILD_ART.enfermeria = (g) => {
  castShadow(g, 6, 22, 52, 34);
  g.strokeStyle = INK; g.lineWidth = 1.6; g.fillStyle = '#d9d2bf'; rrect(g, 7, 28, 50, 31, 3); g.fill(); g.stroke();
  g.fillStyle = '#2b2019'; g.beginPath(); g.moveTo(25, 59); g.lineTo(32, 36); g.lineTo(39, 59); g.fill(); g.stroke();
  g.fillStyle = '#efe8d6'; g.beginPath(); g.moveTo(32, 5); g.lineTo(62, 34); g.lineTo(2, 34); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#4d7a48'; g.beginPath(); g.ellipse(29, 23, 3.4, 7, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(36, 23, 3.4, 7, 0.5, 0, 7); g.fill();
};
