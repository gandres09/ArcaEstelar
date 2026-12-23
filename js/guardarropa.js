'use strict';
// =====================================================================
//  Guardarropa, velocidad y envíos de la Nave.
//  - Guardarropa: trajes, Naves y mascotas. Todo se gana jugando:
//    logros, etapas y capítulos de las misiones.
//  - Velocidad x2 / x3: para cualquiera que juegue solo.
//  - Envío 🎁: cada tanto la Nave te manda materiales o un empujón.
// =====================================================================

const STYLE_KEY = 'arca-estilo';
const GIFT_KEY = 'arca-regalo';
const GIFT_EVERY = 8 * 60 * 1000;     // un envío cada 8 minutos

// Quien ya tenía un pack de antes (por compra o código) conserva todo desbloqueado
let oldPacks = new Set();
try { oldPacks = new Set(JSON.parse(localStorage.getItem('arca-compras') || '[]')); } catch (_) { /* nada */ }
const hadPack = (id) => oldPacks.has(id) || oldPacks.has('fundador');

// La velocidad vale solo jugando solo (en línea todos van al mismo ritmo)
const soloBoosts = () => !(typeof NET !== 'undefined' && NET.on);
let gameSpeed = 1;
const speedNow = () => (soloBoosts() ? gameSpeed : 1);

// --------------------------- Envío de la Nave ---------------------------

let giftAt = 0;
try { giftAt = +localStorage.getItem(GIFT_KEY) || 0; } catch (_) { /* nada */ }
const giftReady = () => !!S && !S.desafio && Date.now() - giftAt >= GIFT_EVERY && (S.playTime || 0) > 90;

// Lo que manda la Nave: lo que más usás, procesado, como 10 minutos de tu producción (o un buen arranque)
const GIFT_PROCESSED = { iron_ore: 'iron_plate', copper_ore: 'copper_plate' };
function giftItems() {
  const out = {};
  const rates = [];
  for (const k in (S.produced || {})) {
    if (!ITEMS[k] || FLUIDS.has(k)) continue;
    const r = ratePerMinute(k);
    if (r > 0) rates.push([k, r]);
  }
  rates.sort((a, b) => b[1] - a[1]);
  for (const [k0, r] of rates.slice(0, 4)) {
    let k = GIFT_PROCESSED[k0] || (typeof SMELT !== 'undefined' && SMELT[k0] && SMELT[k0].out) || k0;
    if (!ITEMS[k]) k = k0;
    out[k] = (out[k] || 0) + Math.max(20, Math.round(r * 10));
  }
  // Para empezar (o si todavía no hay nada andando): un buen arranque
  if (Object.keys(out).length < 3) {
    const base = { iron_plate: 80, copper_plate: 50, gear: 30, coal: 60, stone: 50 };
    for (const k in base) if (ITEMS[k] && Object.keys(out).length < 5 && !out[k]) out[k] = base[k];
  }
  return out;
}
// Otro regalo posible: un empujón a la investigación de ahora
const researchGiftOk = () => soloBoosts() && !!(S.research && S.research.current && TECHS[S.research.current] && !S.research._done);

function claimGift(kind) {
  if (!giftReady()) return;
  giftAt = Date.now();
  try { localStorage.setItem(GIFT_KEY, String(giftAt)); } catch (_) { /* nada */ }
  if (kind === 'research' && researchGiftOk()) {
    const t = TECHS[S.research.current], units = techUnits(S.research.current);
    S.research.progress = Math.min(units - 1, S.research.progress + Math.max(1, Math.ceil(units * 0.3)));
    toast(`🔬 ¡Empujón! <b>${t.name}</b> avanzó un 30 %.`);
  } else {
    const items = giftItems();
    const before = { ...S.inv };
    for (const k in items) add(S.inv, k, items[k]);
    if (typeof netInvDelta === 'function') netInvDelta(before);
    toast('🎁 La Nave recibió: ' + Object.entries(items).map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(', ') + '.');
  }
  sfx('mission');
  closeModals();
  updateChips();
  updateUI();
}

function renderGift() {
  const el = $('regalo-body');
  if (!giftReady()) {
    const m = Math.ceil((GIFT_EVERY - (Date.now() - giftAt)) / 60000);
    el.innerHTML = `<p>El próximo envío de la Nave está listo en <b>${Math.max(1, m)} min</b>.</p>`;
    return;
  }
  const items = giftItems();
  let h = '<p>La Nave juntó un envío para vos. Elegí uno:</p><div class="shop-list">';
  h += `<div class="shop-card"><div class="shop-icon">📦</div><div class="grow"><b>Materiales</b><div class="muted small">Unos 10 minutos de tu producción, ya procesados:</div>
    <div class="gift-items">${Object.entries(items).map(([k, n]) => `<span>${itemImg(k, 'ico-s')} ${n}</span>`).join('')}</div></div>
    <button type="button" class="primary" data-gift="items">Recibir</button></div>`;
  if (researchGiftOk()) {
    h += `<div class="shop-card"><div class="shop-icon">🔬</div><div class="grow"><b>Empujón de investigación</b><div class="muted small">${escapeHtml(TECHS[S.research.current].name)} avanza un 30 % al toque.</div></div>
      <button type="button" class="primary" data-gift="research">Recibir</button></div>`;
  }
  el.innerHTML = h + '</div>';
}

// --------------------------- Guardarropa ---------------------------
// unlock: 'free' · 'ach:<logro>' · 'stage:<n>' · 'cap:<capítulo de las misiones>'
const SUIT_STYLES = [
  { id: 'naranja', name: 'Naranja clásico', light: '#ffb347', dark: '#d9782a', visor: '#2f6fb0', unlock: 'free' },
  { id: 'azul', name: 'Explorador', light: '#7cc0ff', dark: '#2f6fb0', visor: '#1d3b66', unlock: 'free' },
  { id: 'verde', name: 'Botánico', light: '#97d66f', dark: '#4a8f35', visor: '#2f6fb0', unlock: 'ach:first_tech' },
  { id: 'rojo', name: 'Bombero', light: '#ff7a66', dark: '#b8382c', visor: '#ffcf5a', unlock: 'ach:defender' },
  { id: 'blanco', name: 'Astronauta', light: '#f4f6f9', dark: '#aeb6c3', visor: '#e8963a', unlock: 'stage:2' },
  { id: 'violeta', name: 'Cósmico', light: '#c69bff', dark: '#7a4fd1', visor: '#3fe0c5', unlock: 'stage:3' },
  { id: 'dorado', name: 'Dorado', light: '#ffe07a', dark: '#c9962a', visor: '#ff6a3d', unlock: 'cap:10' },
  { id: 'tripulacion', name: 'Tripulación', light: '#f0ead8', dark: '#2f6f78', visor: '#e4572e', unlock: 'cap:9' },
  { id: 'sombra', name: 'Sombra', light: '#4a505e', dark: '#1f232b', visor: '#ff3d6b', unlock: 'cap:5' },
  { id: 'neon', name: 'Neón', light: '#7dffd4', dark: '#1fae83', visor: '#b06bff', unlock: 'cap:2' },
  { id: 'pirata', name: 'Pirata espacial', light: '#a5744b', dark: '#5c3a1f', visor: '#ffd34d', unlock: 'cap:4' },
  { id: 'corredor', name: 'Corredor', light: '#efeee6', dark: '#e4572e', visor: '#1d2a2c', unlock: 'des:4' },
  { id: 'campeon', name: 'Campeón', light: '#2c3f52', dark: '#16222e', visor: '#efc53a', unlock: 'des:14' },
  { id: 'coral', name: 'De piedra y canto', light: '#8fa6a0', dark: '#51666a', visor: '#9ff0d8', unlock: 'voces' },
];
const SHIP_STYLES = [
  { id: 'clasica', name: 'Clásica', stripe: '#e8963a', hull: ['#dfe4ea', '#a9b2bd', '#6e7883'], unlock: 'free' },
  { id: 'azul', name: 'Patrulla', stripe: '#3d8bff', hull: ['#e3eaf3', '#9fb0c6', '#5d6e86'], unlock: 'ach:electric' },
  { id: 'roja', name: 'Bomberos', stripe: '#e5534b', hull: ['#f1e6e3', '#c4a8a3', '#7f6560'], unlock: 'ach:launch' },
  { id: 'verde', name: 'Reciclada', stripe: '#5cc47a', hull: ['#dfe8dc', '#a3b59c', '#62755c'], unlock: 'ach:clean' },
  { id: 'dorada', name: 'De lujo', stripe: '#8a2be2', hull: ['#fff0b8', '#e2b84d', '#9c7420'], unlock: 'cap:10' },
  { id: 'negra', name: 'Furtiva', stripe: '#ff3d6b', hull: ['#5a606c', '#353a44', '#1b1e24'], unlock: 'cap:5' },
  { id: 'carreras', name: 'De carreras', stripe: '#1d2a2c', hull: ['#ffb08a', '#e4572e', '#8f2f16'], unlock: 'des:9' },
];

let styleSel = { traje: 'naranja', nave: 'clasica' };
try { Object.assign(styleSel, JSON.parse(localStorage.getItem(STYLE_KEY) || '{}')); } catch (_) { /* nada */ }

function styleUnlocked(u) {
  if (!u || u === 'free') return true;
  if (u.startsWith('cap:')) return chapterWon(+u.slice(4)) || hadPack('estilos') || hadPack('mascotas');
  if (u.startsWith('ach:')) { const a = S ? achStore() : {}; return a[u.slice(4)] !== undefined || hadPack('estilos'); }
  if (u.startsWith('des:')) return desaPuntos() >= +u.slice(4);
  if (u === 'voces') return vocesWon();
  if (u.startsWith('stage:')) return (S && (S.stage || 1) >= +u.slice(6)) || hadPack('estilos');
  return false;
}
function unlockText(u) {
  if (u.startsWith('cap:')) { const n = +u.slice(4); return `${CHAPTERS[n - 1].icon} Capítulo ${n}`; }
  if (u.startsWith('ach:')) { const a = ACHIEVEMENTS.find((x) => x.id === u.slice(4)); return '🏆 Logro: ' + (a ? a.name : u.slice(4)); }
  if (u.startsWith('des:')) return `${u.slice(4)} puntos en Desafíos`;
  if (u === 'voces') return 'Hay siete, y cantan';
  if (u.startsWith('stage:')) return ['', '', '🚀 Llegá al espacio', '🌱 Limpiá el planeta'][+u.slice(6)] || 'Avanzá en el juego';
  return '';
}
function myStyle(list, key) {
  const s = list.find((x) => x.id === styleSel[key]);
  return s && styleUnlocked(s.unlock) ? s : list[0];
}
const mySuit = () => myStyle(SUIT_STYLES, 'traje');
const myShip = () => myStyle(SHIP_STYLES, 'nave');
const suitById = (id) => SUIT_STYLES.find((x) => x.id === id) || null;

function chooseStyle(key, id) {
  if (key === 'mascota') { if (setPetKind(id)) renderWardrobe(); return; }
  const list = key === 'traje' ? SUIT_STYLES : SHIP_STYLES;
  const s = list.find((x) => x.id === id);
  if (!s) return;
  if (!styleUnlocked(s.unlock)) { toast(`🔒 Se desbloquea con: ${unlockText(s.unlock)}.`); return; }
  styleSel[key] = id;
  try { localStorage.setItem(STYLE_KEY, JSON.stringify(styleSel)); } catch (_) { /* nada */ }
  if (typeof NET !== 'undefined' && NET.on) NET.presAt = 0;
  if (typeof chunkCache !== 'undefined') chunkCache.clear();
  renderWardrobe();
}

// Muestrita del traje: el personaje de frente
function suitPreview(s) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.scale(2, 2);
  drawAvatar(g, { ang: Math.PI / 2, moving: false, step: 0 }, 16, 20, s.light, s.dark, s.visor);
  return c.toDataURL();
}

// Muestrita de la mascota
function petPreview(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.scale(2.6, 2.6);
  const t0 = time; time = 0;
  drawPet(g, { x: 11 / TILE, y: 12.5 / TILE, ang: -Math.PI / 2, anim: 'idle', kind, color: 0, food: 1, level: 1 }, false);
  time = t0;
  return c.toDataURL();
}

function renderWardrobe() {
  const el = $('ropero-body');
  if (!el) return;
  const card = (key, s, img) => {
    const on = (key === 'traje' ? mySuit() : myShip()).id === s.id;
    const ok = styleUnlocked(s.unlock);
    return `<button type="button" class="style-card${on ? ' on' : ''}${ok ? '' : ' locked'}" data-style="${key}" data-v="${s.id}">
      ${img}<b>${s.name}</b><span class="small ${ok ? 'muted' : ''}">${on ? '✔ Usando' : ok ? 'Elegir' : '🔒 ' + unlockText(s.unlock)}</span></button>`;
  };
  let h = '<h3>🧑‍🚀 Traje</h3><div class="style-grid">';
  for (const s of SUIT_STYLES) h += card('traje', s, `<img src="${suitPreview(s)}" alt="" width="48" height="48">`);
  h += '</div><h3>🚀 Nave</h3><div class="style-grid">';
  for (const s of SHIP_STYLES) h += card('nave', s, `<span class="ship-swatch" style="background:linear-gradient(135deg, ${s.hull[0]}, ${s.hull[1]} 55%, ${s.hull[2]})"><i style="background:${s.stripe}"></i></span>`);
  h += '</div><h3>🐾 Mascota</h3><div class="style-grid">';
  const curPet = (S && S.player && S.player.pet && !S.player.pet.gone && S.player.pet.kind) || styleSel.mascota || 'perro';
  for (const k of PET_KINDS) {
    const ok = petKindOk(k), on = curPet === k.id;
    h += `<button type="button" class="style-card${on ? ' on' : ''}${ok ? '' : ' locked'}" data-style="mascota" data-v="${k.id}">
      <img src="${petPreview(k.id)}" alt="" width="48" height="48"><b>${k.name}</b><span class="small ${ok ? 'muted' : ''}">${on ? '✔ Usando' : ok ? 'Elegir' : '🔒 ' + unlockText(k.unlock)}</span></button>`;
  }
  h += '</div><p class="muted small">El nombre y el color se cambian en ☰ → 🐾 Mascota. Todo se gana jugando: mirá los premios en 🧭 Misiones.</p>';
  el.innerHTML = h;
}

// --------------------------- Botones de arriba ---------------------------

function updateChips() {
  const sp = $('speed-chip');
  sp.hidden = !soloBoosts();
  sp.textContent = '⏩ x' + speedNow();
  sp.classList.toggle('on', speedNow() > 1);
  $('gift-chip').hidden = !giftReady();
}
setInterval(updateChips, 5000);

function initWardrobe() {
  $('btn-ropero').addEventListener('click', () => openModal('ropero'));
  $('gift-chip').addEventListener('click', () => openModal('regalo'));
  $('speed-chip').addEventListener('click', () => { gameSpeed = gameSpeed >= 3 ? 1 : gameSpeed + 1; updateChips(); toast(gameSpeed > 1 ? `⏩ Velocidad x${gameSpeed}` : 'Velocidad normal'); });
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-gift],[data-style]');
    if (!t) return;
    if (t.dataset.gift) claimGift(t.dataset.gift);
    else chooseStyle(t.dataset.style, t.dataset.v);
  });
  updateChips();
}
