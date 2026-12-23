'use strict';
// =====================================================================
//  Edificios con volumen: se ven un poco de costado, con techo y frente.
//  Cada función dibuja en coordenadas propias: (0,0) es la esquina de
//  arriba a la izquierda y el edificio ocupa s × s píxeles.
// =====================================================================

const INK = '#17191c';
const PAL = {
  acero: ['#a4aaa8', '#6d7473'], grafito: ['#565c60', '#363b3f'], crema: ['#ddd5c0', '#a69c84'], ocre: ['#d79b2b', '#94661a'],
  ladrillo: ['#a85a42', '#74392a'], azul: ['#4d7f9c', '#2f5469'], verde: ['#6f8f5c', '#48623c'], violeta: ['#80688f', '#544363'],
  turquesa: ['#4f9b93', '#2f6761'], madera: ['#b07c46', '#75502c'], oscuro: ['#3b4146', '#24282c'], oliva: ['#7d8260', '#535740'],
};

// Sombra en el piso: gira y se estira con la hora (SUN, en planeta.js)
function castShadow(g, x, y, w, h, off = 5) {
  // La base del edificio, corrida hacia donde el sol la estira
  const k = off * 2.6, dx = SUN.x * k, dy = SUN.y * k, yb = y + h * 0.35, l = x + 0.5, r = x + w - 0.5, b = y + h - 0.5;
  g.fillStyle = shadeInk();
  g.beginPath();
  if (dx >= 0) { g.moveTo(l, b); g.lineTo(l + dx, b + dy); g.lineTo(r + dx, b + dy); g.lineTo(r + dx, yb + dy); g.lineTo(r, yb); }
  else { g.moveTo(r, b); g.lineTo(r + dx, b + dy); g.lineTo(l + dx, b + dy); g.lineTo(l + dx, yb + dy); g.lineTo(l, yb); }
  g.closePath(); g.fill();
}

// Cuerpo: techo claro arriba y frente oscuro abajo. alto = cuánto frente se ve
function block(g, x, y, w, h, alto, pal, { r = 2.5, seam = true, shadow = true } = {}) {
  const [top, front] = pal;
  if (shadow) castShadow(g, x, y, w, h);
  g.fillStyle = INK; rrect(g, x - 0.8, y - 0.8, w + 1.6, h + 1.6, r + 0.8); g.fill();
  g.fillStyle = front; rrect(g, x, y, w, h, r); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, y + h - 2.5, w, 2.5);
  g.fillStyle = top; rrect(g, x, y, w, h - alto, r); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x + 1.5, y + 0.6, w - 3, 1.2); g.fillRect(x + 0.4, y + 1.5, 1, h - alto - 3);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + w - 1.4, y + 1.5, 1.4, h - alto - 2);
  if (seam) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + h - alto - 0.6, w, 1.2); }
}

// Boca de salida: una canaleta de metal en el borde, con la punta pintada
function spout(g, s, dir) {
  g.save();
  g.translate(s / 2, s / 2); g.rotate(dir * Math.PI / 2);
  const e = s / 2;
  g.fillStyle = INK; g.fillRect(e - 6.5, -6, 7.5, 12);
  g.fillStyle = '#8e9493'; g.fillRect(e - 6, -5, 6.5, 10);
  g.fillStyle = '#efb02e'; g.beginPath(); g.moveTo(e - 4.6, -4); g.lineTo(e - 0.4, 0); g.lineTo(e - 4.6, 4); g.closePath(); g.fill();
  g.restore();
}
const lamp8 = (g, x, y, col, r = 1.4) => { g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 0.8, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const disc = (g, x, y, r, fill, line = 1) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
function vents(g, x, y, w, n, gap = 2.2) { g.fillStyle = 'rgba(0,0,0,0.45)'; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w, 1); }
function chimney(g, x, y, h, w = 5) {
  g.fillStyle = INK; g.fillRect(x - 0.8, y - 0.8, w + 1.6, h + 0.8);
  g.fillStyle = '#5b5f60'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 0.6, y, 1.3, h);
  g.fillStyle = '#17191c'; g.beginPath(); g.ellipse(x + w / 2, y + 0.4, w / 2, 1.5, 0, 0, 7); g.fill();
}
// Cartel del producto: un vidrio oscuro con el objeto adentro
function showcase(g, x, y, r, item) {
  g.fillStyle = INK; rrect(g, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2, 2.5); g.fill();
  g.fillStyle = '#26302f'; rrect(g, x - r, y - r, r * 2, r * 2, 2); g.fill();
  if (item) drawItem(g, item, x, y, r * 0.72);
  else { g.fillStyle = '#efb02e'; g.fillRect(x - 3.5, y - 0.8, 1.8, 1.8); g.fillRect(x - 0.9, y - 0.8, 1.8, 1.8); g.fillRect(x + 1.7, y - 0.8, 1.8, 1.8); }
  g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r * 0.3, y - r); g.lineTo(x - r, y + r * 0.3); g.closePath(); g.fill();
}
function meter(g, x, y, w, f, col = '#8fd05a') {
  g.fillStyle = INK; g.fillRect(x - 0.8, y - 0.8, w + 1.6, 3.6);
  g.fillStyle = '#2b3130'; g.fillRect(x, y, w, 2);
  if (f > 0) { g.fillStyle = col; g.fillRect(x, y, w * Math.min(1, f), 2); }
}
function fanWheel(g, x, y, r, a, blades, col) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.fillStyle = col; g.beginPath();
  for (let i = 0; i < blades; i++) { const b = i * Math.PI * 2 / blades; g.moveTo(0, 0); g.arc(0, 0, r, b, b + Math.PI / blades * 1.05); }
  g.fill(); g.restore();
}
function cog(g, x, y, r, a, col) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath();
  for (let i = 0; i < 32; i++) { const b = i * Math.PI / 16, q = (i >> 1) % 2 ? r : r * 0.78; if (i) g.lineTo(Math.cos(b) * q, Math.sin(b) * q); else g.moveTo(q, 0); }
  g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(0, 0, r * 0.28, 0, 7); g.fill();
  g.restore();
}

const BUILD_ART = {
  // Taladro: torre de perforación con la mecha que sube y baja
  miner(g, e, t) {
    const elec = e.type !== 'miner', p = elec ? PAL.azul : PAL.ocre;
    block(g, 3, 12, 26, 18, 7, p);
    spout(g, 32, e.dir);
    const k = e.active ? Math.sin(t * (elec ? 11 : 7)) * 1.6 : 0;
    // Pozo y mecha
    disc(g, 16, 17, 6.2, '#221d18');
    g.save(); g.translate(16, 16 + k); g.fillStyle = '#c4cac8'; g.fillRect(-1.8, -13, 3.6, 13);
    g.fillStyle = INK; const tw = e.active ? (t * 14) % 4 : 0; for (let i = 0; i < 3; i++) g.fillRect(-1.8, -11 + i * 4 + tw, 3.6, 1);
    g.fillStyle = '#8e9493'; g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.lineTo(0, 5); g.closePath(); g.fill(); g.restore();
    // Torre
    const leg = (x1, y1, x2, y2) => { g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = p[0]; g.lineWidth = 1.9; g.stroke(); };
    leg(7, 21, 12.5, 1); leg(25, 21, 19.5, 1); leg(8.8, 13, 23.2, 13);
    g.fillStyle = INK; g.fillRect(9.5, -2.5, 13, 5.5); g.fillStyle = elec ? '#d8dcd8' : '#f0c04a'; g.fillRect(10.4, -1.7, 11.2, 3.8);
    vents(g, 6, 25.5, 8, 2); lamp8(g, 25, 26.8, e.active ? '#a5e05f' : '#7a3a2c');
  },
  // Horno: bóveda de ladrillo (o chapa) con chimenea y boca de fuego al frente
  furnace(g, e, t) {
    const steel = e.type === 'steelfurnace', p = steel ? PAL.acero : PAL.ladrillo;
    chimney(g, 21, -5, 14);
    block(g, 2.5, 4, 27, 26, 13, p, { r: 5 });
    if (!steel) {
      g.fillStyle = 'rgba(60,22,14,0.4)';
      for (let r = 0; r < 3; r++) { g.fillRect(3, 7 + r * 3.6, 26, 0.8); for (let c = 0; c < 4; c++) g.fillRect(6 + c * 7 - (r % 2) * 3, 7 + r * 3.6 - 3, 0.8, 3); }
      for (let r = 0; r < 3; r++) g.fillRect(3, 20 + r * 3.6, 26, 0.8);
    } else { g.fillStyle = 'rgba(0,0,0,0.35)'; for (const x of [6, 26]) for (const y of [7, 13, 20, 26]) g.fillRect(x - 0.7, y, 1.4, 1.4); }
    fireMouth(g, 16, 28.6, 7, e, t);
    if (e.dir !== undefined) spout(g, 32, e.dir);
  },
  efurnace(g, e, t) {
    block(g, 2.5, 3, 27, 27, 11, PAL.acero);
    const k = e.active ? 0.7 + 0.3 * Math.sin(t * 7 + e.x) : 0;
    g.fillStyle = INK; rrect(g, 7, 6, 18, 9, 2); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = e.active ? `rgba(255,${110 + k * 90},50,${0.6 + k * 0.4})` : '#5a3a30'; g.fillRect(8.6, 7.6 + i * 2.4, 14.8, 1.3); }
    vents(g, 6, 22, 9, 3); lamp8(g, 25, 24.5, e.active ? '#a5e05f' : '#7a3a2c');
    spout(g, 32, e.dir);
  },
  // Ensambladora: mesa con engranajes a la vista y la pantalla de lo que arma
  assembler(g, e, t) { assembler(g, e, t, PAL.azul, 1); },
  assembler2(g, e, t) { assembler(g, e, t, e.type === 'assembler3' ? PAL.turquesa : PAL.violeta, e.type === 'assembler3' ? 3 : 2); },
  chem(g, e, t) {
    const p = PAL.verde;
    block(g, 2, 9, 28, 21, 9, p);
    // Dos tanques
    for (const [x, h, r] of [[8.5, 17, 5], [24, 13, 4.4]]) {
      g.fillStyle = INK; rrect(g, x - r - 0.8, 17 - h - 0.8, r * 2 + 1.6, h + 1.6, 4); g.fill();
      g.fillStyle = '#c9cec4'; rrect(g, x - r, 17 - h, r * 2, h, 4); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + r * 0.35, 17 - h + 2, r * 0.6, h - 3);
      const b = e.active ? (Math.sin(t * 3 + x) + 1) * 1.4 : 0;
      g.fillStyle = '#20302a'; g.fillRect(x - 1.5, 20 - h, 3, h - 6); g.fillStyle = e.active ? '#a5e05f' : '#5f7a4e'; g.fillRect(x - 1.5, 21 - h + b, 3, h - 7 - b);
    }
    showcase(g, 16, 14.5, 4.4, e.recipe && RECIPES[e.recipe].out);
    if (e.recipe) meter(g, 6, 25, 20, e.prog / RECIPES[e.recipe].time);
    spout(g, 32, e.dir);
  },
  // Laboratorio: invernadero de vidrio con un tubo que gira adentro
  lab(g, e, t) {
    block(g, 2, 8, 28, 22, 9, PAL.crema);
    const on = e.active, k = on ? 0.6 + 0.4 * Math.sin(t * 5 + e.x) : 0;
    g.fillStyle = INK; g.beginPath(); g.ellipse(16, 14, 11.4, 9.6, 0, 0, 7); g.fill();
    g.fillStyle = on ? `rgb(${60 + k * 50},${150 + k * 50},${165 + k * 40})` : '#456870'; g.beginPath(); g.ellipse(16, 14, 10.3, 8.6, 0, 0, 7); g.fill();
    // Hélice
    g.lineWidth = 1.7; g.lineCap = 'round';
    for (const s of [0, Math.PI]) { g.strokeStyle = s ? '#f3efe2' : '#efb02e'; g.beginPath(); for (let i = 0; i <= 10; i++) { const x = 16 + Math.sin(i * 0.62 + s + (on ? t * 3 : 0.4)) * 4.2, y = 7.5 + i * 1.25; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    g.lineCap = 'butt';
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(16, 14, 8, 3.5, 4.5); g.stroke();
    g.fillStyle = '#2b3130'; g.fillRect(6, 23.5, 20, 4); g.fillStyle = on ? '#a5e05f' : '#5f6a58'; for (let i = 0; i < 5; i++) g.fillRect(7.4 + i * 3.8, 24.6, 2.2, 1.8);
  },
  generator(g, e, t) {
    chimney(g, 23, -4, 13);
    block(g, 2, 6, 28, 24, 11, PAL.grafito);
    g.fillStyle = '#d79b2b'; g.fillRect(2, 15, 28, 2.4); g.fillStyle = INK; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(3 + i * 6, 17.4); g.lineTo(6 + i * 6, 15); g.lineTo(8 + i * 6, 15); g.lineTo(5 + i * 6, 17.4); g.fill(); }
    disc(g, 11, 11.5, 0.1, INK, 0); cog(g, 10.5, 10.5, 4.2, e.active ? t * 6 : 0, '#a4aaa8');
    fireMouth(g, 11, 28.4, 5, e, t);
    drawBolt(g, 23.5, 23.5, 4.4, '#f3c63a');
  },
  boiler(g, e, t) {
    chimney(g, 22, -5, 14);
    block(g, 2, 14, 28, 16, 9, PAL.grafito);
    // Caldera: cilindro acostado
    g.fillStyle = INK; rrect(g, 3, 1.5, 26, 16.5, 8); g.fill();
    const c = g.createLinearGradient(0, 2, 0, 18); c.addColorStop(0, '#d98f5e'); c.addColorStop(0.35, '#b96a3c'); c.addColorStop(1, '#6e3b22');
    g.fillStyle = c; rrect(g, 3.9, 2.4, 24.2, 14.7, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)'; for (const x of [10, 21]) g.fillRect(x, 2.4, 1.4, 14.7);
    disc(g, 16.2, 9, 3.2, '#efe8d6'); g.strokeStyle = '#b3321f'; g.lineWidth = 1; g.beginPath(); g.moveTo(16.2, 9); g.lineTo(16.2 + Math.cos(e.active ? -0.6 + Math.sin(t * 3) * 0.2 : -2.6) * 2.4, 9 + Math.sin(e.active ? -0.6 : -2.6) * 2.4); g.stroke();
    fireMouth(g, 16, 29, 5, e, t);
    if (e.active) puff(g, 24.5, -6, t, e.x);
    spout(g, 32, e.dir);
  },
  steam_engine(g, e, t) {
    block(g, 2, 8, 28, 22, 9, PAL.acero);
    disc(g, 11.5, 12, 9, '#3b4146', 1.4);
    g.save(); g.translate(11.5, 12); g.rotate(e.active ? t * 7 : 0.3); g.strokeStyle = '#d8dcd8'; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, 6.6, 0, 7); for (let i = 0; i < 5; i++) { const a = i * 1.257; g.moveTo(0, 0); g.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6); } g.stroke(); g.restore();
    disc(g, 11.5, 12, 1.9, '#efb02e');
    const k = e.active ? Math.sin(t * 7) * 2.5 : 0;
    g.fillStyle = INK; g.fillRect(21, 4, 6.5, 13); g.fillStyle = '#b96a3c'; g.fillRect(21.8, 7 + k, 4.9, 6);
    drawBolt(g, 25, 25.4, 3.6, '#f3c63a'); vents(g, 5, 24, 9, 2);
    spout(g, 32, e.dir);
  },
  solar(g, e) {
    castShadow(g, 2, 8, 28, 20);
    g.fillStyle = INK; g.fillRect(14.5, 18, 3, 12); g.fillRect(9, 28, 14, 2);
    g.fillStyle = INK; g.beginPath(); g.moveTo(3.5, 2); g.lineTo(28.5, 2); g.lineTo(31.5, 24); g.lineTo(0.5, 24); g.closePath(); g.fill();
    const c = g.createLinearGradient(0, 2, 32, 24); c.addColorStop(0, '#5f97c0'); c.addColorStop(0.45, '#2c5683'); c.addColorStop(1, '#1d3a60');
    g.fillStyle = c; g.beginPath(); g.moveTo(4.6, 3.2); g.lineTo(27.4, 3.2); g.lineTo(30, 22.4); g.lineTo(2, 22.4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(220,235,245,0.55)'; g.lineWidth = 0.8; g.beginPath();
    for (let i = 1; i < 4; i++) { g.moveTo(4.6 + i * 5.7, 3.2); g.lineTo(2 + i * 7, 22.4); }
    for (const [y, a] of [[9, 3.8], [15.5, 2.9]]) { g.moveTo(a, y); g.lineTo(32 - a, y); }
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(9, 3.2); g.lineTo(15, 3.2); g.lineTo(8, 22.4); g.lineTo(2, 22.4); g.closePath(); g.fill();
  },
  accumulator(g, e) {
    const f = Math.min(1, (e.stored || 0) / BUILDINGS.accumulator.capacity);
    block(g, 4, 3, 24, 27, 17, PAL.grafito);
    for (const x of [10, 22]) { disc(g, x, 6, 2.6, '#b96a3c'); }
    g.fillStyle = INK; g.fillRect(8, 15.5, 16, 12); 
    for (let i = 0; i < 4; i++) { const on = f * 4 > i + 0.05; g.fillStyle = on ? (f > 0.25 ? '#a5e05f' : '#efb02e') : '#30383a'; g.fillRect(9 + i * 3.7, 16.7, 2.9, 9.6); }
  },
  lamp(g, e) {
    g.strokeStyle = shadeInk(); g.lineWidth = 4; g.beginPath(); g.moveTo(16, 28.5); g.lineTo(16 + SUN.x * 17, 28.5 + SUN.y * 17); g.stroke();
    g.fillStyle = INK; g.fillRect(14.2, 8, 3.8, 20); g.fillStyle = '#6d7473'; g.fillRect(15, 9, 2.2, 18.5);
    g.fillStyle = INK; rrect(g, 11, 26, 10, 3.6, 1.5); g.fill();
    if (e.lit) { g.globalAlpha *= 0.8; g.drawImage(glowSprite('255,226,150'), 0, -9, 32, 32); g.globalAlpha /= 0.8; }
    g.fillStyle = INK; g.beginPath(); g.moveTo(9.5, 6); g.lineTo(12.5, -0.5); g.lineTo(19.5, -0.5); g.lineTo(22.5, 6); g.closePath(); g.fill();
    g.fillStyle = '#a4aaa8'; g.beginPath(); g.moveTo(11.2, 5); g.lineTo(13.4, 0.6); g.lineTo(18.6, 0.6); g.lineTo(20.8, 5); g.closePath(); g.fill();
    g.fillStyle = INK; rrect(g, 11, 5.6, 10, 6.4, 3); g.fill(); g.fillStyle = e.lit ? '#fff0b8' : '#8c8a78'; rrect(g, 12, 6, 8, 5, 2.4); g.fill();
  },
  chest(g, e) { crate(g, e, PAL.madera, 200, '#efb02e'); },
  steelchest(g, e) { crate(g, e, PAL.acero, 800, '#d8dcd8'); },
  woodchest(g, e) { crate(g, e, ['#c39560', '#8a6238'], 100, null); },
  providerchest(g, e) {
    const c = { providerchest: ['#c4543e', '#88321f'], requesterchest: ['#4d7f9c', '#2f5469'], storagechest: ['#d2b03c', '#927722'], activechest: ['#80688f', '#544363'], bufferchest: ['#6f8f5c', '#48623c'] }[e.type] || PAL.acero;
    crate(g, e, c, 400, '#efe8d6');
    if (e.req) { const k = Object.keys(e.req)[0]; if (k) drawItem(g, k, 16, 9.5, 4.4); }
  },
  // Muro: bloques que se unen con los de al lado
  wall(g, e) {
    const same = (dx, dy) => { const n = e.id && at(e.x + dx, e.y + dy); return n && kindOf(n.type) === 'wall'; };
    const L = same(-1, 0), R = same(1, 0), D = same(0, 1), U = same(0, -1);
    const x0 = L ? 0 : 2.5, x1 = R ? 32 : 29.5, y0 = U ? -4 : 0, y1 = D ? 28 : 30;
    castShadow(g, x0, y0, x1 - x0, y1 - y0, 4);
    g.fillStyle = INK; g.fillRect(x0 - (L ? 0 : 0.8), y0 - (U ? 0 : 0.8), x1 - x0 + (L ? 0 : 0.8) + (R ? 0 : 0.8), y1 - y0 + 0.8);
    const fy = D ? y1 : 20;
    g.fillStyle = '#b9b19d'; g.fillRect(x0, y0, x1 - x0, fy - y0);
    g.fillStyle = 'rgba(255,255,255,0.3)'; if (!U) g.fillRect(x0, y0, x1 - x0, 1.2);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(16, y0, 0.9, fy - y0); g.fillRect(x0, 9, x1 - x0, 0.9);
    if (!D) {
      g.fillStyle = '#7f7765'; g.fillRect(x0, 20, x1 - x0, 10);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x0, 19.6, x1 - x0, 1); g.fillRect(x0, 24.6, x1 - x0, 0.9); g.fillRect(10.5, 20, 0.9, 4.6); g.fillRect(21.5, 25, 0.9, 5); g.fillRect(5.5, 25, 0.9, 5);
    }
  },
  pole(g, e) {
    const med = e.type === 'mediumpole';
    g.strokeStyle = shadeInk(); g.lineWidth = 3; g.beginPath(); g.moveTo(16, 29); g.lineTo(16 + SUN.x * 19, 29 + SUN.y * 19); g.stroke();
    const beam = (x, y, w, h, c) => { g.fillStyle = INK; g.fillRect(x - 0.8, y - 0.8, w + 1.6, h + 1.6); g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y, w > h ? w : 1, w > h ? 1 : h); };
    const c = med ? '#a4aaa8' : '#96683a';
    beam(14.4, -4, 3.2, 33, c); beam(5.5, 5.5, 21, 2.8, c); if (med) beam(8.5, 11, 15, 2.2, c);
    for (const x of [7, 25]) { g.fillStyle = INK; g.fillRect(x - 2.2, 1.6, 4.4, 4.4); g.fillStyle = med ? '#efb02e' : '#cfe3dc'; g.fillRect(x - 1.4, 2.3, 2.8, 3); }
  },
  bigpole(g) {
    g.strokeStyle = shadeInk(); g.lineWidth = 4; g.beginPath(); g.moveTo(16, 30); g.lineTo(16 + SUN.x * 20, 30 + SUN.y * 20); g.stroke();
    const l = (pts, w) => { for (const [col, ww] of [[INK, w + 1.6], ['#a4aaa8', w]]) { g.strokeStyle = col; g.lineWidth = ww; g.beginPath(); for (const [a, b, c, d] of pts) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); } };
    l([[6, 30, 13.5, -4], [26, 30, 18.5, -4], [8, 21, 24.5, 21], [10, 12, 22, 12], [8, 21, 22, 12], [24.5, 21, 10, 12], [13, -4, 19, -4], [3, 4, 29, 4]], 1.5);
    for (const x of [4.5, 27.5]) lamp8(g, x, 6.5, '#efb02e', 1.5);
  },
  turret(g, e) {
    const laser = e.type === 'laser', p = laser ? PAL.violeta : PAL.oliva;
    // Bolsas de arena alrededor
    castShadow(g, 2, 8, 28, 22);
    for (const [x, y] of [[6, 10], [26, 10], [5, 18], [27, 18], [8, 26], [16, 28], [24, 26]]) { g.beginPath(); g.ellipse(x, y, 5.2, 3.6, 0, 0, 7); g.fillStyle = laser ? '#8e8a94' : '#b5a076'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke(); }
    disc(g, 16, 18, 9.6, p[1], 1.4); disc(g, 16, 14.5, 8.8, p[0], 1.2);
    const a = e.aim || -Math.PI / 2;
    g.save(); g.translate(16, 13.5); g.rotate(a);
    for (const oy of laser ? [0] : [-3, 3]) { const w = laser ? 5 : 3; g.fillStyle = INK; g.fillRect(2, oy - w / 2 - 0.8, 15.5, w + 1.6); g.fillStyle = laser ? '#cfc9d8' : '#8e9493'; g.fillRect(2, oy - w / 2, 14.6, w); g.fillStyle = laser ? '#8be0e4' : '#3b4146'; g.fillRect(13.6, oy - w / 2, 3, w); }
    g.restore();
    disc(g, 16, 13, 4.6, laser ? '#efe8d6' : '#d79b2b', 1.1); g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(14.6, 11.6, 1.4, 0, 7); g.fill();
    if (!laser && e.id && !e.ammo && !e.shots) noAmmo(g, 16, 29);
  },
  inserter(g, e) {
    const def = BUILDINGS[e.type], R = def.reach || 1, col = TYPE_COLOR[e.type] || '#e0b84a';
    g.fillStyle = 'rgba(12,16,10,0.28)'; g.beginPath(); g.ellipse(18, 20, 9, 6, 0, 0, 7); g.fill();
    disc(g, 16, 17, 7.4, '#3b4146', 1); disc(g, 16, 15.6, 6.6, '#6d7473', 0.9);
    const ph = e.hold ? e.t : (e.ret || 0), [dx, dy] = DIRS[e.dir], reach = 12 + (R - 1) * 20;
    const ex = 16 + dx * (-reach + 2 * reach * ph), ey = 16 + dy * (-reach + 2 * reach * ph), lift = Math.sin(ph * Math.PI) * 5;
    const mx = (16 + ex) / 2 - dy * 5, my = (16 + ey) / 2 + dx * 5 - 6 - lift, hy = ey - lift;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = 5.4; g.beginPath(); g.moveTo(16, 14); g.lineTo(mx, my); g.lineTo(ex, hy - 1.5); g.stroke();
    g.strokeStyle = col; g.lineWidth = 3.4; g.stroke();
    g.lineCap = 'butt'; g.lineJoin = 'miter';
    disc(g, mx, my, 1.8, '#d8dcd8', 0.8); disc(g, 16, 14, 2.6, '#d8dcd8', 0.9);
    g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ex - 3, hy + 1.5); g.lineTo(ex - 3, hy - 1.5); g.lineTo(ex + 3, hy - 1.5); g.lineTo(ex + 3, hy + 1.5); g.stroke();
    if (e.hold) drawItem(g, e.hold, ex, hy + 2.5, 4.8);
    if (e.hold && e.n > 1) { g.fillStyle = '#fff'; g.font = '700 8px Overpass, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×' + e.n, ex + 7, hy - 4); }
    if (e.filter) drawItem(g, e.filter, 6, 6, 3.5);
  },
  pumpjack(g, e, t) {
    block(g, 3, 17, 26, 13, 7, PAL.grafito);
    const a = e.active ? Math.sin(t * 3) * 0.32 : -0.15;
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(11, 24); g.lineTo(16, 7); g.lineTo(21, 24); g.stroke(); g.strokeStyle = '#a4aaa8'; g.lineWidth = 2.2; g.stroke();
    g.save(); g.translate(16, 7); g.rotate(a); g.fillStyle = INK; g.fillRect(-15, -3, 28, 6); g.fillStyle = '#c4543e'; g.fillRect(-14.2, -2.2, 26.4, 4.4);
    g.fillStyle = INK; g.beginPath(); g.arc(-13, 0, 6, 1.6, 4.7); g.closePath(); g.fill(); g.fillStyle = '#c4543e'; g.beginPath(); g.arc(-13, 0, 4.8, 1.6, 4.7); g.closePath(); g.fill(); g.restore();
    disc(g, 16, 7, 2, '#d8dcd8'); spout(g, 32, e.dir);
  },
  radar(g, e, t) {
    block(g, 5, 14, 22, 16, 8, PAL.crema);
    g.fillStyle = INK; g.fillRect(14.2, 5, 3.6, 12);
    g.save(); g.translate(16, 5); const a = e.active ? t * 1.6 : 0.6, w = Math.cos(a);
    g.scale(0.35 + Math.abs(w) * 0.65, 1); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 13, 8, 0, 0, 7); g.fill(); g.fillStyle = Math.sin(a) > 0 ? '#e8e2d2' : '#a69c84'; g.beginPath(); g.ellipse(0, 0, 11.6, 6.8, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, 0, 6.5, 3.8, 0, 0, 7); g.stroke(); g.fillStyle = '#c4543e'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill(); g.restore();
    lamp8(g, 22, 26, e.active ? '#a5e05f' : '#7a3a2c');
  },
  splitter(g, e) {
    block(g, 2, 2, 28, 27, 6, PAL.violeta);
    for (const d of [0, 3, 1]) {
      const prio = e.prio && ((e.prio === 'front' && d === 0) || (e.prio === 'left' && d === 3) || (e.prio === 'right' && d === 1));
      drawArrow(g, 16, 14, (e.dir + d) % 4, prio ? '#efb02e' : '#efe8d6', 13);
    }
    disc(g, 16, 14, 3.4, '#efe8d6');
  },
  sorter(g, e) {
    block(g, 2, 2, 28, 27, 6, PAL.turquesa);
    drawArrow(g, 16, 13, e.dir, '#efb02e', 14); drawArrow(g, 16, 13, (e.dir + 3) % 4, '#d5e5df', 14); drawArrow(g, 16, 13, (e.dir + 1) % 4, '#d5e5df', 14);
    showcase(g, 16, 13, 5, e.filter);
  },
};
BUILD_ART.eminer = BUILD_ART.miner;
BUILD_ART.requesterchest = BUILD_ART.providerchest;
BUILD_ART.laser = BUILD_ART.turret;
BUILD_ART.fastinserter = BUILD_ART.inserter;

function fireMouth(g, x, y, r, e, t) {
  g.fillStyle = INK; g.beginPath(); g.arc(x, y - r * 0.55, r + 1, Math.PI, 0); g.lineTo(x + r + 1, y); g.lineTo(x - r - 1, y); g.closePath(); g.fill();
  if (e.active || e.burn > 0) {
    const k = Math.sin(t * 11 + (e.x || 0)) * 0.12;
    for (const [c, q] of [['#e4572e', 1], ['#f59a2e', 0.72], ['#ffe08a', 0.42]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - r * q, y); g.quadraticCurveTo(x - r * q, y - r * q * 0.9, x + k * r * 2, y - r * q * (1.45 + k)); g.quadraticCurveTo(x + r * q, y - r * q * 0.9, x + r * q, y); g.closePath(); g.fill(); }
  }
  g.fillStyle = INK; for (let i = -1; i <= 1; i++) g.fillRect(x + i * r * 0.55 - 0.5, y - r * 0.8, 1, r * 0.8);
}
function puff(g, x, y, t, seed) {
  for (let i = 0; i < 2; i++) { const k = (t * 0.7 + i * 0.5 + seed * 0.37) % 1; g.globalAlpha = 0.45 * (1 - k); g.fillStyle = '#f2f0e8'; g.beginPath(); g.arc(x + k * 6, y - k * 14, 2 + k * 5, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
function assembler(g, e, t, p, lvl) {
  block(g, 2, 3, 28, 27, 10, p);
  const a = e.active ? t * 2.4 : 0;
  cog(g, 8.5, 8, 5, a, '#c4cac8'); if (lvl > 1) cog(g, 24, 8.5, 4.2, -a * 1.2, '#d79b2b'); if (lvl > 2) cog(g, 23.5, 16, 3.6, a * 1.4, '#efe8d6');
  showcase(g, 16, 12.5, 6, e.recipe && RECIPES[e.recipe].out);
  g.fillStyle = 'rgba(0,0,0,0.3)'; for (const x of [4, 26.4]) g.fillRect(x, 22, 1.6, 6);
  if (e.recipe) meter(g, 8, 24.5, 16, e.prog / RECIPES[e.recipe].time); else vents(g, 8, 23.5, 16, 2);
  spout(g, 32, e.dir);
}
function crate(g, e, p, cap, lock) {
  block(g, 4, 5, 24, 25, 13, p);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(4, 9, 24, 0.9); g.fillRect(4, 13, 24, 0.9);
  g.fillStyle = p[0]; g.fillRect(6.5, 18, 2.8, 12); g.fillRect(22.7, 18, 2.8, 12); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(9.3, 18, 0.8, 12); g.fillRect(22, 18, 0.8, 12);
  if (lock) { g.fillStyle = INK; g.fillRect(12.8, 15.2, 6.4, 6.4); g.fillStyle = lock; g.fillRect(13.6, 16, 4.8, 4.8); g.fillStyle = INK; g.fillRect(15.4, 17.6, 1.2, 2); }
  if (e.total) meter(g, 11, 25, 10, e.total / cap, '#efb02e');
  if (e.dir !== undefined && e.type !== 'providerchest') { const [dx, dy] = DIRS[e.dir]; drawArrow(g, 16 + dx * 3, 16 + dy * 3, e.dir, '#efe8d6', 13); }
}
function noAmmo(g, x, y) {
  g.font = '700 8.5px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText('sin balas').width + 8;
  g.fillStyle = '#b3321f'; g.fillRect(x - w / 2, y - 5.5, w, 11);
  g.fillStyle = '#fff6e6'; g.fillText('sin balas', x, y + 0.5);
}

// --------------------------- Cintas que doblan ---------------------------

// 0 = derecha; -1 / 1 = entra por la izquierda / derecha y dobla
function beltTurn(e) {
  if (!e.id) return 0;
  const [dx, dy] = DIRS[e.dir];
  if (feedsInto(at(e.x - dx, e.y - dy), e)) return 0;
  const l = DIRS[(e.dir + 3) % 4], L = at(e.x + l[0], e.y + l[1]), R = at(e.x - l[0], e.y - l[1]);
  const fl = feedsInto(L, e) && LANED.has(L.type), fr = feedsInto(R, e) && LANED.has(R.type);
  return fl === fr ? 0 : fl ? -1 : 1;
}
function drawBeltTurn(g, e, cx, cy, off, rail, stripe, turn) {
  g.save(); g.translate(cx, cy); g.rotate(e.dir * Math.PI / 2); g.scale(1, -turn);   // siempre se dibuja entrando por arriba
  g.beginPath(); g.rect(-16, -16, 32, 32); g.clip();
  g.translate(16, -16);
  const ring = (r0, r1, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r1, Math.PI / 2, Math.PI); g.arc(0, 0, r0, Math.PI, Math.PI / 2, true); g.closePath(); g.fill(); };
  ring(0.01, 32, '#3a3428'); ring(4, 28, '#2b2e30');
  g.lineWidth = 1.6; const n = 6, sweep = Math.PI / 2;
  for (let i = -1; i <= n; i++) { const a = Math.PI - (i + off / 8) / n * sweep; g.strokeStyle = 'rgba(255,255,255,0.09)'; g.beginPath(); g.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); g.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); g.stroke(); }
  g.strokeStyle = stripe; g.globalAlpha = 0.6; g.lineWidth = 2; const a = Math.PI * 0.75; g.save(); g.translate(Math.cos(a) * 16, Math.sin(a) * 16); g.rotate(a - Math.PI / 2); g.beginPath(); g.moveTo(-3, -5); g.lineTo(2, 0); g.lineTo(-3, 5); g.stroke(); g.restore(); g.globalAlpha = 1;
  ring(0.01, 4, rail); ring(28, 32, rail); ring(28, 28.9, 'rgba(0,0,0,0.4)'); ring(31, 32, 'rgba(0,0,0,0.35)'); ring(3.2, 4, 'rgba(0,0,0,0.4)');
  g.restore();
}
// Dónde va un objeto dentro de la curva: [x, y] respecto del centro. ln: carril, p: 0..1
function turnPos(dir, turn, ln, p) {
  const near = (turn < 0) === (ln === 0), r = near ? 9.5 : 22.5, a = Math.PI - Math.min(1, p) * Math.PI / 2;
  const lx = 16 + Math.cos(a) * r, ly = (-16 + Math.sin(a) * r) * -turn, c = [1, 0, -1, 0][dir], s = [0, 1, 0, -1][dir];
  return [lx * c - ly * s, lx * s + ly * c];
}

// --------------------------- Personaje ---------------------------

// Astronauta visto un poco de costado: cuatro lados, camina, pica y lleva la mochila
function drawAvatar(g, p, x, y, light, dark, visor) {
  const a = p.ang ?? Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
  const side = Math.abs(c) > Math.abs(s) * 0.9, back = !side && s < 0, flip = side && c < 0 ? -1 : 1;
  const st = p.moving ? Math.sin(p.step) : 0, bob = p.moving ? Math.abs(Math.cos(p.step)) * 1.4 : Math.sin(time * 2) * 0.35;
  const O = 1.1;
  const part = (fill, fn) => { g.beginPath(); fn(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = O; g.stroke(); };
  g.save(); g.translate(x, y + 9);
  g.fillStyle = 'rgba(12,16,10,0.24)'; g.beginPath(); g.ellipse(0, 0.5, 7.5, 3.2, 0, 0, 7); g.fill();
  g.save(); g.fillStyle = shadeInk(); g.transform(1, 0, -SUN.x, -SUN.y, 0, 0); g.beginPath(); rrect(g, -6, -17, 12, 17, 4); g.fill(); g.beginPath(); g.arc(0, -19.6, 7, 0, 7); g.fill(); g.restore();
  g.scale(flip, 1);
  // Piernas
  const boot = '#4a4038';
  if (side) for (const k of [-1, 1]) part(boot, () => rrect(g, -2.4 + st * 3.4 * k, -6 - Math.max(0, st * k) * 1.5, 5, 6, 1.6));
  else for (const k of [-1, 1]) part(boot, () => rrect(g, k * 2.9 - 2.2, -6 - Math.max(0, st * k) * 2.4, 4.4, 6, 1.6));
  g.translate(0, -bob);
  const pack = () => { part('#8c8577', () => rrect(g, side ? -9 : -5.5, -16, side ? 5.4 : 11, 9.6, 2)); g.fillStyle = '#efb02e'; g.fillRect(side ? -8 : -3.6, -13.8, side ? 3.2 : 7.2, 1.6); };
  const arm = (k, sw) => { g.save(); g.translate(k * (side ? 0.4 : 6), -13); g.rotate(sw); part(dark, () => rrect(g, -1.9, -0.8, 3.8, 8, 1.9)); part('#efe8d6', () => g.arc(0, 7.4, 1.8, 0, 7)); g.restore(); };
  if (!back) pack();
  if (side) arm(1, st * 0.7);
  part(light, () => rrect(g, side ? -4.6 : -6, -15.5, side ? 9.2 : 12, 11.5, 3.4));
  g.fillStyle = dark; g.fillRect(side ? -4 : -5.4, -7.4, side ? 8 : 10.8, 1.7);
  if (!side && !back) { g.fillStyle = '#efe8d6'; g.fillRect(-2.6, -12.4, 5.2, 3.4); g.fillStyle = '#e4572e'; g.fillRect(-1.8, -11.6, 1.4, 1.4); g.fillStyle = '#4d9c8c'; g.fillRect(0.6, -11.6, 1.4, 1.4); }
  if (back) pack();
  if (p.mining) {
    const w = pickAngle(p);
    g.save(); g.translate(side ? 1 : 5, -12); g.rotate(w);
    part('#96683a', () => g.rect(0, -1, 13, 2)); g.strokeStyle = INK; g.lineWidth = 3.8; g.beginPath(); g.moveTo(10.6, -6); g.quadraticCurveTo(14.6, 0, 10.6, 6); g.stroke(); g.strokeStyle = '#c4cac8'; g.lineWidth = 2; g.stroke();
    part(dark, () => rrect(g, -1, -1.9, 7, 3.8, 1.9)); g.restore();
    if (!side) arm(-1, 0.2);
  } else if (side) arm(1, -st * 0.7);
  else { arm(-1, 0.18 + st * 0.3); arm(1, -0.18 + st * 0.3); }
  // Casco
  part('#f3efe4', () => g.arc(0, -19.6, 7, 0, 7));
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.arc(0, -19.6, 6.4, 0.3, 2.6); g.fill();
  if (!back) {
    part(visor || '#2f5469', () => (side ? g.ellipse(2.9, -19.4, 3.6, 4.2, 0, 0, 7) : g.ellipse(0, -19, 5, 3.9, 0, 0, 7)));
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(side ? 2.6 : -2, -21, 1.3, 0.8, -0.4, 0, 7); g.fill();
  } else { g.fillStyle = dark; g.fillRect(-1.1, -26, 2.2, 9); }
  g.restore();
}

// --------------------------- Mascotas ---------------------------

// Cuerpo de costado. K: especie, c: colores, o: { anim, sitting, wag, step }
function drawPetBody(g, K, c, o) {
  const { anim, sitting, wag } = o, st = anim === 'walk' ? Math.sin(o.step || 0) : 0, t = time;
  const part = (fill, fn) => { g.beginPath(); fn(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); };
  const bird = K === 'pinguino', robo = K === 'robo';
  g.translate(0, 6);
  // Cola
  g.save(); g.translate(-7, sitting ? -3 : -7); g.rotate((K === 'perro' ? -0.9 : -0.5) + wag * 0.6);
  if (K === 'zorro') { part(c.body, () => g.ellipse(-5, 0, 6, 3, 0, 0, 7)); part('#f3efe4', () => g.ellipse(-9.5, 0, 2.2, 2.2, 0, 0, 7)); }
  else if (K === 'conejo') part('#f3efe4', () => g.arc(-1, 1, 2.4, 0, 7));
  else if (K === 'dragon') { part(c.body, () => { g.moveTo(1, -2.4); g.quadraticCurveTo(-7, -2, -10, -5); g.quadraticCurveTo(-7, 3, 1, 2.6); g.closePath(); }); part(c.ear, () => { g.moveTo(-9, -5); g.lineTo(-13, -7); g.lineTo(-11, -1.6); g.closePath(); }); }
  else if (robo) { g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, 0); g.stroke(); part(Math.floor(t * 3) % 2 ? c.ear : '#e4572e', () => g.arc(-7, 0, 1.7, 0, 7)); }
  else if (!bird) { g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = K === 'gato' ? 3.6 : 4.6; g.beginPath(); g.moveTo(1, 0); g.quadraticCurveTo(-4, 1, -7, K === 'gato' ? -6 : -3); g.stroke(); g.strokeStyle = c.body; g.lineWidth = K === 'gato' ? 1.9 : 2.9; g.stroke(); g.lineCap = 'butt'; }
  g.restore();
  if (K === 'dragon') { const f = sitting ? 0.2 : Math.sin(t * 13) * 0.5; g.save(); g.translate(-1, -9); g.rotate(-0.5 + f); part(c.ear, () => { g.moveTo(0, 0); g.lineTo(-7, -9); g.lineTo(-3.5, -6); g.lineTo(0, -10); g.lineTo(3, -1); g.closePath(); }); g.restore(); }
  if (bird) {
    for (const k of [-1, 1]) part(c.ear, () => g.ellipse(k * 2 + st * k * 1.6, -0.6, 2.8, 1.4, 0, 0, 7));
    part(c.body, () => g.ellipse(0, -7.5, 6, 7.4, 0, 0, 7)); g.fillStyle = '#f3efe4'; g.beginPath(); g.ellipse(1.8, -6.5, 3.8, 5.6, 0, 0, 7); g.fill();
    g.save(); g.translate(-2, -9.5); g.rotate(0.3 + (st || Math.sin(t * 2) * 0.15) * 0.4); part(c.dark, () => g.ellipse(0, 4, 1.7, 4.4, 0, 0, 7)); g.restore();
  } else {
    const leg = (x, k, col) => part(col, () => rrect(g, x + st * k * 2.6 - 1.4, -4.6, 2.9, 5, 1.2));
    if (!sitting) { leg(-5, 1, c.dark); leg(4.5, -1, c.dark); leg(-3.6, -1, c.body); leg(5.8, 1, c.body); }
    else { part(c.dark, () => g.ellipse(-3, -1.4, 4.4, 2, 0, 0, 7)); part(c.body, () => rrect(g, 3, -5.4, 3, 5.8, 1.3)); }
    part(c.body, () => (robo ? rrect(g, -8, -11, 15, 7.6, 2) : sitting ? g.ellipse(-1, -6, 6, 6, -0.7, 0, 7) : g.ellipse(0, -7, 8, 4.7, 0, 0, 7)));
    if (robo) { g.fillStyle = c.dark; g.fillRect(-5.5, -9.6, 2, 5); g.fillRect(-2, -9.6, 2, 5); }
    if (K === 'zorro' || K === 'gato') { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(1, -4.4, 5, 1.6, 0, 0, 7); g.fill(); }
    if (K === 'dragon') for (const x of [-5, -1.5, 2]) part(c.ear, () => { g.moveTo(x - 1.5, -11); g.lineTo(x, -14); g.lineTo(x + 1.5, -11); g.closePath(); });
  }
  // Collar, medallita y pañuelo según el nivel
  const lv = o.level || 1, hx = bird ? 1 : 7.5, hy = (bird ? -15.5 : sitting ? -13.5 : -12) + (anim === 'eat' ? 6 + Math.sin(t * 16) : 0);
  if (lv >= 6) part('#c4543e', () => { g.moveTo(hx - 5, hy + 3); g.lineTo(hx + 1.5, hy + 4); g.lineTo(hx - 3, hy + 9); g.closePath(); });
  else if (lv >= 2) { g.fillStyle = '#c4543e'; g.fillRect(hx - 4.4, hy + 3, 5.4, 1.8); }
  if (lv >= 4) lamp8(g, hx - 1.4, hy + 5.6, '#efb02e', 1);
  // Orejas de atrás, cabeza, hocico
  const tri = (x, h, col) => part(col, () => { g.moveTo(x - 2, hy - 2.6); g.lineTo(x - 0.6, hy - h); g.lineTo(x + 2, hy - 3); g.closePath(); });
  if (K === 'gato' || K === 'zorro') { tri(hx - 2.4, K === 'zorro' ? 9 : 7.6, c.dark); tri(hx + 1.6, K === 'zorro' ? 9 : 7.6, c.body); }
  if (K === 'conejo') for (const [dx, col] of [[-2.6, c.dark], [0, c.body]]) { g.save(); g.translate(hx + dx, hy - 3); g.rotate(-0.25 + (sitting ? -0.1 : Math.sin(t * 3 + dx) * 0.08)); part(col, () => g.ellipse(0, -5, 1.7, 5.2, 0, 0, 7)); g.restore(); }
  part(c.body, () => (robo ? rrect(g, hx - 4.6, hy - 4.6, 9.6, 8.6, 2) : g.arc(hx, hy, bird ? 5.2 : 4.9, 0, 7)));
  if (bird) { g.fillStyle = '#f3efe4'; g.beginPath(); g.ellipse(hx + 2.2, hy + 0.6, 2.8, 3.2, 0, 0, 7); g.fill(); part(c.ear, () => { g.moveTo(hx + 4.4, hy - 0.6); g.lineTo(hx + 8.6, hy + 0.9); g.lineTo(hx + 4.4, hy + 2); g.closePath(); }); }
  else if (robo) { g.fillStyle = INK; g.fillRect(hx - 0.6, hy - 2.6, 5, 3.4); g.fillStyle = c.ear; g.fillRect(hx + 0.6, hy - 1.7, 3, 1.5); g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(hx - 2, hy - 4.6); g.lineTo(hx - 3, hy - 9); g.stroke(); lamp8(g, hx - 3, hy - 9, c.ear, 1.1); }
  else {
    part(K === 'zorro' ? '#f3efe4' : K === 'conejo' || K === 'gato' ? c.body : c.dark, () => g.ellipse(hx + 4.2, hy + 1.4, K === 'zorro' ? 3.8 : K === 'perro' || K === 'dragon' ? 3.2 : 2, K === 'zorro' ? 1.8 : 2.1, 0, 0, 7));
    g.fillStyle = K === 'gato' || K === 'conejo' ? '#d9778a' : INK; g.beginPath(); g.arc(hx + (K === 'zorro' ? 7.8 : K === 'perro' ? 7 : 6), hy + 0.7, 1.15, 0, 7); g.fill();
    if (K === 'perro') part(c.ear, () => g.ellipse(hx - 2.4, hy + 0.2, 2, 4.2, 0.25, 0, 7));
    if (K === 'dragon') { part('#f3efe4', () => { g.moveTo(hx - 3, hy - 3.6); g.lineTo(hx - 6.5, hy - 7.5); g.lineTo(hx - 0.6, hy - 4.8); g.closePath(); }); if (anim === 'happy' && Math.floor(t * 4) % 2) { g.fillStyle = '#f59a2e'; g.beginPath(); g.moveTo(hx + 7, hy + 1); g.lineTo(hx + 14, hy - 1.6); g.lineTo(hx + 12.6, hy + 1.2); g.lineTo(hx + 14, hy + 4); g.closePath(); g.fill(); } }
  }
  if (!robo) {
    const ex = hx + (bird ? 1.8 : 1.4), ey = hy - 1;
    if (anim === 'sad' || Math.sin(t * 1.3 + (o.seed || 0)) > 0.985) { g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(ex - 1.2, ey); g.lineTo(ex + 1.2, ey + 0.4); g.stroke(); }
    else { g.fillStyle = INK; g.beginPath(); g.arc(ex, ey, 1.25, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 0.4, ey - 0.45, 0.45, 0, 7); g.fill(); }
  }
  if (bird) { g.strokeStyle = 'rgba(200,230,240,0.85)'; g.lineWidth = 1; g.beginPath(); g.arc(hx + 0.6, hy, 7.4, 0, 7); g.stroke(); }
  if (lv >= 10) part('#efb02e', () => { const y = hy - 5; g.moveTo(hx - 3.6, y); g.lineTo(hx - 4, y - 4.4); g.lineTo(hx - 1.6, y - 2.2); g.lineTo(hx, y - 5.4); g.lineTo(hx + 1.6, y - 2.2); g.lineTo(hx + 4, y - 4.4); g.lineTo(hx + 3.6, y); g.closePath(); });
  if (anim === 'eat') part('#c4543e', () => { g.moveTo(8, 1); g.lineTo(17, 1); g.lineTo(15.6, -2.6); g.lineTo(9.4, -2.6); g.closePath(); });
}
