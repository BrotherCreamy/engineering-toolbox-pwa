'use strict';
/* Mechanical reference pages: ISO 286 limits and fits, ISO metric threads. Reference pages live in the category they belong to and carry ref: true. */

/* ISO 286-1 standard tolerance grades, micrometres, for nominal sizes up to 3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500 mm */
const IT_MAIN = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
const IT = {
  4: [3, 4, 4, 5, 6, 7, 8, 10, 12, 14, 16, 18, 20], 5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27], 6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40],
  7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63], 8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97], 9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155],
  10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250], 11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400], 12: [100, 120, 150, 180, 210, 250, 300, 350, 400, 460, 520, 570, 630]
};
/* Fundamental deviations, micrometres. 13-entry rows follow IT_MAIN; 25-entry rows follow the finer steps in FD_SUB. */
const FD_SUB = [3, 6, 10, 14, 18, 24, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500];
const FD = {
  c: [60, 70, 80, 95, 95, 110, 110, 120, 130, 140, 150, 170, 180, 200, 210, 230, 240, 260, 280, 300, 330, 360, 400, 440, 480],
  d: [20, 30, 40, 50, 65, 80, 100, 120, 145, 170, 190, 210, 230], e: [14, 20, 25, 32, 40, 50, 60, 72, 85, 100, 110, 125, 135],
  f: [6, 10, 13, 16, 20, 25, 30, 36, 43, 50, 56, 62, 68], g: [2, 4, 5, 6, 7, 9, 10, 12, 14, 15, 17, 18, 20], h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  k: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5], m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23], n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40], p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68],
  r: [10, 15, 19, 23, 23, 28, 28, 34, 34, 41, 43, 51, 54, 63, 65, 68, 77, 80, 84, 94, 98, 108, 114, 126, 132],
  s: [14, 19, 23, 28, 28, 35, 35, 43, 43, 53, 59, 71, 79, 92, 100, 108, 122, 130, 140, 158, 170, 190, 208, 232, 252],
  t: [null, null, null, null, null, null, 41, 48, 54, 66, 75, 91, 104, 122, 134, 146, 166, 180, 196, 218, 240, 268, 294, 330, 360],
  u: [18, 23, 28, 33, 33, 41, 48, 60, 70, 87, 102, 124, 144, 170, 190, 210, 236, 258, 284, 315, 350, 390, 435, 490, 540]
};
const FIT_LETTERS = ['c', 'd', 'e', 'f', 'g', 'h', 'js', 'k', 'm', 'n', 'p', 'r', 's', 't', 'u'];
/* Limit deviations [upper, lower] in micrometres for a tolerance class such as H7 or g6. */
function iso286(size, letter, grade) {
  if (!(size > 0) || size > 500) throw new Error('nominal size must be above 0 and no more than 500 mm');
  const hole = letter === letter.toUpperCase(), L = letter.toLowerCase(), mi = IT_MAIN.findIndex(x => size <= x), si = FD_SUB.findIndex(x => size <= x);
  const it = IT[grade][mi];
  if (L === 'js') return [it / 2, -it / 2];
  const row = FD[L], fd = row.length === 13 ? row[mi] : row[si];
  if (fd === null) throw new Error(`${letter} is not defined for sizes up to 24 mm`);
  const lowSide = 'cdefgh'.includes(L);                      /* shaft zone below the zero line */
  if (!hole) {
    if (lowSide) return [-fd, -fd - it];
    const ei = L === 'k' ? (grade >= 4 && grade <= 7 ? fd : 0) : fd;
    return [ei + it, ei];
  }
  if (lowSide) return [fd + it, fd];
  const delta = mi === 0 ? 0 : it - IT[grade - 1][mi];
  let ES;
  if (L === 'k') { if (grade > 8 && mi > 0) throw new Error('K is only defined up to grade 8 above 3 mm'); ES = mi === 0 ? 0 : -fd + delta; }
  else if (L === 'm') ES = grade <= 8 ? -fd + delta : -fd;
  else if (L === 'n') ES = grade <= 8 ? -fd + delta : (mi === 0 ? -fd : 0);
  else ES = grade <= 7 ? -fd + delta : -fd;
  if (L === 'm' && grade === 6 && mi === 10) ES = -9;        /* the one tabulated exception: M6, 250 to 315 mm */
  return [ES, ES - it];
}
const FITS = [['H11/c11', 'Loose running'], ['H9/d9', 'Free running'], ['H8/f7', 'Close running'], ['H7/g6', 'Sliding'], ['H7/h6', 'Locational clearance'], ['H7/k6', 'Locational transition'], ['H7/n6', 'Locational transition, tighter'], ['H7/p6', 'Locational interference'], ['H7/s6', 'Medium drive'], ['H7/u6', 'Force']];
const FIT_USE = {
  'H11/c11': 'Wide commercial tolerances on external members; assembly with plenty of room.', 'H9/d9': 'Large temperature swings, high speeds or heavy journal pressures.', 'H8/f7': 'Accurate running fits at moderate speed and load.',
  'H7/g6': 'Parts that locate accurately and move or turn freely, but are not meant to run.', 'H7/h6': 'Snug location of stationary parts that still assemble and strip by hand.', 'H7/k6': 'Accurate location, a compromise between clearance and interference.',
  'H7/n6': 'More accurate location where some interference is acceptable.', 'H7/p6': 'Rigid, well-aligned location with no special bore pressure needs.', 'H7/s6': 'Ordinary steel parts or shrink fits on light sections; the tightest fit cast iron will take.', 'H7/u6': 'Parts that can be highly stressed, or shrink fits where a heavy press is impractical.'
};

tool({
  id: 'iso-fits', name: 'ISO 286 limits and fits', cat: 'mechanical', sub: 'Fits and tolerances', ref: true, std: 'ISO 286-1, ISO 286-2',
  desc: 'Pick a nominal size and tolerance classes, or a preferred fit, to see limit deviations, sizes and the clearance or interference as a tolerance-zone diagram.',
  tags: 'reference standard table tolerance fit h7 g6 h6 k6 p6 hole shaft clearance interference transition it grade limits deviations iso 286 bearing press fit',
  spec: {
    inputs: [
      { k: 'size', label: 'Nominal size', unit: 'mm', val: 25, pos: true },
      { k: 'fit', label: 'Preferred fit', type: 'select', val: 'H7/g6', opts: [...FITS.map(f => [f[0], `${f[0]}  ${f[1]}`]), ['x', 'Custom classes']],
        apply(val, st) { if (val === 'x') return; const m = val.match(/^([A-Z]+)(\d+)\/([a-z]+)(\d+)$/); st.hl = m[1]; st.hg = m[2]; st.sl = m[3]; st.sg = m[4]; } },
      { k: 'hl', label: 'Hole deviation', type: 'select', val: 'H', opts: FIT_LETTERS.map(l => [l.toUpperCase(), l.toUpperCase()]), apply(v, st) { st.fit = 'x'; } },
      { k: 'hg', label: 'Hole grade', type: 'select', val: '7', opts: [5, 6, 7, 8, 9, 10, 11, 12].map(x => [String(x), 'IT' + x]), apply(v, st) { st.fit = 'x'; } },
      { k: 'sl', label: 'Shaft deviation', type: 'select', val: 'g', opts: FIT_LETTERS.map(l => [l, l]), apply(v, st) { st.fit = 'x'; } },
      { k: 'sg', label: 'Shaft grade', type: 'select', val: '6', opts: [5, 6, 7, 8, 9, 10, 11, 12].map(x => [String(x), 'IT' + x]), apply(v, st) { st.fit = 'x'; } }
    ],
    compute(v) {
      const H = iso286(v.size, v.hl, +v.hg), S = iso286(v.size, v.sl, +v.sg), cmax = H[0] - S[1], cmin = H[1] - S[0];
      const kind = cmin >= 0 ? ['good', 'Clearance fit'] : cmax <= 0 ? ['bad', 'Interference fit'] : ['warn', 'Transition fit'];
      const name = `${v.hl}${v.hg}/${v.sl}${v.sg}`, pre = FITS.find(f => f[0] === name), sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), 4);
      const lim = d => (v.size + d / 1000).toFixed(4).replace(/0$/, ''), W = DW(560); SK.W = W;
      const cl = c => (c >= 0 ? fmt(c, 4) + ' µm clearance' : fmt(-c, 4) + ' µm interference');
      /* 1. tolerance zones about the zero line, to scale in micrometres, with the loosest and tightest fit dimensioned beside them */
      const hi = Math.max(H[0], S[0], 0), lo = Math.min(H[1], S[1], 0), sc = 150 / ((hi - lo) || 1), Y = d => 52 + (hi - d) * sc;
      const dx1 = W - 96, dx2 = W - 34, room = dx1 - 34 - 40, zw = Math.min(96, (room - 12) / 2), zg = Math.min(40, room - 2 * zw), zx = 40 + (room - 2 * zw - zg) / 2;
      const zone = (x, dv, cls, lab) => `<rect class="${cls}" x="${r2(x)}" y="${r2(Y(dv[0]))}" width="${r2(zw)}" height="${r2(Math.max(2, (dv[0] - dv[1]) * sc))}"/>` + SK.txt(x + zw / 2, Y(dv[0]) - 6, sg(dv[0]), 'middle', 'k-t k-v') + SK.txt(x + zw / 2, Y(dv[1]) + 15, sg(dv[1]), 'middle', 'k-t k-v') + SK.txt(x + zw / 2, 24, lab, 'middle', '');
      const leadr = d => `<path class="k-dash" d="M${r2(zx)} ${r2(Y(d))}H${W - 22}"/>`;
      const span = (x, a, b, t, c) => SK.dimV(x, Math.min(Y(a), Y(b)), Math.max(Y(a), Y(b)), '', 1, undefined, null, null, { e: null }) + SK.txt(x, 24, t, 'middle', '') + SK.txt(x, 234, fmt(Math.abs(c), 4) + ' µm', 'middle', 'k-t k-v') + SK.txt(x, 250, c >= 0 ? 'gap' : 'overlap', 'middle');
      const g1 = leadr(H[0]) + leadr(H[1]) + leadr(S[0]) + leadr(S[1]) + `<path class="k-thin" d="M26 ${r2(Y(0))}H${W - 14}"/>` + SK.txt(20, Y(0) + 4, '0', 'end') +
        zone(zx, H, 'k-fill', 'Hole ' + v.hl + v.hg) + zone(zx + zw + zg, S, 'k-fill2', 'Shaft ' + v.sl + v.sg) +
        span(dx1, H[0], S[1], 'loosest', cmax) + span(dx2, H[1], S[0], 'tightest', cmin) + SK.ed(v, 'size', 14, 248, 'start', 'nominal ');
      /* 2. the two extreme assemblies in section. Both use the same exaggeration, so the gaps can be compared by eye. */
      const dmax = Math.max(Math.abs(H[0]), Math.abs(H[1]), Math.abs(S[0]), Math.abs(S[1]), 1), B = Math.min(84, (W - 40) / 4), R = B * 0.7, ex = B * 0.12 / dmax;
      const asm = (cx, hd, sd, t1, t2, t3, c) => {
        const cy = 62 + B, rh = R + hd * ex, rs = R + sd * ex;
        return `<path class="k-solid" fill-rule="evenodd" d="M${r2(cx - B)} ${r2(cy - B)}h${r2(2 * B)}v${r2(2 * B)}h${r2(-2 * B)}zM${r2(cx + rh)} ${cy}a${r2(rh)} ${r2(rh)} 0 1 0 ${r2(-2 * rh)} 0a${r2(rh)} ${r2(rh)} 0 1 0 ${r2(2 * rh)} 0"/>` +
          `<circle class="k-fill2" cx="${r2(cx)}" cy="${cy}" r="${r2(rs)}"/>` + (rs > rh ? `<path class="k-badf" fill-rule="evenodd" d="M${r2(cx + rs)} ${cy}a${r2(rs)} ${r2(rs)} 0 1 0 ${r2(-2 * rs)} 0a${r2(rs)} ${r2(rs)} 0 1 0 ${r2(2 * rs)} 0M${r2(cx + rh)} ${cy}a${r2(rh)} ${r2(rh)} 0 1 0 ${r2(-2 * rh)} 0a${r2(rh)} ${r2(rh)} 0 1 0 ${r2(2 * rh)} 0"/>` : '') +
          `<path class="k-dash" d="M${r2(cx - 12)} ${cy}h24M${r2(cx)} ${cy - 12}v24"/>` + SK.txt(cx, 14, t1, 'middle', '') + SK.txt(cx, 32, t2, 'middle') + SK.txt(cx, 48, t3, 'middle') + SK.txt(cx, cy + B + 20, cl(c), 'middle', 'k-t k-v');
      };
      const g2 = asm(W / 4 + 2, H[0], S[1], 'Loosest', 'largest hole,', 'smallest shaft', cmax) + asm(3 * W / 4 - 2, H[1], S[0], 'Tightest', 'smallest hole,', 'largest shaft', cmin);
      /* 3. where each deviation letter sits at this size and grade, to scale. Tap a bar to choose that letter. */
      const pitch = (W - 34) / FIT_LETTERS.length, bwd = Math.min(24, pitch - 6), sh = 96;
      const strip = (y0, hole, sel, key, grade) => {
        const bars = FIT_LETTERS.map(l => { try { return iso286(v.size, hole ? l.toUpperCase() : l, grade); } catch (e) { return null; } });
        const all = bars.filter(Boolean).flat(), top = Math.max(0, ...all), bot = Math.min(0, ...all), YY = d => y0 + (top - d) / ((top - bot) || 1) * sh;
        let st = `<path class="k-thin" d="M26 ${r2(YY(0))}H${W - 6}"/>` + SK.txt(20, YY(0) + 4, '0', 'end');
        FIT_LETTERS.forEach((l, i) => {
          const L = hole ? l.toUpperCase() : l, x = 30 + i * pitch, b = bars[i], on = L === sel;
          st += `<g data-set="${key}:${L}" role="button" aria-label="${hole ? 'Hole' : 'Shaft'} ${L}"><rect x="${r2(x - 3)}" y="${y0 - 6}" width="${r2(pitch)}" height="${sh + 34}" fill="transparent"/>` +
            (b ? `<rect class="${on ? 'k-fill2' : 'k-fill'}" x="${r2(x)}" y="${r2(YY(b[0]))}" width="${r2(bwd)}" height="${r2(Math.max(3, YY(b[1]) - YY(b[0])))}"/>` : '') +
            `<text x="${r2(x + bwd / 2)}" y="${y0 + sh + 20}" text-anchor="middle" class="${on ? 'k-ed' : 'k-t'}">${L}</text>` + (on ? `<path class="k-acc" d="M${r2(x)} ${y0 + sh + 25}h${r2(bwd)}"/>` : '') + '</g>';
        });
        return st;
      };
      const g3 = SK.txt(14, 16, `Holes at IT${v.hg}`, 'start', '') + strip(30, true, v.hl, 'hl', +v.hg) + SK.txt(14, 30 + sh + 52, `Shafts at IT${v.sg}`, 'start', '') + strip(30 + sh + 66, false, v.sl, 'sl', +v.sg);
      const exag = 2 * ex / (R / (v.size * 500));
      return {
        svg: [svgWrap(W, 262, g1, 'Tolerance zones of hole and shaft about the zero line'), svgWrap(W, 62 + 2 * B + 30, g2, 'Loosest and tightest assemblies'), svgWrap(W, 2 * sh + 130, g3, 'Position of each deviation letter, tap to choose')],
        cap: `Zones and letter chart are to scale in micrometres. The two assemblies exaggerate the gap or overlap about ${fmt(exag, 2)} times, both by the same amount. Tap a bar in the letter chart to pick that letter.`,
        out: [{ l: 'Fit', t: `<b>${fmt(v.size, 6)} ${name}</b> <span class="pill ${kind[0]}">${kind[1]}</span>` },
          { l: cmax >= 0 ? 'Maximum clearance' : 'Minimum interference', v: Math.abs(cmax), u: 'µm', hl: true }, { l: cmin >= 0 ? 'Minimum clearance' : 'Maximum interference', v: Math.abs(cmin), u: 'µm', hl: true },
          { h: `Hole ${v.hl}${v.hg}` }, { l: 'Deviations', t: `${sg(H[0])} / ${sg(H[1])} µm` }, { l: 'Maximum size', t: lim(H[0]) + ' mm' }, { l: 'Minimum size', t: lim(H[1]) + ' mm' }, { l: 'Tolerance', v: H[0] - H[1], u: 'µm' },
          { h: `Shaft ${v.sl}${v.sg}` }, { l: 'Deviations', t: `${sg(S[0])} / ${sg(S[1])} µm` }, { l: 'Maximum size', t: lim(S[0]) + ' mm' }, { l: 'Minimum size', t: lim(S[1]) + ' mm' }, { l: 'Tolerance', v: S[0] - S[1], u: 'µm' }],
        warn: pre ? [['', `<b>${pre[1]} fit.</b> ${FIT_USE[name]}`]] : [],
        note: 'Sizes up to 500 mm, grades IT5 to IT12, deviations c to u. Values come from the ISO 286-1 tables of standard tolerances and fundamental deviations; check the current standard for anything outside this range.'
      };
    }
  }
});

tool({
  id: 'metric-threads', name: 'ISO metric threads', cat: 'mechanical', sub: 'Fasteners and joints', ref: true, std: 'ISO 261, ISO 724, ISO 273, ISO 4017, ISO 4762',
  desc: 'M1.6 to M64: pitches, tap drill, thread diameters, stress area, clearance holes, and hex and socket cap head sizes.',
  tags: 'reference standard table metric thread pitch tap drill clearance hole m3 m4 m5 m6 m8 m10 m12 m16 m20 coarse fine across flats socket head cap screw hex key spanner',
  render(root) {
    const st = store.get('in.metric-threads', { d: 8, p: 1.25 });
    root.innerHTML = `<div class="calc"><section class="pane inputs"><h2>Thread</h2><div class="fields">
        <div class="field"><label class="lab" for="mt-size">Size</label><select id="mt-size">${METRIC.map(m => `<option value="${m[0]}">M${m[0]}</option>`).join('')}</select></div>
        <div class="field"><span class="lab">Pitch</span><div class="seg" id="mt-pitch"></div></div></div></section>
      <div class="rcol"><section class="pane visual" id="mt-vis"></section><section class="pane results"><h2>Dimensions</h2><div id="mt-res"></div></section></div></div>
      <section class="pane"><h2>All sizes, coarse pitch</h2><div class="scroll"><table class="tb"><thead><tr><th>Size</th><th>Pitch</th><th>Fine</th><th>Tap drill</th><th>Stress area</th><th>Clearance</th><th>Hex AF</th><th>Cap head</th><th>Key</th></tr></thead>
      <tbody id="mt-rows">${METRIC.map(m => `<tr data-k="${m[0]}"><td>M${m[0]}</td><td>${m[1]}</td><td>${m[2].join(', ') || ''}</td><td>${fmt(m[0] - m[1], 4)}</td><td>${fmt(threadGeom(m[0], m[1]).As, 3)}</td><td>${m[3][1]}</td><td>${m[4]}</td><td>${m[5] || ''}</td><td>${m[6] || ''}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">Millimetres; stress area in mm². Clearance is the ISO 273 medium series. Tap a row to see the full detail.</p></section>`;
    function update() {
      const m = METRIC.find(x => x[0] === st.d) || METRIC[7], ps = [m[1], ...m[2]]; if (!ps.includes(st.p)) st.p = m[1];
      store.set('in.metric-threads', st);
      $('#mt-size', root).value = m[0];
      $('#mt-pitch', root).innerHTML = ps.map((p, i) => `<button type="button" data-p="${p}" class="${p === st.p ? 'on' : ''}">${p} mm${i ? '' : ' coarse'}</button>`).join('');
      $$('#mt-rows tr', root).forEach(tr => tr.classList.toggle('on', +tr.dataset.k === m[0]));
      const d = m[0], p = st.p, t = threadGeom(d, p), name = `M${d}${p === m[1] ? '' : ' × ' + p}`;
      /* basic profile, three pitches, external thread below the major diameter line */
      VISW = paneWidth($('#mt-vis', root), [$('.rcol', root), root]);
      const W = DW(520), x0 = 24, u = Math.min(64, (W - 150) / 3.875), yM = 56, yN = yM + 0.541266 * u, y2 = yM + 0.32476 * u; let path = `M${r2(x0 - 0.125 * u)} ${r2(yN)}`;
      for (let k = 0; k < 4; k++) { const x = x0 + k * u; path += `L${r2(x - 0.125 * u)} ${r2(yN)}L${r2(x + 0.1875 * u)} ${yM}L${r2(x + 0.3125 * u)} ${yM}L${r2(x + 0.625 * u)} ${r2(yN)}`; }
      const xe = x0 + 3.875 * u, lx = xe + 26, g = `<path class="k-fill" d="${path}L${r2(xe)} ${r2(yN)}V${r2(yN + 44)}H${r2(x0 - 0.125 * u)}Z"/>` +
        `<path class="k-dash" d="M10 ${yM}H${r2(lx - 6)}M10 ${r2(y2)}H${r2(lx - 6)}M10 ${r2(yN)}H${r2(lx - 6)}"/>` +
        SK.txt(lx, yM - 2, 'major ' + fmt(d, 5), 'start') + SK.txt(lx, y2 + 5, 'pitch ' + fmt(t.d2, 5), 'start') + SK.txt(lx, Math.max(yN + 5, y2 + 21), 'minor ' + fmt(t.d1, 5), 'start') +
        SK.dimH(x0 + 0.25 * u, x0 + 1.25 * u, yM - 20, 'P ' + p, undefined, null, null, { e: yM }) + SK.txt(x0 + 1.75 * u, yN + 30, '60° flanks', 'middle');
      $('#mt-vis', root).innerHTML = svgWrap(W, yN + 56, g, 'ISO metric thread profile') + `<p class="cap">${name}: basic profile of the external thread, dimensions in mm</p>`;
      const r = (l, v, u, hl) => `<div class="r${hl ? ' hl' : ''}"><div class="l">${l}</div><div class="v"><span>${v}</span>${u ? `<em>${u}</em>` : ''}</div></div>`;
      $('#mt-res', root).innerHTML = `<div class="rlist">${r('Tap drill', fmt(t.tap, 4), 'mm', 1)}${r('Clearance hole, medium', m[3][1], 'mm', 1)}${r('Clearance hole, fine', m[3][0], 'mm')}${r('Clearance hole, coarse', m[3][2], 'mm')}
        <div class="rh">Thread</div>${r('Major diameter', d, 'mm')}${r('Pitch diameter', fmt(t.d2, 5), 'mm')}${r('Minor diameter, internal', fmt(t.d1, 5), 'mm')}${r('Minor diameter, external root', fmt(t.d3, 5), 'mm')}${r('Tensile stress area', fmt(t.As, 4), 'mm²')}${r('Thread depth, external', fmt(0.613435 * p, 4), 'mm')}
        <div class="rh">Heads</div>${r('Hex across flats', m[4], 'mm')}${r('Socket cap head diameter', m[5] || 'n/a', m[5] ? 'mm' : '')}${r('Socket cap head height', m[5] ? d : 'n/a', m[5] ? 'mm' : '')}${r('Socket cap hex key', m[6] || 'n/a', m[6] ? 'mm' : '')}</div>
        <p class="note">Tap drill = diameter − pitch, which gives about 75 to 80% thread. Hex sizes follow ISO 4014 and 4017; older DIN 931 and 933 bolts use 17, 19, 22 and 32 mm for M10, M12, M14 and M22.</p>`;
    }
    root.addEventListener('change', e => { if (e.target.id === 'mt-size') { st.d = +e.target.value; st.p = 0; update(); } });
    root.addEventListener('click', e => {
      const b = e.target.closest('#mt-pitch button'), tr = e.target.closest('#mt-rows tr');
      if (b) { st.p = +b.dataset.p; update(); } else if (tr) { st.d = +tr.dataset.k; st.p = 0; update(); $('.calc', root).scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
    update();
    if (window.ResizeObserver) { let w0 = root.clientWidth; new ResizeObserver(() => { const w = root.clientWidth; if (root.isConnected && Math.abs(w - w0) > 8) { w0 = w; update(); } }).observe(root); }
  }
});
