'use strict';
// =====================================================================
//  Árbol de habilidades: una carta de estrellas con seis constelaciones.
//  Se arranca del centro y solo se puede aprender una estrella pegada a
//  otra que ya tengas. S.player.tree = [ids aprendidos]
//  Puntos: uno por cada nivel después del primero y uno por capítulo.
// =====================================================================

// Lo que puede dar una estrella: [texto, formato]. pct = porcentaje, n = número
const FX = {
  dmg: ['daño', 'pct'], melee: ['daño cuerpo a cuerpo', 'pct'], ranged: ['daño a distancia', 'pct'], spd: ['velocidad de ataque', 'pct'],
  crit: ['probabilidad de golpe crítico', 'pct'], critx: ['daño de los críticos', 'pct'], range: ['alcance de las armas a distancia', 'n'], ammo: ['probabilidad de no gastar munición', 'pct'],
  hp: ['vida', 'n'], hpp: ['vida máxima', 'pct'], arm: ['armadura', 'n'], armp: ['armadura', 'pct'], dodge: ['probabilidad de esquivar', 'pct'],
  regen: ['velocidad de recuperación', 'pct'], leech: ['robo de vida', 'pct'],
  move: ['velocidad al correr', 'pct'], see: ['casillas descubiertas alrededor', 'n'], veh: ['velocidad de los vehículos', 'pct'], luck: ['suerte con el botín', 'pct'], xp: ['experiencia', 'pct'],
  mine: ['velocidad para extraer y talar', 'pct'], yield: ['probabilidad de extraer el doble', 'pct'], craft: ['velocidad para fabricar a mano', 'pct'], extra: ['probabilidad de fabricar una pieza de más', 'pct'], reach: ['alcance para construir', 'n'],
  petDmg: ['daño de tu mascota', 'pct'], petSpd: ['velocidad de mordida', 'pct'], petXp: ['experiencia de tu mascota', 'pct'], petHeal: ['vida para vos por cada mordida', 'pct'],
};

// Cada figura mira hacia afuera: y = distancia desde su base. Tamaño: 1 chica, 2 notable, 3 maestra.
// n: { id: [x, y, tamaño, nombre, efectos, texto especial] }; e: líneas; f: contorno que se rellena
const SKY = [
  { id: 'g', name: 'La Espada', icon: 'espadas', desc: 'Pelear cuerpo a cuerpo',
    n: {
      1: [0, 0, 1, 'Empuñadura', { melee: 0.08 }], 2: [0, 1.3, 1, 'Agarre firme', { melee: 0.08 }], 3: [0, 2.6, 1, 'Postura', { hp: 15, melee: 0.06 }],
      4: [-1.4, 2.6, 1, 'Muñeca suelta', { spd: 0.05 }], 5: [1.4, 2.6, 1, 'Brazo pesado', { melee: 0.08 }],
      6: [-0.65, 4.1, 1, 'Filo', { melee: 0.08 }], 7: [0.65, 4.1, 1, 'Contrafilo', { spd: 0.05 }], 8: [-0.65, 5.6, 1, 'Sed', { leech: 0.01 }], 9: [0.65, 5.6, 1, 'Punta', { crit: 0.04 }],
      10: [-2.6, 3.4, 2, 'Torbellino', { spd: 0.12, move: 0.04 }], 11: [2.6, 3.4, 2, 'Verdugo', { melee: 0.18, crit: 0.05 }],
      12: [0, 7.2, 3, 'Sangre caliente', { leech: 0.08, melee: 0.15 }, 'Ya no recuperás vida solo con descansar.'],
    },
    e: '1-2 2-3 3-4 3-5 4-10 5-11 3-6 3-7 6-8 7-9 8-12 9-12', f: [3, 6, 8, 12, 9, 7] },
  { id: 's', name: 'El Escudo', icon: 'escudo', desc: 'Aguantar los golpes',
    n: {
      1: [0, 0, 1, 'Piel curtida', { hp: 20 }], 2: [-1.5, 1.3, 1, 'Chapa', { arm: 5 }], 3: [1.5, 1.3, 1, 'Aguante', { hp: 20 }],
      4: [-2.2, 2.9, 1, 'Remaches', { arm: 5 }], 5: [2.2, 2.9, 1, 'Buen dormir', { regen: 0.25 }], 6: [-2, 4.6, 1, 'Doble placa', { armp: 0.08 }], 7: [2, 4.6, 1, 'Corazón fuerte', { hpp: 0.05 }],
      8: [0, 5.2, 2, 'Curtido', { hpp: 0.1, armp: 0.1 }], 9: [0, 1.8, 1, 'Reflejos', { dodge: 0.03 }], 10: [0, 3.5, 2, 'Segundo aire', { regen: 0.6, hp: 20 }],
      11: [0, 7, 3, 'Muralla', { armp: 0.6, hpp: 0.25, move: -0.15 }],
    },
    e: '1-2 1-3 2-4 3-5 4-6 5-7 6-8 7-8 1-9 9-10 10-8 8-11', f: [1, 2, 4, 6, 8, 7, 5, 3] },
  { id: 'i', name: 'La Tuerca', icon: 'llave', desc: 'Extraer, fabricar y construir',
    n: {
      1: [0, 0, 1, 'Manos hábiles', { craft: 0.15 }], 2: [0, 1.4, 1, 'Pulso', { mine: 0.12 }], 3: [-1.7, 2.4, 1, 'Buen pico', { mine: 0.12 }], 4: [1.7, 2.4, 1, 'Oficio', { craft: 0.15 }],
      5: [-1.7, 4.3, 1, 'Veta gorda', { yield: 0.08 }], 6: [1.7, 4.3, 1, 'Sin desperdicio', { extra: 0.05 }], 7: [0, 5.3, 1, 'Brazos largos', { reach: 1 }],
      8: [-2.9, 3.35, 2, 'Minero de alma', { mine: 0.35, yield: 0.12 }], 9: [2.9, 3.35, 2, 'Taller propio', { craft: 0.5, extra: 0.08 }],
      10: [0, 3.4, 2, 'Grúa', { reach: 3 }], 11: [0, 7, 3, 'Manos de relojero', { craft: 1, extra: 0.15, dmg: -0.2 }],
    },
    e: '1-2 2-3 2-4 3-5 4-6 5-7 6-7 3-8 5-8 4-9 6-9 2-10 7-11', f: [2, 3, 5, 7, 6, 4] },
  { id: 'e', name: 'La Brújula', icon: 'brujula', desc: 'Correr, descubrir y encontrar',
    n: {
      1: [0, 0, 1, 'Paso ligero', { move: 0.03 }], 2: [0, 1.4, 1, 'Buena vista', { see: 2 }], 3: [-1.4, 2.1, 1, 'Curioso', { xp: 0.05 }], 4: [1.4, 2.1, 1, 'Trote', { move: 0.03 }],
      5: [-2.5, 3.6, 2, 'Aprendiz veloz', { xp: 0.15 }], 6: [2.5, 3.6, 2, 'Piloto', { veh: 0.15, move: 0.03 }], 7: [-1.4, 5, 1, 'Buen ojo', { luck: 0.15 }], 8: [1.4, 5, 1, 'Zancada', { move: 0.03 }],
      9: [0, 5.6, 1, 'Finta', { dodge: 0.04 }], 10: [0, 3.6, 2, 'Rastreador', { luck: 0.3, see: 4 }], 11: [0, 7.2, 3, 'Viento solar', { move: 0.2, dodge: 0.15, armp: -0.4 }],
    },
    e: '1-2 2-3 2-4 3-5 4-6 5-7 6-8 7-9 8-9 2-10 10-9 9-11', f: [2, 3, 5, 7, 9, 8, 6, 4] },
  { id: 'd', name: 'La Huella', icon: 'huella', desc: 'Pelear junto a tu mascota',
    n: {
      1: [0, 0, 1, 'Buen trato', { petXp: 0.2 }], 2: [-1.3, 1.3, 1, 'Colmillos', { petDmg: 0.2 }], 3: [1.3, 1.3, 1, 'Entrenamiento', { petSpd: 0.12 }],
      4: [0, 2.5, 2, 'Compinches', { petDmg: 0.3, dmg: 0.06 }], 5: [-2.7, 3, 1, 'Mandíbula', { petDmg: 0.2 }], 6: [-1, 4.3, 1, 'Zarpazo', { petSpd: 0.12 }], 7: [1, 4.3, 1, 'Juguetón', { petXp: 0.2 }], 8: [2.7, 3, 1, 'Cuidado mutuo', { hp: 20 }],
      9: [-2.8, 4.7, 2, 'Alfa', { petDmg: 0.5 }], 10: [2.8, 4.7, 2, 'Lamida', { petHeal: 0.01 }], 11: [0, 6.6, 3, 'Un solo corazón', { petDmg: 1.5, petHeal: 0.02, dmg: -0.25 }],
    },
    e: '1-2 1-3 2-4 3-4 2-5 4-6 4-7 3-8 5-9 8-10 6-11 7-11', f: [1, 2, 4, 3] },
  { id: 't', name: 'El Arco', icon: 'mira', desc: 'Pelear de lejos',
    n: {
      1: [0, 0, 1, 'Pulso firme', { ranged: 0.08 }], 2: [0, 1.5, 1, 'Puntería', { ranged: 0.08 }], 3: [0, 3, 1, 'Respirar', { crit: 0.04 }], 4: [0, 4.4, 1, 'Mira larga', { range: 0.5 }],
      5: [-1.4, 4, 1, 'Recarga', { spd: 0.05 }], 6: [-2.4, 3.1, 1, 'Ahorro', { ammo: 0.1 }], 7: [-2.6, 1.9, 2, 'Cargador lleno', { ammo: 0.25, spd: 0.08 }],
      8: [1.4, 4, 1, 'Calibre', { ranged: 0.08 }], 9: [2.4, 3.1, 1, 'Punto débil', { critx: 0.2 }], 10: [2.6, 1.9, 2, 'Francotirador', { range: 1.5, ranged: 0.12 }],
      11: [0, 5.7, 1, 'Ojo clínico', { crit: 0.05 }], 12: [0, 7.2, 3, 'Todo o nada', { crit: 0.2, critx: 0.5, hpp: -0.25 }],
    },
    e: '1-2 2-3 3-4 4-5 5-6 6-7 4-8 8-9 9-10 2-7 2-10 4-11 11-12', f: [2, 7, 6, 5, 4, 8, 9, 10] },
];
// Puentes entre constelaciones vecinas: [desde, hasta, nombre, efectos]
const BRIDGES = [
  ['g11', 's4', 'Pecho al frente', { hp: 15, melee: 0.05 }],
  ['s5', 'i8', 'Casco de obra', { arm: 4, mine: 0.1 }],
  ['i9', 'e5', 'Caja de viaje', { craft: 0.1, move: 0.02 }],
  ['e6', 'd5', 'Paseo', { move: 0.03, petXp: 0.1 }],
  ['d8', 't7', 'Trabajo en equipo', { petDmg: 0.15, ranged: 0.05 }],
  ['t10', 'g10', 'A cualquier distancia', { dmg: 0.06 }],
];

const STARS = {};   // id -> { id, x, y, size, name, fx, note, sky, near: [ids] }
(function buildSky() {
  const R0 = 3.6, link = (a, b) => { STARS[a].near.push(b); STARS[b].near.push(a); };
  STARS.o = { id: 'o', x: 0, y: 0, size: 2, name: 'Vos', fx: {}, near: [] };
  SKY.forEach((s, k) => {
    s.ang = k * Math.PI / 3;
    const ux = Math.sin(s.ang), uy = -Math.cos(s.ang);   // hacia afuera
    for (const i in s.n) {
      const [x, y, size, name, fx, note] = s.n[i];
      STARS[s.id + i] = { id: s.id + i, x: ux * (R0 + y) - uy * x, y: uy * (R0 + y) + ux * x, size, name, fx, note, sky: s, near: [] };
    }
    for (const l of s.e.split(' ')) { const [a, b] = l.split('-'); link(s.id + a, s.id + b); }
    link('o', s.id + '1');
  });
  BRIDGES.forEach(([a, b, name, fx], k) => {
    const t = (k + 0.5) * Math.PI / 3, id = 'p' + k;
    STARS[id] = { id, x: Math.sin(t) * 8.1, y: -Math.cos(t) * 8.1, size: 1, name, fx, near: [] };
    link(a, id); link(id, b);
  });
})();

// --------------------------- Puntos y efectos ---------------------------

function treeOf(p) { return p.tree || (p.tree = []); }
const treePoints = (p) => (p.lvl || 1) - 1 + CHAPTERS.filter(chapterDone).length;
const treeFree = (p) => Math.max(0, treePoints(p) - treeOf(p).length);

// Suma de todo lo aprendido. Se recalcula solo cuando cambia la lista (siempre se reemplaza entera)
const NO_FX = Object.fromEntries(Object.keys(FX).map((k) => [k, 0]));
let fxList = null, fxSum = NO_FX;
function treeFx(p) {
  if (!p || !p.tree || !p.tree.length) return NO_FX;
  if (p.tree !== fxList) {
    fxList = p.tree; fxSum = { ...NO_FX };
    for (const id of fxList) if (STARS[id]) for (const k in STARS[id].fx) fxSum[k] += STARS[id].fx[k];
  }
  return fxSum;
}
const myFx = () => (playerOn() ? treeFx(S.player) : NO_FX);
const hasStar = (p, id) => !!(p.tree && p.tree.includes(id));

// Una lista guardada o recibida: solo estrellas que existen, sin repetir y unidas al centro
function cleanTree(list) {
  if (!Array.isArray(list)) return [];
  const want = new Set(list.filter((id) => id !== 'o' && typeof id === 'string' && Object.hasOwn(STARS, id)));
  return linked(want);
}
function linked(set) {
  const out = [], todo = ['o'], seen = new Set(todo);
  while (todo.length) for (const n of STARS[todo.shift()].near) if (set.has(n) && !seen.has(n)) { seen.add(n); out.push(n); todo.push(n); }
  return out;
}

// El camino más corto desde lo que ya tenés hasta una estrella (sin contar lo aprendido)
function treePath(p, id) {
  const own = new Set(['o', ...treeOf(p)]), from = {}, todo = [...own];
  for (const o of own) from[o] = null;
  while (todo.length) {
    const a = todo.shift();
    if (a === id) break;
    for (const n of STARS[a].near) if (!(n in from)) { from[n] = a; todo.push(n); }
  }
  const path = [];
  for (let a = id; a && !own.has(a); a = from[a]) path.unshift(a);
  return path;
}
function learnStar(id) {
  const p = S.player, path = treePath(p, id);
  if (!path.length || path.length > treeFree(p)) return false;
  p.tree = [...treeOf(p), ...path];
  return true;
}
const canForget = (p, id) => { const rest = new Set(treeOf(p)); return rest.delete(id) && linked(rest).length === rest.size; };
function forgetStar(id) {
  const p = S.player;
  if (!canForget(p, id)) return false;
  p.tree = p.tree.filter((k) => k !== id);
  return true;
}

// Si el cambio baja la vida máxima, que no quede vida de más
function treeChanged() {
  const p = S.player, max = playerStats(p).maxHp;
  if (p.hp > max) p.hp = max;
  renderTreeCard(); drawTree(); updateUI();
}

// --------------------------- Pantalla ---------------------------

const sky = { x: 0, y: 0, z: 40, sel: null, path: [], ptr: new Map(), moved: 0, pinch: 0, w: 0, h: 0 };
const fxText = (k, v) => `${v > 0 ? '+' : '−'}${FX[k][1] === 'pct' ? +(Math.abs(v) * 100).toFixed(1) + ' %' : Math.abs(v)} ${FX[k][0]}`;
const fxHtml = (fx) => Object.entries(fx).filter(([, v]) => Math.abs(v) > 1e-9).map(([k, v]) => `<li class="${v > 0 ? '' : 'bad'}">${fxText(k, v)}</li>`).join('');

function openTree() {
  if (!playerOn()) return;
  sky.sel = null; sky.path = [];
  openModal('arbol');
}
function renderTree() { renderTreeCard(); sizeSky(); }
function sizeSky() {
  const c = $('sky');
  const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!r.width) return;
  sky.w = r.width; sky.h = r.height;
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  sky.dpr = dpr;
  if (!sky.ready) { sky.ready = true; centerTree(); }
  drawTree();
}
const skyFit = () => Math.min(sky.w / 28, sky.h / 26.6);
function centerTree() { sky.x = 0; sky.y = 0; sky.z = skyFit() < 18 ? 30 : skyFit(); }   // si no entra entera, se arranca de cerca
function zoomTree(f, cx = sky.w / 2, cy = sky.h / 2) {
  const z = Math.max(Math.min(14, skyFit()), Math.min(90, sky.z * f));
  // El punto bajo el dedo no se mueve
  sky.x += (cx - sky.w / 2) * (1 / sky.z - 1 / z); sky.y += (cy - sky.h / 2) * (1 / sky.z - 1 / z);
  sky.z = z; clampSky(); drawTree();
}
function clampSky() { sky.x = Math.max(-11, Math.min(11, sky.x)); sky.y = Math.max(-11, Math.min(11, sky.y)); }

const STAR_R = [0, 0.27, 0.46, 0.62];
const starDust = (() => { const r = mulberry32(77); return Array.from({ length: 260 }, () => [r() * 34 - 17, r() * 34 - 17, r() < 0.12 ? 2 : 1, 0.15 + r() * 0.35]); })();
function starShape(g, x, y, r, size) {
  g.beginPath();
  if (size < 3) g.arc(x, y, r, 0, Math.PI * 2);
  else for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * 0.84 : r * 1.12; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); }
  g.closePath();
}

function drawTree() {
  const c = $('sky'), g = c.getContext('2d'), p = S.player, z = sky.z;
  if (!sky.w || !p) return;
  const X = (x) => (x - sky.x) * z + sky.w / 2, Y = (y) => (y - sky.y) * z + sky.h / 2;
  const own = new Set(['o', ...treeOf(p)]), plan = new Set(sky.path), free = treeFree(p);
  g.setTransform(sky.dpr, 0, 0, sky.dpr, 0, 0);
  g.fillStyle = '#142022'; g.fillRect(0, 0, sky.w, sky.h);
  for (const [x, y, s, a] of starDust) { g.fillStyle = `rgba(239,238,230,${a})`; g.fillRect(X(x), Y(y), s, s); }
  // Anillos de la carta
  g.strokeStyle = '#26373a'; g.lineWidth = 1;
  for (const r of [3.6, 7.2, 11.6]) { g.beginPath(); g.arc(X(0), Y(0), r * z, 0, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, q = i % 6 ? 11.8 : 12.1; g.beginPath(); g.moveTo(X(Math.sin(a) * 11.6), Y(Math.cos(a) * 11.6)); g.lineTo(X(Math.sin(a) * q), Y(Math.cos(a) * q)); g.stroke(); }
  // Figuras
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const s of SKY) {
    const mine = Object.keys(s.n).filter((i) => own.has(s.id + i)).length;
    g.beginPath(); for (const i of s.f) g.lineTo(X(STARS[s.id + i].x), Y(STARS[s.id + i].y)); g.closePath();
    g.fillStyle = mine ? '#2a3a35' : '#1c2b2d'; g.fill();
    const d = 12.7, lx = X(Math.sin(s.ang) * d), ly = Y(-Math.cos(s.ang) * d);
    g.fillStyle = mine ? '#f0cf7a' : '#a9b5b1'; g.font = `700 ${Math.max(11, Math.min(20, z * 0.42))}px Punto, Overpass, system-ui, sans-serif`;
    g.fillText(s.name, lx, ly);
  }
  // Líneas
  for (const id in STARS) for (const n of STARS[id].near) {
    if (n < id) continue;
    const a = STARS[id], b = STARS[n], lit = own.has(id) && own.has(n);
    const pl = !lit && (plan.has(id) || own.has(id)) && (plan.has(n) || own.has(n));
    g.strokeStyle = lit ? '#f0cf7a' : pl ? '#ff7a4d' : '#4a5b5d'; g.lineWidth = lit || pl ? Math.max(2, z * 0.075) : Math.max(1, z * 0.035);
    g.setLineDash(pl ? [z * 0.16, z * 0.12] : []);
    g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.stroke();
  }
  g.setLineDash([]);
  // Estrellas
  for (const id in STARS) {
    const s = STARS[id], x = X(s.x), y = Y(s.y), r = STAR_R[s.size] * z;
    if (x < -r * 2 || y < -r * 2 || x > sky.w + r * 2 || y > sky.h + r * 2) continue;
    const has = own.has(id), can = !has && free > 0 && s.near.some((n) => own.has(n));
    starShape(g, x, y, r, s.size);
    g.fillStyle = has ? '#f0cf7a' : '#223234'; g.fill();
    g.lineWidth = Math.max(1.5, z * (s.size > 1 ? 0.07 : 0.05)); g.strokeStyle = plan.has(id) ? '#ff7a4d' : has ? '#fff4cf' : can ? '#efeee6' : '#5d6f70'; g.stroke();
    const ink = has ? '#1d2a2c' : can || plan.has(id) ? '#efeee6' : '#8b9996';
    if (id === 'o') drawIcon(g, 'casco', x, y, r * 1.35, ink, ink, null);
    else if (s.size === 3) drawIcon(g, s.sky.icon, x, y, r * 1.3, ink, ink, null);
    else if (s.size === 2) { starShape(g, x, y, r * 0.66, 2); g.lineWidth = Math.max(1, z * 0.03); g.strokeStyle = ink; g.stroke(); drawIcon(g, starIcon(s), x, y, r * 0.95, ink, ink, null); }
    else if (z > 27) drawIcon(g, starIcon(s), x, y, r * 1.25, ink, ink, null);
    if (id === sky.sel) { starShape(g, x, y, r + Math.max(4, z * 0.12), s.size); g.strokeStyle = '#ff7a4d'; g.lineWidth = 2.5; g.stroke(); }
  }
}
const FX_ICON = { dmg: 'espada', melee: 'espada', ranged: 'mira', spd: 'rayo', crit: 'explosion', critx: 'explosion', range: 'ojo', ammo: 'caja', hp: 'corazon', hpp: 'corazon', arm: 'escudo', armp: 'escudo', dodge: 'rapido', regen: 'brote', leech: 'gota', move: 'bota', see: 'ojo', veh: 'auto', luck: 'gema', xp: 'estrella', mine: 'pico', yield: 'pico', craft: 'llave', extra: 'mas', reach: 'mano', petDmg: 'huella', petSpd: 'huella', petXp: 'hueso', petHeal: 'corazon' };
const starIcon = (s) => FX_ICON[Object.keys(s.fx)[0]] || 'estrella';

function renderTreeCard() {
  const p = S.player, free = treeFree(p), used = treeOf(p).length, s = sky.sel && STARS[sky.sel];
  $('tree-pts').textContent = free === 1 ? '1 punto libre' : `${free} puntos libres`;
  let h;
  if (s && s.id !== 'o') {
    const has = hasStar(p, s.id), cost = sky.path.length;
    const kind = s.size === 3 ? 'Estrella maestra' : s.size === 2 ? 'Estrella notable' : 'Estrella';
    h = `<div class="tc-text"><h2>${s.name}</h2><div class="muted small">${kind}${s.sky ? ' de ' + s.sky.name : ' de paso'}</div><ul>${fxHtml(s.fx)}${s.note ? `<li class="bad">${s.note}</li>` : ''}</ul></div><div class="tc-act">`;
    if (has) h += canForget(p, s.id) ? '<button type="button" data-tree="forget">Olvidar y recuperar el punto</button>' : '<p class="muted small">Sostiene a otras estrellas. Para olvidarla, olvidá primero las que siguen.</p>';
    else if (cost <= free) h += `<button type="button" class="primary" data-tree="learn">${cost > 1 ? `Aprender el camino (${cost} puntos)` : 'Aprender'}</button>`;
    else h += `<p class="muted small">${cost > 1 ? `Hay ${cost} estrellas hasta acá: te faltan ${cost - free} puntos.` : 'Te falta 1 punto.'}</p>`;
    h += '</div>';
  } else {
    const sum = fxHtml(treeFx(p));
    h = `<div class="tc-text"><h2>${used ? 'Lo que aprendiste' : 'Elegí tu camino'}</h2>` +
      (used ? `<ul class="tc-sum">${sum}${hasStar(p, 'g12') ? `<li class="bad">${STARS.g12.note}</li>` : ''}</ul>` : '<p>Cada nivel te da un punto y cada capítulo de las misiones, otro. Tocá una estrella para ver qué hace: si está lejos, te marca el camino.</p>') +
      `</div><div class="tc-act">${used ? '<button type="button" data-tree="reset">Olvidar todo</button>' : ''}</div>`;
  }
  $('tree-card').innerHTML = h;
}

function pickStar(px, py) {
  let best = null, bd = 1e9;
  for (const id in STARS) {
    const s = STARS[id], d = Math.hypot((s.x - sky.x) * sky.z + sky.w / 2 - px, (s.y - sky.y) * sky.z + sky.h / 2 - py);
    if (d < bd && d < Math.max(20, STAR_R[s.size] * sky.z * 1.25)) { bd = d; best = id; }
  }
  sky.sel = best === 'o' ? null : best;
  sky.path = sky.sel ? treePath(S.player, sky.sel) : [];
  renderTreeCard(); drawTree();
}

function setupTree() {
  const c = $('sky'), at2 = (ev) => { const r = c.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  c.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    try { c.setPointerCapture(ev.pointerId); } catch (_) { /* nada */ }
    if (!sky.ptr.size) sky.moved = 0;
    sky.ptr.set(ev.pointerId, at2(ev));
    if (sky.ptr.size > 1) sky.moved = 99;
  });
  c.addEventListener('pointermove', (ev) => {
    const old = sky.ptr.get(ev.pointerId);
    if (!old) return;
    const now = at2(ev), other = [...sky.ptr].find(([k]) => k !== ev.pointerId);
    if (other) {
      const o = other[1], a = Math.hypot(old.x - o.x, old.y - o.y), b = Math.hypot(now.x - o.x, now.y - o.y);
      sky.ptr.set(ev.pointerId, now);
      sky.x -= (now.x - old.x) / 2 / sky.z; sky.y -= (now.y - old.y) / 2 / sky.z;
      if (a > 10) zoomTree(b / a, (now.x + o.x) / 2, (now.y + o.y) / 2);
      return;
    }
    sky.moved += Math.hypot(now.x - old.x, now.y - old.y);
    sky.ptr.set(ev.pointerId, now);
    if (sky.moved < 6) return;
    sky.x -= (now.x - old.x) / sky.z; sky.y -= (now.y - old.y) / sky.z;
    clampSky(); drawTree();
  });
  const up = (ev) => {
    if (!sky.ptr.delete(ev.pointerId)) return;
    if (ev.type === 'pointerup' && sky.moved < 6) { const q = at2(ev); pickStar(q.x, q.y); }
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', (ev) => { ev.preventDefault(); const q = at2(ev); zoomTree(Math.exp(-ev.deltaY * 0.0015), q.x, q.y); }, { passive: false });
  $('arbol').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tree]');
    if (!b) return;
    const k = b.dataset.tree, id = sky.sel;
    if (k === 'in') return zoomTree(1.35);
    if (k === 'out') return zoomTree(1 / 1.35);
    if (k === 'center') { centerTree(); return drawTree(); }
    if (k === 'learn') { if (!learnStar(id)) return; sfx(STARS[id].size > 1 ? 'levelup' : 'place'); }
    if (k === 'forget') { if (!forgetStar(id)) return; sfx('click'); }
    // Olvidar todo pide un segundo toque
    if (k === 'reset') { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tocá de nuevo para confirmar'; return; } S.player.tree = []; sfx('click'); }
    sky.path = id ? treePath(S.player, id) : [];
    treeChanged();
  });
  new ResizeObserver(() => { if (!$('arbol').hidden && playerOn()) sizeSky(); }).observe(c);
  $('btn-tree').addEventListener('click', openTree);
}
