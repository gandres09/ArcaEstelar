'use strict';
// =====================================================================
//  Ambiente: luces, atardeceres, nubes, chispas, agua que brilla y bichitos
//  de luz. Todo es decoración: nada de esto cambia la partida.
//  Los degradés se dibujan una sola vez y después se estampan (es mucho
//  más rápido que rehacerlos en cada cuadro).
// =====================================================================

// Mancha redonda de luz, del color pedido, que se apaga hacia el borde
const glowCache = {};
function glowSprite(rgb) {
  if (glowCache[rgb]) return glowCache[rgb];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, a] of [[0, 1], [0.25, 0.72], [0.5, 0.36], [0.75, 0.1], [1, 0]]) grd.addColorStop(k, `rgba(${rgb},${a})`);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return (glowCache[rgb] = c);
}
// Hueco de luz en la noche: más parejo en el centro
const HOLE = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(0.35, 'rgba(0,0,0,0.88)'); grd.addColorStop(0.7, 'rgba(0,0,0,0.42)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return c;
})();

// Color de la luz de cada edificio
const LIGHT_COLOR = { lamp: '255,214,140', hub: '255,206,130', shipyard: '160,205,255', starport: '170,160,255', pista: '255,206,130', fusion_plant: '130,220,255',
  miner: '255,196,110', eminer: '150,205,255', assembler: '255,214,150', assembler2: '255,214,150', furnace: '255,130,50', generator: '255,150,70', boiler: '255,140,60', efurnace: '255,150,90', laser: '170,150,255', beacon: '130,180,255', lab: '110,200,255', uplink: '255,140,90', foundry: '255,120,40', reactor: '120,255,140' };

// Equipo que ya bajó la calidad al mínimo para no trabarse: se le ahorran los adornos
const lowEnd = () => quality <= 0.75;
const surfaceIsEarth = () => !S.surface || S.surface === 'earth';

// Resplandor de colores: se suma en el mismo lienzo chico de la noche (g), así no cuesta otra pasada.
// k: escala del lienzo; dark: cuánta oscuridad hay
function drawGlows(g, visible, dark, k, lw, lh) {
  g.globalCompositeOperation = 'lighter';
  for (const [e, ox, oy] of visible) {
    const kind = kindOf(e.type), col = LIGHT_COLOR[kind];
    if (!col) continue;
    let r = kind === 'lab' && e.working ? 1.6 : lightRadius(e);
    if (!r) continue;
    const fire = kind === 'furnace' || kind === 'boiler' || kind === 'generator';
    if (fire) r = 2.6;
    const s = sizeOf(e.type) / 2, rad = r * TILE * k * 0.85;
    const sx = ((e.x + s) * TILE + ox - view.x) * k + lw / 2, sy = ((e.y + s) * TILE + oy - view.y) * k + lh / 2;
    if (sx + rad < 0 || sy + rad < 0 || sx - rad > lw || sy - rad > lh) continue;
    g.globalAlpha = Math.min(1, dark * (fire ? 0.55 + 0.12 * Math.sin(time * 9 + e.x * 3.1 + e.y * 1.7) : 0.2));
    g.drawImage(glowSprite(col), sx - rad, sy - rad, rad * 2, rad * 2);
  }
  if (folkOn() && townLevel()) for (const [dx, dy] of TOWN_LAMPS) {   // los faroles de la aldea
    const sx = ((S.folk.camp.x + dx) * TILE - view.x) * k + lw / 2, sy = ((S.folk.camp.y + dy - 1) * TILE - view.y) * k + lh / 2, rad = 4.2 * TILE * k;
    if (sx + rad < 0 || sy + rad < 0 || sx - rad > lw || sy - rad > lh) continue;
    g.globalAlpha = Math.min(1, dark * 0.6);
    g.drawImage(glowSprite('255,206,130'), sx - rad, sy - rad, rad * 2, rad * 2);
  }
  g.globalAlpha = 1;
}

// Color del cielo según la hora: rosado al amanecer, naranja al atardecer
function skyTint() {
  if (!surfaceIsEarth()) return null;
  const t = S.dayTime, bump = (a, b) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0);
  const sunset = bump(0.47, 0.64), dawn = bump(0.84, 0.999);
  if (sunset > 0.01) return `rgba(255,105,60,${(0.15 * sunset).toFixed(3)})`;
  if (dawn > 0.01) return `rgba(255,150,130,${(0.17 * dawn).toFixed(3)})`;
  return null;
}

// --------------------------- Sombras de nubes ---------------------------

let cloudTile = null;
function makeClouds() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), rnd = mulberry32(77), sp = glowSprite('10,16,30');
  for (let i = 0; i < 9; i++) {
    const bx = rnd() * 256, by = rnd() * 256;
    for (let j = 0; j < 7; j++) {
      const x = bx + (rnd() - 0.5) * 70, y = by + (rnd() - 0.5) * 34, r = 16 + rnd() * 22;
      g.globalAlpha = 0.5;
      // Se repite en los bordes para que el mosaico no tenga costura
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) g.drawImage(sp, x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  return c;
}
// Se dibujan en el lienzo chico de la luz (g), que mide lw × lh y tiene escala k
function drawClouds(g, lw, lh, k) {
  if (!surfaceIsEarth() || view.zoom < 0.3 || lowEnd()) return false;
  const w = weatherNow(), a = 0.22 * sunLevel() * (w.kind === 'clear' ? 1 : 1 - 0.8 * w.k);
  if (a < 0.02) return false;
  cloudTile = cloudTile || makeClouds();
  const size = 60 * TILE * k, mod = (v) => ((v % size) + size) % size;
  const x0 = mod((time * 14 - view.x) * k + lw / 2) - size, y0 = mod((time * 5 - view.y) * k + lh / 2) - size;
  g.globalAlpha = a;
  for (let y = y0; y < lh; y += size) for (let x = x0; x < lw; x += size) g.drawImage(cloudTile, x, y, size, size);
  g.globalAlpha = 1;
  return true;
}

// --------------------------- Agua ---------------------------

// Destellos que aparecen y se van sobre el agua (y brasas sobre la lava)
function drawWaterShine(g, vx0, vy0, vx1, vy1) {
  const x0 = Math.max(0, Math.floor(vx0 / TILE)), x1 = Math.min(W - 1, Math.floor(vx1 / TILE));
  const y0 = Math.max(0, Math.floor(vy0 / TILE)), y1 = Math.min(H - 1, Math.floor(vy1 / TILE));
  if ((x1 - x0) * (y1 - y0) > 5000) return;
  const night = darkness(), water = new Path2D();
  let any = false;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const o = oreAt(x, y);
    if (o !== 'water' && o !== 'lava') continue;
    const h = hash(x, y, 91), k = (time * 0.35 + h * 7) % 1;
    if (o === 'lava') {
      if (h > 0.3) continue;
      const r = 10 + 14 * Math.sin(k * Math.PI);
      g.globalAlpha = 0.5 * Math.sin(k * Math.PI);
      g.drawImage(glowSprite('255,190,70'), x * TILE + h * 60 - r, y * TILE + 16 - r, r * 2, r * 2);
      continue;
    }
    if (h > 0.45) continue;
    const len = 9 * Math.sin(k * Math.PI), px = x * TILE + 16 + Math.sin(time * 0.7 + y) * 4 + (h - 0.2) * 30, py = y * TILE + 6 + ((h * 97) % 1) * 20;
    water.moveTo(px - len, py); water.quadraticCurveTo(px, py - 2.5, px + len, py);
    any = true;
  }
  g.globalAlpha = 1;
  if (!any) return;
  g.strokeStyle = `rgba(225,242,255,${0.34 - night * 0.22})`; g.lineWidth = 1.4; g.lineCap = 'round';
  g.stroke(water);
  g.lineCap = 'butt';
}

// --------------------------- Chispas, polvo y bichitos de luz ---------------------------

let sparks = [];      // en coordenadas del mundo
let shake = 0;
function addSpark(x, y, o) {
  if (sparks.length > 350) sparks.shift();
  sparks.push({ x, y, vx: 0, vy: 0, g: 0, r: 2, t: 0, life: 0.6, col: '255,190,80', add: true, ...o });
}
function burst(x, y, n, speed, o) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
    addSpark(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...o, life: (o.life || 0.6) * (0.6 + Math.random() * 0.7) });
  }
}
// Polvo al construir o desarmar
function dustAt(e) {
  const s = sizeOf(e.type) * TILE;
  for (let i = 0; i < 5 + s / 12; i++) {
    const side = i % 4, k = Math.random() * s;
    addSpark(e.x * TILE + (side === 0 ? 0 : side === 1 ? s : k), e.y * TILE + (side === 2 ? 0 : side === 3 ? s : k),
      { vx: (side === 0 ? -1 : side === 1 ? 1 : 0) * 26 + Math.random() * 8 - 4, vy: (side === 2 ? -1 : side === 3 ? 1 : 0) * 26 - 6, r: 5 + Math.random() * 4, grow: 12, life: 0.45, col: '190,170,135', add: false, a: 0.42 });
  }
}

function updateSparks(visible, dt) {
  if (!lowEnd()) for (const e of visible) {
    if (!e.active) continue;
    const k = kindOf(e.type);
    if ((k === 'furnace' || k === 'foundry') && Math.random() < dt * 1.3) {
      const s = sizeOf(e.type) * TILE;
      addSpark(e.x * TILE + s * 0.5 + (Math.random() - 0.5) * 8, e.y * TILE + s * 0.45, { vx: (Math.random() - 0.5) * 22, vy: -26 - Math.random() * 20, g: 26, r: 1.8, life: 0.9, col: '255,170,60' });
    } else if ((k === 'miner' || k === 'eminer') && Math.random() < dt * 1.1) {
      addSpark((e.x + 0.5) * TILE, (e.y + 0.7) * TILE, { vx: (Math.random() - 0.5) * 34, vy: -12 - Math.random() * 12, g: 60, r: 2.4, grow: 4, life: 0.6, col: '170,155,130', add: false, a: 0.5 });
    }
  }
  // Bichitos de luz, en las noches despejadas
  if (surfaceIsEarth() && darkness() > 0.4 && view.zoom > 0.55 && weatherNow().kind === 'clear' && Math.random() < dt * 5) {
    const x = view.x + (Math.random() - 0.5) * cw / view.zoom, y = view.y + (Math.random() - 0.5) * ch / view.zoom, tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tileExplored(tx, ty) && !at(tx, ty) && !oreAt(tx, ty)) addSpark(x, y, { vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 12, r: 3.4, life: 3.8, col: '200,255,110', fly: Math.random() * 6 });
  }
  for (const p of sparks) {
    p.t += dt; p.vy += p.g * dt;
    if (p.fly !== undefined) { p.x += Math.sin(p.t * 2.2 + p.fly) * 14 * dt; p.y += Math.cos(p.t * 1.7 + p.fly) * 11 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.grow) p.r += p.grow * dt;
  }
  sparks = sparks.filter((p) => p.t < p.life);
  shake = Math.max(0, shake - dt * 14); punch = Math.max(0, punch - dt * 2.4);
}
function drawSparks(g) {
  for (const p of sparks) {
    const k = p.t / p.life, r = p.r * (p.add ? 2.4 : 1);
    if (p.flat !== undefined) {   // hojas y pedazos: dan vueltas mientras caen
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = Math.min(1, (1 - k) * 2.5); g.fillStyle = `rgb(${p.col})`;
      g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * (0.25 + 0.6 * Math.abs(Math.sin(p.t * 6 + p.flat))), p.flat + p.t * 3, 0, 7); g.fill();
      continue;
    }
    g.globalAlpha = Math.max(0, p.fly !== undefined ? Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(p.t * 5)) : (1 - k) * (p.a || 1));
    g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
    g.drawImage(glowSprite(p.col), p.x - r, p.y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// --------------------------- Cables prolijos ---------------------------

// Entre todos los postes que se alcanzan, se dibujan solo los cables necesarios para unirlos
// (los más cortos). La electricidad funciona igual que antes: esto es solo lo que se ve.
function tidyWires(all) {
  const root = new Map(), key = (x, y) => tIdx(wrapX(x), wrapY(y));
  const find = (k) => { let r = k; while (root.has(r)) r = root.get(r); while (root.has(k)) { const n = root.get(k); root.set(k, r); k = n; } return r; };
  const len = (w) => (w[2] - w[0]) ** 2 + (w[3] - w[1]) ** 2;
  return [...all].sort((a, b) => len(a) - len(b)).filter((w) => {
    const a = find(key(w[0], w[1])), b = find(key(w[2], w[3]));
    if (a === b) return false;
    root.set(a, b);
    return true;
  });
}

// --------------------------- Cintas en caché ---------------------------

// Cada tipo de cinta se dibuja una vez por dirección y por posición de los nervios, y después se estampa
const BELT_FRAMES = 16, beltCache = new Map();
function drawBelt(g, e, cx, cy, t, speed, rail, stripe) {
  const f = Math.floor(((t * speed * TILE) % 8) / 8 * BELT_FRAMES), z = view.zoom * dpr, res = z > 1.3 ? 3 : z > 0.7 ? 2 : 1;
  const turn = beltTurn(e), key = `${rail}${e.dir}${turn}|${f}|${res}`;
  let c = beltCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = TILE * res;
    const q = c.getContext('2d');
    q.scale(res, res);
    if (turn) drawBeltTurn(q, e, TILE / 2, TILE / 2, f / BELT_FRAMES * 8, rail, stripe, turn);
    else drawBeltBase(q, e, TILE / 2, TILE / 2, f / BELT_FRAMES * 8 / (speed * TILE), speed, rail, stripe);
    beltCache.set(key, c);
  }
  g.drawImage(c, cx - TILE / 2, cy - TILE / 2, TILE, TILE);
}

// Lo mismo con los objetos que viajan en las cintas (con su sombrita)
const itemCache = new Map();
function drawItemSprite(g, item, x, y) {
  const res = view.zoom * dpr > 0.7 ? 4 : 1.5, key = item + res;
  let c = itemCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 16 * res;
    const q = c.getContext('2d');
    q.scale(res, res);
    q.fillStyle = 'rgba(0,0,0,0.35)';
    q.beginPath(); q.ellipse(9, 10.4, 5, 3.4, 0, 0, Math.PI * 2); q.fill();
    drawItem(q, item, 8, 7.6, 4.9);
    itemCache.set(key, c);
  }
  g.drawImage(c, x - 8, y - 8, 16, 16);
}

// Edificios quietos (postes, lámparas, paneles…): se dibujan una vez y se copian
const STILL = new Set(['pole', 'mediumpole', 'bigpole', 'lamp', 'solar']);
const stillCache = new Map();
function drawStill(g, e, x0, y0, art) {
  const z = view.zoom * dpr, res = z > 1.8 ? 4 : z > 0.9 ? 2.5 : 1.5, key = `${e.type}${e.lit ? 1 : 0}|${res}|${SUN.key}`;
  let c = stillCache.get(key);
  if (!c) {
    if (stillCache.size > 60) stillCache.clear();   // la sombra cambia con la hora: lo viejo ya no sirve
    c = document.createElement('canvas'); c.width = 84 * res; c.height = 56 * res;
    const q = c.getContext('2d'); q.scale(res, res); q.translate(26, 12);
    art(q, e, 0); stillCache.set(key, c);
  }
  g.drawImage(c, x0 - 26, y0 - 12, 84, 56);
}
