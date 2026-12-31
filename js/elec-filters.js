'use strict';
/* Electrical: filter design. */

/* Roots of c[0] + c[1] s + ... + c[n] s^n (Durand-Kerner). */
function polyRoots(c) {
  const n = c.length - 1, a = c.map(x => x / c[n]), R = 1 + Math.abs(a[0]) ** (1 / n);
  const r = Array.from({ length: n }, (_, k) => [R * Math.cos(2 * Math.PI * k / n + 0.4), R * Math.sin(2 * Math.PI * k / n + 0.4)]);
  for (let it = 0; it < 800; it++) {
    let d = 0;
    for (let i = 0; i < n; i++) {
      let p = [1, 0]; for (let k = n - 1; k >= 0; k--) p = cx.add(cx.mul(p, r[i]), [a[k], 0]);
      let q = [1, 0]; for (let j = 0; j < n; j++) if (j !== i) q = cx.mul(q, cx.sub(r[i], r[j]));
      const s = cx.div(p, q); r[i] = cx.sub(r[i], s); d = Math.max(d, cx.abs(s));
    }
    if (d < 1e-13) break;
  }
  return r;
}
/* Pole pairs {w, q} and optional real pole, normalised so cutoff = 1.
   Cutoff is the -3 dB point for Butterworth and Bessel and the ripple band edge for Chebyshev. */
function filterPoles(kind, n, ripple) {
  const pairs = []; let real = null;
  if (kind === 'bessel') {
    const fact = k => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return f; };
    const c = Array.from({ length: n + 1 }, (_, k) => fact(2 * n - k) / (2 ** (n - k) * fact(k) * fact(n - k)));
    const mag = w => { let p = [0, 0]; for (let k = n; k >= 0; k--) p = cx.add(cx.mul(p, [0, w]), [c[k], 0]); return c[0] / cx.abs(p); };
    let lo = 0.1, hi = 20; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (mag(m) > Math.SQRT1_2) lo = m; else hi = m; }
    const w3 = (lo + hi) / 2;
    for (const p of polyRoots(c)) {
      const w = cx.abs(p) / w3;
      if (Math.abs(p[1]) < 1e-7) real = w; else if (p[1] > 0) pairs.push({ w, q: cx.abs(p) / (2 * Math.abs(p[0])) });
    }
  } else {
    const a = kind === 'cheby' ? Math.asinh(1 / Math.sqrt(10 ** (ripple / 10) - 1)) / n : 0;
    const sh = kind === 'cheby' ? Math.sinh(a) : 1, ch = kind === 'cheby' ? Math.cosh(a) : 1;
    for (let k = 1; k <= Math.floor(n / 2); k++) {
      const th = (2 * k - 1) * Math.PI / (2 * n), s = sh * Math.sin(th), w = ch * Math.cos(th), w0 = Math.hypot(s, w);
      pairs.push({ w: w0, q: w0 / (2 * s) });
    }
    if (n % 2) real = sh;
  }
  pairs.sort((x, y) => x.q - y.q);
  return { pairs, real };
}
/* Low-pass prototype element values g1..gn and the load g(n+1) for equal-ripple or maximally flat ladders. */
function ladderG(kind, n, ripple) {
  const g = [];
  if (kind === 'butter') { for (let k = 1; k <= n; k++) g.push(2 * Math.sin((2 * k - 1) * Math.PI / (2 * n))); return { g, load: 1 }; }
  const beta = Math.log(1 / Math.tanh(ripple / 17.37)), gam = Math.sinh(beta / (2 * n));
  const a = k => Math.sin((2 * k - 1) * Math.PI / (2 * n)), b = k => gam * gam + Math.sin(k * Math.PI / n) ** 2;
  g.push(2 * a(1) / gam);
  for (let k = 2; k <= n; k++) g.push(4 * a(k - 1) * a(k) / (b(k - 1) * g[k - 2]));
  return { g, load: n % 2 ? 1 : 1 / Math.tanh(beta / 4) ** 2 };
}
const dB = x => 20 * Math.log10(x);

tool({
  id: 'rc-filter', name: 'RC and RL filter', cat: 'electrical', sub: 'Filters',
  desc: 'First-order low-pass or high-pass. Work from parts or from a cutoff, with gain and phase plots.',
  tags: 'low pass high pass cutoff corner frequency time constant bode first order',
  spec: {
    inputs: [
      { k: 'type', label: 'Response', type: 'seg', val: 'lp', opts: [['lp', 'Low-pass'], ['hp', 'High-pass']] },
      { k: 'topo', label: 'Parts', type: 'seg', val: 'rc', opts: [['rc', 'R and C'], ['rl', 'R and L']] },
      { k: 'mode', label: 'Work from', type: 'seg', val: 'p', opts: [['p', 'Part values'], ['f', 'Cutoff']] },
      { k: 'R', label: 'Resistance', type: 'eng', unit: 'Ω', val: '10k', pos: true },
      { k: 'C', label: 'Capacitance', type: 'eng', unit: 'F', val: '100n', pos: true, show: v => v.topo === 'rc' && v.mode === 'p' },
      { k: 'L', label: 'Inductance', type: 'eng', unit: 'H', val: '10m', pos: true, show: v => v.topo === 'rl' && v.mode === 'p' },
      { k: 'fc', label: 'Cutoff frequency', type: 'eng', unit: 'Hz', val: '1k', pos: true, show: v => v.mode === 'f' },
      { k: 'f', label: 'Check at frequency', type: 'eng', unit: 'Hz', val: '5k', pos: true }
    ],
    compute(v) {
      let { R, C, L } = v, fc;
      const rc = v.topo === 'rc';
      if (v.mode === 'f') { fc = v.fc; if (rc) C = 1 / (2 * Math.PI * R * fc); else L = R / (2 * Math.PI * fc); }
      else fc = rc ? 1 / (2 * Math.PI * R * C) : R / (2 * Math.PI * L);
      const tau = 1 / (2 * Math.PI * fc), lp = v.type === 'lp';
      const H = f => { const x = f / fc, d = Math.hypot(1, x); return lp ? [1 / d, -Math.atan(x)] : [x / d, Math.PI / 2 - Math.atan(x)]; };
      const fs = logspace(fc / 100, fc * 100, 160), h = H(v.f);
      /* series element then shunt element */
      const ser = rc ? (lp ? 'r' : 'c') : (lp ? 'l' : 'r'), sh = rc ? (lp ? 'c' : 'r') : (lp ? 'r' : 'l');
      const lab = t => t === 'r' ? ['R', eng(R, 'Ω'), v, 'R'] : t === 'c' ? ['C', eng(C, 'F'), v, 'C'] : ['L', eng(L, 'H'), v, 'L'];
      const W = DW(400), xn = Math.round(W * 0.52), xo = W - 34; SK.W = W;
      const g = SK.term(26, 60, 'Vin', 'middle') + SK.part(ser, 30, 60, xn, 60, ...lab(ser)) + SK.dot(xn, 60) + SK.part(sh, xn, 60, xn, 150, ...lab(sh)) + SK.gnd(xn, 150) +
        SK.wire(xn, 60, xo - 4, 60) + SK.term(xo, 60, 'Vout', 'middle');
      return {
        svg: [svgWrap(W, 175, g, 'Filter schematic'),
          plotSVG({ series: [{ pts: fs.map(f => [f, dB(H(f)[0])]), name: 'Gain, dB' }], xlog: true, xl: 'Frequency, Hz', ymin: -40, ymax: 0, vl: [{ x: fc, label: 'fc', v, k: 'fc' }, { x: v.f, label: 'check', v, k: 'f' }], h: 220 }),
          plotSVG({ series: [{ pts: [] }, { pts: fs.map(f => [f, H(f)[1] * 180 / Math.PI]), name: 'Phase, degrees' }], xlog: true, xl: 'Frequency, Hz', vl: [{ x: fc, label: 'fc' }], h: 190 })],
        out: [{ l: 'Cutoff (−3 dB)', v: fc, eng: 'Hz', hl: true }, rc ? { l: 'Capacitance', v: C, eng: 'F', hl: v.mode === 'f' } : { l: 'Inductance', v: L, eng: 'H', hl: v.mode === 'f' },
          { l: 'Time constant', v: tau, eng: 's' }, { l: 'Rise time, 10 to 90%', v: 2.197 * tau, eng: 's' },
          { h: 'At ' + eng(v.f, 'Hz') }, { l: 'Gain', v: dB(h[0]), u: 'dB' }, { l: 'Gain, ratio', v: h[0] }, { l: 'Phase', v: h[1] * 180 / Math.PI, u: '°' }],
        note: 'Assumes a low source impedance and a light load. Slope beyond cutoff is 20 dB per decade.'
      };
    }
  }
});

tool({
  id: 'lc-filter', name: 'LC ladder filter design', cat: 'electrical', sub: 'Filters',
  desc: 'Butterworth or Chebyshev LC ladders up to 7th order, with part values and the real response computed from them.',
  tags: 'passive filter inductor capacitor butterworth chebyshev low pass high pass rf emi pi tee network',
  spec: {
    inputs: [
      { k: 'type', label: 'Response', type: 'seg', val: 'lp', opts: [['lp', 'Low-pass'], ['hp', 'High-pass']] },
      { k: 'kind', label: 'Approximation', type: 'seg', val: 'butter', opts: [['butter', 'Butterworth'], ['cheby', 'Chebyshev']] },
      { k: 'rip', label: 'Passband ripple', unit: 'dB', val: 0.5, pos: true, show: v => v.kind === 'cheby' },
      { k: 'n', label: 'Order', type: 'select', val: '3', opts: [2, 3, 4, 5, 6, 7].map(x => [String(x), String(x)]) },
      { k: 'fc', label: 'Cutoff frequency', type: 'eng', unit: 'Hz', val: '10k', pos: true, hint: 'Chebyshev: edge of the ripple band. Butterworth: −3 dB point.' },
      { k: 'Z0', label: 'Source impedance', type: 'eng', unit: 'Ω', val: '50', pos: true },
      { k: 'first', label: 'First element', type: 'seg', val: 'sh', opts: [['sh', 'Shunt'], ['se', 'Series']] }
    ],
    compute(v) {
      const n = +v.n, lp = v.type === 'lp', w = 2 * Math.PI * v.fc, Z0 = v.Z0, pr = ladderG(v.kind, n, v.rip);
      const els = pr.g.map((g, i) => {
        const shunt = (i % 2 === 0) === (v.first === 'sh');
        const isC = shunt === lp, val = isC ? (lp ? g / (Z0 * w) : 1 / (g * Z0 * w)) : (lp ? g * Z0 / w : Z0 / (g * w));
        return { shunt, isC, val, name: (isC ? 'C' : 'L') + (i + 1) };
      });
      const RL = pr.load === 1 ? Z0 : (els[n - 1].shunt ? Z0 * pr.load : Z0 / pr.load);
      const gain = f => {
        const s = [0, 2 * Math.PI * f]; let M = [[1, 0], [0, 0], [0, 0], [1, 0]]; /* A B C D */
        for (const e of els) {
          const z = e.isC ? cx.div([1, 0], cx.mul(s, [e.val, 0])) : cx.mul(s, [e.val, 0]);
          if (e.shunt) { const y = cx.div([1, 0], z); M = [cx.add(M[0], cx.mul(M[1], y)), M[1], cx.add(M[2], cx.mul(M[3], y)), M[3]]; }
          else M = [M[0], cx.add(cx.mul(M[0], z), M[1]), M[2], cx.add(cx.mul(M[2], z), M[3])];
        }
        const den = cx.add(cx.add(cx.mul(M[0], [RL, 0]), M[1]), cx.add(cx.mul(M[2], [Z0 * RL, 0]), cx.mul(M[3], [Z0, 0])));
        return dB(2 * Math.sqrt(Z0 * RL) / cx.abs(den));
      };
      const fs = logspace(v.fc / 30, v.fc * 30, 240);
      /* schematic */
      const W = DW(560), per = Math.min(n, Math.max(2, Math.floor((W - 196) / 56))), pitch = Math.min(76, (W - 196) / per), nrow = Math.ceil(n / per), rowH = 146; SK.W = W;
      const port = (x, y, ch) => `<circle class="k-b" cx="${x}" cy="${y}" r="8"/>` + SK.txt(x, y + 4, ch, 'middle', 'k-t');
      let g = '';
      for (let r = 0; r < nrow; r++) {
        const y = 40 + r * rowH, yg = y + 76, last = r === nrow - 1; let x = 86;
        g += r === 0 ? SK.term(22, y, 'Vs', 'middle') + SK.part('r', 26, y, x, y, 'Rs', eng(Z0, 'Ω'), v, 'Z0') : port(22, y, 'ABC'[r - 1]) + SK.wire(30, y, x, y);
        els.slice(r * per, (r + 1) * per).forEach(e => {
          const t = e.isC ? 'c' : 'l', val = eng(e.val, e.isC ? 'F' : 'H', 3);
          if (e.shunt) g += SK.wire(x, y, x + pitch, y) + SK.dot(x + pitch / 2, y) + SK.part(t, x + pitch / 2, y, x + pitch / 2, yg) + SK.txt(x + pitch / 2, yg + 16, e.name) + SK.txt(x + pitch / 2, yg + 31, val, 'middle', 'k-t k-v');
          else g += SK.part(t, x, y, x + pitch, y, e.name, val);
          x += pitch;
        });
        g += last ? SK.wire(x, y, x + 30, y) + SK.part('r', x + 30, y, x + 30, yg, 'RL', eng(RL, 'Ω', 3)) + SK.wire(22, yg, x + 30, yg) : SK.wire(x, y, x + 14, y) + port(x + 22, y, 'ABC'[r]) + SK.wire(22, yg, x + 14, yg);
        g += SK.gnd(46, yg);
      }
      const chip = SK.chips(v, [['rip', 'ripple']], 14, nrow * rowH + 4, W - 28); g += chip.s;
      const out = [{ h: 'Parts' }, ...els.map(e => ({ l: e.name + (e.shunt ? ', shunt' : ', series'), v: e.val, eng: e.isC ? 'F' : 'H', hl: true })),
        { l: 'Load resistance', v: RL, eng: 'Ω' }, { h: 'Response from these parts' },
        { l: 'Loss at cutoff', v: -gain(v.fc), u: 'dB' }, { l: lp ? 'Rejection at 2 × cutoff' : 'Rejection at cutoff / 2', v: -gain(lp ? 2 * v.fc : v.fc / 2), u: 'dB' },
        { l: lp ? 'Rejection at 10 × cutoff' : 'Rejection at cutoff / 10', v: -gain(lp ? 10 * v.fc : v.fc / 10), u: 'dB' }];
      const warn = pr.load !== 1 ? [['warn', `An even-order Chebyshev ladder needs unequal terminations: use a ${eng(RL, 'Ω', 3)} load, or pick an odd order to keep both ends at ${eng(Z0, 'Ω')}.`]] : [];
      return {
        svg: [svgWrap(W, nrow * rowH + 4 + chip.h, g, 'LC ladder schematic'), plotSVG({ series: [{ pts: fs.map(f => [f, gain(f)]), name: 'Insertion gain, dB' }], xlog: true, xl: 'Frequency, Hz', ymin: -80, ymax: 0, vl: [{ x: v.fc, label: 'fc', v, k: 'fc' }] })],
        out, warn, note: 'Ideal lossless parts. Real inductors add loss and self-resonance, so check the built filter against this curve.'
      };
    }
  }
});

tool({
  id: 'active-filter', name: 'Active filter design', cat: 'electrical', sub: 'Filters',
  desc: 'Sallen-Key low-pass and high-pass, orders 1 to 8, in Butterworth, Bessel or Chebyshev. Picks real E-series parts and plots what they give.',
  tags: 'sallen key op amp filter butterworth bessel chebyshev anti alias low pass high pass second order stage q',
  spec: {
    inputs: [
      { k: 'type', label: 'Response', type: 'seg', val: 'lp', opts: [['lp', 'Low-pass'], ['hp', 'High-pass']] },
      { k: 'kind', label: 'Approximation', type: 'select', val: 'butter', opts: [['butter', 'Butterworth (flattest passband)'], ['bessel', 'Bessel (best step response)'], ['c05', 'Chebyshev, 0.5 dB ripple'], ['c1', 'Chebyshev, 1 dB ripple']] },
      { k: 'n', label: 'Order', type: 'select', val: '4', opts: [1, 2, 3, 4, 5, 6, 7, 8].map(x => [String(x), String(x)]) },
      { k: 'fc', label: 'Cutoff frequency', type: 'eng', unit: 'Hz', val: '1k', pos: true },
      { k: 'C', label: 'Base capacitor', type: 'eng', unit: 'F', val: '10n', pos: true, hint: 'Low-pass: the grounded capacitor C2. High-pass: both capacitors.' },
      { k: 'rs', label: 'Resistor series', type: 'seg', val: '96', opts: [['24', 'E24'], ['96', 'E96']] }
    ],
    compute(v) {
      const n = +v.n, lp = v.type === 'lp', cheb = v.kind[0] === 'c';
      const P = filterPoles(cheb ? 'cheby' : v.kind, n, v.kind === 'c05' ? 0.5 : 1), rs = +v.rs, C = v.C;
      const stages = [], warn = [];
      const fOf = w => lp ? v.fc * w : v.fc / w;
      if (P.real !== null) { const f0 = fOf(P.real), Ri = 1 / (2 * Math.PI * f0 * C); stages.push({ first: true, f0, Ri, R: nearE(Ri, rs), C }); }
      for (const p of P.pairs) {
        const f0 = fOf(p.w), w0 = 2 * Math.PI * f0, st = { f0, q: p.q };
        if (lp) {
          st.C2 = C; st.C1 = nearE(4 * p.q * p.q * C * 1.0001, 12, 1);
          const S = 1 / (w0 * p.q * st.C2), Pp = 1 / (w0 * w0 * st.C1 * st.C2), d = Math.sqrt(Math.max(0, S * S - 4 * Pp));
          st.R1i = (S + d) / 2; st.R2i = (S - d) / 2;
        } else { st.C1 = st.C2 = C; st.R1i = 1 / (2 * p.q * w0 * C); st.R2i = 2 * p.q / (w0 * C); }
        st.R1 = nearE(st.R1i, rs); st.R2 = nearE(st.R2i, rs); stages.push(st);
      }
      const mag = (f, ideal) => {
        let m = 1; const w = 2 * Math.PI * f;
        for (const s of stages) {
          if (s.first) { const x = w * (ideal ? s.Ri : s.R) * s.C; m *= (lp ? 1 : x) / Math.hypot(1, x); continue; }
          const R1 = ideal ? s.R1i : s.R1, R2 = ideal ? s.R2i : s.R2, a2 = R1 * R2 * s.C1 * s.C2, a1 = lp ? s.C2 * (R1 + R2) : R1 * (s.C1 + s.C2);
          m *= (lp ? 1 : a2 * w * w) / Math.hypot(1 - a2 * w * w, a1 * w);
        }
        return dB(m);
      };
      const fs = logspace(v.fc / 30, v.fc * 30, 260);
      /* actual -3 dB point */
      let lo = v.fc / 30, hi = v.fc * 30; const ref = -3;
      for (let i = 0; i < 60; i++) { const m = Math.sqrt(lo * hi); if ((mag(m) > ref) === lp) lo = m; else hi = m; }
      const out = [{ h: 'Overall, with the chosen parts' }, { l: '−3 dB frequency', v: Math.sqrt(lo * hi), eng: 'Hz', hl: true },
        { l: lp ? 'Rejection at 10 × cutoff' : 'Rejection at cutoff / 10', v: -mag(lp ? v.fc * 10 : v.fc / 10), u: 'dB' }, { l: 'Op-amps needed', v: stages.length }];
      stages.forEach((s, i) => {
        out.push({ h: `Stage ${i + 1}: ${s.first ? 'first-order RC with buffer' : 'Sallen-Key, Q = ' + fmt(s.q, 3)}, f0 = ${eng(s.f0, 'Hz', 3)}` });
        if (s.first) out.push({ l: 'R', v: s.R, eng: 'Ω', hl: true }, { l: 'C', v: s.C, eng: 'F' });
        else out.push({ l: 'R1', v: s.R1, eng: 'Ω', hl: true }, { l: 'R2', v: s.R2, eng: 'Ω', hl: true }, { l: 'C1', v: s.C1, eng: 'F', hl: lp }, { l: 'C2', v: s.C2, eng: 'F' });
        if (s.q > 3) warn.push(['warn', `Stage ${i + 1} has Q = ${fmt(s.q, 3)}. High-Q Sallen-Key stages are sensitive to part tolerance; use 1% resistors and C0G or film capacitors, or a multiple-feedback stage.`]);
      });
      const maxR = Math.max(...stages.map(s => s.first ? s.R : Math.max(s.R1, s.R2))), minR = Math.min(...stages.map(s => s.first ? s.R : Math.min(s.R1, s.R2)));
      if (maxR > 1e6) warn.push(['warn', 'Some resistors are above 1 MΩ. Use a larger base capacitor to bring them down.']);
      if (minR < 500) warn.push(['warn', 'Some resistors are below 500 Ω and will load the op-amp. Use a smaller base capacitor.']);
      /* one schematic per stage, carrying that stage's part values. The base capacitor is editable wherever it appears. */
      const a = lp ? 'r' : 'c', b = lp ? 'c' : 'r', SW = 330, SH = 218, cols = DW(700) >= 2 * SW ? 2 : 1, isBase = x => Math.abs(x - C) <= 1e-9 * C;
      const pv = (t, x, plain) => t === 'r' ? [eng(x, 'Ω', 3)] : isBase(x) && !plain ? [eng(x, 'F', 3), v, 'C'] : [eng(x, 'F', 3)];
      const stage = (s, i) => {
        SK.W = SW; SK.xmap = [[36, 22], [40, 26], [130, 98], [220, 170], [236, 184], [250, 196], [310, 256], [340, 276], [400, 300], [404, 304]];
        let g = SK.txt(36, -4, `Stage ${i + 1}: ${s.first ? 'first order' : 'Q ' + fmt(s.q, 3)}, f0 ${eng(s.f0, 'Hz', 3)}`, 'start', '') +
          SK.term(36, 110, i ? '' : 'Vin', 'middle') + SK.opamp(250, 95, false) + SK.wire(250, 80, 236, 80, 236, 56, 340, 56, 340, 95) + SK.dot(340, 95) + SK.wire(310, 95, 400, 95) + SK.term(404, 95, i === stages.length - 1 ? 'Vout' : '', 'middle') + SK.dot(220, 110) + SK.wire(220, 110, 250, 110) + SK.gnd(220, 176);
        if (s.first) g += SK.part(a, 40, 110, 220, 110, lp ? 'R' : 'C', ...pv(a, lp ? s.R : s.C)) + SK.part(b, 220, 110, 220, 176, lp ? 'C' : 'R', ...pv(b, lp ? s.C : s.R));
        else {
          const tv = pv(b, lp ? s.C1 : s.R1), tn = lp ? 'C1' : 'R1', tx = (SK.mx(130) + SK.mx(340)) / 2, km = SK.xmap;
          g += SK.part(a, 40, 110, 130, 110, lp ? 'R1' : 'C1', ...pv(a, lp ? s.R1 : s.C1)) + SK.dot(130, 110) + SK.part(a, 130, 110, 220, 110, lp ? 'R2' : 'C2', ...pv(a, lp ? s.R2 : s.C2, true)) +
            SK.part(b, 220, 110, 220, 176, lp ? 'C2' : 'R2', ...pv(b, lp ? s.C2 : s.R2)) + SK.wire(130, 110, 130, 40) + SK.part(b, 130, 40, 340, 40) + SK.wire(340, 40, 340, 56) + SK.dot(340, 56);
          SK.xmap = null; g += tv[2] ? SK.ed(v, 'C', tx, 20, 'middle', tn + ' ') : SK.txt(tx, 22, tn + ' ' + tv[0], 'middle', 'k-t k-v'); SK.xmap = km;
        }
        SK.xmap = null;
        return `<g transform="translate(${(i % cols) * SW} ${20 + Math.floor(i / cols) * SH})">${g}</g>`;
      };
      const sch = stages.map(stage).join('');
      return {
        svg: [plotSVG({ series: [{ pts: fs.map(f => [f, mag(f)]), name: 'Chosen parts' }, { pts: [] }, { pts: fs.map(f => [f, mag(f, true)]), name: 'Ideal' }], xlog: true, xl: 'Frequency, Hz', yl: 'Gain, dB', ymin: -60, ymax: 5, vl: [{ x: v.fc, label: 'fc', v, k: 'fc' }] }),
          svgWrap(cols * SW, Math.ceil(stages.length / cols) * SH + 6, sch, 'Schematic of each stage with its part values')],
        cap: 'Unity-gain Sallen-Key stages, cascaded lowest Q first. Each stage output feeds the next stage input.', out, warn,
        note: 'Chebyshev cutoff is the edge of the ripple band. Pick an op-amp with gain-bandwidth of at least 100 × Q × cutoff so its own roll-off does not shift the response.'
      };
    }
  }
});
