'use strict';
// =====================================================================
//  Historias: cada tanto pasa algo en la base o en la aldea. Algunas
//  piden una decisión y lo que elegís deja consecuencias.
//  S.folk.next: cuándo pasa la próxima. S.folk.ask: la que espera respuesta.
//  S.folk.log: el diario.
//  También está acá el panel de la gente.
// =====================================================================

function folkLog(txt, loud) {
  const l = S.folk.log || (S.folk.log = []);
  l.push({ d: S.day, h: Math.floor(((S.dayTime + 0.25) % 1) * 24), txt });
  if (l.length > 80) l.splice(0, l.length - 80);
  if (loud) toast(escapeHtml(txt));
}
const folkAll = (k) => { for (const v of S.folk.list) remember(v, k); };
const folkHere = () => S.folk.list.filter((v) => !v.away && !v.crisis);
const byId = (id) => S.folk.list.find((v) => v.id === id);
const repAdd = (n) => { S.folk.rep = Math.max(0, Math.min(100, folkRep() + n)); };
const stockHas = (c) => Object.entries(c).every(([k, n]) => folkStock(k) + (playerOn() ? S.pinv[k] || 0 : 0) >= n);
function stockPay(c) { for (const k in c) { const a = Math.min(folkStock(k), c[k]); if (a > 0) S.inv[k] -= a; if (a < c[k]) S.pinv[k] -= c[k] - a; } }
const stockGive = (c) => { for (const k in c) { add(S.inv, k, c[k]); countProduced(k, c[k]); } };
const listTxt = (c) => Object.entries(c).map(([k, n]) => `${n} de ${ITEMS[k].name.toLowerCase()}`).join(' y ');
const luck = (p) => Math.random() < p;
const stranger = () => { const n = 5000 + (S.folk.guests = (S.folk.guests || 0) + 1), used = new Set([...S.folk.list, ...S.folk.offers].map((v) => v.name)), free = FOLK_NAMES.filter((x) => !used.has(x)); return fillPerson({ id: 'h' + n, name: pick(free.length ? free : ['Sami']), look: Math.floor(Math.random() * 1000) }); };
function twoFolk(fn) {
  const h = folkHere(), l = [];
  for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) if (fn(h[i], h[j])) l.push([h[i].id, h[j].id]);
  return l.length ? pick(l) : null;
}

// Trueques posibles: [das, recibís]
const SWAPS = [[{ papa_asada: 8 }, { iron_plate: 60 }], [{ mermelada: 5 }, { copper_plate: 60 }], [{ papa_asada: 6 }, { yuyo: 8 }], [{ iron_plate: 40 }, { papa_asada: 12 }], [{ copper_plate: 40 }, { mermelada: 8 }], [{ gear: 15 }, { guiso: 5 }], [{ guiso: 3 }, { circuit: 20 }], [{ wood: 60 }, { coal: 80 }], [{ stone: 80 }, { fruto: 40 }]];

// w: qué tan seguido; ok: si puede pasar; make: datos fijos de esta vez; opts: { t, cost, go } con go() que devuelve lo que pasó
const STORIES = {
  refugio: { w: 5, ok: () => S.folk.list.length < folkMax(), make: () => ({ v: stranger() }), title: 'Alguien golpea la Nave',
    text: (c) => `${c.v.name} llega con heridas y sin fuerzas. ${PASTS[c.v.past][0]} Pide quedarse.`,
    opts: (c) => [
      { t: 'Que se quede', go: () => { const h = folkCache().hub; joinFolk(c.v, h.x + 1, h.y + 3.5); const v = byId(c.v.id); hurtFolk(v, 0.35); folkAll('generoso'); return `${v.name} se queda con ustedes. Necesita una cama y alguien que le cure las heridas.`; } },
      { t: 'Darle comida y despedirse', cost: { fruto: 6 }, go: () => { repAdd(4); return 'Agradece y sigue viaje. En la aldea se va a comentar.'; } },
      { t: 'No abrir', go: () => { folkAll('egoista'); repAdd(-5); return 'Se aleja despacio. Nadie dice nada durante un rato.'; } }] },
  trueque: { w: 6, ok: () => true, make: () => { const l = SWAPS.slice(), a = []; while (a.length < 3) a.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); return { l: a }; }, title: 'Llegó una caravana',
    text: () => 'Traen bolsas, un burro y muchas ganas de cambiar cosas.',
    opts: (c) => [...c.l.map(([a, b]) => ({ t: `Dar ${listTxt(a)} por ${listTxt(b)}`, cost: a, go: () => { stockGive(b); repAdd(2); return `Trato hecho: ${listTxt(b)} ya está en la Nave.`; } })), { t: 'Hoy no', go: () => 'La caravana sigue su camino.' }] },
  aldea: { w: 4, ok: () => S.day > 1, make: () => ({ n: 10 + Math.floor(Math.random() * 3) * 5 }), title: 'La aldea pasa hambre',
    text: (c) => `Se les arruinó la cosecha. Preguntan si les podés mandar ${c.n} frutos.`,
    opts: (c) => [
      { t: `Mandar ${c.n} frutos`, cost: { fruto: c.n }, go: () => { repAdd(16); folkAll('generoso'); return 'No se lo van a olvidar. Desde ahora piden menos por trabajar con vos.'; } },
      { t: 'Mandar un guiso para los más chicos', cost: { guiso: 2 }, go: () => { repAdd(12); folkAll('generoso'); return 'Volvieron las ollas limpias y con una flor adentro.'; } },
      { t: 'No podemos', go: () => { repAdd(-10); folkAll('egoista'); return 'Entienden, pero les duele.'; } }] },
  discusion: { w: 6, ok: () => !!twoFolk((a, b) => rel(a, b) < 0.1), make: () => ({ p: twoFolk((a, b) => rel(a, b) < 0.1), k: pick(['quién usa la cama de la ventana', 'un pico que apareció roto', 'la última mermelada', 'quién trabaja más']) }), title: 'Una discusión fuerte',
    text: (c) => { const [a, b] = c.p.map(byId); return `${a.name} y ${b.name} discuten por ${c.k}. Te piden que decidas.`; },
    opts: (c) => { const [a, b] = c.p.map(byId); const side = (x, y) => ({ t: `Darle la razón a ${x.name}`, go: () => { remember(x, 'justo'); remember(y, 'injusto'); bond(x, y, -0.15); return `${x.name} sonríe. ${y.name} se va sin mirar a nadie.`; } }); return [side(a, b), side(b, a),
      { t: 'Que lo hablen con vos en el medio', go: () => { if (luck(0.6)) { bond(a, b, 0.35); remember(a, 'charla'); remember(b, 'charla'); return 'Costó, pero terminan riéndose de todo el asunto.'; } bond(a, b, -0.2); remember(a, 'insulto'); remember(b, 'insulto'); return 'Salió peor: ahora no se hablan.'; } }]; } },
  fiesta: { w: 4, ok: () => folkHere().length >= 2 && S.playTime > (S.folk.party || 0), make: () => ({ v: pick(folkHere()).id }), title: 'Piden una fiesta',
    text: (c) => `${byId(c.v).name} propone juntarse esta noche alrededor del fuego, con comida y música.`,
    opts: (c) => { const fun = (k) => { S.folk.party = S.playTime + 1200; for (const v of folkHere()) { remember(v, 'fiesta'); v.fun = 1; for (const o of folkHere()) if (o.id > v.id) bond(v, o, k); } }; return [
      { t: 'Una fiesta como corresponde', cost: { papa_asada: 6, mermelada: 2 }, go: () => { fun(0.14); return 'Cantaron hasta tarde. Hasta la Nave prendió las luces de colores.'; } },
      { t: 'Algo chico, con frutos', cost: { fruto: 8 }, go: () => { fun(0.05); return 'Fue corta, pero hacía falta.'; } },
      { t: 'Hay mucho trabajo', go: () => { remember(byId(c.v), 'promesa'); return `${byId(c.v).name} asiente y vuelve a lo suyo, sin muchas ganas.`; } }]; } },
  boda: { w: 5, ok: () => !!twoFolk((a, b) => partnerOf(a) === b && !(S.folk.wed || {})[relKey(a, b)]), make: () => ({ p: twoFolk((a, b) => partnerOf(a) === b && !(S.folk.wed || {})[relKey(a, b)]) }), title: 'Una noticia linda',
    text: (c) => { const [a, b] = c.p.map(byId); return `${a.name} y ${b.name} quieren casarse acá, al lado de la Nave.`; },
    opts: (c) => { const [a, b] = c.p.map(byId), go = (big) => () => { (S.folk.wed || (S.folk.wed = {}))[relKey(a, b)] = 1; bond(a, b, 0.3); remember(a, 'pareja'); remember(b, 'pareja'); if (big) { folkAll('fiesta'); repAdd(8); } return big ? 'Vino media aldea. La Nave leyó los votos y se le cortó la voz.' : 'Se casaron al atardecer, con pocas palabras.'; }; return [{ t: 'Hacerles una gran fiesta', cost: { guiso: 3, mermelada: 4 }, go: go(true) }, { t: 'Una ceremonia sencilla', go: go(false) }]; } },
  tentacion: { w: 3, ok: () => folkHere().some((v) => v.mood < 0.5), make: () => ({ v: pick(folkHere().filter((v) => v.mood < 0.5)).id }), title: 'Alguien duda',
    text: (c) => `A ${byId(c.v).name} le ofrecieron trabajo en otro lado. No sabe qué hacer.`,
    opts: (c) => { const v = byId(c.v); return [
      { t: 'Invitarle un guiso y escuchar', cost: { guiso: 1 }, go: () => { remember(v, 'tucharla'); remember(v, 'guiso'); v.sad = 0; return `${v.name} se queda. A veces alcanza con que te escuchen.`; } },
      { t: 'Pedirle que se quede', go: () => { if (luck(0.35 + v.mood)) { remember(v, 'tucharla'); return `${v.name} lo piensa y se queda.`; } folkLeave(v, 'volvio'); return `${v.name} ya lo había decidido. Se va temprano, sin hacer ruido.`; } },
      { t: 'Desearle suerte', go: () => { folkLeave(v, 'volvio'); repAdd(6); return `${v.name} se va con un abrazo. En la aldea hablan bien de vos.`; } }]; } },
  ladron: { w: 3, ok: () => folkStock('fruto') + folkStock('papa_asada') > 10, make: () => ({ n: 3 + Math.floor(Math.random() * 5) }), title: 'Manos en la despensa',
    text: () => 'Encontraron a alguien de la aldea, que no pasa los diez años, sacando comida de la Nave.',
    opts: (c) => [
      { t: 'Darle más y que se la lleve', go: () => { const k = folkStock('fruto') >= c.n ? 'fruto' : 'papa_asada'; S.inv[k] = Math.max(0, S.inv[k] - c.n); repAdd(10); folkAll('generoso'); return 'Al día siguiente aparece su familia con yuyos de regalo.' + (stockGive({ yuyo: 4 }) || ''); } },
      { t: 'Llevarle a su casa', go: () => { repAdd(3); return 'La familia pide disculpas mil veces.'; } },
      { t: 'Pegarle un buen susto', go: () => { repAdd(-9); folkAll('egoista'); return 'No va a volver. Tampoco nadie de su familia.'; } }] },
  semillas: { w: 3, ok: () => folkHere().length > 0, make: () => ({ v: pick(folkHere()).id }), title: 'Una idea rara',
    text: (c) => `${byId(c.v).name} encontró una planta que nadie conoce y quiere probar qué pasa si la cocina.`,
    opts: (c) => { const v = byId(c.v); return [
      { t: 'Dale, a ver qué sale', go: () => { if (luck(0.55 + v.skill.cocinar * 0.03)) { stockGive({ guiso: 4 }); learn(v, 'cocinar', 90); return 'Es riquísima. Hay guiso para varios.'; } hurtFolk(v, 0.25, 'gripe'); return `No era comida. ${v.name} pasa la noche muy mal.`; } },
      { t: 'Guardarla para estudiar', go: () => { stockGive({ yuyo: 5 }); learn(v, 'curar', 90); return 'Resulta que cura. La agregan a los yuyos.'; } },
      { t: 'Mejor no tocarla', go: () => 'La planta queda donde estaba.' }]; } },
  senal: { w: 3, ok: () => folkHere().length > 1, make: () => ({ v: pick(folkHere()).id }), title: 'Humo en el horizonte',
    text: (c) => `${byId(c.v).name} vio humo lejos y se ofrece para ir a mirar. Tardaría más o menos medio día.`,
    opts: (c) => { const v = byId(c.v); return [{ t: 'Que vaya', go: () => { expedition(v); return `${v.name} prepara una bolsa y sale.`; } }, { t: 'Es muy peligroso', go: () => { if (has(v, 'curioso') || has(v, 'valiente')) remember(v, 'promesa'); return 'El humo se apaga solo al atardecer.'; } }]; } },

  // Sin decisión: pasan y ya
  gripe: { w: 4, ok: () => folkHere().length > 1, run: () => { const l = folkHere(), n = Math.max(1, Math.round(l.length * 0.35)); const s = l.sort((a, b) => (has(b, 'enfermizo') - has(a, 'enfermizo')) || Math.random() - 0.5).slice(0, n); for (const v of s) hurtFolk(v, 0.15, 'gripe'); return `Anda una gripe: ${s.map((v) => v.name).join(', ')} con fiebre. Los yuyos y el reposo ayudan.`; } },
  cosecha: { w: 4, ok: () => true, run: () => { S.picked = {}; return 'Llovió toda la noche y el pasto amaneció lleno de frutos: todas las plantas volvieron a dar.'; } },
  estrellas: { w: 3, ok: () => folkHere().length > 0 && darkness() > 0.5, run: () => { folkAll('estrellas'); return 'Lluvia de estrellas. Dejaron todo y se quedaron mirando el cielo.'; } },
  mascota: { w: 3, ok: () => folkHere().length > 0 && playerOn() && !!S.player.pet, run: () => { const v = pick(folkHere()); remember(v, 'visita'); v.fun = 1; return `${v.name} se hizo un rato para jugar con ${S.player.pet.name || 'tu mascota'}.`; } },
  regalo: { w: 3, ok: () => folkRep() > 60, run: () => { const g = pick([{ papa_asada: 8 }, { yuyo: 6 }, { wood: 60 }, { mermelada: 5 }]); stockGive(g); return `La aldea te mandó un regalo: ${listTxt(g)}.`; } },
  manada: { w: 4, ok: () => !S.peaceful && S.day > 2 && folkHere().length > 1 && heroes().some((h) => wdist(h.x, h.y, folkCache().hub.x, folkCache().hub.y) < 50), run: () => {
    const h = folkCache().hub, a = Math.random() * 7, L = Math.max(1, Math.min(6, Math.floor(S.day / 3))), n = 3 + Math.floor(folkHere().length / 2);
    for (let i = 0; i < n; i++) { const x = h.x + Math.cos(a) * 24 + (Math.random() - 0.5) * 5, y = h.y + Math.sin(a) * 24 + (Math.random() - 0.5) * 5; if (walkableFor(x, y)) spawnCreature(L > 2 && luck(0.4) ? 'stalker' : 'beetle', x, y, L, { angry: true, raid: true }); }
    sfx('alarm'); return 'Una manada se acerca a la base. Que la guardia se prepare.'; } },
};

function tickStories(dt) {
  const f = S.folk;
  if (f.ask) {
    if (!STORIES[f.ask.id] || S.playTime > f.ask.until || !storyValid(f.ask)) { const a = f.ask; f.ask = null; if (STORIES[a.id] && S.playTime > a.until) folkLog(`${STORIES[a.id].title}: nadie respondió a tiempo.`); }
    return;
  }
  if (f.next === undefined) f.next = Math.max(S.playTime + 200, 560);
  if (S.playTime < f.next) return;
  f.next = S.playTime + 230 + Math.random() * 230;
  const ids = Object.keys(STORIES).filter((k) => !(f.last || []).includes(k) && STORIES[k].ok());
  let r = Math.random() * ids.reduce((s, k) => s + STORIES[k].w, 0);
  const id = ids.find((k) => (r -= STORIES[k].w) <= 0);
  if (id) startStory(id);
}
function startStory(id) {
  const f = S.folk, d = STORIES[id];
  f.last = [...(f.last || []), id].slice(-4);
  if (d.run) { folkLog(d.run(), true); return; }
  f.ask = { id, ctx: d.make(), until: S.playTime + 300 };
  sfx('mission');
}
// Si quien la protagoniza ya no está, la historia se cae
const storyValid = (a) => { const c = a.ctx; return !(typeof c.v === 'string' && !byId(c.v)) && !(c.p && !c.p.every(byId)); };
let storyEnd = null;   // lo que pasó con la última decisión, para leerlo
function storyChoose(i) {
  const a = S.folk.ask;
  if (!a || !folkHost() || !storyValid(a)) return;
  const o = STORIES[a.id].opts(a.ctx)[i];
  if (!o || (o.cost && !stockHas(o.cost))) return;
  if (o.cost) stockPay(o.cost);
  S.folk.ask = null;
  const txt = o.go();
  storyEnd = { title: STORIES[a.id].title, txt };
  folkLog(`${STORIES[a.id].title}. ${txt}`); sfx('place');
}
function storyHtml() {
  if (storyEnd) return `<section class="v-hist"><h2>${escapeHtml(storyEnd.title)}</h2><p>${escapeHtml(storyEnd.txt)}</p><div class="actions"><button type="button" class="primary" data-v="storyok">Seguir</button></div></section>`;
  const a = S.folk && S.folk.ask;
  if (!a || !STORIES[a.id] || !storyValid(a)) return '';
  const d = STORIES[a.id], faces = [a.ctx.v, ...(a.ctx.p || [])].map((q) => (typeof q === 'string' ? byId(q) : q)).filter(Boolean);
  return `<section class="v-hist"><h2>${d.title}</h2><div class="v-hcuerpo">${faces.map((v) => faceHtml(v)).join('')}<p>${escapeHtml(d.text(a.ctx))}</p></div>${folkHost() ? '' : '<p class="muted small">Decide quien abrió la sala.</p>'}` +
    `<div class="v-opts">${d.opts(a.ctx).map((o, i) => `<button type="button" data-v="story:${i}"${(o.cost && !stockHas(o.cost)) || !folkHost() ? ' disabled' : ''}>${escapeHtml(o.t)}${o.cost ? `<span class="small">${Object.entries(o.cost).map(([k, n]) => itemLabel(k, n)).join(' ')}</span>` : ''}</button>`).join('')}</div>
    <p class="muted small">Podés pensarlo unos ${Math.max(1, Math.ceil((a.until - S.playTime) / 60))} minutos.</p></section>`;
}

// --------------------------- Viajes ---------------------------

function expedition(v) {
  if (v.task) folkDrop(v);
  v.carry = null; v.in = false; v._path = null; v.away = { until: S.playTime + 240 };
  folkLog(`${v.name} salió a explorar.`, true);
}
function expeditionBack(v, hub) {
  v.away = null; v.x = hub.x + 1; v.y = hub.y + 3.5; v.food = Math.max(0.3, v.food); v.rest = 0.4;
  const sk = v.skill.cuidar + v.skill.recolectar, good = luck(0.62 + sk * 0.025);
  remember(v, 'viaje'); v.fun = 1; learn(v, 'recolectar', 60); learn(v, 'cuidar', 60);
  if (!good) hurtFolk(v, 0.2 + Math.random() * 0.25);
  const g = pick(good ? [{ steel: 12 }, { circuit: 15 }, { yuyo: 10, fruto: 12 }, { copper_plate: 50, iron_plate: 50 }, { gear: 25 }, { cristal: 2 }] : [{ wood: 20 }, { fruto: 8 }, { stone: 30 }]);
  stockGive(g);
  folkLog(`${v.name} volvió ${good ? 'con buenas noticias' : 'con una herida y poca cosa'}: trajo ${listTxt(g)}.`, true);
}

// --------------------------- El panel ---------------------------

let vidaTab = 'comida', vidaWho = null, vidaFrom = null;   // vidaFrom: el edificio desde donde se abrió la ficha
const faceHtml = (v, big) => `<canvas width="72" height="72" data-look="${v.look}"${big ? ' class="grande"' : ''}></canvas>`;
const sorted = (o) => JOB_IDS.slice().sort((a, b) => o.skill[b] - o.skill[a]);
const traitsHtml = (v) => v.traits.map((t) => TRAITS[t].name).join(', ');
const jobNow = (v) => (v.away ? 'Explorando lejos de acá' : v.act || 'Pensando qué hacer');

const priceHtml = (c) => Object.entries(c).map(([k, n]) => `<span class="${avail(k) >= n ? '' : 'bad'}">${itemLabel(k, n)}</span>`).join(' ');
function offerHtml(o) {
  const p = priceOf(o);
  return `<div class="v-persona">${faceHtml(o)}<div><b>${escapeHtml(o.name)}, ${o.age}</b><span class="small">Se destaca en ${sorted(o).slice(0, 2).map((j) => `${JOBS[j].name.toLowerCase()} ${o.skill[j]}`).join(' y ')}</span><span class="small muted">${traitsHtml(o)}</span><span class="small">${priceHtml(p)}</span></div>
    <div class="v-bot"><button type="button" class="small-btn" data-v="hire:${o.id}">Contratar</button></div></div>`;
}
function peopleHtml() {
  if (!S.folk || !S.folk.camp) return '<p>En esta partida no hay ninguna aldea cerca.</p>';
  const l = S.folk.list, beds = folkBeds(), store = FOLK_EATS.reduce((s, k) => s + folkStock(k) * FOODS[k].f, 0);
  let h = '';
  if (playerOn() && nearCamp(S.player.x, S.player.y, 9)) h += `<section class="v-sec"><h2>Buscan trabajo hoy</h2>${S.folk.offers.length ? S.folk.offers.map(offerHtml).join('') : '<p class="muted">Por hoy no queda nadie. Mañana vienen otros.</p>'}</section>`;
  h += `<section class="v-sec"><h2>Tu gente (${l.length} de ${beds} camas)</h2>`;
  if (l.length) {
    const min = Math.floor(store * FOLK_FOOD_TIME / l.length / 60);
    h += `<p class="${min < 10 ? 'bad' : 'muted'} small">Comen de lo guardado en la Nave. Alcanza para unos ${min} minutos.</p>`;
    h += l.map((v) => `<button type="button" class="v-persona" data-v="who:${v.id}">${faceHtml(v)}<div><b>${escapeHtml(v.name)}</b><span class="small muted">${escapeHtml(jobNow(v))}</span>${bar(v.mood, v.mood < 0.3 ? 'bad' : '')}</div><span class="small ${v.mood < 0.3 || health(v) < 0.5 ? 'bad' : ''}">${health(v) < 0.6 ? 'Salud ' + Math.round(health(v) * 100) + ' %' : moodWord(v.mood)}</span></button>`).join('');
  } else h += '<p>En la <b>aldea</b> hay gente que trabaja a cambio de comida. Hacé una <b>Choza</b> en tu base, llevales algo rico y contratá a alguien.</p>';
  const r = folkRep();
  return h + `</section><section class="v-sec"><p class="small">La aldea ${r > 75 ? 'te quiere mucho' : r > 55 ? 'habla bien de vos' : r > 35 ? 'todavía te está conociendo' : 'no confía en vos'}. Con buena fama piden menos por trabajar.</p></section>`;
}
function personHtml(v) {
  const need = (n, x) => `<div class="row"><span>${n}</span><span>${Math.round(x * 100)} %</span></div>${bar(x, x < 0.25 ? 'bad' : '')}`;
  const hp = health(v), ot = S.folk.list.filter((o) => o !== v && Math.abs(rel(v, o)) > 0.02).sort((a, b) => Math.abs(rel(v, b)) - Math.abs(rel(v, a))), sick = untreated(v).length > 0;
  return `<button type="button" class="small-btn" data-v="back">Volver</button>
    <div class="v-ficha">${faceHtml(v, true)}<div><h2>${escapeHtml(v.name)}, ${v.age}</h2><p>${PASTS[v.past][0]}</p><p class="small muted">${escapeHtml(jobNow(v))}</p></div></div>
    <div class="actions"><button type="button" class="small-btn" data-v="talk:${v.id}"${v.away || v.in ? ' disabled' : ''}>Charlar</button>${sick ? `<button type="button" class="small-btn primary" data-v="heal:${v.id}"${avail('yuyo') < 1 ? ' disabled' : ''}>${avail('yuyo') < 1 ? 'Te faltan yuyos' : 'Curar con yuyos'}</button>` : ''}<button type="button" class="small-btn" data-v="casa:${v.id}"${v.bed ? '' : ' disabled'}>Ver su choza</button><button type="button" class="small-btn" data-v="trip:${v.id}"${v.away || hp < 0.7 ? ' disabled' : ''}>Mandar a explorar</button><button type="button" class="small-btn" data-v="bye:${v.id}">${v._bye ? '¿Seguro?' : 'Despedir'}</button></div>
    <section class="v-sec v-corte"><h2>Cómo es</h2>${v.traits.map((t) => `<p class="v-rasgo"><b>${TRAITS[t].name}.</b> ${TRAITS[t].desc}.</p>`).join('')}</section>
    <section class="v-sec"><h2>Ánimo: ${moodWord(v.mood).toLowerCase()}</h2>${bar(v.mood, v.mood < 0.3 ? 'bad' : '')}<ul class="v-ideas">${thoughts(v).map(([t, n]) => `<li><span>${t}</span><b class="${n < 0 ? 'bad' : 'ok'}">${n > 0 ? '+' : ''}${Math.round(n)}</b></li>`).join('')}</ul></section>
    <section class="v-sec"><h2>Necesidades y salud</h2>${need('Comida', v.food)}${need('Descanso', v.rest)}${need('Diversión', v.fun)}${need('Salud', hp)}${v.ills.map((i) => `<p class="small ${i.ok ? 'muted' : 'bad'}">${ILLS[i.k].name}${i.ok ? ', ya con cuidados' : i.k === 'golpe' || i.k === 'hambre' ? '' : ', sin atender'}</p>`).join('')}</section>
    <section class="v-sec"><h2>Trabajo</h2><p class="muted small">Tocá para cambiar cuándo lo hace. El punto marca lo que le gusta: aprende más rápido.</p>${sorted(v).map((j) => `<div class="v-oficio"><div><b>${JOBS[j].name}${v.love[j] ? ` <i class="gusta${v.love[j] > 1 ? ' mucho' : ''}"></i>` : ''}</b><span class="small muted">${JOBS[j].desc}</span></div><span class="v-nivel">${v.skill[j]}</span><button type="button" class="small-btn p${v.prio[j]}" data-v="prio:${v.id},${j}">${PRIO[v.prio[j]]}</button></div>`).join('')}</section>` + kitHtml(v) +
    (ot.length ? `<section class="v-sec"><h2>Con el resto</h2>${ot.map((o) => `<button type="button" class="v-rel" data-v="who:${o.id}">${faceHtml(o)}<b>${escapeHtml(o.name)}</b><span class="small ${rel(v, o) < -0.12 ? 'bad' : ''}">${relWord(v, o)}</span></button>`).join('')}</section>` : '');
}
function diaryHtml() {
  const l = (S.folk && S.folk.log) || [];
  let day = null;
  return '<section class="v-sec">' + (l.length ? l.slice().reverse().map((e) => { const t = e.d !== day ? `<h2>Día ${e.d}</h2>` : ''; day = e.d; return `${t}<p class="v-linea"><span class="muted small">${String(e.h).padStart(2, '0')} h</span> ${escapeHtml(e.txt)}</p>`; }).join('') : '<p>Todavía no pasó nada digno de contar. Dale tiempo.</p>') + '</section>';
}
function vidaBody() {
  const st = storyHtml(), who = vidaWho && S.folk && byId(vidaWho);
  if (who) return st + personHtml(who);
  const tabs = [['comida', 'Comida'], ['gente', 'Gente'], ['aldea', 'Aldea'], ['diario', 'Diario']];
  return st + `<div class="side-tabs v-tabs">${tabs.map(([k, n]) => `<button type="button" class="${vidaTab === k ? 'on' : ''}" data-v="tab:${k}">${n}</button>`).join('')}</div>` + (vidaTab === 'gente' ? peopleHtml() : vidaTab === 'aldea' ? townHtml() : vidaTab === 'diario' ? diaryHtml() : foodHtml());
}
function openPerson(id, from = null) { vidaFrom = from; vidaTab = 'gente'; vidaWho = id; openVida(); }

function peopleAct(act, v) {
  const top = () => { const b = $('vida').querySelector('.modal-box'); if (b) b.scrollTop = 0; $('vida-body').scrollTop = 0; };
  if (act === 'tab') { vidaTab = v; storyEnd = null; return; }
  if (act === 'who') { if (!vidaWho) vidaFrom = null; vidaWho = v; vidaTab = 'gente'; top(); return; }
  if (act === 'back') { vidaWho = null; const e = vidaFrom && S.entities.find((o) => o.id === vidaFrom.id); vidaFrom = null; if (e) { closeModals(); openInspector(e); } top(); return; }
  if (act === 'casa') { const w = byId(v); if (w) showHut(w); return; }
  if (act === 'storyok') { storyEnd = null; return; }
  if (act === 'hire') { hire(v); return; }
  if (!folkHost()) { toast('En línea, esto lo maneja quien abrió la sala.'); return; }
  if (act === 'order') { deliverOrder(); return; }
  if (act === 'reorder') { newOrder(); return; }
  if (act === 'story') { storyChoose(+v); top(); return; }
  const [id, j] = v.split(','), w = byId(id);
  if (!w) return;
  if (act === 'kit') { giveKit(w, j); return; }
  if (act === 'prio') { w.prio[j] = (w.prio[j] + 1) % PRIO.length; if (w.task && w.task.job !== j) return; if (w.task) folkDrop(w); w.wait = 1; }
  else if (act === 'heal') { if (avail('yuyo') >= 1 && untreated(w).length) { takeItem('yuyo', 1); treat(w, true); say(w, '¡Gracias!'); sfx('place'); } }
  else if (act === 'trip') { if (!w.away && health(w) >= 0.7) expedition(w); }
  else if (act === 'talk') {
    if ((w.talkAt || 0) > S.playTime) { toast(`${escapeHtml(w.name)} ya charló con vos hace un rato.`); return; }
    w.talkAt = S.playTime + 480; remember(w, 'tucharla'); w._goalMood = moodTarget(w);
    const bad = thoughts(w).find((t) => t[1] < -4), txt = bad ? `Te cuenta lo que le pesa: «${bad[0].toLowerCase()}».` : pick([`Te cuenta de su vida: «${PASTS[w.past][0].toLowerCase()}»`, 'Se ríen un rato de la vez que se cayó la antena.', 'Te pregunta cómo es vivir entre las estrellas.']);
    toast(`<b>${escapeHtml(w.name)}</b>. ${txt}`); say(w, pick(['Gracias por escuchar.', 'Me hacía falta.', '¿Mañana seguimos?']));
  } else if (act === 'bye') { if (w._bye) { folkLeave(w, 'volvio'); folkLog(`${w.name} volvió a la aldea.`); vidaWho = null; } else { w._bye = true; setTimeout(() => { w._bye = false; }, 4000); } }
}
// Aviso con la historia que espera respuesta
function updateStoryBtn() {
  const b = $('hist-btn'), a = S.folk && S.folk.ask, show = !!(a && playerOn() && !offEarth() && STORIES[a.id] && storyValid(a)) && !anyModalOpen();
  if (b.hidden === show) b.hidden = !show;
  if (show) setText(b, `💬 ${STORIES[a.id].title}`);
}
