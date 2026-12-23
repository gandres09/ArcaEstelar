'use strict';
// =====================================================================
//  Un planeta vivo: sombras que giran con el sol, viento en los árboles y
//  el pasto, olas en la orilla, animales, lluvia que salpica y un suelo que
//  se apaga con el humo y florece cuando lo limpiás.
//  Todo es decoración: nada de esto cambia la partida ni se guarda.
//  Lo caro se dibuja una vez y después se estampa.
// =====================================================================

// Viento, olas, pasto alto, animales y sombras largas. Si el equipo no llega, se apagan antes de bajar la nitidez
let adorn = true;
const richOn = () => adorn && !lowEnd();

// --------------------------- El sol y el viento ---------------------------

// Hacia dónde cae la sombra de algo que mide 1 de alto. key cambia de a pasos: sirve para lo que se guarda dibujado
const SUN = { x: 0.35, y: 0.42, a: 0.3, key: 0 };
function updateSun() {
  if (!surfaceIsEarth()) { SUN.x = 0.6; SUN.y = 0.42; SUN.a = 0.34; SUN.key = -1; return; }
  const u = ((S.dayTime + 0.15) % 1) / 0.75, day = u < 1, w = weatherNow();   // 0 al amanecer, 1 cuando se pone
  const q = Math.round(Math.min(1, u) * 60) / 60;
  SUN.x = day ? -1.35 + q * 2.7 : 0.5;
  SUN.y = day ? 0.3 + 0.16 * Math.abs(q * 2 - 1) : 0.4;
  const edge = day ? Math.min(1, u * 9, (1 - u) * 9) : 0;
  SUN.a = (day ? 0.13 + 0.2 * edge : 0.13) * (w.kind === 'clear' ? 1 : 1 - 0.6 * w.k);
  SUN.key = day ? Math.round(q * 60) : 61;
}
const shadeInk = () => `rgba(12,16,10,${SUN.a.toFixed(3)})`;

// Ráfagas que cruzan el mapa: 0 a 1 según el lugar y el momento
function windAt(x, y) {
  const w = weatherNow(), base = w.kind === 'storm' ? 0.75 * w.k : w.kind === 'rain' ? 0.35 * w.k : 0;
  const g = Math.sin(time * 0.55 - x * 0.09 - y * 0.05) * 0.5 + 0.5;
  return Math.min(1.4, 0.18 + base + g * g * 0.55);
}

// --------------------------- Árboles ---------------------------

// Silueta para la sombra y una copia chica para cuando se mira de lejos
const TREE_SMALL = [], TREE_SHADE = [];
for (const c of TREE_SPRITES) {
  const small = document.createElement('canvas'); small.width = small.height = 72;
  small.getContext('2d').drawImage(c, 0, 0, 72, 72); TREE_SMALL.push(small);
  const sh = document.createElement('canvas'); sh.width = sh.height = 32;
  const g = sh.getContext('2d');
  g.drawImage(c, 0, 0, 32, 32); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0c100a'; g.fillRect(0, 0, 32, 32);
  TREE_SHADE.push(sh);
}
const TREE_FOOT = 46;                            // dónde toca el suelo el tronco, en el dibujo de 64
const treeHits = new Map();                      // árboles que acaban de recibir un hachazo
let falling = [];                                // árboles que se están cayendo
let treeFront = [];                              // los que tapan a tu personaje

function eachChunk(vx0, vy0, vx1, vy1, pad, fn) {
  const s = CHUNK * TILE;
  const c0 = Math.max(0, Math.floor((vx0 - pad) / s)), c1 = Math.min(Math.ceil(W / CHUNK) - 1, Math.floor((vx1 + pad) / s));
  const r0 = Math.max(0, Math.floor((vy0 - pad) / s)), r1 = Math.min(Math.ceil(H / CHUNK) - 1, Math.floor((vy1 + pad) / s));
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) fn(cx, cy);
}

function drawTree(g, t, alpha = 1) {
  const [x, y, v, sc, dx, dy] = t, bx = x * TILE + 16 + dx, by = y * TILE + 16 + dy + (TREE_FOOT - 32) * sc;
  const spr = view.zoom * dpr * sc < 1.1 ? TREE_SMALL[v] : TREE_SPRITES[v], s = 64 * sc;
  if (!richOn() && alpha === 1) { g.drawImage(spr, bx - s / 2, by - TREE_FOOT * sc, s, s); return; }
  let lean = 0;
  if (richOn()) {
    const w = windAt(x, y);
    lean = w * 0.045 + Math.sin(time * 1.7 + x * 0.9 + y * 0.6) * 0.022 * (0.4 + w);
    const h = treeHits.get(tIdx(x, y));
    if (h !== undefined) { const k = (time - h) / 0.5; if (k >= 0 && k < 1) lean += Math.sin(k * 26) * (1 - k) * 0.12; else treeHits.delete(tIdx(x, y)); }
  }
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  g.transform(1, 0, -lean, 1, bx, by);           // el pie queda quieto y la copa se inclina
  g.drawImage(spr, -s / 2, -TREE_FOOT * sc, s, s);
  g.restore();
}

function drawTrees(g, vx0, vy0, vx1, vy1) {
  treeFront = [];
  if (offEarth()) return;
  const list = [], rich = richOn(), p = playerOn() && !S.player.vehicle ? S.player : null;
  eachChunk(vx0, vy0, vx1, vy1, 70, (cx, cy) => {
    for (const t of chunkTrees(cx, cy)) {
      const px = t[0] * TILE + 16, py = t[1] * TILE + 16;
      if (px < vx0 - 70 || px > vx1 + 70 || py < vy0 - 50 || py > vy1 + 60 || at(t[0], t[1])) continue;
      list.push(t);
    }
  });
  // Primero todas las sombras, así ninguna cae encima de otra copa
  g.save();
  if (rich) {
    g.globalAlpha = SUN.a;
    for (const t of list) {
      const s = 64 * t[3];
      g.save();
      g.transform(1, 0, -SUN.x, -SUN.y, t[0] * TILE + 16 + t[4], t[1] * TILE + 16 + t[5] + (TREE_FOOT - 32) * t[3]);
      g.drawImage(TREE_SHADE[t[2]], -s / 2, -TREE_FOOT * t[3], s, s);
      g.restore();
    }
  } else {
    g.fillStyle = 'rgba(12,16,10,0.28)'; g.beginPath();
    for (const t of list) { const x = t[0] * TILE + 20 + t[4], y = t[1] * TILE + 16 + t[5] + 14 * t[3]; g.moveTo(x + 14, y); g.ellipse(x, y, 14 * t[3], 5 * t[3], 0, 0, 7); }
    g.fill();
  }
  g.restore();
  for (const t of list) {
    const foot = t[1] * TILE + 16 + t[5] + 14 * t[3], ox = t[0] * TILE + 16 + t[4];
    if (p && foot > p.y * TILE + 9 && foot < p.y * TILE + 56 && Math.abs(ox - p.x * TILE) < 27) { treeFront.push(t); continue; }
    drawTree(g, t);
  }
}
// El personaje pasa por detrás de las copas: se vuelven un poco transparentes para no perderlo
function drawTreesFront(g) { for (const t of treeFront) drawTree(g, t, 0.7); }

const LEAF = ['107,155,72', '148,173,76', '91,144,103', '77,133,96', '108,147,80', '77,127,124'];
function leavesOff(t, n, fall) {
  const s = t[3], x = t[0] * TILE + 16 + t[4], y = t[1] * TILE + 4 + t[5];
  for (let i = 0; i < n; i++) addSpark(x + (Math.random() - 0.5) * 34 * s, y + (Math.random() - 0.5) * 26 * s,
    { vx: (Math.random() - 0.3) * 46 + fall * 30, vy: -8 - Math.random() * 20, g: 34 + Math.random() * 22, r: 2.6, life: 1.1 + Math.random() * 0.7, col: LEAF[t[2]], add: false, flat: Math.random() * 6 });
}
function treeHit(x, y) {
  const t = chunkTrees(Math.floor(x / CHUNK), Math.floor(y / CHUNK)).find((q) => q[0] === x && q[1] === y);
  if (!t) return;
  treeHits.set(tIdx(x, y), time);
  leavesOff(t, 4, 0);
}
// Lo llama chopTree: el árbol cae en vez de desaparecer
function treeFell(t) {
  if (!t || view.zoom < LOD_ZOOM || Math.hypot(wdx(t[0] - view.x / TILE), wdy(t[1] - view.y / TILE)) > 40) return;
  const p = S.player, side = p && wdx(t[0] + 0.5 - p.x) < 0 ? -1 : 1;
  falling.push({ t, k: 0, side });
  if (falling.length > 12) falling.shift();
}
function drawFalling(g, dt) {
  for (const f of falling) {
    const was = f.k; f.k += dt;
    const t = f.t, s = 64 * t[3], bx = t[0] * TILE + 16 + t[4], by = t[1] * TILE + 16 + t[5] + 14 * t[3];
    const k = Math.min(1, f.k / 0.75), a = k * k * k * 1.45 * f.side, bounce = f.k > 0.75 ? Math.sin(Math.min(1, (f.k - 0.75) / 0.25) * Math.PI) * 0.07 * f.side : 0;
    if (was < 0.75 && f.k >= 0.75) {
      const hx = bx + f.side * 30 * t[3];
      leavesOff([(hx - 16) / TILE, t[1] + 0.3, t[2], t[3], 0, 0], 14, f.side);
      for (let i = 0; i < 6; i++) addSpark(hx + (Math.random() - 0.5) * 40, by, { vx: (Math.random() - 0.5) * 60, vy: -8, r: 6, grow: 16, life: 0.6, col: '176,160,128', add: false, a: 0.4 });
      sfx('cae', t[0], t[1]); kick(1.6);
    }
    g.save(); g.globalAlpha = Math.max(0, Math.min(1, (1.5 - f.k) / 0.35));
    g.translate(bx, by); g.rotate(a - bounce);
    g.drawImage(TREE_SPRITES[t[2]], -s / 2, -TREE_FOOT * t[3], s, s);
    g.restore();
  }
  falling = falling.filter((f) => f.k < 1.5);
}

// --------------------------- Pasto alto ---------------------------

const TUFTS = [0, 1, 2].map((v) => {
  const R = 3, c = document.createElement('canvas'); c.width = 26 * R; c.height = 22 * R;
  const g = c.getContext('2d'), rnd = mulberry32(300 + v); g.scale(R, R); g.lineCap = 'round';
  const cols = [['#3c5c2a', '#5f8438', '#8aa84e'], ['#38582f', '#527a3c', '#79a052'], ['#48622c', '#6d8a3e', '#98ad58']][v];
  for (let i = 0; i < 15; i++) {
    const x = 5 + rnd() * 16, h = 7 + rnd() * 9, b = (x - 13) * 0.55 + (rnd() - 0.5) * 4;
    g.strokeStyle = cols[i < 4 ? 0 : i < 8 ? 1 : 2]; g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(x, 21); g.quadraticCurveTo(x + b * 0.2, 21 - h * 0.6, x + b, 21 - h); g.stroke();
  }
  return c;
});
let tuftCache = new Map();
function chunkTufts(cx, cy) {
  const key = `${S.seed}|${cx},${cy}`;
  let l = tuftCache.get(key);
  if (l) return l;
  l = [];
  for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++) for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x++) {
    if (!inBounds(x, y) || oreAt(x, y) || cliffAt(x, y) || (biomeDesert.length && biomeDesert[tIdx(x, y)] > 70)) continue;
    if (vnoise(x, y, 6, 131) + vnoise(x, y, 2, 132) * 0.3 < 0.78 || hash(x, y, 133) > 0.42 || nearWater(x, y)) continue;
    l.push([x, y, hash(x, y, 134) * 22 + 5, hash(x, y, 135) * 16 + 14, Math.floor(hash(x, y, 136) * 3), 0.8 + hash(x, y, 137) * 0.5]);
  }
  if (tuftCache.size > 120) tuftCache.clear();
  tuftCache.set(key, l);
  return l;
}
const nearWater = (x, y) => isWaterT(x, y) || isWaterT(x + 1, y) || isWaterT(x - 1, y) || isWaterT(x, y + 1) || isWaterT(x, y - 1);
function drawTufts(g, vx0, vy0, vx1, vy1) {
  if (!richOn() || offEarth() || view.zoom < 0.6) return;
  const p = playerOn() ? S.player : null;
  eachChunk(vx0, vy0, vx1, vy1, 0, (cx, cy) => {
    for (const [x, y, dx, dy, v, sc] of chunkTufts(cx, cy)) {
      const bx = x * TILE + dx, by = y * TILE + dy;
      if (bx < vx0 - 20 || bx > vx1 + 20 || by < vy0 - 10 || by > vy1 + 24 || at(x, y)) continue;
      const w = windAt(x, y);
      let lean = w * 0.32 + Math.sin(time * 2.6 + x * 1.3 + y) * 0.08 * (0.5 + w), flat = 1;
      if (p) {   // se abre a tu paso
        const ox = bx - p.x * TILE, oy = by - p.y * TILE - 8, d = Math.hypot(ox, oy);
        if (d < 24) { const k = 1 - d / 24; lean += (ox < 0 ? -1 : 1) * k * 1.1; flat = 1 - k * 0.35; }
      }
      g.save(); g.transform(sc, 0, -lean * sc, sc * flat, bx, by);
      g.drawImage(TUFTS[v], -13, -21, 26, 22);
      g.restore();
    }
  });
}

// --------------------------- Agua ---------------------------

// Lo llama drawGround con la cantidad de agua de cada punto (n × n, cada 2 píxeles, con un punto de margen):
// guarda el contorno del agua y tres líneas paralelas a la orilla para las olas.
const SEA_LEVELS = [0.56, 0.68, 0.8, 0.92];
function traceSea(v, n) {
  const step = 2, sea = { fill: new Path2D(), rings: SEA_LEVELS.map(() => new Path2D()), any: false };
  const P = (i) => (i - 0.5) * WR;
  for (let j = 0; j + step < n; j += step) {
    let run = -1;                                // casillas llenas seguidas: un solo rectángulo
    const close = (i) => { if (run >= 0) { sea.fill.rect(P(run), P(j), P(i) - P(run), step * WR); run = -1; } };
    for (let i = 0; i + step < n; i += step) {
      const a = v[j * n + i], b = v[j * n + i + step], c = v[(j + step) * n + i + step], d = v[(j + step) * n + i];
      const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
      if (lo >= SEA_LEVELS[0]) { if (run < 0) run = i; sea.any = true; } else {
        close(i);
        if (hi > SEA_LEVELS[0]) {
          // Borde: el polígono de la parte mojada
          const pts = [], L = SEA_LEVELS[0], q = [[i, j, a], [i + step, j, b], [i + step, j + step, c], [i, j + step, d]];
          for (let k = 0; k < 4; k++) { const [x1, y1, v1] = q[k], [x2, y2, v2] = q[(k + 1) % 4]; if (v1 >= L) pts.push([x1, y1]); if ((v1 >= L) !== (v2 >= L)) { const t = (L - v1) / (v2 - v1); pts.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); } }
          pts.forEach(([x, y], k) => (k ? sea.fill.lineTo(P(x), P(y)) : sea.fill.moveTo(P(x), P(y)))); sea.fill.closePath();
          sea.any = true;
        }
      }
      if (hi >= SEA_LEVELS[0] && lo < 1) SEA_LEVELS.forEach((L, r) => {
        if (lo >= L || hi < L) return;
        const e = [], cut = (x1, y1, v1, x2, y2, v2) => { if ((v1 >= L) !== (v2 >= L)) { const t = (L - v1) / (v2 - v1); e.push(P(x1 + (x2 - x1) * t), P(y1 + (y2 - y1) * t)); } };
        cut(i, j, a, i + step, j, b); cut(i + step, j, b, i + step, j + step, c); cut(i, j + step, d, i + step, j + step, c); cut(i, j, a, i, j + step, d);
        for (let k = 0; k + 3 < e.length; k += 4) { sea.rings[r].moveTo(e[k], e[k + 1]); sea.rings[r].lineTo(e[k + 2], e[k + 3]); }
      });
    }
    close(n - 1 - ((n - 1) % step));
  }
  return sea.any ? sea : null;
}

// Red de luz del fondo: líneas donde se juntan las celdas de un mosaico que se repite sin costura
let causticTile = null;
function makeCaustic() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), rnd = mulberry32(19), pts = Array.from({ length: 13 }, () => [rnd() * N, rnd() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 1e9, b = 1e9;
    for (const [px, py] of pts) { let dx = Math.abs(x - px), dy = Math.abs(y - py); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy) * 1.5; const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const k = Math.max(0, 1 - (b - a) / 9), i = (y * N + x) * 4;
    img.data[i] = 214; img.data[i + 1] = 240; img.data[i + 2] = 240; img.data[i + 3] = k * k * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function drawSea(g, vx0, vy0, vx1, vy1) {
  if (!richOn() || offEarth()) return;
  const s = CHUNK * TILE, light = 1 - darkness() * 0.75;
  eachChunk(vx0, vy0, vx1, vy1, 0, (cx, cy) => {
    const c = chunkCache.get(cx + ',' + cy), sea = c && c._sea;
    if (!sea) return;
    causticTile = causticTile || g.createPattern(makeCaustic(), 'repeat');
    g.save(); g.translate(cx * s, cy * s);
    // Dos capas que se cruzan despacio. El dibujo se ata al mundo (512 es múltiplo de 128): no hay saltos entre sectores
    if (causticTile.setTransform) for (const [sp, sx, sy, al] of [[1, 5, 3, 0.11], [2, -7, 4, 0.08]]) {
      causticTile.setTransform(new DOMMatrix([sp, 0, 0, sp, (time * sx + Math.sin(time * 0.5) * 5) % (128 * sp), (time * sy) % (128 * sp)]));
      g.globalAlpha = al * light; g.fillStyle = causticTile; g.fill(sea.fill);
    }
    // Olas: nacen lejos de la orilla y mueren en ella
    g.strokeStyle = '#e4f1ea'; g.lineCap = 'round';
    sea.rings.forEach((r, i) => {
      const k = ((time * 0.32 + i / 4 + Math.sin(cx * 1.7 + cy) * 0.12) % 1 + 1) % 1, a = Math.sin(k * Math.PI);
      g.globalAlpha = a * a * (i ? 0.42 - i * 0.07 : 0.6) * light; g.lineWidth = 1 + a * (i ? 1.3 : 2.4);
      g.stroke(r);
    });
    g.restore();
  });
}

// --------------------------- El aire sucio apaga la tierra, el limpio la despierta ---------------------------

// Cuánto floreció el planeta: 0 al principio, 3 cuando el aire ya está limpio
function bloomLevel() {
  if (offEarth()) return 0;
  const st = stageOf();
  return st >= 3 ? 3 : st === 2 ? Math.min(2, Math.floor((S.cleanTime || 0) / CLEAN_TIME * 3)) : 0;
}
let bloomWas = '';
function checkBloom() {
  const k = S.seed + '|' + bloomLevel();
  if (bloomWas && k !== bloomWas) chunkCache.clear();
  bloomWas = k;
}
const smogCv = document.createElement('canvas');
let smogAt = -1, smogBox = null;
function drawSmog(g, vx0, vy0, vx1, vy1) {
  if (offEarth()) return;
  const cs = POLL_CELL * TILE;
  if (Math.abs(time - smogAt) > 0.5 || !smogBox || vx0 < smogBox[0] * cs || vy0 < smogBox[1] * cs || vx1 > (smogBox[0] + smogCv.width) * cs || vy1 > (smogBox[1] + smogCv.height) * cs) {
    smogAt = time;
    const x0 = Math.floor(vx0 / cs) - 2, y0 = Math.floor(vy0 / cs) - 2, w = Math.ceil(vx1 / cs) + 2 - x0, h = Math.ceil(vy1 / cs) + 2 - y0;
    smogCv.width = w; smogCv.height = h;
    const q = smogCv.getContext('2d'), img = q.createImageData(w, h);
    let any = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = ((x0 + x) % PW + PW) % PW, py = ((y0 + y) % PH + PH) % PH, v = pollution[py * PW + px] || 0, i = (y * w + x) * 4, a = Math.min(0.5, Math.max(0, v - 1.5) / 60);
      img.data[i] = 74; img.data[i + 1] = 56; img.data[i + 2] = 36; img.data[i + 3] = a * 255; any = any || a > 0.01;
    }
    q.putImageData(img, 0, 0);
    smogBox = [x0, y0, any];
  }
  if (!smogBox[2]) return;
  g.imageSmoothingEnabled = true;
  g.drawImage(smogCv, smogBox[0] * cs, smogBox[1] * cs, smogCv.width * cs, smogCv.height * cs);
}

// --------------------------- Animales ---------------------------

// Mariposas de día, pájaros que picotean y se van si te acercás, peces, y bandadas que cruzan el cielo
let critters = [], critterT = 1;
const FLY_COL = ['#f2efe6', '#efc53a', '#e2654d', '#9cc4e0'];
function spawnCritter() {
  const hw = cw / 2 / view.zoom, hh = ch / 2 / view.zoom, near = (k) => [view.x + (Math.random() - 0.5) * 2 * hw * k, view.y + (Math.random() - 0.5) * 2 * hh * k];
  const n = (k) => critters.reduce((s, c) => s + (c.k === k), 0), day = sunLevel() > 0.4 && weatherNow().k < 0.2, r = Math.random(), bloom = bloomLevel();
  const [x, y] = near(1), tx = wrapX(Math.floor(x / TILE)), ty = wrapY(Math.floor(y / TILE)), dirty = pollution[Math.floor(ty / POLL_CELL) * PW + Math.floor(tx / POLL_CELL)] > 12;
  if (!tileExplored(tx, ty)) return;
  if (isWaterT(tx, ty)) { if (n('pez') < 4 && waterDepth(tx, ty) > 1) critters.push({ k: 'pez', x, y, a: Math.random() * 6.3, t: 0, life: 7 + Math.random() * 6, jump: Math.random() < 0.4 ? 2 + Math.random() * 3 : 99 }); return; }
  if (!day || dirty || oreAt(tx, ty) || at(tx, ty)) return;
  if (r < 0.55 + bloom * 0.1) { if (n('mariposa') < 4 + bloom * 4) critters.push({ k: 'mariposa', x, y, a: Math.random() * 6.3, t: 0, life: 16 + Math.random() * 14, col: FLY_COL[Math.floor(Math.random() * 4)] }); }
  else if (r < 0.92) {
    if (n('pajaro') > 5 || treeAt(tx, ty) || (playerOn() && Math.hypot(wdx(S.player.x - x / TILE), wdy(S.player.y - y / TILE)) < 5)) return;
    for (let i = 0, m = 2 + Math.floor(Math.random() * 3); i < m; i++) critters.push({ k: 'pajaro', x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 36, t: Math.random() * 5, life: 40, side: Math.random() < 0.5 ? -1 : 1, z: 0, hop: 0 });
  } else if (!n('bandada')) critters.push({ k: 'bandada', x: view.x - hw - 80, y: view.y + (Math.random() - 0.5) * hh * 1.4, t: 0, life: (hw * 2 + 260) / 95, n: 4 + Math.floor(Math.random() * 4) });
}
function updateCritters(dt) {
  if (!richOn() || offEarth() || view.zoom < 0.6) { critters.length = 0; return; }
  critterT -= dt;
  if (critterT <= 0) { critterT = 0.5; spawnCritter(); }
  const p = playerOn() ? S.player : null, far = Math.max(cw, ch) / view.zoom;
  for (const c of critters) {
    c.t += dt;
    if (c.k === 'mariposa') { c.a += (Math.random() - 0.5) * 7 * dt; c.x += Math.cos(c.a) * 20 * dt; c.y += Math.sin(c.a) * 13 * dt; }
    else if (c.k === 'pez') {
      const nx = c.x + Math.cos(c.a) * 15 * dt, ny = c.y + Math.sin(c.a) * 15 * dt, tx = wrapX(Math.floor((nx + Math.cos(c.a) * 14) / TILE)), ty = wrapY(Math.floor((ny + Math.sin(c.a) * 14) / TILE));
      if (isWaterT(tx, ty)) { c.x = nx; c.y = ny; c.a += Math.sin(c.t * 1.3) * 0.5 * dt; } else c.a += 2.4 * dt;
      if (c.t > c.jump && c.t < c.jump + 0.6 && !c.j) { c.j = 1; ripple(c.x, c.y, 1); sfx('gota', c.x / TILE, c.y / TILE); }
      if (c.j === 1 && c.t > c.jump + 0.6) { c.j = 2; ripple(c.x, c.y, 1.4); burst(c.x, c.y, 5, 40, { r: 1.6, g: 160, life: 0.4, col: '214,236,240', add: false }); }
    } else if (c.k === 'pajaro') {
      if (!c.away) {
        c.hop -= dt; if (c.hop < -1.2 && Math.random() < dt * 1.5) { c.hop = 0.2; c.side = Math.random() < 0.5 ? -1 : 1; }
        if (c.hop > 0) c.x += c.side * 26 * dt;
        if (c.t > c.life || (p && Math.hypot(wdx(p.x - c.x / TILE) * TILE, wdy(p.y - c.y / TILE) * TILE) < 82)) { c.away = 1; c.side = p && wdx(c.x / TILE - p.x) < 0 ? -1 : 1; c.t = 0; c.life = 4; c.vx = c.side * (110 + Math.random() * 50); sfx('aleteo', c.x / TILE, c.y / TILE); }
      } else { c.x += c.vx * dt; c.y -= 12 * dt; c.z += 62 * dt; }
    } else if (c.k === 'bandada') { c.x += 95 * dt; c.y -= 9 * dt; }
    if (Math.abs(c.x - view.x) > far + 300 || Math.abs(c.y - view.y) > far + 300) c.t = 1e9;
  }
  critters = critters.filter((c) => c.t < c.life || (c.k === 'pajaro' && !c.away && c.t < 1e8));
}
function drawBird(g, c) {
  g.save(); g.translate(c.x, c.y);
  g.fillStyle = `rgba(12,16,10,${0.25 / (1 + c.z * 0.02)})`; g.beginPath(); g.ellipse(c.z * 0.4, 0, 4.5, 1.8, 0, 0, 7); g.fill();
  g.translate(0, -c.z - (c.hop > 0 ? Math.sin(c.hop / 0.2 * Math.PI) * 4 : 0)); g.scale(c.side, 1); g.strokeStyle = INK; g.lineWidth = 0.9;
  const peck = !c.away && Math.sin(c.t * 2.3 + c.x) > 0.6 ? 0.5 : 0;
  g.fillStyle = '#6d5a48'; g.beginPath(); g.moveTo(-8, -4.5); g.lineTo(-3, -5.5); g.lineTo(-3, -2.5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#8a735a'; g.beginPath(); g.ellipse(0, -4, 4.4, 3, peck * 0.6, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#e6d3b0'; g.beginPath(); g.ellipse(1.2, -3, 2.6, 1.7, peck * 0.6, 0, 7); g.fill();
  g.fillStyle = '#a5533a'; g.beginPath(); g.arc(3.6, -7 + peck * 7, 2.3, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#efb02e'; g.beginPath(); g.moveTo(5.6, -7.6 + peck * 7); g.lineTo(8.6, -6.6 + peck * 9); g.lineTo(5.6, -6 + peck * 7); g.fill();
  if (c.away) { const w = Math.sin(c.t * 34); g.fillStyle = '#6d5a48'; g.beginPath(); g.moveTo(-3, -5); g.lineTo(2, -5); g.lineTo(-3, -5 - w * 9); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
}
function drawCritters(g, sky) {
  for (const c of critters) {
    const k = Math.min(1, c.t * 1.5, (c.life - c.t) * 1.5);
    if (sky !== (c.k === 'bandada' || !!c.away)) continue;
    if (c.k === 'mariposa') {
      const w = Math.abs(Math.sin(c.t * 13)), z = 9 + Math.sin(c.t * 3) * 4;
      g.globalAlpha = Math.max(0, k) * 0.22; g.fillStyle = '#0c100a'; g.beginPath(); g.ellipse(c.x + 3, c.y, 2.4, 1.1, 0, 0, 7); g.fill();
      g.globalAlpha = Math.max(0, k); g.fillStyle = c.col; g.beginPath(); g.ellipse(c.x - 2.1 * w, c.y - z, 2.5 * w + 0.3, 2.9, 0.3, 0, 7); g.ellipse(c.x + 2.1 * w, c.y - z, 2.5 * w + 0.3, 2.9, -0.3, 0, 7); g.fill();
      g.fillStyle = INK; g.fillRect(c.x - 0.5, c.y - z - 2.2, 1, 4.4);
    } else if (c.k === 'pez') {
      const j = c.t > c.jump && c.t < c.jump + 0.6 ? (c.t - c.jump) / 0.6 : -1;
      g.save(); g.globalAlpha = Math.max(0, k) * (j >= 0 ? 1 : 0.32); g.translate(c.x, c.y - (j >= 0 ? Math.sin(j * Math.PI) * 20 : 0)); g.rotate(j >= 0 ? (Math.cos(c.a) < 0 ? Math.PI + (0.9 - j * 1.8) : -0.9 + j * 1.8) : c.a);
      g.fillStyle = j >= 0 ? '#d98b4a' : '#0f2f3a'; const w = Math.sin(c.t * 9) * 2.4;
      g.beginPath(); g.ellipse(0, 0, 7, 2.8, 0, 0, 7); g.moveTo(-6, 0); g.lineTo(-11, -3 + w); g.lineTo(-11, 3 + w); g.closePath(); g.fill();
      g.restore();
    } else if (c.k === 'pajaro') { g.globalAlpha = c.away ? Math.max(0, Math.min(1, (c.life - c.t))) : 1; drawBird(g, c); }
    else if (c.k === 'bandada') {
      for (let i = 0; i < c.n; i++) {
        const r = Math.ceil(i / 2), x = c.x - r * 24, y = c.y + (i % 2 ? r : -r) * 15, w = Math.sin(c.t * 8 + i * 0.9);
        g.globalAlpha = 0.16; g.strokeStyle = '#0c100a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 40, y + 92); g.lineTo(x + 47, y + 96); g.lineTo(x + 54, y + 92); g.stroke();
        g.globalAlpha = 0.95; g.strokeStyle = '#26302f'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - 9, y - 4 * w); g.quadraticCurveTo(x - 4, y - 3 * w - 2, x, y); g.quadraticCurveTo(x + 4, y - 3 * w - 2, x + 9, y - 4 * w); g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
}

// --------------------------- Gotas, ondas y polen ---------------------------

let ripples = [];
function ripple(x, y, s) { if (ripples.length < 90) ripples.push({ x, y, s, t: 0 }); }
function updateAir(dt) {
  for (const r of ripples) r.t += dt;
  ripples = ripples.filter((r) => r.t < 0.7);
  if (!richOn() || offEarth() || view.zoom < 0.5 || TITLE.still) return;
  const w = weatherNow(), wet = w.kind === 'rain' || w.kind === 'storm' ? w.k : 0, spot = () => [view.x + (Math.random() - 0.5) * cw / view.zoom, view.y + (Math.random() - 0.5) * ch / view.zoom];
  if (wet > 0.1) for (let n = dt * wet * Math.min(110, cw * ch / 6500); n > 0; n--) if (Math.random() < n) {
    const [x, y] = spot(), tx = wrapX(Math.floor(x / TILE)), ty = wrapY(Math.floor(y / TILE));
    if (isWaterT(tx, ty)) ripple(x, y, 0.55); else { ripple(x, y, 0.28); if (Math.random() < 0.5) addSpark(x, y, { vx: (Math.random() - 0.5) * 30, vy: -34, g: 210, r: 1.2, life: 0.26, col: '205,224,240', add: false, a: 0.8 }); }
  }
  // Polen al sol y alguna hoja que se lleva el viento
  if (wet < 0.1 && sunLevel() > 0.3 && Math.random() < dt * 5) { const [x, y] = spot(); addSpark(x, y, { vx: 9 + Math.random() * 12, vy: -3 + Math.random() * 6, r: 1.5, life: 4, col: '255,244,196', fly: Math.random() * 6 }); }
  if (Math.random() < dt * (0.35 + (w.kind === 'storm' ? 5 * w.k : 0))) {
    const [x, y] = spot(), near = chunkTrees(Math.floor(wrapX(x / TILE) / CHUNK), Math.floor(wrapY(y / TILE) / CHUNK));
    if (near && near.length > 3) { const t = near[Math.floor(Math.random() * near.length)]; if (t[2] < 3) addSpark(t[0] * TILE + 16, t[1] * TILE, { vx: 34 + Math.random() * 40, vy: 4, g: 5, r: 2.7, life: 3, col: LEAF[t[2]], add: false, flat: Math.random() * 6 }); }
  }
}
function drawRipples(g) {
  if (!ripples.length) return;
  g.strokeStyle = '#dcebf2';
  for (const r of ripples) { const k = r.t / 0.7; g.globalAlpha = (1 - k) * 0.6; g.lineWidth = 1.2; g.beginPath(); g.ellipse(r.x, r.y, (2 + k * 15) * r.s, (1 + k * 8) * r.s, 0, 0, 7); g.stroke(); }
  g.globalAlpha = 1;
}

// --------------------------- Fuego de la caída ---------------------------

// Los primeros minutos quedan focos prendidos entre los restos de la Nave
const FIRES = [[-3.3, -2.1, 1], [-5.2, -3.4, 0.75], [4.3, -1.4, 0.6], [-7, -4.3, 0.5]];
const fireLeft = () => (S.launched || TITLE.on && S.playTime > 1 || !surfaceIsEarth() ? 0 : Math.max(0, Math.min(1, (330 - S.playTime) / 90)));
function drawFires(g, hub, dt) {
  const k = fireLeft();
  if (k <= 0) return;
  for (const [i, [dx, dy, s]] of FIRES.entries()) {
    const x = (hub.x + 1.5 + dx) * TILE, y = (hub.y + 1.5 + dy) * TILE;
    if (at(Math.floor(x / TILE), Math.floor(y / TILE))) continue;
    const q = s * k * (0.9 + 0.1 * Math.sin(time * 11 + i * 2));
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.34 * k; g.drawImage(glowSprite('255,130,50'), x - 46 * q, y - 40 * q, 92 * q, 70 * q); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (const [col, w, h] of [['#e4572e', 8, 22], ['#f39a2e', 5.4, 15], ['#ffe39a', 2.8, 8]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(x - w * q, y);
      const f = (n) => Math.sin(time * (8 + n) + i * 3 + n) * 2.6 * q;
      g.quadraticCurveTo(x - w * q * 1.15, y - h * q * 0.5, x + f(1), y - h * q + f(3)); g.quadraticCurveTo(x + w * q * 1.15, y - h * q * 0.5, x + w * q, y); g.quadraticCurveTo(x, y + 4 * q, x - w * q, y); g.fill();
    }
    if (dt && richOn() && Math.random() < dt * 5 * s) addSpark(x, y - 10, { vx: (Math.random() - 0.3) * 24, vy: -40 - Math.random() * 26, r: 1.5, life: 1.2, col: '255,170,60' });
    if (dt && Math.random() < dt * 2.4 * s) smoke.push({ x, y: y - 14, r: 4, life: 0, max: 2.6, a: 0.26 * k, vx: 9, vy: -20 });
  }
}

// --------------------------- Luz de cámara ---------------------------

const VIGNETTE = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 34, 64, 64, 92);
  r.addColorStop(0, 'rgba(8,14,22,0)'); r.addColorStop(0.55, 'rgba(8,14,22,0.12)'); r.addColorStop(1, 'rgba(8,14,22,0.62)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return c;
})();
// Rayos de sol inclinados, para el amanecer y el atardecer
let shaftTile = null;
function makeShafts() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), rnd = mulberry32(8);
  for (let i = 0; i < 7; i++) {
    const x = rnd() * 256, w = 12 + rnd() * 34, a = 0.25 + rnd() * 0.5;
    for (const o of [-256, 0, 256]) { const l = g.createLinearGradient(x + o - w, 0, x + o + w, 0); l.addColorStop(0, 'rgba(255,226,160,0)'); l.addColorStop(0.5, `rgba(255,226,160,${a})`); l.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = l; g.fillRect(x + o - w, 0, w * 2, 128); }
  }
  return c;
}
function shaftLevel() {
  if (!surfaceIsEarth() || weatherNow().k > 0.3) return 0;
  const t = S.dayTime, bump = (a, b) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0);
  return Math.max(bump(0.44, 0.58), bump(0.9, 1), t < 0.08 ? 1 - t / 0.08 : 0);
}
function drawLens(g, lw, lh, k) {
  const s = shaftLevel();
  if (s > 0.02) {
    shaftTile = shaftTile || makeShafts();
    const w = 760 * k, dir = S.dayTime > 0.3 && S.dayTime < 0.7 ? -1 : 1, off = (((-view.x * 0.6 + time * 4) * k) % w + w) % w;
    g.save(); g.globalAlpha = s * 0.24; g.transform(1, 0, -0.55 * dir, 1, dir > 0 ? lh * 0.55 : 0, 0);
    for (let x = off - w * 2; x < lw + lh * 0.55; x += w) g.drawImage(shaftTile, x, 0, w, lh);
    g.restore();
  }
  g.globalAlpha = 0.75; g.drawImage(VIGNETTE, 0, 0, lw, lh); g.globalAlpha = 1;
}

// Linterna: un haz que se deshace en los bordes, mirando a la derecha
const BEAM = (() => {
  const N = 160, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x / N, dy = y / N - 0.5, d = Math.hypot(dx, dy), a = Math.abs(Math.atan2(dy, dx)) / 0.62, i = (y * N + x) * 4;
    const v = Math.max(0, 1 - d) ** 0.6 * Math.max(0, 1 - a * a) * Math.min(1, d * 9 + 0.25);
    img.data[i] = 255; img.data[i + 1] = 232; img.data[i + 2] = 170; img.data[i + 3] = Math.min(1, v * 1.25) * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
})();
function drawBeam(g, x, y, len, ang) { g.save(); g.translate(x, y); g.rotate(ang); g.drawImage(BEAM, 0, -len / 2, len, len); g.restore(); }
