'use strict';
/* Mechanical: 2D pin-jointed truss simulator. Direct stiffness method with two degrees of freedom per node. */

const TRUSS_COLS = 12, TRUSS_ROWS = 8;
/* presets: name, nodes [x, y, support, load right kN, load down kN], members [a, b] */
const TRUSS_PRESETS = {
  pratt: ['Pratt bridge truss', [[1, 2, 'pin'], [4, 2, '', 0, 10], [7, 2, '', 0, 10], [10, 2, 'ry'], [4, 5], [7, 5]], [[0, 1], [1, 2], [2, 3], [4, 5], [0, 4], [1, 4], [2, 5], [3, 5], [4, 2]]],
  warren: ['Warren truss', [[1, 2, 'pin'], [5, 2, '', 0, 10], [9, 2, 'ry'], [3, 5], [7, 5]], [[0, 1], [1, 2], [3, 4], [0, 3], [3, 1], [1, 4], [4, 2]]],
  tri: ['Simple triangle', [[2, 2, 'pin'], [10, 2, 'ry'], [6, 6, '', 0, 10]], [[0, 1], [0, 2], [1, 2]]],
  cant: ['Cantilever truss', [[1, 2, 'pin'], [1, 5, 'pin'], [4, 2], [4, 5], [7, 2, '', 0, 5]], [[0, 2], [2, 4], [1, 3], [3, 4], [2, 3], [1, 2]]]
};
const trussPreset = k => ({ nodes: TRUSS_PRESETS[k][1].map(n => ({ x: n[0], y: n[1], s: n[2] || '', fx: String(n[3] || 0), fy: String(n[4] || 0) })), mem: TRUSS_PRESETS[k][2].map(m => m.slice()), mat: 'steel', A: '500', grid: '1' });

/* Supports: 'pin' holds both directions, 'ry' is a roller that holds vertical only, 'rx' holds horizontal only.
   Loads are kN, fx to the right and fy downward. Returns forces in N (tension positive) and displacements in m (y up). */
function trussSolve(T) {
  const nodes = T.nodes, mem = T.mem, n = nodes.length, g = parseEng(T.grid), A = parseEng(T.A) * 1e-6, E = (MATERIALS[T.mat] || MATERIALS.steel)[1];
  if (!(g > 0) || !(A > 0)) return { ok: false, why: 'Enter a grid spacing and a member area above zero.' };
  if (!mem.length) return { ok: false, why: 'Draw some members to begin: choose Draw members, then drag from one grid point to another.' };
  const used = new Array(n).fill(false); mem.forEach(m => { used[m[0]] = used[m[1]] = true; });
  const fixed = [], F = new Array(2 * n).fill(0); let r = 0;
  nodes.forEach((p, i) => {
    fixed[2 * i] = !used[i] || p.s === 'pin' || p.s === 'rx'; fixed[2 * i + 1] = !used[i] || p.s === 'pin' || p.s === 'ry';
    if (used[i]) r += p.s === 'pin' ? 2 : p.s ? 1 : 0;
    F[2 * i] = (parseEng(p.fx) || 0) * 1e3; F[2 * i + 1] = -(parseEng(p.fy) || 0) * 1e3;
  });
  const det = { j: used.filter(Boolean).length, m: mem.length, r };
  const geo = mem.map(([a, b]) => { const dx = (nodes[b].x - nodes[a].x) * g, dy = (nodes[b].y - nodes[a].y) * g, L = Math.hypot(dx, dy); return { a, b, L, c: dx / L, s: dy / L }; });
  /* stiffness with EA = 1, so the singularity test does not depend on the material */
  const K = Array.from({ length: 2 * n }, () => new Array(2 * n).fill(0));
  for (const m of geo) { const d = [2 * m.a, 2 * m.a + 1, 2 * m.b, 2 * m.b + 1], q = [-m.c, -m.s, m.c, m.s]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K[d[i]][d[j]] += q[i] * q[j] / m.L; }
  const fr = []; for (let d = 0; d < 2 * n; d++) if (!fixed[d]) fr.push(d);
  const uh = new Array(2 * n).fill(0);
  if (fr.length) {
    const x = solveLin(fr.map(a => fr.map(b => K[a][b])), fr.map(a => F[a]), 1e-9);
    if (!x || x.some(v => !isFinite(v))) return { ok: false, det, why: det.m + det.r < 2 * det.j ? `Not stable yet: ${det.m} members and ${det.r} support reactions cannot hold ${det.j} joints (need at least ${2 * det.j}). Add members or supports.` : 'Not stable: part of the frame can still move as a mechanism. Triangulate it or add a support.' };
    fr.forEach((d, i) => { uh[d] = x[i]; });
  }
  const N = geo.map(m => ((uh[2 * m.b] - uh[2 * m.a]) * m.c + (uh[2 * m.b + 1] - uh[2 * m.a + 1]) * m.s) / m.L);
  const R = new Array(2 * n).fill(0);
  for (let d = 0; d < 2 * n; d++) if (fixed[d] && used[d >> 1]) { let s = -F[d]; for (let e = 0; e < 2 * n; e++) s += K[d][e] * uh[e]; R[d] = s; }
  return { ok: true, det, geo, N, R, u: uh.map(x => x / (E * A)), A, E, g };
}

tool({
  id: 'truss', name: 'Truss simulator', cat: 'mechanical', sub: 'Structures',
  desc: 'Draw a 2D pin-jointed truss on a grid, add supports and loads, and see member forces, reactions and the deflected shape update as you edit.',
  tags: 'truss frame pin jointed bridge roof method of joints stiffness member force tension compression reaction deflection simulate 2d structure',
  render(root) {
    let T = store.get('in.truss', null); if (!T || !T.nodes) T = trussPreset('pratt');
    let mode = 'sel', sel = null, down = null, sol = trussSolve(T), ed = null;
    root.innerHTML = `<div class="simwrap">
      <div class="simbar"><div class="seg" id="tr-mode" style="flex:1;min-width:240px;max-width:380px"><button type="button" data-m="sel">Select and move</button><button type="button" data-m="draw">Draw members</button></div>
        <label>Example <select id="tr-preset" class="inp" style="width:auto"><option value="">Choose...</option>${Object.keys(TRUSS_PRESETS).map(k => `<option value="${k}">${TRUSS_PRESETS[k][0]}</option>`).join('')}</select></label>
        <button type="button" class="btn" id="tr-clear">Clear</button></div>
      <div class="tr-wrap" id="tr-wrap"><div id="tr-body"></div></div>
      <div class="simbar" id="tr-insp"></div>
      <div class="simbar">
        <label>Material <select id="tr-mat" class="inp" style="width:auto">${Object.keys(MATERIALS).map(k => `<option value="${k}">${MATERIALS[k][0]}</option>`).join('')}</select></label>
        <label>Member area <input id="tr-A" class="inp" type="text" inputmode="decimal"> mm²</label>
        <label>Grid spacing <input id="tr-grid" class="inp" type="text" inputmode="decimal"> m</label></div>
      <div id="tr-res"></div>
      <p class="note">Joints are pinned and members carry axial force only, so loads belong on joints. All members share one area and material. Compression members are not checked for buckling: compare their force with the Euler load for the section you choose.</p></div>`;
    const wrap = $('#tr-wrap', root), body = $('#tr-body', root), insp = $('#tr-insp', root), res = $('#tr-res', root);
    /* a boxed value in the drawing that opens the editor when tapped */
    const edl = (k, x, y, text, anchor = 'middle') => { const w = text.length * CH + 12; let bx = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w + 6 : x - 6; const W = wrap.clientWidth || 600, sh = bx < 2 ? 2 - bx : bx + w > W - 2 ? W - 2 - bx - w : 0; bx += sh; x += sh; return `<g class="k-edg" data-k="${k}" tabindex="0" role="button" aria-label="Edit ${esc(text)}"><rect class="k-edb" x="${r2(bx)}" y="${r2(y - 15)}" width="${r2(w)}" height="21" rx="3"/><text class="k-ed" x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}">${esc(text)}</text></g>`; };
    const kN = f => fmt(Math.abs(f) / 1000, 3);
    const nodeAt = (x, y) => T.nodes.findIndex(n => n.x === x && n.y === y);
    function draw() {
      const W = wrap.clientWidth || 600, c = W / TRUSS_COLS, H = TRUSS_ROWS * c, X = x => r2(x * c), Y = y => r2((TRUSS_ROWS - y) * c), s = sol, small = c < 40;
      let g = '';
      for (let x = 0; x <= TRUSS_COLS; x++) for (let y = 0; y <= TRUSS_ROWS; y++) g += `<circle class="tr-dot" cx="${X(x)}" cy="${Y(y)}" r="1.4"/>`;
      const nmax = s.ok ? Math.max(1e-9, ...s.N.map(Math.abs)) : 1;
      /* deflected shape */
      let scale = 0;
      if (s.ok) {
        const umax = Math.max(...T.nodes.map((_, i) => Math.hypot(s.u[2 * i], s.u[2 * i + 1])));
        if (umax > 0) { scale = 0.45 * s.g / umax; const DX = i => r2((T.nodes[i].x + s.u[2 * i] / s.g * scale) * c), DY = i => r2((TRUSS_ROWS - T.nodes[i].y - s.u[2 * i + 1] / s.g * scale) * c); for (const m of T.mem) g += `<line class="tr-def" x1="${DX(m[0])}" y1="${DY(m[0])}" x2="${DX(m[1])}" y2="${DY(m[1])}"/>`; }
      }
      T.mem.forEach((m, i) => {
        const a = T.nodes[m[0]], b = T.nodes[m[1]], N = s.ok ? s.N[i] : 0, zero = Math.abs(N) < nmax * 1e-6, cls = !s.ok || zero ? 'tr-0' : N > 0 ? 'tr-t' : 'tr-c';
        g += `<line class="${cls}${sel && sel.t === 'm' && sel.i === i ? ' tr-sel' : ''}" x1="${X(a.x)}" y1="${Y(a.y)}" x2="${X(b.x)}" y2="${Y(b.y)}" stroke-linecap="round"/>`;
        if (s.ok) { const dx = b.x - a.x, dy = -(b.y - a.y), L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, sg = ny > 0 || (ny === 0 && nx > 0) ? -1 : 1; g += `<text class="tr-lab ${cls}" x="${r2((a.x + b.x) / 2 * c + nx * sg * 11)}" y="${r2((TRUSS_ROWS - (a.y + b.y) / 2) * c + ny * sg * 11 + 4)}" text-anchor="middle">${zero ? '0' : kN(N) + (N > 0 ? ' T' : ' C')}</text>`; }
      });
      if (down && mode === 'draw' && (down.cur[0] !== down.s[0] || down.cur[1] !== down.s[1])) g += `<line class="tr-def" x1="${X(down.s[0])}" y1="${Y(down.s[1])}" x2="${X(down.cur[0])}" y2="${Y(down.cur[1])}"/>`;
      T.nodes.forEach((p, i) => {
        const x = +X(p.x), y = +Y(p.y), fx = parseEng(p.fx) || 0, fy = parseEng(p.fy) || 0, al = small ? 26 : 40;
        if (p.s === 'pin' || p.s === 'ry') g += `<path class="tr-sup" d="M${x} ${y + 5}l-10 15h20z"/>` + (p.s === 'ry' ? `<circle class="tr-sup" cx="${x - 5}" cy="${y + 24}" r="3.5"/><circle class="tr-sup" cx="${x + 5}" cy="${y + 24}" r="3.5"/>` : `<path class="tr-sup" d="M${x - 14} ${y + 20}h28"/>`);
        if (p.s === 'rx') g += `<path class="tr-sup" d="M${x - 5} ${y}l-15 -10v20z"/><circle class="tr-sup" cx="${x - 24}" cy="${y - 5}" r="3.5"/><circle class="tr-sup" cx="${x - 24}" cy="${y + 5}" r="3.5"/>`;
        /* load arrows start at the joint and point the way the load pushes, clear of the members above */
        const eK = ed ? ed.key() : null, dn = fy >= 0, rt = fx >= 0;       /* a load being edited stays on show even while its box is empty */
        if (fy || eK === 'fy' + i) g += SK.arrow(x, dn ? y + 9 : y - 9, x, dn ? y + al + 8 : y - al - 8, 'tr-load') + edl('fy' + i, x, dn ? y + al + 23 : y - al - 13, p.fy + ' kN');
        if (fx || eK === 'fx' + i) g += SK.arrow(rt ? x + 9 : x - 9, y, rt ? x + al + 8 : x - al - 8, y, 'tr-load') + edl('fx' + i, rt ? x + al + 14 : x - al - 14, y + 4, p.fx + ' kN', rt ? 'start' : 'end');
        if (s.ok) {
          const Rx = s.R[2 * i], Ry = s.R[2 * i + 1], tiny = nmax * 1e-6 + 1e-9, oy = y + 27, rl = small ? 13 : 24;
          if (Math.abs(Ry) > tiny) g += SK.arrow(x, Ry > 0 ? oy + rl : oy, x, Ry > 0 ? oy : oy + rl, 'tr-reac') + `<text class="tr-lab tr-rc" x="${x}" y="${oy + rl + 12}" text-anchor="middle">${kN(Ry)} kN</text>`;
          if (Math.abs(Rx) > tiny) { const ox = p.s === 'rx' ? x - 32 : x - 14; g += SK.arrow(Rx > 0 ? ox - 28 : ox, y, Rx > 0 ? ox : ox - 28, y, 'tr-reac') + `<text class="tr-lab tr-rc" x="${ox - 32}" y="${y + 4}" text-anchor="end">${kN(Rx)} kN</text>`; }
        }
        g += `<circle class="tr-node${sel && sel.t === 'n' && sel.i === i ? ' tr-sel' : ''}" cx="${x}" cy="${y}" r="${small ? 6.5 : 8}"/><text x="${x}" y="${y + 3.5}" text-anchor="middle" style="font-size:${small ? 9 : 10}px">${i + 1}</text>`;
      });
      g += `<text class="tr-lab tr-0" x="8" y="16">${s.ok ? (small ? `T tension, C compression, shape ×${fmt(scale, 2)}` : `Forces in kN. T tension, C compression. Deflection drawn ×${fmt(scale, 2)}`) : 'Not solved'}</text>`;
      /* scale bar for one grid square, and the member area: both editable */
      g += SK._dim(20, 38, 20 + c, 38, [20, 50], [20 + c, 50]) + edl('grid', 34 + c + (c < 24 ? 14 : 0), 43, 'grid ' + T.grid + ' m', 'start') + edl('A', W - 10, 43, 'area ' + T.A + ' mm²', 'end');
      body.innerHTML = `<svg width="${W}" height="${r2(H)}" role="img" aria-label="Truss with member forces, reactions and deflected shape">${g}</svg>`;
      if (ed) ed.place();
    }
    function results() {
      const s = sol;
      if (!s.ok) { res.innerHTML = `<div class="msg bad">${s.why}</div>`; return; }
      const maxT = Math.max(0, ...s.N), maxC = Math.max(0, ...s.N.map(x => -x)), nAbs = Math.max(maxT, maxC), d = T.nodes.map((_, i) => Math.hypot(s.u[2 * i], s.u[2 * i + 1])), dm = Math.max(...d), deg = s.det.m + s.det.r - 2 * s.det.j;
      const r = (l, v, u, hl) => `<div class="r${hl ? ' hl' : ''}"><div class="l">${l}</div><div class="v"><span>${v}</span>${u ? `<em>${u}</em>` : ''}</div></div>`;
      res.innerHTML = `<div class="rlist">${r('Largest tension', kN(maxT), 'kN', 1)}${r('Largest compression', kN(maxC), 'kN', 1)}${r('Largest deflection', fmt(dm * 1000, 3), 'mm at joint ' + (d.indexOf(dm) + 1), 1)}${r('Highest stress', fmt(nAbs / s.A / 1e6, 3), 'MPa')}
        <div class="r t"><div class="l">Determinacy</div><div class="v">${deg === 0 ? 'Statically determinate' : 'Indeterminate, ' + deg + (deg === 1 ? ' redundant' : ' redundants')}</div></div></div>
        <div class="scroll" style="margin-top:12px"><table class="tb"><thead><tr><th>Member</th><th>Joints</th><th>Length, m</th><th>Force, kN</th><th>Stress, MPa</th><th>Change in length, mm</th></tr></thead><tbody>
        ${s.geo.map((m, i) => `<tr data-k="m${i}"${sel && sel.t === 'm' && sel.i === i ? ' class="on"' : ''}><td>${i + 1}</td><td>${m.a + 1} to ${m.b + 1}</td><td>${fmt(m.L, 4)}</td><td>${kN(s.N[i])} ${Math.abs(s.N[i]) < nAbs * 1e-6 ? '' : s.N[i] > 0 ? 'T' : 'C'}</td><td>${fmt(s.N[i] / s.A / 1e6, 3)}</td><td>${fmt(s.N[i] * m.L / (s.E * s.A) * 1000, 3)}</td></tr>`).join('')}</tbody></table></div>
        <div class="scroll" style="margin-top:12px"><table class="tb"><thead><tr><th>Joint</th><th>Position, m</th><th>Moves right, mm</th><th>Moves up, mm</th><th>Reaction right, kN</th><th>Reaction up, kN</th></tr></thead><tbody>
        ${T.nodes.map((p, i) => `<tr data-k="n${i}"${sel && sel.t === 'n' && sel.i === i ? ' class="on"' : ''}><td>${i + 1}${p.s ? ' (' + { pin: 'pin', ry: 'roller', rx: 'side roller' }[p.s] + ')' : ''}</td><td>${fmt(p.x * s.g, 4)}, ${fmt(p.y * s.g, 4)}</td><td>${fmt(s.u[2 * i] * 1000, 3)}</td><td>${fmt(s.u[2 * i + 1] * 1000, 3)}</td><td>${p.s === 'pin' || p.s === 'rx' ? fmt(s.R[2 * i] / 1000, 3) : ''}</td><td>${p.s === 'pin' || p.s === 'ry' ? fmt(s.R[2 * i + 1] / 1000, 3) : ''}</td></tr>`).join('')}</tbody></table></div>`;
    }
    function paintInsp() {
      $$('#tr-mode button', root).forEach(b => b.classList.toggle('on', b.dataset.m === mode));
      $('#tr-mat', root).value = T.mat; if (document.activeElement !== $('#tr-A', root)) $('#tr-A', root).value = T.A; if (document.activeElement !== $('#tr-grid', root)) $('#tr-grid', root).value = T.grid;
      if (!sel) { insp.innerHTML = `<span class="note" style="margin:0">${mode === 'draw' ? 'Drag between grid points to add a member. Joints are made for you.' : 'Tap a joint to set its support and load, or drag it to move. Tap any boxed number in the drawing to change it.'}</span>`; return; }
      if (sel.t === 'n') {
        const p = T.nodes[sel.i];
        insp.innerHTML = `<b>Joint ${sel.i + 1}</b><label>Support <select id="tr-sup" class="inp" style="width:auto"><option value="">None</option><option value="pin">Pin</option><option value="ry">Roller, holds vertical</option><option value="rx">Roller, holds horizontal</option></select></label>
          <label>Load down <input id="tr-fy" class="inp" type="text" inputmode="decimal" value="${esc(p.fy)}"> kN</label><label>Load right <input id="tr-fx" class="inp" type="text" inputmode="decimal" value="${esc(p.fx)}"> kN</label><button type="button" class="btn" id="tr-del">Delete joint</button>`;
        $('#tr-sup', root).value = p.s;
      } else {
        const m = T.mem[sel.i];
        insp.innerHTML = `<b>Member ${sel.i + 1}</b><span>joint ${m[0] + 1} to joint ${m[1] + 1}${sol.ok ? ', ' + fmt(sol.geo[sel.i].L, 4) + ' m, ' + kN(sol.N[sel.i]) + ' kN ' + (sol.N[sel.i] > 0 ? 'tension' : 'compression') : ''}</span><button type="button" class="btn" id="tr-del">Delete member</button>`;
      }
    }
    ed = drawingEditor(wrap, body, {
      get: k => (k === 'grid' ? T.grid : k === 'A' ? T.A : T.nodes[+k.slice(2)][k.slice(0, 2)]),
      set(k, val) {
        const x = parseEng(val);
        if (k === 'grid' || k === 'A') { T[k] = val; changed(true); return x > 0; }
        T.nodes[+k.slice(2)][k.slice(0, 2)] = val; changed(true); return isFinite(x);
      }
    });
    const changed = (insp0) => { store.set('in.truss', T); sol = trussSolve(T); draw(); results(); if (insp0) paintInsp(); };
    const gp = e => { const r = wrap.getBoundingClientRect(), c = r.width / TRUSS_COLS; return [(e.clientX - r.left) / c, TRUSS_ROWS - (e.clientY - r.top) / c]; };
    const snap = p => [clamp(Math.round(p[0]), 0, TRUSS_COLS), clamp(Math.round(p[1]), 0, TRUSS_ROWS)];
    const hitNode = p => { let b = -1, d = 0.5; T.nodes.forEach((n, i) => { const dd = Math.hypot(n.x - p[0], n.y - p[1]); if (dd < d) { d = dd; b = i; } }); return b; };
    const hitMem = p => { let b = -1, d = 0.32; T.mem.forEach((m, i) => { const a = T.nodes[m[0]], q = T.nodes[m[1]], dx = q.x - a.x, dy = q.y - a.y, t = clamp(((p[0] - a.x) * dx + (p[1] - a.y) * dy) / (dx * dx + dy * dy), 0, 1), dd = Math.hypot(p[0] - a.x - t * dx, p[1] - a.y - t * dy); if (dd < d) { d = dd; b = i; } }); return b; };
    wrap.addEventListener('pointerdown', e => {
      if (e.target.closest('[data-k]') || e.target.tagName === 'INPUT') return;      /* boxed values open the editor instead */
      e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch (x) {}
      const p = gp(e);
      if (mode === 'draw') { down = { s: snap(p), cur: snap(p) }; return; }
      const ni = hitNode(p), mi = ni < 0 ? hitMem(p) : -1;
      sel = ni >= 0 ? { t: 'n', i: ni } : mi >= 0 ? { t: 'm', i: mi } : null; down = ni >= 0 ? { move: ni, moved: false } : null;
      paintInsp(); draw(); results();
    });
    wrap.addEventListener('pointermove', e => {
      if (!down) return; const s = snap(gp(e));
      if (mode === 'draw') { if (s[0] !== down.cur[0] || s[1] !== down.cur[1]) { down.cur = s; draw(); } }
      else if (nodeAt(s[0], s[1]) < 0) { T.nodes[down.move].x = s[0]; T.nodes[down.move].y = s[1]; down.moved = true; sol = trussSolve(T); draw(); }
    });
    const up = () => {
      if (!down) return;
      if (mode === 'draw') {
        const mk = q => { let i = nodeAt(q[0], q[1]); if (i < 0) { T.nodes.push({ x: q[0], y: q[1], s: '', fx: '0', fy: '0' }); i = T.nodes.length - 1; } return i; };
        const a = mk(down.s);
        if (down.cur[0] !== down.s[0] || down.cur[1] !== down.s[1]) { const b = mk(down.cur); if (!T.mem.some(m => (m[0] === a && m[1] === b) || (m[0] === b && m[1] === a))) T.mem.push([a, b]); }
        down = null; changed(true);
      } else { const mv = down.moved; down = null; if (mv) changed(true); }
    };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', () => { down = null; draw(); });
    root.addEventListener('click', e => {
      const t = e.target, mb = t.closest('#tr-mode button'), row = t.closest('#tr-res tr[data-k]');
      if (mb) { mode = mb.dataset.m; sel = null; paintInsp(); draw(); }
      else if (row) { sel = { t: row.dataset.k[0], i: +row.dataset.k.slice(1) }; paintInsp(); draw(); results(); }
      else if (t.id === 'tr-clear') { T.nodes = []; T.mem = []; sel = null; mode = 'draw'; changed(true); }
      else if (t.id === 'tr-del' && sel) {
        if (sel.t === 'm') T.mem.splice(sel.i, 1);
        else { const i = sel.i; T.nodes.splice(i, 1); T.mem = T.mem.filter(m => m[0] !== i && m[1] !== i).map(m => [m[0] > i ? m[0] - 1 : m[0], m[1] > i ? m[1] - 1 : m[1]]); }
        sel = null; changed(true);
      }
    });
    root.addEventListener('input', e => {
      const t = e.target, p = sel && sel.t === 'n' ? T.nodes[sel.i] : null;
      if (t.id === 'tr-A') { T.A = t.value; changed(); } else if (t.id === 'tr-grid') { T.grid = t.value; changed(); }
      else if (t.id === 'tr-fx' && p) { p.fx = t.value; changed(); } else if (t.id === 'tr-fy' && p) { p.fy = t.value; changed(); }
    });
    root.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'tr-preset' && t.value) { T = trussPreset(t.value); t.value = ''; sel = null; mode = 'sel'; changed(true); }
      else if (t.id === 'tr-mat') { T.mat = t.value; changed(); }
      else if (t.id === 'tr-sup' && sel && sel.t === 'n') { T.nodes[sel.i].s = t.value; changed(); }
    });
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    paintInsp(); draw(); results();
    return () => window.removeEventListener('resize', onResize);
  }
});
