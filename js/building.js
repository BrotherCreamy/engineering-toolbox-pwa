'use strict';
/* Building and trades: carpentry, plumbing and electrical installation. */

/* Australian residential stair limits, mm: NCC 2022 ABCB Housing Provisions Table 11.2.2a, stairs other than spiral. */
const STAIR_LIM = { R: [115, 190], G: [240, 355], S: [550, 700], flight: [2, 18] };

tool({
  id: 'stairs', name: 'Stair rise and going', cat: 'building', sub: 'Carpentry', std: 'NCC Housing Provisions 11.2.2',
  desc: 'Divide a floor-to-floor height into equal risers, check riser, going and the 2R + G slope rule, and see the flight drawn to scale.',
  tags: 'stairs staircase riser going tread stringer steps 2r+g pitch carpentry ncc flight landing',
  spec: {
    inputs: [
      { k: 'rise', label: 'Total rise, floor to floor', dim: 'len', unit: 'mm', val: 2700, pos: true },
      { k: 'maxR', label: 'Largest riser you want', dim: 'len', unit: 'mm', val: 180, pos: true },
      { k: 'G', label: 'Going', dim: 'len', unit: 'mm', val: 250, pos: true, hint: 'Horizontal distance from nosing to nosing.' }
    ],
    compute(v) {
      const n = Math.max(1, Math.ceil(v.rise / v.maxR - 1e-9)), R = v.rise / n, g = v.G, run = (n - 1) * g, slope = 2 * R + g, ang = Math.atan(R / g) * 180 / Math.PI;
      const mm = x => x * 1000, chk = (x, lim) => x >= lim[0] - 1e-6 && x <= lim[1] + 1e-6;
      const pill = (ok, lim, u) => `<span class="pill ${ok ? 'good' : 'bad'}">${ok ? 'Within' : 'Outside'} ${lim[0]} to ${lim[1]}${u}</span>`;
      const okR = chk(mm(R), STAIR_LIM.R), okG = chk(mm(g), STAIR_LIM.G), okS = chk(mm(slope), STAIR_LIM.S), okN = chk(n, STAIR_LIM.flight), warn = [];
      if (!okN && n > 18) warn.push(['bad', `${n} risers is more than the 18 allowed in one flight, so this stair needs a landing.`]);
      if (!okN && n < 2) warn.push(['warn', 'A single riser does not count as a stairway under the code and is a trip hazard.']);
      if (okR && okG && okS && okN) warn.push(['good', 'Riser, going and slope relationship are all inside the limits.']);
      /* profile */
      const W = 560, H = 250, s = Math.min(400 / Math.max(run + g, 0.001), 180 / v.rise), x0 = 70, y0 = 220; let d = `M${x0} ${y0}`;
      for (let i = 0; i < n; i++) d += `v${r2(-R * s)}h${r2(g * s)}`;
      const xe = x0 + n * g * s, ye = y0 - v.rise * s;
      const gph = `<path class="k-fill" d="${d}V${y0}Z"/><path class="k-thin" d="M30 ${y0}H${W - 20}"/>` + SK.dimV(Math.min(W - 90, xe + 26), ye, y0, fmt(mm(v.rise), 5) + ' mm', 1, undefined, v, 'rise') + SK.dimH(x0, x0 + run * s, y0 + 22, 'run ' + fmt(mm(run), 5) + ' mm') +
        SK.txt(x0, 20, 'riser ' + fmt(mm(R), 4) + ' mm', 'start', 'k-t k-v') + SK.ed(v, 'G', x0, 50, 'start', 'going ');
      return {
        svg: svgWrap(W, H, gph, 'Stair flight in side view', 'grid'),
        out: [{ l: 'Risers', v: n, hl: true }, { l: 'Riser height', v: R, dim: 'len', unit: 'mm', hl: true }, { l: 'Treads (goings)', v: n - 1 }, { l: 'Total run', v: run, dim: 'len', unit: 'mm' },
          { l: 'Slope relationship 2R + G', v: slope, dim: 'len', unit: 'mm' }, { l: 'Pitch', v: ang, u: '°' }, { l: 'Pitch line, first to last nosing', v: (n - 1) * Math.hypot(R, g), dim: 'len', unit: 'mm' },
          { h: 'Check against NCC limits for stairs other than spiral' }, { l: 'Riser', t: pill(okR, STAIR_LIM.R, ' mm') }, { l: 'Going', t: pill(okG, STAIR_LIM.G, ' mm') }, { l: '2R + G', t: pill(okS, STAIR_LIM.S, ' mm') }, { l: 'Risers in the flight', t: pill(okN, STAIR_LIM.flight, '') }],
        warn, note: 'Limits are the Australian NCC 2022 Housing Provisions figures for a private stair. Other building classes and other countries differ, and the code also covers headroom, landings, balustrades and tread finish, so confirm against the rules for your job.'
      };
    }
  }
});

tool({
  id: 'rafter', name: 'Rafter length and roof pitch', cat: 'building', sub: 'Carpentry',
  desc: 'Common rafter length, rise, eave tail and cut angles for a gable roof, plus the roof area to cover.',
  tags: 'roof rafter pitch rise run gable eave overhang plumb cut seat cut birdsmouth roofing area carpentry',
  spec: {
    inputs: [
      { k: 'span', label: 'Span, outside of wall plates', dim: 'len', unit: 'm', val: 6, pos: true },
      { k: 'pitch', label: 'Roof pitch', unit: '°', val: 22.5, pos: true },
      { k: 'eave', label: 'Eave overhang, measured level', dim: 'len', unit: 'mm', val: 450, nn: true },
      { k: 'ridge', label: 'Ridge board thickness', dim: 'len', unit: 'mm', val: 35, nn: true },
      { k: 'len', label: 'Building length', dim: 'len', unit: 'm', val: 10, pos: true, hint: 'Used for the roof area only.' }
    ],
    compute(v) {
      if (v.pitch >= 85) throw new Error('pitch must be below 85 degrees');
      const p = v.pitch * Math.PI / 180, run = v.span / 2 - v.ridge / 2, rise = run * Math.tan(p), raf = run / Math.cos(p), tail = v.eave / Math.cos(p), tot = raf + tail;
      const W = 560, H = 240, wTot = v.span + 2 * v.eave, hTot = (v.span / 2 + v.eave) * Math.tan(p), s = Math.min(440 / wTot, 120 / Math.max(hTot, 0.01)), cx = W / 2, yp = 170;
      const hx = v.span / 2 * s, ex = hx + v.eave * s, top = yp - v.span / 2 * Math.tan(p) * s, ey = yp + v.eave * Math.tan(p) * s;
      const g = `<path class="k-solid" d="M${r2(cx - hx)} ${yp}v46h8v-46zM${r2(cx + hx - 8)} ${yp}v46h8v-46z"/><path class="k-acc" d="M${r2(cx - ex)} ${r2(ey)}L${cx} ${r2(top)}L${r2(cx + ex)} ${r2(ey)}"/><path class="k-dash" d="M${r2(cx - hx)} ${yp}H${r2(cx + hx)}M${cx} ${r2(top)}V${yp}"/>` +
        SK.dimH(cx - hx, cx + hx, yp + 66, 'span ' + fmt(v.span, 4) + ' m', undefined, v, 'span') + SK.txt(cx + 6, (top + yp) / 2 + 4, 'rise ' + fmt(rise * 1000, 4) + ' mm', 'start') +
        SK.txt(cx - hx / 2 - 8, (top + yp) / 2 - 8, 'rafter ' + fmt(raf * 1000, 5) + ' mm', 'end', 'k-t k-v') + SK.ed(v, 'pitch', cx - hx + 40, yp - 8, 'start');
      return {
        svg: svgWrap(W, H, g, 'Gable roof cross-section', 'grid'),
        out: [{ l: 'Rafter length, ridge to wall plate', v: raf, dim: 'len', unit: 'mm', hl: true }, { l: 'Eave tail length', v: tail, dim: 'len', unit: 'mm' }, { l: 'Total rafter length', v: tot, dim: 'len', unit: 'mm', hl: true },
          { l: 'Rise', v: rise, dim: 'len', unit: 'mm' }, { l: 'Run', v: run, dim: 'len', unit: 'mm' }, { h: 'Cuts and slope' }, { l: 'Plumb cut', v: v.pitch, u: '° off square' }, { l: 'Seat cut', v: 90 - v.pitch, u: '° off square' },
          { l: 'Slope', v: Math.tan(p) * 100, u: '%' }, { l: 'Slope, 1 in', v: 1 / Math.tan(p) }, { h: 'Covering' }, { l: 'Roof area, both sides', v: 2 * tot * v.len, dim: 'area', unit: 'm²' }],
        note: 'Lengths run along the centre line of the rafter from the face of the ridge board to the outside of the wall plate. Add for the plumb cut at the tail and deduct nothing for the birdsmouth, which is cut into the depth. Roof area ignores gable overhangs.'
      };
    }
  }
});

tool({
  id: 'wall-framing', name: 'Stud wall take-off', cat: 'building', sub: 'Carpentry',
  desc: 'Count studs and total up plates and noggings for a straight timber or steel stud wall, drawn in elevation.',
  tags: 'stud wall frame framing plates noggin nogging timber take-off quantity partition carpentry lineal metres',
  spec: {
    inputs: [
      { k: 'L', label: 'Wall length', dim: 'len', unit: 'm', val: 4.8, pos: true },
      { k: 'H', label: 'Wall height, floor to top of plate', dim: 'len', unit: 'mm', val: 2400, pos: true },
      { k: 'sp', label: 'Stud spacing, centres', type: 'seg', val: '450', opts: [['300', '300'], ['450', '450'], ['600', '600']] },
      { k: 'tp', label: 'Top plates', type: 'seg', val: '1', opts: [['1', 'Single'], ['2', 'Double']] },
      { k: 'nog', label: 'Rows of noggings', type: 'seg', val: '1', opts: [['0', 'None'], ['1', '1'], ['2', '2']] },
      { k: 'th', label: 'Timber thickness', dim: 'len', unit: 'mm', val: 45, pos: true },
      { k: 'waste', label: 'Allowance for waste', unit: '%', val: 10, nn: true }
    ],
    compute(v) {
      const sp = +v.sp / 1000, tp = +v.tp, nog = +v.nog, n = Math.ceil(v.L / sp - 1e-9) + 1, studLen = v.H - (1 + tp) * v.th; if (studLen <= 0) throw new Error('plates are thicker than the wall is high');
      const plates = (1 + tp) * v.L, nogs = nog * Math.max(0, v.L - n * v.th), studs = n * studLen, tot = (plates + nogs + studs) * (1 + v.waste / 100);
      const W = 560, H = 240, s = Math.min(420 / v.L, 170 / v.H), x0 = (W - v.L * s) / 2 + 20, y0 = 200, t = Math.max(2, v.th * s), X = x => r2(x0 + x * s), Y = y => r2(y0 - y * s);
      let g = `<rect class="k-fill" x="${X(0)}" y="${r2(y0 - t)}" width="${r2(v.L * s)}" height="${r2(t)}"/>`;
      for (let k = 0; k < tp; k++) g += `<rect class="k-fill" x="${X(0)}" y="${r2(Y(v.H) + k * t)}" width="${r2(v.L * s)}" height="${r2(t)}"/>`;
      for (let i = 0; i < n; i++) { const x = Math.min(i * sp, v.L - v.th); g += `<rect class="k-fill" x="${X(x)}" y="${r2(Y(v.H) + tp * t)}" width="${r2(t)}" height="${r2(studLen * s)}"/>`; }
      for (let k = 1; k <= nog; k++) g += `<path class="k-w" d="M${X(0)} ${Y(v.H * k / (nog + 1))}H${X(v.L)}"/>`;
      g += SK.dimH(x0, x0 + v.L * s, y0 + 26, fmt(v.L, 4) + ' m', undefined, v, 'L') + SK.dimV(x0 - 18, Y(v.H), y0, fmt(v.H * 1000, 4) + ' mm', -1, undefined, v, 'H');
      return {
        svg: svgWrap(W, H, g, 'Stud wall elevation', 'grid'),
        out: [{ l: 'Studs', v: n, hl: true }, { l: 'Stud length', v: studLen, dim: 'len', unit: 'mm', hl: true }, { l: 'Plates', v: plates, dim: 'len', unit: 'm' }, { l: 'Noggings', v: nogs, dim: 'len', unit: 'm' },
          { l: 'Studs, total length', v: studs, dim: 'len', unit: 'm' }, { l: 'Timber to order, with waste', v: tot, dim: 'len', unit: 'm', hl: true }],
        note: 'Straight wall with a stud at each end and no openings. Add trimmers, lintels, jack studs and corner or junction studs for doors, windows and intersecting walls. Stud size and spacing for load-bearing walls come from the framing code or an engineer.'
      };
    }
  }
});

tool({
  id: 'drain-fall', name: 'Pipe fall and grade', cat: 'building', sub: 'Plumbing',
  desc: 'Fall over a run of drain or gutter for a chosen grade, with the invert level at each end.',
  tags: 'drain drainage fall gradient grade slope 1 in 60 sewer stormwater gutter invert level plumbing pipe',
  spec: {
    inputs: [
      { k: 'run', label: 'Length of run', dim: 'len', unit: 'm', val: 12, pos: true },
      { k: 'gk', label: 'Grade', type: 'select', val: '60', opts: [['40', '1 in 40 (2.5%)'], ['60', '1 in 60 (1.67%)'], ['80', '1 in 80 (1.25%)'], ['100', '1 in 100 (1%)'], ['200', '1 in 200 (0.5%)'], ['c', 'Custom grade']] },
      { k: 'N', label: 'Grade, 1 in', val: 60, pos: true, show: v => v.gk === 'c' },
      { k: 'il', label: 'Invert level at the high end', dim: 'len', unit: 'm', val: 10 }
    ],
    compute(v) {
      const N = v.gk === 'c' ? v.N : +v.gk, fall = v.run / N, W = 560, H = 196, xa = 70, xb = 470, ya = 70, yb = 120;
      const g = `<path class="k-fill" d="M${xa} ${ya - 9}L${xb} ${yb - 9}v18L${xa} ${ya + 9}Z"/><path class="k-dash" d="M${xa} ${ya + 9}H${xb}"/>` + SK.dimV(xb + 22, ya + 9, yb + 9, 'fall ' + fmt(fall * 1000, 4) + ' mm') +
        SK.dimH(xa, xb, 166, fmt(v.run, 4) + ' m', undefined, v, 'run') + SK.ed(v, 'il', xa, ya - 18, 'middle', 'IL ') + SK.txt(xb, yb - 18, 'IL ' + fmt(v.il - fall, 6), 'middle', 'k-t k-v') + SK.arrow(230, 78, 300, 86, 'k-w');
      return {
        svg: svgWrap(W, H, g, 'Pipe laid to grade, fall exaggerated', 'grid'), cap: 'Fall is exaggerated in the sketch.',
        out: [{ l: 'Total fall', v: fall, dim: 'len', unit: 'mm', hl: true }, { l: 'Invert level at the low end', v: v.il - fall, dim: 'len', unit: 'm', hl: true }, { l: 'Grade', v: 100 / N, u: '%' }, { l: 'Fall per metre', v: 1000 / N, u: 'mm/m' }, { l: 'Angle', v: Math.atan(1 / N) * 180 / Math.PI, u: '°' }],
        note: 'The minimum grade depends on pipe size and what it carries, and is set by the plumbing code for your area (AS/NZS 3500 in Australia and New Zealand). Use the Manning tool to check what a pipe carries at this grade.'
      };
    }
  }
});

/* IEC 60228 maximum d.c. resistance at 20 °C, ohm/km, class 1 and 2 conductors. */
const CABLE_R20 = { cu: { 1: 18.1, 1.5: 12.1, 2.5: 7.41, 4: 4.61, 6: 3.08, 10: 1.83, 16: 1.15, 25: 0.727, 35: 0.524, 50: 0.387, 70: 0.268, 95: 0.193, 120: 0.153 }, al: { 16: 1.91, 25: 1.2, 35: 0.868, 50: 0.641, 70: 0.443, 95: 0.32, 120: 0.253 } };
const CABLE_ALPHA = { cu: 0.00393, al: 0.00403 };

tool({
  id: 'cable-voltage-drop', name: 'Cable run voltage drop', cat: 'building', sub: 'Electrical installation', std: 'IEC 60228, AS/NZS 3000',
  desc: 'Voltage drop along a cable run for single-phase, three-phase or DC circuits, and the smallest conductor that stays inside your limit.',
  tags: 'voltage drop cable size conductor mm2 run length electrician wiring single phase three phase dc 230v 400v 12v 24v copper aluminium',
  spec: {
    inputs: [
      { k: 'sys', label: 'Circuit', type: 'seg', val: '1', opts: [['1', 'Single-phase'], ['3', 'Three-phase'], ['dc', 'DC']], apply(val, st) { st.V = val === '1' ? '230' : val === '3' ? '400' : '24'; } },
      { k: 'V', label: 'Nominal voltage', type: 'eng', unit: 'V', val: '230', pos: true },
      { k: 'I', label: 'Load current', type: 'eng', unit: 'A', val: '16', pos: true },
      { k: 'L', label: 'Route length, one way', dim: 'len', unit: 'm', val: 30, pos: true },
      { k: 'mat', label: 'Conductor', type: 'seg', val: 'cu', opts: [['cu', 'Copper'], ['al', 'Aluminium']] },
      { k: 'A', label: 'Conductor size', type: 'select', val: '2.5', opts: Object.keys(CABLE_R20.cu).map(Number).sort((a, b) => a - b).map(a => [String(a), a + ' mm²']) },
      { k: 'T', label: 'Conductor operating temperature', unit: '°C', val: 75, hint: '75 °C suits loaded V-75 PVC cable. Use 90 °C for XLPE run near its rating.' },
      { k: 'lim', label: 'Voltage drop allowed', unit: '%', val: 5, pos: true, hint: 'AS/NZS 3000 allows 5% in total from the point of supply, so a final circuit usually gets only part of that.' }
    ],
    compute(v) {
      const tab = CABLE_R20[v.mat], k = v.sys === '3' ? Math.sqrt(3) : 2, tf = 1 + CABLE_ALPHA[v.mat] * (v.T - 20);
      if (!(v.A in tab)) throw new Error('aluminium conductors start at 16 mm²');
      const drop = a => k * v.I * v.L * tab[a] / 1000 * tf, Vd = drop(v.A), pct = Vd / v.V * 100;
      const sizes = Object.keys(tab).map(Number).sort((a, b) => a - b), best = sizes.find(a => drop(a) / v.V * 100 <= v.lim);
      const loss = (v.sys === '3' ? 3 : 2) * v.I * v.I * v.L * tab[v.A] / 1000 * tf, ok = pct <= v.lim, warn = [];
      warn.push(ok ? ['good', `${fmt(pct, 3)}% is inside the ${fmt(v.lim, 3)}% you allowed.`] : ['bad', `${fmt(pct, 3)}% is over the ${fmt(v.lim, 3)}% you allowed. ${best ? 'Go up to ' + best + ' mm² or shorten the run.' : 'No size up to 120 mm² is enough: raise the voltage, split the load or shorten the run.'}`]);
      if (v.A >= 35 && v.sys !== 'dc') warn.push(['warn', 'From about 35 mm² up, cable reactance adds noticeably to the drop on AC. Treat this figure as a low estimate and confirm with the cable tables.']);
      const g = `<rect class="k-solid" x="30" y="50" width="96" height="70" rx="3"/>` + SK.txt(78, 80, 'Supply', 'middle', '') + SK.ed(v, 'V', 78, 102, 'middle') +
        `<rect class="k-solid" x="434" y="50" width="96" height="70" rx="3"/>` + SK.txt(482, 80, 'Load', 'middle', '') + SK.txt(482, 100, eng(v.V - Vd, 'V', 4), 'middle', 'k-t k-v') +
        SK.wire(126, 68, 434, 68) + SK.wire(126, 102, 434, 102) + (v.sys === '3' ? SK.wire(126, 85, 434, 85) : '') + SK.arrow(240, 56, 310, 56) + SK.ed(v, 'I', 275, 44, 'middle') +
        SK.dimH(126, 434, 148, fmt(v.L, 4) + ' m', undefined, v, 'L') + SK.txt(280, 170, v.A + ' mm² ' + (v.mat === 'cu' ? 'copper' : 'aluminium') + ', one way', 'middle');
      return {
        svg: svgWrap(560, 182, g, 'Supply, cable run and load'),
        out: [{ l: 'Voltage drop', v: Vd, eng: 'V', hl: true }, { l: 'Voltage drop', v: pct, u: '%', hl: true }, { l: 'Voltage at the load', v: v.V - Vd, eng: 'V' }, { l: 'Smallest size inside the limit', t: best ? `<b>${best} mm²</b>` : 'None up to 120 mm²' },
          { l: 'Power lost in the cable', v: loss, eng: 'W' }, { l: 'Conductor resistance at temperature', v: tab[v.A] * tf, u: 'Ω/km' }],
        warn, note: 'Vd = 2 · I · L · R for single-phase and DC, √3 · I · L · R for three-phase, using IEC 60228 maximum conductor resistance corrected to the operating temperature. This checks voltage drop only: the cable must also carry the current for its installation method, and protection and earth fault loop impedance need their own checks. Electrical installation work must be done by a licensed electrician.'
      };
    }
  }
});
