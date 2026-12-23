'use strict';
// =====================================================================
//  Sensaciones: lo que hace que cada acción se note. Edificios que se
//  asientan al ponerlos, esquirlas al picar, objetos que vuelan hasta vos.
// =====================================================================

let flyers = [];     // objetos volando hacia el personaje { it, x, y, t }
let gains = [];      // contadores arriba del personaje { it, n, t }

const POP_T = 0.26;
// Un edificio recién puesto cae, se aplasta apenas y vuelve a su forma
function popScale(e) {
  const k = (time - e._pop) / POP_T;
  if (!(k >= 0 && k < 1)) { e._pop = undefined; return null; }
  const w = Math.sin(k * Math.PI * 2.2) * (1 - k) * 0.2;
  return [1 + w, 1 - w];
}
function drawPopped(g, e, draw) {
  const p = e._pop !== undefined && popScale(e);
  if (!p) { draw(); return; }
  const s = sizeOf(e.type) * TILE, cx = e.x * TILE + s / 2, by = (e.y * TILE) + s;
  g.save(); g.translate(cx, by); g.scale(p[0], p[1]); g.translate(-cx, -by); draw(); g.restore();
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
function drawGains(g, dt) {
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
    const a = Math.min(1, (1.9 - f.t) * 3), y = py - 26 - row * 17 - Math.max(0, f.t - 1.5) * 20, s = 1 + f.kick * 0.28;
    g.save(); g.globalAlpha = Math.max(0, a); g.translate(px, y); g.scale(s, s);
    drawItemSprite(g, f.it, -11, 0);
    g.font = '800 13px Punto, Overpass, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeStyle = '#1d2a2c'; g.strokeText('+' + f.n, 0, 1); g.fillStyle = '#efeee6'; g.fillText('+' + f.n, 0, 1);
    g.restore(); row++;
  }
  gains = gains.filter((f) => f.t < 1.9);
}

// Anillo y chispas al subir de nivel o completar un capítulo
function cheerFx(big) {
  const p = S.player;
  if (!p) return;
  effects.push({ x: p.x, y: p.y, t: 0, life: 0.9, kind: 'ring', scale: big ? 2 : 1 });
  for (const col of ['255,122,77', '240,207,122', '239,238,230']) burst(p.x * TILE, p.y * TILE - 8, big ? 22 : 9, big ? 210 : 130, { r: 3, life: big ? 1.3 : 0.8, g: 170, col, add: false });
  kick(big ? 3 : 1.5);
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
