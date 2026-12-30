'use strict';
// =====================================================================
//  Quién está en cada lugar: al tocar un edificio se ve la gente que
//  duerme, trabaja, descansa o se junta ahí, y cada fila abre su ficha.
//  Solo mira la partida: no guarda ni cambia nada.
// =====================================================================

function folkRow(v, note) {
  const hp = health(v), low = hp < 0.6;
  return `<button type="button" class="v-persona" data-act="persona" data-v="${v.id}">${faceHtml(v)}<div><b>${escapeHtml(v.name)}</b><span class="small muted">${escapeHtml(note || jobNow(v))}</span></div>` +
    `<span class="small ${v.mood < 0.3 || hp < 0.5 ? 'bad' : ''}">${low ? `Salud ${Math.round(hp * 100)} %` : moodWord(v.mood)}</span></button>`;
}
const folkGroup = (title, list, note) => (list.length ? `<div class="pick-title">${title}</div>${list.map((v) => folkRow(v, note && note(v))).join('')}` : '');
const folkListBtn = () => `<div class="actions"><button type="button" data-act="gente">Ver a toda tu gente (${S.folk.list.length})</button></div>`;
const folkNear = (e, r) => { const h = sizeOf(e.type) / 2; return S.folk.list.filter((v) => !v.away && wdist(v.x, v.y, e.x + h, e.y + h) < h + r); };
// Quién tiene una tarea en este edificio. Curar y hacer la ronda no son de ningún edificio
const folkAtWork = (e) => S.folk.list.filter((v) => v.task && !v.away && !v.task.heal && !v.task.guard && at(v.task.x, v.task.y) === e);
const FUN_ACTS = new Set(['Jugando a las bochas', 'Tocando música', 'Pasando el rato']);

function whoHtml(e) {
  if (!folkOn()) return '';
  const l = S.folk.list, c = folkCache(), info = (t) => `<p class="muted small">${t}</p>`;
  if (e.type === 'hut') {
    const own = l.filter((v) => v.bed === e.id), free = BUILDINGS.hut.beds - own.length;
    let h = folkGroup(`Duermen acá (${own.length} de ${BUILDINGS.hut.beds} camas)`, own);
    if (own.length === 2) h += row('Cómo se llevan', relWord(own[0], own[1]).toLowerCase());
    if (!own.length) h += '<p>Todavía no duerme nadie acá.</p>';
    if (free > 0) h += info(`${free > 1 ? `Hay ${free} camas libres` : 'Queda una cama libre'}. Quien contrates en la aldea la ocupa sin que hagas nada.`);
    return h + (l.length > own.length ? folkListBtn() : '');
  }
  if (e.type === 'enfermeria') {
    const inBed = folkNear(e, 3).filter((v) => v.in && health(v) < 0.65), ill = l.filter((v) => !inBed.includes(v) && (untreated(v).length || health(v) < 0.6));
    const what = (v) => v.ills.map((i) => ILLS[i.k].name + (i.ok ? ' (con cuidados)' : '')).join(', ');
    return folkGroup('Descansan acá', inBed, what) + folkGroup('Necesitan cuidados', ill, what) +
      (inBed.length || ill.length ? '' : '<p>Nadie necesita cuidados ahora.</p>') +
      info(c.infirmary && c.infirmary !== e ? 'Tu gente usa la otra enfermería: con una alcanza.' : BUILDINGS.enfermeria.desc);
  }
  if (e.type === 'mesa' || e.type === 'bochas') {
    const here = folkNear(e, 3).filter((v) => !v.moving && FUN_ACTS.has(v.act)), first = (e.type === 'mesa' ? c.tables : c.games)[0];
    return (folkGroup('Acá ahora', here) || '<p>Ahora no hay nadie.</p>') +
      info(first && first !== e ? 'Tu gente se junta en la otra, la primera que hiciste.' : BUILDINGS[e.type].desc);
  }
  if (e.type === 'cantero') return row('Canteros en la base', c.flowers) + row('Ánimo de tu gente', `<span class="ok">+${Math.min(6, c.flowers * 2)}</span>`) + info(BUILDINGS.cantero.desc);
  if (e.type === 'hub') return folkGroup('Sin cama: duermen en el piso', l.filter((v) => !v.bed)) + (l.length ? folkListBtn() : '');
  return folkGroup('Trabajan acá', folkAtWork(e), (v) => (v._path && v._path.length ? 'Viene en camino' : JOBS[v.task.job].doing));
}

// De la ficha de una persona a su choza
function showHut(v) {
  const e = S.entities.find((o) => o.id === v.bed);
  if (!e) return;
  closeModals();
  followCam = false;
  view.x = (e.x + 1) * TILE; view.y = (e.y + 1) * TILE + (cw < 760 ? ch * 0.2 / view.zoom : 0);   // en el celular el panel tapa la mitad de abajo
  clampView();
  openInspector(e);
}
