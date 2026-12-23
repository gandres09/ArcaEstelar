'use strict';
// =====================================================================
//  Arranque, guardado y bucle principal
// =====================================================================

// Calidad adaptable: como mucho 2 píxeles por punto, y si va lento se baja sola
let quality = 2;
const fpsMeter = { frames: 0, t: 0, good: 0, off: 0 };   // off: cuántas veces hubo que apagar los adornos
function adaptQuality(dt) {
  fpsMeter.frames++; fpsMeter.t += dt;
  if (fpsMeter.t < 2) return;
  const fps = fpsMeter.frames / fpsMeter.t;
  fpsMeter.frames = 0; fpsMeter.t = 0;
  const max = Math.min(2, window.devicePixelRatio || 1);
  // Primero se apagan los adornos; se prueban de nuevo una sola vez, para que no estén yendo y viniendo
  if (fps < 40 && adorn) { adorn = false; fpsMeter.good = 0; fpsMeter.off++; }
  else if (fps < 40 && quality > 0.75) { quality = Math.max(0.75, Math.min(quality, dpr) - 0.5); fpsMeter.good = 0; resize(); }
  else if (fps > 56 && quality < max) { if (++fpsMeter.good >= 3) { quality = Math.min(max, quality + 0.25); fpsMeter.good = 0; resize(); } }
  else if (fps > 56 && !adorn && fpsMeter.off < 2) { if (++fpsMeter.good >= 30) { adorn = true; fpsMeter.good = 0; } }
  else fpsMeter.good = 0;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, quality);
  // El tamaño real de la pantalla (en el iPhone, al girar, innerWidth tarda en actualizarse)
  cw = window.innerWidth || document.documentElement.clientWidth;
  ch = window.innerHeight || document.documentElement.clientHeight;
  // El lienzo mide exactamente lo mismo que usamos para convertir toques en casillas
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
}
// Al girar el celular: se vuelve a medir varias veces (el navegador termina de acomodarse de a poco)
// y se olvidan los dedos que estaban apoyados, para que no quede un pellizco "trabado"
function onRotate() {
  if (typeof resetTouches === 'function') resetTouches();
  window.scrollTo(0, 0);
  resize();
  for (const ms of [120, 350, 800]) setTimeout(() => { window.scrollTo(0, 0); resize(); }, ms);
}

// Los campos que empiezan con _ son temporales (redes, pares de túneles, objetivos)
const saveReplacer = (k, v) => (k.startsWith('_') ? undefined : v);

function serialize() {
  flushFluids();
  const raw = JSON.stringify({ ...S, surf: packedSurfaces(), pollution: undefined, fog: encodeFog(), view: { ...view }, ore: encodeOre(), trees: encodeTrees() }, saveReplacer);
  // Son miles de números: pegarlos aparte cuesta la mitad que pasarlos por saveReplacer
  return `${raw.slice(0, -1)},"pollution":[${savePollution().map((v) => v || 0).join(',')}]}`;
}

function save() {
  if (NET.busy || slotBusy) return false;
  if (NET.on && !netInMyWorld()) return netSaveMine();   // en el mundo de otro: ese mundo lo guarda su anfitrión
  try {
    S.savedAt = Date.now();
    const raw = serialize(), key = slotKey();
    noteSlot();
    // Las partidas grandes se guardan comprimidas (el navegador deja unos pocos MB)
    if (raw.length < (saveSlot === DESA_SLOT ? 200000 : 900000)) { localStorage.setItem(key, raw); return true; }
    if (!saveBusy) {
      saveBusy = true;
      gzipBase64(raw).then((z) => {
        try { localStorage.setItem(key, z); } catch (_) { toast('⚠️ La partida ya no entra en el navegador. Usá ☰ → Copiar código para no perderla.'); }
      }).finally(() => { saveBusy = false; });
    }
    return true;
  } catch (_) { return false; }
}
let saveBusy = false;

async function loadAsync() {
  try {
    let raw = localStorage.getItem(slotKey());
    if (!raw) return false;
    if (raw.startsWith('Z:') || raw.startsWith('R:')) raw = await unpackCode(raw);
    loadFrom(raw);
    return true;
  } catch (_) {
    return false;
  }
}

function loadFrom(raw) {
  const data = JSON.parse(raw);
  if (!data || data.v !== SAVE_VERSION || !Array.isArray(data.entities)) throw new Error('version');
  const { view: v, ore, pollution: poll, fog, trees, ...state } = data;
  setMapSize(state.mapW || 320, state.mapH || 240);
  S = { ...newState(state.seed, state.peaceful, !!state.character), ...state };
  if (S.character && !S.player) S.player = newPlayer(W / 2 + 0.5, H / 2 + 3.5);
  generateMap(S.seed);
  if (ore) decodeOre(ore);
  decodeTrees(trees);
  loadPollution(poll);
  prodHist = [];
  decodeFog(fog);
  if (v) Object.assign(view, v);
  // Partidas de antes de las etapas que ya habían lanzado la nave: pasan a la etapa 2
  if (S.launched && !S.stage) {
    S.stage = 2;
    explored.fill(1);
    S.nestsAtStage2 = S.entities.filter((e) => e.type === 'nest').length;
    S.cleanTime = 0;
  }
  undoStack.length = 0;
  rebuildGrid();
  ensureFactions();
  addLegacyUranium();
  // Partidas de antes de los pedidos del Arca: lo que ya estaba en el Dique vuelve a la Nave
  if (S.arkOrder === undefined) {
    S.arkOrder = 0;
    for (const e of S.entities) if (e.type === 'starport' && e.parts) { for (const k in e.parts) add(S.inv, k, e.parts[k]); e.parts = {}; }
  }
  // Partidas de antes de que las máquinas usaran energía
  if (!S.powerRules) {
    S.powerRules = 1;
    if (S.entities.some((e) => e.type === 'assembler' || e.type === 'lab' || e.type === 'miner'))
      setTimeout(() => toast('⚡ Cambio de reglas: el <b>taladro común</b> quema carbón (les regalé 5 a cada uno) y las <b>ensambladoras</b> y <b>laboratorios</b> necesitan electricidad. Poné un <b>Generador a carbón</b> y <b>Postes</b>.'), 1500);
  }
  wakeSurfaces();
}

function load() {
  try {
    const raw = localStorage.getItem(slotKey());
    if (!raw) return false;
    loadFrom(raw);
    return true;
  } catch (_) {
    return false;
  }
}

// --------------------------- Opciones del mapa ---------------------------
const MAP_OPT_STEPS = [[0, 'Nada'], [0.33, 'Muy poco'], [0.5, 'Poco'], [1, 'Normal'], [1.5, 'Bastante'], [2, 'Mucho'], [3, 'Muchísimo']];
const MAP_OPT_ROWS = [
  ...MAP_OPT_RES.map((k) => ({ k, name: ITEMS[k === 'oil' ? 'oil' : k].name, res: true })),
  { k: 'water', name: 'Agua (lagos)' }, { k: 'trees', name: 'Árboles' }, { k: 'cliffs', name: 'Acantilados' }, { k: 'enemies', name: 'Nidos de bichos' },
];
function optSelect(id, val, min = 0) {
  return `<select id="${id}">${MAP_OPT_STEPS.filter(([v]) => v >= min).map(([v, n]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
}
function buildMapOptsUI(o = defaultMapOpts()) {
  let h = `<label class="mapsize">Tamaño del mapa <select id="mo-size">${Object.entries({ normal: 'Normal (1600 × 1200)', grande: 'Grande (2400 × 1800)', enorme: 'Enorme (3200 × 2400)' })
    .map(([k, n]) => `<option value="${k}" ${o.size === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <p class="muted small" id="mo-size-warn" ${o.size === 'normal' ? 'hidden' : ''}>Los mapas más grandes tardan más en crearse y cargarse; en el celular pueden andar lento.</p>`;
  h += '<table class="mapopt-table"><tr><th></th><th>Frecuencia</th><th>Tamaño</th><th>Riqueza</th></tr>';
  for (const r of MAP_OPT_ROWS) {
    if (r.res) {
      const v = o.res[r.k];
      h += `<tr><td>${itemImg(r.k, 'ico-s')} ${r.name}</td><td>${optSelect('mo-' + r.k + '-freq', v.freq, 0.33)}</td><td>${optSelect('mo-' + r.k + '-size', v.size, 0.33)}</td><td>${optSelect('mo-' + r.k + '-rich', v.rich, 0.33)}</td></tr>`;
    } else h += `<tr><td>${r.name}</td><td colspan="3">${optSelect('mo-' + r.k, o[r.k], r.k === 'trees' || r.k === 'water' ? 0.33 : 0)}</td></tr>`;
  }
  h += '</table><label><input type="checkbox" id="mo-biomes" ' + (o.biomes ? 'checked' : '') + '> Biomas (pasto, estepa y desiertos)</label>';
  $('mapopts').innerHTML = h;
  $('mo-size').onchange = () => { $('mo-size-warn').hidden = $('mo-size').value === 'normal'; };
  $('mapopts-reset').onclick = () => buildMapOptsUI();
}
function readMapOpts() {
  const o = defaultMapOpts();
  for (const r of MAP_OPT_ROWS) {
    if (r.res) for (const f of ['freq', 'size', 'rich']) o.res[r.k][f] = +$('mo-' + r.k + '-' + f).value;
    else o[r.k] = +$('mo-' + r.k).value;
  }
  o.biomes = $('mo-biomes').checked;
  o.multiBase = $('opt-multibase').checked;
  o.size = $('mo-size').value;
  return o;
}

// Instalable como app (y sin internet, jugando solo). No en Claude ni en el servidor de la laptop.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window && !window.ARCA_SERVER && !window.Capacitor) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

function startNewGame(seed, peaceful, character = true, opts = null) {
  const sz = (opts && MAP_SIZES[opts.size]) || MAP_SIZE;
  setMapSize(sz[0], sz[1]);
  S = newState(seed, peaceful, character);
  classicQueue = [];
  S.mis = {};
  S.powerRules = 1;
  S.mapGen = 9;
  S.mapOpts = opts || defaultMapOpts();
  S.hunger = character ? (opts && opts.hunger) || 0 : 0;
  S.multiBase = !!(opts && opts.multiBase && character);
  ensureFactions();
  generateMap(seed);
  loadPollution(null);
  decodeFog(null);
  const cx = W >> 1, cy = H >> 1;
  reveal(cx, cy, 52);
  const hub = makeEntity('hub', cx - 1, cy - 1);
  hub.id = S.nextId++;
  S.entities.push(hub);
  // Un cofre vacío pegado a la nave (sin ventajas: hay que llenarlo)
  const box = makeEntity('woodchest', cx + 2, cy + 1, 1);
  box.id = S.nextId++;
  S.entities.push(box);
  rebuildGrid();
  if (character) S.player = newPlayer(cx + 0.5, cy + 3.5);
  generateNests(seed);
  if (character) { ensureRpg(S.player); ensureWorldRpg(); }
  view.x = cx * TILE + TILE / 2;
  view.y = cy * TILE + TILE / 2;
  view.zoom = character ? (window.innerWidth < 760 ? 0.85 : 1.3) : (window.innerWidth < 760 ? 0.55 : 0.9);
  tool = 'hand';
  toolDir = 0;
  undoStack.length = 0;
  lastAttack = null;
  clearPlans();
  closeInspector();
  save();
}

// --------------------------- Exportar e importar ---------------------------

async function gzipBase64(text) {
  if (typeof CompressionStream === 'undefined') return 'R:' + btoa(unescape(encodeURIComponent(text)));
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return 'Z:' + btoa(s);
}

async function unpackCode(code) {
  code = code.trim();
  if (code.startsWith('R:')) return decodeURIComponent(escape(atob(code.slice(2))));
  if (!code.startsWith('Z:')) throw new Error('formato');
  const bin = atob(code.slice(2));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

async function exportGame() {
  const code = await gzipBase64(serialize());
  const box = $('export-text');
  box.value = code;
  box.hidden = false;
  try {
    await navigator.clipboard.writeText(code);
    toast('Código copiado. Guardalo en algún lado (notas, mensaje) para recuperar la partida.');
  } catch (_) {
    box.focus();
    box.select();
    toast('Seleccioná el código y copialo.');
  }
}

// Partida en un archivo .txt: se descarga y se vuelve a subir
async function downloadGame() {
  const code = await gzipBase64(serialize());
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  const filename = `arca-estelar-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.txt`;
  // Dentro de Claude la descarga pasa por la plataforma (pide confirmación)
  let dl = null;
  if (window.claude && !NET.p2p) { try { dl = await claude.use('downloads'); } catch (_) { dl = null; } }
  if (dl) {
    try { await dl.save({ filename, data: code }); toast('⬇️ Partida descargada: ' + filename); }
    catch (e) { if (!e || e.code !== 'declined') toast('No se pudo descargar. Usá “Copiar código”.'); }
    return;
  }
  try {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('⬇️ Partida descargada: ' + filename);
  } catch (_) {
    toast('Este navegador no deja descargar. Usá “Copiar código”.');
  }
}

async function loadGameFile(file) {
  if (!file) return;
  try {
    const text = (await file.text()).trim();
    const raw = text.startsWith('{') ? text : await unpackCode(text);
    loadFrom(raw);
    save();
    closeModals();
    toolbarKey = '';
    updateUI();
    toast('📂 Partida cargada desde ' + file.name + '.');
  } catch (_) {
    toast('Ese archivo no es una partida de Arca Estelar (o está incompleto).');
  }
}

async function importGame() {
  try {
    const raw = await unpackCode($('import-text').value);
    loadFrom(raw);
    save();
    closeModals();
    toolbarKey = '';
    updateUI();
    toast('Partida cargada.');
  } catch (_) {
    toast('Ese código no es válido. Copialo completo, desde el principio hasta el final.');
  }
}

// --------------------------- Arranque ---------------------------

async function init() {
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', onRotate);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onRotate);
  const fresh = !(await loadAsync());
  if (fresh) startNewGame((Math.random() * 2 ** 31) | 0, false);
  try {
    const side = localStorage.getItem('mini-fabrica-side');
    if (side === '1') document.body.classList.add('side-open');
    if (side === '0') document.body.classList.add('side-closed');
  } catch (_) { /* sin almacenamiento */ }
  buildInventory();
  updateUI();

  // En el celular la barra de arriba cambia de alto: el panel del inventario va justo debajo
  const topbar = $('topbar');
  const measureTopbar = () => document.documentElement.style.setProperty('--topbar-end', Math.ceil(topbar.getBoundingClientRect().bottom) + 'px');
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measureTopbar).observe(topbar);
  window.addEventListener('resize', measureTopbar);
  measureTopbar();

  $('btn-research').addEventListener('click', () => openModal('research'));
  $('pocket').addEventListener('click', (ev) => { const b = ev.target.closest('[data-item]'); if (b) transferItem(b.dataset.item, true); });
  $('inventory').addEventListener('click', (ev) => { const b = ev.target.closest('[data-item]'); if (b && playerOn()) transferItem(b.dataset.item, false); });
  onTap($('craft'), '[data-craft], [data-cancel]', (b, p) => {
    if (b.dataset.craft) { if (craft(b.dataset.craft, p.shift ? 5 : 1)) sfx('click'); } else cancelCraft(+b.dataset.cancel);
    updateCraftUI();
  });
  $('btn-center').addEventListener('click', () => { followCam = true; });
  $('btn-side').addEventListener('click', () => { toggleSide(); updateUI(); });
  $('side-close').addEventListener('click', () => toggleSide(false));
  $('btn-pollution').addEventListener('click', togglePollution);
  $('btn-menu').addEventListener('click', () => openModal('menu'));
  $('btn-help').addEventListener('click', () => openModal('help'));
  $('btn-help-close').addEventListener('click', closeModals);
  $('btn-stats').addEventListener('click', () => openModal('stats'));
  $('btn-ach').addEventListener('click', () => openModal('ach'));
  $('chart-picker').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-chart]');
    if (b) { toggleChartItem(b.dataset.chart); renderChartPicker(); }
  });
  $('chart').addEventListener('pointermove', (ev) => { const r = $('chart').getBoundingClientRect(); chartHover = { x: ev.clientX - r.left }; renderChart(); });
  $('chart').addEventListener('pointerleave', () => { chartHover = null; renderChart(); });
  $('btn-win-close').addEventListener('click', closeModals);
  $('btn-save').addEventListener('click', async () => {
    const ok = save();
    if (CLOUD.on && (!NET.on || netInMyWorld())) toast((await cloudSave(true)) ? '💾 Partida guardada en este navegador y en la nube.' : (ok ? '💾 Guardada en el navegador. La nube no respondió; se reintenta sola.' : 'No se pudo guardar. Usá “Copiar código”.'));
    else toast(ok ? '💾 Partida guardada.' : 'No se pudo guardar en este navegador. Usá “Copiar código”.');
  });
  $('btn-export').addEventListener('click', exportGame);
  $('btn-file-save').addEventListener('click', downloadGame);
  $('btn-file-load').addEventListener('click', () => {
    if (NET.on && !netInMyWorld()) { toast('Salí del mundo de tu amigo para cargar una partida.'); return; }
    $('file-load').value = '';
    $('file-load').click();
  });
  $('file-load').addEventListener('change', (ev) => loadGameFile(ev.target.files && ev.target.files[0]));
  $('btn-import-open').addEventListener('click', () => { $('import-box').hidden = false; $('import-text').focus(); });
  $('btn-import').addEventListener('click', importGame);
  $('btn-new').addEventListener('click', () => openModal('newgame'));
  // Sonido
  $('vol-sfx').value = audio.settings.sfx;
  $('vol-music').value = audio.settings.music;
  $('vol-amb').value = audio.settings.amb;
  $('mute').checked = audio.settings.muted;
  const onAudio = () => {
    audio.settings.sfx = +$('vol-sfx').value;
    audio.settings.music = +$('vol-music').value;
    audio.settings.amb = +$('vol-amb').value;
    audio.settings.muted = $('mute').checked;
    initAudio(); applyAudioSettings(); saveAudioSettings();
  };
  for (const id of ['vol-sfx', 'vol-music', 'vol-amb', 'mute']) $(id).addEventListener('input', onAudio);
  $('vol-sfx').addEventListener('change', () => sfx('place'));
  buildMapOptsUI();
  $('btn-new-go').addEventListener('click', () => {
    const sv = $('opt-seed').value.trim();
    const seed = sv ? (/^-?\d+$/.test(sv) ? (+sv | 0) : [...sv].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7)) : (Math.random() * 2 ** 31) | 0;
    newGameFromForm(() => startNewGame(seed, $('opt-peaceful').checked, $('opt-character').checked, { ...readMapOpts(), hunger: +(document.querySelector('[name="hunger"]:checked') || { value: 0 }).value }));
  });
  $('alert').addEventListener('click', () => {
    if (lastAttack) { view.x = (lastAttack.x + 0.5) * TILE; view.y = (lastAttack.y + 0.5) * TILE; clampView(); }
  });
  for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', closeModals);
  for (const m of document.querySelectorAll('.modal')) {
    m.addEventListener('pointerdown', (ev) => { if (ev.target === m) closeModals(); });
  }

  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  setInterval(save, 10000);
  setInterval(updateUI, 250);
  setInterval(checkAchievements, 2000);
  setInterval(() => { if (!document.hidden) renderMinimap(minimap); }, 250);
  $('btn-online').addEventListener('click', () => openModal('online'));
  initChat();
  initMarkers();
  initRpgUi();
  initVida();
  initSurprise();
  initFinal();
  $('btn-gear').addEventListener('click', () => openModal('gear'));
  $('combat-bar').addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('[data-combat]');
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (useCombatItem(b.dataset.combat)) { combatKey = ''; updateCombatBar(); }
  });
  $('torch-chip').addEventListener('click', toggleTorch);
  $('atk-chip').addEventListener('click', toggleAutoAttack);
  updateAtkChip();
  $('weather').addEventListener('click', () => {
    const n = weatherNow(), nx = WEATHERS[n.next];
    toast(`${n.w.icon} <b>${n.w.name}</b>. ${n.w.desc}<br><span class="muted">Después: ${nx.icon} ${nx.name}, en unos ${Math.ceil(n.left / 60)} min.</span>`);
  });
  // Atajo al nombre de jugador (vive en la ventana En línea)
  $('btn-name').addEventListener('click', () => {
    openModal('online');
    setTimeout(() => { const i = $('net-nick'); if (i) { i.focus(); i.select(); } }, 50);
  });
  $('btn-bp').addEventListener('click', () => openModal('planos'));
  initBlueprints();
  initWardrobe();
  initMissions();
  initPet();
  $('btn-pet').addEventListener('click', () => { closeModals(); openPetPanel(); });
  $('net-chip').addEventListener('click', () => openModal('online'));
  initCloud();
  initGuide();
  initDesafios();
  initVoces();
  initTitle(fresh);
  netInit().catch(() => {}).then(() => cloudInit(fresh)).then(() => {
    if (TITLE.on) renderTitle();   // la nube pudo traer una partida más nueva
    if (p2pFromUrl()) return;
    // Con ?servidor=1 en el link, esta compu arranca sola como servidor
    const sv = new URLSearchParams(location.search).get('servidor');
    // Juego servido por el servidor de la laptop: la pestaña del servidor lo lleva, los demás entran solos
    if (ARCA_SERVER) {
      closeModals();
      if (sv === 'ws') { document.body.classList.add('server-mode'); wsConnect(true).then((ok) => { if (!ok) wsRetry(true, 1); }); } else setTimeout(() => wsConnect(false), 600);
      return;
    }
    if (sv === 'nuevo') {
      // Servidor nuevo desde cero: mapa enorme, bases separadas (aliados o enemigos). Una sola vez:
      // el link pasa a ser ?servidor=1, así recargar no borra el mundo.
      closeModals();
      const seed = (Math.random() * 2 ** 31) | 0;
      startNewGame(seed, false, true, { ...defaultMapOpts(), size: 'enorme', multiBase: true });
      try { history.replaceState(null, '', location.pathname + '?servidor=1'); } catch (_) { /* nada */ }
      setTimeout(() => startServerMode(false), 1500);
    } else if (sv === '1') { closeModals(); setTimeout(() => startServerMode(false), 1500); } else serverAutoStart();
  });
  $('btn-server').addEventListener('click', () => startServerMode(false));
  // Fuera de Claude (GitHub): entrar con un botón al mundo de la compu servidor
  // Solo en el juego servido por un servidor dedicado: entrar a ese servidor
  $('btn-public').hidden = !ARCA_SERVER;
  $('btn-public').addEventListener('click', () => { closeModals(); wsConnect(false); });

  let last = performance.now();
  function frame(now) {
    const realDt = (now - last) / 1000;
    const dt = hitPace(Math.min(0.1, realDt));
    last = now;
    if (!document.hidden && realDt < 1 && OPT.detalle === 'auto') adaptQuality(realDt);
    time += dt;
    if (TITLE.on && (NET.on || SERVER.on)) hideTitle();   // entró a una sala sola: el mundo no se frena
    const still = TITLE.on || (INTRO.on && !NET.on);   // en una sala el mundo no se frena por una escena
    if (TITLE.on) titleCamera(dt); else if (INTRO.on) introTick(dt); else handleKeysPan(dt);
    if (handMining) {
      handMining.prog += dt;
      if (handMining.tree) {
        if (handMining.prog >= CHOP_TIME) {
          if (chopTree(handMining.x, handMining.y)) { netPush({ k: 'c', x: handMining.x, y: handMining.y }); add(S.inv, 'wood', WOOD_PER_TREE); countProduced('wood', WOOD_PER_TREE); sfx('chop'); }
          handMining = null;
        }
      } else if (handMining.prog >= HAND_MINE_TIME) {
        handMining.prog = 0;
        const o = mineOre(handMining.x, handMining.y);
        if (o) { netPush({ k: 'm', x: handMining.x, y: handMining.y }); add(S.inv, o, 1); countProduced(o); sfx('pick'); } else handMining = null;
      }
    }
    stepPixelMap(document.hidden ? 0 : 6);
    // En modo servidor la simulación la lleva siempre el reloj del servidor (a tiempo real)
    if (!SERVER.on && !still) {
      netTick(dt);
      if (!launchAnim || launchAnim.t < 8) { update(dt); updateBackground(dt); }
      // Velocidad x2 / x3 (solo jugando solo): pasos extra
      for (let k = 1; k < speedNow(); k++) if (!launchAnim || launchAnim.t < 8) { update(dt); updateBackground(dt); }
      // De anfitrión, si el navegador frena los cuadros (pestaña tapada), se recupera el tiempo perdido:
      // si no, el mundo de todos va más lento y las fotos "borran" lo que los demás ya vieron
      if (NET.on && NET.role === 'host' && realDt > 0.1) {
        let left = Math.min(2, realDt) - dt;
        while (left > 0.001) { const st = Math.min(0.1, left); left -= st; if (!launchAnim || launchAnim.t < 8) { update(st); updateBackground(st); } }
      }
    }
    sampleProduction(dt);
    updateLaunch(dt); tickLanding(dt);
    // En modo servidor no se dibuja el mapa (gasta menos); la simulación sigue igual
    if (SERVER.on) serverGuard(); else if (!INTRO.on || INTRO.t > INTRO_WAKE - 0.5) render(ctx);
    if (!SERVER.on) { updateAudio(activeOnScreen); hurtEdges(); jefeUI(Math.min(0.1, realDt)); if (!still) { desaTick(dt); vozTick(dt); tickErrand(); tickGuide(); radioTick(dt); recuTick(dt); } }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Acceso para pruebas desde la consola
  window.fabrica = {
    get state() { return S; }, place, removeEntity, update, at, oreAt, startLaunch, setResearch,
    get nets() { return nets; }, undo, addNest, spawnBiter, save, serialize,
  };
}

init();
