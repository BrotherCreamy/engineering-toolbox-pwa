'use strict';
/* Datum core: storage, number formatting, units, tool registry and the calculator page builder. */

/* ---------- storage (in memory, mirrored to localStorage when available) ---------- */
const MEM = {};
const LS_KEY = 'datum.v1';
try { Object.assign(MEM, JSON.parse(localStorage.getItem(LS_KEY) || '{}')); } catch (e) {}
let saveTimer = 0;
const store = {
  get: (k, d) => (k in MEM ? MEM[k] : d),
  set(k, v) {
    MEM[k] = v;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(MEM)); } catch (e) {} }, 120);
  }
};

/* ---------- small helpers ---------- */
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r2 = x => Math.round(x * 100) / 100;

/* ---------- numbers ---------- */
function sig() { return store.get('sig', 4); }
function fmt(x, s) {
  if (x === 0) return '0';
  if (!isFinite(x)) return 'n/a';
  s = s || sig();
  const a = Math.abs(x);
  if (a >= 1e9 || a < 1e-5) { const [m, e] = x.toExponential(s - 1).split('e'); return Number(m) + 'e' + Number(e); }
  return String(Number(x.toPrecision(s)));
}
const PFX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, R: 1 };
/* Parses 4700, 4.7k, 4k7, 100n, 2.2u, 1e-6, 4R7 */
function parseEng(s) {
  if (typeof s === 'number') return s;
  s = String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(',', '.');
  if (s === '') return NaN;
  let m = s.match(/^([-+]?\d+)([pnuµμmkKMGR])(\d+)$/);
  if (m) return parseFloat(m[1] + '.' + m[3]) * PFX[m[2]];
  m = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)([pnuµμmkKMG]?)$/);
  return m ? parseFloat(m[1]) * (PFX[m[2]] || 1) : NaN;
}
/* 4700 -> "4.7 kΩ" */
function eng(x, unit = '', s) {
  if (x === 0 || !isFinite(x)) return fmt(x) + (unit ? ' ' + unit : '');
  s = s || sig();
  const P = ['p', 'n', 'µ', 'm', '', 'k', 'M', 'G'];
  let e = clamp(Math.floor(Math.log10(Math.abs(x)) / 3), -4, 3);
  let v = Number((x / 10 ** (3 * e)).toPrecision(s));
  if (Math.abs(v) >= 1000 && e < 3) { e++; v = Number((x / 10 ** (3 * e)).toPrecision(s)); }
  return v + ' ' + P[e + 4] + unit;
}

/* ---------- preferred values ---------- */
const ESER = {
  6: [1, 1.5, 2.2, 3.3, 4.7, 6.8],
  12: [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2],
  24: [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1],
  96: Array.from({ length: 96 }, (_, i) => Number((10 ** (i / 96)).toPrecision(3)))
};
/* mode 0 nearest (log distance), 1 next up, -1 next down */
function nearE(x, n = 96, mode = 0) {
  if (!(x > 0) || !isFinite(x)) return NaN;
  const d = Math.floor(Math.log10(x)), cand = [];
  for (const k of [d - 1, d, d + 1]) for (const b of ESER[n]) cand.push(Number((b * 10 ** k).toPrecision(3)));
  if (mode > 0) return cand.find(c => c >= x * (1 - 1e-9));
  if (mode < 0) return cand.filter(c => c <= x * (1 + 1e-9)).pop();
  return cand.reduce((a, c) => Math.abs(Math.log(c / x)) < Math.abs(Math.log(a / x)) ? c : a);
}

/* ---------- complex numbers as [re, im] ---------- */
const cx = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
  div(a, b) { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
  abs: a => Math.hypot(a[0], a[1]),
  arg: a => Math.atan2(a[1], a[0])
};

/* ---------- linear solve (Gaussian elimination, partial pivoting). Mutates A and b. ---------- */
function solveLin(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i, mx = Math.abs(A[i][i]);
    for (let r = i + 1; r < n; r++) { const v = Math.abs(A[r][i]); if (v > mx) { mx = v; p = r; } }
    if (mx < 1e-18) return null;
    if (p !== i) { [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; }
    const Ai = A[i], d = Ai[i];
    for (let r = i + 1; r < n; r++) {
      const Ar = A[r], f = Ar[i] / d;
      if (f !== 0) { for (let c = i; c < n; c++) Ar[c] -= f * Ai[c]; b[r] -= f * b[i]; }
    }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}

/* ---------- units: factor to SI ---------- */
const DIM = {
  len: { mm: 1e-3, cm: 1e-2, m: 1, in: 0.0254, ft: 0.3048 },
  area: { 'mm²': 1e-6, 'cm²': 1e-4, 'm²': 1, 'in²': 6.4516e-4 },
  vol: { 'm³': 1, L: 1e-3, 'cm³': 1e-6, 'ft³': 0.028316846592, 'yd³': 0.764554857984 },
  force: { N: 1, kN: 1e3, lbf: 4.4482216152605, kgf: 9.80665 },
  fpl: { 'N/m': 1, 'kN/m': 1e3, 'N/mm': 1e3, 'lbf/ft': 14.593902937206 },
  moment: { 'N·m': 1, 'kN·m': 1e3, 'N·mm': 1e-3, 'lbf·ft': 1.3558179483314, 'lbf·in': 0.1129848290276 },
  stress: { MPa: 1e6, GPa: 1e9, kPa: 1e3, Pa: 1, bar: 1e5, psi: 6894.757293168, ksi: 6894757.293168 },
  inertia: { 'mm⁴': 1e-12, 'cm⁴': 1e-8, 'm⁴': 1, 'in⁴': 4.162314256e-7 },
  secmod: { 'mm³': 1e-9, 'cm³': 1e-6, 'm³': 1, 'in³': 1.6387064e-5 },
  mass: { kg: 1, g: 1e-3, t: 1e3, lb: 0.45359237 },
  mpl: { 'kg/m': 1, 'lb/ft': 1.4881639436 },
  flow: { 'm³/s': 1, 'L/s': 1e-3, 'L/min': 1 / 60000, 'm³/h': 1 / 3600, 'ft³/s': 0.028316846592 },
  vel: { 'm/s': 1, 'km/h': 1 / 3.6, 'ft/s': 0.3048 }
};

/* ---------- tool registry ---------- */
const TOOLS = [];
const CATS = [
  { id: 'mechanical', name: 'Mechanical' },
  { id: 'electrical', name: 'Electrical' },
  { id: 'civil', name: 'Civil' },
  { id: 'building', name: 'Building' },
  { id: 'conversions', name: 'Conversions' }
];
function tool(def) { TOOLS.push(def); }
const toolById = id => TOOLS.find(t => t.id === id);

/* ---------- calculator page builder ----------
   spec.inputs: [{k,label,type:'num'|'eng'|'select'|'seg'|'check',dim,unit,val,opts,hint,pos,nn,show}]
   spec.compute(v) -> {out:[...], svg, cap, warn:[[cls,text]], note}
   out items: {h} | {l,v,dim,unit,hl} | {l,v,eng,hl} | {l,v,u,hl} | {l,t}                                 */
function calcPage(root, t) {
  const sp = t.spec, key = 'in.' + t.id, saved = store.get(key, {});
  const st = {}, un = Object.assign({}, saved._u), ru = Object.assign({}, saved._r);
  const isNum = i => !i.type || i.type === 'num' || i.type === 'eng';
  for (const i of sp.inputs) {
    st[i.k] = saved[i.k] !== undefined ? saved[i.k] : i.val;
    if (i.dim && !(un[i.k] in DIM[i.dim])) un[i.k] = i.unit;
  }
  const fieldHTML = i => {
    const id = 'f-' + i.k;
    if (i.type === 'check') return `<div class="field" data-k="${i.k}"><label class="check"><input type="checkbox" id="${id}"> ${esc(i.label)}</label></div>`;
    let ctl;
    if (i.type === 'select') ctl = `<select id="${id}">${i.opts.map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('')}</select>`;
    else if (i.type === 'seg') ctl = `<div class="seg" id="${id}" role="group" aria-label="${esc(i.label)}">${i.opts.map(o => `<button type="button" data-v="${esc(o[0])}">${esc(o[1])}</button>`).join('')}</div>`;
    else {
      const unit = i.dim ? `<select class="u" id="u-${i.k}" aria-label="${esc(i.label)} unit">${Object.keys(DIM[i.dim]).map(u => `<option>${u}</option>`).join('')}</select>`
        : (i.unit ? `<span class="unit">${esc(i.unit)}</span>` : '');
      ctl = `<div class="row"><input id="${id}" type="text" inputmode="${i.type === 'eng' ? 'text' : 'decimal'}" autocomplete="off" spellcheck="false">${unit}</div>`;
    }
    return `<div class="field" data-k="${i.k}"><label for="${id}" class="lab">${esc(i.label)}</label>${ctl}${i.hint ? `<small>${esc(i.hint)}</small>` : ''}</div>`;
  };
  root.innerHTML = `<div class="calc">
    <section class="pane inputs"><h2>Inputs <button type="button" class="linkbtn" id="reset">Reset</button></h2><div class="fields">${sp.inputs.map(fieldHTML).join('')}</div></section>
    <div class="rcol"><section class="pane visual" id="vis"></section>
    <section class="pane results"><h2>Results</h2><div id="res"></div></section></div></div>`;
  const fel = {};
  for (const i of sp.inputs) fel[i.k] = $(`.field[data-k="${i.k}"]`, root);
  function paintInputs() {
    for (const i of sp.inputs) {
      const el = $('#f-' + i.k, root);
      if (i.type === 'check') el.checked = !!st[i.k];
      else if (i.type === 'seg') $$('button', el).forEach(b => b.classList.toggle('on', b.dataset.v === String(st[i.k])));
      else el.value = st[i.k];
      if (i.dim) $('#u-' + i.k, root).value = un[i.k];
    }
  }
  function vals() {
    const v = {};
    for (const i of sp.inputs) {
      if (i.type === 'check') v[i.k] = !!st[i.k];
      else if (!isNum(i)) v[i.k] = st[i.k];
      else { let n = parseEng(st[i.k]); if (i.dim) n *= DIM[i.dim][un[i.k]]; v[i.k] = n; }
    }
    return v;
  }
  function outHTML(o) {
    if (o.h) return `<div class="rh">${esc(o.h)}</div>`;
    const cls = 'r' + (o.hl ? ' hl' : '') + (o.t !== undefined ? ' t' : '');
    let val;
    if (o.t !== undefined) val = o.t;
    else if (o.dim) {
      const u = ru[o.l] in DIM[o.dim] ? ru[o.l] : o.unit;
      val = `<span>${fmt(o.v / DIM[o.dim][u])}</span><select data-ru="${esc(o.l)}" aria-label="${esc(o.l)} unit">${Object.keys(DIM[o.dim]).map(x => `<option${x === u ? ' selected' : ''}>${x}</option>`).join('')}</select>`;
    } else if (o.eng !== undefined) val = `<span>${eng(o.v, o.eng)}</span>`;
    else val = `<span>${fmt(o.v)}</span>${o.u ? `<em>${esc(o.u)}</em>` : ''}`;
    return `<div class="${cls}"><div class="l">${esc(o.l)}</div><div class="v">${val}</div></div>`;
  }
  function update() {
    const v = vals();
    let bad = false;
    for (const i of sp.inputs) {
      const vis = !i.show || i.show(v);
      fel[i.k].hidden = !vis;
      if (!isNum(i)) continue;
      const x = v[i.k], ok = !vis || (isFinite(x) && (!i.pos || x > 0) && (!i.nn || x >= 0));
      $('#f-' + i.k, root).classList.toggle('bad', !ok);
      if (!ok) bad = true;
    }
    store.set(key, Object.assign({}, st, { _u: un, _r: ru }));
    const res = $('#res', root), vis = $('#vis', root);
    if (bad) { res.innerHTML = '<div class="msg bad">Check the highlighted input. Values accept SI suffixes such as 4.7k, 100n or 2u2.</div>'; return; }
    let r;
    try { r = sp.compute(v); } catch (e) { r = { out: [], warn: [['bad', 'Could not compute with these inputs: ' + e.message]] }; }
    const svgs = [].concat(r.svg || []);
    vis.hidden = !svgs.length;
    vis.innerHTML = `<div class="vstack">${svgs.join('')}</div>${r.cap ? `<p class="cap">${r.cap}</p>` : ''}`;
    res.innerHTML = `<div class="rlist">${(r.out || []).map(outHTML).join('')}</div>` +
      (r.warn && r.warn.length ? `<div class="msgs">${r.warn.map(w => `<div class="msg ${w[0]}">${w[1]}</div>`).join('')}</div>` : '') +
      (r.html || '') + (r.note ? `<p class="note">${r.note}</p>` : '');
  }
  root.addEventListener('input', e => {
    const f = e.target.closest('.field'); if (!f) return;
    const k = f.dataset.k, i = sp.inputs.find(x => x.k === k);
    if (e.target.classList.contains('u')) un[k] = e.target.value;
    else st[k] = i.type === 'check' ? e.target.checked : e.target.value;
    if (i.apply && !e.target.classList.contains('u')) { i.apply(st[k], st); paintInputs(); }
    update();
  });
  root.addEventListener('change', e => { if (e.target.dataset.ru) { ru[e.target.dataset.ru] = e.target.value; update(); } });
  root.addEventListener('click', e => {
    const b = e.target.closest('.seg button');
    if (b) { st[b.closest('.field').dataset.k] = b.dataset.v; paintInputs(); update(); return; }
    if (e.target.id === 'reset') { for (const i of sp.inputs) { st[i.k] = i.val; if (i.dim) un[i.k] = i.unit; } paintInputs(); update(); return; }
    const v = e.target.closest('.r .v');
    if (v && !e.target.closest('select') && v.firstElementChild) copyText(v.firstElementChild.textContent);
  });
  paintInputs(); update();
}

function copyText(s) {
  try { navigator.clipboard.writeText(s).then(() => toast('Copied ' + s), () => {}); } catch (e) {}
}
let toastTimer = 0;
function toast(msg, action, fn) {
  const t = $('#toast'); if (!t) return;
  t.innerHTML = esc(msg) + (action ? ` <button type="button">${esc(action)}</button>` : '');
  t.hidden = false;
  if (action) $('button', t).onclick = fn;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 1600);
}
