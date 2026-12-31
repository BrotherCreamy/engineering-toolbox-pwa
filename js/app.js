'use strict';
/* Datum shell: routing on the URL hash, home page, search, favourites, preferences, offline support. */

/* Tools on the build list that are not written yet. Shown on the home page so the roadmap is visible.
   Standards and reference tables sit inside the category they belong to, not in a category of their own. */
const PLANNED = {
  mechanical: {
    'Structures': ['Shared 2D structure simulator behind the beam, truss and frame tools', 'Stress, strain and Mohr\'s circle', 'Column buckling', 'Shaft torsion and combined loading', 'Fatigue (Goodman)', 'Natural frequency and vibration'],
    'Fasteners and joints': ['Fillet weld group strength', 'Press and shrink fits', 'UNC and UNF threads', 'Pipe threads', 'Trapezoidal and ACME threads', 'Counterbore and countersink sizes', 'Nuts and washers', 'Circlips', 'Dowel and spring pins', 'Keys and keyways', 'O-rings and grooves'],
    'Fits and tolerances': ['ISO 2768 general tolerances', 'GD&T symbols', 'Surface roughness', 'Welding symbols', 'Drawing standards'],
    'Sections and materials': ['Bearing dimension tables', 'Steel sections', 'Pipe sizes and schedules', 'Flanges', 'T-slot aluminium profiles', 'Material properties'],
    'Machine elements': ['Springs', 'Gear geometry and ratios', 'Belt and chain drives', 'Bearing life', 'Drive sizing', 'Motion profiles', 'Machining speeds and feeds', 'Sheet metal bend allowance', 'Mass of shapes and stock'],
    'Fluids and thermal': ['Pneumatic cylinder force and air use', 'Hydraulic cylinder and pump', 'Pipe pressure drop', 'Orifice flow, Cv and Kv', 'Pump and fan power', 'Heat transfer', 'Thermal expansion', 'Pressure vessels', 'Pneumatic and hydraulic symbols', 'ISO cylinder dimensions', 'Compressed air quality']
  },
  electrical: {
    'Circuit analysis': ['Shared circuit simulation framework behind the filter, amplifier and converter tools', 'Thevenin and Norton', 'Star-delta transform', 'AC phasors and impedance', 'RLC transient and resonance', 'Resistor colour code, series and parallel'],
    'Filters': ['Multiple-feedback active filters', 'Digital filters and biquad coefficients'],
    'Amplifiers and signal conditioning': ['Bridge and load cell front end', 'RTD and thermocouple conditioning', '4 to 20 mA loop design', 'Current sensing', 'Comparator with hysteresis', 'ADC front end and error budget', 'Noise calculator', 'Integrator and differentiator'],
    'Power electronics': ['SEPIC, flyback and forward converters', 'Snubber design', 'Inductor and transformer magnetics', 'Rectifier and bulk capacitor', 'Linear regulator and LDO', 'Loop compensation', 'H-bridge and motor drive sizing', 'Heatsink selection'],
    'Energy systems': ['Battery pack design', 'Cable sizing and voltage drop', 'Three-phase power', 'Power factor correction', 'Motor current and starter sizing', 'Transformer sizing', 'Fault current'],
    'Industrial controls': ['Analog scaling', 'PID tuning helper', 'Encoder resolution and gearing', 'Safety distance (ISO 13855)', 'Performance level (ISO 13849)', 'Enclosure heat dissipation'],
    'Digital': ['Number bases and bitwise', 'IP subnet', 'CRC and checksum', '555 timer', 'PCB trace width', 'LED resistor'],
    'Standards and data': ['IP and IK ratings', 'Wire colour codes', 'Cable current ratings', 'Breaker and fuse curves', 'Connector pinouts', 'Motor frame sizes', 'Utilisation categories', 'Schematic symbols', 'E-series values and SMD codes', 'IEC 61131-3 data types', 'Hazardous area zones']
  },
  civil: {
    'Hydraulics and drainage': ['Pipe flow (Hazen-Williams)', 'Stormwater runoff (rational method)'],
    'Concrete': ['Rebar area, spacing and weight', 'RC beam and slab check', 'Concrete mix'],
    'Structures and soil': ['Steel beam selector', 'Timber span', 'Pad footing bearing pressure', 'Soil bearing capacity', 'Earth pressure and retaining wall', 'Load combinations'],
    'Survey and roads': ['Slope, grade and batter', 'Road curves', 'Earthworks cut and fill'],
    'Materials and data': ['Rebar and mesh sizes', 'Concrete and steel grades', 'Soil classification']
  },
  building: {
    'Carpentry': ['Decking and cladding boards', 'Sheet materials take-off', 'Hip and valley rafters', 'Roof sheeting and tiles', 'Squaring a set-out', 'Brick and block quantities', 'Paint and render coverage', 'Insulation R-values', 'Timber span tables'],
    'Plumbing': ['Pipe sizing by flow and velocity', 'Tank volume and fill time', 'Hot water heat-up time', 'Pump head and pressure', 'Gutter and downpipe sizing', 'Gas pipe sizing', 'Fixture loading units', 'Expansion of pipe runs'],
    'Electrical installation': ['Maximum demand', 'Cable current ratings', 'Conduit fill', 'Circuit breaker and RCD selection', 'Lighting layout', 'Earth fault loop impedance', 'Switchboard load schedule']
  },
  conversions: { 'Units': ['Fraction, decimal inch and mm', 'Hardness', 'AWG, SWG and mm²', 'Sheet metal gauge', 'Angle, taper and slope', 'Thermocouple and RTD lookup'], 'General': ['Constants and SI prefixes', 'Geometry and trig formulas'] }
};
const plannedCount = Object.values(PLANNED).reduce((n, c) => n + Object.values(c).reduce((m, a) => m + a.length, 0), 0);

const STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2l2.4 5 5.4.7-4 3.8 1 5.4L10 14.5 5.2 17.1l1-5.4-4-3.8 5.4-.7z" stroke-linejoin="round"/></svg>';
const BACK = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const main = $('#main'), side = $('#side'), q = $('#q'), hits = $('#hits');
let cleanup = null, editFavs = false, hitIdx = 0, hitList = [], swState = 'none', installEvt = null, curTool = null, curFav = null, favForm = null, booting = true, barTimer = 0;
const hostTheme = document.documentElement.getAttribute('data-theme');

/* ---------- favourites ----------
   A favourite is a named, saved setup: { k, tool, name, state }. state is a copy of that tool's saved inputs,
   so opening the favourite puts the same values back in the fields. One tool can have several favourites.
   Older versions stored a plain list of tool ids; those are converted the first time they are read. */
const stateKey = id => (id === 'circuit-sim' ? 'sim' : 'in.' + id);
const clone = x => (x == null ? null : JSON.parse(JSON.stringify(x)));
function favs() {
  const raw = store.get('favs', []); let old = false;
  const out = raw.map(f => { if (typeof f !== 'string') return f; old = true; const t = toolById(f); return t ? { k: f, tool: f, name: t.name, state: clone(store.get(stateKey(f), null)) } : null; }).filter(f => f && toolById(f.tool));
  if (old) store.set('favs', out);
  return out;
}
const favsOf = id => favs().filter(f => f.tool === id);
const favByKey = k => favs().find(f => f.k === k);
function addFav(tool, name) {
  const f = favs(), n = { k: 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), tool, name: name || toolById(tool).name, state: clone(store.get(stateKey(tool), null)) };
  f.push(n); store.set('favs', f); return n;
}
function removeFav(k) {
  const f = favs(), i = f.findIndex(x => x.k === k); if (i < 0) return;
  const gone = f.splice(i, 1)[0]; store.set('favs', f);
  toast(`Removed "${gone.name}"`, 'Undo', () => { const g = favs(); g.splice(Math.min(i, g.length), 0, gone); store.set('favs', g); $('#toast').hidden = true; redraw(); });
}
/* A short line of the saved values, for the favourite's card */
function favSummary(f) {
  const t = toolById(f.tool), st = f.state; if (!t.spec || !st) return '';
  const parts = [];
  for (const i of t.spec.inputs) {
    if (i.type && i.type !== 'num' && i.type !== 'eng') continue;
    let vis = true; try { vis = !i.show || i.show(st); } catch (e) {}
    if (!vis || st[i.k] === undefined || st[i.k] === '') continue;
    parts.push(`${st[i.k]}${i.dim ? ' ' + ((st._u && st._u[i.k]) || i.unit) : i.unit ? ' ' + i.unit : ''}`);
    if (parts.length === 4) break;
  }
  return parts.join(', ');
}
const starBtn = id => { const n = favsOf(id).length; return `<button type="button" class="star${n ? ' on' : ''}" data-star="${id}" aria-pressed="${!!n}" aria-label="${n ? 'Remove favourite' : 'Add to favourites'}" title="${n ? 'In favourites' : 'Add to favourites'}">${STAR}</button>`; };
const catName = id => CATS.find(c => c.id === id).name;

function card(t) {
  return `<div class="card${favsOf(t.id).length ? ' fav' : ''}"><a href="#${t.id}"><b>${esc(t.name)}</b>${t.ref ? '<i class="ref">Reference</i>' : ''}<span>${esc(t.desc)}</span></a>${starBtn(t.id)}</div>`;
}
function favCard(f, edit) {
  const t = toolById(f.tool), sum = favSummary(f), sub = f.name !== t.name ? `<i class="ref">${esc(t.name)}</i>` : '';
  if (edit) return `<div class="card fav edit"><label class="lab" for="fn-${f.k}">Name${sub ? ' for ' + esc(t.name) : ''}</label><div class="mv"><input class="inp" id="fn-${f.k}" data-rename="${f.k}" type="text" maxlength="60" value="${esc(f.name)}">
    <button type="button" data-mv="-1" data-k="${f.k}" aria-label="Move ${esc(f.name)} earlier">←</button><button type="button" data-mv="1" data-k="${f.k}" aria-label="Move ${esc(f.name)} later">→</button><button type="button" data-unfav="${f.k}">Remove</button></div></div>`;
  return `<div class="card fav"><a href="#f-${f.k}"><b>${esc(f.name)}</b>${sub}<span>${esc(sum || t.desc)}</span></a><button type="button" class="star on" data-unfav="${f.k}" aria-label="Remove ${esc(f.name)} from favourites" title="Remove favourite">${STAR}</button></div>`;
}
/* The strip under a tool's heading: save the current values as a favourite, or manage the one that is open */
function paintFavBar() {
  const bar = $('#favbar'), t = curTool; if (!bar || !t) return;
  const af = curFav ? favByKey(curFav) : null, others = favsOf(t.id).filter(f => !af || f.k !== af.k);
  let h;
  if (favForm) {
    const n = favsOf(t.id).length;
    h = `<form id="favform" class="favform"><label for="fav-name">${favForm === 'rename' ? 'Rename this favourite' : 'Name for this favourite'}</label><input id="fav-name" class="inp" type="text" maxlength="60" autocomplete="off" value="${esc(favForm === 'rename' && af ? af.name : n ? t.name + ' ' + (n + 1) : t.name)}">
      <button type="submit" class="btn pri">Save</button><button type="button" class="btn" id="fav-cancel">Cancel</button></form>`;
  } else if (af) {
    const dirty = af.state != null && JSON.stringify(store.get(stateKey(t.id), null)) !== JSON.stringify(af.state);
    h = `<span class="favname">${STAR}<b>${esc(af.name)}</b></span>` + (dirty ? '<span class="pill warn">Values changed</span><button type="button" class="btn pri" id="fav-update">Update saved values</button>' : '<span class="pill good">Saved values loaded</span>') +
      '<button type="button" class="btn" id="fav-rename">Rename</button><button type="button" class="btn" id="fav-new">Save as new</button><button type="button" class="btn" id="fav-remove">Remove</button>';
  } else h = `<button type="button" class="btn" id="fav-new">${STAR} Save as favourite</button>`;
  if (others.length && !favForm) h += `<span class="favothers">${af ? 'Also saved' : 'Saved'}: ${others.map(f => `<a class="chip" href="#f-${f.k}">${esc(f.name)}</a>`).join('')}</span>`;
  bar.innerHTML = h;
  if (favForm) { const i = $('#fav-name'); i.focus(); i.select(); }
}
function catSection(c) {
  const ts = TOOLS.filter(t => t.cat === c.id), subs = [...new Set(ts.map(t => t.sub))];
  return `<section class="sec" id="sec-${c.id}"><h2>${c.name} <small>${ts.length} ${ts.length === 1 ? 'tool' : 'tools'}</small></h2>` +
    subs.map(s => `<div class="sub">${esc(s)}</div><div class="cards">${ts.filter(t => t.sub === s).map(t => card(t)).join('')}</div>`).join('') + '</section>';
}
function roadmap(only) {
  const cats = CATS.filter(c => !only || c.id === only);
  const n = cats.reduce((a, c) => a + Object.values(PLANNED[c.id]).reduce((m, x) => m + x.length, 0), 0);
  return `<details class="road"><summary>Coming next: ${n} more planned</summary>` + cats.map(c => Object.keys(PLANNED[c.id]).map(s =>
    `<div class="grp"><b>${c.name} / ${esc(s)}</b><p>${PLANNED[c.id][s].map(esc).join(', ')}</p></div>`).join('')).join('') + '</details>';
}
function renderHome(cat) {
  const f = favs(), rec = store.get('recent', []).map(toolById).filter(Boolean).slice(0, 6);
  curTool = null;
  document.title = 'Datum engineering toolbox';
  main.innerHTML = `<div class="wrap">
    <div class="hero"><div><h1>Engineering toolbox</h1><p>Calculators and standards references for mechanical, electrical, civil and building work. Every calculation runs on this device.</p></div>
      <div class="count">${TOOLS.length} tools ready<br>${plannedCount} planned</div></div>
    <div class="chips" role="navigation" aria-label="Categories"><a class="chip${cat ? '' : ' on'}" href="#">All</a>${CATS.map(c => `<a class="chip${cat === c.id ? ' on' : ''}" href="#cat-${c.id}">${c.name}</a>`).join('')}</div>
    ${cat ? '' : `<section class="sec"><h2>Favourites ${f.length ? `<button type="button" class="linkbtn" id="editfav">${editFavs ? 'Done' : 'Edit'}</button>` : ''}</h2>
      ${f.length ? `<div class="cards">${f.map(x => favCard(x, editFavs)).join('')}</div>` : '<div class="empty">Open a tool and choose Save as favourite. A favourite keeps the values in the fields and can have its own name, so one tool can be saved several times.</div>'}</section>
    ${rec.length ? `<section class="sec"><h2>Recent</h2><div class="chips">${rec.map(t => `<a class="chip" href="#${t.id}">${esc(t.name)}</a>`).join('')}</div></section>` : ''}`}
    ${CATS.filter(c => !cat || c.id === cat).map(catSection).join('')}
    ${roadmap(cat)}</div>`;
}
function renderTool(t, af) {
  document.title = (af ? af.name + ' | ' : '') + t.name + ' | Datum';
  curTool = t; curFav = af ? af.k : null; favForm = null;
  store.set('recent', [t.id, ...store.get('recent', []).filter(x => x !== t.id)].slice(0, 8));
  main.innerHTML = `<div class="wrap"><div class="thead"><a class="iconbtn back" href="#cat-${t.cat}" aria-label="Back to ${catName(t.cat)}">${BACK}</a>
    <div class="tt"><div class="eyebrow"><a href="#cat-${t.cat}">${catName(t.cat)}</a> / ${esc(t.sub)}${t.ref ? ' / Reference' : ''}${t.std ? ' / ' + esc(t.std) : ''}</div><h1>${esc(t.name)}</h1><p>${esc(t.desc)}</p></div>
    <div class="undo"><button type="button" class="iconbtn" id="undo" aria-label="Undo" title="Undo (Ctrl+Z)">${UNDO}</button><button type="button" class="iconbtn" id="redo" aria-label="Redo" title="Redo (Ctrl+Y)">${REDO}</button></div></div>
    <div class="favbar" id="favbar"></div><div id="tool"></div></div>`;
  const root = $('#tool');
  histOf(stateKey(t.id)); histBase = true;
  try { if (t.spec) calcPage(root, t); else cleanup = t.render(root) || null; }
  catch (e) { root.innerHTML = `<div class="msg bad">This tool failed to load: ${esc(e.message)}</div>`; }
  histBase = false; paintUndo();
  if (af && af.state == null) { af.state = clone(store.get(stateKey(t.id), null)); store.set('favs', favs()); }
  paintFavBar();
  /* keep the "values changed" marker in step with the fields */
  const later = () => { clearTimeout(barTimer); barTimer = setTimeout(() => { if (!favForm) paintFavBar(); }, 200); };
  for (const ev of ['input', 'change', 'click', 'pointerup']) root.addEventListener(ev, later);
}
function renderPrefs() {
  document.title = 'Preferences | Datum';
  const th = store.get('theme', 'auto'), sg = sig();
  const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(o => `<button type="button" data-v="${o[0]}" class="${String(o[0]) === String(cur) ? 'on' : ''}">${o[1]}</button>`).join('')}</div>`;
  const off = { ready: ['good', 'Saved for offline use. Datum opens without a connection on this device.'], none: ['', 'Offline storage is not available in this view. Open Datum from its own web address and add it to your home screen to use it offline.'], blocked: ['', 'Offline storage is not available in this view. Open Datum from its own web address and add it to your home screen to use it offline.'] }[swState];
  main.innerHTML = `<div class="wrap" style="max-width:640px"><div class="thead"><a class="iconbtn back" href="#" aria-label="Back to home">${BACK}</a><div class="tt"><div class="eyebrow">Datum</div><h1>Preferences</h1></div></div>
    <section class="pane"><div class="fields">
      <div class="field"><span class="lab">Theme</span>${seg('p-theme', [['auto', 'Match device'], ['light', 'Drafting paper'], ['dark', 'Blueprint']], th)}</div>
      <div class="field"><span class="lab">Significant figures in results</span>${seg('p-sig', [[3, '3'], [4, '4'], [5, '5'], [6, '6']], sg)}</div>
      <div class="field"><span class="lab">Offline</span><div class="msg ${off[0]}">${off[1]}</div>${installEvt ? '<button type="button" class="btn pri" id="p-install" style="align-self:flex-start;margin-top:6px">Install Datum</button>' : ''}</div>
      <div class="field"><span class="lab">Saved data</span><div class="btns"><button type="button" class="btn" id="p-clear">Clear favourites, recents and saved inputs</button></div><small>Favourites and the last inputs for each tool are kept in this browser only.</small></div>
    </div></section>
    <p class="note">Datum is an aid for engineers, not a substitute for the standards it quotes or for checking by a qualified person. Table values are commonly published figures; confirm anything critical against the current edition of the standard.</p></div>`;
}
function paintSide(cur) {
  side.innerHTML = CATS.map(c => `<h3><a href="#cat-${c.id}">${c.name}</a></h3>` + TOOLS.filter(t => t.cat === c.id).map(t => `<a class="t${t.id === cur ? ' on' : ''}" href="#${t.id}">${esc(t.name)}</a>`).join('')).join('');
}
function applyTheme() {
  const th = store.get('theme', 'auto'), el = document.documentElement;
  if (th === 'auto') { if (hostTheme) el.setAttribute('data-theme', hostTheme); else el.removeAttribute('data-theme'); } else el.setAttribute('data-theme', th);
  const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(el).getPropertyValue('--surface').trim() || '#15304e';
}
/* redraw the current view after a change to favourites, keeping the scroll position */
function redraw() { const y = main.scrollTop; route(); main.scrollTop = y; }

/* ---------- undo and redo for the open tool ---------- */
const ICO = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const UNDO = ICO('M8 4L3 9l5 5M3 9h11a5.5 5.5 0 0 1 0 11h-3'), REDO = ICO('M16 4l5 5-5 5M21 9H10a5.5 5.5 0 0 0 0 11h3');
function paintUndo() {
  const u = $('#undo'), r = $('#redo'); if (!u || !curTool) return;
  const h = HIST[stateKey(curTool.id)];
  u.disabled = !(h && h.undo.length); r.disabled = !(h && h.redo.length);
}
onHist = () => { clearTimeout(paintUndo.t); paintUndo.t = setTimeout(paintUndo, 0); };
function undoRedo(dir) {
  if (!curTool || !$('#undo')) return false;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (!histStep(stateKey(curTool.id), dir)) return false;
  booting = true;                /* redraw this page as it is, without reloading a favourite's saved values */
  redraw(); return true;
}
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = e.key.toLowerCase(), dir = k === 'z' ? (e.shiftKey ? 1 : -1) : k === 'y' ? 1 : 0;
  if (!dir || !curTool || !$('#undo')) return;
  const el = e.target;
  if (el && el.closest && (el.closest('header') || el.closest('#favbar'))) return;   /* search and naming boxes keep their own undo */
  e.preventDefault(); undoRedo(dir);
});
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#undo, #redo'); if (b && !b.disabled) undoRedo(b.id === 'undo' ? -1 : 1); });
function route() {
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  const af = h.startsWith('f-') ? favByKey(h.slice(2)) : null, t = af ? toolById(af.tool) : toolById(h);
  if (af) {
    /* put the saved values back, except when this is only the page reloading on a favourite that is already open */
    if (af.state != null && !(booting && store.get('afk', null) === af.k)) store.set(stateKey(t.id), clone(af.state));
    store.set('afk', af.k); renderTool(t, af);
  } else {
    if (store.get('afk', null)) store.set('afk', null);
    if (t) renderTool(t); else if (h === 'prefs') renderPrefs(); else renderHome(h.startsWith('cat-') && CATS.some(c => c.id === h.slice(4)) ? h.slice(4) : null);
  }
  main.scrollTop = 0; paintSide(t ? t.id : h); booting = false;
}

/* ---------- search ---------- */
function searchTools(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return [];
  const res = [];
  for (const t of TOOLS) {
    const name = t.name.toLowerCase(), hay = `${name} ${t.tags || ''} ${t.sub} ${t.cat} ${t.desc} ${t.std || ''}`.toLowerCase();
    let score = 0, ok = true;
    for (const w of words) { if (!hay.includes(w)) { ok = false; break; } score += name.startsWith(w) ? 5 : name.includes(w) ? 3 : (t.tags || '').toLowerCase().includes(w) ? 2 : 1; }
    if (ok) res.push([score, t]);
  }
  return res.sort((a, b) => b[0] - a[0]).map(r => r[1]);
}
function paintHits() {
  const v = q.value.trim();
  if (!v) { hits.hidden = true; return; }
  const words = v.toLowerCase().split(/\s+/).filter(Boolean);
  hitList = favs().filter(f => words.every(w => f.name.toLowerCase().includes(w))).map(f => ({ id: 'f-' + f.k, name: f.name, tag: 'Favourite' }))
    .concat(searchTools(v).map(t => ({ id: t.id, name: t.name, tag: catName(t.cat) }))).slice(0, 12);
  hitIdx = clamp(hitIdx, 0, Math.max(0, hitList.length - 1));
  hits.innerHTML = hitList.length ? hitList.map((t, i) => `<a class="hit${i === hitIdx ? ' on' : ''}" href="#${t.id}"><b>${esc(t.name)}</b><span>${esc(t.tag)}</span></a>`).join('') : `<div class="none">No tool matches "${esc(v)}" yet. Try a different word, or check the planned list at the bottom of the home page.</div>`;
  hits.hidden = false;
}
const closeHits = () => { hits.hidden = true; q.value = ''; q.blur(); };
q.addEventListener('input', () => { hitIdx = 0; paintHits(); });
q.addEventListener('focus', paintHits);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hitIdx += e.key === 'ArrowDown' ? 1 : -1; paintHits(); }
  else if (e.key === 'Enter' && hitList[hitIdx] && !hits.hidden) { location.hash = hitList[hitIdx].id; closeHits(); }
  else if (e.key === 'Escape') closeHits();
});
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
document.addEventListener('click', e => {
  if (e.target.closest('.hit')) { closeHits(); return; }
  if (!e.target.closest('.search')) hits.hidden = true;
  const sb0 = e.target.closest('[data-star]');
  if (sb0) {                                     /* star on a tool card in the lists */
    const id0 = sb0.dataset.star, mine = favsOf(id0);
    if (!mine.length) { addFav(id0); redraw(); toast('Added to favourites with its current values'); }
    else if (mine.length === 1) { removeFav(mine[0].k); redraw(); }
    else toast(`This tool has ${mine.length} favourites. Remove them one at a time in Favourites.`);
    return;
  }
  const uf = e.target.closest('[data-unfav]');
  if (uf) { removeFav(uf.dataset.unfav); redraw(); return; }
  const mv = e.target.closest('[data-mv]');
  if (mv) { const f = favs(), i = f.findIndex(x => x.k === mv.dataset.k), j = i + +mv.dataset.mv; if (i >= 0 && j >= 0 && j < f.length) { [f[i], f[j]] = [f[j], f[i]]; store.set('favs', f); renderHome(null); } return; }
  const id = e.target.closest('button') ? e.target.closest('button').id : e.target.id;
  if (id && id.startsWith('fav-') && curTool) {  /* the favourite strip on a tool page */
    const af = curFav ? favByKey(curFav) : null;
    if (id === 'fav-new') favForm = 'new';
    else if (id === 'fav-rename') favForm = 'rename';
    else if (id === 'fav-cancel') favForm = null;
    else if (id === 'fav-update' && af) { af.state = clone(store.get(stateKey(curTool.id), null)); store.set('favs', favs()); toast('Saved the current values to "' + af.name + '"'); }
    else if (id === 'fav-remove' && af) { const tid = curTool.id; removeFav(af.k); location.hash = tid; return; }
    paintFavBar(); return;
  }
  if (id === 'editfav') { editFavs = !editFavs; renderHome(null); }
  else if (id === 'p-clear') { for (const k of Object.keys(MEM)) if (k !== 'theme' && k !== 'sig') delete MEM[k]; store.set('favs', []); toast('Saved data cleared'); }
  else if (id === 'p-install' && installEvt) { installEvt.prompt(); installEvt = null; renderPrefs(); }
  const sb = e.target.closest('#p-theme button, #p-sig button');
  if (sb) { const th = sb.parentNode.id === 'p-theme'; store.set(th ? 'theme' : 'sig', th ? sb.dataset.v : +sb.dataset.v); applyTheme(); renderPrefs(); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'favform') return;
  e.preventDefault(); if (!curTool) return;
  const name = $('#fav-name').value.trim() || curTool.name, af = curFav ? favByKey(curFav) : null;
  if (favForm === 'rename' && af) { af.name = name; store.set('favs', favs()); favForm = null; document.title = name + ' | ' + curTool.name + ' | Datum'; paintFavBar(); }
  else { const f = addFav(curTool.id, name); favForm = null; store.set('afk', f.k); booting = true; location.hash = 'f-' + f.k; toast('Saved "' + name + '" to favourites'); }
});
document.addEventListener('input', e => {       /* renaming on the home page while editing favourites */
  const k = e.target.dataset && e.target.dataset.rename; if (!k) return;
  const f = favByKey(k); if (f) { f.name = e.target.value.trim() || toolById(f.tool).name; store.set('favs', favs()); }
});
window.addEventListener('hashchange', route);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

/* ---------- offline: service worker where the host allows one ----------
   The worker fetches fresh files whenever there is a connection and falls back to its saved copy without one,
   so there is no "new version" prompt to manage here. */
function offline() {
  if (!('serviceWorker' in navigator) || !/^https:|^http:\/\/(localhost|127\.)/.test(location.href)) return;
  navigator.serviceWorker.register('sw.js').then(() => { swState = 'ready'; }).catch(() => { swState = 'blocked'; });
}

/* ---------- boot ---------- */
function start(data) {
  if (data && typeof data === 'object') Object.assign(MEM, data);
  applyTheme(); route(); offline();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => MEM);
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
