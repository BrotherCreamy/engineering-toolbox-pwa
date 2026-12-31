'use strict';
/* Mechanical: beams, sections, bolted joints. Also holds the metric thread table shared with the reference pages. */

/* ISO metric threads. [d, coarse pitch, fine pitches, clearance fine/medium/coarse (ISO 273), hex across flats (ISO 4014/4017),
   socket cap head diameter, hex key (ISO 4762)] */
const METRIC = [
  [1.6, 0.35, [], [1.7, 1.8, 2], 3.2, 3, 1.5], [2, 0.4, [], [2.2, 2.4, 2.6], 4, 3.8, 1.5], [2.5, 0.45, [], [2.7, 2.9, 3.1], 5, 4.5, 2],
  [3, 0.5, [], [3.2, 3.4, 3.6], 5.5, 5.5, 2.5], [4, 0.7, [], [4.3, 4.5, 4.8], 7, 7, 3], [5, 0.8, [], [5.3, 5.5, 5.8], 8, 8.5, 4],
  [6, 1, [], [6.4, 6.6, 7], 10, 10, 5], [8, 1.25, [1], [8.4, 9, 10], 13, 13, 6], [10, 1.5, [1.25, 1], [10.5, 11, 12], 16, 16, 8],
  [12, 1.75, [1.5, 1.25], [13, 13.5, 14.5], 18, 18, 10], [14, 2, [1.5], [15, 15.5, 16.5], 21, 21, 12], [16, 2, [1.5], [17, 17.5, 18.5], 24, 24, 14],
  [18, 2.5, [1.5], [19, 20, 21], 27, 27, 14], [20, 2.5, [2, 1.5], [21, 22, 24], 30, 30, 17], [22, 2.5, [1.5], [23, 24, 26], 34, 33, 17],
  [24, 3, [2], [25, 26, 28], 36, 36, 19], [27, 3, [2], [28, 30, 32], 41, 40, 19], [30, 3.5, [2], [31, 33, 35], 46, 45, 22],
  [33, 3.5, [2], [34, 36, 38], 50, null, null], [36, 4, [3], [37, 39, 42], 55, 54, 27], [39, 4, [3], [40, 42, 45], 60, null, null],
  [42, 4.5, [3], [43, 45, 48], 65, 63, 32], [48, 5, [3], [50, 52, 56], 75, 72, 36], [56, 5.5, [4], [58, 62, 66], 85, 84, 41], [64, 6, [4], [66, 70, 74], 95, 96, 46]
];
const threadGeom = (d, p) => ({ d2: d - 0.649519 * p, d1: d - 1.082532 * p, d3: d - 1.226869 * p, As: Math.PI / 4 * (d - 0.9382 * p) ** 2, tap: d - p });
/* ISO 898-1 stress under proof load and minimum tensile strength, MPa. [class, Sp (d<=16), Sp (d>16), Rm (d<=16), Rm (d>16)] */
const BOLT_CLASS = { '4.6': [225, 225, 400, 400], '5.8': [380, 380, 520, 520], '8.8': [580, 600, 800, 830], '10.9': [830, 830, 1040, 1040], '12.9': [970, 970, 1220, 1220] };

const MATERIALS = { steel: ['Steel', 200e9, 7850], stainless: ['Stainless steel', 193e9, 8000], alu: ['Aluminium alloy', 69e9, 2700], timber: ['Softwood, along grain', 10e9, 500], concrete: ['Concrete, 32 MPa', 30e9, 2400] };

/* Section properties. Rectangle-built shapes are lists of [x, y, w, h, sign] with y measured up from the bottom edge. */
function sectionProps(shape, q) {
  const { b, h, t, tf, tw, d } = q;
  if (shape === 'round' || shape === 'tube') {
    const di = shape === 'tube' ? d - 2 * t : 0; if (di < 0) throw new Error('wall is thicker than the radius');
    const A = Math.PI / 4 * (d * d - di * di), I = Math.PI / 64 * (d ** 4 - di ** 4);
    return { A, Ix: I, Iy: I, cx: d / 2, cy: d / 2, W: d, H: d, cyMax: d / 2, cxMax: d / 2, J: 2 * I, di, round: true };
  }
  let R;
  if (shape === 'rect') R = [[0, 0, b, h, 1]];
  else if (shape === 'rhs') R = [[0, 0, b, h, 1], [t, t, b - 2 * t, h - 2 * t, -1]];
  else if (shape === 'ibeam') R = [[0, 0, b, tf, 1], [(b - tw) / 2, tf, tw, h - 2 * tf, 1], [0, h - tf, b, tf, 1]];
  else if (shape === 'channel') R = [[0, 0, tw, h, 1], [tw, 0, b - tw, tf, 1], [tw, h - tf, b - tw, tf, 1]];
  else if (shape === 'tee') R = [[0, h - tf, b, tf, 1], [(b - tw) / 2, 0, tw, h - tf, 1]];
  else R = [[0, 0, t, h, 1], [t, 0, b - t, t, 1]];
  if (R.some(r => r[2] <= 0 || r[3] <= 0)) throw new Error('thicknesses do not fit inside the outer dimensions');
  let A = 0, sx = 0, sy = 0;
  for (const [x, y, w, hh, s] of R) { const a = s * w * hh; A += a; sx += a * (x + w / 2); sy += a * (y + hh / 2); }
  const cx = sx / A, cy = sy / A; let Ix = 0, Iy = 0;
  for (const [x, y, w, hh, s] of R) { const a = s * w * hh; Ix += s * w * hh ** 3 / 12 + a * (y + hh / 2 - cy) ** 2; Iy += s * hh * w ** 3 / 12 + a * (x + w / 2 - cx) ** 2; }
  return { A, Ix, Iy, cx, cy, W: b, H: h, cyMax: Math.max(cy, h - cy), cxMax: Math.max(cx, b - cx), R };
}
const SEC_INPUTS = (pre, showIf = () => true) => [
  { k: 'b', label: 'Width b', dim: 'len', unit: 'mm', val: 50, pos: true, show: v => showIf(v) && !['round', 'tube', 'custom'].includes(v[pre]) },
  { k: 'h', label: 'Height h', dim: 'len', unit: 'mm', val: 100, pos: true, show: v => showIf(v) && !['round', 'tube', 'custom'].includes(v[pre]) },
  { k: 'd', label: 'Outside diameter', dim: 'len', unit: 'mm', val: 60, pos: true, show: v => showIf(v) && ['round', 'tube'].includes(v[pre]) },
  { k: 't', label: 'Wall thickness t', dim: 'len', unit: 'mm', val: 5, pos: true, show: v => showIf(v) && ['tube', 'rhs', 'angle'].includes(v[pre]) },
  { k: 'tf', label: 'Flange thickness', dim: 'len', unit: 'mm', val: 8, pos: true, show: v => showIf(v) && ['ibeam', 'channel', 'tee'].includes(v[pre]) },
  { k: 'tw', label: 'Web thickness', dim: 'len', unit: 'mm', val: 5, pos: true, show: v => showIf(v) && ['ibeam', 'channel', 'tee'].includes(v[pre]) }
];
/* Cross-section to scale with every dimension on it: overall sizes as dimension lines, thicknesses on leaders at the right. */
function sectionSVG(shape, p, lab, v) {
  const W = 330, H = 240, s = Math.min(150 / p.W, 150 / p.H), ox = 171 - p.W * s / 2, oy = 112 + p.H * s / 2; SK.W = W;
  const X = x => r2(ox + x * s), Y = y => r2(oy - y * s); let g = '';
  if (p.round) g = `<circle class="k-fill" cx="${X(p.cx)}" cy="${Y(p.cy)}" r="${r2(p.W * s / 2)}"/>` + (p.di > 0 ? `<circle cx="${X(p.cx)}" cy="${Y(p.cy)}" r="${r2(p.di * s / 2)}" style="fill:var(--surface);stroke:var(--draw);stroke-width:1"/>` : '');
  else for (const [x, y, w, hh, sg] of p.R) g += `<rect ${sg > 0 ? 'class="k-fill"' : 'style="fill:var(--surface);stroke:var(--draw);stroke-width:1"'} x="${X(x)}" y="${Y(y + hh)}" width="${r2(w * s)}" height="${r2(hh * s)}"/>`;
  const yc = +Y(p.cy), lx = +X(p.W) + 12, q = v || {}, tee = shape === 'tee';
  g += `<path class="k-dash" d="M${X(-0.12 * p.W)} ${yc}H${X(1.12 * p.W)}M${X(p.cx)} ${Y(-0.1 * p.H)}V${Y(1.1 * p.H)}"/><circle class="k-accf" cx="${X(p.cx)}" cy="${yc}" r="3.5"/>` +
    SK.txt(ox + p.W * s * 1.12 + 5, yc - 5, 'x', 'start') + SK.txt(+X(p.cx) + 8, +Y(1.1 * p.H) + 4, 'y') +
    /* overall width: extension lines drop from the widest part (the flange underside on a tee, mid-height on a round) */
    SK.dimH(+X(0), +X(p.W), oy + 34, lab[0], undefined, v, p.round ? 'd' : 'b', { e: p.round ? yc : tee ? +Y(p.H - q.tf) : oy }) +
    (p.round ? '' : SK.dimV(+X(0) - 22, +Y(p.H), +Y(0), lab[1], -1, undefined, v, 'h', { e: [+X(0), tee ? +X((p.W - q.tw) / 2) : +X(0)] }));
  /* thicknesses: a flange or leg is dimensioned off its end, a web or wall across itself with the value carried out to the right */
  if (shape === 'tube') { const ri = p.di / 2, ro = p.W / 2, c = Math.cos(0.5), sn = Math.sin(0.5); g += SK.dimT(+X(p.cx + ri * c), +Y(p.cy + ri * sn), +X(p.cx + ro * c), +Y(p.cy + ro * sn), v, 't', 't '); }
  else if (shape === 'rhs') g += SK.dimH(+X(p.W - q.t), +X(p.W), +Y(p.H * 0.78), '', undefined, v, 't', { e: null, at: 'right', tx: lx, pre: 't ' });
  else if (shape === 'angle') g += SK.dimV(lx + 2, +Y(q.t), +Y(0), '', 1, undefined, v, 't', { e: +X(p.W), pre: 't ' });
  else if (shape === 'ibeam' || shape === 'channel' || tee) {
    const wy = tee ? 0.3 * (p.H - q.tf) : q.tf + 0.25 * (p.H - 2 * q.tf), wx = shape === 'channel' ? 0 : (p.W - q.tw) / 2;
    g += SK.dimV(lx + 2, +Y(p.H), +Y(p.H - q.tf), '', 1, undefined, v, 'tf', { e: +X(p.W), pre: 'tf ' }) + SK.dimH(+X(wx), +X(wx + q.tw), +Y(wy), '', undefined, v, 'tw', { e: null, at: 'right', tx: lx, pre: 'tw ' });
  }
  return svgWrap(W, H, g, 'Cross-section with centroid, axes and dimensions', 'grid');
}
const SHAPES = [['rect', 'Rectangle'], ['rhs', 'Rectangular hollow section'], ['round', 'Round bar'], ['tube', 'Round tube'], ['ibeam', 'I-beam'], ['channel', 'Channel'], ['tee', 'Tee'], ['angle', 'Angle']];
const mmf = x => fmt(x * 1000, 4) + ' mm';

tool({
  id: 'section-properties', name: 'Section properties', cat: 'mechanical', sub: 'Structures',
  desc: 'Area, second moments of area, section moduli, radii of gyration and mass per metre for common shapes, drawn to scale.',
  tags: 'moment of inertia second moment area modulus radius gyration centroid i-beam rhs shs chs tube angle channel',
  spec: {
    inputs: [{ k: 'shape', label: 'Shape', type: 'select', val: 'ibeam', opts: SHAPES }, ...SEC_INPUTS('shape'),
      { k: 'mat', label: 'Material for mass', type: 'select', val: 'steel', opts: Object.keys(MATERIALS).map(k => [k, `${MATERIALS[k][0]}, ${MATERIALS[k][2]} kg/m³`]) }],
    compute(v) {
      const p = sectionProps(v.shape, v), out = [{ l: 'Area', v: p.A, dim: 'area', unit: 'mm²', hl: true }, { l: 'Mass per metre', v: p.A * MATERIALS[v.mat][2], dim: 'mpl', unit: 'kg/m' },
        { h: 'About the x axis (horizontal)' }, { l: 'Second moment Ix', v: p.Ix, dim: 'inertia', unit: 'cm⁴', hl: true }, { l: 'Section modulus Zx', v: p.Ix / p.cyMax, dim: 'secmod', unit: 'cm³' }, { l: 'Radius of gyration rx', v: Math.sqrt(p.Ix / p.A), dim: 'len', unit: 'mm' },
        { h: 'About the y axis (vertical)' }, { l: 'Second moment Iy', v: p.Iy, dim: 'inertia', unit: 'cm⁴', hl: true }, { l: 'Section modulus Zy', v: p.Iy / p.cxMax, dim: 'secmod', unit: 'cm³' }, { l: 'Radius of gyration ry', v: Math.sqrt(p.Iy / p.A), dim: 'len', unit: 'mm' },
        { h: 'Centroid' }, { l: 'From left edge', v: p.cx, dim: 'len', unit: 'mm' }, { l: 'From bottom edge', v: p.cy, dim: 'len', unit: 'mm' }];
      if (p.J) out.push({ l: 'Polar second moment J', v: p.J, dim: 'inertia', unit: 'cm⁴' });
      return { svg: sectionSVG(v.shape, p, p.round ? [mmf(p.W), ''] : [mmf(p.W), mmf(p.H)], v), out,
        note: v.shape === 'angle' ? 'Angle values are about the axes parallel to the legs through the centroid, not the principal axes.' : 'Sharp corners assumed: rolled sections with root radii and tapered flanges differ by a few percent.' };
    }
  }
});

/* Beam cases. Returns reactions and V(x), M(x) with sagging moment positive, x from the left end. */
function beamCase(c, L, P, a, w) {
  const b = L - a;
  switch (c) {
    case 'ss-p': { const RA = P * b / L; return { RA, RB: P * a / L, V: x => x < a ? RA : RA - P, M: x => x < a ? RA * x : RA * x - P * (x - a), ends: 'ss' }; }
    case 'ss-u': return { RA: w * L / 2, RB: w * L / 2, V: x => w * (L / 2 - x), M: x => w * x * (L - x) / 2, ends: 'ss' };
    case 'c-p': return { RA: P, MA: -P * a, V: x => x < a ? P : 0, M: x => x < a ? -P * (a - x) : 0, ends: 'c' };
    case 'c-u': return { RA: w * L, MA: -w * L * L / 2, V: x => w * (L - x), M: x => -w * (L - x) ** 2 / 2, ends: 'c' };
    case 'ff-p': { const RA = P * b * b * (3 * a + b) / L ** 3, MA = -P * a * b * b / (L * L); return { RA, RB: P - RA, MA, MB: -P * a * a * b / (L * L), V: x => x < a ? RA : RA - P, M: x => MA + RA * x - (x > a ? P * (x - a) : 0), ends: 'ff' }; }
    default: { const RA = w * L / 2, MA = -w * L * L / 12; return { RA, RB: RA, MA, MB: MA, V: x => RA - w * x, M: x => MA + RA * x - w * x * x / 2, ends: 'ff' }; }
  }
}
function beamSolve(c, L, P, a, w, EI) {
  const k = beamCase(c, L, P, a, w), n = 1200, h = L / n, xs = [], th = [0], y = [0];
  for (let i = 0; i <= n; i++) xs.push(i * h);
  const m = xs.map(k.M);
  for (let i = 1; i <= n; i++) { th[i] = th[i - 1] + (m[i - 1] + m[i]) / 2 * h / EI; y[i] = y[i - 1] + (th[i - 1] + th[i]) / 2 * h; }
  if (k.ends === 'ss') { const t0 = -y[n] / L; for (let i = 0; i <= n; i++) y[i] += t0 * xs[i]; }
  let Mmax = 0, Vmax = 0, ymax = 0, xy = 0;
  for (let i = 0; i <= n; i++) { if (Math.abs(m[i]) > Math.abs(Mmax)) Mmax = m[i]; const vv = Math.abs(k.V(xs[i])); if (vv > Vmax) Vmax = vv; if (Math.abs(y[i]) > Math.abs(ymax)) { ymax = y[i]; xy = xs[i]; } }
  return Object.assign(k, { xs, m, y, Mmax, Vmax: Math.max(Vmax, Math.abs(k.RA), Math.abs(k.RB || 0)), ymax, xy });
}

tool({
  id: 'beam-deflection', name: 'Beam deflection', cat: 'mechanical', sub: 'Structures',
  desc: 'Reactions, shear, bending moment, stress and deflection for simply supported, cantilever and fixed beams, with live diagrams.',
  tags: 'bending moment shear force diagram sfd bmd cantilever simply supported fixed udl point load stress deflection span',
  spec: {
    inputs: [
      { k: 'c', label: 'Beam and load', type: 'select', val: 'ss-p', opts: [['ss-p', 'Simply supported, point load'], ['ss-u', 'Simply supported, uniform load'], ['c-p', 'Cantilever, point load'], ['c-u', 'Cantilever, uniform load'], ['ff-p', 'Fixed both ends, point load'], ['ff-u', 'Fixed both ends, uniform load']] },
      { k: 'L', label: 'Length', dim: 'len', unit: 'm', val: 3, pos: true },
      { k: 'P', label: 'Point load', dim: 'force', unit: 'kN', val: 5, show: v => v.c.endsWith('p') },
      { k: 'a', label: 'Load position from left end', dim: 'len', unit: 'm', val: 1.2, pos: true, show: v => v.c.endsWith('p') },
      { k: 'w', label: 'Uniform load', dim: 'fpl', unit: 'kN/m', val: 2, show: v => v.c.endsWith('u') },
      { k: 'mat', label: 'Material', type: 'select', val: 'steel', opts: [...Object.keys(MATERIALS).map(k => [k, `${MATERIALS[k][0]}, E = ${MATERIALS[k][1] / 1e9} GPa`]), ['custom', 'Custom modulus']] },
      { k: 'E', label: 'Elastic modulus', dim: 'stress', unit: 'GPa', val: 200, pos: true, show: v => v.mat === 'custom' },
      { k: 'sec', label: 'Cross-section', type: 'select', val: 'rhs', opts: [...SHAPES.slice(0, 5), ['custom', 'Enter I and depth']] },
      ...SEC_INPUTS('sec'),
      { k: 'I', label: 'Second moment of area I', dim: 'inertia', unit: 'cm⁴', val: 250, pos: true, show: v => v.sec === 'custom' },
      { k: 'cdist', label: 'Neutral axis to extreme fibre', dim: 'len', unit: 'mm', val: 50, pos: true, show: v => v.sec === 'custom' }
    ],
    compute(v) {
      const pt = v.c.endsWith('p'); if (pt && v.a > v.L) throw new Error('the load position is beyond the end of the beam');
      const E = v.mat === 'custom' ? v.E : MATERIALS[v.mat][1];
      let I = v.I, cd = v.cdist, secP = null; if (v.sec !== 'custom') { secP = sectionProps(v.sec, v); I = secP.Ix; cd = secP.cyMax; }
      const s = beamSolve(v.c, v.L, v.P, v.a, v.w, E * I), sig = Math.abs(s.Mmax) * cd / I, ratio = Math.abs(s.ymax) > 0 ? v.L / Math.abs(s.ymax) : Infinity;
      /* beam sketch: load, supports with reactions, and the deflected shape (exaggerated) */
      const BW = DW(600), x0 = BW < 440 ? 44 : 80, x1 = BW - x0, by = 92, X = x => x0 + x / v.L * (x1 - x0), down = (pt ? v.P : v.w) >= 0, kN = f => fmt(Math.abs(f) / 1000, 3) + ' kN';
      const wall = x => `<path class="k-solid" d="M${x - 5} ${by - 30}h10v60h-10z"/>`, pin = x => `<path class="k-b" d="M${x} ${by + 4}l-11 18h22z"/>`, roll = x => pin(x) + `<path class="k-thin" d="M${x - 14} ${by + 26}h28"/>`;
      let g = `<rect class="k-fill" x="${x0}" y="${by - 4}" width="${x1 - x0}" height="8"/>`;
      g += s.ends === 'ss' ? pin(x0) + roll(x1) : s.ends === 'c' ? wall(x0) : wall(x0) + wall(x1);
      const ym = Math.abs(s.ymax), dsc = ym > 0 ? 30 / ym : 0; let dp = '';
      s.xs.forEach((x, i) => { if (i % 15 === 0) dp += (dp ? 'L' : 'M') + r2(X(x)) + ' ' + r2(by - s.y[i] * dsc); });
      const dmx = X(s.xy), dmy = by - s.ymax * dsc;
      if (ym > 0) g += `<path class="k-acc" d="${dp}"/><circle class="k-accf" cx="${r2(dmx)}" cy="${r2(dmy)}" r="4"/>` + SK.txt(clamp(dmx, x0 + 70, x1 - 70), dmy + (s.ymax < 0 ? 18 : -10), 'deflects ' + fmt(ym * 1000, 3) + ' mm here', 'middle', 'k-t k-v');
      if (pt) g += `<g data-drag="a" data-map="${x0} ${x1} 0 ${v.L}"><rect x="${r2(X(v.a) - 20)}" y="${down ? by - 56 : by + 6}" width="40" height="50" fill="transparent"/>` + SK.arrow(X(v.a), down ? by - 54 : by + 54, X(v.a), down ? by - 6 : by + 6) + `<circle class="k-accf" cx="${r2(X(v.a))}" cy="${down ? by - 54 : by + 54}" r="5"/></g>` + SK.ed(v, 'P', X(v.a), down ? by - 66 : by + 78, 'middle', '', kN(v.P));
      else { for (let i = 0; i <= 10; i++) g += SK.arrow(x0 + i * (x1 - x0) / 10, down ? by - 38 : by + 38, x0 + i * (x1 - x0) / 10, down ? by - 6 : by + 6); g += `<path class="k-acc" d="M${x0} ${down ? by - 38 : by + 38}H${x1}"/>` + SK.ed(v, 'w', (x0 + x1) / 2, down ? by - 50 : by + 60, 'middle', '', fmt(Math.abs(v.w) / 1000, 4) + ' kN/m'); }
      /* reactions */
      const ry = by + 62, reac = (x, R, lab, anc) => (Math.abs(R) > 1e-9 ? `<path class="tr-reac" d="M${x} ${R > 0 ? ry : ry - 26}V${R > 0 ? ry - 26 : ry}M${x - 5} ${R > 0 ? ry - 19 : ry - 7}L${x} ${R > 0 ? ry - 26 : ry}L${x + 5} ${R > 0 ? ry - 19 : ry - 7}"/>` : '') + SK.txt(x + (anc === 'start' ? -30 : 30), ry + 14, lab + ' ' + kN(R), anc, 'k-t');
      g += reac(x0, s.RA, s.ends === 'c' ? 'wall' : 'left', 'start') + (s.RB !== undefined ? reac(x1, s.RB, 'right', 'end') : '');
      if (pt) g += SK.dimH(x0, X(v.a), by + 110, fmt(v.a, 4) + ' m', undefined, v, 'a', { e: [by + 80, by + 8] });
      g += SK.dimH(x0, x1, by + 140, fmt(v.L, 4) + ' m', undefined, v, 'L', { e: by + 80 });
      SK.W = BW; const chip = SK.chips(v, [['E', 'E'], ['I', 'I'], ['cdist', 'c']], 12, 244, BW - 24); g += chip.s;
      const step = 8, pts = f => s.xs.filter((_, i) => i % step === 0).map((x, j) => [x, f(x, j * step)]);
      const shear = []; for (let i = 0; i <= 240; i++) { const x = v.L * i / 240; shear.push([x, s.V(x) / 1000]); if (pt && x < v.a && v.L * (i + 1) / 240 >= v.a) shear.push([v.a, s.V(v.a - 1e-9) / 1000], [v.a, s.V(v.a + 1e-9) / 1000]); }
      const warn = [];
      if (ratio < 250) warn.push(['warn', `Deflection is span/${fmt(ratio, 3)}. Common serviceability limits are span/250 to span/360 for beams and about span/180 for cantilevers; check the limit that applies to your job.`]);
      const out = [{ l: 'Maximum deflection', v: Math.abs(s.ymax), dim: 'len', unit: 'mm', hl: true }, { l: 'At position', v: s.xy, dim: 'len', unit: 'm' }, { l: 'Span / deflection', v: ratio },
        { l: 'Maximum bending moment', v: Math.abs(s.Mmax), dim: 'moment', unit: 'kN·m', hl: true }, { l: 'Maximum bending stress', v: sig, dim: 'stress', unit: 'MPa', hl: true }, { l: 'Maximum shear force', v: s.Vmax, dim: 'force', unit: 'kN' },
        { h: 'Supports' }, { l: s.ends === 'c' ? 'Reaction at wall' : 'Left reaction', v: s.RA, dim: 'force', unit: 'kN' }];
      if (s.RB !== undefined) out.push({ l: 'Right reaction', v: s.RB, dim: 'force', unit: 'kN' });
      if (s.MA !== undefined) out.push({ l: s.ends === 'c' ? 'Moment at wall' : 'Left fixing moment', v: Math.abs(s.MA), dim: 'moment', unit: 'kN·m' });
      if (s.MB !== undefined) out.push({ l: 'Right fixing moment', v: Math.abs(s.MB), dim: 'moment', unit: 'kN·m' });
      out.push({ h: 'Section used' }, { l: 'Second moment of area', v: I, dim: 'inertia', unit: 'cm⁴' }, { l: 'Section modulus', v: I / cd, dim: 'secmod', unit: 'cm³' }, { l: 'Flexural stiffness EI', v: E * I / 1000, u: 'kN·m²' });
      return {
        svg: [svgWrap(BW, 246 + chip.h, g, 'Beam with supports, load, reactions and deflected shape', 'grid'), ...(secP ? [sectionSVG(v.sec, secP, secP.round ? [mmf(secP.W), ''] : [mmf(secP.W), mmf(secP.H)], v)] : []),
          plotSVG({ series: [{ pts: [] }, { pts: shear, name: 'Shear force, kN', area: true }], xl: 'Position, m', h: 170 }),
          plotSVG({ series: [{ pts: pts((x, i) => s.m[i] / 1000), name: 'Bending moment, kN·m (sagging positive)', area: true }], xl: 'Position, m', h: 170 }),
          plotSVG({ series: [{ pts: pts((x, i) => s.y[i] * 1000), name: 'Deflection, mm' }], xl: 'Position, m', h: 170 })],
        cap: pt ? 'Drag the load along the beam. Deflected shape is exaggerated.' : 'Deflected shape is exaggerated.', out, warn, note: 'Euler-Bernoulli bending, small deflections, self-weight not included (add it as a uniform load). Stress is the elastic bending stress at the extreme fibre.'
      };
    }
  }
});

tool({
  id: 'bolt-torque', name: 'Bolt preload and torque', cat: 'mechanical', sub: 'Fasteners and joints',
  desc: 'Tightening torque and preload for ISO metric bolts by property class and lubrication, with proof and tensile loads.',
  tags: 'tightening torque preload clamp load proof load property class 8.8 10.9 12.9 nut factor metric bolt',
  std: 'ISO 898-1',
  spec: {
    inputs: [
      { k: 'size', label: 'Thread (coarse pitch)', type: 'select', val: '10', opts: METRIC.filter(m => m[0] >= 3 && m[0] <= 39).map(m => [String(m[0]), `M${m[0]} × ${m[1]}`]) },
      { k: 'cls', label: 'Property class', type: 'seg', val: '8.8', opts: Object.keys(BOLT_CLASS).map(k => [k, k]) },
      { k: 'pct', label: 'Preload, % of proof load', unit: '%', val: 75, pos: true, hint: '75% is usual for joints that will be re-used, 90% for permanent joints.' },
      { k: 'kf', label: 'Thread condition', type: 'select', val: '0.2', opts: [['0.2', 'Zinc plated, dry (K = 0.20)'], ['0.18', 'Lightly oiled (K = 0.18)'], ['0.12', 'Anti-seize or MoS2 paste (K = 0.12)'], ['0.3', 'Black oxide, dry (K = 0.30)'], ['c', 'Custom nut factor']] },
      { k: 'K', label: 'Nut factor K', val: 0.2, pos: true, show: v => v.kf === 'c' }
    ],
    compute(v) {
      const m = METRIC.find(x => String(x[0]) === v.size), d = m[0], p = m[1], t = threadGeom(d, p), c = BOLT_CLASS[v.cls];
      const Sp = d <= 16 ? c[0] : c[1], Rm = d <= 16 ? c[2] : c[3], Fp = Sp * t.As, Fu = Rm * t.As, F = v.pct / 100 * Fp, K = v.kf === 'c' ? v.K : +v.kf, T = K * d / 1000 * F;
      /* bolt sketch and load gauge */
      const W = DW(520), sc = Math.min(5, 70 / d, (W - 150) / (3.85 * d)), dd = d * sc, af = m[4] * sc, x0 = Math.max(70, (W - 3.85 * dd) / 2 - 6), cy = 60; SK.W = W;
      let g = `<path class="k-fill" d="M${r2(x0)} ${r2(cy - af / 2)}h${r2(0.65 * dd)}v${r2(af)}h${r2(-0.65 * dd)}z"/><rect class="k-fill" x="${r2(x0 + 0.65 * dd)}" y="${r2(cy - dd / 2)}" width="${r2(3.2 * dd)}" height="${r2(dd)}"/>`;
      for (let x = x0 + 1.6 * dd; x < x0 + 3.85 * dd - 2; x += Math.max(3, p * sc)) g += `<path class="k-thin" d="M${r2(x)} ${r2(cy - dd / 2)}l${r2(Math.max(1.5, p * sc / 2))} ${r2(dd)}"/>`;
      g += SK.dimV(r2(x0 + 3.85 * dd + 16), cy - dd / 2, cy + dd / 2, 'd ' + d + ' mm', 1, undefined, null, null, { e: x0 + 3.85 * dd }) + SK.dimV(r2(x0 - 16), cy - af / 2, cy + af / 2, 'AF ' + m[4], -1, undefined, null, null, { e: x0 });
      const gx = 14, gw = W - 28, gy = 136, X = f => gx + f / Fu * gw;
      g += `<rect class="k-solid" x="${gx}" y="${gy}" width="${gw}" height="14"/><rect class="k-fill2" x="${gx}" y="${gy}" width="${r2(Math.min(F, Fu) / Fu * gw)}" height="14"/>` +
        `<path class="k-dash" d="M${r2(X(Fp))} ${gy - 8}v30"/>` + SK.txt(X(Fp), gy - 12, 'proof ' + fmt(Fp / 1000, 3) + ' kN') + SK.txt(gx + gw, gy + 32, 'tensile ' + fmt(Fu / 1000, 3) + ' kN', 'end') + SK.ed(v, 'pct', gx + 6, gy + 36, 'start', 'preload ') + SK.txt(gx + (v._lab && v._lab.pct ? ('preload ' + v._lab.pct).length * CH + 20 : 120), gy + 36, '= ' + fmt(F / 1000, 3) + ' kN', 'start', 'k-t k-v') +
        /* the nut factor belongs to the turning of the head, so it sits on a turning arrow there */
        `<path class="k-acc" d="M${r2(x0 + 0.3 * dd - 13)} ${r2(cy + af / 2 + 12)}a13 7 0 0 0 26 0"/>` + SK.arrow(x0 + 0.3 * dd + 12.6, cy + af / 2 + 13, x0 + 0.3 * dd + 13, cy + af / 2 + 9) + SK.ed(v, 'K', x0 + 0.3 * dd + 22, cy + af / 2 + 24, 'start', 'K ');
      const chip = { h: 14 };
      const warn = v.pct > 100 ? [['bad', 'Preload is above the proof load: the bolt will yield.']] : v.pct > 90 ? [['warn', 'Above 90% of proof load leaves little margin for torque scatter.']] : [];
      return {
        svg: svgWrap(W, 178 + chip.h, g, 'Bolt outline and preload against proof and tensile load'),
        out: [{ l: 'Tightening torque', v: T, dim: 'moment', unit: 'N·m', hl: true }, { l: 'Preload', v: F, dim: 'force', unit: 'kN', hl: true }, { l: 'Tensile stress area', v: t.As / 1e6, dim: 'area', unit: 'mm²' },
          { l: 'Proof load', v: Fp, dim: 'force', unit: 'kN' }, { l: 'Minimum tensile load', v: Fu, dim: 'force', unit: 'kN' }, { l: 'Proof stress', v: Sp * 1e6, dim: 'stress', unit: 'MPa' }, { l: 'Stress in bolt at preload', v: F / t.As * 1e6, dim: 'stress', unit: 'MPa' }],
        warn, note: 'T = K · d · F. Torque control scatters preload by roughly ±25% because friction varies, so treat the torque as a starting point and follow the fastener or equipment maker where they give a figure. Stress area As = π/4 · (d − 0.9382 · P)².'
      };
    }
  }
});
