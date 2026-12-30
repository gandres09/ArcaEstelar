'use strict';
// =====================================================================
//  Árbol de habilidades: un mapa de estrellas con más de 500 lugares.
//  Se arranca del centro y solo se puede aprender una estrella pegada a
//  otra que ya tengas. S.player.tree = [ids aprendidos]
//  Anillos, de adentro hacia afuera:
//    SKY (6 constelaciones), camino «a», MID (12), camino «b», FAR (20), VEC (5, de la gente).
//  Las chicas dan poco (SMALL); las notables, algo más; las maestras cambian
//  la forma de jugar y casi siempre tienen algo en contra.
// =====================================================================

const POINTS_LEVEL = 3, POINTS_CHAPTER = 4;

// Lo que puede dar una estrella: [texto, formato, cuánto da una estrella chica].
// pct = porcentaje, n = número, si = regla especial (el texto entero, y si es buena)
const FX = {
  dmg: ['daño', 'pct', 0.012], melee: ['daño cuerpo a cuerpo', 'pct', 0.02], ranged: ['daño a distancia', 'pct', 0.02], spd: ['velocidad de ataque', 'pct', 0.01],
  w_sword: ['daño con espada', 'pct', 0.025], w_hammer: ['daño con martillo', 'pct', 0.025], w_pistol: ['daño con pistola', 'pct', 0.025], w_rifle: ['daño con rifle', 'pct', 0.025], w_flamer: ['daño con lanzallamas', 'pct', 0.025], w_fists: ['daño con las manos', 'pct', 0.4],
  crit: ['probabilidad de golpe crítico', 'pct', 0.008], critx: ['daño de los críticos', 'pct', 0.03], double: ['probabilidad de golpe doble', 'pct', 0.008], cleave: ['probabilidad de pegarles a todos los que estén cerca', 'pct', 0.04],
  area: ['radio de los golpes en área', 'pct', 0.04], range: ['alcance de las armas a distancia', 'n', 0.2], ammo: ['probabilidad de no gastar munición', 'pct', 0.03],
  low: ['daño cuando te queda menos de la mitad de la vida', 'pct', 0.03], full: ['daño cuando tenés la vida casi llena', 'pct', 0.02], night: ['daño de noche', 'pct', 0.03], boss: ['daño a jefes y nidos', 'pct', 0.03],
  boom: ['daño de granadas y cohetes', 'pct', 0.05], botDmg: ['daño de tus robots de combate', 'pct', 0.06],
  hp: ['vida', 'n', 6], hpp: ['vida máxima', 'pct', 0.01], arm: ['armadura', 'n', 2], armp: ['armadura', 'pct', 0.02], still: ['armadura cuando estás quieto', 'pct', 0.04],
  dodge: ['probabilidad de esquivar', 'pct', 0.006], block: ['probabilidad de frenar medio golpe', 'pct', 0.012], thorns: ['del golpe recibido devuelto al enemigo', 'pct', 0.06],
  regen: ['velocidad de recuperación', 'pct', 0.08], calm: ['segundos menos para empezar a recuperarte', 'n', 0.2], leech: ['robo de vida', 'pct', 0.002], kill: ['vida al derrotar a un enemigo', 'n', 1],
  move: ['velocidad al correr', 'pct', 0.01], see: ['casillas descubiertas alrededor', 'n', 1], veh: ['velocidad de los vehículos', 'pct', 0.03], fuel: ['ahorro de combustible en los vehículos', 'pct', 0.04],
  luck: ['suerte con el botín', 'pct', 0.04], xp: ['experiencia', 'pct', 0.02],
  mine: ['velocidad para extraer y talar', 'pct', 0.05], yield: ['probabilidad de extraer el doble', 'pct', 0.02], craft: ['velocidad para fabricar a mano', 'pct', 0.06], extra: ['probabilidad de fabricar una pieza de más', 'pct', 0.01],
  reach: ['alcance para construir', 'n', 0.5], forge: ['descuento en la Armería', 'pct', 0.015],
  petDmg: ['daño de tu mascota', 'pct', 0.04], petSpd: ['velocidad de mordida', 'pct', 0.025], petXp: ['experiencia de tu mascota', 'pct', 0.08], petHeal: ['vida para vos por cada mordida', 'pct', 0.002],
  oper: ['ayuda de tu gente a las máquinas que atiende', 'pct', 0.03], folkWork: ['velocidad de trabajo de tu gente', 'pct', 0.012], folkMood: ['puntos de ánimo para tu gente', 'n', 1], folkFood: ['comida que ahorra tu gente', 'pct', 0.02], folkHit: ['daño de tu gente a los bichos', 'pct', 0.05], folkLearn: ['velocidad con la que aprende tu gente', 'pct', 0.04],
  pedido: ['recompensa por los pedidos de la aldea', 'pct', 0.04], lab: ['velocidad de los laboratorios', 'pct', 0.008],
  noRegen: ['Ya no recuperás vida solo con descansar.', 'si', 0], noCrit: ['Tus golpes nunca son críticos.', 'si', 0], noDodge: ['No podés esquivar.', 'si', 0],
  exec: ['Los enemigos comunes con menos del 15 % de su vida caen de un golpe.', 'si', 1], last: ['Una vez cada 2 minutos, un golpe mortal te deja con 1 de vida y 2 segundos a salvo.', 'si', 1],
};

// Constelaciones del centro. Cada figura mira hacia afuera: y = distancia desde su base.
// n: { número: [x, y, tamaño, nombre, efectos] }; tamaño 1 chica, 2 notable, 3 maestra.
// Las chicas solo dicen qué dan ('melee hp'). e: líneas
const SKY = [
  { id: 'g', name: 'La Espada', icon: 'espadas', road: ['melee', 'hp'],
    n: {
      1: [0, 0, 1, '', 'melee'], 2: [0, 1.3, 1, '', 'melee'], 3: [0, 2.6, 1, '', 'melee hp'], 4: [-1.4, 2.6, 1, '', 'spd'], 5: [1.4, 2.6, 1, '', 'melee'],
      6: [-0.65, 4.1, 1, '', 'melee'], 7: [0.65, 4.1, 1, '', 'spd'], 8: [-0.65, 5.6, 1, '', 'leech'], 9: [0.65, 5.6, 1, '', 'crit'],
      10: [-2.6, 3.4, 2, 'Torbellino', { spd: 0.03, move: 0.02 }], 11: [2.6, 3.4, 2, 'Verdugo', { melee: 0.07, crit: 0.013 }],
      12: [0, 7.2, 3, 'Sangre caliente', { leech: 0.06, melee: 0.1, noRegen: 1 }],
    },
    e: '1-2 2-3 3-4 3-5 4-10 5-11 3-6 3-7 6-8 7-9 8-12 9-12' },
  { id: 's', name: 'El Escudo', icon: 'escudo', road: ['arm', 'hp'],
    n: {
      1: [0, 0, 1, '', 'hp'], 2: [-1.5, 1.3, 1, '', 'arm'], 3: [1.5, 1.3, 1, '', 'hp'], 4: [-2.2, 2.9, 1, '', 'arm'], 5: [2.2, 2.9, 1, '', 'regen'],
      6: [-2, 4.6, 1, '', 'armp'], 7: [2, 4.6, 1, '', 'hpp'], 8: [0, 5.2, 2, 'Curtido', { hpp: 0.04, armp: 0.05 }], 9: [0, 1.8, 1, '', 'dodge'], 10: [0, 3.5, 2, 'Segundo aire', { regen: 0.3, hp: 10 }],
      11: [0, 7, 3, 'Muralla', { armp: 0.5, hpp: 0.15, move: -0.15 }],
    },
    e: '1-2 1-3 2-4 3-5 4-6 5-7 6-8 7-8 1-9 9-10 10-8 8-11' },
  { id: 'i', name: 'La Tuerca', icon: 'llave', road: ['mine oper', 'craft folkWork'],
    n: {
      1: [0, 0, 1, '', 'craft'], 2: [0, 1.4, 1, '', 'mine'], 3: [-1.7, 2.4, 1, '', 'mine'], 4: [1.7, 2.4, 1, '', 'craft'], 5: [-1.7, 4.3, 1, '', 'yield'], 6: [1.7, 4.3, 1, '', 'extra'], 7: [0, 5.3, 1, '', 'reach'],
      8: [-2.9, 3.35, 2, 'Minero de alma', { mine: 0.2, yield: 0.05 }], 9: [2.9, 3.35, 2, 'Taller propio', { craft: 0.25, extra: 0.03 }], 10: [0, 3.4, 2, 'Grúa', { reach: 2 }],
      11: [0, 7, 3, 'Manos de relojero', { craft: 1, extra: 0.12, dmg: -0.2 }],
    },
    e: '1-2 2-3 2-4 3-5 4-6 5-7 6-7 3-8 5-8 4-9 6-9 2-10 7-11' },
  { id: 'e', name: 'La Brújula', icon: 'brujula', road: ['move', 'xp'],
    n: {
      1: [0, 0, 1, '', 'move'], 2: [0, 1.4, 1, '', 'see'], 3: [-1.4, 2.1, 1, '', 'xp'], 4: [1.4, 2.1, 1, '', 'move'], 7: [-1.4, 5, 1, '', 'luck'], 8: [1.4, 5, 1, '', 'move'], 9: [0, 5.6, 1, '', 'dodge'],
      5: [-2.5, 3.6, 2, 'Aprendiz veloz', { xp: 0.08 }], 6: [2.5, 3.6, 2, 'Piloto', { veh: 0.08, move: 0.02 }], 10: [0, 3.6, 2, 'Rastreador', { luck: 0.12, see: 3 }],
      11: [0, 7.2, 3, 'Viento solar', { move: 0.18, dodge: 0.1, armp: -0.4 }],
    },
    e: '1-2 2-3 2-4 3-5 4-6 5-7 6-8 7-9 8-9 2-10 10-9 9-11' },
  { id: 'd', name: 'La Huella', icon: 'huella', road: ['petDmg', 'regen'],
    n: {
      1: [0, 0, 1, '', 'petXp'], 2: [-1.3, 1.3, 1, '', 'petDmg'], 3: [1.3, 1.3, 1, '', 'petSpd'], 5: [-2.7, 3, 1, '', 'petDmg'], 6: [-1, 4.3, 1, '', 'petSpd'], 7: [1, 4.3, 1, '', 'petXp'], 8: [2.7, 3, 1, '', 'hp'],
      4: [0, 2.5, 2, 'Compinches', { petDmg: 0.1, dmg: 0.019 }], 9: [-2.8, 4.7, 2, 'Alfa', { petDmg: 0.16 }], 10: [2.8, 4.7, 2, 'Lamida', { petHeal: 0.006 }],
      11: [0, 6.6, 3, 'Un solo corazón', { petDmg: 1, petHeal: 0.01, dmg: -0.25 }],
    },
    e: '1-2 1-3 2-4 3-4 2-5 4-6 4-7 3-8 5-9 8-10 6-11 7-11' },
  { id: 't', name: 'El Arco', icon: 'mira', road: ['ranged', 'spd'],
    n: {
      1: [0, 0, 1, '', 'ranged'], 2: [0, 1.5, 1, '', 'ranged'], 3: [0, 3, 1, '', 'crit'], 4: [0, 4.4, 1, '', 'range'], 5: [-1.4, 4, 1, '', 'spd'], 6: [-2.4, 3.3, 1, '', 'ammo'], 8: [1.4, 4, 1, '', 'ranged'], 9: [2.4, 3.3, 1, '', 'critx'], 11: [0, 5.7, 1, '', 'crit'],
      7: [-2.2, 2, 2, 'Cargador lleno', { ammo: 0.12, spd: 0.019 }], 10: [2.2, 2, 2, 'Francotirador', { range: 0.8, ranged: 0.04 }],
      12: [0, 7.2, 3, 'Todo o nada', { crit: 0.15, critx: 0.5, hpp: -0.25 }],
    },
    e: '1-2 2-3 3-4 4-5 5-6 6-7 4-8 8-9 9-10 2-7 2-10 4-11 11-12' },
];
// Puentes entre constelaciones vecinas: [desde, hasta, efectos]
const BRIDGES = [['g11', 's4', 'hp melee'], ['s5', 'i8', 'arm mine'], ['i9', 'e5', 'craft move'], ['e6', 'd5', 'move petXp'], ['d8', 't7', 'petDmg ranged'], ['t10', 'g10', 'dmg']];

// Figuras de los anillos de afuera. Entran por el nudo 0 y salen por «out».
// n: [x, y, notable?]; e: líneas
const SHAPES = {
  rueda: { out: 4, n: [[0, -2.4], [1.7, -1.7], [2.4, 0, 1], [1.7, 1.7], [0, 2.4], [-1.7, 1.7], [-2.4, 0, 1], [-1.7, -1.7], [0, -1.1], [0, 0.3, 1]], e: '0-1 1-2 2-3 3-4 4-5 5-6 6-7 7-0 0-8 8-9' },
  horca: { out: 4, n: [[0, -2.4], [0, -1.1], [0, 0.2], [0, 1.4], [0, 2.5], [1.1, -0.6], [2, 0.2], [2.3, 1.5, 1], [-1.1, -0.6], [-2, 0.2], [-2.3, 1.5, 1], [1.5, -1.8], [-1.5, -1.8]], e: '0-1 1-2 2-3 3-4 1-5 5-6 6-7 1-8 8-9 9-10 5-11 8-12' },
  espiral: { out: 5, n: [[0, -2.4], [-1.5, -1.9], [-2.4, -0.5], [-2.1, 1.1], [-1.1, 2.1], [0.2, 2.5], [1.4, 1.9], [2.2, 0.8, 1], [1.9, -0.6], [0.8, -1.2], [-0.5, -0.9], [-0.9, 0.3], [0.3, 0.6, 1]], e: '0-1 1-2 2-3 3-4 4-5 5-6 6-7 7-8 8-9 9-10 10-11 11-12' },
  alas: { out: 3, n: [[0, -2.4], [0, -0.9], [0, 0.9], [0, 2.4], [1.2, -1.6], [2.4, -1.2], [2.6, 0.3, 1], [1.5, 0.8], [-1.2, -1.6], [-2.4, -1.2], [-2.6, 0.3, 1], [-1.5, 0.8]], e: '0-1 1-2 2-3 1-4 4-5 5-6 6-7 7-2 1-8 8-9 9-10 10-11 11-2' },
  escalera: { out: 7, n: [[0, -2.4], [-0.9, -1.5], [-1, -0.1], [-0.9, 1.3], [0.9, -1.5], [1, -0.1], [0.9, 1.3], [0, 2.4], [-2.4, -0.1, 1], [2.4, -0.1, 1]], e: '0-1 1-2 2-3 3-7 0-4 4-5 5-6 6-7 2-5 2-8 5-9' },
  estrella: { out: 10, n: [[0, -2.5], [0.7, -1], [2.4, -0.9, 1], [1.2, 0.4], [1.5, 2.1], [0, 1.1], [-1.5, 2.1], [-1.2, 0.4], [-2.4, -0.9, 1], [-0.7, -1], [0, 2.5]], e: '0-1 1-2 2-3 3-4 4-5 5-6 6-7 7-8 8-9 9-0 5-10' },
  ocho: { out: 9, n: [[0, -2.5], [1.3, -1.9], [1.3, -0.7], [0, 0], [-1.3, -0.7], [-1.3, -1.9], [1.3, 0.8], [1.2, 1.9], [-1.3, 0.8], [0, 2.5], [-1.2, 1.9], [2.6, 0.6, 1], [-2.6, 0.6, 1]], e: '0-1 1-2 2-3 3-4 4-5 5-0 3-6 6-7 7-9 3-8 8-10 10-9 6-11 8-12' },
};
// [nombre, figura, ícono, lo que dan las chicas, notables [nombre, efectos], maestra [nombre, efectos]]
const MID = [   // una cada 30 grados
  ['Esgrima', 'alas', 'espada', 'w_sword spd crit', [['Estocada', { w_sword: 0.07, crit: 0.013 }], ['Paso y corte', { spd: 0.03, move: 0.02 }]]],
  ['Martillazo', 'escalera', 'espadas', 'w_hammer hp melee', [['Golpe de yunque', { w_hammer: 0.08 }], ['Onda', { area: 0.12, w_hammer: 0.03 }]]],
  ['Muro vivo', 'rueda', 'escudo', 'hp arm block', [['Cuero duro', { hpp: 0.03, hp: 10 }], ['Codo firme', { block: 0.04 }], ['Placas cruzadas', { armp: 0.07 }]]],
  ['Herrería', 'estrella', 'llave', 'forge arm craft', [['Ojo de herrero', { forge: 0.06 }], ['Templado', { arm: 5, armp: 0.03 }]]],
  ['Cantera', 'ocho', 'pico', 'mine yield reach', [['Veta madre', { yield: 0.07 }], ['Barreta', { mine: 0.2 }]]],
  ['Conductor', 'alas', 'auto', 'veh fuel reach', [['Motor afinado', { veh: 0.1 }], ['Tanque lleno', { fuel: 0.12 }]]],
  ['Cartógrafo', 'rueda', 'brujula', 'see xp move', [['Horizonte', { see: 4 }], ['Libreta de campo', { xp: 0.07 }], ['Pies livianos', { move: 0.03 }]]],
  ['Noctámbulo', 'espiral', 'luna', 'night dodge move', [['Luna llena', { night: 0.08 }], ['Sombra', { dodge: 0.025 }]]],
  ['Cachorro', 'estrella', 'hueso', 'petXp petDmg petSpd', [['Premio', { petXp: 0.25 }], ['Dientes nuevos', { petDmg: 0.13 }]]],
  ['Cacería', 'escalera', 'huella', 'petDmg ranged full', [['Señuelo', { petDmg: 0.1, ranged: 0.03 }], ['Acecho', { full: 0.07 }]]],
  ['Duelo', 'ocho', 'mira', 'w_pistol spd critx', [['Desenfunde', { w_pistol: 0.07, spd: 0.013 }], ['Doble gatillo', { double: 0.03 }]]],
  ['Cuerpo y plomo', 'horca', 'rayo', 'dmg spd hp', [['Cambio de ritmo', { dmg: 0.03 }], ['Sangre fría', { critx: 0.1 }]]],
];
const FAR = [   // una cada 18 grados
  ['Filo del alba', 'estrella', 'espada', 'melee crit leech', [['Tajo largo', { cleave: 0.12 }], ['Sangría', { leech: 0.01 }]], ['Golpe de gracia', { exec: 1, melee: 0.1, spd: -0.1 }]],
  ['Puño de hierro', 'escalera', 'mano', 'w_fists spd hp', [['Nudillos', { w_fists: 0.8 }], ['Combo', { double: 0.03, spd: 0.013 }]], ['Manos desnudas', { w_fists: 12, double: 0.1, armp: -0.2 }]],
  ['Torbellino de acero', 'rueda', 'espiral', 'cleave melee area', [['Barrido', { cleave: 0.14 }], ['Eco', { area: 0.12 }], ['Impulso', { melee: 0.06 }]]],
  ['Represalia', 'alas', 'explosion', 'thorns arm hp', [['Espinas', { thorns: 0.25 }], ['Rencor', { low: 0.08 }]], ['Erizo', { thorns: 1, armp: 0.2, dmg: -0.3 }]],
  ['Último bastión', 'espiral', 'calavera', 'block low hpp', [['Dientes apretados', { low: 0.09 }], ['Baluarte', { block: 0.05, hp: 12 }]], ['Cabeza dura', { last: 1, noDodge: 1 }]],
  ['Reposo', 'ocho', 'brote', 'regen calm still', [['Siesta', { calm: 1, regen: 0.15 }], ['Raíces', { still: 0.12 }]]],
  ['Trinchera', 'horca', 'casa', 'still arm forge', [['Cavar hondo', { still: 0.14 }], ['Pared doble', { arm: 7 }]], ['Montaña', { still: 0.5, block: 0.1, move: -0.2 }]],
  ['Cadena de montaje', 'escalera', 'fabrica', 'craft extra forge', [['Turno noche', { craft: 0.25 }], ['Pieza de regalo', { extra: 0.05 }]]],
  ['Pólvora', 'estrella', 'explosion', 'boom area yield', [['Mecha corta', { boom: 0.2 }], ['Metralla', { area: 0.15 }]], ['Demoledor', { boom: 1, area: 0.3, spd: -0.2 }]],
  ['Autómatas', 'rueda', 'robot', 'botDmg craft boom', [['Programa nuevo', { botDmg: 0.2 }], ['Enjambre', { botDmg: 0.2 }], ['Soldadura', { arm: 5 }]], ['General de lata', { botDmg: 1.5, melee: -0.2, ranged: -0.2 }]],
  ['Ruta larga', 'alas', 'bota', 'move veh see', [['Viento a favor', { move: 0.04 }], ['Atajo', { veh: 0.08, fuel: 0.08 }]], ['Sin mirar atrás', { move: 0.25, veh: 0.2, hpp: -0.2 }]],
  ['Buscavidas', 'ocho', 'gema', 'luck xp kill', [['Bolsillos hondos', { luck: 0.15 }], ['Trofeo', { kill: 4 }]], ['Fiebre del tesoro', { luck: 0.8, xp: 0.2, dmg: -0.25 }]],
  ['Medianoche', 'espiral', 'luna', 'night crit dodge', [['Ojos de gato', { night: 0.09 }], ['Silencio', { crit: 0.019 }]], ['Criatura nocturna', { night: 0.5, dodge: 0.06, hpp: -0.15 }]],
  ['Jauría', 'estrella', 'huella', 'petDmg petSpd hp', [['Aullido', { petDmg: 0.16 }], ['Carrera', { petSpd: 0.08 }]]],
  ['Lazo', 'rueda', 'corazon', 'petHeal petXp regen', [['Abrigo', { petHeal: 0.005 }], ['Memoria', { petXp: 0.25 }], ['Juego brusco', { petSpd: 0.07 }]], ['Colmillo compartido', { petSpd: 0.5, petHeal: 0.008, spd: -0.2 }]],
  ['Caza mayor', 'horca', 'copa', 'boss ranged petDmg', [['Presa grande', { boss: 0.09 }], ['Rastro', { boss: 0.05, move: 0.02 }]], ['Matagigantes', { boss: 0.6, hpp: -0.15 }]],
  ['Largo alcance', 'escalera', 'mira', 'w_rifle range critx', [['Contra el viento', { w_rifle: 0.08 }], ['Respiración', { range: 0.8 }]], ['Un solo tiro', { w_rifle: 0.6, critx: 0.3, spd: -0.3 }]],
  ['Incendio', 'espiral', 'gota', 'w_flamer area ammo', [['Brasas', { w_flamer: 0.08 }], ['Lengua de fuego', { range: 0.4, area: 0.1 }]], ['Piromante', { w_flamer: 0.4, area: 0.4, armp: -0.3 }]],
  ['Plomo rápido', 'estrella', 'rapido', 'w_pistol spd ammo', [['Dedos ligeros', { spd: 0.03 }], ['Bala fría', { w_pistol: 0.08 }]], ['Lluvia de plomo', { double: 0.25, spd: 0.12, noCrit: 1 }]],
  ['Duelista', 'alas', 'estrella', 'crit critx dmg', [['Ojo entrenado', { crit: 0.019 }], ['Punto exacto', { critx: 0.13 }]]],
];

// Las de la gente: cuelgan de las figuras de afuera que no tienen maestra. El número es de cuál cuelga
const VEC = [
  [2, 'Milicia', 'rueda', 'escudo', 'folkHit hp folkWork', [['Puntería compartida', { folkHit: 0.2 }], ['Relevo', { folkWork: 0.04 }], ['Todos juntos', { folkHit: 0.12, folkMood: 2 }]], ['Pueblo en armas', { folkHit: 1, folkMood: 4, dmg: -0.15 }]],
  [5, 'La posada', 'estrella', 'casa', 'folkMood folkFood regen', [['Olla grande', { folkFood: 0.08 }], ['Puerta abierta', { folkMood: 3 }]], ['Hogar', { folkMood: 10, folkFood: 0.15, move: -0.08 }]],
  [7, 'Sala de máquinas', 'escalera', 'fabrica', 'oper craft folkWork', [['Buen oído', { oper: 0.12 }], ['Cambio de turno', { oper: 0.08, folkWork: 0.03 }]], ['Capataz', { oper: 0.6, craft: -0.4 }]],
  [13, 'El trueque', 'ocho', 'gente', 'pedido luck folkFood', [['Buena palabra', { pedido: 0.15 }], ['Carro lleno', { pedido: 0.1, folkFood: 0.04 }]], ['Socios', { pedido: 0.6, luck: -0.15 }]],
  [19, 'La escuela', 'alas', 'micro', 'lab folkLearn xp', [['Pizarrón', { lab: 0.03, folkLearn: 0.08 }], ['Cuadernos', { folkLearn: 0.15 }]], ['Maestría', { lab: 0.12, folkLearn: 0.4, spd: -0.12 }]],
];

const R_A = 13.1, R_MID = 17, R_B = 21, R_FAR = 25, R_VEC = 31.4;   // radios de los anillos
const STARS = {};    // id -> { id, x, y, size, name, fx, sky, near: [ids] }
const REGIONS = [];  // cada figura: { name, icon, x, y, hull: [[x, y]] }
(function buildSky() {
  const DEG = Math.PI / 180, link = (a, b) => { STARS[a].near.push(b); STARS[b].near.push(a); };
  const small = (keys) => Object.fromEntries(keys.split(' ').map((k) => [k, FX[k][2]]));
  const titled = (fx) => { const t = FX[Object.keys(fx)[0]][0]; return t[0].toUpperCase() + t.slice(1); };
  const put = (id, x, y, size, fx, sky, name) => {
    if (typeof fx === 'string') fx = small(fx);
    STARS[id] = { id, x, y, size, name: name || titled(fx), fx, sky, near: [] };
  };
  const polar = (id, r, deg, fx) => put(id, Math.sin(deg * DEG) * r, -Math.cos(deg * DEG) * r, 1, fx, null);
  // Pasa de coordenadas de la figura al mapa, girada para mirar hacia afuera
  const placer = (r, deg) => { const ux = Math.sin(deg * DEG), uy = -Math.cos(deg * DEG); return (x, y) => [ux * (r + y) - uy * x, uy * (r + y) + ux * x]; };
  const region = (sky, ids) => { const pts = ids.map((i) => [STARS[i].x, STARS[i].y]); sky.hull = hullOf(pts); sky.low = Math.max(...pts.map((p) => p[1])); sky.x = pts.reduce((s, p) => s + p[0], 0) / pts.length; sky.y = pts.reduce((s, p) => s + p[1], 0) / pts.length; REGIONS.push(sky); };

  STARS.o = { id: 'o', x: 0, y: 0, size: 2, name: 'Vos', fx: {}, near: [] };
  SKY.forEach((s, k) => {
    s.deg = k * 60;
    const at = placer(3.6, s.deg);
    for (const i in s.n) { const [x, y, size, name, fx] = s.n[i]; put(s.id + i, ...at(x, y), size, fx, s, name); }
    for (const l of s.e.split(' ')) { const [a, b] = l.split('-'); link(s.id + a, s.id + b); }
    link('o', s.id + '1');
    region(s, Object.keys(s.n).filter((i) => s.n[i][2] < 3).map((i) => s.id + i));
  });
  const roadFx = (deg, i) => SKY[Math.round(deg / 60) % 6].road[i % 2];
  // Los dos caminos redondos
  for (const [c, r, n] of [['a', R_A, 36], ['b', R_B, 60]]) {
    for (let i = 0; i < n; i++) polar(c + i, r, i * 360 / n, roadFx(i * 360 / n, i));
    for (let i = 0; i < n; i++) link(c + i, c + (i + 1) % n);
  }
  // Del centro al primer camino, pasando por los puentes
  BRIDGES.forEach(([a, b, fx], k) => {
    const deg = 30 + k * 60, line = ['o'];
    [1.9, 3.7, 5.6, 8.1, 9.8, 11.4].forEach((r, i) => { const id = 'p' + k + i; polar(id, r, deg, i === 3 ? fx : ['hp', 'dmg', 'move', '', 'hp', 'dmg'][i]); link(line[line.length - 1], id); line.push(id); });
    link(line[6], 'a' + (3 + k * 6)); link(a, 'p' + k + 3); link('p' + k + 3, b);
  });
  // Las constelaciones de afuera
  const figure = ([name, shape, ico, fx, big, master], j, letter, r, deg, from, next) => {
    const sh = SHAPES[shape], at = placer(r, deg), id = (i) => letter + (j * 20 + i).toString(36), keys = fx.split(' ');
    const sky = { name, icon: ico }; let s = 0, b = 0;
    sh.n.forEach(([x, y, notable], i) => (notable ? put(id(i), ...at(x, y), 2, big[b][1], sky, big[b++][0]) : put(id(i), ...at(x, y), 1, keys[s++ % keys.length], sky)));
    for (const l of sh.e.split(' ')) { const [p, q] = l.split('-'); link(id(+p), id(+q)); }
    region(sky, sh.n.map((_, i) => id(i)));
    link(from, id(0));
    if (next) link(id(sh.out), 'b' + j * 5);
    if (master) { put(id(19), ...at(0, 4.1), 3, master[1], sky, master[0]); link(id(sh.out), id(19)); }
  };
  const ring = (list, letter, r, step, road, per, next) => list.forEach((d, j) => figure(d, j, letter, r, j * step, road + j * per, next));
  ring(MID, 'm', R_MID, 30, 'a', 3, true);
  ring(FAR, 'f', R_FAR, 18, 'b', 3, false);
  VEC.forEach(([on, ...d], j) => figure(d, j, 'v', R_VEC, on * 18, 'f' + (on * 20 + SHAPES[FAR[on][1]].out).toString(36), false));
})();
// Contorno que envuelve un montón de puntos
function hullOf(pts) {
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half([...pts].reverse())];
}

// --------------------------- Puntos y efectos ---------------------------

function treeOf(p) { return p.tree || (p.tree = []); }
const treePoints = (p) => ((p.lvl || 1) - 1) * POINTS_LEVEL + CHAPTERS.filter(chapterDone).length * POINTS_CHAPTER + townLevel() * TOWN_STARS + (allAwake() ? 6 : 0);
const treeFree = (p) => Math.max(0, treePoints(p) - treeOf(p).length);

// Suma de todo lo aprendido. Se recalcula solo cuando cambia la lista (siempre se reemplaza entera)
const NO_FX = Object.fromEntries(Object.keys(FX).map((k) => [k, 0]));
let fxList = null, fxSum = NO_FX;
function treeFx(p) {
  if (!p || !p.tree || !p.tree.length) return NO_FX;
  if (p.tree !== fxList) {
    fxList = p.tree; fxSum = { ...NO_FX };
    for (const id of fxList) if (STARS[id]) for (const k in STARS[id].fx) fxSum[k] += STARS[id].fx[k];
  }
  return fxSum;
}
const myFx = () => (playerOn() ? treeFx(S.player) : NO_FX);
const hasStar = (p, id) => !!(p.tree && p.tree.includes(id));

// Una lista guardada o recibida: solo estrellas que existen, sin repetir y unidas al centro
function cleanTree(list) {
  if (!Array.isArray(list)) return [];
  const want = new Set(list.filter((id) => id !== 'o' && typeof id === 'string' && Object.hasOwn(STARS, id)));
  return linked(want);
}
function linked(set) {
  const out = [], todo = ['o'], seen = new Set(todo);
  while (todo.length) for (const n of STARS[todo.shift()].near) if (set.has(n) && !seen.has(n)) { seen.add(n); out.push(n); todo.push(n); }
  return out;
}

// El camino más corto desde lo que ya tenés hasta una estrella (sin contar lo aprendido)
function treePath(p, id) {
  const own = new Set(['o', ...treeOf(p)]), from = {}, todo = [...own];
  for (const o of own) from[o] = null;
  while (todo.length) {
    const a = todo.shift();
    if (a === id) break;
    for (const n of STARS[a].near) if (!(n in from)) { from[n] = a; todo.push(n); }
  }
  const path = [];
  for (let a = id; a && !own.has(a); a = from[a]) path.unshift(a);
  return path;
}
function learnStar(id) {
  const p = S.player, path = treePath(p, id);
  if (!path.length || path.length > treeFree(p)) return false;
  p.tree = [...treeOf(p), ...path];
  return true;
}
const canForget = (p, id) => { const rest = new Set(treeOf(p)); return rest.delete(id) && linked(rest).length === rest.size; };
function forgetStar(id) {
  const p = S.player;
  if (!canForget(p, id)) return false;
  p.tree = p.tree.filter((k) => k !== id);
  return true;
}

// Si el cambio baja la vida máxima, que no quede vida de más
function skillsChanged() {
  const p = S.player, max = playerStats(p).maxHp;
  if (p.hp > max) p.hp = max;
  renderTreeCard(); drawSkills(); updateUI();
}

// --------------------------- Pantalla ---------------------------

const sky = { hits: null, x: 0, y: 0, z: 40, sel: null, path: [], ptr: new Map(), moved: 0, pinch: 0, w: 0, h: 0 };
const fxNum = (n) => String(+n.toFixed(2)).replace('.', ',');
const fxText = (k, v) => (FX[k][1] === 'si' ? FX[k][0] : `${v > 0 ? '+' : '−'}${FX[k][1] === 'pct' ? fxNum(Math.abs(v) * 100) + ' %' : fxNum(Math.abs(v))} ${FX[k][0]}`);
const fxBad = (k, v) => (FX[k][1] === 'si' ? !FX[k][2] : v < 0);
const fxHtml = (fx) => Object.entries(fx).filter(([, v]) => Math.abs(v) > 1e-9).map(([k, v]) => `<li class="${fxBad(k, v) ? 'bad' : ''}">${fxText(k, v)}</li>`).join('');

function openTree() {
  if (!playerOn()) return;
  sky.sel = null; sky.path = [];
  openModal('arbol');
}
function renderTree() { renderTreeCard(); sizeSky(); }
function sizeSky() {
  const c = $('sky');
  const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!r.width) return;
  sky.w = r.width; sky.h = r.height;
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  sky.dpr = dpr;
  if (!sky.ready) { sky.ready = true; centerTree(); }
  drawSkills();
}
const skyFit = () => Math.min(sky.w / 28, sky.h / 27.5);   // el centro
const skyAll = () => Math.min(sky.w / 84, sky.h / 80);      // el mapa entero
function centerTree() { sky.x = 0; sky.y = 0; sky.z = skyFit() < 18 ? 30 : skyFit(); }   // si no entra entera, se arranca de cerca
function zoomTree(f, cx = sky.w / 2, cy = sky.h / 2) {
  const z = Math.max(skyAll(), Math.min(90, sky.z * f));
  // El punto bajo el dedo no se mueve
  sky.x += (cx - sky.w / 2) * (1 / sky.z - 1 / z); sky.y += (cy - sky.h / 2) * (1 / sky.z - 1 / z);
  sky.z = z; clampSky(); drawSkills();
}
function clampSky() { sky.x = Math.max(-36, Math.min(36, sky.x)); sky.y = Math.max(-36, Math.min(36, sky.y)); }

const STAR_R = [0, 0.27, 0.46, 0.62];
const starDust = (() => { const r = mulberry32(77); return Array.from({ length: 700 }, () => [r() * 104 - 52, r() * 104 - 52, r() < 0.12 ? 2 : 1, 0.15 + r() * 0.35]); })();
function starShape(g, x, y, r, size) {
  g.beginPath();
  if (size < 3) g.arc(x, y, r, 0, Math.PI * 2);
  else for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * 0.84 : r * 1.12; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); }
  g.closePath();
}

function drawSkills() {
  const c = $('sky'), g = c.getContext('2d'), p = S.player, z = sky.z;
  if (!sky.w || !p) return;
  const X = (x) => (x - sky.x) * z + sky.w / 2, Y = (y) => (y - sky.y) * z + sky.h / 2;
  const own = new Set(['o', ...treeOf(p)]), plan = new Set(sky.path), free = treeFree(p);
  g.setTransform(sky.dpr, 0, 0, sky.dpr, 0, 0);
  g.fillStyle = '#142022'; g.fillRect(0, 0, sky.w, sky.h);
  for (const [x, y, s, a] of starDust) { g.fillStyle = `rgba(239,238,230,${a})`; g.fillRect(X(x), Y(y), s, s); }
  const seen = (x, y, m) => x > -m && y > -m && x < sky.w + m && y < sky.h + m;
  const hits = sky.hits, dim = (id) => hits && !hits.has(id);
  // Borde de la carta
  g.strokeStyle = '#26373a'; g.lineWidth = 1;
  g.beginPath(); g.arc(X(0), Y(0), 36.6 * z, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 120; i++) { const a = i * Math.PI / 60, q = i % 10 ? 36.9 : 37.4; g.beginPath(); g.moveTo(X(Math.sin(a) * 36.6), Y(Math.cos(a) * 36.6)); g.lineTo(X(Math.sin(a) * q), Y(Math.cos(a) * q)); g.stroke(); }
  // Figuras
  const lit = new Set([...own].map((id) => STARS[id].sky)), font = (px) => `700 ${px}px Punto, Overpass, system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const s of REGIONS) {
    if (!seen(X(s.x), Y(s.y), 5 * z)) continue;
    g.beginPath(); for (const [x, y] of s.hull) g.lineTo(X(x), Y(y)); g.closePath();
    g.fillStyle = lit.has(s) ? '#2a3a35' : '#1c2b2d'; g.fill();
  }
  // Líneas: todas las apagadas juntas, después las propias y el camino marcado
  const lines = { off: [], own: [], plan: [] };
  for (const id in STARS) for (const n of STARS[id].near) {
    if (n < id) continue;
    const a = STARS[id], c2 = STARS[n];
    if (!seen(X((a.x + c2.x) / 2), Y((a.y + c2.y) / 2), 2.2 * z)) continue;
    const both = own.has(id) && own.has(n);
    lines[both ? 'own' : (plan.has(id) || own.has(id)) && (plan.has(n) || own.has(n)) && (plan.has(id) || plan.has(n)) ? 'plan' : 'off'].push(a, c2);
  }
  for (const [k, color, w] of [['off', '#4a5b5d', Math.max(1, z * 0.035)], ['own', '#f0cf7a', Math.max(2, z * 0.075)], ['plan', '#ff7a4d', Math.max(2, z * 0.075)]]) {
    g.strokeStyle = color; g.lineWidth = w; g.setLineDash(k === 'plan' ? [Math.max(3, z * 0.16), Math.max(2, z * 0.12)] : []);
    g.beginPath();
    for (let i = 0; i < lines[k].length; i += 2) { g.moveTo(X(lines[k][i].x), Y(lines[k][i].y)); g.lineTo(X(lines[k][i + 1].x), Y(lines[k][i + 1].y)); }
    g.stroke();
  }
  g.setLineDash([]);
  // Nombres: de lejos, las seis ramas; más cerca, cada constelación
  const label = (t, x, y, px, on) => { g.font = font(px); g.lineJoin = 'round'; g.lineWidth = px * 0.32; g.strokeStyle = '#142022'; g.strokeText(t, x, y); g.fillStyle = on ? '#f0cf7a' : '#dfe3dc'; g.fillText(t, x, y); };
  if (z < 14) for (const s of SKY) label(s.name, X(Math.sin(s.deg * Math.PI / 180) * 38.8), Y(-Math.cos(s.deg * Math.PI / 180) * 38.4), Math.max(11, z * 1.4), lit.has(s));
  else for (const s of REGIONS) if (seen(X(s.x), Y(s.y), 3 * z)) label(s.name, X(s.x), Y(s.low) + Math.max(14, z * 0.75), Math.max(10, Math.min(15, z * 0.5)), lit.has(s));
  // Estrellas
  for (const id in STARS) {
    const s = STARS[id], x = X(s.x), y = Y(s.y), r = Math.max(1.8 + s.size * 0.7, STAR_R[s.size] * z);
    if (!seen(x, y, r * 2)) continue;
    const has = own.has(id), can = !has && free > 0 && s.near.some((n) => own.has(n));
    g.globalAlpha = dim(id) && !plan.has(id) && id !== 'o' ? 0.25 : 1;
    starShape(g, x, y, r, s.size);
    g.fillStyle = has ? '#f0cf7a' : hits && hits.has(id) ? '#efeee6' : '#223234'; g.fill();
    g.lineWidth = Math.max(z < 14 ? 1 : 1.5, z * (s.size > 1 ? 0.07 : 0.05)); g.strokeStyle = plan.has(id) ? '#ff7a4d' : has ? '#fff4cf' : can ? '#efeee6' : '#5d6f70'; g.stroke();
    const ink = has || (hits && hits.has(id)) ? '#1d2a2c' : can || plan.has(id) ? '#efeee6' : '#8b9996';
    if (id === 'o') drawIcon(g, 'casco', x, y, r * 1.35, ink, ink, null);
    else if (s.size === 3 && r > 7) drawIcon(g, s.sky.icon, x, y, r * 1.3, ink, ink, null);
    else if (s.size === 2 && r > 7) { starShape(g, x, y, r * 0.66, 2); g.lineWidth = Math.max(1, z * 0.03); g.strokeStyle = ink; g.stroke(); drawIcon(g, starIcon(s), x, y, r * 0.95, ink, ink, null); }
    else if (s.size === 1 && z > 27) drawIcon(g, starIcon(s), x, y, r * 1.25, ink, ink, null);
    g.globalAlpha = 1;
    if (id === sky.sel) { starShape(g, x, y, r + Math.max(4, z * 0.12), s.size); g.strokeStyle = '#ff7a4d'; g.lineWidth = 2.5; g.stroke(); }
  }
}
const FX_ICON = { dmg: 'espada', melee: 'espada', ranged: 'mira', spd: 'rayo', crit: 'explosion', critx: 'explosion', range: 'ojo', ammo: 'caja', hp: 'corazon', hpp: 'corazon', arm: 'escudo', armp: 'escudo', dodge: 'rapido', regen: 'brote', leech: 'gota', move: 'bota', see: 'ojo', veh: 'auto', luck: 'gema', xp: 'estrella', mine: 'pico', yield: 'pico', craft: 'llave', extra: 'mas', reach: 'mano', petDmg: 'huella', petSpd: 'huella', petXp: 'hueso', petHeal: 'corazon', w_sword: 'espada', w_hammer: 'espadas', w_pistol: 'mira', w_rifle: 'mira', w_flamer: 'gota', w_fists: 'mano', double: 'rapido', cleave: 'espiral', area: 'explosion', low: 'calavera', full: 'corazon', night: 'luna', boss: 'copa', boom: 'explosion', botDmg: 'robot', still: 'casa', block: 'escudo', thorns: 'explosion', calm: 'reloj', kill: 'corazon', fuel: 'bidon', forge: 'llave', oper: 'fabrica', folkWork: 'gente', folkMood: 'corazon', folkFood: 'manzana', folkHit: 'escudo', folkLearn: 'micro', pedido: 'regalo', lab: 'micro' };
const starIcon = (s) => FX_ICON[Object.keys(s.fx)[0]] || 'estrella';

function renderTreeCard() {
  const p = S.player, free = treeFree(p), used = treeOf(p).length, s = sky.sel && STARS[sky.sel];
  $('tree-pts').textContent = free === 1 ? '1 punto libre' : `${free} puntos libres`;
  let h;
  if (s && s.id !== 'o') {
    const has = hasStar(p, s.id), cost = sky.path.length;
    const kind = s.size === 3 ? 'Estrella maestra' : s.size === 2 ? 'Estrella notable' : 'Estrella';
    h = `<div class="tc-text"><h2>${s.name}</h2><div class="muted small">${kind}${s.sky ? ' de ' + s.sky.name : ' de camino'}</div><ul>${fxHtml(s.fx)}</ul></div><div class="tc-act">`;
    if (has) h += canForget(p, s.id) ? '<button type="button" data-tree="forget">Olvidar y recuperar el punto</button>' : '<p class="muted small">Sostiene a otras estrellas. Para olvidarla, olvidá primero las que siguen.</p>';
    else if (cost <= free) h += `<button type="button" class="primary" data-tree="learn">${cost > 1 ? `Aprender el camino (${cost} puntos)` : 'Aprender'}</button>`;
    else h += `<p class="muted small">${cost > 1 ? `Hay ${cost} estrellas hasta acá: te faltan ${cost - free} puntos.` : 'Te falta 1 punto.'}</p>`;
    h += '</div>';
  } else {
    const sum = fxHtml(treeFx(p));
    h = `<div class="tc-text"><h2>${used ? 'Lo que aprendiste' : 'Elegí tu camino'}</h2>` +
      (used ? `<ul class="tc-sum">${sum}</ul>` : `<p>Cada nivel te da ${POINTS_LEVEL} puntos y cada capítulo de las misiones, ${POINTS_CHAPTER}. Cuando la aldea crece, ganás ${TOWN_STARS} más. Tocá una estrella para ver qué hace: si está lejos, te marca el camino. Alejá el mapa para ver las constelaciones de afuera.</p>`) +
      `</div><div class="tc-act">${used ? '<button type="button" data-tree="reset">Olvidar todo</button>' : ''}</div>`;
  }
  $('tree-card').innerHTML = h;
}

// Buscador: marca las estrellas que tengan esa palabra en el nombre, el efecto o la constelación
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function findStars(q) {
  q = plain(q.trim());
  sky.hits = q.length < 2 ? null : new Set(Object.values(STARS).filter((s) => plain([s.name, s.sky ? s.sky.name : '', ...Object.keys(s.fx).map((k) => FX[k][0])].join(' ')).includes(q)).map((s) => s.id));
  $('sky-hits').textContent = sky.hits ? sky.hits.size : '';
  drawSkills();
}

function pickStar(px, py) {
  let best = null, bd = 1e9;
  for (const id in STARS) {
    const s = STARS[id], d = Math.hypot((s.x - sky.x) * sky.z + sky.w / 2 - px, (s.y - sky.y) * sky.z + sky.h / 2 - py);
    if (d < bd && d < Math.max(Math.min(20, sky.z * 0.9), STAR_R[s.size] * sky.z * 1.25)) { bd = d; best = id; }
  }
  sky.sel = best === 'o' ? null : best;
  sky.path = sky.sel ? treePath(S.player, sky.sel) : [];
  renderTreeCard(); drawSkills();
}

function setupTree() {
  const c = $('sky'), at2 = (ev) => { const r = c.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  c.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    try { c.setPointerCapture(ev.pointerId); } catch (_) { /* nada */ }
    if (!sky.ptr.size) sky.moved = 0;
    sky.ptr.set(ev.pointerId, at2(ev));
    if (sky.ptr.size > 1) sky.moved = 99;
  });
  c.addEventListener('pointermove', (ev) => {
    const old = sky.ptr.get(ev.pointerId);
    if (!old) return;
    const now = at2(ev), other = [...sky.ptr].find(([k]) => k !== ev.pointerId);
    if (other) {
      const o = other[1], a = Math.hypot(old.x - o.x, old.y - o.y), b = Math.hypot(now.x - o.x, now.y - o.y);
      sky.ptr.set(ev.pointerId, now);
      sky.x -= (now.x - old.x) / 2 / sky.z; sky.y -= (now.y - old.y) / 2 / sky.z;
      if (a > 10) zoomTree(b / a, (now.x + o.x) / 2, (now.y + o.y) / 2);
      return;
    }
    sky.moved += Math.hypot(now.x - old.x, now.y - old.y);
    sky.ptr.set(ev.pointerId, now);
    if (sky.moved < 6) return;
    sky.x -= (now.x - old.x) / sky.z; sky.y -= (now.y - old.y) / sky.z;
    clampSky(); drawSkills();
  });
  const up = (ev) => {
    if (!sky.ptr.delete(ev.pointerId)) return;
    if (ev.type === 'pointerup' && sky.moved < 6) { const q = at2(ev); pickStar(q.x, q.y); }
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', (ev) => { ev.preventDefault(); const q = at2(ev); zoomTree(Math.exp(-ev.deltaY * 0.0015), q.x, q.y); }, { passive: false });
  $('arbol').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tree]');
    if (!b) return;
    const k = b.dataset.tree, id = sky.sel;
    if (k === 'in') return zoomTree(1.35);
    if (k === 'out') return zoomTree(1 / 1.35);
    if (k === 'center') { centerTree(); return drawSkills(); }
    if (k === 'learn') { if (!learnStar(id)) return; sfx(STARS[id].size > 1 ? 'levelup' : 'place'); }
    if (k === 'forget') { if (!forgetStar(id)) return; sfx('click'); }
    // Olvidar todo pide un segundo toque
    if (k === 'reset') { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tocá de nuevo para confirmar'; return; } S.player.tree = []; sfx('click'); }
    sky.path = id ? treePath(S.player, id) : [];
    skillsChanged();
  });
  new ResizeObserver(() => { if (!$('arbol').hidden && playerOn()) sizeSky(); }).observe(c);
  $('sky-find').addEventListener('input', (ev) => findStars(ev.target.value));
  $('btn-tree').addEventListener('click', openTree);
}
