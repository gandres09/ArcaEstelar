'use strict';
// =====================================================================
//  Desafíos: seis partidas cortas, siempre con el mismo mapa y el mismo
//  equipo, para mejorar tu tiempo. Se juegan en un lugar aparte (el 4.º)
//  y no tocan ninguna de tus tres partidas.
//  S.desafio = { id, st, pen, fin }   pen: segundos sumados por caer
//  Las marcas quedan en este dispositivo: { id: mejor tiempo en segundos }
//  Uno nuevo es una entrada en DESAFIOS.
// =====================================================================

const DESA_KEY = 'arca-desafios', CAIDA = 30;
let desaRec = {};
try { desaRec = JSON.parse(localStorage.getItem(DESA_KEY) || '{}') || {}; } catch (_) { /* sin almacenamiento */ }
const MEDALLA = [['', ''], ['Bronce', '#b9763f'], ['Plata', '#b9c2c4'], ['Oro', '#efc53a']];
const medalOf = (id, t = desaRec[id]) => (!t ? 0 : t <= DESAFIOS[id].oro ? 3 : t <= DESAFIOS[id].plata ? 2 : 1);
const desaPuntos = () => Object.keys(DESAFIOS).reduce((s, k) => s + medalOf(k), 0);
const medalSvg = (n) => `<svg class="medalla" viewBox="0 0 24 28" aria-hidden="true"><path d="M7 1h4l2 9H9zM17 1h-4l-2 9h4z" fill="${n ? '#e4572e' : '#8a9694'}" stroke="#1d2a2c" stroke-width="1.4"/><path d="M12 9l7 4v8l-7 5-7-5v-8z" fill="${n ? MEDALLA[n][1] : 'none'}" stroke="${n ? '#1d2a2c' : '#8a9694'}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;

// Aprende una tecnología con todo lo que pide antes
function desaTech(id) { for (const r of TECHS[id].req) if (!S.techs[r]) desaTech(r); S.techs[id] = true; }
function desaEquipo(lvl, items) {
  const p = S.player, r = mulberry32(77);
  p.lvl = lvl;
  for (const [b, t] of items) { const g = newGear(b, t, 0, r); p.gear.push(g); p.equip[GEAR[b].slot] = g.id; }
  p.hp = playerStats(p).maxHp;
}
const desaFoes = () => S.creatures.filter((c) => c.lair === 'desafio');
const desaCerca = () => { const p = S.player; let b = null, bd = 1e9; for (const c of desaFoes()) { const d = wdist(c.x, c.y, p.x, p.y); if (d < bd && !c.hid) { bd = d; b = c; } } return b; };
// Un lugar libre lo más cerca posible de un punto, al que se llegue caminando desde otro
function desaLugar(x, y, from) {
  for (let r = 0; r < 14; r++) for (let i = 0; i < (r ? 8 : 1); i++) {
    const a = i * Math.PI / 4, tx = wrapX(Math.round(x + Math.cos(a) * r)), ty = wrapY(Math.round(y + Math.sin(a) * r));
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!walkable(wrapX(tx + dx), wrapY(ty + dy)) || at(wrapX(tx + dx), wrapY(ty + dy))) { ok = false; break; }
    if (ok && walkPath(Math.floor(from.x), Math.floor(from.y), tx, ty, 1, 9000)) return { x: tx + 0.5, y: ty + 0.5 };
  }
  return null;
}
const JEFES_FILA = ['cavador', 'queen', 'colossus'], OLEADAS = [[4, 1], [5, 1], [7, 2], [8, 2], [10, 3]];

// oro y plata: segundos. meta(d): [van, total]. item: lo que no se puede hacer a mano. tope: construcciones
const DESAFIOS = {
  linea: { name: 'Primera línea', seed: 4242, oro: 480, plata: 720,
    txt: 'Desde cero, con las manos vacías. Que 60 placas de hierro lleguen a la Nave por cinta.',
    meta: () => [S.delivered.iron_plate || 0, 60] },
  ciencia: { name: 'Luz verde', seed: 9107, oro: 390, plata: 600, item: 'sci_green',
    txt: 'Tenés una pila de placas y poco más. Que las máquinas hagan 40 packs de ciencia verde.',
    start() { ['logistic_science', 'inserters'].forEach(desaTech); S.pinv = { iron_plate: 440, copper_plate: 140, gear: 45, circuit: 12, stone: 60, coal: 90, wood: 30 }; },
    meta: () => [S.produced.sci_green || 0, 40] },
  veinte: { name: 'Veinte piezas', seed: 3318, oro: 540, plata: 900, item: 'circuit', tope: 20,
    txt: 'Que las máquinas hagan 60 circuitos, con 20 construcciones como mucho. Las cintas también cuentan.',
    start() { ['inserters'].forEach(desaTech); S.pinv = { iron_plate: 90, copper_plate: 25, gear: 50, circuit: 12, stone: 90, coal: 120, wood: 20 }; },
    meta: () => [S.produced.circuit || 0, 60] },
  noche: { name: 'La noche larga', seed: 5150, oro: 110, plata: 160, pelea: 1,
    txt: 'Cinco oleadas, una atrás de la otra, y no amanece. Vencelas a todas.',
    start(d) { desaEquipo(10, [['sword', 2], ['light', 2], ['helmet', 2], ['boots', 2]]); S.dayTime = 0.75; Object.assign(d, { ola: 0, espera: 4 }); },
    step(d, dt) {
      S.dayTime = 0.75;
      if (desaFoes().length) return;
      if (d.ola >= OLEADAS.length) { d.st = 1; return; }
      if ((d.espera -= dt) > 0) return;
      const [n, L] = OLEADAS[d.ola++], p = S.player;
      d.espera = 3;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + d.ola; let x = p.x, y = p.y;
        for (let r = 12; r > 4; r--) { x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r; if (walkableFor(x, y)) break; }
        spawnCreature(d.ola === 5 && i % 4 === 0 ? 'golem' : i % 3 === 2 ? 'stalker' : 'beetle', x, y, L, { angry: true, lair: 'desafio' });
      }
      sfx('alarm');
    },
    meta: (d) => [Math.max(0, d.ola - (desaFoes().length ? 1 : 0)), 5], dice: (d) => (desaFoes().length ? `Oleada ${d.ola} de 5: quedan ${desaFoes().length}` : 'Ya vienen'), flecha: desaCerca },
  jefes: { name: 'Los tres', seed: 6021, oro: 130, plata: 200, pelea: 1,
    txt: 'El Cavador, la Reina y el Coloso, uno detrás del otro. Cada caída suma 30 segundos.',
    start(d) { desaEquipo(14, [['sword', 3], ['light', 3], ['helmet', 3], ['boots', 3], ['gloves', 2]]); Object.assign(d, { n: 0, espera: 3 }); S.dayTime = 0.15; },
    step(d, dt) {
      if (desaFoes().some((c) => CREATURES[c.k].boss)) return;
      if (d.n >= 3) { d.st = 1; return; }
      if ((d.espera -= dt) > 0) return;
      const p = S.player; let x = p.x, y = p.y;
      for (let i = 0; i < 40; i++) { const a = i * 0.7, r = 9 - i * 0.12; x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r; if (walkableFor(x, y)) break; }
      spawnCreature(JEFES_FILA[d.n++], x, y, 2, { lair: 'desafio' });
      d.espera = 5;
    },
    meta: (d) => [Math.max(0, d.n - (desaFoes().some((c) => CREATURES[c.k].boss) ? 1 : 0)), 3], flecha: () => desaFoes().find((c) => CREATURES[c.k].boss) },
  carrera: { name: 'Doce luces', seed: 7734, oro: 70, plata: 95,
    txt: 'Doce luces encendidas alrededor de la Nave. Apagalas en orden, lo más rápido que puedas.',
    start(d) {
      const c = shipCenter(), r = mulberry32(12); let from = { x: S.player.x, y: S.player.y };
      d.l = []; d.i = 0; S.dayTime = 0.62;
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * 6.283 + 1.2, q = 28 + r() * 24;
        let s = null;
        for (const m of [1, 0.8, 0.6, 0.4]) if ((s = desaLugar(c.x + Math.cos(a) * q * m, c.y + Math.sin(a) * q * m, from))) break;
        if (s) { d.l.push(s); from = s; reveal(Math.floor(s.x), Math.floor(s.y), 12); }
      }
    },
    step(d) {
      const s = d.l[d.i], p = S.player;
      if (!s) { d.st = 1; return; }
      if (wdist(p.x, p.y, s.x, s.y) < 1.4) { d.i++; if (audio.ctx) { audio.out = audio.sfxGain; const f = midi(nota(MOODS.dia, TEMA.A[(d.i - 1) % TEMA.A.length][1])); chime([f], 0, 0.8, 0.12); } spawnBurst(s.x, s.y, '#ffd68c'); }
    },
    meta: (d) => [d.i, d.l.length], flecha: (d) => d.l[d.i] },
};
const desaTiempo = () => S.desafio.fin || S.playTime + S.desafio.pen;
const spawnBurst = (x, y, c) => { spawnDamageNum(x, y - 1, '✓', c); };

// --------------------------- Entrar y salir ---------------------------

async function startDesafio(id) {
  if (NET.on || !DESAFIOS[id]) return;
  if (saveSlot < SLOTS_N) { await leaveSlot(); backSlot = saveSlot; }
  saveSlot = DESA_SLOT;
  const D = DESAFIOS[id];
  startNewGame(D.seed, true, true, { ...defaultMapOpts(), hunger: 0 });
  S.begun = 1; S.radio = {};
  S.desafio = { id, st: 0, pen: 0, fin: 0 };
  if (D.start) D.start(S.desafio);
  gameSpeed = 1; updateChips();
  save(); refreshAll(); hideTitle(); closeModals(); updateUI();
}
async function leaveDesafio() {
  const fin = S.desafio && S.desafio.fin;
  closeModals();
  if (!slotHas(backSlot)) { saveSlot = backSlot; startNewGame((Math.random() * 2 ** 31) | 0, false); refreshAll(); } else if (!(await playSlot(backSlot))) return;
  if (fin) deleteSlot(DESA_SLOT);
  gameSpeed = 1; updateChips();
  showTitle(); TITLE.page = 'desafios'; renderTitle();
}
// Un desafío a medias se puede seguir desde el título
const desaAbierto = () => slotHas(DESA_SLOT);

function desaCaida() { if (S.desafio && !S.desafio.fin && DESAFIOS[S.desafio.id].pelea) { S.desafio.pen += CAIDA; toast(`Caíste. Se suman ${CAIDA} segundos.`); } }
const desaPiezas = () => S.entities.filter((e) => e.type !== 'hub' && e.type !== 'woodchest' && !isEnemyB(e)).length;
function desaNo(type) {
  const t = S.desafio && DESAFIOS[S.desafio.id].tope;
  return t && type !== 'woodchest' && desaPiezas() >= t ? `Ya usaste las ${t} construcciones. Sacá alguna para poner otra` : '';
}
const desaMano = (id) => S.desafio && RECIPES[id] && RECIPES[id].out === DESAFIOS[S.desafio.id].item;

function desaTick(dt) {
  const d = S.desafio;
  if (!d) return;
  if (d.fin) return;
  const D = DESAFIOS[d.id];
  if (D.step) D.step(d, dt); else { const [a, b] = D.meta(d); if (a >= b) d.st = 1; }
  if (d.st !== 1) return;
  d.fin = Math.max(1, Math.round((S.playTime + d.pen) * 10) / 10);
  const was = desaRec[d.id] || 0;
  d.antes = was; d.mejor = !was || d.fin < was;
  if (d.mejor) { desaRec[d.id] = d.fin; try { localStorage.setItem(DESA_KEY, JSON.stringify(desaRec)); } catch (_) { /* nada */ } }
  save();
  setTimeout(() => { if (S.desafio === d) { sfx('chapter'); openModal('desafio'); } }, D.pelea ? 2600 : 500);
}

// --------------------------- Pantallas ---------------------------

const desaPremios = () => [...SUIT_STYLES.map((s) => ['Traje', s]), ...SHIP_STYLES.map((s) => ['Nave', s])].filter(([, s]) => s.unlock.startsWith('des:')).sort((a, b) => a[1].unlock.slice(4) - b[1].unlock.slice(4));
const desaRow = (id) => {
  const D = DESAFIOS[id], t = desaRec[id], m = medalOf(id);
  return `<button type="button" class="t-slot t-des" data-t="desafio" data-i="${id}">${medalSvg(m)}<span class="grow"><b>${D.name}</b><span>${D.txt}</span><span>${t ? `Tu marca: ${mmss(t)}.` : 'Todavía sin marca.'} ${m === 3 ? '' : `${MEDALLA[Math.max(2, m + 1)][0]}: ${mmss(m === 2 ? D.oro : D.plata)}`}</span></span></button>`;
};
function desafiosTitulo() {
  const n = desaPuntos(), p = desaPremios(), sig = p.find(([, s]) => n < +s.unlock.slice(4));
  return `<h2>Desafíos</h2><p class="small t-nota">Partidas cortas, siempre iguales, para mejorar tu marca. No tocan tus partidas. Bronce vale 1, plata 2 y oro 3: tenés ${n} de ${Object.keys(DESAFIOS).length * 3}.${sig ? ` Con ${sig[1].unlock.slice(4)} ganás ${sig[0] === 'Traje' ? 'el traje' : 'la nave'} ${sig[1].name}.` : ''}</p>` +
    (desaAbierto() ? `<button type="button" class="primary t-slot" data-t="desa-seguir"><b>Seguir el que dejaste a medias</b></button>` : '') +
    Object.keys(DESAFIOS).map(desaRow).join('') + '<button type="button" data-t="volver">Volver</button>';
}
function renderDesafio() {
  const d = S && S.desafio;
  if (!d) return;
  const D = DESAFIOS[d.id], m = d.fin ? medalOf(d.id, d.fin) : 0;
  setText($('desa-tit'), D.name);
  $('desafio-body').innerHTML = (d.fin
    ? `<div class="desa-fin">${medalSvg(m)}<div><b class="big">${mmss(d.fin)}</b><p>${MEDALLA[m][0]}. ${d.mejor ? (d.antes ? `Mejoraste tu marca, que era ${mmss(d.antes)}.` : 'Es tu primera marca.') : `Tu mejor marca sigue siendo ${mmss(desaRec[d.id])}.`}${m < 3 ? ` Para ${m === 2 ? 'oro' : 'plata'}: ${mmss(m === 2 ? D.oro : D.plata)}.` : ''}</p></div></div>`
    : `<p>${D.txt}</p><p class="small muted">Oro: ${mmss(D.oro)}. Plata: ${mmss(D.plata)}. Bronce: terminarlo. ${desaRec[d.id] ? `Tu marca: ${mmss(desaRec[d.id])}.` : ''}</p>`) +
    `<div class="actions">${d.fin ? '' : '<button type="button" class="primary" data-d="seguir">Seguir</button>'}<button type="button"${d.fin ? ' class="primary"' : ''} data-d="otra">${d.fin ? 'Otra vez' : 'Empezar de nuevo'}</button><button type="button" data-d="salir">${d.fin ? 'Volver al título' : 'Dejarlo para después'}</button></div>`;
}
function updateDesaBtn() {
  const b = $('desa-btn'), d = S && S.desafio, show = !!d && !TITLE.on && !INTRO.on && !anyModalOpen();
  if (b.hidden === show) b.hidden = !show;
  document.body.classList.toggle('desafio', !!d);
  if (!show) return;
  const D = DESAFIOS[d.id], [a, n] = D.meta(d);
  setText(b, `${mmss(desaTiempo())}  ${d.fin ? 'Terminado' : D.dice ? D.dice(d) : `${Math.min(a, n)} de ${n}`}${D.tope ? `, piezas ${desaPiezas()} de ${D.tope}` : ''}`);
}
const desaTracker = () => { const d = S.desafio, D = DESAFIOS[d.id], [a, n] = D.meta(d); return `<h2>${D.name}</h2><p class="small">${D.txt}</p><p><b>${Math.min(a, n)} de ${n}</b></p><button type="button" class="small-btn" data-misiones="1">Ver el desafío</button>`; };

// Lo del mapa: las luces de la carrera y la flecha hacia lo que sigue
function drawDesafio(g, t) {
  const d = S.desafio;
  if (!d || d.fin || !S.player) return;
  const D = DESAFIOS[d.id];
  if (d.l) d.l.forEach((s, i) => {
    if (i < d.i || i > d.i + 1) return;
    const x = s.x * TILE, y = s.y * TILE, on = i === d.i;
    g.save(); g.translate(x, y); g.globalAlpha = on ? 1 : 0.45; g.lineWidth = 2; g.strokeStyle = INK;
    if (on) { const q = t * 0.8 % 1; g.strokeStyle = `rgba(255,214,140,${1 - q})`; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 18 + q * 34, 11 + q * 21, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,214,140,0.22)'; g.beginPath(); g.ellipse(0, 0, 44, 27, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; }
    g.fillStyle = '#6b4a2a'; g.fillRect(-2.5, -34, 5, 35); g.strokeRect(-2.5, -34, 5, 35);
    g.fillStyle = on ? '#ffd68c' : '#7d8a86'; g.beginPath(); g.moveTo(-8, -34); g.lineTo(-6, -50); g.lineTo(6, -50); g.lineTo(8, -34); g.closePath(); g.fill(); g.stroke();
    g.restore();
  });
  const o = D.flecha && D.flecha(d);
  if (o) drawRumbo(g, o.x, o.y, '#ff7a4d', 3.5);
}
// Flecha al costado del personaje, que apunta a un lugar
function drawRumbo(g, x, y, color, min) {
  const p = S.player, dx = wdx(x - p.x), dy = wdy(y - p.y), dist = Math.hypot(dx, dy);
  if (dist < min) return;
  const s = 1 / Math.min(1.2, view.zoom), r = 46 + Math.sin(time * 5) * 3, a = Math.atan2(dy, dx);
  g.save(); g.translate(p.x * TILE, p.y * TILE - 8); g.scale(s, s); g.rotate(a); g.translate(r, 0);
  g.beginPath(); g.moveTo(15, 0); g.lineTo(-7, -11); g.lineTo(-2, 0); g.lineTo(-7, 11); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#1d2a2c'; g.stroke(); g.fillStyle = color; g.fill();
  g.restore();
}

function initDesafios() {
  $('desa-btn').addEventListener('click', () => openModal('desafio'));
  $('desafio-body').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-d]');
    if (!b) return;
    if (b.dataset.d === 'seguir') closeModals();
    else if (b.dataset.d === 'otra') startDesafio(S.desafio.id);
    else leaveDesafio();
  });
  setInterval(updateDesaBtn, 200);
}
