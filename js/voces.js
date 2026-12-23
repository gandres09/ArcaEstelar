'use strict';
// =====================================================================
//  Las siete voces: siete piedras escondidas que cantan. Nadie las marca
//  en el mapa: se escuchan de cerca y el sonido se ve como un arco al
//  lado del personaje. Cada una despierta de una manera distinta, y las
//  siete juntas cantan el tema del juego.
//  S.voces = { l: [{ x, y, on }], coro }   coro: ya se vio la escena
//  Las despierta quien juega solo o abrió la sala; el resto las ve.
// =====================================================================

// Las siete primeras notas de la melodía A (musica.js)
const vozNota = (i) => midi(nota(MOODS.dia, TEMA.A[i][1]));
const VOZ_LEJOS = 30, VOZ_ANILLO = [[30, 44], [40, 54], [50, 64], [56, 72], [64, 80], [72, 88], [78, 94]];
// pista: lo que se lee en Misiones; lado: lo que se lee junto a la piedra
const VOCES = [
  { pista: 'Solo quiere que alguien se acerque.', lado: '' },
  { pista: 'No le gusta el apuro.', lado: 'Quedate quieto a su lado' },
  { pista: 'Duerme mientras hay sol.', lado: 'Volvé cuando sea de noche' },
  { pista: 'Le faltan los dientes.', lado: 'Tiene un hueco con forma de engranaje', panel: 1 },
  { pista: 'Está cansada de que la miren siempre del mismo lado.', lado: 'Dale una vuelta entera' },
  { pista: 'Repite todo, y espera que le repitan.', lado: 'Escuchala y repetí', panel: 1 },
  { pista: 'Es la última. Espera a las otras seis.', lado: 'Todavía no: espera a las otras seis' },
];
const VOCES_KEY = 'arca-voces';
const vocesWon = () => { try { return !!localStorage.getItem(VOCES_KEY); } catch (_) { return false; } };
const vocesOn = () => (S.voces ? S.voces.l.filter((v) => v.on).length : 0);
const rumboTxt = (dx, dy) => ['este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste', 'norte', 'nordeste'][(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];

const VOZ = { t: 0, busca: 0, eco: null, i: -1, k: 0, giro: 0, ang: null, px: 0, py: 0, visto: -1 };

// Una por vez, para que buscar lugar no trabe el juego. El camino se prueba desde la Nave o desde otra piedra
function vozPlace() {
  const k = S.voces.l.length, c = shipCenter(), r = mulberry32((S.seed ^ 0x7ab3) + k * 977 + Math.floor(S.playTime)), [a0, b0] = VOZ_ANILLO[k];
  for (let i = 0; i < 160; i++) {
    const a = k * 2.4 + (S.seed % 628) / 100 + (r() - 0.5) * (1.4 + (S.voces.no || 0) * 0.5), d = a0 + (b0 - a0) * r(), x = wrapX(Math.round(c.x + Math.cos(a) * d)), y = wrapY(Math.round(c.y + Math.sin(a) * d));
    let ok = !S.entities.some((e) => isEnemyB(e) && wdist(e.x, e.y, x, y) < 20) && !(S.folk && S.folk.camp && wdist(S.folk.camp.x, S.folk.camp.y, x, y) < 14) && !(S.lairs || []).some((l) => wdist(l.x, l.y, x, y) < 20) && !S.voces.l.some((v) => wdist(v.x, v.y, x, y) < 24);
    for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) { const tx = wrapX(x + dx), ty = wrapY(y + dy); if (at(tx, ty) || oreAt(tx, ty) || !walkable(tx, ty)) { ok = false; break; } }
    if (!ok) continue;
    const from = [{ x: c.x, y: c.y + 3 }, ...S.voces.l].sort((p, q) => wdist(p.x, p.y, x, y) - wdist(q.x, q.y, x, y))[0];
    if (walkPath(Math.floor(from.x), Math.floor(from.y) + (k && from.on !== undefined ? 1 : 0), x, y, 1.5, 14000)) { S.voces.l.push({ x: x + 0.5, y: y + 0.5, on: 0 }); S.voces.no = 0; return; }
    break;   // un camino por intento: si no llega, prueba en otro momento
  }
  S.voces.no = (S.voces.no || 0) + 1;   // y cada vez busca más ancho
}

function vozWake(i) {
  const v = S.voces.l[i];
  if (v.on) return;
  v.on = 1; VOZ.i = -1; VOZ.giro = 0; VOZ.k = 0;
  spawnBurst(v.x, v.y - 0.8, '#9ff0d8');
  vozSing(i, 0.16, 2.4); if (audio.ctx) vozChord(i);
  gainXp(60 + 20 * i);
  const n = vocesOn();
  if (n === 1) shipSays('ok', 'Esa piedra cantó. No es una falla mía: es una nota. Escucho seis más, lejos. Anoté en Misiones de dónde viene cada una.');
  else if (n < 7) toast(`<b>Una voz más.</b> Van ${n} de 7.`);
  save();
  if (n === 7) setTimeout(vocesCoro, 2600);
}
function vozChord(i) { audio.out = audio.sfxGain; [0, 1, 2].forEach((k) => tone(vozNota(i) * [0.5, 1, 1.5][k], 2.6, { type: 'triangle', vol: 0.04, attack: 0.3, at: 0.2 })); }
function vozSing(i, vol = 0.1, dur = 1.6, pan = 0) {
  if (!audio.ctx || audio.settings.muted || audio.ctx.state !== 'running') return;
  audio.out = audio.sfxGain;
  if (pan && audio.ctx.createStereoPanner) { const p = audio.ctx.createStereoPanner(); p.pan.value = pan; p.connect(audio.sfxGain); audio.out = p; }
  const f = vozNota(i);
  tone(f, dur, { type: 'sine', vol, attack: 0.12 }); tone(f * 2.01, dur * 0.7, { vol: vol * 0.25, attack: 0.05 }); tone(f / 2, dur, { type: 'triangle', vol: vol * 0.4, attack: 0.2 });
  audio.out = audio.sfxGain;
}
function vocesCoro() {
  if (!S.voces || S.voces.coro || vocesOn() < 7) return;
  if (INTRO.on || TITLE.on || anyModalOpen() || bannerOn || NET.on) { if (!NET.on) { setTimeout(vocesCoro, 2000); return; } }
  S.voces.coro = 1; winPerk('voces');
  try { localStorage.setItem(VOCES_KEY, '1'); } catch (_) { /* nada */ }
  const end = () => { MUS.trailer = null; banner('Las siete voces', 'Cantan juntas', `<div>${PERKS.voces[1]}</div><div class="muted small">Traje nuevo en el guardarropa: <b>De piedra y canto</b></div>`, 'chapter'); save(); };
  if (NET.on) { end(); return; }
  MUS.trailer = 'alba';
  playScene('voces', end);
}

function vozTick(dt) {
  if (S.desafio || !S.character || !S.player || offEarth() || SERVER.on || (NET.on && NET.role !== 'host')) return;
  if (!S.voces) { if (chapterIdx() < 1) return; S.voces = { l: [], coro: 0 }; }
  const V = S.voces, p = S.player;
  if (V.l.length < 7 && (VOZ.busca -= dt) <= 0) { VOZ.busca = 4; vozPlace(); }
  if (V.l.length === 7 && vocesOn() === 7 && !V.coro && (VOZ.t % 5) < dt) vocesCoro();
  VOZ.t += dt;
  // Canta la dormida más cercana
  let near = -1, nd = VOZ_LEJOS;
  V.l.forEach((v, i) => { const d = wdist(v.x, v.y, p.x, p.y); if (!v.on && d < nd) { nd = d; near = i; } });
  if (near < 0) { VOZ.i = -1; VOZ.visto = -1; return; }
  const v = V.l[near], dx = wdx(v.x - p.x), dy = wdy(v.y - p.y), calm = S.playTime - MUS.fightT > 6;
  if (near !== VOZ.i) { VOZ.i = near; VOZ.k = 0; VOZ.giro = 0; VOZ.ang = null; VOZ.next = 0.5; }
  VOZ.next -= dt;
  if (VOZ.next <= 0 && calm && !anyModalOpen()) {
    VOZ.next = nd < 8 ? 3 : 5.5;
    VOZ.pulso = 0; VOZ.fz = 1 - nd / VOZ_LEJOS;
    vozSing(near, 0.02 + 0.1 * VOZ.fz ** 1.5, 1.6, Math.max(-0.8, Math.min(0.8, dx / 14)));
    if (!V.oida) { V.oida = 1; shipSays('ok', '¿Escuchás eso? Una nota, sola. No sale de ninguna máquina tuya. El arco que ves al lado tuyo muestra de dónde viene.'); }
  }
  if (VOZ.pulso !== undefined) VOZ.pulso += dt;
  if (nd > 5) VOZ.visto = -1;
  if (nd > 3.4) { VOZ.k = 0; VOZ.giro = 0; VOZ.ang = null; return; }
  // Al lado: cada una a su manera
  if (near === 0) vozWake(0);
  else if (near === 1) { const q = Math.hypot(p.x - VOZ.px, p.y - VOZ.py) > 0.01; VOZ.k = q ? 0 : VOZ.k + dt / 6; if (VOZ.k >= 1) vozWake(1); }
  else if (near === 2) { if (darkness() > 0.5) vozWake(2); }
  else if (near === 4) { const a = Math.atan2(-dy, -dx); if (VOZ.ang !== null) { let d = a - VOZ.ang; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; VOZ.giro += d; } VOZ.ang = a; VOZ.k = Math.min(1, Math.abs(VOZ.giro) / 6); if (VOZ.k >= 1) vozWake(4); }
  else if (near === 6) { if (vocesOn() === 6) vozWake(6); }
  else if (VOCES[near].panel && nd < 2.6 && VOZ.visto !== near && !p.path && !anyModalOpen() && !radio.on && !bannerOn && $('inspector').hidden) { VOZ.visto = near; openVoz(near); }
  VOZ.px = p.x; VOZ.py = p.y;
}

// --------------------------- El panel: dar engranajes y repetir ---------------------------

const DIENTES = { gear: 12 };
function openVoz(i) {
  VOZ.panel = i; VOZ.eco = null;
  if (i === 5) { const r = [0, 1, 2, 3].sort(() => Math.random() - 0.5); VOZ.eco = { sec: [...r.slice(0, 3), r[Math.floor(Math.random() * 3)]], pos: 0, run: 0 }; }
  openModal('voz'); renderVoz();
  if (i === 5) setTimeout(ecoPlay, 500);
}
function renderVoz() {
  setText($('voz-tit'), 'Una piedra que canta');
  $('voz-body').innerHTML = VOZ.panel === 3
    ? `<p>Tiene un borde dentado, gastado por el viento. Le faltan doce dientes, y son justo del tamaño de un engranaje.</p><div class="v-opts"><button type="button" data-v="dar"${surpHas(DIENTES) ? '' : ' disabled'}>Ponerle los dientes<span class="small">${itemLabel('gear', 12)}</span></button></div><p class="muted small">Cuenta lo que llevás en la mochila.</p>`
    : `<p id="eco-txt">Escuchá las cuatro notas y repetilas en el mismo orden.</p><div class="eco">${[0, 1, 2, 3].map((k) => `<button type="button" data-v="${k}" aria-label="Nota ${k + 1}"><i style="height:${40 + k * 20}%"></i></button>`).join('')}</div><div class="actions"><button type="button" data-v="oir">Escuchar de nuevo</button></div>`;
}
const ECO_N = [0, 1, 4, 3];   // notas de la melodía, de más grave a más aguda
function ecoFlash(k) { const b = $('voz-body').querySelector(`[data-v="${k}"]`); if (!b) return; b.classList.remove('suena'); void b.offsetWidth; b.classList.add('suena'); vozSing(ECO_N[k], 0.14, 0.7); }
function ecoPlay() {
  const e = VOZ.eco;
  if (!e || $('voz').hidden) return;
  const run = ++e.run; e.pos = 0; e.oye = 1;
  setText($('eco-txt'), 'Escuchá…');
  e.sec.forEach((k, i) => setTimeout(() => { if (VOZ.eco === e && e.run === run && !$('voz').hidden) ecoFlash(k); }, i * 650));
  setTimeout(() => { if (VOZ.eco === e && e.run === run && $('eco-txt')) { e.oye = 0; setText($('eco-txt'), 'Ahora vos.'); } }, e.sec.length * 650);
}
function ecoTap(k) {
  const e = VOZ.eco;
  if (!e || e.oye || e.fin) return;
  ecoFlash(k);
  if (k !== e.sec[e.pos]) { e.oye = 1; setText($('eco-txt'), 'Casi. Escuchala otra vez.'); setTimeout(ecoPlay, 1100); return; }
  if (++e.pos < e.sec.length) return;
  e.fin = 1; setText($('eco-txt'), 'Eso.');
  setTimeout(() => { closeModals(); vozWake(5); }, 800);
}
function initVoces() {
  onTap($('voz-body'), '[data-v]', (b) => {
    const a = b.dataset.v;
    if (a === 'dar') { if (!surpHas(DIENTES)) return; surpPay(DIENTES); closeModals(); vozWake(3); }
    else if (a === 'oir') ecoPlay(); else ecoTap(+a);
  });
}

function vocesHtml() {
  const V = S.voces;
  if (!V || !V.oida) return '';
  const c = shipCenter(), n = vocesOn();
  return `<div class="hallazgos"><h2>Las siete voces</h2><p class="small">${n === 7 ? 'Cantan todas. Era una sola canción.' : `Despiertas: ${n} de 7. No están en el mapa: se escuchan de cerca.`}</p>${V.l.map((v, i) => {
    if (v.on || !n) return '';
    const dx = wdx(v.x - c.x), dy = wdy(v.y - c.y);
    return `<p class="small muted">Al ${rumboTxt(dx, dy)} de la Nave, a unas ${Math.round(Math.hypot(dx, dy) / 10) * 10} casillas. ${VOCES[i].pista}</p>`;
  }).join('')}${V.coro ? '<p><button type="button" class="small-btn" data-verfin="voces">Ver de nuevo</button></p>' : ''}</div>`;
}

// --------------------------- Dibujo ---------------------------

function drawPiedra(g, i, on, t) {
  const h = 34 + (i * 7) % 16, w = 13 + (i * 5) % 5;
  g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = INK;
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(5, 3, w + 9, 8, 0, 0, 7); g.fill();
  g.fillStyle = '#7f918d'; g.beginPath(); g.moveTo(-w, 3); g.lineTo(-w + 2, -h * 0.7); g.quadraticCurveTo(-w * 0.3, -h - 8, w * 0.55, -h); g.lineTo(w, -h * 0.55); g.lineTo(w + 1, 3); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#65787a'; g.beginPath(); g.moveTo(w * 0.55, -h); g.lineTo(w, -h * 0.55); g.lineTo(w + 1, 3); g.lineTo(w * 0.35, 3); g.closePath(); g.fill();
  // El dibujo tallado: un pentagrama torcido con su nota
  g.strokeStyle = on ? '#9ff0d8' : '#46575a'; g.lineWidth = on ? 2.4 : 1.6;
  const a = on ? 0.75 + 0.25 * Math.sin(t * 2 + i) : 1; g.globalAlpha = a;
  for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-w + 4, -h * 0.22 - k * 7); g.quadraticCurveTo(0, -h * 0.3 - k * 7, w * 0.4, -h * 0.2 - k * 7); g.stroke(); }
  g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(-2, -h * 0.26 - (i % 4) * 5, 3.4, 0, 7); g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#4c7a3f'; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.ellipse(-w + 1, 3, 8, 3.6, 0.2, 0, 7); g.ellipse(w - 1, 4, 6, 3, -0.2, 0, 7); g.fill();
}
function drawVoces(g, t) {
  const V = S.voces;
  if (!V || offEarth() || S.desafio) return;
  V.l.forEach((v, i) => {
    if (!tileExplored(Math.floor(v.x), Math.floor(v.y))) return;
    const x = (view.x / TILE + wdx(v.x - view.x / TILE)) * TILE, y = (view.y / TILE + wdy(v.y - view.y / TILE)) * TILE;
    if (Math.abs(x - view.x) * view.zoom > cw / 2 + 80 || Math.abs(y - view.y) * view.zoom > ch / 2 + 80) return;
    g.save(); g.translate(x, y);
    if (v.on) for (let k = 0; k < 2; k++) { const q = (t * 0.3 + k / 2 + i * 0.13) % 1; g.strokeStyle = `rgba(159,240,216,${0.5 * (1 - q)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 14 + q * 38, 7 + q * 20, 0, 0, 7); g.stroke(); }
    drawPiedra(g, i, v.on, t);
    if (!v.on && VOZ.i === i && S.player && wdist(v.x, v.y, S.player.x, S.player.y) < 5 && VOCES[i].lado) {
      if (VOZ.k > 0) { g.strokeStyle = '#1d2a2c'; g.lineWidth = 7; g.beginPath(); g.arc(0, -18, 40, 0, 7); g.stroke(); g.strokeStyle = '#9ff0d8'; g.lineWidth = 4; g.beginPath(); g.arc(0, -18, 40, -1.57, -1.57 + 6.283 * VOZ.k); g.stroke(); }
      const s = 1 / Math.min(1.2, view.zoom); g.translate(0, -66); g.scale(s, s);
      g.font = '700 14px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#1d2a2c'; g.strokeText(VOCES[i].lado, 0, 0); g.fillStyle = '#efeee6'; g.fillText(VOCES[i].lado, 0, 0);
    }
    g.restore();
  });
  // El sonido, para quien juega en silencio: arcos del lado de donde viene
  if (VOZ.i < 0 || !(VOZ.pulso < 1.5) || !S.player || !V.l[VOZ.i]) return;
  const v = V.l[VOZ.i], p = S.player, a = Math.atan2(wdy(v.y - p.y), wdx(v.x - p.x)), s = 1 / Math.min(1.2, view.zoom);
  if (wdist(v.x, v.y, p.x, p.y) < 3.4) return;
  g.save(); g.translate(p.x * TILE, p.y * TILE - 8); g.scale(s, s); g.rotate(a);
  for (let k = 0; k < 3; k++) { const q = VOZ.pulso - k * 0.18; if (q < 0 || q > 1.1) continue; g.strokeStyle = `rgba(159,240,216,${(0.45 + 0.5 * VOZ.fz) * (1 - q / 1.1)})`; g.lineWidth = 2.5 + 2 * VOZ.fz; g.beginPath(); g.arc(0, 0, 34 + k * 9 + q * 10, -0.5, 0.5); g.stroke(); }
  g.restore();
}

// --------------------------- La escena ---------------------------

Object.assign(SCENES, { voces: [
  ['circulo', 'Las siete cantan a la vez, cada una desde su lugar. Es una sola canción, y ya la conocés: la venís escuchando desde que caíste.'],
  ['circulo', 'La Nave tarda en hablar. «No es de la Esperanza. Es mucho más vieja que nosotros.»', { gente: 1 }],
  ['circulo', '«Creo que entiendo una parte. Dice: acá vivió gente, y un día se fue mirando para arriba.»', { gente: 1 }],
  ['circulo', '«Dejaron la canción para que quien llegara después supiera que el lugar no estaba vacío.»', { gente: 1 }],
  ['circulo', conPet('{perro} aúlla una nota. Desafina, pero a las piedras no les molesta.', 'Te quedás hasta que la última nota se apaga. Después, el viento la repite.')],
] });
SCENE_ART.circulo = (g, t, o, lt) => {
  const [gy, z] = sceneGround();
  g.fillStyle = '#101b26'; g.fillRect(0, 0, cw, ch);
  sceneStars(g, t, 0.6);
  g.fillStyle = '#1b2d33'; for (let i = 0; i < 11; i++) { g.beginPath(); g.ellipse((i + 0.5) / 11 * cw, gy + 4, cw / 14, 18 + (i * 17) % 26, 0, Math.PI, 0); g.fill(); }
  g.fillStyle = '#23393b'; g.fillRect(0, gy, cw, ch); g.fillStyle = '#2a4643'; g.fillRect(0, gy + 26, cw, ch);
  g.save(); g.scale(z, z);
  const cx = cw / z / 2, cy = gy / z + 26, R = Math.min(140, cw / z * 0.38);
  for (let k = 0; k < 4; k++) { const q = (t * 0.22 + k / 4) % 1; g.strokeStyle = `rgba(159,240,216,${0.4 * (1 - q)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, 10 + q * R * 1.5, (10 + q * R * 1.5) * 0.3, 0, 0, 7); g.stroke(); }
  const all = [...Array(7).keys()].map((i) => { const a = -2.9 + i * 0.86; return [i, cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.3]; }).sort((a, b) => a[2] - b[2]);
  // Quienes vivían acá: solo el contorno, hecho de luz
  if (o.gente) for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.35 + t * 0.05, x = cx + Math.cos(a) * R * 0.66, y = cy + Math.sin(a) * R * 0.2, h = 30 + (i * 5) % 9;
    g.strokeStyle = `rgba(159,240,216,${0.28 + 0.2 * Math.sin(t * 1.3 + i)})`; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x - 8, y - h * 0.6, x, y - h * 0.66); g.quadraticCurveTo(x + 8, y - h * 0.6, x + 6, y); g.stroke(); g.beginPath(); g.arc(x, y - h * 0.84, 5, 0, 7); g.stroke();
  }
  let me = false;
  for (const [i, x, y] of all) {
    if (!me && y > cy) { me = true; scenePlayer(g, cx, cy + 4, -Math.PI / 2); }
    g.fillStyle = `rgba(159,240,216,${0.07 + 0.04 * Math.sin(t * 2 + i)})`; g.beginPath(); g.moveTo(x - 10, y - 20); g.lineTo(x - 20, 0); g.lineTo(x + 20, 0); g.lineTo(x + 10, y - 20); g.closePath(); g.fill();
    g.save(); g.translate(x, y); drawPiedra(g, i, 1, t); g.restore();
  }
  if (!me) scenePlayer(g, cx, cy + 4, -Math.PI / 2);
  g.restore();
};
