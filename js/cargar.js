'use strict';
// =====================================================================
//  Cargar y vaciar máquinas a mano. Todas usan lo mismo: ranuras que se
//  tocan para sacar, y abajo lo que tenés, que se toca para poner.
// =====================================================================

const SOLID_FUELS = ['coal', 'wood', 'solid_fuel'];
const SLOT_QTY = [['1', '1'], ['5', '5'], ['todo', 'Todo']];
const qtyNow = () => (OPT.cuanto === '1' ? 1 : OPT.cuanto === '5' ? 5 : Infinity);

// Las ranuras de una máquina: { name, k, n, max, ok, out, cut(n) }.
// k es lo que tiene adentro, ok lo que acepta, y cut le descuenta n unidades.
function slotsOf(e) {
  const fuel = (max, ok = SOLID_FUELS, name = 'Combustible') => ({ name, fuel: true, k: e.fuel > 0 ? e.fuelType || ok[0] : null, n: e.fuel || 0, max, ok, lit: e.burn > 0, cut(n) { e.fuel -= n; if (e.fuel <= 0) { e.fuel = 0; if (e.fuelType) e.fuelType = null; } } });
  const plain = (name, field, item, max) => ({ name, k: e[field] > 0 ? item : null, n: e[field] || 0, max, ok: [item], cut(n) { e[field] -= n; } });
  const ready = (field, item) => ({ name: 'Listo', out: true, k: e[field] > 0 ? item : null, n: e[field] || 0, ghost: item, ok: [], cut(n) { e[field] -= n; } });
  switch (kindOf(e.type)) {
    case 'furnace': case 'efurnace': {
      const ok = Object.keys(SMELT).filter((k) => hasTech(SMELT[k].tech) && !FLUIDS.has(k) && !SMELT[k].cook === !BUILDINGS[e.type].cook);
      const list = [{ name: BUILDINGS[e.type].cook ? 'Para cocinar' : 'Para fundir', k: e.inCount ? e.inType : null, n: e.inCount, max: 50, ok, cut(n) { e.inCount -= n; if (e.inCount <= 0) { e.inCount = 0; e.inType = null; e.prog = 0; } } }];
      if (!BUILDINGS[e.type].power) list.push(fuel(20));
      list.push({ name: 'Listo', out: true, k: e.outCount ? e.outType : null, n: e.outCount, ghost: e.inType && SMELT[e.inType] ? SMELT[e.inType].out : null, ok: [], cut(n) { e.outCount -= n; if (e.outCount <= 0) { e.outCount = 0; e.outType = null; } } });
      return list;
    }
    case 'assembler': case 'assembler2': case 'chem': {
      const r = e.recipe && RECIPES[e.recipe];
      if (!r) return [];
      const list = Object.entries(r.in).map(([k, need]) => ({ name: `${need} por vez`, k: e.buf[k] ? k : null, n: e.buf[k] || 0, need, max: need * 5, ghost: k, ok: [k], cut(n) { e.buf[k] -= n; if (e.buf[k] <= 0) delete e.buf[k]; } }));
      list.push(ready('out', r.out));
      if (r.alt) list.push(ready('out2', r.alt.out));
      return list;
    }
    case 'lab': return PACKS.filter((p) => e.packs[p] || avail(p) >= 1 || (S.research.current && TECHS[S.research.current].packs.includes(p)))
      .map((p) => ({ name: ITEMS[p].name.replace('Ciencia ', ''), k: e.packs[p] ? p : null, n: e.packs[p] || 0, max: 20, ghost: p, ok: [p], cut(n) { e.packs[p] -= n; } }));
    case 'miner': return e.type === 'miner' ? [fuel(20)] : [];
    case 'eminer': return e.type === 'eminer' && minerOnUranium(e) ? [plain('Ácido', 'acid', 'sulfuric_acid', 20)] : [];
    case 'generator': case 'boiler': return [fuel(20)];
    case 'reactor': return [fuel(10, ['fuel_cell'], 'Celdas'), ready('spent', 'used_cell')];
    case 'turret': return [{ name: 'Munición', k: e.ammo ? e.ammoType || 'ammo' : null, n: e.ammo, max: 20, ok: Object.keys(TURRET_AMMO), cut(n) { e.ammo -= n; } }];
    case 'flameturret': return [plain('Petróleo', 'fuel', 'oil', 50)];
    case 'artillery': return [plain('Proyectiles', 'ammo', 'artillery_shell', 10)];
    case 'purifier': return [plain('Filtros', 'filters', 'air_filter', 20)];
    case 'uplink': return [plain('Cargas', 'charges', 'orbital_charge', 10)];
    case 'vehicle': {
      const gun = VEHICLES[e.type].gun, list = [fuel(20, ['coal', 'wood', 'solid_fuel', 'rocket_fuel'])];
      if (gun && !gun.laser) list.push(plain('Munición', 'ammo', gun.ammo, 50));
      return list;
    }
    default: return [];
  }
}

// --------------------------- Poner y sacar ---------------------------

function slotTake(e, s, max = Infinity) {
  const n = Math.min(Math.floor(s.n), max), k = s.k;
  if (!k || n <= 0) return 0;
  s.cut(n); giveItem(k, n);
  const h = sizeOf(e.type) / 2;
  gainFx(k, n, e.x + (isVehicle(e.type) ? 0 : h), e.y + (isVehicle(e.type) ? 0 : h));
  return n;
}
// Pone k donde va. Si esa ranura tiene otra cosa, la cambia: lo que había vuelve a tu mochila.
function slotPut(e, k, max = Infinity) {
  if (avail(k) < 1) return 0;
  const s = slotsOf(e).find((q) => q.ok.includes(k));
  if (s && s.k && s.k !== k) slotTake(e, s);
  return depositTo(e, k, max);
}
// Qué ponerle a una ranura vacía si no elegiste: lo mismo que venía haciendo, o lo que más tengas
function slotBest(e, s) {
  if (s.k) return avail(s.k) >= 1 ? s.k : null;
  const have = s.ok.filter((k) => avail(k) >= 1);
  if (s.ok.length === 1) return have[0] || null;
  if (s.fuel) return have[0] || null;
  if (!s.ok.some((k) => SMELT[k])) return have[0] || null;
  const same = have.find((k) => SMELT[k] && SMELT[k].out === (e.outType || e._made));
  // Si ya le llega mineral solo, no se le mezcla otra cosa: una piedra suelta frenaba toda la línea
  if (same || S.entities.some((m) => m !== e && DIRS[m.dir] && ['miner', 'eminer', 'belt', 'inserter'].includes(kindOf(m.type)) && at(frontCell(m).x, frontCell(m).y) === e)) return same || null;
  const ores = have.filter((k) => k !== 'iron_plate' && avail(k) >= SMELT[k].n).sort((a, b) => avail(b) - avail(a));
  return ores.find((k) => k !== 'stone') || (e._made && e._made !== 'brick' ? null : ores[0]) || null;
}
// Todo en un toque: recoge lo listo y completa lo que falte. share reparte entre varias máquinas.
function serviceMachine(e, share = 1) {
  let got = 0, put = 0;
  if (e.outType) e._made = e.outType;
  const plan = slotsOf(e).filter((s) => !s.out).map((s) => [s, slotBest(e, s)]);
  for (const s of slotsOf(e)) if (s.out) got += slotTake(e, s);
  for (const [s, k] of plan) {
    if (!k) continue;
    // Con poco combustible no se gasta todo en la primera máquina
    const spare = s.fuel && avail(k) <= 10 ? Math.ceil(avail(k) / 2) : avail(k);
    put += depositTo(e, k, Math.max(1, Math.floor(spare / share)));
  }
  if (got || put) netTouch(e);
  return { got, put };
}
const twinsNear = (e) => (isVehicle(e.type) ? [e] : S.entities.filter((x) => x.type === e.type && x.recipe === e.recipe && inReach(x.x, x.y) && (!multiBase() || fOf(x) === fOf(e)) && slotsOf(x).length));
function serviceMany(list) {
  let got = 0, put = 0;
  list.forEach((e, i) => { const r = serviceMachine(e, list.length - i); got += r.got; put += r.put; });
  if (!got && !put) {
    const miss = slotsOf(list[0]).filter((s) => !s.out && !s.k);
    toast(miss.length ? `No tenés nada para ponerle: ${miss.map(slotWant).join(' y ')}.` : 'Está completa: no hay nada para poner ni recoger.');
  } else sfx('place');
}
const slotWant = (s) => (s.fuel && s.ok.includes('coal') ? 'le falta carbón o madera' : `le falta ${s.ok.slice(0, 2).map((k) => ITEMS[k].name.toLowerCase()).join(' o ')}`);

// --------------------------- El panel ---------------------------

function machineState(e, slots) {
  const kind = kindOf(e.type), empty = slots.find((s) => !s.out && !s.k), out = slots.find((s) => s.out);
  if (kind === 'furnace' || kind === 'efurnace') {
    const r = e.inType && SMELT[e.inType], cook = BUILDINGS[e.type].cook;
    if (e.outCount >= 10) return ['bad', 'Frenado: recogé lo que está listo'];
    if (e.active) return ['ok', cook ? 'Cocinando' : 'Fundiendo'];
    if (!r) return ['bad', `Falta algo para ${cook ? 'cocinar' : 'fundir'}`];
    if (e.inCount < r.n) return ['bad', `Necesita ${r.n} juntos para ${cook ? 'cocinar' : 'fundir'}`];
    return ['bad', BUILDINGS[e.type].power ? 'Falta electricidad' : e.fuel || e.burn > 0 ? 'Arrancando' : 'Falta combustible'];
  }
  if (e.recipe) {
    if (e.active) return ['ok', { farm: 'Creciendo', kitchen: 'Cocinando' }[e.type] || 'Fabricando'];
    if (out && out.n >= 10) return ['bad', 'Frenada: recogé lo que está listo'];
    const lack = slots.filter((s) => s.need && s.n < s.need).map((s) => ITEMS[s.ok[0]].name.toLowerCase());
    return ['bad', lack.length ? `Falta ${lack.join(' y ')}` : 'Falta electricidad'];
  }
  if (empty && !(empty.lit)) return ['bad', slotWant(empty).replace('le falta', 'Falta')];
  return null;
}
const slotFlash = { id: null, at: 0 };   // la ranura que acaba de cambiar da un saltito
function slotHtml(e, s, i) {
  const k = s.k || s.ghost || s.ok[0], flash = slotFlash.id === e.id + ':' + i && performance.now() - slotFlash.at < 260;
  return `<button type="button" class="ranura${s.k ? '' : ' vacia'}${s.out ? ' lista' : ''}${s.lit ? ' prendida' : ''}${flash ? ' salta' : ''}" data-act="ranura" data-v="${i}"${s.k ? ` data-drag="${s.k}"` : ''} aria-label="${s.name}: ${s.k ? `${s.n} de ${ITEMS[s.k].name}, tocá para sacar` : 'vacío'}">` +
    `<span class="r-ico">${k ? itemImg(k) : ''}<b>${s.k ? s.n : ''}</b></span><span class="r-nom">${s.name}</span></button>`;
}
function loadPanel(e) {
  const slots = slotsOf(e);
  if (!slots.length) return '';
  const ins = slots.map((s, i) => [s, i]).filter(([s]) => !s.out), outs = slots.map((s, i) => [s, i]).filter(([s]) => s.out);
  const time = e.inType && SMELT[e.inType] ? SMELT[e.inType].time : e.recipe ? RECIPES[e.recipe].time : 0;
  let h = `<div class="carga"><div><div class="ranuras">${ins.map(([s, i]) => slotHtml(e, s, i)).join('')}` +
    (outs.length ? `<span class="r-flecha"><i style="width:${time ? Math.min(100, Math.round((e.prog || 0) / time * 100)) : 0}%"></i></span>${outs.map(([s, i]) => slotHtml(e, s, i)).join('')}` : '') + '</div>';
  const st = machineState(e, slots);
  if (st) h += `<p class="r-estado ${st[0]}">${st[1]}</p>`;
  const near = twinsNear(e).length, need = guideFor(e);
  h += `<div class="actions"><button type="button" class="primary${need ? ' guia' : ''}" data-act="cargar">${outs.length ? 'Recoger y cargar' : 'Cargar'}</button>` +
    (near > 1 ? `<button type="button" data-act="cargartodas">Las ${near} de acá cerca</button>` : '') + '</div></div>';
  const mine = [...new Set(ins.flatMap(([s]) => s.ok))].filter((k) => avail(k) >= 1);
  h += `<div><div class="r-tenes"><span>${mine.length ? 'Tocá algo tuyo para ponerlo' : 'No tenés nada que sirva acá'}</span>${mine.length || slots.some((s) => s.k) ? qtyHtml() : ''}</div>`;
  if (mine.length) h += `<div class="r-bolsa">${mine.map((k) => tileHtml('poner', k, avail(k), `Poner ${ITEMS[k].name}`)).join('')}</div>`;
  return h + '</div></div>';
}
const tileHtml = (act, k, n, title, drag) => `<button type="button" class="ficha" data-act="${act}" data-v="${k}"${drag ? ` data-drag="${k}"` : ''} title="${title}">${itemImg(k)}<b>${fmt(Math.floor(n))}</b></button>`;
const qtyHtml = () => `<span class="r-cuanto" role="group" aria-label="De a cuántos">${SLOT_QTY.map(([v, l]) => `<button type="button" class="${(OPT.cuanto || 'todo') === v ? 'on' : ''}" data-act="cuanto" data-v="${v}">${l}</button>`).join('')}</span>`;

// Los botones del panel. Devuelve true si la acción era de acá.
const LOAD_ACTS = new Set(['ranura', 'cargar', 'cargartodas', 'poner', 'ctake', 'cput', 'empty']);
function loadAct(e, act, v) {
  const mark = (i) => { slotFlash.id = e.id + ':' + i; slotFlash.at = performance.now(); };
  const max = qtyNow();
  switch (act) {
    case 'cuanto': OPT.cuanto = v; saveOpt(); return true;
    case 'cargar': serviceMany([e]); return true;
    case 'cargartodas': serviceMany(twinsNear(e)); return true;
    case 'ranura': {
      const s = slotsOf(e)[+v];
      if (!s) return true;
      if (s.k) { if (slotTake(e, s, max)) sfx('click'); } else if (!s.out) {
        const k = slotBest(e, s);
        if (k && slotPut(e, k, max)) sfx('place'); else toast(`No tenés nada para esa ranura: ${slotWant(s)}.`);
      }
      mark(v);
      return true;
    }
    case 'poner': {
      const i = slotsOf(e).findIndex((s) => s.ok.includes(v));
      if (slotPut(e, v, max)) { sfx('place'); mark(i); } else toast('No entra más de eso.');
      return true;
    }
    case 'ctake': if (withdrawFrom(e, v, max)) sfx('click'); return true;
    case 'cput': if (depositTo(e, v, max)) sfx('place'); else toast('No entra más.'); return true;
  }
  return false;
}

// Si está lejos, el personaje va y hace lo que le pediste al llegar
let errand = null;
function goAndDo(e, act, v) {
  stopPlayerTasks();
  walkTo(Math.floor(e.x), Math.floor(e.y), REACH - 2);
  errand = { e, act, v, at: performance.now() };
  toast('Está lejos. Va para allá y lo hace al llegar.');
}
function tickErrand() {
  if (!errand) return;
  const { e, act, v, at } = errand;
  if (e._dead || inspected !== e || performance.now() - at > 30000) { errand = null; return; }
  if (inReach(Math.floor(e.x), Math.floor(e.y))) { errand = null; inspectorAct(act, v); }
}

// --------------------------- Tocar sin equivocarse ---------------------------
// El botón actúa al levantar el dedo y solo si no se movió: así deslizar la lista no
// carga ni saca nada. Mientras el dedo está apoyado, el panel no se redibuja.

let press = null;
const pressing = () => !!press && performance.now() - press.at < 4000;
function onTap(box, sel, fn) {
  box.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const b = ev.target.closest(sel);
    press = b && !b.disabled ? { b, fn, id: ev.pointerId, x: ev.clientX, y: ev.clientY, at: performance.now(), shift: ev.shiftKey } : null;
  });
}
window.addEventListener('pointermove', (ev) => { if (press && ev.pointerId === press.id && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 12) press = null; }, true);
window.addEventListener('pointercancel', () => { press = null; }, true);
window.addEventListener('pointerup', (ev) => {
  const p = press;
  press = null;
  if (p && ev.pointerId === p.id && !(drag && drag.on)) p.fn(p.b, p);
}, true);
