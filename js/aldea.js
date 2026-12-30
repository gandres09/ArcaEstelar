'use strict';
// =====================================================================
//  Lo que une la fábrica, el árbol y la gente:
//  - Operar: alguien se para al lado de una máquina y la hace rendir más.
//  - Pedidos: la aldea pide cosas de la fábrica. Con cada entrega crece,
//    da comida, experiencia y estrellas para el árbol.
//  - Equipo: herramientas, ropa y radio para cada persona, hechos en la fábrica.
//  S.folk.orders = pedidos entregados; S.folk.order = { need: {k: n}, why, day }
// =====================================================================

// --------------------------- Operar máquinas ---------------------------

const OPER_KINDS = new Set(['assembler', 'assembler2', 'chem', 'furnace', 'efurnace']);
// Las estrellas que cambian la fábrica o a tu gente. En línea valen las de quien abrió la sala
// (viajan en la partida), para que las dos compus hagan la misma cuenta.
const folkFx = () => (NET.on ? S.hostFx || NO_FX : myFx());
const HOST_FX = ['oper', 'lab', 'pedido', 'folkWork', 'folkMood', 'folkFood', 'folkHit', 'folkLearn'];
const operMult = (e) => (e.operT > S.playTime ? 1 + e.oper : 1);
const operBonus = (v) => (0.15 + 0.025 * v.skill.operar) * (1 + folkFx().oper) * (v.mood < 0.35 ? 0.6 : 1);
WORK.operar = (v, hx, hy) => {
  const e = folkCache().machines.filter((m) => !m._dead && !(m._noReach > S.playTime) && wdist(m.x, m.y, hx, hy) < FOLK_RANGE && !taken(v, 'o' + m.id))
    .sort((a, b) => (b.post ? 1 : 0) - (a.post ? 1 : 0) || (b.active ? 1 : 0) - (a.active ? 1 : 0) || (b.id === v.last ? 1 : 0) - (a.id === v.last ? 1 : 0) || a.id - b.id)[0];
  if (!e || (!e.active && !e.post)) return null;
  v.last = e.id;
  const s = sizeOf(e.type) / 2;
  return { x: Math.floor(e.x + s), y: Math.floor(e.y + s), near: 0.7 + s, time: 40, man: e.id, key: 'o' + e.id };
};
// Mientras está al lado, la máquina va más rápido. Devuelve false si la máquina ya no está
function operStep(v, t) {
  const e = at(t.x, t.y);
  if (!e || e.id !== t.man) return false;
  e.oper = operBonus(v); e.operT = S.playTime + 1.5; e._who = v.name;
  return true;
}
// En el panel de la máquina
function operHtml(e) {
  if (!folkOn() || !S.folk.list.length || !OPER_KINDS.has(kindOf(e.type)) || BUILDINGS[e.type].cook || BUILDINGS[e.type].farm) return '';
  const on = e.operT > S.playTime;
  return `<div class="row"><span>${on ? (folkAtWork(e).length ? 'Atendida' : `La atiende ${escapeHtml(e._who || 'alguien')}`) : 'Nadie la atiende todavía'}</span><span class="${on ? 'ok' : 'muted'}">${on ? `+${Math.round(e.oper * 100)} % de velocidad` : ''}</span></div>
    <div class="actions"><button type="button" data-act="post" class="${e.post ? 'primary' : ''}">${e.post ? 'Tiene prioridad' : 'Que la atiendan primero'}</button>${on ? '' : '<button type="button" data-act="gente">Elegir quién</button>'}</div>`;
}

// --------------------------- Equipo para cada persona ---------------------------

const KITS = {
  herram: { name: 'Herramientas', cost: { gear: 8, iron_stick: 4 }, desc: 'Trabaja un 20 % más rápido' },
  ropa:   { name: 'Ropa de trabajo', cost: { quitina: 3, cable: 12 }, desc: 'Se lastima y se enferma la mitad' },
  radio:  { name: 'Radio a pilas', cost: { circuit: 6, copper_plate: 8 }, desc: 'Se aburre la mitad y le alegra el día' },
};
// Se paga con lo de la Nave y lo de la mochila, estés donde estés
const stockHtml = (c) => Object.entries(c).map(([k, n]) => `<span class="${stockHas({ [k]: n }) ? '' : 'bad'}">${itemLabel(k, n)}</span>`).join(' ');
const hasKit = (v, k) => !!(v.kit && v.kit[k]);
const kitHtml = (v) => `<section class="v-sec"><h2>Equipo</h2><p class="muted small">Cosas de tu fábrica que le mejoran la vida.</p>${Object.keys(KITS).map((k) => {
  const d = KITS[k], got = hasKit(v, k);
  return `<div class="v-kit"><div><b>${d.name}</b><span class="small muted">${d.desc}</span>${got ? '' : `<span class="small">${stockHtml(d.cost)}</span>`}</div>${got ? '<span class="ok">Ya tiene</span>' : `<button type="button" class="small-btn" data-v="kit:${v.id},${k}"${stockHas(d.cost) ? '' : ' disabled'}>Darle</button>`}</div>`;
}).join('')}</section>`;
function giveKit(v, k) {
  const d = KITS[k];
  if (!d || hasKit(v, k) || !stockHas(d.cost)) return;
  stockPay(d.cost);
  (v.kit || (v.kit = {}))[k] = 1;
  remember(v, 'equipo'); say(v, pick(['¡Para mí! ¡Gracias!', 'Esto me cambia todo.', '¿Lo hiciste vos?'])); sfx('place');
}

// --------------------------- La aldea crece ---------------------------

const TOWN = [
  { at: 1,  name: 'Luces', gives: 'La aldea tiene luz de noche y la gente nueva llega sabiendo más.' },
  { at: 4,  name: 'Mercado', gives: 'Cada mañana mandan comida a la Nave.' },
  { at: 8,  name: 'Casas nuevas', gives: 'Hay cuatro personas buscando trabajo por día y podés tener hasta 16.' },
  { at: 13, name: 'Escuela', gives: 'Tu gente aprende un 30 % más rápido.' },
  { at: 20, name: 'Pueblo', gives: 'Todos están orgullosos: mejor ánimo y 10 % más de trabajo.' },
];
const TOWN_STARS = 2;   // estrellas para el árbol con cada paso
const townLevel = () => { const n = (S && S.folk && S.folk.orders) || 0; let l = 0; while (l < TOWN.length && n >= TOWN[l].at) l++; return l; };
const folkMax = () => (townLevel() >= 3 ? 16 : FOLK_MAX);

// Lo que pueden pedir: [objeto, cuánto vale, desde qué capítulo, para qué]
const WANTS = [
  ['iron_plate', 1, 0, 'arreglar los techos'], ['copper_plate', 1, 0, 'hacer ollas nuevas'], ['stone', 0.6, 0, 'empedrar el camino'], ['brick', 1.6, 0, 'levantar un horno de pan'],
  ['gear', 2.4, 0, 'mover el molino'], ['cable', 1, 1, 'tender luces'], ['circuit', 4, 1, 'armar una radio'], ['steel', 6, 2, 'hacer herramientas que duren'],
  ['concrete', 2, 3, 'hacer una plaza'], ['engine', 12, 3, 'subir agua del lago'], ['plastic', 8, 4, 'techar la huerta'], ['battery', 16, 5, 'tener luz toda la noche'],
  ['processor', 28, 5, 'armar la escuela'], ['titanium_plate', 12, 6, 'construir un puente'],
];
function newOrder() {
  const f = S.folk, n = f.orders || 0, ch = chapterIdx();
  const pool = WANTS.filter(([k, , c]) => c <= ch && (c === 0 || (S.produced[k] || 0) >= 10) && !(f.lastWant || []).includes(k));
  const size = Math.min(2600, 36 * 1.27 ** n), need = {}, l = pool.sort((a, b) => b[1] * Math.random() - a[1] * Math.random()).slice(0, n < 2 ? 1 : 2);
  if (!l.length) return;
  for (const [k, w] of l) { const q = size / l.length / w; need[k] = q < 20 ? Math.max(3, Math.round(q)) : Math.round(q / 5) * 5; }
  f.order = { need, why: l[0][3], day: S.day };
  f.lastWant = l.map((w) => w[0]);
}
function orderGift() {
  const n = S.folk.orders || 0, m = 1 + folkFx().pedido, g = { papa_asada: Math.round((4 + Math.min(10, n)) * m) };
  if (n % 3 === 1) g.yuyo = Math.round(3 * m);
  if (n % 3 === 2) g.guiso = Math.round((1 + Math.min(4, n / 4)) * m);
  return g;
}
const orderXp = () => Math.round((30 + Math.min(320, 14 * (S.folk.orders || 0))) * (1 + folkFx().pedido));
function deliverOrder() {
  const f = S.folk, o = f.order;
  if (!o || !stockHas(o.need)) return;
  const was = townLevel(), gift = orderGift(), xp = orderXp();
  stockPay(o.need); stockGive(gift);
  f.orders = (f.orders || 0) + 1; f.order = null; f.orderAt = S.playTime + 75;
  repAdd(5); gainXp(xp); folkAll('generoso'); sfx('mission');
  const now = townLevel();
  folkLog(`La aldea recibió tu envío para ${o.why}. Mandaron ${listTxt(gift)}.`, true);
  if (now > was) {
    const t = TOWN[now - 1];
    banner('La aldea creció', `🏠 ${t.name}`, `<div>${t.gives}</div><div class="muted small">Ganaste ${TOWN_STARS} estrellas para tu árbol de habilidades.</div>`, 'chapter');
    if (now === 3) newOffers();
  }
}
let townT = 0;
function tickTown(dt) {
  if ((townT -= dt) > 0 || !S.folk.camp) return;
  townT = 1;
  if (NET.on) { const fx = myFx(); S.hostFx = Object.fromEntries(HOST_FX.map((k) => [k, fx[k] || 0])); }
  const f = S.folk;
  if (!f.order && S.playTime > Math.max(f.orderAt || 0, 480) && chapterIdx() > 0) newOrder();
  if (f.order && !f.order.told && !surpFoes().length && stockHas(f.order.need)) { f.order.told = 1; toast('Ya tenés lo que pidió la aldea. Entregalo en <b>Comida y gente</b>, en Aldea.'); }
  if (f.sentDay === undefined) f.sentDay = S.day;
  if (townLevel() >= 2 && f.sentDay < S.day) {
    f.sentDay = S.day;
    const g = { papa_asada: 3 + townLevel() * 2, fruto: 4 };
    stockGive(g); folkLog(`Llegó el carro de la aldea con ${listTxt(g)}.`);
  }
}
function townHtml() {
  if (!S.folk || !S.folk.camp) return '<p>En esta partida no hay ninguna aldea cerca.</p>';
  const f = S.folk, o = f.order, n = f.orders || 0, lv = townLevel(), next = TOWN[lv], from = lv ? TOWN[lv - 1].at : 0;
  let h = '<section class="v-sec"><h2>Lo que piden</h2>';
  if (o) {
    h += `<p>Quieren ${o.why} y te piden:</p>${Object.entries(o.need).map(([k, q]) => { const got = Math.min(q, folkStock(k) + Math.floor((S.pinv && S.pinv[k]) || 0)); return `<div class="row"><span>${itemLabel(k)}</span><span class="${got >= q ? 'ok' : ''}">${fmt(got)} de ${fmt(q)}</span></div>${bar(got / q)}`; }).join('')}
      <p class="small">A cambio: ${Object.entries(orderGift()).map(([k, n]) => itemLabel(k, n)).join(' ')} y ${orderXp()} de experiencia.</p>
      <div class="actions"><button type="button" class="primary" data-v="order"${stockHas(o.need) && folkHost() ? '' : ' disabled'}>Entregar</button>${o.day < S.day ? '<button type="button" data-v="reorder">Pedirles otra cosa</button>' : ''}</div>
      <p class="muted small">Cuenta lo que está guardado en la Nave y lo que llevás encima.</p>`;
  } else h += chapterIdx() > 0 ? '<p>Están viendo qué les hace falta. Enseguida avisan.</p>' : '<p>Cuando termines el primer capítulo, la aldea va a empezar a pedirte cosas de tu fábrica.</p>';
  h += `</section><section class="v-sec"><h2>Cómo crece</h2>${next ? `<p class="small">${n - from} de ${next.at - from} envíos para el próximo paso: <b>${next.name.toLowerCase()}</b>.</p>${bar((n - from) / (next.at - from))}` : '<p class="ok">La aldea ya es un pueblo.</p>'}
    ${TOWN.map((t, i) => `<div class="v-paso${i < lv ? ' ok' : ''}"><b>${t.name}</b><span class="small muted">${t.gives}</span></div>`).join('')}<p class="muted small">Cada paso da ${TOWN_STARS} estrellas para el árbol de habilidades.</p></section>`;
  return h;
}

// --------------------------- Dibujo ---------------------------

const TOWN_LAMPS = [[-2, -1.4], [3.4, -1.4], [3.2, 3.6]];
// Lo que se le va sumando al dibujo de la aldea
function drawTown(g, c) {
  const lv = townLevel(), X = c.x * TILE, Y = c.y * TILE;
  if (!lv) return;
  for (const [dx, dy] of TOWN_LAMPS) {
    const x = X + dx * TILE, y = Y + dy * TILE;
    g.fillStyle = 'rgba(12,16,10,0.3)'; g.beginPath(); g.ellipse(x + 2, y + 1, 6, 2.6, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 27); g.stroke();
    g.strokeStyle = '#96683a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = darkness() > 0.3 ? '#ffd98a' : '#d8c08a'; g.strokeStyle = INK; g.lineWidth = 1.3;
    rrect(g, x - 4.5, y - 36, 9, 11, 2); g.fill(); g.stroke();
  }
  if (lv >= 2) {   // el puesto del mercado
    const x = X - 1.2 * TILE, y = Y + 4.6 * TILE;
    g.fillStyle = 'rgba(12,16,10,0.3)'; g.fillRect(x - 20, y - 2, 46, 8);
    g.strokeStyle = INK; g.lineWidth = 1.5;
    g.fillStyle = '#a8825a'; g.fillRect(x - 21, y - 13, 42, 14); g.strokeRect(x - 21, y - 13, 42, 14);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#efe8d6' : '#b5432f'; g.beginPath(); g.moveTo(x - 24 + i * 8, y - 31); g.lineTo(x - 16 + i * 8, y - 31); g.lineTo(x - 16 + i * 8, y - 20); g.arc(x - 20 + i * 8, y - 20, 4, 0, Math.PI); g.closePath(); g.fill(); g.stroke(); }
    for (const [i, col] of ['#c0472f', '#d79b2b', '#6f9a3c'].entries()) { g.fillStyle = col; g.beginPath(); g.arc(x - 12 + i * 12, y - 13, 4, Math.PI, 0); g.fill(); g.stroke(); }
  }
  if (lv >= 4) {   // la campana de la escuela
    const x = X + 5 * TILE, y = Y - 0.2 * TILE;
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x - 9, y - 30); g.lineTo(x + 9, y - 30); g.lineTo(x + 9, y); g.stroke();
    g.strokeStyle = '#96683a'; g.lineWidth = 2.6; g.stroke();
    g.fillStyle = '#d9b04c'; g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - 6, y - 15); g.quadraticCurveTo(x - 5, y - 27, x, y - 27); g.quadraticCurveTo(x + 5, y - 27, x + 6, y - 15); g.closePath(); g.fill(); g.stroke();
  }
  if (lv >= 5) {   // la bandera del pueblo
    const x = X + 0.5 * TILE, y = Y - 3.2 * TILE, w = Math.sin(time * 2.4) * 2;
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 46); g.stroke(); g.strokeStyle = '#c9c2ae'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#e0572c'; g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + 1, y - 46); g.quadraticCurveTo(x + 12, y - 48 + w, x + 25, y - 44 + w); g.lineTo(x + 25, y - 30 + w); g.quadraticCurveTo(x + 12, y - 34 + w, x + 1, y - 31); g.closePath(); g.fill(); g.stroke();
  }
}
