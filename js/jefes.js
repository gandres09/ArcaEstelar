'use strict';
// =====================================================================
//  Jefes: tres fases, ataques que se avisan en el piso y se esquivan,
//  la entrada con su nombre, la barra de vida y la caída.
//  Un jefe es una criatura más (S.creatures) con estos datos de sobra:
//   wake  segundos que le faltan para terminar de despertarse
//   ph    fase (0, 1 o 2)          stun  segundos que está mareado
//   bt    ataque en curso: { a, t, n, ang, p }   bcd  cuándo empieza el próximo
//   hid   está bajo tierra: no se lo puede tocar
//  Los elige quien abrió la sala y viajan en la foto; el daño lo calcula
//  cada uno para su propio personaje, como el resto de los golpes.
// =====================================================================

const JEFES = {
  queen: {
    titulo: 'La Reina', lema: 'Todo lo que zumba le obedece', tip: 'Cuando se agacha, embiste en línea recta. Correte de costado y queda mareada.',
    furia: ['La colmena responde', 'La Reina no piensa soltarte'], cae: 'La colmena quedó en silencio.', trofeo: 'Corona de la Reina',
    fases: [['embestida', 'acido'], ['embestida', 'cria', 'acido'], ['embestida', 'embestida', 'acido', 'cria']], pausa: [3.6, 2.9, 2.1],
  },
  colossus: {
    titulo: 'El Coloso', lema: 'Dormía desde antes que hubiera árboles', tip: 'Después del pisotón viene un anillo. El lugar seguro cambia: primero afuera, después pegado a él.',
    furia: ['Se le parte la coraza', 'El corazón queda a la vista'], cae: 'El Coloso volvió a ser una montaña.', trofeo: 'Corazón del Coloso',
    fases: [['pisoton', 'rocas'], ['pisoton', 'rocas', 'rayo'], ['rayo', 'pisoton', 'rocas', 'rayo']], pausa: [3.8, 3.1, 2.3],
  },
  cavador: {
    titulo: 'El Cavador', lema: 'No lo dejaste dormir', tip: 'Si se hunde, seguí caminando: sale justo donde estabas.',
    furia: ['Está cada vez más enojado', 'La tierra no se queda quieta'], cae: 'La tierra dejó de temblar.', trofeo: 'Garra del Cavador',
    fases: [['hundir', 'abanico'], ['hundir', 'abanico', 'pisoton'], ['hundir', 'hundir', 'abanico', 'pisoton']], pausa: [3.6, 2.9, 2.2],
  },
};
// wind: cuánto dura el aviso. f: daño respecto del golpe común. forma: disco, anillo o franja.
// stun: queda mareado después (y recibe más daño). sigue: ataque pegado al anterior
const ATAQUES = {
  embestida: { wind: 0.95, f: 1.6, forma: 'franja', len: 9, w: 0.95, stun: 1.7, corre: true },
  acido:     { wind: 1.15, f: 0.9, forma: 'disco', r: 1.35, sobre: [3, 4, 6], charco: 4.5 },
  cria:      { wind: 1.1,  f: 0.8, forma: 'disco', r: 2.3, propio: true, cria: [3, 4, 5] },
  pisoton:   { wind: 1.15, f: 1.4, forma: 'disco', r: 3.2, propio: true, sigue: 'anillo' },
  anillo:    { wind: 0.95, f: 1.1, forma: 'anillo', r: 6.2, r0: 3.2, propio: true, stun: 1.1 },
  rocas:     { wind: 1.25, f: 0.9, forma: 'disco', r: 1.4, sobre: [3, 5, 7] },
  rayo:      { wind: 1.35, f: 1.4, forma: 'franja', len: 13, w: 0.75, apunta: true, stun: 0.8 },
  hundir:    { wind: 1.7,  f: 0, bajo: true, sigue: 'salir' },
  salir:     { wind: 0.9,  f: 1.5, forma: 'disco', r: 2.3, propio: true, bajo: true, stun: 1.5 },
  abanico:   { wind: 1.1,  f: 1.0, forma: 'franja', len: 8, w: 0.5, rayos: 5, abre: 1.5 },
};
const MAREO = 1.35;                       // daño de más que recibe mareado
const isBoss = (c) => !!(c && JEFES[c.k]);
const jefeFase = (c) => (c.hp > c.mh * 0.66 ? 0 : c.hp > c.mh * 0.33 ? 1 : 2);

const JEFE = { id: 0, seen: new Set(), hits: new Set(), charcos: [], cae: null, intro: 0, trail: 1, html: '', tip: true };

// --------------------------- La pelea ---------------------------

// Devuelve true si este cuadro el jefe está ocupado: no camina ni pega el golpe común
function jefeStep(c, dt, hs) {
  if (c.wake > 0) { c.wake -= dt; c.mv = false; return true; }
  const J = JEFES[c.k], ph = jefeFase(c), guest = NET.on && NET.role !== 'host';
  if (c.ph === undefined) c.ph = ph;
  if (ph > c.ph) {   // cambia de fase: grita, corta lo que hacía y queda un momento quieto
    c.ph = ph; c.bt = null; c.hid = 0; c.stun = 0.9; c.bcd = 0.6;
    jefeGrita(c, J.furia[ph - 1]);
  } else if (c.hp >= c.mh) c.ph = 0;
  if (c.dash) {   // la embestida se ve correr, pero el golpe ya se decidió
    const k = Math.min(dt, c.dash.t), v = c.dash.v, nx = c.x + Math.cos(c.dash.a) * v * k, ny = c.y + Math.sin(c.dash.a) * v * k;
    if (walkableFor(nx, ny)) { c.x = wrapX(nx); c.y = wrapY(ny); }
    c.dash.t -= dt; c.mv = true;
    if (c.dash.t <= 0) c.dash = null;
    return true;
  }
  if (c.stun > 0) { c.stun -= dt; c.mv = false; return true; }
  let tgt = null, bd = 15;
  for (const h of hs) { const d = wdist(c.x, c.y, h.x, h.y); if (d < bd) { bd = d; tgt = h; } }
  if (c.bt) return jefeAtaca(c, dt, hs, tgt);
  if (!tgt) { c.bcd = 1.5; return false; }
  c.bcd = (c.bcd === undefined ? 1.6 : c.bcd) - dt;
  if (c.bcd > 0 || guest) return false;
  const list = J.fases[c.ph]; c.turno = (c.turno || 0) + 1;
  jefeEmpieza(c, list[c.turno % list.length], tgt);
  return true;
}
function jefeEmpieza(c, a, tgt) {
  const A = ATAQUES[a], aim = tgt ? Math.atan2(wdy(tgt.y - c.y), wdx(tgt.x - c.x)) : c.ang;
  c.nat = (c.nat || 0) + 1;
  const bt = c.bt = { a, t: A.wind, n: c.nat, ang: aim };
  c.ang = aim; c.mv = false; c.hid = A.bajo ? 1 : 0;
  if (A.sobre && tgt) {   // el primero cae donde estás; el resto, alrededor
    bt.p = [];
    for (let i = 0; i < A.sobre[c.ph]; i++) { const q = i * 2.4 + rnd01(), d = i ? 1.9 + rnd01() * 2.6 : 0; bt.p.push([+wrapX(tgt.x + Math.cos(q) * d).toFixed(2), +wrapY(tgt.y + Math.sin(q) * d).toFixed(2)]); }
  }
}
function jefeAtaca(c, dt, hs, tgt) {
  const bt = c.bt, A = ATAQUES[bt.a];
  c.mv = false;
  if (!A) { c.bt = null; return false; }
  if (bt._av !== 1) { bt._av = 1; sfx(A.bajo ? 'cavar' : 'aviso', c.x, c.y); }
  if (A.apunta && tgt && bt.t > 0.5) { const d = Math.atan2(wdy(tgt.y - c.y), wdx(tgt.x - c.x)) - bt.ang; bt.ang += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 5); c.ang = bt.ang; }
  if (bt.a === 'hundir' && tgt && bt.t < 1.35) {   // va por abajo hasta donde estás
    const k = Math.min(1, dt * 5), nx = c.x + wdx(tgt.x - c.x) * k, ny = c.y + wdy(tgt.y - c.y) * k;
    if (walkableFor(nx, ny)) { c.x = wrapX(nx); c.y = wrapY(ny); }
    if (!lowEnd() && Math.random() < dt * 24) burst(c.x * TILE, c.y * TILE, 2, 50, { r: 4, grow: 9, life: 0.45, col: '125,98,66', add: false, a: 0.5 });
  }
  bt.t -= dt;
  if (bt.t > 0) return true;
  jefePega(c, bt, A, hs);
  c.bt = null; c.bcd = JEFES[c.k].pausa[c.ph || 0] * (0.85 + rnd01() * 0.3);
  if (A.sigue) { if (!(NET.on && NET.role !== 'host')) jefeEmpieza(c, A.sigue, tgt); } else { c.hid = 0; if (A.stun) c.stun = A.stun; }
  return true;
}
// Los lugares que golpea un ataque: discos, anillos y franjas
function jefeFormas(c, bt, A) {
  if (!A.forma) return [];
  if (A.forma === 'franja') { const n = A.rayos || 1; return Array.from({ length: n }, (_, i) => ({ x: c.x, y: c.y, ang: bt.ang + (n > 1 ? (i / (n - 1) - 0.5) * A.abre : 0) })); }
  return A.propio ? [{ x: c.x, y: c.y }] : (bt.p || []).map(([x, y]) => ({ x, y }));
}
function dentro(A, s, x, y) {
  const dx = wdx(x - s.x), dy = wdy(y - s.y);
  if (A.forma === 'franja') { const u = dx * Math.cos(s.ang) + dy * Math.sin(s.ang), v = -dx * Math.sin(s.ang) + dy * Math.cos(s.ang); return u > -0.4 && u < A.len && Math.abs(v) < A.w; }
  const d = Math.hypot(dx, dy);
  return d < A.r && d >= (A.r0 || 0);
}
function jefePega(c, bt, A, hs) {
  const id = c.id + ':' + bt.n;
  if (JEFE.hits.has(id)) return;          // la foto del anfitrión puede repetir uno que ya pegó
  JEFE.hits.add(id); if (JEFE.hits.size > 60) JEFE.hits.clear();
  const fs = jefeFormas(c, bt, A), d = CREATURES[c.k], dmg = d.dmg * (1 + 0.3 * (c.L - 1)) * A.f;
  if (A.f) for (const h of hs) {
    if (!fs.some((s) => dentro(A, s, h.x, h.y))) { if (h.me && bt._in) { spawnDamageNum(h.x, h.y - 0.7, 'Esquivaste', '#efeee6'); JEFE.tip = false; } continue; }
    if (h.me) hurtPlayer(dmg, d.name); else if (h.folk) hurtFolk(h.folk, dmg / 90);
  }
  if (A.corre) { c.dash = { a: bt.ang, t: 0.34, v: (A.len - 1.5) / 0.34 }; sfx('embiste', c.x, c.y); }
  if (A.cria && !(NET.on && NET.role !== 'host')) {
    const have = S.creatures.filter((k) => k.lair === c.lair && !isBoss(k)).length;
    for (let i = have; i < Math.min(8, have + A.cria[c.ph || 0]); i++) { const q = rnd01() * 6.28; spawnCreature('beetle', c.x + Math.cos(q) * 2.4, c.y + Math.sin(q) * 2.4, Math.max(1, c.L - 1), { lair: c.lair, guard: true, angry: true }); }
  }
  jefeImpacto(c, bt, A, fs);
}
function jefeImpacto(c, bt, A, fs) {
  const col = c.k === 'queen' ? '170,205,70' : '140,120,96';
  for (const s of fs) {
    if (A.forma === 'franja') {
      if (bt.a === 'rayo') { shots.push({ x1: s.x, y1: s.y, x2: s.x + Math.cos(s.ang) * A.len, y2: s.y + Math.sin(s.ang) * A.len, t: 0, flame: true }); }
      const n = lowEnd() ? 3 : A.rayos ? 5 : 9;
      for (let i = 1; i <= n; i++) { const u = i / n * A.len; burst((s.x + Math.cos(s.ang) * u) * TILE, (s.y + Math.sin(s.ang) * u) * TILE, 3, 90, { r: 4, grow: 10, life: 0.5, col: bt.a === 'rayo' ? '255,150,70' : col, add: bt.a === 'rayo', a: 0.7 }); }
    } else {
      if (A.forma !== 'anillo') effects.push({ x: s.x, y: s.y, t: 0, life: 0.45, kind: 'ring', scale: A.r * 0.55 });
      const n = A.forma === 'anillo' ? 16 : 6;
      for (let i = 0; i < n; i++) { const q = i / n * 6.28, r = (A.r + (A.r0 || 0)) / 2 * (A.r0 ? 1 : 0.7); burst((s.x + Math.cos(q) * r) * TILE, (s.y + Math.sin(q) * r) * TILE, 2, 80, { r: 4, grow: 12, life: 0.55, col, add: false, a: 0.6 }); }
      if (A.charco) JEFE.charcos.push({ x: s.x, y: s.y, r: A.r * 0.85, t: A.charco, dmg: CREATURES[c.k].dmg * (1 + 0.3 * (c.L - 1)) * 0.28, next: 0.5 });
    }
  }
  if (!fs.length || !onScreen(c.x, c.y, 6)) return;
  sfx(bt.a === 'acido' ? 'splat' : bt.a === 'rayo' ? 'laser' : 'pisa', c.x, c.y);
  kick(bt.a === 'acido' ? 1 : 3.2); stopFor(bt.a === 'acido' ? 0 : 0.05);
}
function jefeGrita(c, txt) {
  if (!onScreen(c.x, c.y, 8)) return;
  sfx('rugido', c.x, c.y); kick(4); gibs(c.x, c.y, CREATURES[c.k].color, 16);
  effects.push({ x: c.x, y: c.y, t: 0, life: 0.7, kind: 'ring', scale: 1.8 });
  if (txt) { JEFE.grito = txt; JEFE.gritoT = 2.6; }
}
// Charcos de ácido: queman mientras los pisás
function stepCharcos(dt) {
  const p = playerOn() ? S.player : null;
  for (const q of JEFE.charcos) {
    q.t -= dt; q.next -= dt;
    if (p && q.next <= 0 && wdist(p.x, p.y, q.x, q.y) < q.r) { q.next = 0.6; hurtPlayer(q.dmg, 'el ácido'); }
  }
  if (JEFE.charcos.length) JEFE.charcos = JEFE.charcos.filter((q) => q.t > 0);
}

// Lo llama killCreature: la caída, el trofeo y el cartel de la primera vez
function jefeCae(c) {
  const J = JEFES[c.k];
  if (!J) return;
  JEFE.charcos.length = 0;
  if (onScreen(c.x, c.y, 10)) {
    JEFE.cae = { ...c, bt: null, dash: null, stun: 0, hid: 0, t: 0, next: 0, _kb: null };
    slowFor(0.9); punch = 1; kick(5); sfx('rugido', c.x, c.y);
  }
  const mine = playerOn() && wdist(S.player.x, S.player.y, c.x, c.y) < 30;
  if (!mine) return;
  const T = S.trofeos || (S.trofeos = {}), first = !T[c.k];
  T[c.k] = (T[c.k] || 0) + 1;
  if (first && c.lair !== 'sorpresa' && !S.desafio) setTimeout(() => { if (S && S.trofeos === T) banner('Primera victoria', J.titulo, `<div>${J.cae}</div><div class="muted small">Trofeo: <b>${J.trofeo}</b>. Quedó al lado de la Nave.</div>`, 'click'); }, 3400);
}
const trofeosHtml = () => (S.trofeos ? `<div class="hallazgos"><h2>Trofeos</h2>${Object.keys(JEFES).map((k) => (S.trofeos[k] ? `<p class="small"><b>${JEFES[k].trofeo}.</b> ${JEFES[k].titulo}, ${S.trofeos[k] > 1 ? `${S.trofeos[k]} victorias` : 'una victoria'}.</p>` : '<p class="small muted">Todavía hay un jefe que no venciste.</p>')).join('')}</div>` : '');

// --------------------------- Entrada y barra de vida ---------------------------

function jefeUI(dt) {
  const el = $('jefe'), cine = $('jefe-cine'), p = playerOn() ? S.player : null, off = TITLE.on || INTRO.on || !p;
  if (JEFE.cae) { JEFE.cae.t += dt; if (JEFE.cae.t > 2.6) JEFE.cae = null; }
  let c = null, bd = 17;
  if (!off) for (const k of S.creatures) { if (!isBoss(k) || k.dead) continue; const d = wdist(p.x, p.y, k.x, k.y); if (d < bd) { bd = d; c = k; } }
  if (c && !JEFE.seen.has(c.id)) {   // lo ves por primera vez
    JEFE.seen.add(c.id); JEFE.id = c.id; JEFE.trail = c.hp / c.mh;
    if (c.wake > 0) {
      const J = JEFES[c.k];
      JEFE.intro = c.wake; JEFE.tip = !(S.trofeos && S.trofeos[c.k]);
      p.safeT = Math.max(p.safeT || 0, c.wake + 0.4); closeInspector();
      cine.innerHTML = `<i></i><div><b>${J.titulo}</b><span>${J.lema}</span></div><i></i>`;
      cine.hidden = false; cine.classList.remove('in'); void cine.offsetWidth; cine.classList.add('in');
      sfx('rugido'); kick(3);
    }
  }
  if (JEFE.intro > 0) { JEFE.intro -= dt; if (JEFE.intro <= 0 || off || !c) { JEFE.intro = 0; cine.hidden = true; } }
  document.body.classList.toggle('jefe', !!c);
  el.hidden = !c || JEFE.intro > 0;
  if (!c) { JEFE.html = ''; return; }
  if (c.id !== JEFE.id) { JEFE.id = c.id; JEFE.trail = c.hp / c.mh; }
  const f = Math.max(0, c.hp / c.mh);
  JEFE.trail = Math.max(f, JEFE.trail - dt * (JEFE.trail - f > 0.002 ? 0.12 + (JEFE.trail - f) : 1));
  JEFE.gritoT = Math.max(0, (JEFE.gritoT || 0) - dt);
  const J = JEFES[c.k], note = JEFE.gritoT > 0 ? JEFE.grito : c.stun > 0 && !(c.stun > 0 && c.bcd === 0.6) ? 'Está mareado: aprovechá' : JEFE.tip ? J.tip : '';
  const html = `<div class="j-nom"><b>${J.titulo}</b><span>Nivel ${c.L}</span></div><div class="j-bar"><u></u><s></s><i style="left:33%"></i><i style="left:66%"></i></div><p${note ? '' : ' hidden'}>${note}</p>`;
  if (html !== JEFE.html) { JEFE.html = html; el.innerHTML = html; }
  el.querySelector('s').style.width = (f * 100).toFixed(1) + '%';
  el.querySelector('u').style.width = (JEFE.trail * 100).toFixed(1) + '%';
}
// Mientras entra, la cámara mira al jefe. Devuelve el punto o null
function jefeCam() {
  if (!(JEFE.intro > 0.45)) return null;
  const c = S.creatures && S.creatures.find((k) => k.id === JEFE.id);
  return c ? { x: S.player.x + wdx(c.x - S.player.x) * 0.8, y: S.player.y + wdy(c.y - S.player.y) * 0.8 } : null;
}

// --------------------------- Dibujos ---------------------------

// Los avisos van en el piso, debajo de todos. El relleno crece y llega al borde justo cuando pega
function drawAvisos(g) {
  for (const q of JEFE.charcos) {
    const a = Math.min(1, q.t), x = q.x * TILE, y = q.y * TILE, r = q.r * TILE;
    g.fillStyle = `rgba(146,176,46,${0.5 * a})`; g.beginPath(); g.ellipse(x, y, r, r * 0.86, 0, 0, 7); g.fill();
    g.fillStyle = `rgba(214,236,120,${0.6 * a})`; for (let i = 0; i < 4; i++) { const k = (time * 0.8 + i * 0.27) % 1; g.beginPath(); g.arc(x + Math.cos(i * 2.2) * r * 0.55, y + Math.sin(i * 2.2) * r * 0.45, 1 + Math.sin(k * 3.1) * 3, 0, 7); g.fill(); }
  }
  for (const c of S.creatures) {
    const bt = c.bt, A = bt && ATAQUES[bt.a];
    if (!A || !A.forma) continue;
    const k = 1 - Math.max(0, bt.t) / A.wind, fs = jefeFormas(c, bt, A), hot = bt.t < 0.18;
    if (playerOn() && fs.some((s) => dentro(A, s, S.player.x, S.player.y))) bt._in = 1;
    g.save(); g.lineWidth = 3;
    const ink = `rgba(228,87,46,${0.6 + 0.35 * k})`, soft = hot ? 'rgba(255,214,140,0.6)' : 'rgba(228,87,46,0.2)', fill = hot ? 'rgba(255,214,140,0.7)' : 'rgba(228,87,46,0.36)';
    for (const s of fs) {
      const x = s.x * TILE, y = s.y * TILE;
      if (A.forma === 'franja') {
        g.save(); g.translate(x, y); g.rotate(s.ang);
        const L = A.len * TILE, w = A.w * TILE;
        g.fillStyle = soft; g.fillRect(0, -w, L, w * 2); g.fillStyle = fill; g.fillRect(0, -w, L * k, w * 2);
        g.strokeStyle = ink; g.strokeRect(0, -w, L, w * 2);
        g.restore();
      } else {
        const R = A.r * TILE, r0 = (A.r0 || 0) * TILE;
        g.fillStyle = soft; g.beginPath(); g.arc(x, y, R, 0, 6.2832); if (r0) { g.moveTo(x + r0, y); g.arc(x, y, r0, 0, 6.2832, true); } g.fill('evenodd');
        g.fillStyle = fill; g.beginPath(); g.arc(x, y, r0 + (R - r0) * k, 0, 6.2832); if (r0) { g.moveTo(x + r0, y); g.arc(x, y, r0, 0, 6.2832, true); } g.fill('evenodd');
        g.strokeStyle = ink; g.beginPath(); g.arc(x, y, R, 0, 7); if (r0) { g.moveTo(x + r0, y); g.arc(x, y, r0, 0, 7); } g.stroke();
        // Lo que cae del cielo, con su sombra
        if (A.sobre) { const h = (1 - k) * (1 - k) * 420 + 4; g.fillStyle = bt.a === 'acido' ? '#a9cf46' : '#7d7468'; g.beginPath(); g.arc(x, y - h, bt.a === 'acido' ? 8 : 13, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.lineWidth = 3; }
      }
    }
    g.restore();
  }
}
// Lo que cambia en el cuerpo del jefe: se agacha antes de pegar, tiembla enojado, se marea. Devuelve false si no hay que dibujarlo
function jefePose(g, c, s) {
  const bt = c.bt, A = bt && ATAQUES[bt.a];
  if (c.hid) {   // solo se ve la tierra que se levanta
    g.fillStyle = '#5b452f'; g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.3, 0, 0, 7); g.fill();
    g.fillStyle = '#7d6041'; for (let i = 0; i < 6; i++) { const q = i * 1.05 + time * 3; g.beginPath(); g.arc(Math.cos(q) * s * 0.3, Math.sin(q) * s * 0.2 - 3, s * 0.09, 0, 7); g.fill(); }
    return false;
  }
  if (c.wake > 0) { const k = Math.max(0, 1 - c.wake / 2.6), q = Math.min(1, k * 1.6); g.scale(0.55 + 0.45 * q, 0.55 + 0.45 * q); g.translate(Math.sin(time * 60) * 2.5 * (1 - q), 0); }
  if (A) { const k = 1 - Math.max(0, bt.t) / A.wind; g.translate(-s * 0.16 * k + Math.sin(time * 70) * 1.6 * k, 0); g.scale(1 - 0.1 * k, 1 + 0.12 * k); }
  if (c.stun > 0) g.rotate(Math.sin(time * 9) * 0.14);
  if (c.ph === 2 && !lowEnd()) g.translate(Math.sin(time * 47) * 0.9, Math.cos(time * 53) * 0.9);
  return true;
}
// Grietas de la coraza y estrellitas de mareo, arriba del cuerpo (ya girado con él)
function jefeMarcas(g, c, s) {
  if (!c.ph) return;
  g.strokeStyle = c.k === 'colossus' ? '#ff8a3c' : '#2a0f16'; g.lineWidth = Math.max(1.4, s * 0.03); g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < c.ph * 3; i++) { const q = i * 2.1 + 0.4, r = s * 0.1; g.moveTo(Math.cos(q) * r, Math.sin(q) * r * 0.8); g.lineTo(Math.cos(q + 0.25) * r * 2, Math.sin(q + 0.25) * r * 1.6); g.lineTo(Math.cos(q - 0.05) * r * 3, Math.sin(q - 0.05) * r * 2.2); }
  g.stroke(); g.lineCap = 'butt';
}
function drawMareo(g, x, y) {
  g.fillStyle = '#f0cf7a'; g.strokeStyle = INK; g.lineWidth = 1;
  for (let i = 0; i < 3; i++) { const q = time * 4 + i * 2.09, px = x + Math.cos(q) * 20, py = y + Math.sin(q) * 6; g.beginPath(); for (let j = 0; j < 8; j++) { const b = j * Math.PI / 4, r = j % 2 ? 2 : 5; j ? g.lineTo(px + Math.cos(b) * r, py + Math.sin(b) * r) : g.moveTo(px + r, py); } g.closePath(); g.fill(); g.stroke(); }
}
// El jefe cayendo: tiembla, se rompe de a poco y estalla
function drawCaida(g, t, dt) {
  const c = JEFE.cae;
  if (!c) return;
  const k = c.t / 2.6, s = CREATURES[c.k].size;
  if ((c.next -= dt) <= 0 && k < 0.75) { c.next = 0.16 - k * 0.12; const q = Math.random() * 6.28, r = Math.random() * s * 0.5; burst((c.x + Math.cos(q) * r) * TILE, (c.y + Math.sin(q) * r) * TILE, 5, 110, { r: 2.4, life: 0.4, col: '255,214,140' }); gibs(c.x + Math.cos(q) * r, c.y + Math.sin(q) * r, CREATURES[c.k].color, 3); kick(0.7); }
  if (k > 0.75 && !c.boom) { c.boom = 1; spawnExplosion(c.x, c.y, 2.2); gibs(c.x, c.y, CREATURES[c.k].color, 34); effects.push({ x: c.x, y: c.y, t: 0, life: 1, kind: 'ring', scale: 4 }); sfx('boom', c.x, c.y); kick(4); }
  if (k > 0.78) return;
  g.save(); g.translate(Math.sin(t * 80) * 3 * k, 0); g.globalAlpha = 1;
  drawCreature(g, { ...c, mv: false, atk: 0, hitT: Math.max(0, Math.sin(k * 40)) * k, _cae: 1 }, t);
  g.restore();
}
// Los trofeos se paran al lado de la Nave, donde no haya nada construido
function drawTrofeos(g, hub) {
  if (!S.trofeos) return;
  let i = -1;
  for (const k in JEFES) {
    i++;
    if (!S.trofeos[k]) continue;
    const tx = hub.x + i, ty = hub.y + 4;
    if (at(tx, ty) || oreAt(tx, ty) || treeAt(tx, ty)) continue;
    const x = tx * TILE + 16, y = ty * TILE + 24;
    g.save(); g.translate(x, y); g.lineWidth = 1.8; g.strokeStyle = INK; g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(3, 1, 12, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#6b4a2a'; g.fillRect(-2, -18, 4, 19); g.strokeRect(-2, -18, 4, 19);
    if (k === 'queen') { g.fillStyle = '#f0c35a'; g.beginPath(); g.moveTo(-10, -16); g.lineTo(-11, -28); g.lineTo(-5, -22); g.lineTo(0, -31); g.lineTo(5, -22); g.lineTo(11, -28); g.lineTo(10, -16); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#8b3f7a'; g.beginPath(); g.arc(0, -20, 2.4, 0, 7); g.fill(); }
    else if (k === 'colossus') { g.fillStyle = '#6f665b'; g.beginPath(); g.moveTo(-9, -17); g.lineTo(-10, -26); g.lineTo(-2, -32); g.lineTo(8, -28); g.lineTo(10, -19); g.lineTo(2, -14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = `rgba(255,138,60,${0.75 + 0.25 * Math.sin(time * 2.4)})`; g.beginPath(); g.arc(0, -23, 4.2, 0, 7); g.fill(); }
    else { g.fillStyle = '#e8dfc8'; for (const a of [-0.5, 0, 0.5]) { g.save(); g.translate(0, -16); g.rotate(a); g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-4, -11, 2, -17); g.quadraticCurveTo(3, -7, 3, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); } }
    g.restore();
  }
}
