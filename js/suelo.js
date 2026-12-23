'use strict';
// =====================================================================
//  Suelo: pasto, arena, orillas redondeadas y árboles.
//  Cada sector (16 × 16 casillas) se pinta una vez y queda guardado.
// =====================================================================

const GR = 8;                    // cada cuántos píxeles se calcula el color de la tierra
const WR = 2;                    // detalle de la orilla
const groundTmp = document.createElement('canvas'), waterTmp = document.createElement('canvas');
const WET = [140, 122, 82], SEABED = [112, 158, 150];

// Cuánta agua hay en un punto, mezclando las cuatro casillas de alrededor
function waterField(x, y) {
  const fx = x - 0.5, fy = y - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const w = (a, b) => (isWaterT(a, b) ? 1 : 0);
  return (w(x0, y0) * (1 - tx) + w(x0 + 1, y0) * tx) * (1 - ty) + (w(x0, y0 + 1) * (1 - tx) + w(x0 + 1, y0 + 1) * tx) * ty;
}

function drawGround(g, cx, cy) {
  const size = CHUNK * TILE, ox = cx * CHUNK, oy = cy * CHUNK;
  // 1) Color de la tierra: pocos puntos, agrandados con suavizado
  const n = size / GR + 2, img = new ImageData(n, n), px = img.data;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
    const x = ox + (i - 0.5) * GR / TILE, y = oy + (j - 0.5) * GR / TILE;
    let c = terrainAt(x, y);
    const og = oreGroundAt(x, y);
    if (og) c = mixRgb(c, og[0], og[1] * 0.8);
    const q = (hash(wrapX(Math.floor(x * 4)), Math.floor(y * 4), 2) - 0.5) * 5;
    px[k] = c[0] + q; px[k + 1] = c[1] + q; px[k + 2] = c[2] + q; px[k + 3] = 255;
  }
  groundTmp.width = groundTmp.height = n; groundTmp.getContext('2d').putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(groundTmp, -GR, -GR, n * GR, n * GR);
  // 2) Agua con la orilla redondeada
  let any = false, sea = null;
  const T = CHUNK + 4, wet = new Uint8Array(T * T), dep = new Float32Array(T * T);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const x = ox + i - 2, y = oy + j - 2, w = isWaterT(x, y);
    wet[j * T + i] = w ? 1 : 0; dep[j * T + i] = w ? waterDepth(x, y) : -0.4; any = any || w;
  }
  if (any) {
    const m = size / WR + 2, wi = new ImageData(m, m), wp = wi.data, lv = new Float32Array(m * m);
    for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++, k += 4) {
      const lx = (i - 0.5) * WR / TILE + 1.5, ly = (j - 0.5) * WR / TILE + 1.5;   // en la red de casillas, corrida 2
      const x0 = Math.floor(lx), y0 = Math.floor(ly), tx = lx - x0, ty = ly - y0, a = y0 * T + x0;
      const f = (wet[a] * (1 - tx) + wet[a + 1] * tx) * (1 - ty) + (wet[a + T] * (1 - tx) + wet[a + T + 1] * tx) * ty;
      if (f <= 0) continue;
      const x = ox + lx - 1.5, y = oy + ly - 1.5;
      const v = f >= 1 ? 1 : f + (vnoise(x, y, 0.8, 21) - 0.5) * 0.3 + (vnoise(x, y, 2.6, 22) - 0.5) * 0.16;
      lv[j * m + i] = v;
      let c, al = 1;
      if (v < 0.24) continue;
      if (v < 0.47) { const t = (v - 0.24) / 0.23; al = Math.min(1, t * 1.7); c = t > 0.72 ? mixRgb(SAND, WET, (t - 0.72) / 0.28) : SAND; const q = (hash(i, j, 9) - 0.5) * 9; c = [c[0] + q, c[1] + q, c[2] + q]; }
      else if (v < 0.525) c = [214, 230, 222];
      else {
        const d = Math.max(0, Math.min(2, (dep[a] * (1 - tx) + dep[a + 1] * tx) * (1 - ty) + (dep[a + T] * (1 - tx) + dep[a + T + 1] * tx) * ty + (vnoise(x, y, 3, 13) - 0.5) * 0.5));
        c = d < 1 ? mixRgb(WATER_SHALLOW, WATER_MID, d) : mixRgb(WATER_MID, WATER_DEEP, d - 1);
        if (v < 0.86) c = mixRgb(SEABED, c, (v - 0.525) / 0.335);
        else if (v < 0.9 && f < 1 && vnoise(x, y, 1.4, 23) > 0.52) c = mixRgb(c, [214, 230, 222], 0.35);   // segunda línea de espuma, cortada
      }
      wp[k] = c[0]; wp[k + 1] = c[1]; wp[k + 2] = c[2]; wp[k + 3] = al * 255;
    }
    waterTmp.width = waterTmp.height = m; waterTmp.getContext('2d').putImageData(wi, 0, 0);
    g.drawImage(waterTmp, -WR, -WR, m * WR, m * WR);
    sea = traceSea(lv, m);
  }
  // 3) Matas de pasto: aparecen juntas, en manchones
  if (S && (S.surface === 'moon' || S.surface === 'vulcan')) return null;
  const blades = [new Path2D(), new Path2D(), new Path2D()];
  for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
    const gx = ox + x, gy = oy + y;
    if (!inBounds(gx, gy) || oreAt(gx, gy) || cliffAt(gx, gy)) continue;
    const dry = biomeDesert.length ? biomeDesert[tIdx(gx, gy)] / 255 : 0;
    if (dry > 0.35) continue;
    const den = vnoise(gx, gy, 5, 31) + vnoise(gx, gy, 2, 32) * 0.4;
    if (den < 0.62) continue;
    for (let k = 0, q = den > 1 ? 4 : den > 0.8 ? 2 : 1; k < q; k++) {
      const bx = x * TILE + hash(gx, gy, 60 + k) * 32, by = y * TILE + 4 + hash(gx, gy, 70 + k) * 28;
      if (any && waterField(ox + bx / TILE, oy + by / TILE) > 0.12) continue;
      const h = 5 + hash(gx, gy, 75 + k) * 5, p = blades[k % 3];
      for (const [dx, l] of [[-3.4, 0.62], [-1.5, 0.95], [0.6, 1], [2.8, 0.7]]) { p.moveTo(bx + dx * 0.35, by); p.quadraticCurveTo(bx + dx * 0.5, by - h * l * 0.6, bx + dx, by - h * l); }
    }
  }
  g.lineWidth = 1.2; g.lineCap = 'round';
  g.strokeStyle = 'rgba(18,36,16,0.38)'; g.save(); g.translate(1, 1); for (const p of blades) g.stroke(p); g.restore();
  ['rgba(104,142,62,0.85)', 'rgba(78,116,50,0.9)', 'rgba(134,160,78,0.75)'].forEach((c, i) => { g.strokeStyle = c; g.stroke(blades[i]); });
  g.lineCap = 'butt';
  return sea;
}

// Flores: un manojo con tallos, en vez de puntos sueltos
function flowers(g, x, y, px, py) {
  const col = ['#f2efe6', '#efc53a', '#b98ad6', '#e2654d'][Math.floor(hash(x >> 2, y >> 2, 91) * 4)];
  const n = 3 + Math.floor(hash(x, y, 89) * 3);
  for (let k = 0; k < n; k++) {
    const fx = px + 8 + hash(x, y, 92 + k) * 16, fy = py + 10 + hash(x, y, 95 + k) * 14;
    g.strokeStyle = 'rgba(40,70,34,0.9)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(fx, fy + 6); g.lineTo(fx, fy); g.stroke();
    g.fillStyle = col; for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) { g.beginPath(); g.arc(fx + dx, fy + dy, 1.25, 0, 7); g.fill(); }
    g.fillStyle = '#6b4a1e'; g.beginPath(); g.arc(fx, fy, 0.9, 0, 7); g.fill();
  }
}

// Barranco: arriba piedra clara y, donde termina, la pared
function drawCliff(g, x, y, px, py) {
  const C = (dx, dy) => cliffAt(x + dx, y + dy);
  const L = C(-1, 0), R = C(1, 0), U = C(0, -1), D = C(0, 1);
  const x0 = px + (L ? 0 : 3), x1 = px + TILE - (R ? 0 : 3), y0 = py + (U ? 0 : 2), y1 = py + TILE - (D ? 0 : 2), fy = D ? y1 : y1 - 15;
  if (!D) { g.fillStyle = 'rgba(12,16,10,0.3)'; g.fillRect(x0 + 2, y1 - 2, x1 - x0, 5); }
  if (!R) { g.fillStyle = 'rgba(12,16,10,0.22)'; g.fillRect(x1, y0 + 4, 4, y1 - y0 - 4); }
  g.fillStyle = '#9a8c74'; g.fillRect(x0, y0, x1 - x0, fy - y0);
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? 'rgba(255,244,220,0.1)' : 'rgba(40,30,20,0.1)'; const w = 5 + hash(x, y, 130 + k) * 9; g.fillRect(x0 + hash(x, y, 134 + k) * (x1 - x0 - w), y0 + hash(x, y, 138 + k) * Math.max(1, fy - y0 - 4), w, 3); }
  if (!D) {
    // Pared: columnas de roca de distinto tono
    for (let cx = x0, k = 0; cx < x1; k++) {
      const w = Math.min(x1 - cx, 5 + hash(x, y, 120 + k) * 6), t = 0.75 + hash(x, y, 126 + k) * 0.4, lip = hash(x, y, 150 + k) * 3;
      g.fillStyle = rgbStr([94 * t, 80 * t, 63 * t]); g.fillRect(cx, fy - lip, w, y1 - fy + lip - hash(x, y, 156 + k) * 2);
      g.fillStyle = 'rgba(20,14,10,0.5)'; g.fillRect(cx, fy - lip, 1, y1 - fy + lip);
      g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillRect(cx, fy - lip, w, 1.2);
      cx += w;
    }
  }
  g.fillStyle = INK; if (!L) g.fillRect(x0 - 0.8, y0, 1.2, y1 - y0); if (!R) g.fillRect(x1 - 0.4, y0, 1.2, y1 - y0);
  if (!U) { g.fillRect(x0, y0 - 0.8, x1 - x0, 1.2); g.fillStyle = 'rgba(255,248,228,0.4)'; g.fillRect(x0, y0 + 0.4, x1 - x0, 1.4); }
}

// --------------------------- Árboles ---------------------------

// Seis dibujos: 0 a 2 con copa redonda, 3 a 5 pinos. Se ven de costado, con tronco
const TREE_SPRITES = [];
(function makeTreeSprites() {
  const RES = 2.5;
  for (let v = 0; v < 6; v++) {
    const c = document.createElement('canvas');
    c.width = c.height = 64 * RES;
    const g = c.getContext('2d'); g.scale(RES, RES);
    const rnd = mulberry32(v * 97 + 5);
    const trunk = (w, y0) => { g.fillStyle = INK; g.fillRect(32 - w / 2 - 1, y0, w + 2, 47 - y0); g.fillStyle = '#7a5636'; g.fillRect(32 - w / 2, y0, w, 46 - y0); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(32 + w * 0.05, y0, w * 0.45, 46 - y0); };
    if (v < 3) {
      const [dk, md, lt] = [['#2f5a2e', '#477a37', '#6b9b48'], ['#4d6a26', '#6d8c32', '#94ad4c'], ['#27523f', '#3a6e4e', '#5b9067']][v];
      trunk(5, 34);
      // Copa: bultos de hojas de atrás para adelante
      const blobs = [[32, 26, 11], [23, 30, 8], [41, 30, 8], [27, 21, 8], [37, 20, 8.4], [32, 33, 8]].map(([x, y, r]) => [x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 3, r + rnd() * 1.5]);
      const all = (dx, dy, q) => { g.beginPath(); for (const [x, y, r] of blobs) { g.moveTo(x + dx + r * q, y + dy); g.arc(x + dx, y + dy, r * q, 0, 7); } g.fill(); };
      g.fillStyle = INK; g.beginPath(); for (const [x, y, r] of blobs) { g.moveTo(x + r + 1, y); g.arc(x, y, r + 1, 0, 7); } g.fill();
      g.fillStyle = dk; all(0, 0, 1);
      g.fillStyle = md; all(-1.2, -2.2, 0.82);
      g.fillStyle = lt; for (const [x, y, r] of blobs) if (y < 31) { g.beginPath(); g.ellipse(x - 2.4, y - 3.6, r * 0.42, r * 0.3, -0.4, 0, 7); g.fill(); }
      // Hojas sueltas
      for (let i = 0; i < 16; i++) { const [x, y, r] = blobs[Math.floor(rnd() * 6)], a = rnd() * 6.3, d = rnd() * r * 0.75; g.fillStyle = rnd() > 0.5 ? lt : dk; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.6, 0.9, a, 0, 7); g.fill(); }
    } else {
      const [dk, md, lt] = [['#1f4a3a', '#2f6449', '#4d8560'], ['#31532f', '#48713a', '#6c9350'], ['#20434a', '#305d61', '#4d7f7c']][v - 3];
      trunk(4, 38);
      for (const [y, w, h] of [[41, 13, 15], [31, 10.6, 14], [21.5, 7.6, 14]]) {
        const tier = (gr) => { g.beginPath(); g.moveTo(32, y - h - gr); g.lineTo(32 + w + gr, y + gr * 0.6); for (let i = 1; i <= 4; i++) { const x = 32 + w - i * w / 2; g.quadraticCurveTo(x + w / 4, y + (i % 2 ? 4 : 3) + gr, x - (i === 4 ? gr : 0), y + gr * 0.6); } g.closePath(); };
        g.fillStyle = INK; tier(1.1); g.fill();
        g.fillStyle = dk; tier(0); g.fill();
        g.save(); tier(0); g.clip(); g.fillStyle = md; g.beginPath(); g.moveTo(32, y - h); g.lineTo(32 + w * 0.35, y + 5); g.lineTo(32 - w - 2, y + 5); g.closePath(); g.fill();
        g.strokeStyle = lt; g.lineWidth = 1.3; g.beginPath(); g.moveTo(31, y - h + 2); g.lineTo(32 - w * 0.72, y - 1.5); g.stroke(); g.restore();
      }
    }
    TREE_SPRITES.push(c);
  }
})();
