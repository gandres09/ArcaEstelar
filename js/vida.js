'use strict';
// =====================================================================
//  Comer y beber: hambre y sed del personaje, frutos que crecen en el
//  pasto, agua de la orilla y lo que da cada comida.
//  S.hunger: 0 sin hambre, 1 suave (te frena), 2 dura (te lastima).
// =====================================================================

const HUNGER_NAMES = ['Sin hambre', 'Suave', 'Dura'];
const FOOD_TIME = [0, 1800, 1100], WATER_TIME = [0, 1300, 800];   // segundos que dura la panza llena
const BOTTLES = 5;                                                // agua que se junta en la orilla
const BUFFS = {
  regen: { name: 'Te curás el doble de rápido', time: 240 },
  manos: { name: 'Picás y fabricás un 25 % más rápido', time: 240 },
  piernas: { name: 'Caminás un 20 % más rápido', time: 300 },
};
// f: cuánto llena, w: cuánta sed saca, b: qué ventaja da
const FOODS = {
  fruto: { f: 0.12, w: 0.06 },
  papa: { f: 0.08, w: 0 },
  agua_limpia: { f: 0, w: 0.6 },
  papa_asada: { f: 0.4, w: 0, b: 'regen' },
  mermelada: { f: 0.3, w: 0, b: 'manos' },
  guiso: { f: 0.8, w: 0.25, b: 'piernas' },
  yuyo: { f: 0, w: 0, hp: 0.3 },
};

const hungerOn = () => playerOn() && (S.hunger || 0) > 0;
const starving = (p) => (S.hunger || 0) > 0 && (p.food <= 0 || p.water <= 0);
const mealBuff = (p) => (p.meal && p.meal.t > 0 ? FOODS[p.meal.k].b : null);
const vidaLegs = (p) => (starving(p) ? 0.8 : 1) * (mealBuff(p) === 'piernas' ? 1.2 : 1);
const vidaHands = () => (!playerOn() ? 1 : (starving(S.player) ? 0.8 : 1) * (mealBuff(S.player) === 'manos' ? 1.25 : 1));
const vidaRegen = (p) => (starving(p) ? (S.hunger === 2 ? 0 : 0.35) : 1) * (mealBuff(p) === 'regen' ? 2 : 1);

function vidaTick(p, dt) {
  if (p.food === undefined) { p.food = 0.9; p.water = 0.9; }
  if (p.meal && (p.meal.t -= dt) <= 0) p.meal = null;
  if (!hungerOn()) return;
  p.food = Math.max(0, p.food - dt / FOOD_TIME[S.hunger]);
  p.water = Math.max(0, p.water - dt / WATER_TIME[S.hunger]);
  for (const [k, low, out] of [['food', 'Tenés hambre: tocá el ícono de la manzana y comé algo.', 'No comiste nada en mucho tiempo.'], ['water', 'Tenés sed: tomá agua en la orilla de un lago.', 'Estás deshidratado.']]) {
    const lv = p[k] <= 0 ? 2 : p[k] < 0.25 ? 1 : 0, was = 'warn_' + k;
    if (lv > (p[was] || 0)) toast(lv === 1 ? low : `<b>${out}</b> ${S.hunger === 2 ? 'Vas perdiendo vida.' : 'Andás más lento y te curás menos.'}`);
    p[was] = lv;
  }
  if (S.hunger === 2 && starving(p) && !(p.safeT > 0)) {
    p.hp -= playerStats(p).maxHp * dt / 200;
    if (p.hp <= 0) { const why = p.food <= 0 ? 'el hambre' : 'la sed'; p.food = Math.max(p.food, 0.5); p.water = Math.max(p.water, 0.5); playerDie(why); }
  }
}

function eat(k) {
  const p = S.player, d = FOODS[k];
  if (!p || !d || avail(k) < 1) return false;
  if (d.hp) {
    const mx = playerStats(p).maxHp;
    if (p.hp >= mx) { toast('No tenés ninguna herida.'); return false; }
    takeItem(k, 1); p.hp = Math.min(mx, p.hp + mx * d.hp); sfx('place');
    return true;
  }
  if (!d.b && (!hungerOn() || ((!d.f || p.food > 0.97) && (!d.w || p.water > 0.97)))) { toast(d.f ? 'Ahora no tenés hambre.' : 'Ahora no tenés sed.'); return false; }
  takeItem(k, 1);
  p.food = Math.min(1, (p.food || 0) + d.f);
  p.water = Math.min(1, (p.water || 0) + d.w);
  if (d.b) { p.meal = { k, t: BUFFS[d.b].time }; toast(`<b>${ITEMS[k].name}:</b> ${BUFFS[d.b].name.toLowerCase()} por ${BUFFS[d.b].time / 60} minutos.`); }
  sfx('place');
  return true;
}
// Un toque: come y toma lo que haga falta, empezando por lo más simple
function eatEnough() {
  const p = S.player;
  let n = 0;
  for (const [field, list] of [['food', ['fruto', 'papa_asada', 'mermelada', 'guiso', 'papa']], ['water', ['agua_limpia', 'fruto']]])
    for (const k of list) while (n < 40 && p[field] < 0.85 && avail(k) >= 1) { if (!eat(k)) break; n++; }
  if (!n) toast(p.food < 0.85 || p.water < 0.85 ? 'No tenés nada para comer o tomar. Buscá frutos en el pasto y agua en la orilla.' : 'Estás bien: no te hace falta nada.');
}

// --------------------------- Plantas silvestres ---------------------------
// Salen de la semilla, como los árboles. S.picked guarda cuándo vuelven a dar.

const bushRnd = (x, y, k) => hash(x, y, k + (S.seed & 1023) * 131);
const BUSH_REGROW = 480, BUSH_GIVES = { fruto: 4, papa: 3, yuyo: 2 };
let bushCache = { s: null, m: new Map() };
function bushAt(x, y) {
  if (offEarth() || !S.character) return null;
  x = wrapX(x); y = wrapY(y);
  if (bushRnd(x, y, 70) >= 0.007 || oreAt(x, y) || at(x, y) || cliffAt(x, y) || treeAt(x, y)) return null;
  if (wdist(x, y, W / 2, H / 2) < 5) return null;
  const k = bushRnd(x, y, 71);
  return k < 0.56 ? 'fruto' : k < 0.88 ? 'papa' : 'yuyo';
}
const bushRipe = (x, y) => !(S.picked && S.picked[wrapY(y) * W + wrapX(x)] > S.playTime);
function pickBush(x, y) {
  const k = bushAt(x, y);
  if (!k || !bushRipe(x, y)) return null;
  const all = S.picked || (S.picked = {});
  for (const i in all) if (all[i] <= S.playTime) delete all[i];
  all[wrapY(y) * W + wrapX(x)] = S.playTime + BUSH_REGROW;
  return k;
}
function nearestBush(x, y, r, want) {
  let best = null, bd = Infinity;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const d = dx * dx + dy * dy, bx = wrapX(x + dx), by = wrapY(y + dy);
    if (d >= bd || bushRnd(bx, by, 70) >= 0.007) continue;
    const k = bushAt(bx, by);
    if (k && (!want || k === want) && bushRipe(bx, by) && tileExplored(bx, by)) { bd = d; best = { x: bx, y: by, k }; }
  }
  return best;
}
function nearestShore(x, y, r) {
  let best = null, bd = Infinity;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const d = dx * dx + dy * dy;
    if (d < bd && oreAt(wrapX(x + dx), wrapY(y + dy)) === 'water' && tileExplored(wrapX(x + dx), wrapY(y + dy))) { bd = d; best = { x: wrapX(x + dx), y: wrapY(y + dy) }; }
  }
  return best;
}

// Ir a juntar una planta o a tomar agua. Lo llama updatePlayer con p.mine puesto.
function vidaMine(p, dt) {
  const m = p.mine;
  if (m.bush && (!bushAt(m.x, m.y) || !bushRipe(m.x, m.y))) { p.mine = null; return; }
  if (!inReach(m.x, m.y, MINE_REACH)) { if (!p.path) walkTo(m.x, m.y, MINE_REACH - 0.6); if (!p.path) p.mine = null; return; }
  p.mining = !!m.bush;
  p.ang = Math.atan2(wdy(m.y + 0.5 - p.y), wdx(m.x + 0.5 - p.x));
  p.mineT += dt;
  if (p.mineT < HAND_MINE_TIME) return;
  p.mineT = 0;
  if (m.bush) {
    const k = pickBush(m.x, m.y);
    if (!k) { p.mine = null; return; }
    netPush({ k: 'bu', x: m.x, y: m.y });
    const n = BUSH_GIVES[k] * handYield();
    giveItem(k, n); countProduced(k, n); sfx('chop', m.x, m.y); chipsAt(m.x + 0.5, m.y + 0.5, 'wood'); gainFx(k, n, m.x + 0.5, m.y + 0.5);
    p.mine = null;
    return;
  }
  // Agua: primero se toma, después se llenan las cantimploras
  if (hungerOn() && p.water < 0.98) { p.water = Math.min(1, p.water + 0.25); sfx('click'); return; }
  if ((S.pinv.agua_limpia || 0) < BOTTLES) { giveItem('agua_limpia', 1); gainFx('agua_limpia', 1, m.x + 0.5, m.y + 0.5); return; }
  p.mine = null;
  toast(`Ya tomaste y llenaste ${BOTTLES} cantimploras.`);
}

function chunkBushes(cx, cy) {
  if (bushCache.s !== S.seed + ':' + W) bushCache = { s: S.seed + ':' + W, m: new Map() };
  const key = cx + ',' + cy;
  let l = bushCache.m.get(key);
  if (!l) {
    l = [];
    for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++) for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x++) if (x < W && y < H && bushRnd(x, y, 70) < 0.007) l.push([x, y]);
    if (bushCache.m.size > 400) bushCache.m.clear();
    bushCache.m.set(key, l);
  }
  return l;
}
function drawBushes(g, vx0, vy0, vx1, vy1) {
  if (offEarth() || !S.character) return;
  const s = CHUNK * TILE;
  for (let cy = Math.max(0, Math.floor(vy0 / s)); cy <= Math.min(Math.ceil(H / CHUNK) - 1, Math.floor(vy1 / s)); cy++)
    for (let cx = Math.max(0, Math.floor(vx0 / s)); cx <= Math.min(Math.ceil(W / CHUNK) - 1, Math.floor(vx1 / s)); cx++)
      for (const [x, y] of chunkBushes(cx, cy)) { const k = bushAt(x, y); if (k) drawBush(g, x * TILE + 16, y * TILE + 18, k, bushRipe(x, y)); }
}
function drawBush(g, x, y, k, ripe) {
  g.fillStyle = 'rgba(12,16,10,0.3)'; g.beginPath(); g.ellipse(x + 2, y + 8, 12, 4.4, 0, 0, 7); g.fill();
  const leaf = k === 'fruto' ? ['#33573a', '#4d7a48', '#6b9a57'] : ['#46602f', '#6b8a3c', '#8fae55'];
  g.strokeStyle = INK; g.lineWidth = 1.2;
  if (k === 'yuyo') {
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { g.save(); g.translate(x, y + 6); g.rotate(a); g.beginPath(); g.ellipse(0, -8, 2, 8, 0, 0, 7); g.fillStyle = '#5b8f80'; g.fill(); g.stroke(); if (ripe) { g.beginPath(); g.arc(0, -15, 2.4, 0, 7); g.fillStyle = '#8f7ad6'; g.fill(); g.stroke(); } g.restore(); }
    return;
  }
  if (k === 'fruto') {
    for (const [dx, dy, r, c] of [[-6, 2, 6.4, 0], [6, 2, 6.4, 0], [0, -3, 7.6, 1]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fillStyle = leaf[c]; g.fill(); g.stroke(); }
    g.fillStyle = leaf[2]; g.beginPath(); g.arc(x - 2.5, y - 5.5, 2.6, 0, 7); g.fill();
    if (ripe) for (const [dx, dy] of [[-7, 1], [-1, -1], [5, -3], [7, 4], [1, 4]]) { g.fillStyle = '#d8433a'; g.beginPath(); g.arc(x + dx, y + dy, 2.3, 0, 7); g.fill(); g.lineWidth = 0.8; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + dx - 1, y + dy - 1.2, 1, 1); }
  } else {
    for (const a of [-1.2, -0.6, 0, 0.6, 1.2]) { g.save(); g.translate(x, y + 5); g.rotate(a); g.beginPath(); g.ellipse(0, -8, 3, 8, 0, 0, 7); g.fillStyle = leaf[Math.abs(a) > 1 ? 0 : 1]; g.fill(); g.stroke(); g.restore(); }
    if (ripe) { for (const [dx, dy] of [[-7, 6], [6, 7], [0, 8]]) { g.beginPath(); g.ellipse(x + dx, y + dy, 3.4, 2.6, 0.3, 0, 7); g.fillStyle = '#c79a5b'; g.fill(); g.lineWidth = 0.9; g.stroke(); } g.fillStyle = '#efe0f0'; g.beginPath(); g.arc(x, y - 10, 2, 0, 7); g.fill(); }
  }
}

// --------------------------- Arte de la comida y sus máquinas ---------------------------

ITEM_ART.fruto = (g, x, y, s) => {
  for (const [dx, dy] of [[-0.45, 0.25], [0.45, 0.3], [0, -0.3]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, s * 0.48, 0, 7); fs(g, '#d8433a'); }
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(x - s * 0.15, y - s * 0.45, s * 0.13, 0, 7); g.fill();
};
ITEM_ART.papa = (g, x, y, s) => { g.beginPath(); g.ellipse(x, y, s, s * 0.72, -0.35, 0, 7); fs(g, '#c79a5b'); g.fillStyle = 'rgba(80,50,20,0.55)'; for (const [dx, dy] of [[-0.4, 0], [0.2, -0.3], [0.45, 0.2]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, s * 0.09, 0, 7); g.fill(); } };
ITEM_ART.papa_asada = (g, x, y, s) => {
  g.beginPath(); g.ellipse(x, y + s * 0.1, s, s * 0.7, -0.2, 0, 7); fs(g, '#8a5226');
  g.beginPath(); g.ellipse(x, y - s * 0.1, s * 0.62, s * 0.3, -0.2, 0, 7); g.fillStyle = '#f2d27a'; g.fill();
};
ITEM_ART.mermelada = (g, x, y, s) => {
  g.beginPath(); g.rect(x - s * 0.7, y - s * 0.5, s * 1.4, s * 1.4); fs(g, '#b5283a');
  g.beginPath(); g.rect(x - s * 0.8, y - s * 0.95, s * 1.6, s * 0.45); fs(g, '#efe8d6');
  g.fillStyle = '#efe8d6'; g.fillRect(x - s * 0.4, y - s * 0.1, s * 0.8, s * 0.5);
};
ITEM_ART.guiso = (g, x, y, s) => {
  g.beginPath(); g.arc(x, y, s, 0, Math.PI); g.closePath(); fs(g, '#5b6a74');
  g.beginPath(); g.ellipse(x, y, s, s * 0.34, 0, 0, 7); fs(g, '#c9682c');
  g.fillStyle = '#f2d27a'; g.fillRect(x - s * 0.5, y - s * 0.12, s * 0.3, s * 0.2); g.fillStyle = '#7fa35a'; g.fillRect(x + s * 0.15, y - s * 0.05, s * 0.3, s * 0.18);
};
ITEM_ART.agua_limpia = (g, x, y, s) => {
  g.beginPath(); g.rect(x - s * 0.28, y - s, s * 0.56, s * 0.45); fs(g, '#efe8d6');
  g.beginPath(); g.ellipse(x, y + s * 0.2, s * 0.8, s * 0.78, 0, 0, 7); fs(g, '#4d8fc4');
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(x - s * 0.3, y, s * 0.13, s * 0.35, 0.3, 0, 7); g.fill();
};
ITEM_ART.yuyo = (g, x, y, s) => { for (const a of [-0.6, 0, 0.6]) { g.save(); g.translate(x, y + s * 0.8); g.rotate(a); g.beginPath(); g.ellipse(0, -s * 0.8, s * 0.28, s * 0.9, 0, 0, 7); fs(g, '#5b8f80'); g.beginPath(); g.arc(0, -s * 1.55, s * 0.26, 0, 7); fs(g, '#8f7ad6'); g.restore(); } };
BUILD_ART.campfire = (g, e, t) => {
  castShadow(g, 5, 16, 22, 10, 3);
  g.strokeStyle = INK; g.lineWidth = 1;
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.beginPath(); g.ellipse(16 + Math.cos(a) * 11, 20 + Math.sin(a) * 7, 3.4, 2.7, 0, 0, 7); g.fillStyle = i % 2 ? '#9a9a90' : '#7d7f78'; g.fill(); g.stroke(); }
  for (const a of [0.45, -0.45]) { g.save(); g.translate(16, 20); g.rotate(a); g.fillStyle = '#75502c'; g.fillRect(-8, -2, 16, 4); g.strokeRect(-8, -2, 16, 4); g.restore(); }
  if (e.active || e.burn > 0) for (const [r, c, k] of [[7, '#e4572e', 0], [4.6, '#f2a53a', 1], [2.4, '#fbe7a0', 2]]) {
    const w = Math.sin(t * 9 + k) * 1.3;
    g.fillStyle = c; g.beginPath(); g.moveTo(16 - r, 19); g.quadraticCurveTo(16 - r, 19 - r, 16 + w, 19 - r * 2.3); g.quadraticCurveTo(16 + r, 19 - r, 16 + r, 19); g.quadraticCurveTo(16, 22, 16 - r, 19); g.fill();
  }
  g.strokeStyle = '#4a4038'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(4, 22); g.lineTo(7, 5); g.moveTo(28, 22); g.lineTo(25, 5); g.moveTo(5, 6); g.lineTo(27, 6); g.stroke();
};
BUILD_ART.farm = (g, e, t) => {
  block(g, 2, 2, 60, 60, 4, PAL.madera, { r: 3 });
  g.fillStyle = '#4b3424'; g.fillRect(6, 6, 52, 49);
  g.fillStyle = '#5f4430'; for (let r = 0; r < 4; r++) g.fillRect(6, 9 + r * 12.5, 52, 6);
  const rc = e.recipe && RECIPES[e.recipe], grow = rc ? Math.min(1, (e.prog || 0) / rc.time + (e.out > 0 ? 1 : 0)) : 0;
  if (rc) for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    const x = 12 + c * 10, y = 13 + r * 12.5, h = 2 + grow * 5, w = Math.sin(t * 1.6 + c + r) * grow;
    g.strokeStyle = INK; g.lineWidth = 0.8;
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * 2 + w, y - h * 0.5, 1.6 + grow * 1.4, h * 0.6, k * 0.5, 0, 7); g.fillStyle = k > 0 ? '#6b9a57' : '#4d7a48'; g.fill(); g.stroke(); }
    if (grow > 0.7) { g.fillStyle = rc.out === 'papa' ? '#c79a5b' : '#d8433a'; g.beginPath(); g.arc(x + w, y - 1, 2, 0, 7); g.fill(); g.stroke(); }
  }
  spout(g, 64, e.dir || 0);
};
BUILD_ART.kitchen = (g, e, t) => {
  block(g, 2, 6, 28, 24, 11, PAL.crema);
  g.fillStyle = '#c0472f'; g.fillRect(2, 18, 28, 3); g.fillStyle = '#efe8d6'; for (let i = 0; i < 4; i++) g.fillRect(5 + i * 7, 18, 3.4, 3);
  g.fillStyle = INK; g.beginPath(); g.ellipse(16, 12, 8.6, 5.6, 0, 0, 7); g.fill();
  g.fillStyle = '#7b8788'; g.beginPath(); g.ellipse(16, 11.4, 7.6, 4.8, 0, 0, 7); g.fill();
  g.fillStyle = e.active ? '#c9682c' : '#4a5150'; g.beginPath(); g.ellipse(16, 11.6, 5.8, 3.4, 0, 0, 7); g.fill();
  if (e.active) { g.fillStyle = '#f2d27a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(13 + i * 3, 11.5 + Math.sin(t * 6 + i * 2) * 1.2, 1.1, 0, 7); g.fill(); } }
  g.fillStyle = '#2b3130'; g.fillRect(8, 23, 16, 4.6); g.fillStyle = e.active ? '#ff9a4d' : '#5f6a58'; g.fillRect(9.4, 24.2, 13.2, 2.2);
  spout(g, 32, e.dir || 0);
};

// --------------------------- Panel: comida y gente ---------------------------

let vidaHtml = '';
function foodHtml() {
  const p = S.player, on = hungerOn();
  const mine = Object.keys(FOODS).filter((k) => avail(k) >= 1);
  let h = '<section class="v-sec">';
  if (on) h += `<div class="row"><span>Comida</span><span>${Math.round(p.food * 100)} %</span></div>${bar(p.food, p.food < 0.25 ? 'bad' : '')}<div class="row"><span>Agua</span><span>${Math.round(p.water * 100)} %</span></div>${bar(p.water, p.water < 0.25 ? 'bad' : '')}`;
  else h += '<p class="muted small">En esta partida no tenés hambre ni sed. Los platos cocinados igual te dan ventajas, y tu gente sí come.</p>';
  const b = mealBuff(p);
  if (b) h += `<p class="ok">${BUFFS[b].name} (${Math.ceil(p.meal.t / 60)} min)</p>`;
  h += mine.length ? `<div class="r-tenes"><span>Tocá para comer o tomar</span></div><div class="v-comida">${mine.map((k) => `<button type="button" class="ficha" data-v="eat:${k}">${itemImg(k)}<b>${fmt(Math.floor(avail(k)))}</b><i>${ITEMS[k].name}</i></button>`).join('')}</div>`
    : '<p>No tenés nada para comer. Juntá <b>frutos</b> y <b>papas</b> en el pasto y cociná en una <b>fogata</b>.</p>';
  if (on) h += '<div class="actions"><button type="button" class="primary" data-v="enough">Comer y tomar lo que haga falta</button></div>';
  return h + '</section>';
}
function renderVida() {
  const box = $('vida-body');
  if ($('vida').hidden || pressing() || !playerOn()) return;
  const h = vidaBody();
  if (h !== vidaHtml) { vidaHtml = h; box.innerHTML = h; paintFaces(); }
}
function openVida() { vidaHtml = ''; openModal('vida'); renderVida(); }

function updateVidaChip() {
  const c = $('food-chip'), show = playerOn() && (hungerOn() || (S.folk && S.folk.list.length > 0));
  c.hidden = !show;
  if (show) {
    const p = S.player;
    setText(c, hungerOn() ? `🍎 ${Math.round((p.food ?? 1) * 100)} 💧 ${Math.round((p.water ?? 1) * 100)}` : `🏠 ${S.folk.list.length}`);
    c.classList.toggle('warn', hungerOn() && Math.min(p.food, p.water) < 0.25);
  }
  updateStoryBtn();
  updateSurpBtn();
  renderVida();
}

function initVida() {
  const open = (tab) => () => { vidaWho = null; vidaTab = tab; openVida(); };
  $('food-chip').addEventListener('click', () => open(hungerOn() ? 'comida' : 'gente')());
  $('btn-vida').addEventListener('click', open('comida'));
  $('hist-btn').addEventListener('click', open('gente'));
  onTap($('vida-body'), '[data-v]', (b) => {
    const [act, v] = b.dataset.v.split(':');
    if (act === 'eat') eat(v);
    else if (act === 'enough') eatEnough();
    else peopleAct(act, v);
    vidaHtml = ''; renderVida();
  });
}

// El próximo paso de la guía cuando falta comida o agua
function guideHunger() {
  if (!hungerOn() || offEarth()) return null;
  const p = S.player, x = Math.floor(p.x), y = Math.floor(p.y);
  if (p.water < 0.3) {
    if (avail('agua_limpia') >= 1) return { el: '#food-chip', text: 'Tenés sed. Tocá el ícono de la <b>manzana</b> y tomá agua.' };
    const o = nearestShore(x, y, 60);
    return { ...(o && { x: o.x + 0.5, y: o.y + 0.5 }), name: 'Tomá agua acá', text: 'Tenés sed. Tocá la <b>orilla del agua</b>: tomás y de paso llenás las cantimploras.' };
  }
  if (p.food < 0.3) {
    if (Object.keys(FOODS).some((k) => FOODS[k].f && avail(k) >= 1)) return { el: '#food-chip', text: 'Tenés hambre. Tocá el ícono de la <b>manzana</b> y comé algo.' };
    const o = nearestBush(x, y, 40);
    return { ...(o && { x: o.x + 0.5, y: o.y + 0.5 }), name: o ? ITEMS[o.k].name : '', text: 'Tenés hambre. Tocá una <b>planta con frutos o papas</b> para juntarlos. Cocinados en una <b>fogata</b> llenan mucho más.' };
  }
  return null;
}
