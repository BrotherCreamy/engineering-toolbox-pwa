'use strict';
/* Electrical: circuit analysis basics. */

tool({
  id: 'ohms-law', name: "Ohm's law and power", cat: 'electrical', sub: 'Circuit analysis',
  desc: 'Give any two of voltage, current, resistance and power to get the other two.',
  tags: 'ohm volts amps watts resistance power v=ir',
  spec: {
    inputs: [
      { k: 'pair', label: 'Known values', type: 'select', val: 'VR', opts: [['VR', 'Voltage and resistance'], ['VI', 'Voltage and current'], ['IR', 'Current and resistance'], ['PV', 'Power and voltage'], ['PI', 'Power and current'], ['PR', 'Power and resistance']] },
      { k: 'V', label: 'Voltage', type: 'eng', unit: 'V', val: '24', show: v => v.pair.includes('V') },
      { k: 'I', label: 'Current', type: 'eng', unit: 'A', val: '20m', show: v => v.pair.includes('I') },
      { k: 'R', label: 'Resistance', type: 'eng', unit: 'Ω', val: '1k2', pos: true, show: v => v.pair.includes('R') },
      { k: 'P', label: 'Power', type: 'eng', unit: 'W', val: '0.5', nn: true, show: v => v.pair.includes('P') }
    ],
    compute(v) {
      let { V, I, R, P } = v;
      switch (v.pair) {
        case 'VR': I = V / R; P = V * I; break;
        case 'VI': R = V / I; P = V * I; break;
        case 'IR': V = I * R; P = V * I; break;
        case 'PV': I = P / V; R = V / I; break;
        case 'PI': V = P / I; R = V / I; break;
        case 'PR': V = Math.sqrt(P * R); I = V / R; break;
      }
      const W = DW(400), xl = 40, xr = W - 96, xm = (xl + 70 + xr - 14) / 2; SK.W = W;
      const g = SK.part('v', xl, 150, xl, 50, 'V', eng(V, 'V'), v, 'V') + SK.wire(xl, 50, xr, 50) + SK.part('r', xr, 50, xr, 150, 'R', eng(R, 'Ω'), v, 'R') + SK.wire(xr, 150, xl, 150) +
        SK.arrow(xm - 30, 38, xm + 30, 38) + SK.ed(v, 'I', xm, 27, 'middle', 'I = ', 'I = ' + eng(I, 'A')) + SK.ed(v, 'P', xm, 176, 'middle', 'P = ', 'P = ' + eng(P, 'W'));
      return {
        svg: svgWrap(W, 190, g, 'Source driving a resistor'),
        out: [{ l: 'Voltage', v: V, eng: 'V', hl: !v.pair.includes('V') }, { l: 'Current', v: I, eng: 'A', hl: !v.pair.includes('I') },
          { l: 'Resistance', v: R, eng: 'Ω', hl: !v.pair.includes('R') }, { l: 'Power', v: P, eng: 'W', hl: !v.pair.includes('P') },
          { l: 'Conductance', v: 1 / R, eng: 'S' }, { l: 'Energy per hour', v: P, eng: 'Wh' }]
      };
    }
  }
});

tool({
  id: 'voltage-divider', name: 'Voltage divider', cat: 'electrical', sub: 'Circuit analysis',
  desc: 'Analyse a loaded divider, or design one for a target output using E96 resistors.',
  tags: 'potential divider resistor ratio attenuator thevenin e96',
  spec: {
    inputs: [
      { k: 'mode', label: 'Mode', type: 'seg', val: 'a', opts: [['a', 'Analyse'], ['d', 'Design']] },
      { k: 'Vin', label: 'Input voltage', type: 'eng', unit: 'V', val: '24' },
      { k: 'R1', label: 'R1 (top)', type: 'eng', unit: 'Ω', val: '10k', pos: true, show: v => v.mode === 'a' },
      { k: 'R2', label: 'R2 (bottom)', type: 'eng', unit: 'Ω', val: '2k7', pos: true, show: v => v.mode === 'a' },
      { k: 'Vt', label: 'Target output', type: 'eng', unit: 'V', val: '3.3', show: v => v.mode === 'd' },
      { k: 'Id', label: 'Divider current', type: 'eng', unit: 'A', val: '1m', pos: true, show: v => v.mode === 'd', hint: 'Higher current makes the output stiffer under load but wastes power.' },
      { k: 'RL', label: 'Load resistance (0 for none)', type: 'eng', unit: 'Ω', val: '0', nn: true }
    ],
    compute(v) {
      let { Vin, R1, R2, RL } = v; const out = [], warn = [];
      if (v.mode === 'd') {
        if (!(Math.abs(v.Vt) < Math.abs(Vin)) || v.Vt * Vin <= 0) throw new Error('target must be between 0 and the input voltage');
        const R2i = Math.abs(v.Vt) / v.Id, R1i = (Math.abs(Vin) - Math.abs(v.Vt)) / v.Id;
        R1 = nearE(R1i, 96); R2 = nearE(R2i, 96);
        out.push({ h: 'Design' }, { l: 'R1 ideal', v: R1i, eng: 'Ω' }, { l: 'R2 ideal', v: R2i, eng: 'Ω' }, { l: 'R1 nearest E96', v: R1, eng: 'Ω', hl: true }, { l: 'R2 nearest E96', v: R2, eng: 'Ω', hl: true });
      }
      const Rb = RL > 0 ? R2 * RL / (R2 + RL) : R2;
      const Vo = Vin * Rb / (R1 + Rb), V0 = Vin * R2 / (R1 + R2), I = Vin / (R1 + Rb), Rth = R1 * R2 / (R1 + R2);
      out.push({ h: 'Output' }, { l: RL > 0 ? 'Output, loaded' : 'Output', v: Vo, eng: 'V', hl: true });
      if (RL > 0) out.push({ l: 'Output, no load', v: V0, eng: 'V' }, { l: 'Sag from loading', v: (V0 - Vo) / V0 * 100, u: '%' });
      if (v.mode === 'd') out.push({ l: 'Error vs target', v: (Vo - v.Vt) / v.Vt * 100, u: '%' });
      out.push({ l: 'Ratio Vout/Vin', v: Vo / Vin }, { l: 'Supply current', v: I, eng: 'A' }, { l: 'Source resistance seen by load', v: Rth, eng: 'Ω' },
        { l: 'Power in R1', v: I * I * R1, eng: 'W' }, { l: 'Power in R2', v: (Vo * Vo) / R2, eng: 'W' });
      if (RL > 0 && RL < 10 * Rth) warn.push(['warn', 'The load is less than 10 times the divider source resistance, so the output moves noticeably with load.']);
      const W = DW(420), xr = 84, xo = W - 22, xL = W - 136, des = v.mode === 'd'; SK.W = W;
      let g = SK.term(26, 40) + SK.ed(v, 'Vin', 26, 27, 'middle', 'Vin ') + SK.wire(30, 40, xr, 40) + SK.part('r', xr, 40, xr, 120, 'R1', eng(R1, 'Ω'), v, 'R1') + SK.dot(xr, 120) +
        SK.part('r', xr, 120, xr, 200, 'R2', eng(R2, 'Ω'), v, 'R2') + SK.gnd(xr, 200) + SK.wire(xr, 120, xo - 4, 120) + SK.term(xo, 120) +
        (des ? SK.ed(v, 'Vt', xo + 4, 107, 'end', 'target ') + SK.txt(xo + 4, 138, 'Vout ' + eng(Vo, 'V'), 'end', 'k-t k-v') : SK.txt(xo + 4, 110, 'Vout ' + eng(Vo, 'V'), 'end', 'k-t k-v'));
      if (des) g += SK.ed(v, 'Id', 14, 200, 'start', 'I ');
      g += RL > 0 ? SK.dot(xL, 120) + SK.part('r', xL, 120, xL, 200, 'RL', eng(RL, 'Ω'), v, 'RL') + SK.gnd(xL, 200) : SK.ed(v, 'RL', xo + 4, 200, 'end', 'load ');
      return { svg: svgWrap(W, 225, g, 'Voltage divider schematic'), out, warn };
    }
  }
});

/* ---------- Kirchhoff network solver ---------- */
function kirchhoffSolve(rows) {
  const nodes = [...new Set(rows.flatMap(r => [r.a, r.b]))].sort((x, y) => x - y);
  const ref = nodes.includes(0) ? 0 : nodes[0];
  const un = nodes.filter(n => n !== ref), idx = {}; un.forEach((n, i) => { idx[n] = i; });
  const vs = rows.filter(r => r.type === 'V'), N = un.length + vs.length;
  const A = Array.from({ length: N }, () => new Array(N).fill(0)), z = new Array(N).fill(0);
  const add = (r, c, x) => { if (r !== undefined && c !== undefined) A[r][c] += x; };
  rows.forEach(r => {
    const a = idx[r.a], b = idx[r.b];
    if (r.type === 'R') { const g = 1 / r.val; add(a, a, g); add(b, b, g); add(a, b, -g); add(b, a, -g); }
    else if (r.type === 'I') { if (a !== undefined) z[a] -= r.val; if (b !== undefined) z[b] += r.val; }
    else { const j = un.length + vs.indexOf(r); add(a, j, 1); add(b, j, -1); add(j, a, 1); add(j, b, -1); z[j] = r.val; }
  });
  const labels = un.map(n => 'V' + n).concat(vs.map(r => 'I(' + r.name + ')'));
  const A0 = A.map(r => r.slice()), z0 = z.slice();
  const x = N ? solveLin(A, z) : [];
  if (!x) return { error: 'No unique solution. Check for a loop made only of voltage sources, a current source with no return path, or a part of the network that is not connected to the reference node.' };
  const V = {}; V[ref] = 0; un.forEach((n, i) => { V[n] = x[i]; });
  const br = rows.map(r => {
    const v = V[r.a] - V[r.b];
    const i = r.type === 'R' ? v / r.val : r.type === 'I' ? r.val : x[un.length + vs.indexOf(r)];
    return { r, v, i, p: v * i };
  });
  return { nodes, ref, un, V, br, A0, z0, labels };
}

tool({
  id: 'kirchhoff', name: 'Kirchhoff network solver', cat: 'electrical', sub: 'Circuit analysis',
  desc: 'Enter any network of resistors and sources by node number. Solves every voltage and current and shows the KCL and KVL working.',
  tags: 'kcl kvl nodal analysis mesh loop node voltage network dc circuit matrix',
  render(root) {
    const key = 'in.kirchhoff';
    const DEF = () => [
      { type: 'V', a: 1, b: 0, val: '10' }, { type: 'R', a: 1, b: 2, val: '2' }, { type: 'R', a: 2, b: 0, val: '4' },
      { type: 'R', a: 2, b: 3, val: '3' }, { type: 'V', a: 3, b: 0, val: '5' }];
    let rows = store.get(key, null) || DEF();
    const TN = { R: 'Resistor', V: 'Voltage source', I: 'Current source' }, UN = { R: 'Ω', V: 'V', I: 'A' };
    root.innerHTML = `<div class="calc">
      <section class="pane inputs"><h2>Network <button type="button" class="linkbtn" id="k-reset">Reset</button></h2>
        <div class="scroll" style="max-height:none"><table class="tb"><thead><tr><th>Part</th><th>From</th><th>To</th><th>Value</th><th></th></tr></thead><tbody id="k-rows"></tbody></table></div>
        <div class="btns" style="margin-top:10px"><button type="button" class="btn" data-add="R">+ Resistor</button><button type="button" class="btn" data-add="V">+ Voltage source</button><button type="button" class="btn" data-add="I">+ Current source</button></div>
        <p class="note">Nodes are numbers. Node 0 is the reference (0 V). A voltage source has its + terminal on the From node. A current source pushes current from From to To.</p></section>
      <div class="rcol"><section class="pane visual" id="k-vis"><div id="k-visb"></div></section>
      <section class="pane results"><h2>Results</h2><div id="k-res"></div></section></div></div>`;
    const named = () => { const c = { R: 0, V: 0, I: 0 }; return rows.map(r => Object.assign({}, r, { name: r.type + (++c[r.type]), a: parseInt(r.a, 10), b: parseInt(r.b, 10), val: parseEng(r.val) })); };
    const nodeSel = (id, v) => `<select id="${id}" class="inp" style="width:58px;padding:0 4px">${Array.from({ length: 10 }, (_, n) => `<option${n === +v ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
    function paintRows() {
      const nm = named();
      $('#k-rows', root).innerHTML = rows.map((r, i) => `<tr><td title="${TN[r.type]}">${nm[i].name}</td><td>${nodeSel('k-a-' + i, r.a)}</td><td>${nodeSel('k-b-' + i, r.b)}</td>
        <td><span style="display:flex;gap:4px;align-items:center"><input id="k-v-${i}" class="inp" style="width:84px" type="text" value="${esc(r.val)}" aria-label="${nm[i].name} value">${UN[r.type]}</span></td>
        <td><button type="button" class="linkbtn" data-del="${i}" aria-label="Remove ${nm[i].name}">Remove</button></td></tr>`).join('');
    }
    function draw(s, nm) {
      VISW = paneWidth($('#k-vis', root), [$('.rcol', root), root]);
      const W = DW(600), H = 330, n = s.nodes.length, pos = {}, rx = Math.min(210, W / 2 - 62); SK.W = W;
      const lab = { _lab: {} }; rows.forEach((r, i) => { lab._lab['v' + i] = r.val + ' ' + UN[r.type]; });
      const order = [s.ref, ...s.un];
            order.forEach((nd, k) => { const a = Math.PI / 2 + k * 2 * Math.PI / n; pos[nd] = [W / 2 + rx * Math.cos(a), H / 2 - 8 + 115 * Math.sin(a)]; });
      const groups = {};
      s.br.forEach(b => { const k = Math.min(b.r.a, b.r.b) + '-' + Math.max(b.r.a, b.r.b); (groups[k] = groups[k] || []).push(b); });
      let g = '';
      for (const k in groups) groups[k].forEach((b, j) => {
        const lo = Math.min(b.r.a, b.r.b), hi = Math.max(b.r.a, b.r.b), p = pos[lo], q = pos[hi];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
        const o = (j - (groups[k].length - 1) / 2) * 44, inset = o ? Math.min(26, L / 4) : 0;
        const sa = [p[0] + ux * inset - uy * o, p[1] + uy * inset + ux * o], sb = [q[0] - ux * inset - uy * o, q[1] - uy * inset + ux * o];
        if (o) g += SK.wire(p[0], p[1], sa[0], sa[1]) + SK.wire(q[0], q[1], sb[0], sb[1]);
        /* part() puts + of a source, and the arrow head, at its second point */
        const fromLo = b.r.a === lo, first = b.r.type === 'V' ? (fromLo ? sb : sa) : (fromLo ? sa : sb), second = first === sa ? sb : sa;
        g += SK.part({ R: 'r', V: 'v', I: 'i' }[b.r.type], first[0], first[1], second[0], second[1], `${b.r.name} · ${eng(Math.abs(b.i), 'A', 3)}`, eng(b.r.val, UN[b.r.type]), lab, 'v' + s.br.indexOf(b), { away: [W / 2, H / 2 - 8] });
      });
      for (const nd of s.nodes) {
        const p = pos[nd];
        g += `<circle class="k-solid" cx="${r2(p[0])}" cy="${r2(p[1])}" r="12"/>` + SK.txt(p[0], p[1] + 4, nd, 'middle', '') +
          SK.txt(p[0], p[1] + (p[1] > H / 2 ? 28 : -18), nd === s.ref ? 'ref 0 V' : eng(s.V[nd], 'V'), 'middle', 'k-t k-v');
      }
      return svgWrap(W, H, g, 'Network graph with node voltages and branch currents');
    }
    function update() {
      store.set(key, rows);
      const nm = named(), res = $('#k-res', root), vis = $('#k-vis', root);
      const badRow = nm.find(r => !isFinite(r.val) || (r.type === 'R' && !(r.val > 0)) || r.a === r.b);
      if (!nm.length || badRow) { if (!nm.length) vis.hidden = true; res.innerHTML = `<div class="msg bad">${!nm.length ? 'Add at least one part.' : badRow.name + ' needs a valid value' + (badRow.type === 'R' ? ' above zero' : '') + ' and two different nodes.'}</div>`; return; }
      const s = kirchhoffSolve(nm);
      if (s.error) { vis.hidden = true; res.innerHTML = `<div class="msg bad">${s.error}</div>`; return; }
      vis.hidden = false; $('#k-visb', root).innerHTML = draw(s, nm) + '<p class="cap">The figure beside each part name is its current.</p>'; ked.place();
      const sg = x => (x < 0 ? '− ' : '+ ') + eng(Math.abs(x), 'A');
      const kcl = s.un.map(nd => {
        const terms = s.br.filter(b => b.r.a === nd || b.r.b === nd).map(b => `${sg(b.r.a === nd ? b.i : -b.i)} (${b.r.name})`);
        return `<tr><td>Node ${nd}</td><td style="text-align:left;white-space:normal">${terms.join(' ').replace(/^\+ /, '')} = 0</td></tr>`;
      }).join('');
      /* fundamental loops from a spanning tree */
      const par = {}; par[s.ref] = null; const q = [s.ref], treeB = new Set();
      while (q.length) { const u = q.shift(); s.br.forEach((b, i) => { const w = b.r.a === u ? b.r.b : b.r.b === u ? b.r.a : null; if (w !== null && !(w in par)) { par[w] = [u, i]; treeB.add(i); q.push(w); } }); }
      const up = n => { const p = []; while (par[n]) { p.push([n, par[n][0], par[n][1]]); n = par[n][0]; } return p; };
      const loops = [];
      s.br.forEach((b, i) => {
        if (treeB.has(i) || loops.length >= 6) return;
        const pa = up(b.r.a), pb = up(b.r.b);
        while (pa.length && pb.length && pa[pa.length - 1][2] === pb[pb.length - 1][2]) { pa.pop(); pb.pop(); }
        const steps = [[b.r.a, b.r.b, i], ...pb, ...pa.reverse().map(e => [e[1], e[0], e[2]])];
        const t = steps.map(e => `${(s.V[e[0]] - s.V[e[1]]) < 0 ? '− ' : '+ '}${eng(Math.abs(s.V[e[0]] - s.V[e[1]]), 'V')} (${s.br[e[2]].r.name})`);
        loops.push(`<tr><td>Loop ${loops.length + 1}</td><td style="text-align:left;white-space:normal">${t.join(' ').replace(/^\+ /, '')} = 0</td></tr>`);
      });
      const mat = `<table class="tb"><thead><tr>${s.labels.map(l => `<th>${l}</th>`).join('')}<th>=</th></tr></thead><tbody>${s.A0.map((r, i) => `<tr>${r.map(c => `<td>${fmt(c, 4)}</td>`).join('')}<td>${fmt(s.z0[i], 4)}</td></tr>`).join('')}</tbody></table>`;
      res.innerHTML = `<div class="rlist">${s.un.map(nd => `<div class="r hl"><div class="l">Node ${nd} voltage</div><div class="v"><span>${eng(s.V[nd], 'V')}</span></div></div>`).join('')}</div>
        <div class="scroll" style="margin-top:12px"><table class="tb"><thead><tr><th>Part</th><th>Nodes</th><th>Voltage</th><th>Current, From to To</th><th>Power</th></tr></thead><tbody>
        ${s.br.map(b => `<tr><td>${b.r.name}</td><td>${b.r.a} to ${b.r.b}</td><td>${eng(b.v, 'V')}</td><td>${eng(b.i, 'A')}</td><td>${eng(Math.abs(b.p), 'W')} ${b.p < -1e-15 ? 'supplied' : 'absorbed'}</td></tr>`).join('')}</tbody></table></div>
        <div class="rh" style="margin-top:12px">Kirchhoff's current law: currents leaving each node sum to zero</div><table class="tb"><tbody>${kcl}</tbody></table>
        ${loops.length ? `<div class="rh" style="margin-top:12px">Kirchhoff's voltage law: drops around each loop sum to zero</div><table class="tb"><tbody>${loops.join('')}</tbody></table>` : ''}
        <details style="margin-top:12px"><summary>Nodal matrix equation (A · x = z)</summary><div class="scroll" style="margin-top:8px">${mat}</div></details>`;
    }
    const ked = drawingEditor($('#k-vis', root), $('#k-visb', root), {
      get: k => rows[+k.slice(1)].val,
      set(k, val) { const i = +k.slice(1), x = parseEng(val), f = $('#k-v-' + i, root); rows[i].val = val; if (f) f.value = val; update(); return isFinite(x) && (rows[i].type !== 'R' || x > 0); }
    });
    root.addEventListener('input', e => {
      const m = e.target.id.match(/^k-([abv])-(\d+)$/); if (!m) return;
      rows[+m[2]][{ a: 'a', b: 'b', v: 'val' }[m[1]]] = m[1] === 'v' ? e.target.value : +e.target.value; update();
    });
    root.addEventListener('click', e => {
      const t = e.target;
      if (t.dataset.add) { const used = rows.flatMap(r => [+r.a, +r.b]); rows.push({ type: t.dataset.add, a: Math.max(1, ...used), b: 0, val: { R: '1k', V: '5', I: '10m' }[t.dataset.add] }); paintRows(); update(); }
      else if (t.dataset.del) { rows.splice(+t.dataset.del, 1); paintRows(); update(); }
      else if (t.id === 'k-reset') { rows = DEF(); paintRows(); update(); }
    });
    paintRows(); update();
    if (window.ResizeObserver) { let w0 = root.clientWidth; new ResizeObserver(() => { const w = root.clientWidth; if (root.isConnected && Math.abs(w - w0) > 8) { w0 = w; update(); } }).observe(root); }
  }
});
