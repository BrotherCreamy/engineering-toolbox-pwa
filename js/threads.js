'use strict';
/* ISO 965-1 tolerance data, micrometres. Source tables transcribed from a published reproduction and cross-checked against the standard's formulas. */
const T965 = {
  /* fundamental deviation by pitch: [e, f, g] as magnitudes (es is negative; EI for G equals the g magnitude; h and H are zero) */
  dev: { 0.2: [0, 0, 17], 0.25: [0, 0, 18], 0.3: [0, 0, 18], 0.35: [0, 34, 19], 0.4: [0, 34, 19], 0.45: [0, 35, 20], 0.5: [50, 36, 20], 0.6: [53, 36, 21], 0.7: [56, 38, 22], 0.75: [56, 38, 22], 0.8: [60, 38, 24], 1: [60, 40, 26], 1.25: [63, 42, 28], 1.5: [67, 45, 32], 1.75: [71, 48, 34], 2: [71, 52, 38], 2.5: [80, 58, 42], 3: [85, 63, 48], 3.5: [90, 70, 53], 4: [95, 75, 60], 4.5: [100, 80, 63], 5: [106, 85, 71], 5.5: [112, 90, 75], 6: [118, 95, 80] },
  /* minor diameter tolerance of the internal thread, grades 4 5 6 7 8 */
  TD1: { 0.2: [38, 0, 0, 0, 0], 0.25: [45, 56, 0, 0, 0], 0.3: [53, 67, 85, 0, 0], 0.35: [63, 80, 100, 0, 0], 0.4: [71, 90, 112, 0, 0], 0.45: [80, 100, 125, 0, 0], 0.5: [90, 112, 140, 180, 0], 0.6: [100, 125, 160, 200, 0], 0.7: [112, 140, 180, 224, 0], 0.75: [118, 150, 190, 236, 0], 0.8: [125, 160, 200, 250, 315], 1: [150, 190, 236, 300, 375], 1.25: [170, 212, 265, 335, 425], 1.5: [190, 236, 300, 375, 475], 1.75: [212, 265, 335, 425, 530], 2: [236, 300, 375, 475, 600], 2.5: [280, 355, 450, 560, 710], 3: [315, 400, 500, 630, 800], 3.5: [355, 450, 560, 710, 900], 4: [375, 475, 600, 750, 950], 4.5: [425, 530, 670, 850, 1060], 5: [450, 560, 710, 900, 1120], 5.5: [475, 600, 750, 950, 1180], 6: [500, 630, 800, 1000, 1250] },
  /* major diameter tolerance of the external thread, grades 4 6 8 */
  Td: { 0.2: [36, 56, 0], 0.25: [42, 67, 0], 0.3: [48, 75, 0], 0.35: [53, 85, 0], 0.4: [60, 95, 0], 0.45: [63, 100, 0], 0.5: [67, 106, 0], 0.6: [80, 125, 0], 0.7: [90, 140, 0], 0.75: [90, 140, 0], 0.8: [95, 150, 236], 1: [112, 180, 280], 1.25: [132, 212, 335], 1.5: [150, 236, 375], 1.75: [170, 265, 425], 2: [180, 280, 450], 2.5: [212, 335, 530], 3: [236, 375, 600], 3.5: [265, 425, 670], 4: [300, 475, 750], 4.5: [315, 500, 800], 5: [335, 530, 850], 5.5: [355, 560, 900], 6: [375, 600, 950] },
  /* pitch diameter tolerances by diameter range: [over, up to, pitch, TD2 grades 4..8, Td2 grades 3..9] */
  rows: [
    [1.4, 2.8, 0.2, [42, 0, 0, 0, 0], [25, 32, 40, 50, 0, 0, 0]], [1.4, 2.8, 0.25, [48, 60, 0, 0, 0], [28, 36, 45, 56, 0, 0, 0]], [1.4, 2.8, 0.35, [53, 67, 85, 0, 0], [32, 40, 50, 63, 80, 0, 0]], [1.4, 2.8, 0.4, [56, 71, 90, 0, 0], [34, 42, 53, 67, 85, 0, 0]], [1.4, 2.8, 0.45, [60, 75, 95, 0, 0], [36, 45, 56, 71, 90, 0, 0]],
    [2.8, 5.6, 0.35, [56, 71, 90, 0, 0], [34, 42, 53, 67, 85, 0, 0]], [2.8, 5.6, 0.5, [63, 80, 100, 125, 0], [38, 48, 60, 75, 95, 0, 0]], [2.8, 5.6, 0.6, [71, 90, 112, 140, 0], [42, 53, 67, 85, 106, 0, 0]], [2.8, 5.6, 0.7, [75, 95, 118, 150, 0], [45, 56, 71, 90, 112, 0, 0]], [2.8, 5.6, 0.75, [75, 95, 118, 150, 0], [45, 56, 71, 90, 112, 0, 0]], [2.8, 5.6, 0.8, [80, 100, 125, 160, 200], [48, 60, 75, 95, 118, 150, 190]],
    [5.6, 11.2, 0.75, [85, 106, 132, 170, 0], [50, 63, 80, 100, 125, 0, 0]], [5.6, 11.2, 1, [95, 118, 150, 190, 236], [56, 71, 90, 112, 140, 180, 224]], [5.6, 11.2, 1.25, [100, 125, 160, 200, 250], [60, 75, 95, 118, 150, 190, 236]], [5.6, 11.2, 1.5, [112, 140, 180, 224, 280], [67, 85, 106, 132, 170, 212, 265]],
    [11.2, 22.4, 1, [100, 125, 160, 200, 250], [60, 75, 95, 118, 150, 190, 236]], [11.2, 22.4, 1.25, [112, 140, 180, 224, 280], [67, 85, 106, 132, 170, 212, 265]], [11.2, 22.4, 1.5, [118, 150, 190, 236, 300], [71, 90, 112, 140, 180, 224, 280]], [11.2, 22.4, 1.75, [125, 160, 200, 250, 315], [75, 95, 118, 150, 190, 236, 300]], [11.2, 22.4, 2, [132, 170, 212, 265, 335], [80, 100, 125, 160, 200, 250, 315]], [11.2, 22.4, 2.5, [140, 180, 224, 280, 355], [85, 106, 132, 170, 212, 265, 335]],
    [22.4, 45, 1, [106, 132, 170, 212, 0], [63, 80, 100, 125, 160, 200, 250]], [22.4, 45, 1.5, [125, 160, 200, 250, 315], [75, 95, 118, 150, 190, 236, 300]], [22.4, 45, 2, [140, 180, 224, 280, 355], [85, 106, 132, 170, 212, 265, 335]], [22.4, 45, 3, [170, 212, 265, 335, 425], [100, 125, 160, 200, 250, 315, 400]], [22.4, 45, 3.5, [180, 224, 280, 355, 450], [106, 132, 170, 212, 265, 335, 425]], [22.4, 45, 4, [190, 236, 300, 375, 475], [112, 140, 180, 224, 280, 355, 450]], [22.4, 45, 4.5, [200, 250, 315, 400, 500], [118, 150, 190, 236, 300, 375, 475]],
    [45, 90, 1.5, [132, 170, 212, 265, 335], [80, 100, 125, 160, 200, 250, 315]], [45, 90, 2, [150, 190, 236, 300, 375], [90, 112, 140, 180, 224, 280, 355]], [45, 90, 3, [180, 224, 280, 355, 450], [106, 132, 170, 212, 265, 335, 425]], [45, 90, 4, [200, 250, 315, 400, 500], [118, 150, 190, 236, 300, 375, 475]], [45, 90, 5, [212, 265, 335, 425, 530], [125, 160, 200, 250, 315, 400, 500]], [45, 90, 5.5, [224, 280, 355, 450, 560], [132, 170, 212, 265, 335, 425, 530]], [45, 90, 6, [236, 300, 375, 475, 600], [140, 180, 224, 280, 355, 450, 560]]
  ]
};

/* ISO general purpose metric threads.
   Basic profile: ISO 68-1. Sizes and pitches: ISO 261 and 262. Basic dimensions: ISO 724. Tolerances and limits of size: ISO 965-1. */
const THREAD_EXT = ['4h', '5h6h', '6h', '5g6g', '6g', '7g6g', '8g', '6f', '6e'], THREAD_INT = ['4H', '5H', '6H', '7H', '8H', '5G', '6G', '7G'];
/* Limits of size in mm for nominal diameter d, pitch P, an external class such as 6g and an internal class such as 6H.
   A class written twice, such as 5g6g, is pitch diameter then crest diameter. ex.ok or it.ok is false where the standard gives no value. */
function threadLimits(d, P, ec, ic) {
  const H = Math.sqrt(3) / 2 * P, d2 = d - 0.75 * H, d1 = d - 1.25 * H, d3 = d - 17 / 12 * H;
  const row = T965.rows.find(r => d > r[0] && d <= r[1] && r[2] === P), dev = T965.dev[P];
  const devOf = L => (/h/i.test(L) ? 0 : dev && dev['efg'.indexOf(L.toLowerCase())] ? dev['efg'.indexOf(L.toLowerCase())] : null);
  const pe = /^(\d)([a-z])(?:(\d)([a-z]))?$/.exec(ec), pi = /^(\d)([A-Z])(?:(\d)([A-Z]))?$/.exec(ic), ex = { ok: false }, it = { ok: false };
  const es = devOf(pe[2]), esc = devOf(pe[4] || pe[2]), Td2 = row && row[4][+pe[1] - 3], Td = T965.Td[P] && T965.Td[P][{ 4: 0, 6: 1, 8: 2 }[pe[3] || pe[1]]];
  if (es != null && esc != null && Td2 && Td) Object.assign(ex, { ok: true, es: -es, esc: -esc, Td, Td2, dmax: d - esc / 1000, dmin: d - (esc + Td) / 1000, d2max: d2 - es / 1000, d2min: d2 - (es + Td2) / 1000,
    d3max: d3 - es / 1000, d3min: d1 - es / 1000 - 2 * (H / 4 + Td2 / 2000 - P / 8) });
  const EI = devOf(pi[2]), EIc = devOf(pi[4] || pi[2]), TD2 = row && row[3][+pi[1] - 4], TD1 = T965.TD1[P] && T965.TD1[P][+(pi[3] || pi[1]) - 4];
  if (EI != null && EIc != null && TD2 && TD1) Object.assign(it, { ok: true, EI, EIc, TD1, TD2, Dmin: d + EI / 1000, D2min: d2 + EI / 1000, D2max: d2 + (EI + TD2) / 1000, D1min: d1 + EIc / 1000, D1max: d1 + (EIc + TD1) / 1000 });
  return { H, d2, d1, d3, ex, it, row };
}
/* One edge of a thread in profile from xa to xb. yMin is the minor-diameter line, yMaj the major. u is the pitch in px, ph the x where a root flat starts,
   rf the root flat as a fraction of the pitch (1/4 on the basic profile, 1/6 for the deeper rounded root of an external thread). */
function threadEdge(xa, xb, yMin, yMaj, u, ph, rf = 0.25) {
  const fl = (0.875 - rf) / 2, seg = [[0, 0], [rf, 0], [rf + fl, 1], [rf + fl + 0.125, 1], [1, 0]];
  const f = x => { const t = (((x - ph) / u) % 1 + 1) % 1; for (let i = 1; i < 5; i++) if (t <= seg[i][0]) return seg[i - 1][1] + (seg[i][1] - seg[i - 1][1]) * (t - seg[i - 1][0]) / (seg[i][0] - seg[i - 1][0]); return 0; };
  const pts = [[xa, f(xa)]];
  for (let k = Math.floor((xa - ph) / u), done = false; !done; k++) for (let i = 0; i < 4; i++) { const x = ph + (k + seg[i][0]) * u; if (x <= xa + 0.01) continue; if (x >= xb - 0.01) { done = true; break; } pts.push([x, seg[i][1]]); }
  pts.push([xb, f(xb)]);
  return pts.map(p => [r2(p[0]), r2(yMin + (yMaj - yMin) * p[1])]);
}
tool({
  id: 'metric-threads', name: 'ISO metric threads', cat: 'mechanical', sub: 'Fasteners and joints', ref: true, std: 'ISO 68-1, ISO 261, ISO 724, ISO 965-1, ISO 273',
  desc: 'M1.6 to M64, external and internal: profile, tolerance classes, limits of size for major, pitch and minor diameters, fit, engagement length, tap drill, clearance holes and head sizes.',
  tags: 'reference standard table metric thread pitch tap drill clearance hole m3 m4 m5 m6 m8 m10 m12 m16 m20 coarse fine across flats socket head cap screw hex key spanner tolerance class 6g 6h 6H nut bolt internal external limits pitch diameter minor major',
  render(root) {
    const st = Object.assign({ d: 8, p: 1.25, ec: '6g', ic: '6H' }, store.get('in.metric-threads', {}));
    const opts = (a, cur) => a.map(c => `<option${c === cur ? ' selected' : ''}>${c}</option>`).join('');
    root.innerHTML = `<div class="calc"><section class="pane inputs"><h2>Thread</h2><div class="fields">
        <div class="field"><label class="lab" for="mt-size">Size</label><select id="mt-size">${METRIC.map(m => `<option value="${m[0]}">M${m[0]}</option>`).join('')}</select></div>
        <div class="field"><span class="lab">Pitch</span><div class="seg" id="mt-pitch"></div></div>
        <div class="field"><label class="lab" for="mt-ec">External thread class (bolt, bar)</label><select id="mt-ec">${opts(THREAD_EXT, st.ec)}</select><div class="hint">6g is the usual class for bolts and screws. h has no allowance; e and f leave room for plating.</div></div>
        <div class="field"><label class="lab" for="mt-ic">Internal thread class (nut, tapped hole)</label><select id="mt-ic">${opts(THREAD_INT, st.ic)}</select><div class="hint">6H is the usual class for nuts and tapped holes.</div></div></div></section>
      <div class="rcol"><section class="pane visual" id="mt-vis"></section><section class="pane results"><h2>Dimensions</h2><div id="mt-res"></div></section></div></div>
      <section class="pane"><h2>All sizes, coarse pitch</h2><div class="scroll"><table class="tb"><thead><tr><th>Size</th><th>Pitch</th><th>Fine</th><th>Tap drill</th><th>Stress area</th><th>Clearance</th><th>Hex AF</th><th>Cap head</th><th>Key</th></tr></thead>
      <tbody id="mt-rows">${METRIC.map(m => `<tr data-k="${m[0]}"><td>M${m[0]}</td><td>${m[1]}</td><td>${m[2].join(', ') || ''}</td><td>${fmt(m[0] - m[1], 4)}</td><td>${fmt(threadGeom(m[0], m[1]).As, 3)}</td><td>${m[3][1]}</td><td>${m[4]}</td><td>${m[5] || ''}</td><td>${m[6] || ''}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">Millimetres; stress area in mm². Clearance is the ISO 273 medium series. Tap a row to see the full detail.</p></section>`;
    const f3 = x => x.toFixed(3), pathOf = pts => pts.map(p => p.join(' ')).join('L');
    function update() {
      const m = METRIC.find(x => x[0] === st.d) || METRIC[7], ps = [m[1], ...m[2]]; if (!ps.includes(st.p)) st.p = m[1];
      store.set('in.metric-threads', st);
      $('#mt-size', root).value = m[0]; $('#mt-ec', root).value = st.ec; $('#mt-ic', root).value = st.ic;
      $('#mt-pitch', root).innerHTML = ps.map((p, i) => `<button type="button" data-p="${p}" class="${p === st.p ? 'on' : ''}">${p} mm${i ? '' : ' coarse'}</button>`).join('');
      $$('#mt-rows tr', root).forEach(tr => tr.classList.toggle('on', +tr.dataset.k === m[0]));
      const d = m[0], P = st.p, t = threadGeom(d, P), L = threadLimits(d, P, st.ec, st.ic), ex = L.ex, it = L.it, name = `M${d}${P === m[1] ? '' : ' × ' + P}`;
      VISW = paneWidth($('#mt-vis', root), [$('.rcol', root), root]);
      const W = DW(560), VW = 330, s = 96 / d, u = P * s, cy = 108, rM = 48, x1 = 186, cols = [214, 260, 306];
      /* three diameters dimensioned off the end of the part, each headed by its symbol and its two limits */
      const dims = (rows) => rows.map((q, i) => SK.dimV(cols[i], cy - q[1] * s / 2, cy + q[1] * s / 2, '', 1, undefined, null, null, { e: x1 }) + SK.txt(cols[i], 14, q[0], 'middle', '') + SK.txt(cols[i], 29, q[2], 'middle', 'k-t k-v') + SK.txt(cols[i], 43, q[3], 'middle', 'k-t k-v')).join('');
      /* 1. the bar: side view of the external thread, to scale, with a plain shank on the left */
      const xs = 44, top = threadEdge(xs, x1, cy - L.d3 * s / 2, cy - rM, u, xs, 1 / 6), bot = threadEdge(xs, x1, cy + L.d3 * s / 2, cy + rM, u, xs + u / 2, 1 / 6).reverse();
      const cr = xs + (1 / 6 + 0.35417 + 0.0625 + Math.ceil(18 / u)) * u;      /* centre of a crest clear of the shank */
      /* the crests seen from the side run across the bar as slanted lines, half a pitch further along at the bottom */
      let helix = ''; for (let x = xs + (1 / 6 + 0.35417 + 0.0625) * u; x + u / 2 < x1; x += u) helix += `M${r2(x)} ${cy - rM}L${r2(x + u / 2)} ${cy + rM}`;
      let helixI = ''; for (let x = 10 + 0.125 * u + u / 2; x < x1; x += u) helixI += `M${r2(x)} ${r2(cy + L.d1 * s / 2)}L${r2(x - u / 2)} ${r2(cy - L.d1 * s / 2)}`;
      const gA = `<path class="k-fill2" d="M10 ${cy - rM}H${xs}L${pathOf(top)}L${pathOf(bot)}H10Z"/><path class="k-thin" d="${helix}"/><path class="k-dash" d="M4 ${cy}H${x1 + 10}"/>` +
        SK.dimH(cr, cr + u, cy - rM - 14, 'P ' + P, undefined, null, null, { e: cy - rM }) +
        dims([['d3', L.d3, ex.ok ? f3(ex.d3max) : f3(L.d3), ex.ok ? f3(ex.d3min) : ''], ['d2', L.d2, ex.ok ? f3(ex.d2max) : f3(L.d2), ex.ok ? f3(ex.d2min) : ''], ['d', d, ex.ok ? f3(ex.dmax) : f3(d), ex.ok ? f3(ex.dmin) : '']]) +
        SK.txt(10, cy + rM + 26, `External thread ${name} - ${st.ec}: the bar`, 'start', '') + SK.txt(10, cy + rM + 42, 'Limits in mm, largest over smallest', 'start');
      /* 2. the hole: a block cut through its tapped hole, same scale */
      const bh = rM + 22, tI = threadEdge(10, x1, cy - L.d1 * s / 2, cy - rM, u, 10).reverse(), bI = threadEdge(10, x1, cy + L.d1 * s / 2, cy + rM, u, 10 + u / 2).reverse();
      const gB = `<path class="k-fill" d="M10 ${cy - bh}H${x1}L${pathOf(tI)}Z"/><path class="k-fill" d="M10 ${cy + bh}H${x1}L${pathOf(bI)}Z"/><path class="k-thin" d="${helixI}"/><path class="k-dash" d="M4 ${cy}H${x1 + 10}"/>` +
        dims([['D1', L.d1, it.ok ? f3(it.D1max) : f3(L.d1), it.ok ? f3(it.D1min) : ''], ['D2', L.d2, it.ok ? f3(it.D2max) : f3(L.d2), it.ok ? f3(it.D2min) : ''], ['D', d, it.ok ? 'no max' : f3(d), it.ok ? f3(it.Dmin) : '']]) +
        SK.txt(10, cy + bh + 20, `Internal thread ${name} - ${st.ic}: the hole`, 'start', '') + SK.txt(10, cy + bh + 36, 'Limits in mm, largest over smallest', 'start');
      /* 3. tolerance zones about the basic size, to scale in micrometres: external below the line, internal above */
      let gC = '';
      if (ex.ok && it.ok) {
        const zones = [['major', [ex.esc - ex.Td, ex.esc], [it.EI, null], 'd', 'D'], ['pitch', [ex.es - ex.Td2, ex.es], [it.EI, it.EI + it.TD2], 'd2', 'D2'], ['minor', [(ex.d3min - L.d1) * 1000, (ex.d3max - L.d1) * 1000], [it.EIc, it.EIc + it.TD1], 'd3', 'D1']];
        const all = zones.flatMap(z => [...z[1], ...z[2]]).filter(x => x != null), hi = Math.max(0, ...all), lo = Math.min(0, ...all), sc = 150 / (hi - lo), Y = x => 58 + (hi - x) * sc, bw = Math.min(40, W / 9);
        const sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(Math.round(x));
        gC = `<path class="k-thin" d="M26 ${r2(Y(0))}H${W - 8}"/>` + SK.txt(20, Y(0) + 4, '0', 'end');
        zones.forEach((z, i) => {
          const cx = W * (2 * i + 1) / 6 + 8, bar = (x, v, cls, lab) => {
            const open = v[1] == null, a = open ? hi : v[1];
            return `<rect class="${cls}" x="${r2(x)}" y="${r2(Y(a))}" width="${r2(bw)}" height="${r2(Math.max(2, (a - v[0]) * sc))}"/>` + (open ? SK.arrow(x + bw / 2, Y(a) + 16, x + bw / 2, Y(a) - 10, 'k-w') + SK.txt(x + bw / 2, Y(a) - 14, 'no limit', 'middle') : SK.txt(x + bw / 2, Y(a) - 5, sg(a), 'middle', 'k-t k-v')) +
              SK.txt(x + bw / 2, Y(v[0]) + 14, sg(v[0]), 'middle', 'k-t k-v') + SK.txt(x + bw / 2, 58 + 150 + 34, lab, 'middle', '');
          };
          gC += SK.txt(cx, 16, z[0], 'middle', '') + bar(cx - bw - 4, z[1], 'k-fill2', z[3]) + bar(cx + 4, z[2], 'k-fill', z[4]);
        });
      }
      /* 4. basic profile, ISO 68-1: fundamental triangle of height H, cut back H/8 at the major diameter and H/4 at the minor */
      const x0 = 46, uu = Math.min(150, (W - x0 - 140) / 1.75), Hh = 0.8660254 * uu, y0 = 58, yM = y0 + Hh / 8, y2 = y0 + Hh / 2, yN = y0 + 0.75 * Hh, yB = y0 + Hh, xe = x0 + 1.75 * uu, pe = threadEdge(x0, xe, yN, yM, uu, x0);
      let tri = ''; for (let k = 0; k < 2; k++) tri += `M${r2(x0 + (k + 0.125) * uu)} ${r2(yB)}L${r2(x0 + (k + 0.625) * uu)} ${y0}${k < 1 ? `L${r2(x0 + (k + 1.125) * uu)} ${r2(yB)}` : ''}`;
      const ref = (y, lab) => `<path class="k-dash" d="M${x0 - 4} ${r2(y)}H${r2(xe + 122)}"/>` + (lab ? SK.txt(x0 - 8, y + 4, lab, 'end') : '');
      const vd = (c, a, b, lab) => SK.dimV(r2(xe + 16 + c * 46), a, b, lab, 1, undefined, null, null, { e: null });
      const gD = `<path class="k-fill" d="M${x0} ${y0 - 40}H${r2(xe)}L${pathOf(pe.slice().reverse())}Z"/><path class="k-fill2" d="M${x0} ${r2(yB + 26)}H${r2(xe)}L${pathOf(pe.slice().reverse())}Z"/>` +
        `<path class="k-dash" d="${tri}"/>` + `<path class="k-thin" d="M${x0} ${y0}H${r2(xe + 122)}M${x0} ${r2(yB)}H${r2(xe + 122)}"/>` + ref(yM, 'D d') + ref(y2, 'D2 d2') + ref(yN, 'D1 d1') +
        SK.txt(x0 + 6, y0 - 26, 'internal', 'start', '') + SK.txt(x0 + 6, yB + 20, 'external', 'start', '') + SK.txt(x0 + 1.125 * uu, y2 + 2, '60°', 'middle', '') +
        SK.dimH(x0 + 0.625 * uu, x0 + 1.625 * uu, y0 - 12, 'P', undefined, null, null, { e: y0 }) +
        SK.dimH(x0 + 0.5625 * uu, x0 + 0.6875 * uu, yM - 9, 'P/8', undefined, null, null, { e: yM, at: 'right' }) + SK.dimH(x0 + uu, x0 + 1.25 * uu, yN + 10, 'P/4', undefined, null, null, { e: yN, at: 'right' }) +
        vd(0, y0, yM, 'H/8') + vd(0, yM, yN, '5H/8') + vd(0, yN, yB, 'H/4') + vd(1, yM, y2, '3H/8') + vd(1, y2, yN, 'H/4') + vd(2, y0, yB, 'H');
      $('#mt-vis', root).innerHTML = `<div class="vstack">${svgWrap(VW, cy + rM + 50, gA, 'External thread on a bar, side view')}${svgWrap(VW, cy + bh + 44, gB, 'Internal thread: a block sectioned through its tapped hole')}` +
        (gC ? svgWrap(W, 252, gC, 'Tolerance zones of the major, pitch and minor diameters') + '<p class="cap">Tolerance zones in micrometres from the basic size, to scale. Orange is the external thread, blue the internal. The gap between them on the pitch diameter is the play in the fit.</p>' : '') +
        svgWrap(W, yB + 34, gD, 'ISO 68-1 basic thread profile') + `<p class="cap">Basic profile, ISO 68-1. H = 0.866 × P is the height of the sharp triangle; both threads are cut back from it.</p></div>`;
      const r = (l, v, u, hl) => `<div class="r${hl ? ' hl' : ''}"><div class="l">${l}</div><div class="v"><span>${v}</span>${u ? `<em>${u}</em>` : ''}</div></div>`;
      const lim = (a, b) => `${f3(a)} to ${f3(b)}`, dl = L.row ? L.row[0] : d, n1 = 2.24 * P * Math.pow(dl, 0.2), n2 = 6.7 * P * Math.pow(dl, 0.2), drill = d - P;
      $('#mt-res', root).innerHTML = `<div class="rlist">${r('Fit, written out', `${name} - ${st.ic}/${st.ec}`, '', 1)}
        <div class="rh">External thread: bolt, bar</div>${r('Tolerance class', st.ec, '')}${ex.ok ? r('Major diameter d', lim(ex.dmin, ex.dmax), 'mm', 1) + r('Pitch diameter d2', lim(ex.d2min, ex.d2max), 'mm', 1) + r('Minor diameter d3', lim(ex.d3min, ex.d3max), 'mm') + r('Allowance es', ex.es, 'µm') + r('Tolerance on d, Td', ex.Td, 'µm') + r('Tolerance on d2, Td2', ex.Td2, 'µm') + r('Root radius, smallest', fmt(0.125 * P, 3), 'mm') : `<div class="msg warn">ISO 965-1 gives no ${st.ec} values for a ${P} mm pitch at this diameter.</div>`}
        <div class="rh">Internal thread: nut, hole</div>${r('Tolerance class', st.ic, '')}${it.ok ? r('Minor diameter D1', lim(it.D1min, it.D1max), 'mm', 1) + r('Pitch diameter D2', lim(it.D2min, it.D2max), 'mm', 1) + r('Major diameter D, smallest', f3(it.Dmin), 'mm') + r('Allowance EI', it.EI, 'µm') + r('Tolerance on D1, TD1', it.TD1, 'µm') + r('Tolerance on D2, TD2', it.TD2, 'µm') : `<div class="msg warn">ISO 965-1 gives no ${st.ic} values for a ${P} mm pitch at this diameter.</div>`}
        ${ex.ok && it.ok ? `<div class="rh">Fit on the pitch diameter</div>${r('Tightest', it.EI - ex.es, 'µm clearance')}${r('Loosest', it.EI + it.TD2 - ex.es + ex.Td2, 'µm clearance')}` : ''}
        <div class="rh">Basic sizes, ISO 724</div>${r('Pitch P', P, 'mm')}${r('Triangle height H', fmt(L.H, 5), 'mm')}${r('Pitch diameter d2 = D2', fmt(L.d2, 6), 'mm')}${r('Minor diameter d1 = D1', fmt(L.d1, 6), 'mm')}${r('External root diameter d3', fmt(L.d3, 6), 'mm')}${r('Thread overlap 5H/8', fmt(0.625 * L.H, 4), 'mm')}${r('External thread depth', fmt(17 / 24 * L.H, 4), 'mm')}${r('Lead angle at d2', fmt(Math.atan(P / (Math.PI * L.d2)) * 180 / Math.PI, 3), '°')}${r('Tensile stress area', fmt(t.As, 4), 'mm²')}
        <div class="rh">Engagement length</div>${r('Normal (N), about', `${fmt(n1, 2)} to ${fmt(n2, 2)}`, 'mm')}${r('Short (S) below, long (L) above', '', '')}
        <div class="rh">Holes</div>${r('Tap drill, d − P', fmt(drill, 4), 'mm', 1)}${it.ok ? r('Tap drill against D1 limits', drill >= it.D1min - 1e-9 && drill <= it.D1max + 1e-9 ? 'inside' : drill < it.D1min ? 'under the smallest' : 'over the largest', '') : ''}${r('Clearance hole, medium', m[3][1], 'mm', 1)}${r('Clearance hole, fine', m[3][0], 'mm')}${r('Clearance hole, coarse', m[3][2], 'mm')}
        <div class="rh">Heads</div>${r('Hex across flats', m[4], 'mm')}${r('Socket cap head diameter', m[5] || 'n/a', m[5] ? 'mm' : '')}${r('Socket cap head height', m[5] ? d : 'n/a', m[5] ? 'mm' : '')}${r('Socket cap hex key', m[6] || 'n/a', m[6] ? 'mm' : '')}</div>
        <details class="note"><summary>Notes and assumptions</summary><p>Limits are the basic size plus the fundamental deviation, less or plus the tolerance, from the ISO 965-1 tables. ISO 965 puts no upper limit on the major diameter of an internal thread and does not tolerance the external minor diameter directly: d3 here runs from the design profile (root radius H/6) down to the deepest root allowed (radius 0.125 × P with the pitch diameter at its smallest).</p><p>Normal engagement length uses the ISO 965-1 formula, 2.24 to 6.7 × P × d^0.2 with d the bottom of the diameter range; the standard's table rounds these. Hex sizes follow ISO 4014 and 4017; older DIN 931 and 933 bolts use 17, 19, 22 and 32 mm for M10, M12, M14 and M22.</p></details>`;
    }
    root.addEventListener('change', e => { if (e.target.id === 'mt-size') { st.d = +e.target.value; st.p = 0; update(); } else if (e.target.id === 'mt-ec') { st.ec = e.target.value; update(); } else if (e.target.id === 'mt-ic') { st.ic = e.target.value; update(); } });
    root.addEventListener('click', e => {
      const b = e.target.closest('#mt-pitch button'), tr = e.target.closest('#mt-rows tr');
      if (b) { st.p = +b.dataset.p; update(); } else if (tr) { st.d = +tr.dataset.k; st.p = 0; update(); $('.calc', root).scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
    update();
    if (window.ResizeObserver) { let w0 = root.clientWidth; new ResizeObserver(() => { const w = root.clientWidth; if (root.isConnected && Math.abs(w - w0) > 8) { w0 = w; update(); } }).observe(root); }
  }
});
