'use strict';
/* Electrical: power electronics and energy systems. */

function dcdcTool(topo, name, desc, def) {
  const boost = topo === 'boost', buck = topo === 'buck';
  tool({
    id: topo, name, cat: 'electrical', sub: 'Power electronics', desc,
    tags: 'dc-dc switching regulator smps converter inductor ripple duty cycle ccm dcm step ' + (buck ? 'down' : boost ? 'up' : 'inverting up down'),
    spec: {
      inputs: [
        { k: 'Vin', label: 'Input voltage', type: 'eng', unit: 'V', val: def[0], pos: true },
        { k: 'Vo', label: topo === 'buck-boost' ? 'Output voltage (magnitude, output is negative)' : 'Output voltage', type: 'eng', unit: 'V', val: def[1], pos: true },
        { k: 'Io', label: 'Load current', type: 'eng', unit: 'A', val: def[2], pos: true },
        { k: 'f', label: 'Switching frequency', type: 'eng', unit: 'Hz', val: '400k', pos: true },
        { k: 'r', label: 'Inductor ripple, % of inductor current', unit: '%', val: 30, pos: true, hint: '20 to 40% is the usual compromise between inductor size and ripple.' },
        { k: 'dV', label: 'Output ripple allowed, peak to peak', type: 'eng', unit: 'V', val: '50m', pos: true },
        { k: 'Vd', label: 'Diode drop (0 for synchronous)', type: 'eng', unit: 'V', val: '0.5', nn: true },
        { k: 'Ls', label: 'Chosen inductor (0 = suggest one)', type: 'eng', unit: 'H', val: '0', nn: true }
      ],
      compute(v) {
        const { Vin, Vo, Io, f, Vd } = v, warn = [];
        if (buck && Vo >= Vin) throw new Error('a buck converter needs the output below the input');
        if (boost && Vo <= Vin) throw new Error('a boost converter needs the output above the input');
        const D = buck ? (Vo + Vd) / (Vin + Vd) : boost ? 1 - Vin / (Vo + Vd) : (Vo + Vd) / (Vin + Vo + Vd);
        const IL = buck ? Io : Io / (1 - D), vOn = buck ? Vin - Vo : Vin;
        const Lmin = vOn * D / (f * (v.r / 100) * IL), L = v.Ls > 0 ? v.Ls : nearE(Lmin, 12, 1);
        const dI = vOn * D / (L * f), Ipk = IL + dI / 2, Ival = IL - dI / 2;
        const Cmin = buck ? dI / (8 * f * v.dV) : Io * D / (f * v.dV), esr = v.dV / (buck ? dI : Ipk);
        const Icrit = buck ? dI / 2 : dI * (1 - D) / 2;
        const Vsw = buck ? Vin + Vd : boost ? Vo + Vd : Vin + Vo + Vd, Vdr = buck ? Vin : boost ? Vo : Vin + Vo;
        const Isw = Math.sqrt(D * (IL * IL + dI * dI / 12)), Idav = buck ? Io * (1 - D) : Io, Ilr = Math.hypot(IL, dI / Math.sqrt(12));
        const Icr = buck ? dI / Math.sqrt(12) : Io * Math.sqrt(D / (1 - D)), Pd = Vd * Idav, Po = Vo * Io;
        if (Ival < 0) warn.push(['warn', `Inductor current reaches zero: at this load the converter runs in discontinuous mode and the figures below (which assume continuous conduction) are approximate. Continuous conduction starts above ${eng(Icrit, 'A')} load.`]);
        if (D > 0.85) warn.push(['warn', `Duty cycle is ${fmt(D * 100, 3)}%. Above about 85% real converters lose regulation and efficiency; consider a different topology or a transformer.`]);
        if (D < 0.08) warn.push(['warn', `Duty cycle is only ${fmt(D * 100, 2)}%. Check the controller's minimum on-time of ${eng(D / f, 's')} at this frequency.`]);
        if (!warn.length) warn.push(['good', `Continuous conduction down to ${eng(Icrit, 'A')} load.`]);
        /* waveform: two periods */
        const T = 1 / f, lo = Math.max(Ival, 0), pts = [[0, lo], [D * T, Ipk], [T, lo], [T + D * T, Ipk], [2 * T, lo]];
        SK.W = 330; SK.xmap = [[40, 22], [44, 26], [150, 102], [180, 118], [290, 196], [300, 204], [400, 262], [404, 266]];
        /* the inductor's box shows the value in use; with nothing chosen it shows the suggested one */
        const lv = eng(L, 'H'), Led = (x, y, an = 'middle') => SK.ed(v, 'Ls', x, y, an, '', lv, lv), sch = buck
          ? SK.term(40, 60) + SK.part('sw', 44, 60, 150, 60) + SK.dot(150, 60) + SK.part('l', 150, 60, 290, 60, 'L') + Led(220, 87) + SK.dot(290, 60) + SK.wire(290, 60, 400, 60) + SK.term(404, 60) +
            SK.part('d', 150, 150, 150, 60, '', eng(Vd, 'V'), v, 'Vd') + SK.part('c', 290, 60, 290, 150, 'Cout') + SK.wire(150, 150, 290, 150) + SK.gnd(220, 150)
          : boost
            ? SK.term(40, 60) + SK.part('l', 44, 60, 180, 60) + Led(112, 87) + SK.dot(180, 60) + SK.part('d', 180, 60, 300, 60, 'D', eng(Vd, 'V'), v, 'Vd') + SK.dot(300, 60) + SK.wire(300, 60, 400, 60) + SK.term(404, 60) +
              SK.part('sw', 180, 60, 180, 150) + SK.part('c', 300, 60, 300, 150, 'Cout') + SK.wire(180, 150, 300, 150) + SK.gnd(240, 150)
            : SK.term(40, 60) + SK.part('sw', 44, 60, 180, 60) + SK.dot(180, 60) + SK.part('d', 300, 60, 180, 60, 'D', eng(Vd, 'V'), v, 'Vd') + SK.dot(300, 60) + SK.wire(300, 60, 400, 60) + SK.term(404, 60) +
              SK.part('l', 180, 60, 180, 150) + Led(207, 110, 'start') + SK.part('c', 300, 60, 300, 150, 'Cout') + SK.wire(180, 150, 300, 150) + SK.gnd(240, 150);
        SK.xmap = null;
        const chip = SK.group(v, 'switching', [['f', 'at'], ['r', 'inductor ripple']], 12, 182, 306, buck ? [64, 66] : boost ? [108, 105] : [72, 66]);
        const live = SK.ed(v, 'Vin', 26, 46, 'middle', 'Vin ') + SK.ed(v, 'Vo', 300, 46, 'middle', buck || boost ? 'Vout ' : '−Vout ') + SK.ed(v, 'dV', (buck ? 196 : 204) + 23, 120, 'start', 'ΔV ') + SK.ed(v, 'Io', 300, 86, 'middle', 'load ') + chip.s;
        return {
          svg: [svgWrap(330, 182 + chip.h, sch + live, name + ' power stage'),
            plotSVG({ series: [{ pts, name: 'Inductor current, A', area: true }, { pts: [[0, IL], [2 * T, IL]], name: 'Average' }], xl: 'Time', xfmt: t => eng(t, 's', 3), ymin: 0, h: 210 })],
          out: [{ l: 'Duty cycle', v: D * 100, u: '%', hl: true }, { l: v.Ls > 0 ? 'Inductor (chosen)' : 'Inductor (suggested, E12)', v: L, eng: 'H', hl: true }, { l: 'Minimum inductance for target ripple', v: Lmin, eng: 'H' },
            { l: 'Output capacitance, minimum', v: Cmin, eng: 'F', hl: true }, { l: 'Output capacitor ESR, maximum', v: esr, eng: 'Ω' },
            { h: 'Inductor' }, { l: 'Average current', v: IL, eng: 'A' }, { l: 'Ripple, peak to peak', v: dI, eng: 'A' }, { l: 'Peak current (saturation rating)', v: Ipk, eng: 'A' }, { l: 'RMS current (thermal rating)', v: Ilr, eng: 'A' },
            { h: 'Switch and diode stress' }, { l: 'Switch voltage', v: Vsw, eng: 'V' }, { l: 'Switch RMS current', v: Isw, eng: 'A' }, { l: 'Diode reverse voltage', v: Vdr, eng: 'V' }, { l: 'Diode average current', v: Idav, eng: 'A' },
            { l: 'Output capacitor RMS current', v: Icr, eng: 'A' },
            { h: 'Power' }, { l: 'Output power', v: Po, eng: 'W' }, { l: 'Diode conduction loss', v: Pd, eng: 'W' }, { l: 'Average input current (ideal)', v: (Po + Pd) / Vin, eng: 'A' }],
          warn, note: 'Ideal switch and inductor. Derate voltage ratings by at least 20% for ringing, and pick an inductor whose saturation current is above the peak current with margin. Use the power stage tool for switch losses.'
        };
      }
    }
  });
}
dcdcTool('buck', 'Buck converter design', 'Step-down converter: duty cycle, inductor, output capacitor, ripple and component stresses, with the inductor current waveform.', ['24', '5', '3']);
dcdcTool('boost', 'Boost converter design', 'Step-up converter: duty cycle, inductor, output capacitor, ripple and component stresses, with the inductor current waveform.', ['12', '24', '1']);
dcdcTool('buck-boost', 'Buck-boost converter design', 'Inverting buck-boost: output above or below the input magnitude. Duty cycle, inductor, capacitor and stresses.', ['12', '12', '1']);

tool({
  id: 'power-stage', name: 'Power stage losses and thermal', cat: 'electrical', sub: 'Power electronics',
  desc: 'MOSFET half-bridge leg: conduction, switching, dead-time and gate losses, junction temperatures, heatsink needed and bootstrap capacitor.',
  tags: 'mosfet half bridge switching loss conduction rds(on) gate drive dead time thermal junction heatsink bootstrap inverter motor drive synchronous buck',
  spec: {
    inputs: [
      { k: 'V', label: 'Bus voltage', type: 'eng', unit: 'V', val: '48', pos: true },
      { k: 'I', label: 'Load current through the leg', type: 'eng', unit: 'A', val: '10', pos: true },
      { k: 'D', label: 'High-side duty cycle', unit: '%', val: 50, pos: true },
      { k: 'f', label: 'Switching frequency', type: 'eng', unit: 'Hz', val: '20k', pos: true },
      { k: 'Rds', label: 'Rds(on) at operating temperature', type: 'eng', unit: 'Ω', val: '12m', pos: true, hint: 'Typically 1.5 to 2 times the 25 °C datasheet value.' },
      { k: 'Qsw', label: 'Gate switching charge (Qgd + Qgs2)', type: 'eng', unit: 'C', val: '12n', pos: true },
      { k: 'Ig', label: 'Gate drive current during switching', type: 'eng', unit: 'A', val: '1', pos: true },
      { k: 'Qg', label: 'Total gate charge', type: 'eng', unit: 'C', val: '40n', pos: true },
      { k: 'Vg', label: 'Gate drive voltage', type: 'eng', unit: 'V', val: '10', pos: true },
      { k: 'Vsd', label: 'Body diode drop', type: 'eng', unit: 'V', val: '0.9', nn: true },
      { k: 'td', label: 'Dead time per edge', type: 'eng', unit: 's', val: '100n', nn: true },
      { k: 'Qrr', label: 'Reverse recovery charge', type: 'eng', unit: 'C', val: '60n', nn: true },
      { k: 'Rjc', label: 'Thermal resistance, junction to case', unit: '°C/W', val: 1.2, pos: true },
      { k: 'Rca', label: 'Thermal resistance, case to ambient', unit: '°C/W', val: 15, pos: true, hint: 'Heatsink plus interface, per MOSFET.' },
      { k: 'Ta', label: 'Ambient temperature', unit: '°C', val: 40 },
      { k: 'Tj', label: 'Junction limit', unit: '°C', val: 125 }
    ],
    compute(v) {
      const D = v.D / 100; if (D > 1) throw new Error('duty cycle cannot exceed 100%');
      const tsw = v.Qsw / v.Ig, I2 = v.I * v.I;
      const hsC = I2 * v.Rds * D, lsC = I2 * v.Rds * (1 - D), sw = v.V * v.I * tsw * v.f, rr = v.Qrr * v.V * v.f, dt = v.Vsd * v.I * 2 * v.td * v.f, gate = 2 * v.Qg * v.Vg * v.f;
      const Phs = hsC + sw + rr, Pls = lsC + dt, tot = Phs + Pls + gate, Rth = v.Rjc + v.Rca;
      const Ths = v.Ta + Phs * Rth, Tls = v.Ta + Pls * Rth, Pout = v.V * D * v.I, worst = Math.max(Phs, Pls), RcaMax = (v.Tj - v.Ta) / worst - v.Rjc;
      const items = [['High-side conduction', hsC], ['High-side switching', sw], ['Reverse recovery', rr], ['Low-side conduction', lsC], ['Dead-time diode', dt], ['Gate drive', gate]].filter(x => x[1] > 0);
      const mx = Math.max(...items.map(x => x[1]));
      const W = DW(520), bw = W - 222; SK.W = W;
      let g = ''; items.forEach((it, i) => { const y = 8 + i * 24, w = Math.max(2, it[1] / mx * bw); g += SK.txt(150, y + 13, it[0], 'end') + `<rect class="${i < 3 ? 'k-fill2' : 'k-fill'}" x="156" y="${y}" width="${r2(w)}" height="16"/>` + SK.txt(162 + w, y + 13, eng(it[1], 'W', 3), 'start', 'k-t k-v'); });
      /* thermal path of the high-side FET: junction, case, ambient, with the two thermal resistances between them */
      const y0 = 26 + items.length * 24, ty = y0 + 50, xj = 44, xc = W / 2, xa = W - 44;
      const node = (x, lab) => `<circle class="k-solid" cx="${x}" cy="${ty}" r="5"/>` + SK.txt(x, ty + 22, lab);
      g += SK.txt(14, y0 + 6, 'Thermal path, high-side FET', 'start', '') + node(xj, 'Junction') + SK.txt(xj, ty + 38, fmt(Ths, 3) + ' °C', 'middle', 'k-t k-v') + SK.part('r', xj + 5, ty, xc - 5, ty) + SK.ed(v, 'Rjc', (xj + xc) / 2, ty - 16) +
        node(xc, 'Case') + SK.txt(xc, ty + 38, fmt(v.Ta + Phs * v.Rca, 3) + ' °C', 'middle', 'k-t k-v') + SK.part('r', xc + 5, ty, xa - 5, ty) + SK.ed(v, 'Rca', (xc + xa) / 2, ty - 16) + node(xa, 'Ambient') + SK.ed(v, 'Ta', xa, ty + 42);
      g += SK.ed(v, 'Tj', xj, ty + 62, 'middle', 'max ');
      const c1 = SK.group(v, 'bridge', [['V', 'bus'], ['I', 'load'], ['D', 'duty'], ['f', 'at']], 12, ty + 78, W - 24);
      const c2 = SK.group(v, 'each FET', [['Rds', 'Rds(on)'], ['Qsw', 'Qsw'], ['Qg', 'Qg'], ['Vsd', 'body diode'], ['Qrr', 'Qrr']], 12, ty + 78 + c1.h + 4, W - 24);
      const c3 = SK.group(v, 'gate driver', [['Vg', 'drive'], ['Ig', 'peak'], ['td', 'dead time']], 12, ty + 78 + c1.h + c2.h + 8, W - 24);
      const chip = { h: 18 + c1.h + c2.h + c3.h + 8 }; g += c1.s + c2.s + c3.s;
      const warn = [];
      if (Math.max(Ths, Tls) > v.Tj) warn.push(['bad', `Junction temperature exceeds the ${fmt(v.Tj)} °C limit. ${RcaMax > 0 ? 'Case-to-ambient resistance must be ' + fmt(RcaMax, 3) + ' °C/W or lower.' : 'No heatsink can fix this: reduce losses with a lower Rds(on), faster gate drive or lower frequency.'}`]);
      else warn.push(['good', `Junctions stay ${fmt(v.Tj - Math.max(Ths, Tls), 3)} °C below the limit.`]);
      if (2 * (tsw + v.td) * v.f > 0.1) warn.push(['warn', 'Switching edges and dead time take more than 10% of the period. Expect duty-cycle distortion; lower the frequency or drive the gate harder.']);
      return {
        svg: svgWrap(W, ty + 60 + chip.h, g, 'Loss breakdown, thermal path and operating point'),
        out: [{ l: 'Total loss in the leg', v: tot, eng: 'W', hl: true }, { l: 'Stage efficiency', v: Pout / (Pout + tot) * 100, u: '%', hl: true }, { l: 'Power delivered', v: Pout, eng: 'W' },
          { h: 'High-side MOSFET' }, { l: 'Conduction', v: hsC, eng: 'W' }, { l: 'Switching', v: sw, eng: 'W' }, { l: 'Reverse recovery', v: rr, eng: 'W' }, { l: 'Total', v: Phs, eng: 'W' }, { l: 'Junction temperature', v: Ths, u: '°C', hl: true },
          { h: 'Low-side MOSFET' }, { l: 'Conduction', v: lsC, eng: 'W' }, { l: 'Dead-time diode', v: dt, eng: 'W' }, { l: 'Total', v: Pls, eng: 'W' }, { l: 'Junction temperature', v: Tls, u: '°C', hl: true },
          { h: 'Gate drive and heatsink' }, { l: 'Switching edge time', v: tsw, eng: 's' }, { l: 'Gate driver power, both FETs', v: gate, eng: 'W' }, { l: 'Average gate current per FET', v: v.Qg * v.f, eng: 'A' },
          { l: 'Bootstrap capacitor, minimum', v: 10 * v.Qg / v.Vg * 10, eng: 'F' }, { l: 'Case-to-ambient resistance allowed', v: RcaMax, u: '°C/W' }],
        warn, note: 'Hard-switched leg with inductive load: the high side takes the switching loss, V · I · t(edge) · f, and the low side conducts through its body diode during dead time. Bootstrap figure keeps droop to about 1% of drive voltage per cycle.'
      };
    }
  }
});

tool({
  id: 'solar', name: 'Solar system design', cat: 'electrical', sub: 'Energy systems',
  desc: 'Size an off-grid system from daily energy use: panels, string layout against the controller voltage limit, battery bank, charge controller and inverter.',
  tags: 'pv photovoltaic panel array battery bank mppt charge controller inverter off grid string sizing peak sun hours',
  spec: {
    inputs: [
      { k: 'E', label: 'Daily energy use', type: 'eng', unit: 'Wh', val: '4k', pos: true },
      { k: 'Pk', label: 'Peak load', type: 'eng', unit: 'W', val: '2k', pos: true },
      { k: 'psh', label: 'Peak sun hours (worst month)', unit: 'h', val: 4, pos: true, hint: 'Daily solar energy in kWh/m² on the panel plane.' },
      { k: 'der', label: 'System efficiency', unit: '%', val: 75, pos: true, hint: 'Covers temperature, dirt, wiring, controller and battery losses.' },
      { k: 'days', label: 'Days of autonomy', val: 2, pos: true },
      { k: 'Vb', label: 'Battery voltage', type: 'seg', val: '48', opts: [['12', '12 V'], ['24', '24 V'], ['48', '48 V']] },
      { k: 'dod', label: 'Usable depth of discharge', unit: '%', val: 80, pos: true, hint: 'About 80 to 90% for lithium iron phosphate, 50% for lead-acid.' },
      { k: 'Wp', label: 'Panel rated power', type: 'eng', unit: 'W', val: '440', pos: true },
      { k: 'Voc', label: 'Panel open-circuit voltage', type: 'eng', unit: 'V', val: '39', pos: true },
      { k: 'Isc', label: 'Panel short-circuit current', type: 'eng', unit: 'A', val: '14', pos: true },
      { k: 'tc', label: 'Voc temperature coefficient', unit: '%/°C', val: -0.26 },
      { k: 'Tmin', label: 'Coldest cell temperature', unit: '°C', val: 0 },
      { k: 'Vmax', label: 'Controller maximum PV voltage', type: 'eng', unit: 'V', val: '150', pos: true }
    ],
    compute(v) {
      const Vb = +v.Vb, der = v.der / 100, need = v.E / (v.psh * der), N = Math.ceil(need / v.Wp - 1e-9);
      const VocC = v.Voc * (1 + v.tc / 100 * (v.Tmin - 25)), sMax = Math.floor(v.Vmax / VocC);
      if (sMax < 1) throw new Error('one panel already exceeds the controller voltage limit when cold');
      let s = Math.min(sMax, N); while (s > 1 && N % s) s--;            /* prefer a layout that uses exactly N panels */
      if (s === 1 && sMax > 1 && N > sMax) s = sMax;
      const p = Math.ceil(N / s), tot = s * p, arr = tot * v.Wp, prod = arr * v.psh * der;
      const batWh = v.E * v.days / (v.dod / 100), batAh = batWh / Vb, Icc = arr / Vb, Ibat = v.Pk / (Vb * 0.92);
      const warn = [];
      if (tot > N) warn.push(['', `${N} panels would cover the load, but equal strings need ${tot} (${s} in series × ${p} in parallel).`]);
      if (Ibat > 150) warn.push(['warn', `Peak battery current is ${eng(Ibat, 'A', 3)}. A higher battery voltage would bring cable size and losses down.`]);
      if (s * VocC > 0.95 * v.Vmax) warn.push(['warn', `Cold string voltage is within 5% of the controller limit. Exceeding it damages the controller, so confirm the coldest temperature for the site.`]);
      /* block diagram */
      const W = DW(520), cols = Math.min(p, 6), nr = Math.min(s, 5), gx = 14 + cols * 17 + 12; SK.W = W; let g = '';
      for (let j = 0; j < cols; j++) for (let i = 0; i < nr; i++) g += `<rect class="k-fill" x="${14 + j * 17}" y="${46 + i * 21}" width="14" height="18"/>`;
      const c1 = SK.chips(v, [['Wp', 'panel'], ['Voc', 'Voc'], ['Isc', 'Isc'], ['tc', 'tc'], ['Tmin', 'coldest'], ['psh', 'sun'], ['der', 'eff.']], gx, 42, W - gx - 10);
      const yb = 46 + Math.max(nr * 21, c1.h) + 26, bwd = Math.min(104, (W - 28 - 32) / 3), gap = (W - 28 - 3 * bwd) / 2;
      const box = (i, t1, t2) => { const x = 14 + i * (bwd + gap); return `<rect class="k-solid" x="${r2(x)}" y="${yb}" width="${r2(bwd)}" height="52" rx="3"/>` + SK.txt(x + bwd / 2, yb + 21, t1, 'middle', '') + SK.txt(x + bwd / 2, yb + 40, t2, 'middle', 'k-t k-v') + (i ? SK.arrow(x - gap + 2, yb + 26, x - 2, yb + 26, 'k-w') : ''); };
      const bxc = i => 14 + i * (bwd + gap) + bwd / 2;
      const c2 = { s: SK.ed(v, 'Vmax', bxc(0), yb + 74, 'middle', '≤ ') + SK.ed(v, 'days', bxc(1), yb + 74, 'middle', 'days ') + SK.ed(v, 'dod', bxc(1), yb + 99, 'middle', 'use ') + SK.ed(v, 'Pk', bxc(2), yb + 74, 'middle', 'peak '), h: 50 };
      const by = yb + 60 + c2.h + 14, sc = (W - 232) / Math.max(prod, v.E);
      g += SK.txt(14, 16, `${s} in series × ${p} parallel`, 'start') + SK.txt(14, 33, eng(arr, 'W', 3) + ' array', 'start', 'k-t k-v') + c1.s +
        SK.arrow(14 + bwd / 2, yb - 22, 14 + bwd / 2, yb - 3, 'k-w') + box(0, 'Controller', '≥ ' + eng(Icc * 1.25, 'A', 2)) + box(1, 'Battery ' + Vb + ' V', eng(batAh, 'Ah', 3)) + box(2, 'Inverter', '≥ ' + eng(v.Pk * 1.25, 'W', 2)) + c2.s +
        SK.txt(126, by + 13, 'Daily production', 'end') + `<rect class="k-fill2" x="132" y="${by}" width="${r2(prod * sc)}" height="16"/>` + SK.txt(138 + prod * sc, by + 13, eng(prod, 'Wh', 3), 'start', 'k-t k-v') +
        SK.txt(126, by + 39, 'Daily use', 'end') + `<rect class="k-fill" x="132" y="${by + 26}" width="${r2(v.E * sc)}" height="16"/>` + SK.ed(v, 'E', 144 + v.E * sc, by + 40, 'start');
      return {
        svg: svgWrap(W, by + 54, g, 'Solar system block diagram and daily energy balance'),
        out: [{ h: 'Array' }, { l: 'Panels needed', v: N, hl: true }, { l: 'Layout', t: `${s} in series × ${p} in parallel` }, { l: 'Array power installed', v: arr, eng: 'W' },
          { l: 'Daily production, worst month', v: prod, eng: 'Wh' }, { l: 'Margin over daily use', v: (prod / v.E - 1) * 100, u: '%' },
          { h: 'String voltage' }, { l: 'Panel Voc when cold', v: VocC, eng: 'V' }, { l: 'Maximum panels per string', v: sMax }, { l: 'String Voc when cold', v: s * VocC, eng: 'V', hl: true }, { l: 'Array short-circuit current × 1.25', v: p * v.Isc * 1.25, eng: 'A' },
          { h: 'Battery, controller and inverter' }, { l: 'Battery capacity', v: batAh, eng: 'Ah', hl: true }, { l: 'Battery energy', v: batWh, eng: 'Wh' }, { l: 'Charge controller current, minimum', v: Icc * 1.25, eng: 'A', hl: true },
          { l: 'Inverter continuous rating, minimum', v: v.Pk * 1.25, eng: 'W', hl: true }, { l: 'Battery current at peak load', v: Ibat, eng: 'A' }],
        warn, note: 'First-pass sizing. Array = daily use ÷ (peak sun hours × efficiency); battery = daily use × autonomy ÷ depth of discharge. Controller and inverter figures include a 25% margin, and peak battery current assumes 92% inverter efficiency. Cable, fusing and earthing must follow the wiring rules where the system is installed.'
      };
    }
  }
});
