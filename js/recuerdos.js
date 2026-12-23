'use strict';
// =====================================================================
//  Las grabaciones de la capitana: cinco escenas cortas que cuentan qué
//  pasó con la Esperanza. Salen solas en un momento tranquilo, cada frase
//  espera Continuar y se vuelven a ver desde Misiones.
//  S.recu = { id: 1 }  las que ya se vieron
//  Una nueva es una entrada en RECUERDOS, sus frases en SCENES y, si hace
//  falta, un lugar nuevo en SCENE_ART.
// =====================================================================

const RECUERDOS = {
  fuego:  { name: 'La primera noche tranquila', ok: () => chapterIdx() >= 2 && darkness() > 0.4 },
  caja:   { name: 'Día 4.012', ok: () => (S.trofeos && S.trofeos.queen) || chapterIdx() >= 5 },
  giro:   { name: 'La roca', ok: () => (S.trofeos && S.trofeos.colossus) || chapterIdx() >= 7 },
  luces:  { name: 'Las dos luces', ok: () => S.recu.caja && folkOn() && S.folk.list.length >= 3 && darkness() > 0.4 },
  ultima: { name: 'La última grabación', ok: () => S.recu.giro && allAwake() },
};
Object.assign(SCENES, {
  fuego: [
    ['fogata', 'Es la primera noche tranquila. El fuego cruje y la Nave habla bajito.'],
    ['fogata', '«Teníamos una capitana. Inés Quiroga. Dejó grabaciones para quien despertara primero.»'],
    ['fogata', '«Se perdieron en la caída. Si encontrás alguna, traémela. Extraño su voz.»'],
  ],
  caja: [
    ['fogata', () => (S.trofeos && S.trofeos.queen ? 'Entre los restos de la colmena había una caja de la Esperanza. Todavía graba.' : 'La marea dejó en la orilla una caja de la Esperanza. Todavía graba.')],
    ['puente', '«Día 4.012. En la cubierta seis me preguntan si en el planeta nuevo hay perros.»'],
    ['puente', '«Les dije que sí. No tengo ninguna prueba.»'],
    ['fogata', conPet('{perro} levanta las orejas cuando escucha la voz.', 'La Nave pide escucharla otra vez. Y otra.')],
  ],
  giro: [
    ['fogata', () => (S.trofeos && S.trofeos.colossus ? 'El Coloso tenía clavado un pedazo del casco. Del otro lado había otra grabación.' : 'Un pedazo del casco apareció al pie de una piedra. Del otro lado había otra grabación.')],
    ['puente', '«Vi la roca antes que las computadoras. Si giro, las cápsulas se salvan.»', { alarma: 1 }],
    ['puente', '«El puente queda del lado del golpe.»', { alarma: 1 }],
    ['puente', '«Giro.»', { alarma: 1, roca: 1 }],
    ['planeta', 'Trescientas doce luces, enteras. Ahora sabés por qué.', { sucio: 1, luces: 1 }],
  ],
  luces: [
    ['fogata', 'Alguien de la aldea cuenta la noche en que caíste.', { gente: 1 }],
    ['fogata', '«Bajaron dos luces. Una grande, que hizo temblar los platos. Y una chiquita, mucho después.»', { gente: 1 }],
    ['fogata', '«La chiquita no cayó. Dio una vuelta entera, como quien mira que todo esté en orden, y se apagó.»', { gente: 1 }],
  ],
  ultima: [
    ['luz', 'La Nave guardaba una sola grabación. Dice que esperó hasta que bajara la última cápsula.'],
    ['puente', '«A quien esté escuchando: si llegaron los trescientos doce, la Nave ya puede dejar de contar.»', { alba: 1 }],
    ['puente', '«Y vos también. Descansá un rato. Buscate un lugar con sol.»', { alba: 1 }],
    ['luz', conPet('{perro} se acuesta al lado del parlante hasta que se termina.', 'El parlante hace un ruidito y queda en silencio. Es un buen silencio.')],
  ],
});
// Fuego y bultos alrededor, con la Nave atrás
SCENE_ART.fogata = (g, t, o) => {
  const [gy, z] = sceneGround();
  g.fillStyle = '#111c24'; g.fillRect(0, 0, cw, ch);
  sceneStars(g, t, 0.55);
  g.fillStyle = '#1a2a2e'; for (let i = 0; i < 13; i++) { g.beginPath(); g.arc((i + 0.5) / 13 * cw, gy, 16 + (i * 13) % 20, Math.PI, 0); g.fill(); }
  g.fillStyle = '#22363a'; g.fillRect(0, gy, cw, ch); g.fillStyle = '#2a4242'; g.fillRect(0, gy + 26, cw, ch);
  g.save(); g.scale(z, z);
  const w = cw / z, base = gy / z, fx = w / 2, fy = base + 40, fl = 1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.03;
  g.save(); g.translate(w * 0.2, base - 4); g.rotate(-0.1); drawShipHull(g); g.restore();
  for (const [r, a] of [[128, 0.1], [84, 0.13], [46, 0.18]]) { g.fillStyle = `rgba(255,170,90,${a})`; g.beginPath(); g.ellipse(fx, fy, r * fl, r * 0.42 * fl, 0, 0, 7); g.fill(); }
  const n = o.gente ? 6 : 0;
  for (let i = 0; i < n; i++) { const a = -0.35 - (i + 0.5) / n * 2.44, x = fx + Math.cos(a) * 78, y = fy + Math.sin(a) * 24; drawLocal(g, { ang: Math.atan2(fy - y, fx - x), look: i * 9 + 4 }, x, y); }
  g.lineWidth = 1.6; g.strokeStyle = INK; g.fillStyle = '#6b4a2a';
  for (const a of [0.35, -0.35]) { g.save(); g.translate(fx, fy); g.rotate(a); g.fillRect(-15, -3, 30, 6); g.strokeRect(-15, -3, 30, 6); g.restore(); }
  for (const [c, k, h] of [['#e4572e', 1, 30], ['#ffa050', 0.68, 22], ['#fff0c0', 0.36, 13]]) {
    const q = h * fl + Math.sin(t * 13 + k * 9) * 2.4, s = Math.sin(t * 7 + k * 4) * 3;
    g.fillStyle = c; g.beginPath(); g.moveTo(fx - 11 * k, fy); g.quadraticCurveTo(fx - 12 * k, fy - q * 0.5, fx + s, fy - q); g.quadraticCurveTo(fx + 12 * k, fy - q * 0.45, fx + 11 * k, fy); g.closePath(); g.fill();
  }
  for (let i = 0; i < 9; i++) { const q = (t * 0.35 + i / 9) % 1; g.fillStyle = `rgba(255,180,90,${1 - q})`; g.fillRect(fx + Math.sin(i * 7 + t) * (6 + q * 16), fy - 14 - q * 74, 1.8, 1.8); }
  scenePlayer(g, fx - 62, fy + 6, 0);
  g.restore();
};
// El puente de mando: la capitana de espaldas, frente a la ventana
SCENE_ART.puente = (g, t, o, lt) => {
  const fl = INTRO.scene.floor, u = Math.min(cw, fl * 1.5), x = cw / 2, wy = fl * 0.08, wh = fl * 0.62, ww = Math.min(cw * 0.86, u * 1.05);
  const jolt = o.roca && OPT.temblor ? Math.max(0, lt - 0.9) * 2.2 : 0;
  g.save(); g.translate((Math.random() - 0.5) * Math.min(9, jolt), (Math.random() - 0.5) * Math.min(9, jolt));
  g.fillStyle = '#1a2528'; g.fillRect(-20, -20, cw + 40, ch + 40);
  g.save(); g.beginPath(); g.moveTo(x - ww / 2, wy + wh); g.lineTo(x - ww * 0.42, wy); g.lineTo(x + ww * 0.42, wy); g.lineTo(x + ww / 2, wy + wh); g.closePath(); g.clip();
  g.fillStyle = '#0b1216'; g.fillRect(0, 0, cw, ch);
  if (o.roca) { g.translate(x, wy + wh / 2); g.rotate(-Math.min(0.5, lt * 0.12)); g.translate(-x, -wy - wh / 2); }
  sceneStars(g, t * (o.alarma ? 1 : 4));
  const R = wh * 0.95;
  if (!o.alarma) { g.fillStyle = '#2f6f78'; g.beginPath(); g.arc(x + ww * 0.3, wy + wh * 1.15, R * 0.6, 0, 7); g.fill(); g.fillStyle = o.alba ? '#ffd68c' : '#4c8a4a'; if (o.alba) { g.lineWidth = 4; g.strokeStyle = '#ffd68c'; g.beginPath(); g.arc(x + ww * 0.3, wy + wh * 1.15, R * 0.6, -2.6, -1.1); g.stroke(); } else { g.beginPath(); g.ellipse(x + ww * 0.24, wy + wh * 0.82, R * 0.24, R * 0.1, 0.2, 0, 7); g.fill(); } }
  else {
    const k = o.roca ? 0.62 + lt * 0.12 : 0.26 + Math.min(0.3, t * 0.035), rr = wh * k * 0.62, rx = x - ww * (o.roca ? 0.16 + lt * 0.05 : 0.14), ry = wy + wh * 0.4;
    g.save(); g.translate(rx, ry); g.rotate(t * 0.22);
    g.fillStyle = '#6f665b'; g.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, q = rr * (0.82 + ((i * 37) % 9) / 30); i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill();
    g.fillStyle = '#544c43'; for (const [a, b, c] of [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.26], [0.1, -0.45, 0.13]]) { g.beginPath(); g.arc(a * rr, b * rr, c * rr, 0, 7); g.fill(); }
    g.restore();
  }
  g.restore();
  g.strokeStyle = '#4a565a'; g.lineWidth = Math.max(5, u * 0.014); g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - ww / 2, wy + wh); g.lineTo(x - ww * 0.42, wy); g.lineTo(x + ww * 0.42, wy); g.lineTo(x + ww / 2, wy + wh); g.closePath(); g.moveTo(x - ww * 0.17, wy); g.lineTo(x - ww * 0.2, wy + wh); g.moveTo(x + ww * 0.17, wy); g.lineTo(x + ww * 0.2, wy + wh); g.stroke();
  // Tablero
  const by = wy + wh, bh = fl * 0.2;
  g.fillStyle = '#2b393d'; g.beginPath(); g.moveTo(x - ww * 0.56, by + bh); g.lineTo(x - ww * 0.5, by - 4); g.lineTo(x + ww * 0.5, by - 4); g.lineTo(x + ww * 0.56, by + bh); g.closePath(); g.fill();
  g.fillStyle = '#1a2528'; g.fillRect(-20, by + bh, cw + 40, ch);
  for (let i = 0; i < 26; i++) { const on = Math.sin(t * (1 + i % 4) + i * 2.3) > -0.2, px = x - ww * 0.45 + (i % 13) / 12 * ww * 0.9, py = by + bh * (i < 13 ? 0.25 : 0.55); g.fillStyle = o.alarma ? (on ? '#e4572e' : '#5a2a20') : on ? (i % 3 ? '#7fb8c4' : '#ffd68c') : '#3a4a4e'; g.fillRect(px - 4, py - 2.5, 8, 5); }
  // La capitana
  const s = fl * 0.0042;
  g.save(); g.translate(x + ww * 0.02, by + bh * 0.95); g.scale(s, s); if (o.roca) g.rotate(-0.12); g.lineWidth = 2; g.strokeStyle = INK;
  g.fillStyle = '#27404a'; g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(-33, -56, -15, -66); g.lineTo(15, -66); g.quadraticCurveTo(33, -56, 30, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e4572e'; g.fillRect(-26, -57, 11, 5); g.fillRect(15, -57, 11, 5);
  g.fillStyle = '#b98362'; g.fillRect(-6, -74, 12, 10);
  g.fillStyle = '#3a2a24'; g.beginPath(); g.arc(0, -85, 15, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(0, -100, 7, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#27404a'; g.beginPath(); g.moveTo(-28, -46); g.lineTo(-48, -18); g.lineTo(-40, -10); g.lineTo(-22, -30); g.closePath(); g.moveTo(28, -46); g.lineTo(48, -18); g.lineTo(40, -10); g.lineTo(22, -30); g.closePath(); g.fill(); g.stroke();
  g.restore();
  if (o.alarma) { g.fillStyle = `rgba(228,87,46,${0.1 + 0.1 * Math.sin(t * 6)})`; g.fillRect(-20, -20, cw + 40, ch + 40); }
  if (o.alba) { g.fillStyle = 'rgba(255,214,140,0.1)'; g.fillRect(-20, -20, cw + 40, ch + 40); }
  g.restore();
  if (o.roca && lt > 3.4) { g.fillStyle = `rgba(255,244,220,${Math.min(1, (lt - 3.4) * 2.5)})`; g.fillRect(0, 0, cw, ch); }
};

// Busca un momento tranquilo: sin pelea, sin carteles y sin nada abierto. Entre una y otra pasan al menos cuatro minutos
let recuT = 60;
function recuTick(dt) {
  recuT -= dt;
  if (recuT > 0 || !S.player || S.desafio) return;
  recuT = 3;
  if (NET.on || SERVER.on || INTRO.on || TITLE.on || offEarth() || bannerOn || bannerQueue.length || radio.on || radio.queue.length || anyModalOpen() || !$('inspector').hidden || launchAnim || S.player.vehicle || S.player.path || S.player.mine) return;
  if (S.playTime - MUS.fightT < 20 || MUS.danger > 0.1 || LANDING.on || (S.surp && S.surp.cur && S.surp.cur.st)) return;
  if (!S.recu) S.recu = {};
  const id = Object.keys(RECUERDOS).find((k) => !S.recu[k] && RECUERDOS[k].ok());
  if (!id) return;
  recuT = 240; S.recu[id] = 1;
  playScene(id);
}
const recuerdosHtml = () => (S.recu && Object.keys(S.recu).length ? `<div class="hallazgos"><h2>Grabaciones de la capitana</h2>${Object.keys(RECUERDOS).map((k) => (S.recu[k] ? `<p class="small"><b>${RECUERDOS[k].name}.</b> <button type="button" class="small-btn" data-verfin="${k}">Ver de nuevo</button></p>` : '<p class="small muted">Falta encontrar una.</p>')).join('')}</div>` : '');
