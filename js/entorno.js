'use strict';
// =====================================================================
//  Cómo suena cada lugar: agua cerca de la orilla, hojas en el bosque,
//  fuego, pájaros (menos donde hay humo), ranas, búhos, lluvia sobre la
//  chapa, el casco en la Luna y la lava en Vulcano.
//  Una vez por segundo se mira qué hay alrededor (LUGAR) y las capas suben
//  y bajan de a poco. Es solo sonido: no cambia la partida ni se guarda.
// =====================================================================

const LUGAR = { t: -9, seed: '', agua: 0, aguaPan: 0, bosque: 0, lava: 0, lavaPan: 0, humo: 0, fuego: 0, fuegoPan: 0, gente: 0, casa: false };
const PROX = { ave: 0, rana: 0, buho: 0, aullido: 0, chispa: 0, chapa: 0, burbuja: 0, aire: 0, radio: 0, latido: 0 };

function buildPlace(c) {
  const layer = (type, freq, q) => {
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = audio.noise; src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    src.connect(f); f.connect(g);
    let p = null;
    if (c.createStereoPanner) { p = c.createStereoPanner(); g.connect(p); p.connect(audio.ambGain); } else g.connect(audio.ambGain);
    src.start(0, Math.random());
    return { f, g, p };
  };
  audio.amb.sea = layer('bandpass', 520, 0.6);
  audio.amb.leaves = layer('bandpass', 3600, 0.5);
  audio.amb.lava = layer('lowpass', 110, 0.8);
  for (const k in PROX) PROX[k] = c.currentTime + 1 + Math.random() * 4;
}

function lookAround() {
  const L = LUGAR, earth = surfaceIsEarth();
  const cx = Math.floor(playerOn() && followCam ? S.player.x : view.x / TILE), cy = Math.floor(playerOn() && followCam ? S.player.y : view.y / TILE);
  let water = 0, wx = 0, lava = 0, lx = 0, trees = 0, n = 0;
  if (S.surface !== 'moon') for (let dy = -9; dy <= 9; dy += 3) for (let dx = -12; dx <= 12; dx += 3) {
    const x = wrapX(cx + dx), y = wrapY(cy + dy), k = 1 / (1 + Math.hypot(dx, dy) * 0.18);
    n++;
    if (earth && isWaterT(x, y)) { water += k; wx += k * dx; } else if (S.surface === 'vulcan' && oreAt(x, y) === 'lava') { lava += k; lx += k * dx; } else if (earth && treeAt(x, y)) trees++;
  }
  L.agua = Math.min(1, water / 7); L.aguaPan = water ? Math.max(-0.7, Math.min(0.7, wx / water / 9)) : 0;
  L.lava = Math.min(1, lava / 7); L.lavaPan = lava ? Math.max(-0.7, Math.min(0.7, lx / lava / 9)) : 0;
  L.bosque = Math.min(1, trees / Math.max(1, n) * 3.2);
  L.humo = Math.min(1, (pollution[cellOf(cx, cy)] || 0) / 30);
  const hub = shipCenter(), hx = wdx(hub.x - cx), hd = Math.hypot(hx, wdy(hub.y - cy));
  L.casa = hd < 14;
  L.fuego = hd < 14 ? fireLeft() * (1 - hd / 14) : 0; L.fuegoPan = Math.max(-0.7, Math.min(0.7, hx / 10));
  L.gente = earth && S.folk ? S.folk.list.reduce((a, v) => a + (v.x !== undefined && wdist(v.x, v.y, cx, cy) < 13 ? 1 : 0), 0) : 0;
}

// Un sonido suelto del lugar, con su lado
function placeOut(pan) {
  const c = audio.ctx;
  if (!c.createStereoPanner) return audio.ambGain;
  const p = c.createStereoPanner(); p.pan.value = pan; p.connect(audio.ambGain);
  return p;
}
const lado = () => Math.random() * 1.5 - 0.75;
// Llama a fn cada tanto (de a a b segundos)
function cadaTanto(k, t, a, b, fn, pan = lado()) {
  if (t < PROX[k]) return;
  PROX[k] = t + a + Math.random() * (b - a);
  audio.out = placeOut(pan); fn(); audio.out = audio.sfxGain;
}

// Pájaros: tres cantos distintos
function ave() {
  const b = 2100 + Math.random() * 1700, k = Math.random();
  if (k < 0.5) { const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(b * vary(0.08), 0.09, { vol: 0.02, slide: 1.25, at: i * 0.13, attack: 0.015 }); }
  else if (k < 0.8) { for (let i = 0; i < 7; i++) tone(b * (1.3 - i * 0.03), 0.045, { vol: 0.013, slide: 0.86, at: i * 0.062, attack: 0.01 }); }
  else { tone(b * 0.62, 0.24, { vol: 0.02, slide: 1.04, attack: 0.04 }); tone(b * 0.5, 0.36, { vol: 0.02, slide: 0.97, at: 0.3, attack: 0.05 }); }
}
function grillo() { const f = 4100 + Math.random() * 500; for (let i = 0; i < 4; i++) tone(f, 0.035, { vol: 0.009, at: i * 0.055, attack: 0.006 }); }

function updatePlace(t, active) {
  const L = LUGAR, A = audio.amb, soft = (p, v, k = 0.6) => p.setTargetAtTime(v, t, k);
  if (Math.abs(t - L.t) > 1 || L.seed !== S.seed + (S.surface || '')) { L.t = t; L.seed = S.seed + (S.surface || ''); lookAround(); }
  const earth = surfaceIsEarth(), moon = S.surface === 'moon', w = weatherNow(), storm = w.kind === 'storm' ? w.k : 0, wet = w.kind === 'rain' ? w.k : storm, dark = darkness();
  const near = Math.min(1, view.zoom), quiet = TITLE.on ? 0.6 : INTRO.on && INTRO.t < INTRO_WAKE ? 0 : 1;   // en el espacio no se oye el campo
  soft(A.hum.g.gain, Math.min(0.06, active * 0.002) * near * quiet);
  soft(A.motor.g.gain, Math.min(0.013, active * 0.0004) * near * quiet);
  const gust = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1);
  soft(A.wind.g.gain, moon ? 0 : (0.012 + 0.022 * gust + 0.022 * storm) * (S.surface === 'vulcan' ? 1.8 : 1) * quiet, 1);
  soft(A.wind.f.frequency, 300 + 350 * gust, 1);
  soft(A.rain.g.gain, earth ? wet * (storm ? 0.04 : 0.028) * quiet : 0, 0.8);
  // El agua va y viene como las olas; las hojas, con las ráfagas
  const ola = 0.55 + 0.45 * Math.sin(t * 0.72) * Math.sin(t * 0.19 + 2);
  soft(A.sea.g.gain, L.agua * (0.03 + 0.075 * ola) * near * quiet, 0.5); soft(A.sea.f.frequency, 380 + 420 * ola, 0.5);
  soft(A.leaves.g.gain, L.bosque * (0.004 + 0.03 * gust * gust + 0.012 * storm) * near * quiet, 0.9);
  soft(A.lava.g.gain, S.surface === 'vulcan' ? (0.07 + 0.22 * L.lava) * quiet : 0, 0.8);
  if (A.sea.p) { soft(A.sea.p.pan, L.aguaPan); soft(A.lava.p.pan, L.lavaPan); }
  muffle(t, moon);
  if (!quiet || quieto()) return;
  if (earth) {
    // Con humo se van los pájaros; con el aire limpio vuelven y cantan más
    if (wet < 0.3 && dark < 0.25 && L.humo < 0.8) { const k = 1 + L.humo * 5 - Math.min(0.6, L.bosque * 0.4 + bloomLevel() * 0.15); cadaTanto('ave', t, 2.5 * k, 9 * k, ave); }
    if (wet < 0.3 && dark > 0.4) cadaTanto('ave', t, 0.6, 2.2, grillo);
    if (dark > 0.4 && L.agua > 0.15) cadaTanto('rana', t, 1.5, 6, () => { const f = 190 * vary(0.2); for (let i = 0; i < 2 + Math.random() * 2; i++) tone(f, 0.1, { type: 'square', vol: 0.012, slide: 1.35, at: i * 0.17, attack: 0.02 }); }, L.aguaPan);
    if (dark > 0.6 && L.bosque > 0.25 && wet < 0.3) cadaTanto('buho', t, 14, 45, () => { tone(392, 0.3, { vol: 0.03, slide: 0.94, attack: 0.06 }); tone(392, 0.16, { vol: 0.024, at: 0.55, attack: 0.04 }); tone(370, 0.5, { vol: 0.03, slide: 0.92, at: 0.78, attack: 0.08 }); });
    if (dark > 0.7 && !S.peaceful && !L.casa) cadaTanto('aullido', t, 35, 90, () => { tone(210, 2.2, { type: 'triangle', vol: 0.02, slide: 1.5, attack: 0.7 }); tone(214, 2.4, { type: 'triangle', vol: 0.012, slide: 1.45, attack: 0.9, at: 0.15 }); });
    if (L.fuego > 0.05) cadaTanto('chispa', t, 0.05, 0.4, () => noise(0.03 + Math.random() * 0.04, { vol: 0.09 * L.fuego * Math.random() + 0.01, freq: 1200 + Math.random() * 2600, q: 1.5 }), L.fuegoPan);
    if (wet > 0.3 && (L.casa || active > 4)) cadaTanto('chapa', t, 0.05, 0.28, () => { const f = 1300 + Math.random() * 2200; tone(f, 0.05, { type: 'triangle', vol: 0.006 * wet }); noise(0.02, { vol: 0.03 * wet, freq: f, q: 2 }); });
  } else if (moon) {
    // Adentro del casco: tu respiración y, cada tanto, la radio
    if (playerOn()) cadaTanto('aire', t, 4.2, 5, () => { noise(1.1, { vol: 0.05, freq: 900, q: 0.9, slide: 1.5 }); noise(1.6, { vol: 0.06, freq: 620, q: 0.8, slide: 0.6, at: 1.6 }); }, 0);
    cadaTanto('radio', t, 18, 50, () => { noise(0.25, { vol: 0.03, freq: 2100, q: 3 }); tone(1245, 0.09, { vol: 0.022, at: 0.28 }); tone(1245, 0.09, { vol: 0.016, at: 0.46 }); });
  } else if (S.surface === 'vulcan') {
    if (L.lava > 0.05) cadaTanto('burbuja', t, 0.25, 1.6, () => { const f = 70 + Math.random() * 90; tone(f, 0.16, { vol: 0.12 * L.lava + 0.02, slide: 2.1, attack: 0.02 }); if (Math.random() < 0.3) noise(0.5, { vol: 0.03, freq: 2400, q: 0.5, at: 0.12, slide: 0.6 }); }, L.lavaPan);
    cadaTanto('radio', t, 25, 70, () => { noise(3.4, { vol: 0.22, freq: 85, type: 'lowpass', slide: 0.5 }); tone(38, 3, { vol: 0.12, slide: 0.8, attack: 0.5 }); });
  }
}
const quieto = () => TITLE.on || INTRO.on;

// Con poca vida el mundo se oye lejos y se siente el corazón; en la Luna, todo suena a través del casco
function muffle(t, moon) {
  const p = playerOn() && !quieto() ? S.player : null, k = p ? p.hp / playerStats(p).maxHp : 1, low = p && k < 0.28;
  const corte = (f, v) => { if (f._v === v) return; f._v = v; f.frequency.setTargetAtTime(v, t, 0.4); };
  corte(audio.tone, low ? 900 + Math.round(k * 20) * 250 : 20000);
  corte(audio.sfxTone, moon && !quieto() ? 1500 : 20000);
  if (low) cadaTanto('latido', t, 0.62 + k, 0.66 + k, () => { tone(58, 0.16, { vol: 0.3, slide: 0.7 }); tone(52, 0.2, { vol: 0.2, slide: 0.7, at: 0.2 }); }, 0);
}
