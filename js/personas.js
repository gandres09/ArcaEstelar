'use strict';
// =====================================================================
//  Quién es cada lugareño: pasado, rasgos, habilidades, necesidades,
//  ánimo, salud y relaciones. Lo que hacen está en gente.js y lo que
//  les pasa, en historias.js.
// =====================================================================

const JOBS = {
  recolectar: { name: 'Recolección', desc: 'Junta frutos, papas y yuyos', doing: 'Juntando comida' },
  cocinar:    { name: 'Cocina',      desc: 'Cocina lo guardado en una fogata o cocina', doing: 'Cocinando' },
  minar:      { name: 'Minería',     desc: 'Pica el mineral que menos tenés', doing: 'Picando mineral' },
  talar:      { name: 'Leña',        desc: 'Trae madera', doing: 'Cortando leña' },
  avivar:     { name: 'Fuego',       desc: 'Lleva carbón a las máquinas que se apagan', doing: 'Llevando carbón' },
  reparar:    { name: 'Reparación',  desc: 'Arregla los edificios dañados', doing: 'Reparando' },
  curar:      { name: 'Medicina',    desc: 'Atiende heridas y enfermedades con yuyos', doing: 'Atendiendo a alguien' },
  cuidar:     { name: 'Guardia',     desc: 'Recorre la base y les tira a los bichos', doing: 'De guardia' },
  operar:     { name: 'Máquinas',    desc: 'Atiende una máquina para que rinda más', doing: 'Atendiendo una máquina' },
  estudiar:   { name: 'Estudio',     desc: 'Ayuda en el laboratorio con la investigación', doing: 'Estudiando' },
};
const JOB_IDS = Object.keys(JOBS);
const PRIO = ['No', 'A veces', 'Normal', 'Primero'];

const FOLK_NAMES = ['Amaru', 'Yara', 'Tilo', 'Naira', 'Suyai', 'Kuri', 'Anahí', 'Pehuén', 'Inti', 'Maitén', 'Lautaro', 'Ayelén', 'Nahuel', 'Irupé', 'Tabaré', 'Killa',
  'Zapicán', 'Guidaí', 'Arasay', 'Itatí', 'Quimey', 'Aimé', 'Nehuén', 'Sayén', 'Abayubá', 'Mainumby', 'Yaguarí', 'Tacuabé', 'Eluney', 'Rayen', 'Urú', 'Panambí'];

// ani: ánimo de base; work, learn, eat, hurt, risk, social: multiplicadores
const TRAITS = {
  optimista:  { name: 'Buen humor',        desc: 'Ve el lado bueno de todo', ani: 12, no: 'grunon' },
  grunon:     { name: 'Mal humor',         desc: 'Siempre encuentra de qué quejarse', ani: -10, no: 'optimista' },
  trabajador: { name: 'No para nunca',     desc: 'Trabaja un 25 % más rápido', work: 1.25, no: 'vago' },
  vago:       { name: 'Sin apuro',         desc: 'Trabaja más lento, pero nada le quita el sueño', work: 0.78, ani: 6, no: 'trabajador' },
  gloton:     { name: 'Buen diente',       desc: 'Come mucho más y disfruta el doble la comida rica', eat: 1.45, no: 'frugal' },
  frugal:     { name: 'Come poco',         desc: 'Con la mitad le alcanza', eat: 0.6, no: 'gloton' },
  amable:     { name: 'Gran corazón',      desc: 'Hace amistades enseguida', social: 0.3, no: 'peleador' },
  peleador:   { name: 'Mecha corta',       desc: 'Discute seguido, pero pega fuerte', social: -0.25, hit: 1.4, no: 'amable' },
  valiente:   { name: 'Sin miedo',         desc: 'No escapa de los bichos', hit: 1.2, no: 'miedoso' },
  miedoso:    { name: 'Se asusta fácil',   desc: 'Escapa apenas ve un bicho y duerme mal después', no: 'valiente' },
  curioso:    { name: 'Mucha curiosidad',  desc: 'Aprende un 60 % más rápido', learn: 1.6 },
  torpe:      { name: 'Dos manos zurdas',  desc: 'Se lastima bastante seguido', risk: 2.6, no: 'cuidadoso' },
  cuidadoso:  { name: 'Mucho cuidado',     desc: 'Casi nunca tiene accidentes', risk: 0.2, no: 'torpe' },
  solitario:  { name: 'Prefiere la calma', desc: 'La gente cerca le molesta', no: 'sociable' },
  sociable:   { name: 'Le gusta charlar',  desc: 'Necesita compañía y levanta el ánimo del resto', social: 0.12, no: 'solitario' },
  duro:       { name: 'Aguanta todo',      desc: 'Las heridas le hacen la mitad', hurt: 0.5, no: 'enfermizo' },
  enfermizo:  { name: 'Salud delicada',    desc: 'Se enferma más seguido', hurt: 1.2, no: 'duro' },
  nocturno:   { name: 'Vive de noche',     desc: 'Duerme de día y rinde de noche' },
  musica:     { name: 'Hace música',       desc: 'Toca junto al fuego y divierte al resto', ani: 3 },
};
const TRAIT_IDS = Object.keys(TRAITS);

const PASTS = [
  ['Creció entre redes, a orillas del lago grande.', { recolectar: 3, cocinar: 2 }],
  ['Pasó diez inviernos picando en las canteras del norte.', { minar: 5 }],
  ['Cocinaba para toda la aldea en las fiestas.', { cocinar: 5 }],
  ['Aprendió de su abuela qué yuyo cura y cuál no.', { curar: 5, recolectar: 1 }],
  ['Cuidaba el fuego de la aldea y nunca se le apagó.', { avivar: 4, talar: 2 }],
  ['Una noche defendió la aldea sin ayuda de nadie.', { cuidar: 5 }],
  ['Arma y desarma todo lo que encuentra.', { reparar: 3, operar: 3 }],
  ['Guarda pedazos de tu Nave desde el día que cayó.', { reparar: 2, estudiar: 4 }],
  ['Cruzó las montañas a pie, siguiendo una luz en el cielo.', { recolectar: 2, cuidar: 3 }],
  ['Levantó con sus manos la mitad de las chozas de la aldea.', { talar: 4, reparar: 3 }],
  ['Se fue de la aldea por una pelea de la que no habla.', { cuidar: 3, minar: 2 }],
  ['Anota las estrellas en cortezas desde la infancia.', { estudiar: 5 }],
  ['Tenía un puesto de trueque y conoce a todo el mundo.', { cocinar: 2, recolectar: 2, curar: 1 }],
  ['Perdió su casa en la última crecida y empezó de nuevo.', { talar: 2, minar: 2, reparar: 2 }],
];

// Recuerdos: [texto, cuánto pesa en el ánimo, segundos que dura]
const MEM = {
  crudo:      ['Comió algo crudo', -4, 240],
  rico:       ['Comió rico', 5, 300],
  guiso:      ['Comió un guiso de los buenos', 10, 420],
  mesa:       ['Comió en una mesa', 3, 300],
  piso:       ['Durmió sin cama', -12, 420],
  sueno:      ['Durmió bien', 5, 360],
  charla:     ['Tuvo una linda charla', 4, 260],
  tucharla:   ['Charló con vos', 7, 480],
  insulto:    ['Discutió con alguien', -6, 320],
  pelea:      ['Se agarró a golpes', -8, 480],
  pareja:     ['Tiene la cabeza en las nubes', 12, 1200],
  ruptura:    ['Le rompieron el corazón', -18, 1400],
  duelo:      ['Extraña a alguien que ya no está', -16, 1600],
  despedida:  ['Se fue alguien del grupo', -4, 480],
  fiesta:     ['¡Qué fiesta la de la otra noche!', 13, 960],
  susto:      ['Los bichos le dieron un susto', -7, 360],
  defensa:    ['Defendió la base', 6, 480],
  aprendio:   ['Mejoró en lo que hace', 5, 300],
  justo:      ['Le diste la razón', 6, 480],
  injusto:    ['Le pareció injusto lo que decidiste', -8, 600],
  generoso:   ['Ayudaste a quien lo necesitaba', 6, 600],
  egoista:    ['No ayudaste a quien lo necesitaba', -5, 600],
  curado:     ['Alguien cuidó sus heridas', 6, 420],
  estrellas:  ['Vio caer estrellas', 7, 480],
  visita:     ['Jugó un rato con tu mascota', 6, 400],
  promesa:    ['Le negaste algo que te pidió', -7, 480],
  alivio:     ['Se sacó un peso de encima', 14, 480],
  bochas:     ['Ganó un partido de bochas', 4, 300],
  equipo:     ['Le diste algo hecho en tu fábrica', 9, 900],
  viaje:      ['Volvió con historias para contar', 9, 720],
};
const ILLS = {
  herida:    { name: 'Herida', grow: -1 / 900 },
  golpe:     { name: 'Golpe', grow: -1 / 420 },
  quemadura: { name: 'Quemadura', grow: -1 / 800 },
  infeccion: { name: 'Infección', grow: 1 / 900 },
  gripe:     { name: 'Gripe', grow: 1 / 700, turn: 260 },
  hambre:    { name: 'Debilidad por hambre', grow: 0 },
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const tr = (v, key, base = 1) => v.traits.reduce((m, t) => m * (TRAITS[t][key] ?? 1), base);
const trSum = (v, key) => v.traits.reduce((m, t) => m + (TRAITS[t][key] || 0), 0);
const has = (v, t) => v.traits.includes(t);

// Arma una persona entera a partir de su identificador: siempre sale igual
function fillPerson(v) {
  if (v.skill) {
    if (v.skill.operar === undefined) { v.skill.operar = Math.max(1, Math.round((v.skill.reparar + v.skill.estudiar) / 3)); v.prio.operar = 1; }   // gente de antes de este oficio
    return v;
  }
  let s = 7; for (const c of v.id + v.name) s = Math.imul(s, 31) + c.charCodeAt(0) | 0;
  let n = 0; const r = () => hash((s ^ (S.seed & 0xffff)) & 0xfffff, ++n, 91);
  v.age = 18 + Math.floor(r() * 45);
  v.past = Math.floor(r() * PASTS.length);
  v.traits = [];
  while (v.traits.length < (r() < 0.35 ? 3 : 2)) {
    const t = TRAIT_IDS[Math.floor(r() * TRAIT_IDS.length)];
    if (!v.traits.includes(t) && !v.traits.some((o) => TRAITS[o].no === t || TRAITS[t].no === o)) v.traits.push(t);
  }
  v.skill = {}; v.love = {}; v.xp = {};
  for (const j of JOB_IDS) { v.skill[j] = Math.floor(r() * r() * 5); if (r() < 0.24) v.love[j] = r() < 0.3 ? 2 : 1; }
  for (const j in PASTS[v.past][1]) { v.skill[j] += PASTS[v.past][1][j]; v.love[j] = v.love[j] || 1; }
  if (v.plus) { const b = JOB_IDS.slice().sort((a, q) => v.skill[q] - v.skill[a])[0]; v.skill[b] += v.plus; }   // la aldea creció: llegan sabiendo más
  const old = { recolector: 'recolectar', minero: 'minar', fogonero: 'avivar', cocinero: 'cocinar' }[v.job];
  const best = old || JOB_IDS.slice().sort((a, b) => v.skill[b] - v.skill[a])[0];
  if (old) v.skill[old] = Math.max(v.skill[old], 3);
  v.prio = {};
  for (const j of JOB_IDS) v.prio[j] = j === best ? 3 : v.skill[j] >= 3 || j === 'reparar' ? 2 : 1;
  delete v.job; v.task = null;
  v.food = v.food ?? 1; v.rest = 0.9; v.fun = 0.7; v.mem = []; v.ills = []; v.mood = 0.6;
  return v;
}
const bestJob = (v) => JOB_IDS.slice().sort((a, b) => v.prio[b] - v.prio[a] || v.skill[b] - v.skill[a])[0];

// --------------------------- Ánimo ---------------------------

function remember(v, k) {
  v.mem = v.mem.filter((m) => m.k !== k);
  v.mem.push({ k, until: S.playTime + MEM[k][2] });
}
const health = (v) => Math.max(0, 1 - v.ills.reduce((s, i) => s + i.s, 0));

// Todo lo que le pesa o le alegra ahora: [texto, puntos]
function thoughts(v) {
  const l = [], c = folkCache();
  const t = trSum(v, 'ani'); if (t) l.push([TRAITS[v.traits.find((q) => Math.sign(TRAITS[q].ani || 0) === Math.sign(t))].name, t]);
  if (v.food <= 0) l.push(['Se muere de hambre', -30]); else if (v.food < 0.25) l.push(['Tiene hambre', -10]);
  if (v.rest < 0.12) l.push(['No da más del sueño', -14]); else if (v.rest < 0.3) l.push(['Tiene sueño', -5]);
  if (v.fun < 0.15) l.push(['No se divierte nunca', -10]); else if (v.fun > 0.75) l.push(['La pasa bien', 6]);
  if (!v.bed) l.push(['No tiene una cama propia', -12]);
  const sick = 1 - health(v); if (sick > 0.05) l.push([sick > 0.5 ? 'Está muy mal de salud' : 'Le duele', -Math.round(6 + sick * 26)]);
  if (c.flowers) l.push(['Hay flores en la base', Math.min(6, c.flowers * 2)]);
  if (pollution[cellOf(v.x, v.y)] > 25) l.push(['El aire está cargado de humo', -7]);
  const n = S.folk.list.length;
  if (has(v, 'solitario')) { if (n > 3) l.push(['Demasiada gente', -Math.min(10, n)]); } else if (n < 2) l.push([has(v, 'sociable') ? 'No tiene con quién hablar' : 'Extraña la aldea', has(v, 'sociable') ? -10 : -4]);
  const fr = S.folk.list.filter((o) => o !== v && rel(v, o) > 0.45).length, en = S.folk.list.filter((o) => o !== v && rel(v, o) < -0.45).length;
  if (fr) l.push([fr > 1 ? `Tiene ${fr} amistades acá` : 'Tiene una amistad acá', Math.min(9, 3 * fr)]);
  if (en) l.push(['Hay alguien a quien no soporta', -5 * en]);
  if (folkFx().folkMood) l.push(['Confía en vos', Math.round(folkFx().folkMood)]);
  if (townLevel() >= 5) l.push(['Siente orgullo por su pueblo', 6]);
  if (hasKit(v, 'radio')) l.push(['Escucha música mientras trabaja', 4]);
  for (const m of v.mem) { const [txt, w] = MEM[m.k]; l.push([txt, (m.k === 'rico' || m.k === 'guiso') && has(v, 'gloton') ? w * 2 : w]); }
  return l.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
}
const moodTarget = (v) => Math.max(0, Math.min(1, (46 + thoughts(v).reduce((s, t) => s + t[1], 0)) / 100));
const moodWord = (m) => (m > 0.78 ? 'Feliz' : m > 0.55 ? 'Bien' : m > 0.38 ? 'Más o menos' : m > 0.22 ? 'Mal' : 'Al límite');

const workRate = (v, j) => (0.7 + 0.07 * v.skill[j]) * tr(v, 'work') * (v.mood < 0.35 ? 0.75 : v.mood > 0.78 ? 1.15 : 1) * (v.spark > S.playTime ? 2 : 1) * (0.4 + 0.6 * health(v)) * (1 + folkFx().folkWork) * (hasKit(v, 'herram') ? 1.2 : 1) * (townLevel() >= 5 ? 1.1 : 1);
function learn(v, j, secs) {
  if (v.skill[j] >= 15) return;
  v.xp[j] = (v.xp[j] || 0) + secs * [0.7, 1.3, 2][v.love[j] || 0] * tr(v, 'learn') * (1 + folkFx().folkLearn) * (townLevel() >= 4 ? 1.3 : 1);
  if (v.xp[j] < 60 + v.skill[j] * 45) return;
  v.xp[j] = 0; v.skill[j]++;
  remember(v, 'aprendio');
  say(v, pick(['¡Ahora sí me sale!', 'Le agarré la mano.', 'Cada vez mejor.']));
  if (v.skill[j] % 5 === 0) folkLog(`${v.name} llegó a nivel ${v.skill[j]} en ${JOBS[j].name.toLowerCase()}.`);
}

// --------------------------- Salud ---------------------------

function hurtFolk(v, sev, k = 'herida') {
  if (!folkHost()) return;
  const old = v.ills.find((i) => i.k === k && !i.ok);
  sev *= tr(v, 'hurt');
  if (old) old.s += sev; else v.ills.push({ k, s: sev, t: 0 });
  v.hitT = 0.3;
}
function tickIlls(v, dt, resting) {
  for (const i of v.ills) {
    i.t += dt;
    if (i.ok || i.k === 'golpe') i.s -= dt / 420 * (resting ? 2 : 1) * (resting && folkCache().infirmary ? 1.6 : 1);
    else if (ILLS[i.k].turn && i.t > ILLS[i.k].turn) i.s -= dt / 320 * (resting ? 1.6 : 1);
    else i.s += dt * ILLS[i.k].grow * (ILLS[i.k].grow > 0 && resting ? 0.5 : 1);
    if ((i.k === 'herida' || i.k === 'quemadura') && !i.ok && i.t > 90 && Math.random() < dt / 700) { i.k = 'infeccion'; i.t = 0; folkLog(`A ${v.name} se le infectó una herida. Necesita yuyos.`, true); }
  }
  v.ills = v.ills.filter((i) => i.s > 0.005);
}
const untreated = (v) => v.ills.filter((i) => !i.ok && i.k !== 'golpe' && i.k !== 'hambre');
function treat(v, good) {
  for (const i of untreated(v)) { i.ok = true; i.s *= good ? 0.75 : 0.92; }
  remember(v, 'curado');
}

// --------------------------- Relaciones ---------------------------

const relKey = (a, b) => (a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id);
const rel = (a, b) => (S.folk.rel && S.folk.rel[relKey(a, b)]) || 0;
function bond(a, b, d) { const m = S.folk.rel || (S.folk.rel = {}); m[relKey(a, b)] = Math.max(-1, Math.min(1, rel(a, b) + d)); }
function affinity(a, b) {
  let s = 0; for (const c of relKey(a, b)) s = Math.imul(s, 33) + c.charCodeAt(0) | 0;
  return hash(s & 0xfffff, 5, 92) - 0.36 + trSum(a, 'social') + trSum(b, 'social');
}
const relWord = (a, b) => { const r = rel(a, b); return S.folk.pairs && S.folk.pairs[relKey(a, b)] ? 'Pareja' : r > 0.75 ? 'Amistad íntima' : r > 0.45 ? 'Amistad' : r > 0.12 ? 'Se llevan bien' : r > -0.12 ? 'Se conocen' : r > -0.45 ? 'Se llevan mal' : 'No se soportan'; };
const partnerOf = (v) => S.folk.list.find((o) => o !== v && S.folk.pairs && S.folk.pairs[relKey(v, o)]);

const FOLK_CHAT = ['¿Viste la luna anoche?', 'Dicen que va a llover.', 'Mi abuela hacía una mermelada…', '¿Vos creés que hay alguien más allá arriba?', 'Esa máquina hace un ruido raro.', 'Ayer soñé con el lago.', '¿Quién dejó el pico tirado?', 'Me gusta cómo quedó la base.', 'El perro me robó una papa.', '¿Jugamos a las bochas después?', 'Hoy huele a tierra mojada.', 'Contame cómo era tu aldea.', 'Nunca vi tanto hierro junto.', '¿Te conté lo del pez gigante?'];
const RUDE = ['¿Otra vez vos?', 'Ese lugar es mío.', 'Podrías ayudar un poco, ¿no?', 'No me hables ahora.', 'Vos no sabés nada de papas.'];
const say = (v, txt) => { v._say = { txt, t: 3.6 }; };

function chatPair(a, b) {
  const r = affinity(a, b) + rel(a, b) * 0.4 + (a.mood + b.mood - 1.1) * 0.35 + (Math.random() - 0.5) * 0.7;
  a._soc = b._soc = 22 + Math.random() * 30;
  a._talk = b._talk = 3.4;
  a.ang = Math.atan2(wdy(b.y - a.y), wdx(b.x - a.x)); b.ang = a.ang + Math.PI;
  if (r > -0.12) {
    say(a, pick(FOLK_CHAT)); bond(a, b, 0.035 + Math.max(0, r) * 0.045);
    for (const v of [a, b]) { remember(v, 'charla'); v.fun = Math.min(1, v.fun + 0.08); }
    const pairs = S.folk.pairs || (S.folk.pairs = {});
    if (rel(a, b) > 0.8 && affinity(a, b) > 0.3 && !partnerOf(a) && !partnerOf(b) && Math.random() < 0.35) {
      pairs[relKey(a, b)] = 1; remember(a, 'pareja'); remember(b, 'pareja');
      say(b, '¿Y si vivimos bajo el mismo techo?'); folkLog(`${a.name} y ${b.name} ahora son pareja.`, true);
    } else if (rel(a, b) > 0.45 && !(S.folk.told || (S.folk.told = {}))[relKey(a, b)]) { S.folk.told[relKey(a, b)] = 1; folkLog(`${a.name} y ${b.name} hicieron muy buenas migas.`); }
    return;
  }
  say(a, pick(RUDE)); bond(a, b, -0.09);
  remember(a, 'insulto'); remember(b, 'insulto');
  if (partnerOf(a) === b && rel(a, b) < 0.35) { delete S.folk.pairs[relKey(a, b)]; remember(a, 'ruptura'); remember(b, 'ruptura'); folkLog(`${a.name} y ${b.name} se separaron.`, true); }
  if ((has(a, 'peleador') || has(b, 'peleador') || rel(a, b) < -0.6) && !(S.folk.fought > S.playTime) && Math.random() < 0.28) {
    S.folk.fought = S.playTime + 480;   // como mucho una pelea por día en toda la base
    for (const v of [a, b]) { hurtFolk(v, 0.08 + Math.random() * 0.1, 'golpe'); remember(v, 'pelea'); }
    bond(a, b, -0.12); folkLog(`${a.name} y ${b.name} se agarraron a golpes.`, true);
  }
}

// --------------------------- Crisis ---------------------------
// Con el ánimo por el piso, cada tanto alguien explota
const CRISIS = {
  encierro: { txt: 'se encerró en su choza y no quiere ver a nadie', doing: 'No quiere ver a nadie', time: 120 },
  caminata: { txt: 'salió a caminar sin rumbo', doing: 'Camina sin rumbo', time: 100 },
  atracon:  { txt: 'se está comiendo la despensa', doing: 'Come sin parar', time: 50 },
  bronca:   { txt: 'anda buscando pelea', doing: 'Busca pelea', time: 70 },
};
function maybeCrisis(v, dt) {
  if (v.crisis) {
    if (S.playTime < v.crisis.until) return;
    v.crisis = null; v.in = false; remember(v, 'alivio'); folkLog(`${v.name} ya está mejor.`);
    return;
  }
  if (v.mood < 0.24 && Math.random() < dt / (v.mood < 0.1 ? 70 : 200)) {
    const k = pick(has(v, 'gloton') ? ['atracon'] : has(v, 'peleador') ? ['bronca', 'caminata'] : ['encierro', 'caminata', 'atracon', 'bronca']);
    folkDrop(v); v.in = false; v.crisis = { k, until: S.playTime + CRISIS[k].time };
    folkLog(`${v.name} no aguantó más: ${CRISIS[k].txt}.`, true);
  } else if (v.mood > 0.8 && !(v.spark > S.playTime) && Math.random() < dt / 1500) {
    v.spark = S.playTime + 200; say(v, '¡Hoy puedo con todo!'); folkLog(`${v.name} tiene un gran día: trabaja el doble por un rato.`, true);
  }
}
