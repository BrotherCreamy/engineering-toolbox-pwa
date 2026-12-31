'use strict';
/* Circuit simulator: modified nodal analysis with trapezoidal integration and Newton iteration for diodes.
   Element current is positive from terminal a to terminal b. Sources have their + terminal at b. */

const SIM_TYPES = {
  w: { n: 'Wire' }, r: { n: 'Resistor', u: 'Ω', d: '1k' }, c: { n: 'Capacitor', u: 'F', d: '1u' }, l: { n: 'Inductor', u: 'H', d: '10m' },
  v: { n: 'DC source', u: 'V', d: '5' }, a: { n: 'AC source', u: 'V', d: '5' }, i: { n: 'Current source', u: 'A', d: '10m' },
  d: { n: 'Diode' }, s: { n: 'Switch' }, g: { n: 'Ground' }
};

function simEngine() {
  const S = { els: [], time: 0, dt: 1e-5, N: 1, vs: [], order: [], V: [0], err: '' };
  const key = p => p[0] + ',' + p[1];
  const VT = 0.02585, DN = 1.8, DIS = 1e-9, NVT = DN * VT, VCRIT = NVT * Math.log(NVT / (Math.SQRT2 * DIS));

  S.analyze = function () {
    const uf = new Map();
    const find = k => { if (!uf.has(k)) uf.set(k, k); let r = k; while (uf.get(r) !== r) r = uf.get(r); uf.set(k, r); return r; };
    for (const e of S.els) {
      e.x = parseEng(e.val); e.ka = key(e.a); e.kb = e.t === 'g' ? e.ka : key(e.b); find(e.ka); find(e.kb);
      if (e.t === 'w') uf.set(find(e.ka), find(e.kb));
    }
    const gs = S.els.filter(e => e.t === 'g'); let gk = null;
    if (gs.length) { gk = gs[0].ka; for (const g of gs) uf.set(find(g.ka), find(gk)); }
    else { const s = S.els.find(e => e.t === 'v' || e.t === 'a') || S.els.find(e => e.t !== 'w'); if (s) gk = s.ka; }
    const gr = gk === null ? null : find(gk), ids = new Map(); let n = 1;
    const nodeOf = k => { const r = find(k); if (r === gr) return 0; if (!ids.has(r)) ids.set(r, n++); return ids.get(r); };
    for (const e of S.els) { e.na = nodeOf(e.ka); e.nb = nodeOf(e.kb); if (e.i === undefined) { e.i = 0; e.v = 0; e.vp = 0; e.ip = 0; e.vg = 0; e.pos = 0; } }
    S.N = n; S.vs = S.els.filter(e => e.t === 'v' || e.t === 'a'); S.vs.forEach((e, i) => { e.vi = n - 1 + i; });
    if (S.V.length !== n) S.V = new Array(n).fill(0);
    /* spanning forest over wires, used to work out the current in each wire */
    const adj = new Map(), wires = S.els.filter(e => e.t === 'w');
    for (const w of wires) { for (const [k, o] of [[w.ka, w.kb], [w.kb, w.ka]]) { if (!adj.has(k)) adj.set(k, []); adj.get(k).push([o, w]); } }
    const seen = new Set(); S.order = [];
    for (const k0 of adj.keys()) {
      if (seen.has(k0)) continue; seen.add(k0); const q = [k0];
      while (q.length) { const u = q.shift(); for (const [o, w] of adj.get(u)) if (!seen.has(o)) { seen.add(o); S.order.push({ k: o, pk: u, w, s: w.ka === o ? 1 : -1 }); q.push(o); } }
    }
    S.err = '';
  };

  S.reset = function () { S.time = 0; for (const e of S.els) { e.i = e.v = e.vp = e.ip = e.vg = e.pos = 0; } S.V.fill(0); S.err = ''; };

  S.step = function () {
    const N = S.N, M = N - 1 + S.vs.length, dt = S.dt, t1 = S.time + dt;
    if (M <= 0) { S.time = t1; return true; }
    const diodes = S.els.filter(e => e.t === 'd');
    let x = null;
    for (let it = 0; it < 80; it++) {
      const A = Array.from({ length: M }, () => new Array(M).fill(0)), z = new Array(M).fill(0);
      for (let k = 0; k < N - 1; k++) A[k][k] = 1e-12;
      const G = (a, b, g) => { if (a >= 0) A[a][a] += g; if (b >= 0) A[b][b] += g; if (a >= 0 && b >= 0) { A[a][b] -= g; A[b][a] -= g; } };
      const J = (a, b, j) => { if (a >= 0) z[a] -= j; if (b >= 0) z[b] += j; };
      for (const e of S.els) {
        const a = e.na - 1, b = e.nb - 1;
        switch (e.t) {
          case 'r': G(a, b, 1 / e.x); break;
          case 's': if (e.on) G(a, b, 1e3); break;
          case 'c': e.g = 2 * e.x / dt; e.ieq = e.g * e.vp + e.ip; G(a, b, e.g); J(a, b, -e.ieq); break;
          case 'l': e.g = dt / (2 * e.x); e.ieq = e.ip + e.g * e.vp; G(a, b, e.g); J(a, b, e.ieq); break;
          case 'i': J(a, b, e.x); break;
          case 'v': case 'a': {
            const j = e.vi; if (a >= 0) { A[a][j] += 1; A[j][a] -= 1; } if (b >= 0) { A[b][j] -= 1; A[j][b] += 1; }
            z[j] = e.t === 'v' ? e.x : e.x * Math.sin(2 * Math.PI * (e.f || 50) * t1); break;
          }
          case 'd': { const ex = Math.exp(e.vg / NVT); e.id = DIS * (ex - 1); e.g = DIS / NVT * ex + 1e-12; G(a, b, e.g); J(a, b, e.id - e.g * e.vg); break; }
        }
      }
      x = solveLin(A, z);
      if (!x) { S.err = 'This circuit has no unique solution. Look for a voltage source shorted by wire, or two sources fighting each other.'; return false; }
      let done = true;
      for (const e of diodes) {
        let vn = (e.na ? x[e.na - 1] : 0) - (e.nb ? x[e.nb - 1] : 0); const vo = e.vg;
        if (vn > VCRIT && Math.abs(vn - vo) > 2 * NVT) { if (vo > 0) { const arg = 1 + (vn - vo) / NVT; vn = arg > 0 ? vo + NVT * Math.log(arg) : VCRIT; } else vn = NVT * Math.log(vn / NVT); }
        if (Math.abs(vn - vo) > 1e-6) done = false;
        e.vg = vn;
      }
      if (done) break;
    }
    for (let k = 1; k < N; k++) S.V[k] = x[k - 1];
    for (const e of S.els) {
      const v = S.V[e.na] - S.V[e.nb]; e.v = v;
      switch (e.t) {
        case 'r': e.i = v / e.x; break;
        case 's': e.i = e.on ? v * 1e3 : 0; break;
        case 'c': case 'l': e.i = e.t === 'c' ? e.g * v - e.ieq : e.g * v + e.ieq; e.vp = v; e.ip = e.i; break;
        case 'i': e.i = e.x; break;
        case 'v': case 'a': e.i = x[e.vi]; break;
        case 'd': e.i = DIS * (Math.exp(Math.min(v, 1.5) / NVT) - 1); break;
        default: e.i = 0;
      }
    }
    S.time = t1; return true;
  };

  /* currents in wires from Kirchhoff's current law on the wire tree */
  S.wireCurrents = function () {
    const inj = new Map();
    for (const e of S.els) { if (e.t === 'w') { e.i = 0; continue; } if (e.t === 'g') continue; inj.set(e.ka, (inj.get(e.ka) || 0) - e.i); inj.set(e.kb, (inj.get(e.kb) || 0) + e.i); }
    for (let n = S.order.length - 1; n >= 0; n--) { const o = S.order[n], c = inj.get(o.k) || 0; o.w.i = o.s * c; inj.set(o.pk, (inj.get(o.pk) || 0) + c); }
  };
  return S;
}

const SIM_PRESETS = {
  divider: { name: 'Voltage divider', dt: 1e-4, spf: 5, els: [['v', 3, 9, 3, 3, '10'], ['w', 3, 3, 10, 3], ['r', 10, 3, 10, 6, '1k'], ['r', 10, 6, 10, 9, '2k2'], ['w', 10, 9, 3, 9], ['g', 3, 9]] },
  rc: { name: 'RC charge and discharge', dt: 1e-4, spf: 10, els: [['v', 3, 9, 3, 3, '5'], ['s', 3, 3, 7, 3, 1], ['r', 7, 3, 11, 3, '10k'], ['c', 11, 3, 11, 9, '10u'], ['r', 14, 3, 14, 9, '47k'], ['w', 11, 3, 14, 3], ['w', 14, 9, 11, 9], ['w', 11, 9, 3, 9], ['g', 3, 9]] },
  rlc: { name: 'RLC ringing', dt: 5e-6, spf: 4, els: [['v', 3, 9, 3, 3, '5'], ['s', 3, 3, 6, 3, 1], ['r', 6, 3, 9, 3, '10'], ['l', 9, 3, 13, 3, '10m'], ['c', 13, 3, 13, 9, '1u'], ['w', 13, 9, 3, 9], ['g', 3, 9]] },
  rect: { name: 'Half-wave rectifier', dt: 5e-5, spf: 8, els: [['a', 3, 9, 3, 3, '10', 50], ['d', 3, 3, 8, 3], ['w', 8, 3, 12, 3], ['c', 8, 3, 8, 9, '47u'], ['r', 12, 3, 12, 9, '1k'], ['w', 12, 9, 8, 9], ['w', 8, 9, 3, 9], ['g', 3, 9]] },
  lp: { name: 'RC low-pass on AC', dt: 2e-5, spf: 5, els: [['a', 3, 9, 3, 3, '5', 500], ['r', 3, 3, 9, 3, '1k'], ['c', 9, 3, 9, 9, '470n'], ['w', 9, 9, 3, 9], ['g', 3, 9]] }
};
const simFromPreset = p => p.els.map(q => { const e = { t: q[0], a: [q[1], q[2]], b: q[0] === 'g' ? [q[1], q[2]] : [q[3], q[4]] }; if (q[0] === 's') e.on = !!q[5]; else if (q[5] !== undefined) e.val = q[5]; if (q[6]) e.f = q[6]; return e; });

tool({
  id: 'circuit-sim', name: 'Circuit simulator', cat: 'electrical', sub: 'Circuit analysis',
  desc: 'Draw a circuit on the grid and watch it run: wire colour shows voltage, moving dots show current, and the scope traces any part you select.',
  tags: 'simulate spice schematic transient animation scope oscilloscope resistor capacitor inductor diode switch live',
  render(root) {
    const S = simEngine(), saved = store.get('sim', null);
    let mode = 'sel', sel = null, running = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), spf = 10, raf = 0, down = null, g = 24, cols = 20, rows = 13, col = {}, frame = 0, imax = 1e-9;
    const hist = [];
    const load = (els, dt, sp) => { S.els = els; S.dt = dt; spf = sp; hist.length = 0; imax = 1e-9; S.V = [0]; S.analyze(); S.reset(); sel = els.find(e => e.t === 'c') || els.find(e => e.t === 'r') || null; };
    if (saved && saved.els) load(saved.els.map(e => Object.assign({}, e)), saved.dt, saved.spf); else { const p = SIM_PRESETS.rc; load(simFromPreset(p), p.dt, p.spf); }
    const persist = () => store.set('sim', { dt: S.dt, spf, els: S.els.map(e => ({ t: e.t, a: e.a, b: e.b, val: e.val, f: e.f, on: e.on })) });
    const pal = [['sel', 'Select'], ['w', 'Wire'], ['r', 'Resistor'], ['c', 'Capacitor'], ['l', 'Inductor'], ['v', 'DC source'], ['a', 'AC source'], ['i', 'Current source'], ['d', 'Diode'], ['s', 'Switch'], ['g', 'Ground']];
    root.innerHTML = `<div class="simwrap">
      <div class="palette" role="toolbar" aria-label="Parts">${pal.map(p => `<button type="button" class="btn" data-mode="${p[0]}">${p[1]}</button>`).join('')}</div>
      <div class="simcvw"><canvas class="simcv" id="sim-cv" aria-label="Circuit drawing area"></canvas><input class="dgin" id="sim-ed" type="text" autocomplete="off" spellcheck="false" aria-label="Edit part value" hidden></div>
      <div class="simbar" id="sim-insp"></div>
      <canvas class="scope" id="sim-scope" aria-label="Scope trace of the selected part"></canvas>
      <div class="simbar">
        <button type="button" class="btn pri" id="sim-run"></button><button type="button" class="btn" id="sim-reset">Restart</button><button type="button" class="btn" id="sim-clear">Clear</button>
        <label>Example <select id="sim-preset" class="inp" style="width:auto"><option value="">Choose...</option>${Object.keys(SIM_PRESETS).map(k => `<option value="${k}">${SIM_PRESETS[k].name}</option>`).join('')}</select></label>
        <label>Time step <input id="sim-dt" class="inp" type="text"></label>
        <label>Speed <input id="sim-spf" type="range" min="1" max="60"></label>
        <span class="read" id="sim-time"></span>
      </div>
      <p class="note">Pick a part, then drag on the grid from one end to the other. In Select, tap a boxed value to change it, tap a part to edit or delete it, drag to move it, and tap a switch to flip it. Sources have + at the end you drag to. With no ground placed, the first source's negative end is 0 V.</p></div>`;
    const cv = $('#sim-cv', root), ctx = cv.getContext && cv.getContext('2d'), sc = $('#sim-scope', root), sx = sc.getContext && sc.getContext('2d'), insp = $('#sim-insp', root);
    const hex = h => { h = h.trim(); if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); };
    const mix = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`;
    function colors() { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n) || '#888888'; col = { ink: hex(v('--ink')), ink2: hex(v('--ink2')), acc: hex(v('--accent')), draw: hex(v('--draw')), line: hex(v('--line')), surf: hex(v('--surface')) }; }
    function size() {
      const w = cv.clientWidth || 600, dpr = window.devicePixelRatio || 1;
      g = w < 560 ? w / 17 : clamp(w / 30, 22, 30); cols = Math.floor(w / g); rows = 13;
      cv.style.height = Math.round(rows * g) + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(rows * g * dpr);
      sc.width = Math.round((sc.clientWidth || 600) * dpr); sc.height = Math.round(150 * dpr);
    }
    const paintUI = () => {
      $$('.palette .btn', root).forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
      $('#sim-run', root).textContent = running ? 'Pause' : 'Run'; $('#sim-dt', root).value = eng(S.dt, 's', 3).replace(' ', ''); $('#sim-spf', root).value = spf;
    };
    function paintInsp() {
      if (!sel) { insp.innerHTML = '<span class="note" style="margin:0">Nothing selected. The scope shows the part you select.</span>'; return; }
      const T = SIM_TYPES[sel.t];
      insp.innerHTML = `<b>${T.n}</b>` + (T.u ? `<label>Value <input id="sim-val" class="inp" type="text" value="${esc(sel.val)}"> ${T.u}</label>` : '') +
        (sel.t === 'a' ? `<label>Frequency <input id="sim-f" class="inp" type="text" value="${esc(sel.f || 50)}"> Hz</label>` : '') +
        (sel.t === 's' ? `<button type="button" class="btn" id="sim-tog">${sel.on ? 'Open switch' : 'Close switch'}</button>` : '') +
        `<button type="button" class="btn" id="sim-del">Delete</button><span class="read" id="sim-read"></span>`;
    }
    const changed = () => { S.analyze(); persist(); };
    const gp = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / g, (e.clientY - r.top) / g]; };
    const snap = p => [clamp(Math.round(p[0]), 1, cols - 1), clamp(Math.round(p[1]), 1, rows - 1)];
    function hit(p) {
      let best = null, bd = 0.6;
      for (const e of S.els) {
        let d;
        if (e.t === 'g') d = Math.hypot(p[0] - e.a[0], p[1] - e.a[1] - 0.4);
        else { const ax = e.a[0], ay = e.a[1], dx = e.b[0] - ax, dy = e.b[1] - ay, t = clamp(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy), 0, 1); d = Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy); }
        d -= e.t === 'w' ? 0 : 0.12;          /* parts win over the wires they touch */
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    }
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (mode === 'sel') {                       /* a tap on a boxed value edits it in place */
        const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        const le = S.els.find(x => x.lab && px >= x.lab[0] && px <= x.lab[0] + x.lab[2] && py >= x.lab[1] && py <= x.lab[1] + x.lab[3]);
        if (le) { if (le !== sel) { sel = le; hist.length = 0; paintInsp(); } edEl = le; sed.value = le.val; sed.classList.remove('bad'); sed.hidden = false;
          sed.style.left = clamp(le.lab[0] + le.lab[2] / 2 - 57, 2, Math.max(2, cv.clientWidth - 118)) + 'px'; sed.style.top = (le.lab[1] - 9) + 'px'; sed.focus(); sed.select(); activeEditor = { el: sed, close: closeEd }; return; }
      }
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      const p = gp(e); down = { s: snap(p), cur: snap(p), moved: false };
      if (mode === 'sel') { const h = hit(p); if (h !== sel) { sel = h; hist.length = 0; paintInsp(); } if (sel) down.orig = [sel.a.slice(), sel.b.slice()]; }
    });
    cv.addEventListener('pointermove', e => {
      if (!down) return; const s = snap(gp(e)); down.cur = s;
      if (mode === 'sel' && sel && down.orig) {
        const dx = s[0] - down.s[0], dy = s[1] - down.s[1];
        if (dx || dy || down.moved) { down.moved = true; sel.a = [down.orig[0][0] + dx, down.orig[0][1] + dy]; sel.b = [down.orig[1][0] + dx, down.orig[1][1] + dy]; S.analyze(); }
      }
    });
    const up = () => {
      if (!down) return;
      if (mode === 'sel') { if (sel && !down.moved && sel.t === 's') { sel.on = !sel.on; paintInsp(); } changed(); }
      else if (mode === 'g') { S.els.push({ t: 'g', a: down.cur, b: down.cur }); changed(); }
      else if (down.cur[0] !== down.s[0] || down.cur[1] !== down.s[1]) {
        const e = { t: mode, a: down.s, b: down.cur }; if (SIM_TYPES[mode].d) e.val = SIM_TYPES[mode].d; if (mode === 'a') e.f = 50; if (mode === 's') e.on = false;
        S.els.push(e); changed(); if (mode !== 'w') { sel = e; hist.length = 0; paintInsp(); }
      }
      down = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { down = null; });
    root.addEventListener('click', e => {
      const t = e.target;
      if (t.dataset.mode) { mode = t.dataset.mode; paintUI(); }
      else if (t.id === 'sim-run') { running = !running; if (running && S.err) S.reset(); paintUI(); }
      else if (t.id === 'sim-reset') { S.reset(); hist.length = 0; imax = 1e-9; }
      else if (t.id === 'sim-clear') { load([], S.dt, spf); paintInsp(); persist(); }
      else if (t.id === 'sim-del' && sel) { S.els.splice(S.els.indexOf(sel), 1); sel = null; paintInsp(); changed(); }
      else if (t.id === 'sim-tog' && sel) { sel.on = !sel.on; paintInsp(); persist(); }
    });
    root.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'sim-val' && sel) { const x = parseEng(t.value); t.classList.toggle('bad', !isFinite(x) || ('rcl'.includes(sel.t) && !(x > 0))); if (!t.classList.contains('bad')) { sel.val = t.value; changed(); } }
      else if (t.id === 'sim-f' && sel) { const x = parseEng(t.value); if (x > 0) { sel.f = x; persist(); } }
      else if (t.id === 'sim-dt') { const x = parseEng(t.value); if (x > 0) { S.dt = x; persist(); } }
      else if (t.id === 'sim-spf') { spf = +t.value; persist(); }
    });
    const sed = $('#sim-ed', root); let edEl = null;
    const closeEd = () => { if (activeEditor && activeEditor.el === sed) activeEditor = null; edEl = null; sed.hidden = true; };
    sed.addEventListener('input', () => {
      if (!edEl) return; const x = parseEng(sed.value), bad = !isFinite(x) || ('rcl'.includes(edEl.t) && !(x > 0));
      sed.classList.toggle('bad', bad); if (bad) return;
      edEl.val = sed.value; changed(); const f = $('#sim-val', root); if (f && sel === edEl) f.value = sed.value;
    });
    sed.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); closeEd(); } });
    sed.addEventListener('blur', closeEd);
    root.addEventListener('change', e => { if (e.target.id === 'sim-preset' && e.target.value) { const p = SIM_PRESETS[e.target.value]; load(simFromPreset(p), p.dt, p.spf); e.target.value = ''; paintInsp(); paintUI(); persist(); } });

    function body(e, len) {            /* symbol along +x, centred on len/2 */
      const c = len / 2, u = g;
      ctx.beginPath();
      switch (e.t) {
        case 'r': ctx.rect(c - u * 0.6, -u * 0.22, u * 1.2, u * 0.44); ctx.fill(); break;
        case 'c': ctx.moveTo(c - u * 0.14, -u * 0.42); ctx.lineTo(c - u * 0.14, u * 0.42); ctx.moveTo(c + u * 0.14, -u * 0.42); ctx.lineTo(c + u * 0.14, u * 0.42); break;
        case 'l': for (let k = 0; k < 3; k++) ctx.arc(c - u * 0.4 + k * u * 0.4, 0, u * 0.2, Math.PI, 0); break;
        case 'd': ctx.moveTo(c - u * 0.28, -u * 0.3); ctx.lineTo(c + u * 0.28, 0); ctx.lineTo(c - u * 0.28, u * 0.3); ctx.closePath(); ctx.moveTo(c + u * 0.28, -u * 0.3); ctx.lineTo(c + u * 0.28, u * 0.3); break;
        case 's': ctx.moveTo(c - u * 0.5, 0); ctx.lineTo(c + u * 0.45, e.on ? 0 : -u * 0.45); ctx.stroke(); ctx.beginPath(); ctx.arc(c - u * 0.5, 0, 3, 0, 2 * Math.PI); ctx.moveTo(c + u * 0.5 + 3, 0); ctx.arc(c + u * 0.5, 0, 3, 0, 2 * Math.PI); ctx.fill(); break;
        case 'v': case 'a': case 'i': ctx.arc(c, 0, u * 0.5, 0, 2 * Math.PI); ctx.fill(); break;
      }
      ctx.stroke();
      ctx.beginPath();
      if (e.t === 'v') { ctx.moveTo(c + u * 0.12, 0); ctx.lineTo(c + u * 0.36, 0); ctx.moveTo(c + u * 0.24, -u * 0.12); ctx.lineTo(c + u * 0.24, u * 0.12); ctx.moveTo(c - u * 0.24, -u * 0.12); ctx.lineTo(c - u * 0.24, u * 0.12); }
      else if (e.t === 'a') { for (let k = 0; k <= 16; k++) { const xx = c - u * 0.3 + k * u * 0.6 / 16, yy = -Math.sin(k / 16 * 2 * Math.PI) * u * 0.2; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } }
      else if (e.t === 'i') { ctx.moveTo(c - u * 0.3, 0); ctx.lineTo(c + u * 0.3, 0); ctx.moveTo(c + u * 0.1, -u * 0.15); ctx.lineTo(c + u * 0.3, 0); ctx.lineTo(c + u * 0.1, u * 0.15); }
      ctx.stroke();
    }
    const half = { r: 0.6, c: 0.14, l: 0.6, d: 0.28, s: 0.5, v: 0.5, a: 0.5, i: 0.5 };
    function draw(dtFrame) {
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.fillStyle = mix(col.line, col.surf, 0.2);
      for (let x = 1; x < cols; x++) for (let y = 1; y < rows; y++) ctx.fillRect(x * g - 1, y * g - 1, 2, 2);
      let vmax = 1e-6; for (const v of S.V) vmax = Math.max(vmax, Math.abs(v));
      const vc = n => { const v = S.V[n] || 0, t = Math.min(1, Math.abs(v) / vmax); return mix(col.ink2, v >= 0 ? col.acc : col.draw, t); };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.font = `${Math.max(10, Math.round(g * 0.46))}px "IBM Plex Mono", monospace`; ctx.textBaseline = 'middle';
      for (const e of S.els) imax = Math.max(imax, Math.abs(e.i || 0));
      const all = down && mode !== 'sel' && mode !== 'g' && (down.cur[0] !== down.s[0] || down.cur[1] !== down.s[1]) ? S.els.concat([{ t: mode, a: down.s, b: down.cur, ghost: true, on: false, na: 0, nb: 0, i: 0, pos: 0, val: '' }]) : S.els;
      for (const e of all) {
        const ax = e.a[0] * g, ay = e.a[1] * g;
        if (e.t === 'g') {
          ctx.strokeStyle = e === sel ? mix(col.acc, col.acc, 0) : mix(col.ink2, col.ink2, 0); ctx.lineWidth = 1; ctx.beginPath();
          ctx.moveTo(ax, ay); ctx.lineTo(ax, ay + g * 0.4); for (let k = 0; k < 3; k++) { const w = g * (0.42 - k * 0.14); ctx.moveTo(ax - w, ay + g * (0.4 + k * 0.16)); ctx.lineTo(ax + w, ay + g * (0.4 + k * 0.16)); }
          ctx.stroke(); continue;
        }
        const bx = e.b[0] * g, by = e.b[1] * g, len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax), h = (half[e.t] || 0) * g, c = len / 2;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.globalAlpha = e.ghost ? 0.5 : 1;
        if (e === sel) { ctx.strokeStyle = mix(col.acc, col.surf, 0.6); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); }
        ctx.lineWidth = 1;
        if (e.t === 'w') { ctx.strokeStyle = vc(e.na); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); }
        else {
          ctx.strokeStyle = vc(e.na); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(c - h, 0); ctx.stroke();
          ctx.strokeStyle = vc(e.nb); ctx.beginPath(); ctx.moveTo(c + h, 0); ctx.lineTo(len, 0); ctx.stroke();
          ctx.strokeStyle = mix(col.ink, col.ink, 0); ctx.fillStyle = mix(col.surf, col.surf, 0); body(e, len);
        }
        /* current dots */
        if (!e.ghost && Math.abs(e.i) > imax * 1e-4) {
          e.pos = (e.pos + Math.sign(e.i) * Math.min(1, Math.abs(e.i) / imax) ** 0.6 * 3.2 * g * dtFrame) % g; if (e.pos < 0) e.pos += g;
          ctx.fillStyle = mix(col.ink, col.ink, 0);
          for (let d = e.pos; d < len; d += g) if (e.t === 'w' || d < c - h || d > c + h) { ctx.beginPath(); ctx.arc(d, 0, 2.2, 0, 2 * Math.PI); ctx.fill(); }
        }
        ctx.restore();
        if (e.val !== undefined && e.val !== '' && !e.ghost) {
          /* value label, drawn as a boxed field: tapping it in Select opens the editor */
          const horiz = Math.abs(bx - ax) >= Math.abs(by - ay), txt = eng(e.x, SIM_TYPES[e.t].u, 3), tw = ctx.measureText(txt).width;
          const lx = (ax + bx) / 2 + (horiz ? 0 : g * 0.7), ly = (ay + by) / 2 + (horiz ? -g * 0.8 : 0), left = horiz ? lx - tw / 2 : lx;
          e.lab = [left - 5, ly - 10, tw + 10, 20];
          ctx.fillStyle = mix(col.surf, col.surf, 0); ctx.strokeStyle = mix(col.acc, col.acc, 0); ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
          ctx.beginPath(); ctx.rect(e.lab[0], e.lab[1], e.lab[2], e.lab[3]); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = mix(col.acc, col.acc, 0); ctx.textAlign = 'left'; ctx.fillText(txt, left, ly + 1);
        } else e.lab = null;
      }
      ctx.globalAlpha = 1;
      /* junction dots */
      const deg = new Map(); for (const e of S.els) { deg.set(e.ka, (deg.get(e.ka) || 0) + 1); if (e.t !== 'g') deg.set(e.kb, (deg.get(e.kb) || 0) + 1); }
      ctx.fillStyle = mix(col.ink2, col.ink2, 0);
      for (const [k, n] of deg) if (n > 2) { const [x, y] = k.split(',').map(Number); ctx.beginPath(); ctx.arc(x * g, y * g, 3.2, 0, 2 * Math.PI); ctx.fill(); }
    }
    function scope() {
      if (!sx) return; const dpr = window.devicePixelRatio || 1, W = sc.width / dpr, H = 150; sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.clearRect(0, 0, W, H);
      sx.font = '11px "IBM Plex Mono", monospace'; sx.textBaseline = 'top';
      if (!sel || hist.length < 2) { sx.fillStyle = mix(col.ink2, col.ink2, 0); sx.fillText(sel ? 'Collecting samples...' : 'Scope: select a part to trace it', 10, 10); return; }
      const mid = 36 + (H - 42) / 2, amp = (H - 42) / 2;          /* traces sit below the two label lines */
      const tr = (idx, c, label, unit, y0) => {
        let m = 1e-12; for (const h of hist) m = Math.max(m, Math.abs(h[idx]));
        sx.strokeStyle = c; sx.lineWidth = 1; sx.beginPath();
        hist.forEach((h, k) => { const x = k / 399 * (W - 8) + 4, y = mid - h[idx] / m * amp; k ? sx.lineTo(x, y) : sx.moveTo(x, y); }); sx.stroke();
        sx.fillStyle = c; sx.fillText(`${label} ±${eng(m, unit, 3)} full scale, now ${eng(hist[hist.length - 1][idx], unit, 3)}`, 10, y0);
      };
      sx.strokeStyle = mix(col.line, col.line, 0); sx.lineWidth = 1; sx.beginPath(); sx.moveTo(0, mid); sx.lineTo(W, mid); sx.stroke();
      tr(0, mix(col.acc, col.acc, 0), 'V', 'V', 6); tr(1, mix(col.draw, col.draw, 0), 'I', 'A', 20);
    }
    let last = 0;
    function tick(ts) {
      raf = requestAnimationFrame(tick);
      const dtF = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
      if (frame++ % 90 === 0) colors();
      if (running && !S.err && S.els.length) {
        const sub = Math.max(1, Math.round(spf / 3));
        for (let k = 0; k < spf; k++) { if (!S.step()) { running = false; paintUI(); break; } if (sel && k % sub === 0) { hist.push([sel.v, sel.i]); if (hist.length > 400) hist.shift(); } }
        S.wireCurrents();
      }
      draw(running ? dtF : 0); scope();
      $('#sim-time', root).textContent = S.err ? '' : 't = ' + eng(S.time, 's', 3);
      const rd = $('#sim-read', root); if (rd && sel) rd.textContent = sel.t === 'g' ? '' : `${eng(sel.v, 'V', 3)}   ${eng(sel.i, 'A', 3)}   ${eng(Math.abs(sel.v * sel.i), 'W', 3)}`;
      const ins = $('#sim-err', root); if (S.err && !ins) insp.insertAdjacentHTML('beforeend', `<div class="msg bad" id="sim-err" style="flex-basis:100%">${S.err}</div>`); else if (!S.err && ins) ins.remove();
    }
    const onResize = () => { size(); };
    window.addEventListener('resize', onResize);
    colors(); size(); paintUI(); paintInsp(); raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }
});
