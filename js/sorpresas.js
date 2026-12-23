'use strict';
// =====================================================================
//  Sorpresas: una por capítulo en la mitad del juego (del 3 al 7, contando desde 1).
//  Cada una pasa una sola vez, un rato después de empezar el capítulo.
//  S.surp  = { at, done: {id: 1}, cur: { id, st, x, y, ... } }
//  S.perks = { id: 1 }  mejoras que quedan para siempre
//  Las decide quien abrió la sala; el resto las ve y pelea igual.
// =====================================================================

const PERKS = {
  planos:  ['Planos antiguos', 'Las ensambladoras van un 10 % más rápido.'],
  rayo:    ['Batería de tormenta', 'Los laboratorios van un 10 % más rápido.'],
  cavador: ['Amistad con el Cavador', 'Los taladros sacan un 12 % más.'],
  garra:   ['Garra del Cavador', 'Hacés un 8 % más de daño.'],
  calculo: ['Otra voz en la Nave', 'Los laboratorios van un 8 % más rápido.'],
  voces: ['Las siete voces', 'Caminás un 6 % más rápido.'],
  meteoro: ['Horno de meteorito', 'Los hornos funden un 12 % más rápido.'],
};
const perk = (k) => !!(S.perks && S.perks[k]);
const winPerk = (k) => { (S.perks || (S.perks = {}))[k] = 1; };
const perkMult = (e) => perkOnly(e) * despMult(e);
function perkOnly(e) {
  if (!S.perks) return 1;
  const k = kindOf(e.type);
  if (k === 'miner' || k === 'eminer') return S.perks.cavador ? 1.12 : 1;
  if (k === 'furnace' || k === 'efurnace') return S.perks.meteoro ? 1.12 : 1;
  return S.perks.planos && BUILDINGS[e.type].cat === 'producción' && !BUILDINGS[e.type].machine ? 1.1 : 1;
}
const perkLab = () => 1 + (perk('rayo') ? 0.1 : 0) + (perk('calculo') ? 0.08 : 0);

// La Nave habla: con la voz apagada, sale como aviso
function shipSays(face, text) {
  if (OPT.voz && playerOn()) radio.queue.push(['sorpresa', () => true, face, text]); else toast(text);
}
const surpHas = (c) => Object.entries(c).every(([k, n]) => avail(k) >= n);
const surpPay = (c) => { for (const k in c) takeItem(k, c[k]); };
const surpGive = (c) => { for (const k in c) giveItem(k, c[k]); return listTxt(c); };
const surpFoes = () => S.creatures.filter((c) => c.lair === 'sorpresa');
const surpLevel = () => Math.max(1, Math.min(11, Math.round(((S.player && S.player.lvl) || 4) * 0.55)));

// Un lugar despejado al que se pueda llegar caminando desde la Nave
function surpSpot(near, far) {
  const h = shipCenter(), c = h;
  const clear = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const tx = wrapX(x + dx), ty = wrapY(y + dy); if (at(tx, ty) || oreAt(tx, ty) || treeAt(tx, ty) || cliffAt(tx, ty) || campSolid(tx, ty)) return false; } return true; };
  let tries = 0;   // buscar un camino que no existe cuesta: pocas veces por intento, y si no, prueba al minuto
  for (let i = 0; i < 260 && tries < 10; i++) {
    const a = Math.random() * Math.PI * 2, d = near + (far - near) * Math.random() + i * 0.12, x = wrapX(Math.round(c.x + Math.cos(a) * d)), y = wrapY(Math.round(c.y + Math.sin(a) * d));
    if (wdist(x, y, h.x, h.y) < near * 0.7 || !clear(x, y) || S.entities.some((e) => isEnemyB(e) && wdist(e.x, e.y, x, y) < 22)) continue;
    if (S.folk && S.folk.camp && wdist(S.folk.camp.x, S.folk.camp.y, x, y) < 14) continue;
    tries++;
    if (walkPath(Math.floor(h.x), Math.floor(h.y) + 3, x, y, 2, 14000)) return { x, y };
  }
  return null;
}
function surpMark(c, name, icon) {
  ensureMarkers();
  S.markers = S.markers.filter((m) => m.id !== 'sorpresa');
  if (c) { S.markers.push({ id: 'sorpresa', x: c.x + 0.5, y: c.y - 1.6, name, icon, by: null }); reveal(c.x, c.y, 7); }
}

// ch: capítulo (desde 0); ok: si ya puede pasar; start(c): prepara y devuelve false si no hay lugar;
// step(c, dt): cada cuadro; goal(c): lo que dice el botón; text(c) y opts(c): el panel. far: hay que ir hasta ahí
const SURPRISES = {
  puerta: { ch: 2, name: 'La puerta enterrada', far: true,
    start(c) {
      const p = surpSpot(42, 62); if (!p) return false;
      Object.assign(c, p); surpMark(c, 'Metal enterrado', '⭐');
      shipSays('ok', 'Hay metal bajo la tierra, y es demasiado recto para ser natural. Te lo marqué en el mapa. Yo no lo puse ahí.');
    },
    goal: (c) => (c.st === 1 ? `Guardianes: quedan ${surpFoes().length}` : c.st === 2 ? 'La puerta está abierta' : 'La puerta enterrada'),
    text: (c) => (c.st === 0 ? 'Es una puerta de metal, más vieja que cualquier cosa que conozcas. Tiene un mecanismo roto al costado. Con piezas de tu fábrica se podría arreglar.'
      : c.st === 1 ? 'El mecanismo arrancó y algo despertó con el ruido. Primero hay que sacarse de encima a los guardianes.'
        : 'Adentro hay una fábrica entera, apagada hace siglos. Hay planos en las paredes y un depósito lleno. El techo cruje: solo da tiempo para llevarse una cosa.'),
    opts: (c) => (c.st === 0 ? [{ t: 'Arreglar el mecanismo', cost: { gear: 25, circuit: 15, iron_plate: 40 }, go: () => {
      if (!S.peaceful && playerOn()) { const L = surpLevel(); for (let i = 0; i < 5; i++) { const a = i * 1.26; spawnCreature(i === 4 && L > 3 ? 'golem' : i % 2 ? 'stalker' : 'beetle', c.x + Math.cos(a) * 5, c.y + Math.sin(a) * 5, L, { angry: true, guard: true, lair: 'sorpresa' }); } c.st = 1; sfx('alarm'); return 'Los engranajes giran. La tierra se mueve alrededor tuyo.'; }
      c.st = 2; return 'Los engranajes giran y la puerta se abre despacio.'; } }]
      : c.st === 1 ? [] : [
        { t: 'Llevarse los planos', note: PERKS.planos[1], go: () => { winPerk('planos'); surpEnd(); return 'Alcanzaste a sacar los planos antes de que cayera el techo. Alguien ya había hecho lo mismo que vos, acá, hace muchísimo.'; } },
        { t: 'Llevarse lo del depósito', note: '80 de acero, 60 circuitos, 15 motores y 4 cristales', go: () => { surpGive({ steel: 80, circuit: 60, engine: 15, cristal: 4 }); surpEnd(); return 'Saliste con la mochila llena y polvo hasta en las orejas.'; } }]),
    step(c) { if (c.st === 1 && !surpFoes().length) { c.st = 2; sfx('mission'); shipSays('feliz', 'Los guardianes se apagaron y la puerta quedó abierta. Adentro hay luz.'); } },
  },

  tormenta: { ch: 3, name: 'La gran tormenta', ok: () => hasTech('electricity'),
    start(c) {
      Object.assign(c, { t: 300, hits: 0, n: 0 });
      shipSays('mal', 'Se acerca una tormenta enorme. Llega en cinco minutos. Poné pararrayos entre tus máquinas: si atrapan diez rayos, me guardo la energía.');
    },
    goal: (c) => (c.st === 0 ? `Tormenta en ${mmss(c.t)}` : `Rayos atrapados: ${c.hits} de 10`),
    text: (c) => (c.st === 0 ? `Llega en ${mmss(c.t)}. Los rayos van a caer sobre tu base. Un pararrayos cuida todo lo que tenga a 30 casillas y guarda la energía de cada rayo. Tenés ${countOf('lightningrod')}.` : `Ya está encima. Rayos atrapados: ${c.hits} de 10. No te alejes de los pararrayos.`),
    opts: () => [],
    step(c, dt) {
      c.t -= dt;
      if (c.st === 0) { if (c.t <= 0) { c.st = 1; c.t = 100; c.next = 3; sfx('alarm'); } return; }
      if ((c.next -= dt) <= 0) {
        c.next = 2.6 + Math.random() * 2.4;
        const h = shipCenter(), l = S.entities.filter((e) => isPlayer(e) && !isBelt(e.type) && wdist(e.x, e.y, h.x, h.y) < 70), e = pick(l) || h;
        const x = wrapX(e.x + (Math.random() - 0.5) * 9), y = wrapY(e.y + (Math.random() - 0.5) * 9);
        if (S.entities.some((r) => r.type === 'lightningrod' && wdist(r.x + 0.5, r.y + 0.5, x, y) <= ROD_RADIUS + 10 * ((r.mk || 1) - 1))) c.hits++;
        strikeAt(x, y, true);
      }
      if (c.t > 0) return;
      const good = c.hits >= 10;
      if (good) { winPerk('rayo'); shipSays('feliz', `Atrapamos ${c.hits} rayos. Los laboratorios van a ir un diez por ciento más rápido, para siempre.`); banner('Pasó la gran tormenta', PERKS.rayo[0], `<div>${PERKS.rayo[1]}</div>`, 'chapter'); } else {
        const g = surpGive({ quartz: 30, cristal: 3 });
        shipSays('ok', `Pasó. Atrapamos ${c.hits} rayos y no alcanzó para guardar energía, pero la arena quemada dejó ${g}.`);
      }
      gainXp(150); surpEnd();
    },
  },

  cavador: { ch: 4, name: 'Algo se mueve abajo', far: true,
    start(c) {
      const p = surpSpot(34, 56); if (!p) return false;
      Object.assign(c, p); surpMark(c, 'La tierra tiembla', '⚠️'); shake = OPT.temblor ? Math.max(shake, 8) : shake;
      shipSays('mal', 'Eso no fue un terremoto. Algo muy grande se mueve bajo tierra y sacó la cabeza cerca de la base. Está marcado.');
    },
    goal: (c) => (c.st === 1 ? 'Vencé al Cavador' : 'Algo se mueve abajo'),
    text: (c) => (c.st === 1 ? 'El Cavador está despierto y muy enojado.' : 'Es un Cavador. Vive bajo la roca y el ruido de las bombas no lo deja dormir. Te mira con sus ojos chiquitos y no parece decidido.'),
    opts: (c) => (c.st === 1 ? [] : [
      { t: 'Ofrecerle comida', cost: { papa_asada: 12, mermelada: 6 }, note: PERKS.cavador[1], go: () => { winPerk('cavador'); surpEnd(); return 'Come despacio, eructa y se mete en la tierra. Esa misma noche empieza a cavar al lado de tus taladros.'; } },
      ...(S.peaceful ? [] : [{ t: 'Pelear', note: `${PERKS.garra[1]} Además deja botín especial.`, go: () => { c.st = 1; surpBoss(c); return 'Golpea el piso y se te viene encima. Hace un pozo donde pega: no te quedes quieto.'; } }]),
    ]),
    step(c) {
      if (c.st !== 1) return;
      if (c.dead) { winPerk('garra'); shipSays('feliz', 'Lo venciste. Dejó una garra más dura que el acero: con eso tus armas van a pegar más fuerte.'); banner('Venciste al Cavador', PERKS.garra[0], `<div>${PERKS.garra[1]}</div>`, 'chapter'); surpEnd(); return; }
      if (!surpFoes().some((k) => k.k === 'cavador') && heroes().some((h) => wdist(h.x, h.y, c.x, c.y) < 14)) surpBoss(c);
    },
  },

  capsula: { ch: 5, name: 'La cápsula 313', far: true,
    start(c) {
      const p = surpSpot(48, 72); if (!p) return false;
      Object.assign(c, p, { v: { id: 'vega', name: 'Vega', look: 313 } }); surpMark(c, 'Cápsula 313', '⭐');
      shipSays('ok', 'La lista decía trescientas doce cápsulas. Acaba de encenderse la trescientas trece, y está en tierra. Alguien viajaba sin anotarse.');
    },
    goal: (c) => (c.st ? 'Vega despertó' : 'La cápsula 313'),
    text: (c) => (c.st ? 'Se llama Vega. Cuidaba las máquinas de la Esperanza y se escondió cuando la dejaron afuera de la lista. Quiere ayudar.' : 'La cápsula sigue fría y adentro hay alguien durmiendo. La batería está casi vacía: hay que darle energía antes de abrir.'),
    opts: (c) => (!c.st ? [{ t: 'Conectar energía', cost: { circuit: 40, copper_plate: 60, steel: 20 }, go: () => { c.st = 1; sfx('tech'); return 'La tapa se levanta. Alguien tose y pregunta en qué año están.'; } }] : [
      ...(folkOn() ? [{ t: 'Que se sume a tu gente', note: 'Experta en máquinas y en ciencia. Necesita una cama y comida', go: () => { const h = shipCenter(); surpVega(c, h); surpEnd(); return 'Vega junta sus cosas y va para la base. Ya tiene opiniones sobre tus cintas.'; } }] : []),
      { t: 'Que ayude desde la Nave', note: PERKS.calculo[1], go: () => { winPerk('calculo'); surpEnd(); return 'Vega se instala en el puente. Ahora la Nave tiene con quién discutir los cálculos.'; } }]),
  },

  meteoros: { ch: 6, name: 'Lluvia de meteoritos',
    start(c) {
      Object.assign(c, { t: 90, falls: [], rocks: [], got: 0, left: 10 });
      shipSays('mal', 'Vienen meteoritos y van a caer cerca. Son lentos: fijate la sombra en el piso y correte. Lo que traen adentro nos sirve.');
    },
    goal: (c) => (c.st === 0 ? `Meteoritos en ${mmss(c.t)}` : `Meteoritos juntados: ${c.got} de 10`),
    text: (c) => (c.st === 0 ? `Empiezan a caer en ${mmss(c.t)}. No rompen tus edificios, pero a vos te pueden lastimar.` : `Juntaste ${c.got} de 10. Acercate a cada piedra para levantarla. Con 7 alcanza para el horno nuevo.${c.left ? '' : ` Se enfrían en ${mmss(c.t)}.`}`),
    opts: () => [],
    step(c, dt) {
      c.t -= dt;
      if (c.st === 0) { if (c.t <= 0) { c.st = 1; c.t = 420; c.next = 0; } return; }
      if (c.left > 0 && (c.next -= dt) <= 0) {
        c.next = 4 + Math.random() * 4;
        const h = heroes()[0] || shipCenter(), m = shipCenter(), o = wdist(h.x, h.y, m.x, m.y) < 60 ? h : m, d = 5 + Math.random() * 16, a = Math.random() * 7, x = wrapX(Math.floor(o.x + Math.cos(a) * d)), y = wrapY(Math.floor(o.y + Math.sin(a) * d));
        if (walkable(x, y)) { c.left--; c.falls.push({ x: x + 0.5, y: y + 0.5, t: 3.5 }); } else c.next = 0.2;
      }
      for (const f of c.falls) if ((f.t -= dt) <= 0) {
        spawnExplosion(f.x, f.y, 1.4); sfx('boom', f.x, f.y); if (OPT.temblor) shake = Math.max(shake, 5);
        c.rocks.push({ x: f.x, y: f.y });
      }
      c.falls = c.falls.filter((f) => f.t > 0);
      for (const r of c.rocks) if (heroes().some((h) => wdist(h.x, h.y, r.x, r.y) < 1.5)) {
        r.got = 1; c.got++; sfx('pick', r.x, r.y);
        const g = surpGive({ titanium_plate: 10, cristal: 1 }); toast(`Meteorito: ${g}`);
      }
      c.rocks = c.rocks.filter((r) => !r.got);
      if (c.got < 10 && c.t > 0) return;
      if (c.got >= 7) { winPerk('meteoro'); shipSays('feliz', 'Con lo que juntaste forré los hornos por dentro. Van a fundir más rápido, para siempre.'); banner('Pasaron los meteoritos', PERKS.meteoro[0], `<div>${PERKS.meteoro[1]}</div>`, 'chapter'); } else shipSays('ok', 'Las piedras que quedaron ya se enfriaron. Lo que juntaste sirve igual.');
      gainXp(300); surpEnd();
    },
  },
};
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

function surpBoss(c) { spawnCreature('cavador', c.x + 0.5, c.y + 0.5, surpLevel(), { lair: 'sorpresa', angry: true }); sfx('alarm'); }
// Lo llama killCreature cuando cae
function surpKilled(c) { const u = S.surp && S.surp.cur; if (u && u.id === 'cavador' && c.k === 'cavador') u.dead = 1; }
function surpVega(c, h) {
  const v = fillPerson({ ...c.v });
  Object.assign(v.skill, { operar: 11, estudiar: 9, reparar: 6 });
  for (const j of JOB_IDS) v.prio[j] = j === 'operar' ? 3 : j === 'estudiar' || j === 'reparar' ? 2 : 1;
  v.love.operar = 2; v.age = 34;
  joinFolk(v, h.x, h.y + 3);
}

// --------------------------- Control ---------------------------

const surpCur = () => (S && S.surp && S.surp.cur && SURPRISES[S.surp.cur.id] ? S.surp.cur : null);
const surpNear = (c) => !SURPRISES[c.id].far || (playerOn() && wdist(S.player.x, S.player.y, c.x + 0.5, c.y + 0.5) < 5);
function surpEnd() {
  const u = S.surp;
  u.done[u.cur.id] = 1; u.cur = null; u.at = S.playTime + 420;
  surpMark(null);
}
let surpT = 0;
function tickSurprise(dt) {
  if (simBg || offEarth() || !S.character || !S.creatures || S.desafio) return;
  if (NET.on && NET.role !== 'host') return;
  const u = S.surp || (S.surp = { at: S.playTime + 120, done: {}, cur: null }), c = surpCur();
  if (c) { if (SURPRISES[c.id].step) SURPRISES[c.id].step(c, dt); return; }
  if ((surpT -= dt) > 0) return;
  surpT = 1;
  const ch = chapterIdx();
  if (u.ch !== ch) { u.ch = ch; u.at = Math.max(u.at, S.playTime + 150); }
  if (S.playTime < u.at || (typeof SERVER !== 'undefined' && SERVER.on)) return;
  const id = Object.keys(SURPRISES).find((k) => !u.done[k] && SURPRISES[k].ch <= ch && (!SURPRISES[k].ok || SURPRISES[k].ok()));
  if (!id) return;
  u.cur = { id, st: 0 };
  if (SURPRISES[id].start(u.cur) === false) { u.cur = null; u.at = S.playTime + 60; return; }   // no hay lugar: prueba más tarde
  sfx('mission');
}

// --------------------------- Panel y botón ---------------------------

let surpEndTxt = null, surpHtml = '', surpSeen = false;
function surpBody() {
  if (surpEndTxt) return `<p>${escapeHtml(surpEndTxt)}</p><div class="actions"><button type="button" class="primary" data-s="ok">Continuar</button></div>`;
  const c = surpCur();
  if (!c) return '<p>Ya pasó.</p>';
  const d = SURPRISES[c.id], near = surpNear(c), host = !NET.on || NET.role === 'host';
  if (!near) {
    const k = Math.round(wdist(S.player.x, S.player.y, c.x, c.y));
    return `<p>Está a ${k} casillas de acá. Acercate para ver qué es.</p><div class="actions"><button type="button" class="primary" data-s="go">Ir hasta ahí</button></div><p class="muted small">También está marcado en el mapa.</p>`;
  }
  return `<p>${escapeHtml(d.text(c))}</p>${host ? '' : '<p class="muted small">Decide quien abrió la sala.</p>'}<div class="v-opts">${d.opts(c).map((o, i) => `<button type="button" data-s="${i}"${(o.cost && !surpHas(o.cost)) || !host ? ' disabled' : ''}>${escapeHtml(o.t)}${o.note ? `<span class="small muted">${escapeHtml(o.note)}</span>` : ''}${o.cost ? `<span class="small">${Object.entries(o.cost).map(([k, n]) => `<i class="${avail(k) >= n ? '' : 'bad'}">${itemLabel(k, n)}</i>`).join(' ')}</span>` : ''}</button>`).join('')}</div>${d.opts(c).some((o) => o.cost) ? '<p class="muted small">Cuenta lo que llevás en la mochila.</p>' : ''}`;
}
function renderSurprise() {
  if ($('sorpresa').hidden || pressing() || !playerOn()) return;
  const c = surpCur(), h = surpBody();
  if (c && !surpEndTxt) setText($('sorp-tit'), SURPRISES[c.id].name);
  if (h !== surpHtml) { surpHtml = h; $('sorpresa-body').innerHTML = h; }
}
function openSurprise() { surpEndTxt = null; surpHtml = ''; openModal('sorpresa'); renderSurprise(); }
function updateSurpBtn() {
  const b = $('sorp-btn'), c = playerOn() && !offEarth() ? surpCur() : null, show = !!c && !anyModalOpen();
  if (b.hidden === show) b.hidden = !show;
  if (show) {
    const far = SURPRISES[c.id].far && !surpNear(c);
    setText(b, SURPRISES[c.id].goal(c) + (far && c.st !== 1 ? `, a ${Math.round(wdist(S.player.x, S.player.y, c.x, c.y))} casillas` : ''));
    // Al llegar por primera vez se abre solo
    const close = SURPRISES[c.id].far && wdist(S.player.x, S.player.y, c.x + 0.5, c.y + 0.5) < 3.2;
    if (close && surpSeen !== c.id && c.st !== 1 && !radio.on && !bannerOn && $('inspector').hidden) { surpSeen = c.id; openSurprise(); }
    if (!close && far) surpSeen = null;
  }
  renderSurprise();
}
const perksHtml = () => (S.perks && Object.keys(S.perks).length ? `<div class="hallazgos"><h2>Hallazgos</h2>${Object.keys(PERKS).filter(perk).map((k) => `<p class="small"><b>${PERKS[k][0]}.</b> ${PERKS[k][1]}</p>`).join('')}</div>` : '');
function initSurprise() {
  $('sorp-btn').addEventListener('click', openSurprise);
  onTap($('sorpresa-body'), '[data-s]', (b) => {
    const a = b.dataset.s, c = surpCur();
    if (a === 'ok') { surpEndTxt = null; closeModals(); return; }
    if (!c) return;
    if (a === 'go') { closeModals(); walkTo(c.x + 0.5, c.y + 1.5, 1.5); return; }
    const o = SURPRISES[c.id].opts(c)[+a];
    if (!o || !surpNear(c) || (o.cost && !surpHas(o.cost)) || (NET.on && NET.role !== 'host')) return;
    if (o.cost) surpPay(o.cost);
    surpEndTxt = o.go(); sfx('place'); save();
    surpHtml = ''; renderSurprise();
  });
}

// --------------------------- Dibujo ---------------------------

function drawSurprise(g, t) {
  const c = surpCur();
  if (!c || offEarth()) return;
  const ink = (w = 1.8) => { g.strokeStyle = INK; g.lineWidth = w; };
  if (c.id === 'meteoros') {
    for (const f of c.falls || []) {
      const k = 1 - f.t / 3.5, x = f.x * TILE, y = f.y * TILE;
      g.fillStyle = `rgba(12,16,10,${0.15 + k * 0.35})`; g.beginPath(); g.ellipse(x, y, 14 + k * 26, 8 + k * 16, 0, 0, 7); g.fill();
      g.strokeStyle = '#e0572c'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 40, 24, 0, 0, 7); g.stroke();
      const q = Math.max(0, f.t) * 190;
      if (f.t < 1.6) { g.strokeStyle = '#ffb25a'; g.lineWidth = 8; g.beginPath(); g.moveTo(x + q * 0.4, y - q); g.lineTo(x + q * 0.4 + 26, y - q - 62); g.stroke(); g.fillStyle = '#6d5a55'; ink(); g.beginPath(); g.arc(x + q * 0.4, y - q, 11, 0, 7); g.fill(); g.stroke(); }
    }
    for (const r of c.rocks || []) {
      const x = r.x * TILE, y = r.y * TILE;
      g.fillStyle = 'rgba(30,22,16,0.4)'; g.beginPath(); g.ellipse(x, y + 4, 22, 12, 0, 0, 7); g.fill();
      g.fillStyle = '#6d5a55'; ink(); g.beginPath(); g.moveTo(x - 11, y + 5); g.lineTo(x - 9, y - 7); g.lineTo(x + 1, y - 12); g.lineTo(x + 11, y - 4); g.lineTo(x + 9, y + 7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = Math.sin(t * 5) > 0 ? '#ff9a4a' : '#e0572c'; g.beginPath(); g.moveTo(x - 4, y - 5); g.lineTo(x + 2, y - 2); g.lineTo(x - 1, y + 3); g.closePath(); g.fill();
    }
    return;
  }
  if (c.x === undefined || !tileExplored(c.x, c.y)) return;
  g.save(); g.translate((c.x + 0.5) * TILE, (c.y + 0.5) * TILE);
  if (c.id === 'puerta') {
    g.fillStyle = 'rgba(60,44,28,0.75)'; g.beginPath(); g.ellipse(0, 6, 54, 32, 0, 0, 7); g.fill();
    ink(2.2); g.fillStyle = '#5d6a6b'; rrect(g, -38, -24, 76, 50, 5); g.fill(); g.stroke();
    g.fillStyle = c.st === 2 ? '#1a1410' : '#7f8f8d'; g.fillRect(-29, -16, 58, 35); g.strokeRect(-29, -16, 58, 35);
    if (c.st === 2) { g.fillStyle = '#f0cf7a'; for (let i = 0; i < 3; i++) g.fillRect(-20 + i * 16, 6 - i * 4, 11, 4); } else {
      g.beginPath(); g.moveTo(0, -16); g.lineTo(0, 19); g.stroke();
      g.fillStyle = '#4d5a5a'; g.beginPath(); g.arc(0, 1, 9, 0, 7); g.fill(); g.stroke();
      g.save(); g.translate(0, 1); g.rotate(c.st ? t : 0.4); g.fillStyle = '#c9a154'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillRect(-1.8, -7.5, 3.6, 5); } g.restore();
    }
    for (const [x, y] of [[-33, -20], [33, -20], [-33, 21], [33, 21]]) { g.fillStyle = '#c9c2ae'; g.beginPath(); g.arc(x, y, 2.3, 0, 7); g.fill(); }
    g.fillStyle = '#4c7a3f'; g.beginPath(); g.ellipse(-34, 20, 13, 6, 0.3, 0, 7); g.ellipse(30, -23, 11, 5, -0.2, 0, 7); g.fill();
  } else if (c.id === 'cavador') {
    g.fillStyle = 'rgba(60,44,28,0.8)'; g.beginPath(); g.ellipse(0, 6, 50, 30, 0, 0, 7); g.fill();
    for (let i = 0; i < 9; i++) { const a = i * 0.7; g.fillStyle = i % 2 ? '#8a6b48' : '#735636'; ink(1.4); g.beginPath(); g.arc(Math.cos(a) * 42, 6 + Math.sin(a) * 24, 8 + (i * 5) % 4, 0, 7); g.fill(); g.stroke(); }
    if (c.st === 0) { g.save(); g.translate(0, 4 + Math.sin(t * 1.6) * 2); g.rotate(Math.PI / 2); drawCavador(g, 44, 0, t); g.restore(); }
  } else if (c.id === 'capsula') {
    g.fillStyle = 'rgba(30,22,16,0.4)'; g.beginPath(); g.ellipse(4, 14, 40, 15, 0, 0, 7); g.fill();
    ink(2); g.fillStyle = '#d9d5c6'; rrect(g, -32, -17, 64, 34, 16); g.fill(); g.stroke();
    g.fillStyle = '#e0572c'; g.fillRect(-9, -16, 7, 32);
    g.fillStyle = c.st ? '#1f3134' : '#7fb8c4'; rrect(g, 4, -10, 21, 20, 8); g.fill(); g.stroke();
    if (!c.st) { g.fillStyle = '#c98d5e'; g.beginPath(); g.arc(15, 0, 5, 0, 7); g.fill(); } else { g.save(); g.translate(0, 8); drawLocal(g, { ...c.v, ang: 1.5 }, 44, 8); g.restore(); }
    g.fillStyle = Math.sin(t * 4) > 0 ? '#ff7a4d' : '#7a3a26'; g.beginPath(); g.arc(-22, -6, 3.2, 0, 7); g.fill();
  }
  g.restore();
}
// Topo gigante con placas y dos garras. Mira hacia la derecha
function drawCavador(g, s, walk, t) {
  g.strokeStyle = INK; g.lineWidth = Math.max(1.6, s * 0.03);
  const part = (fill, fn) => { g.fillStyle = fill; g.beginPath(); fn(); g.fill(); g.stroke(); };
  for (const k of [-1, 1]) {
    g.save(); g.translate(s * 0.22, k * s * 0.33); g.rotate(k * (0.35 + walk * 0.25));
    part('#6b4a34', () => g.ellipse(0, 0, s * 0.17, s * 0.1, 0, 0, 7));
    for (let i = -1; i <= 1; i++) part('#efe3c2', () => { g.moveTo(s * 0.12, i * s * 0.06 - s * 0.025); g.lineTo(s * 0.32, i * s * 0.075); g.lineTo(s * 0.12, i * s * 0.06 + s * 0.025); g.closePath(); });
    g.restore();
    part('#6b4a34', () => g.ellipse(-s * 0.25, k * s * 0.3 - walk * s * 0.03, s * 0.1, s * 0.07, 0, 0, 7));
  }
  part('#7d5a40', () => g.ellipse(-s * 0.06, 0, s * 0.42, s * 0.32, 0, 0, 7));
  for (let i = 0; i < 4; i++) part(i % 2 ? '#8d8373' : '#a1967f', () => g.ellipse(-s * 0.3 + i * s * 0.14, 0, s * 0.075, s * (0.2 + Math.sin(i + 0.6) * 0.06), 0, 0, 7));
  part('#94694a', () => g.ellipse(s * 0.32, 0, s * 0.17, s * 0.17, 0, 0, 7));
  part('#d98a86', () => g.arc(s * 0.48, 0, s * 0.055, 0, 7));
  g.fillStyle = INK; for (const k of [-1, 1]) { g.beginPath(); g.arc(s * 0.36, k * s * 0.08, Math.max(1.4, s * 0.022), 0, 7); g.fill(); }
}
