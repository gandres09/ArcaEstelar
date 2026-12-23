'use strict';
// =====================================================================
//  Sensaciones: lo que hace que cada acción se note. Edificios que se
//  asientan al ponerlos, esquirlas al picar, objetos que vuelan hasta vos.
// =====================================================================

let flyers = [];     // objetos volando hacia el personaje { it, x, y, t }
let gains = [];      // contadores arriba del personaje { it, n, t }

const POP_T = 0.38, DROP = 0.4;                  // DROP: qué parte de ese tiempo tarda en caer
const heavy = (e) => sizeOf(e.type) > 1 || ['furnace', 'generator', 'boiler', 'steam_engine', 'assembler', 'assembler2', 'miner', 'eminer', 'lab', 'chem', 'turret'].includes(kindOf(e.type));
// Un edificio recién puesto cae, se aplasta apenas y vuelve a su forma: [ancho, alto, altura]
function popScale(e) {
  const k = (time - e._pop) / POP_T;
  if (!(k >= 0 && k < 1)) { e._pop = undefined; return null; }
  if (heavy(e) && k < DROP) { const q = k / DROP; return [1, 1, (1 - q * q) * 20]; }
  const q = heavy(e) ? (k - DROP) / (1 - DROP) : k;
  if (heavy(e) && !e._land) { e._land = 1; dustAt(e); kick(sizeOf(e.type) > 1 ? 2.4 : 0.9); }
  const w = Math.sin(q * Math.PI * 2.2) * (1 - q) * 0.2;
  return [1 + w, 1 - w, 0];
}
// Cada vez que una máquina termina algo da un saltito; mientras trabaja, tiembla apenas
const WORK_T = 0.24;
function workScale(e) {
  const k = (time - e._done) / WORK_T;
  if (!(k >= 0 && k < 1)) { e._done = undefined; return null; }
  const w = Math.sin(k * Math.PI) * 0.07;
  return [1 - w * 0.6, 1 + w, 0];
}
function drawPopped(g, e, draw) {
  let p = e._pop !== undefined ? popScale(e) : e._done !== undefined ? workScale(e) : null, jx = 0;
  if (!p && e.active && kindOf(e.type) === 'miner' && !lowEnd()) { p = [1, 1, 0]; jx = Math.sin(time * 41 + e.x) * 0.45; }
  if (!p) { draw(); return; }
  const s = sizeOf(e.type) * TILE, cx = e.x * TILE + s / 2, by = (e.y * TILE) + s;
  if (p[2] > 0) { g.fillStyle = `rgba(12,16,10,${(0.34 - p[2] * 0.01).toFixed(2)})`; g.beginPath(); g.ellipse(cx, by - s * 0.3, s * 0.5, s * 0.3, 0, 0, 7); g.fill(); }
  g.save(); g.translate(cx + jx, by - p[2]); g.scale(p[0], p[1]); g.translate(-cx, -by); draw(); g.restore();
}

// ¿Se ve en la pantalla? (en casillas) Lo que pasa lejos no hace ruido ni suelta chispas
const onScreen = (x, y, pad = 1) => !simBg && view.zoom >= LOD_ZOOM && Math.abs(wdx(x - view.x / TILE)) * TILE * view.zoom < cw / 2 + pad * TILE && Math.abs(wdy(y - view.y / TILE)) * TILE * view.zoom < ch / 2 + pad * TILE;

// Una máquina terminó un producto (lo llama la simulación)
function workDone(e) {
  if (!onScreen(e.x, e.y)) return;
  e._done = time;
  const k = kindOf(e.type), s = sizeOf(e.type);
  if (lowEnd()) return;
  if (k === 'furnace' || k === 'efurnace') { burst((e.x + 0.5) * TILE, (e.y + 0.85) * TILE, 5, 55, { r: 1.5, life: 0.45, g: 150, col: '255,190,90' }); sfx('fragua', e.x, e.y); }
  else if (k === 'assembler' || k === 'assembler2') { burst((e.x + s / 2) * TILE, (e.y + 0.4) * TILE, 4, 60, { r: 1.2, life: 0.3, col: '190,225,255' }); sfx('arma', e.x, e.y); }
  else if (k === 'miner' || k === 'eminer') sfx('perfora', e.x, e.y);
}
// Lo que entra a la Nave se cuenta arriba de ella, sumado
let hubGains = [];
function hubGot(e, item) {
  if (!onScreen(e.x, e.y, 3)) return;
  if (e.type === 'hub') e._done = time;
  sfx('entrega', e.x, e.y);
  const g = hubGains.find((k) => k.it === item && k.id === e.id);
  if (g) { g.n++; g.t = Math.min(g.t, 0.3); g.kick = 1; } else { hubGains.push({ it: item, id: e.id, x: e.x + sizeOf(e.type) / 2, y: e.y - 0.2, n: 1, t: 0, kick: 1 }); if (hubGains.length > 5) hubGains.shift(); }
}
function drawHubGains(g, dt) {
  const rows = {};
  for (const f of hubGains) {
    f.t += dt; f.kick = Math.max(0, f.kick - dt * 5);
    rows[f.id] = (rows[f.id] ?? -1) + 1;
    drawCount(g, f, f.x * TILE, f.y * TILE - rows[f.id] * 17 - Math.max(0, f.t - 2) * 18, Math.min(1, (2.6 - f.t) * 2.5));
  }
  hubGains = hubGains.filter((f) => f.t < 2.6);
}

// Sonido y golpe al construir, según qué se puso
let beltNote = 0, beltAt = 0;
function placeSound(type, x, y) {
  const k = kindOf(type), s = sizeOf(type);
  if (isBelt(type) || k === 'underground' || k === 'pipe') {   // las cintas seguidas suben una escala
    beltNote = performance.now() - beltAt < 700 ? (beltNote + 1) % 8 : 0; beltAt = performance.now();
    sfxPitch = [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2][beltNote]; sfx('cinta', x, y); sfxPitch = 1;
  } else sfx(s > 1 ? 'grande' : heavy({ type }) ? 'pesado' : 'place', x, y);
}

// --------------------------- Golpes ---------------------------

// Freno cortísimo al pegar fuerte: el golpe se siente. En una sala no, porque el mundo es de todos
let hitStop = 0;
const stopFor = (t) => { if (!NET.on && OPT.temblor) hitStop = Math.max(hitStop, t); };
function hitPace(dt) {
  if (hitStop > 0) { hitStop -= dt; return dt * 0.08; }
  if (slowT > 0) { slowT -= dt; return dt * 0.3; }
  return dt;
}
// Cámara lenta cuando cae un jefe
let slowT = 0;
const slowFor = (t) => { if (!NET.on && OPT.temblor) slowT = t; };

// Un zoom chiquito que vuelve solo, para los momentos grandes
let punch = 0;
const punchNow = () => (OPT.temblor ? 1 + Math.sin(Math.min(1, punch) * Math.PI) * 0.035 : 1);

// t: el objetivo ({ kind, o, x, y }); crit y melee dicen qué golpe fue
function strikeFx(p, t, crit, melee) {
  const a = Math.atan2(wdy(t.y - p.y), wdx(t.x - p.x)), x = t.x * TILE, y = t.y * TILE - 4, dead = t.o.dead || t.o._dead;
  t.o._kb = { a, t: time, f: crit ? 11 : 6 };
  if (melee) sfx(crit ? 'golpazo' : 'golpe', t.x, t.y);
  for (let i = 0; i < (crit ? 9 : 5); i++) { const b = a + (Math.random() - 0.5) * 1.3, v = 90 + Math.random() * 120; addSpark(x, y, { vx: Math.cos(b) * v, vy: Math.sin(b) * v, r: crit ? 2.2 : 1.6, life: 0.26, col: crit ? '255,150,90' : '255,240,200' }); }
  if (crit || dead || melee) kick(dead ? 1.8 : crit ? 2 : 0.7);
  stopFor(dead ? 0.06 : crit ? 0.05 : melee ? 0.022 : 0);
}
// Empujón que se ve: el enemigo se va para atrás y vuelve (su lugar de verdad no cambia)
function knock(o) {
  const q = o._kb;
  if (!q) return null;
  const k = (time - q.t) / 0.2;
  if (!(k >= 0 && k < 1)) { o._kb = null; return null; }
  const d = Math.sin(Math.sqrt(k) * Math.PI) * q.f;
  return [Math.cos(q.a) * d, Math.sin(q.a) * d];
}
// Pedazos que saltan cuando algo muere
function gibs(x, y, color, n = 9) {
  if (!onScreen(x, y)) return;
  const col = hexToRgb(color).join(',');
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 40 + Math.random() * 90; addSpark(x * TILE, y * TILE, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, g: 300, r: 2 + Math.random() * 2.4, life: 0.5 + Math.random() * 0.3, col, add: false, flat: Math.random() * 6 }); }
  burst(x * TILE, y * TILE, 4, 26, { r: 6, grow: 14, life: 0.5, col: '150,140,125', add: false, a: 0.35 });
}
function drawSlash(g, p, x, y) {
  const k = 1 - p.swing / 0.22, a0 = p.ang - 1.25, sweep = Math.min(1, k * 2.2) * 2.5, tail = Math.max(0, k - 0.35) / 0.65 * 2.5;
  g.save(); g.translate(x, y - 4); g.globalAlpha = 1 - k * k;
  g.beginPath(); g.arc(0, 0, 27, a0 + tail, a0 + sweep); g.arc(Math.cos(p.ang) * 5, Math.sin(p.ang) * 5, 19, a0 + sweep, a0 + tail, true); g.closePath();
  g.fillStyle = '#fff6dc'; g.fill(); g.strokeStyle = 'rgba(228,87,46,0.8)'; g.lineWidth = 1.2; g.stroke();
  g.restore();
}

// --------------------------- Picar y caminar ---------------------------

// Cuánto va del golpe en curso (0 a 1): el pico baja justo cuando sale el mineral. Los árboles llevan tres hachazos
const CHOPS = 3;
function mineBeat(p) {
  if (!p.mine || p.mineT === undefined || p.mine.bush || p.mine.drink) return null;
  return p.mine.tree ? (p.mineT / handTime(CHOP_TIME) * CHOPS) % 1 : (p.mineT / handTime(HAND_MINE_TIME)) % 1;
}
// Ángulo del pico: sube despacio y cae de golpe
function pickAngle(p) {
  const k = mineBeat(p);
  if (k === null) return -1.3 + Math.sin(time * 13) * 0.75;
  return k < 0.12 ? 0.25 - k * 2 : k < 0.72 ? 0.01 - Math.sin((k - 0.12) / 0.6 * Math.PI / 2) * 2.2 : -2.19 + ((k - 0.72) / 0.28) ** 3 * 2.44;
}
let pickRun = 0;   // golpes seguidos: el sonido va subiendo
function chopFeel(p, was) {
  const n = (t) => Math.floor(t / handTime(CHOP_TIME) * CHOPS);
  if (n(p.mineT) === n(was) || n(p.mineT) >= CHOPS) return;
  treeHit(p.mine.x, p.mine.y); sfx('chop', p.mine.x, p.mine.y); chipsAt(p.mine.x + 0.5, p.mine.y + 0.75, 'wood');
}
function oreFeel(x, y) {
  pickRun = Math.min(12, pickRun + 1);
  sfxPitch = 1 + pickRun * 0.035; sfx('pick', x, y); sfxPitch = 1;
  burst((x + 0.5) * TILE, (y + 0.5) * TILE, 4, 120, { r: 1.4, life: 0.22, g: 200, col: '255,225,150' }); kick(0.55);
}
// Cada paso suena y levanta lo que hay abajo
function stepFx(p) {
  const tx = Math.floor(p.x), ty = Math.floor(p.y), e = at(tx, ty);
  if (e) { sfx('pasochapa'); return; }
  const dry = biomeDesert.length && biomeDesert[tIdx(tx, ty)] > 120, shore = !offEarth() && nearWater(tx, ty), wet = weatherNow().k > 0.3 && !!weatherWash();
  sfx(shore || wet ? 'pasoagua' : 'step');
  if (lowEnd()) return;
  const x = p.x * TILE, y = p.y * TILE + 9;
  if (shore || wet) ripple(x, y, 0.4);
  else addSpark(x, y, { vx: -Math.cos(p.ang) * 14, vy: -5, r: 2.6, grow: 9, life: 0.38, col: dry ? '205,180,130' : '150,150,105', add: false, a: 0.32 });
}

// Lo que juntaste vuela desde donde salió y se suma arriba tuyo
function gainFx(it, n, x, y) {
  if (!playerOn() || !it || n <= 0) return;
  if (flyers.length < 24) flyers.push({ it, x: x * TILE, y: y * TILE, t: 0 });
  const g = gains.find((k) => k.it === it);
  if (g) { g.n += n; g.t = Math.min(g.t, 0.25); g.kick = 1; } else gains.push({ it, n, t: 0, kick: 1 });
  if (gains.length > 4) gains.shift();
}
function chipsAt(x, y, it) {
  const c = (ITEMS[it] && ITEMS[it].color) || '#9a9a92', h = c.replace('#', ''), rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
  burst(x * TILE, y * TILE, 7, 95, { r: 2.6, life: 0.42, g: 260, col: rgb, add: false });
  burst(x * TILE, y * TILE, 3, 26, { r: 5, grow: 14, life: 0.5, col: '170,155,130', add: false, a: 0.4 });
}
// El dibujo del objeto y su «+12», con un saltito cuando sube
function drawCount(g, f, x, y, a) {
  const s = 1 + f.kick * 0.28;
  g.save(); g.globalAlpha = Math.max(0, a); g.translate(x, y); g.scale(s, s);
  drawItemSprite(g, f.it, -11, 0);
  g.font = '800 13px Punto, Overpass, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 4; g.strokeStyle = '#1d2a2c'; g.strokeText('+' + f.n, 0, 1); g.fillStyle = '#efeee6'; g.fillText('+' + f.n, 0, 1);
  g.restore();
}
function drawGains(g, dt) {
  drawHubGains(g, dt);
  const p = S.player;
  if (!p) { flyers.length = gains.length = 0; return; }
  const px = p.x * TILE, py = p.y * TILE - 14;
  for (const f of flyers) {
    f.t += dt * 2.6;
    const k = Math.min(1, f.t), e = k * k, x = f.x + wdx((px - f.x) / TILE) * TILE * e, y = f.y + wdy((py - f.y) / TILE) * TILE * e - Math.sin(k * Math.PI) * 22;
    drawItemSprite(g, f.it, x, y);
  }
  flyers = flyers.filter((f) => f.t < 1);
  let row = 0;
  for (const f of gains) {
    f.t += dt; f.kick = Math.max(0, f.kick - dt * 6);
    drawCount(g, f, px, py - 26 - row * 17 - Math.max(0, f.t - 1.5) * 20, Math.min(1, (1.9 - f.t) * 3));
    row++;
  }
  gains = gains.filter((f) => f.t < 1.9);
}

// Anillo y chispas al subir de nivel o completar un capítulo
function cheerFx(big) {
  const p = S.player;
  if (!p) return;
  effects.push({ x: p.x, y: p.y, t: 0, life: 0.9, kind: 'ring', scale: big ? 2 : 1 });
  for (const col of ['255,122,77', '240,207,122', '239,238,230']) burst(p.x * TILE, p.y * TILE - 8, big ? 22 : 9, big ? 210 : 130, { r: 3, life: big ? 1.3 : 0.8, g: 170, col, add: false });
  kick(big ? 3 : 1.5); punch = big ? 1 : 0.6;
}
const kick = (n) => { shake = Math.min(8, shake + n); };

// Restos del choque alrededor de la Nave: pedazos de chapa y tierra removida (solo adorno)
const WRECK = [[-3.6, -2.3, 0.5, 0], [-5.4, -3.6, 2.1, 1], [-7.2, -4.4, 0.9, 2], [4.4, -1.6, 1.2, 1], [-2.6, 3.1, 2.6, 2], [3.4, 3.3, 0.2, 0], [-9.6, -5.9, 1.7, 0], [6.3, 1.4, 2.9, 2]];
function drawWreck(g, hub) {
  const cx = hub.x + 1.5, cy = hub.y + 1.5;
  g.fillStyle = 'rgba(48,36,24,0.34)';
  for (let i = 0; i < 9; i++) { const x = (cx - 2.2 - i * 1.05) * TILE, y = (cy - 1.35 - i * 0.62) * TILE; if (at(Math.floor(x / TILE), Math.floor(y / TILE))) continue; g.beginPath(); g.ellipse(x, y, 25 - i * 1.6, 12 - i * 0.9, 0.53, 0, Math.PI * 2); g.fill(); }
  for (const [dx, dy, a, k] of WRECK) {
    const tx = Math.floor(cx + dx), ty = Math.floor(cy + dy);
    if (at(tx, ty) || oreAt(tx, ty)) continue;
    g.save(); g.translate((cx + dx) * TILE, (cy + dy) * TILE); g.rotate(a);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(1, 3, 13, 6, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1d2a2c'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
    if (k === 0) { g.moveTo(-12, -4); g.lineTo(6, -7); g.lineTo(12, 1); g.lineTo(-7, 5); } else if (k === 1) { g.moveTo(-9, -6); g.lineTo(9, -3); g.lineTo(5, 6); g.lineTo(-3, 2); } else { g.moveTo(-7, -3); g.lineTo(2, -6); g.lineTo(8, 0); g.lineTo(0, 5); }
    g.closePath(); g.fillStyle = k === 2 ? '#7d8691' : '#b4bcc4'; g.fill(); g.stroke();
    g.fillStyle = k === 1 ? '#e4572e' : '#8d969f'; g.fillRect(-4, -2.4, 8, 2.6);
    g.restore();
  }
}
// La Nave recién caída todavía humea
function wreckSmoke(hub, dt) {
  if ((S.launched || 0) > 0 || S.playTime > 5400) return;
  if (Math.random() < dt * 5) smoke.push({ x: (hub.x + 0.55) * TILE, y: (hub.y + 0.9) * TILE, r: 5, life: 0, max: 2.4 + Math.random() * 1.6, a: 0.3, vx: 7 + Math.random() * 6, vy: -15 - Math.random() * 8 });
  if (Math.random() < dt * 0.9) burst((hub.x + 0.6) * TILE, (hub.y + 1.3) * TILE, 4, 60, { r: 1.8, life: 0.5, g: 160 });
}

// Poca vida: los bordes laten
function hurtEdges() {
  const p = S.player, el = $('bordes');
  if (!p || !p.equip || TITLE.on || INTRO.on) { el.style.opacity = 0; return; }
  const f = p.hp / playerStats(p).maxHp, low = f < 0.35 ? (0.35 - f) / 0.35 * (0.6 + 0.25 * Math.sin(time * 6)) : 0;
  el.style.opacity = Math.max(low, p.hurtT > 0 ? p.hurtT * 2.2 : 0).toFixed(2);
}
