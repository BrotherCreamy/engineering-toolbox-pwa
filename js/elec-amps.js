'use strict';
/* Electrical: amplifiers, instrumentation and signal conditioning. */

/* shared schematic pieces: op-amp at (250,95), output to the right, optional feedback resistor over the top */
/* Schematics are written on a 480-wide layout and squeezed to 330 by this map, so they fit a phone at true size. */
const AMP_MAP = [[40, 22], [44, 26], [170, 140], [250, 192], [310, 252], [340, 278], [400, 306], [404, 310]];
const AMP_W = 330;
const ampOut = () => SK.wire(310, 95, 400, 95) + SK.term(404, 95, 'Vout', 'middle');
const ampTopFb = (name, val, v, k) => SK.dot(200, 80) + SK.wire(200, 80, 200, 30) + SK.part('r', 200, 30, 340, 30, name, val, v, k) + SK.wire(340, 30, 340, 95) + SK.dot(340, 95);
const ampPlusGnd = () => SK.wire(250, 110, 232, 110, 232, 140) + SK.gnd(232, 140);

tool({
  id: 'opamp', name: 'Op-amp design', cat: 'electrical', sub: 'Amplifiers and signal conditioning',
  desc: 'Inverting, non-inverting, differential and summing stages: resistor values in E96, real gain, bandwidth, slew and clipping checks.',
  tags: 'operational amplifier gain inverting non-inverting differential summing bandwidth gbw slew rate closed loop',
  spec: {
    inputs: [
      { k: 'cfg', label: 'Configuration', type: 'select', val: 'inv', opts: [['inv', 'Inverting'], ['non', 'Non-inverting'], ['diff', 'Differential'], ['sum', 'Summing, two inputs']] },
      { k: 'G', label: 'Gain magnitude', val: 10, pos: true },
      { k: 'R1', label: 'Input resistor R1', type: 'eng', unit: 'Ω', val: '10k', pos: true },
      { k: 'V1', label: 'Input V1 (peak)', type: 'eng', unit: 'V', val: '0.2' },
      { k: 'V2', label: 'Input V2 (peak)', type: 'eng', unit: 'V', val: '0.5', show: v => v.cfg === 'diff' || v.cfg === 'sum' },
      { k: 'f', label: 'Signal frequency', type: 'eng', unit: 'Hz', val: '1k', pos: true },
      { k: 'Vs', label: 'Supply rails, ±', type: 'eng', unit: 'V', val: '12', pos: true },
      { k: 'hr', label: 'Output headroom from each rail', type: 'eng', unit: 'V', val: '1.5', nn: true },
      { k: 'gbw', label: 'Gain-bandwidth product', type: 'eng', unit: 'Hz', val: '1M', pos: true },
      { k: 'sr', label: 'Slew rate', unit: 'V/µs', val: 0.5, pos: true }
    ],
    compute(v) {
      const { cfg, G, R1, V1, V2 } = v, warn = [];
      if (cfg === 'non' && G < 1) throw new Error('a non-inverting stage cannot have gain below 1');
      const RfI = cfg === 'non' ? (G - 1) * R1 : G * R1, Rf = RfI > 0 ? nearE(RfI, 96) : 0, k = Rf / R1;
      let gain, ng, vo, zin, eq, g, hh = 150;
      SK.W = AMP_W; SK.xmap = AMP_MAP;
      const rv = eng(R1, 'Ω'), fv = eng(Rf, 'Ω'), vIn = (k, y) => SK.term(40, y) + SK.ed(v, k, 40, y - 12, 'middle', k + ' ') + (k === 'V1' ? SK.ed(v, 'f', 40, y - 38, 'middle', 'f ') : ''),
        gFb = () => SK.dot(200, 80) + SK.wire(200, 80, 200, 30) + SK.part('r', 200, 30, 340, 30, 'Rf ' + fv) + SK.wire(340, 30, 340, 95) + SK.dot(340, 95) + SK.ed(v, 'G', 270, 55, 'middle', 'gain '), rIn = y => SK.part('r', 44, y, 170, y) + SK.ed(v, 'R1', 107, y + 27, 'middle', 'R1 ');
      if (cfg === 'inv') {
        gain = -k; ng = 1 + k; vo = gain * V1; zin = eng(R1, 'Ω'); eq = 'Vout = −(Rf / R1) · V1';
        g = vIn('V1', 80) + rIn(80) + SK.wire(170, 80, 250, 80) + gFb() + SK.opamp(250, 95, false) + ampPlusGnd() + ampOut();
      } else if (cfg === 'non') {
        gain = 1 + k; ng = gain; vo = gain * V1; zin = 'Very high (op-amp input)'; eq = 'Vout = (1 + Rf / R1) · V1';
        g = vIn('V1', 80) + SK.wire(44, 80, 250, 80) + SK.opamp(250, 95, true) + SK.wire(250, 110, 236, 110, 236, 160) + SK.dot(236, 160) +
          SK.part('r', 236, 160, 340, 160, 'Rf ' + fv) + SK.ed(v, 'G', 288, 186, 'middle', 'gain ') + SK.wire(340, 160, 340, 95) + SK.dot(340, 95) + SK.part('r', 236, 160, 236, 240, 'R1', rv, v, 'R1', { left: true }) + SK.gnd(236, 240) + ampOut(); hh = 262;
      } else if (cfg === 'diff') {
        gain = k; ng = 1 + k; vo = k * (V2 - V1); zin = `${eng(R1, 'Ω')} on V1, ${eng(R1 + Rf, 'Ω')} on V2`; eq = 'Vout = (Rf / R1) · (V2 − V1)';
        g = vIn('V1', 80) + rIn(80) + SK.wire(170, 80, 250, 80) + gFb() + SK.opamp(250, 95, false) +
          vIn('V2', 144) + rIn(144) + SK.wire(170, 144, 232, 144, 232, 110, 250, 110) + SK.dot(232, 144) + SK.part('r', 232, 144, 232, 214, 'Rf', fv) + SK.gnd(232, 214) + ampOut(); hh = 236;
      } else {
        gain = -k; ng = 1 + 2 * k; vo = -k * (V1 + V2); zin = eng(R1, 'Ω') + ' each input'; eq = 'Vout = −(Rf / R1) · (V1 + V2)';
        g = vIn('V1', 55) + rIn(55) + SK.wire(170, 55, 200, 55) + SK.dot(200, 55) + vIn('V2', 122) + rIn(122) +
          SK.wire(170, 122, 200, 122, 200, 80, 250, 80) + gFb() + SK.opamp(250, 95, false) + ampPlusGnd() + ampOut(); hh = 166;
      }
      SK.xmap = null;
      /* the op-amp's own figures hang off the triangle: above it where the feedback runs below, otherwise below it */
      const oa = [['gbw', 'GBW'], ['sr', 'slew'], ['Vs', 'rails ±'], ['hr', 'headroom']], top = cfg === 'non', gh0 = SK.group(v, 'op-amp', oa, 12, 0, AMP_W - 24).h;
      const chip = top ? SK.group(v, 'op-amp', oa, 12, 2, AMP_W - 24, [222, 78 + gh0 + 6]) : SK.group(v, 'op-amp', oa, 12, hh + 4, AMP_W - 24, [246, 99]);
      if (top) { g = `<g transform="translate(0 ${gh0 + 6})">${g}</g>`; hh += 6; } else chip.h += 4;
      const bw = v.gbw / ng, roll = 1 / Math.hypot(1, v.f / bw), vpk = Math.abs(vo), srNeed = 2 * Math.PI * v.f * vpk / 1e6, fpb = vpk > 0 ? v.sr * 1e6 / (2 * Math.PI * vpk) : Infinity;
      const lim = v.Vs - v.hr;
      if (vpk > lim) warn.push(['bad', `Output would need ${eng(vpk, 'V')} but can only swing to about ±${eng(lim, 'V')}. It will clip: reduce gain or raise the rails.`]);
      if (srNeed > v.sr) warn.push(['bad', `The signal needs ${fmt(srNeed, 3)} V/µs but the op-amp slews at ${fmt(v.sr, 3)} V/µs, so the output will distort into a triangle.`]);
      if (roll < 0.99) warn.push(['warn', `At ${eng(v.f, 'Hz')} the closed-loop gain has already dropped ${fmt((1 - roll) * 100, 2)}% because of the gain-bandwidth limit.`]);
      if (!warn.length) warn.push(['good', 'No clipping, slew or bandwidth problems at this signal level and frequency.']);
      return {
        svg: svgWrap(AMP_W, hh + chip.h, g + chip.s, 'Op-amp stage schematic'), cap: eq,
        out: [{ l: 'Rf, nearest E96', v: Rf, eng: 'Ω', hl: true }, { l: 'Rf ideal', v: RfI, eng: 'Ω' }, { l: 'Actual gain', v: gain, u: 'V/V', hl: true }, { l: 'Actual gain', v: dB(Math.abs(gain)), u: 'dB' },
          { l: 'Gain error vs target', v: (Math.abs(gain) - G) / G * 100, u: '%' }, { l: 'Output (peak)', v: vo, eng: 'V' }, { l: 'Input impedance', t: zin },
          { h: 'Dynamic limits' }, { l: 'Closed-loop bandwidth (−3 dB)', v: bw, eng: 'Hz' }, { l: 'Noise gain', v: ng }, { l: 'Full-power bandwidth', v: fpb, eng: 'Hz' }, { l: 'Slew rate needed', v: srNeed, u: 'V/µs' }],
        warn, note: cfg === 'diff' ? 'Common-mode rejection of this stage depends entirely on resistor matching: 1% parts give roughly 40 dB at low gain, 0.1% roughly 60 dB.' : ''
      };
    }
  }
});

tool({
  id: 'inamp', name: 'Instrumentation amp design', cat: 'electrical', sub: 'Amplifiers and signal conditioning',
  desc: 'Three op-amp instrumentation amplifier or a single-resistor IC: gain resistor, CMRR from resistor tolerance, and internal headroom check.',
  tags: 'instrumentation amplifier in-amp ina gain resistor rg cmrr common mode bridge sensor differential',
  spec: {
    inputs: [
      { k: 'mode', label: 'Build', type: 'seg', val: 'd', opts: [['d', 'Three op-amps'], ['ic', 'IC with gain resistor']] },
      { k: 'G', label: 'Target gain', val: 100, pos: true },
      { k: 'R1', label: 'Input-stage feedback R1', type: 'eng', unit: 'Ω', val: '24k9', pos: true, show: v => v.mode === 'd' },
      { k: 'R2', label: 'Difference-stage input R2', type: 'eng', unit: 'Ω', val: '10k', pos: true, show: v => v.mode === 'd' },
      { k: 'Gd', label: 'Difference-stage gain R3 / R2', val: 1, pos: true, show: v => v.mode === 'd' },
      { k: 'tol', label: 'Difference-stage resistor tolerance', unit: '%', val: 0.1, pos: true, show: v => v.mode === 'd' },
      { k: 'K', label: 'IC gain constant K', type: 'eng', unit: 'Ω', val: '50k', pos: true, show: v => v.mode === 'ic', hint: 'From the datasheet gain equation G = 1 + K / Rg.' },
      { k: 'Vd', label: 'Differential input (peak)', type: 'eng', unit: 'V', val: '20m' },
      { k: 'Vcm', label: 'Common-mode input', type: 'eng', unit: 'V', val: '2.5' },
      { k: 'Vs', label: 'Supply rails, ±', type: 'eng', unit: 'V', val: '12', pos: true, show: v => v.mode === 'd' },
      { k: 'hr', label: 'Output headroom from each rail', type: 'eng', unit: 'V', val: '1.5', nn: true, show: v => v.mode === 'd' }
    ],
    compute(v) {
      const warn = [], out = [];
      if (v.mode === 'ic') {
        if (v.G <= 1) throw new Error('gain must be above 1 to need a gain resistor');
        const Ri = v.K / (v.G - 1), Rg = nearE(Ri, 96), G = 1 + v.K / Rg;
        SK.W = AMP_W;
        /* the differential input is dimensioned between the two input pins, the common-mode level sits under them,
           and the target gain and gain constant are written inside the IC */
        const chip = { h: 0 };
        const g = SK.term(22, 50, 'IN+', 'middle') + SK.wire(26, 50, 160, 50) + SK.term(22, 150) + SK.wire(26, 150, 160, 150) + `<path class="k-b" d="M160 20V180L290 100Z"/>` +
          SK._dim(9, 56, 9, 144, null, null) + SK.txt(20, 85, 'Vdiff', 'start') + SK.ed(v, 'Vd', 20, 105, 'start') + SK.txt(8, 168, 'IN−', 'start', 'k-t k-v') + SK.ed(v, 'Vcm', 44, 173, 'start', 'Vcm ') +
          SK.part('r', 96, 75, 96, 125) + SK.wire(96, 75, 160, 75) + SK.wire(96, 125, 160, 125) + SK.txt(110, 96, 'Rg', 'start') + SK.txt(110, 111, eng(Rg, 'Ω'), 'start', 'k-t k-v') +
          SK.ed(v, 'G', 206, 84, 'middle', 'gain ') + SK.txt(206, 105, '= ' + fmt(G, 4), 'middle') + SK.ed(v, 'K', 206, 126, 'middle', 'K ') + SK.wire(290, 100, 308, 100) + SK.term(312, 100, 'Vout', 'middle');
        return {
          svg: svgWrap(AMP_W, 192, g, 'Instrumentation amplifier IC with gain resistor'), cap: 'G = 1 + K / Rg',
          out: [{ l: 'Rg, nearest E96', v: Rg, eng: 'Ω', hl: true }, { l: 'Rg ideal', v: Ri, eng: 'Ω' }, { l: 'Actual gain', v: G, u: 'V/V', hl: true }, { l: 'Gain error vs target', v: (G - v.G) / v.G * 100, u: '%' }, { l: 'Output (peak)', v: G * v.Vd, eng: 'V' }],
          note: 'Rg sets the gain directly, so its tolerance and temperature drift go straight into gain error. Check the datasheet for the input common-mode range at this gain and output swing.'
        };
      }
      const G1t = v.G / v.Gd;
      if (G1t <= 1) throw new Error('target gain must be larger than the difference-stage gain');
      const Ri = 2 * v.R1 / (G1t - 1), Rg = nearE(Ri, 96), G1 = 1 + 2 * v.R1 / Rg, R3 = nearE(v.R2 * v.Gd, 96), Gd = R3 / v.R2, G = G1 * Gd;
      const cm = (1 + Gd) / (4 * v.tol / 100), lim = v.Vs - v.hr;
      const va = v.Vcm + G1 * v.Vd / 2, vb = v.Vcm - G1 * v.Vd / 2, vmax = Math.max(Math.abs(va), Math.abs(vb)), vo = G * v.Vd;
      if (vmax > lim) warn.push(['bad', `The input-stage outputs reach ${eng(vmax, 'V')}, beyond the ±${eng(lim, 'V')} swing. The first stage saturates even though the final output looks in range: lower the common-mode voltage or move gain into the difference stage.`]);
      if (Math.abs(vo) > lim) warn.push(['bad', `The output would need ${eng(Math.abs(vo), 'V')} but can only swing to about ±${eng(lim, 'V')}.`]);
      if (!warn.length) warn.push(['good', 'All three op-amp outputs stay inside their swing at this input.']);
      const r1 = eng(v.R1, 'Ω'), r2 = eng(v.R2, 'Ω'), r3 = eng(R3, 'Ω');
      SK.W = AMP_W; SK.xmap = [[40, 14], [44, 18], [100, 58], [120, 72], [180, 132], [200, 146], [210, 150], [300, 206], [330, 228], [390, 288], [410, 298], [450, 312], [454, 316]];
      let g = SK.term(40, 35, 'IN+', 'middle') + SK.wire(44, 35, 120, 35) + SK.opamp(120, 50, true) + SK.term(40, 225, 'IN−', 'middle') + SK.wire(44, 225, 120, 225) + SK.opamp(120, 210, false) +
        SK.wire(120, 65, 100, 65, 100, 100) + SK.dot(100, 100) + SK.part('r', 100, 100, 200, 100, 'R1', r1, v, 'R1') + SK.wire(200, 100, 200, 50) + SK.dot(200, 50) + SK.wire(180, 50, 210, 50) +
        SK.part('r', 100, 100, 100, 160, '', '') + SK.ed(v, 'G', 82, 110, 'end', 'G ') + SK.txt(84, 131, 'Rg', 'end') + SK.txt(84, 146, eng(Rg, 'Ω'), 'end', 'k-t k-v') +
        SK.wire(120, 195, 100, 195, 100, 160) + SK.dot(100, 160) + SK.part('r', 100, 160, 200, 160, 'R1') + SK.wire(200, 160, 200, 210) + SK.dot(200, 210) + SK.wire(180, 210, 210, 210) +
        SK.part('r', 210, 50, 300, 50, 'R2', r2, v, 'R2') + SK.dot(300, 50) + SK.wire(300, 50, 300, 115, 330, 115) + SK.part('r', 300, 50, 410, 50, 'R3 ' + r3) + SK.ed(v, 'Gd', 355, 77, 'middle', 'R3/R2 ') + SK.wire(410, 50, 410, 130) + SK.dot(410, 130) +
        SK.part('r', 210, 210, 300, 210, 'R2', r2) + SK.dot(300, 210) + SK.wire(300, 210, 300, 145, 330, 145) + SK.part('r', 300, 210, 400, 210, 'R3', r3) + SK.ed(v, 'tol', 350, 250, 'middle', '± ') + SK.gnd(400, 210) +
        SK.opamp(330, 130, false) + SK.wire(390, 130, 450, 130) + SK.term(454, 130, 'Vout', 'middle');
      SK.xmap = null;
      const c1 = SK.group(v, 'inputs', [['Vd', 'Vdiff'], ['Vcm', 'Vcm']], 12, 262, AMP_W - 24, [14, 229]), c2 = SK.group(v, 'op-amps', [['Vs', 'rails ±'], ['hr', 'headroom']], 12, 262 + c1.h + 2, AMP_W - 24);
      const chip = { h: c1.h + c2.h + 18 }; g += c1.s + c2.s;
      out.push({ l: 'Rg, nearest E96', v: Rg, eng: 'Ω', hl: true }, { l: 'Rg ideal', v: Ri, eng: 'Ω' }, { l: 'R3, nearest E96', v: R3, eng: 'Ω' }, { l: 'Actual gain', v: G, u: 'V/V', hl: true },
        { l: 'Gain error vs target', v: (G - v.G) / v.G * 100, u: '%' }, { l: 'Input-stage gain', v: G1 }, { l: 'Output (peak)', v: vo, eng: 'V' },
        { h: 'Common-mode rejection, worst case' }, { l: 'Difference stage alone', v: dB(cm), u: 'dB' }, { l: 'Whole amplifier', v: dB(cm * G1), u: 'dB', hl: true },
        { l: 'Output error from common mode', v: v.Vcm * Gd / cm, eng: 'V' },
        { h: 'Internal nodes' }, { l: 'Upper input-stage output', v: va, eng: 'V' }, { l: 'Lower input-stage output', v: vb, eng: 'V' });
      return { svg: svgWrap(AMP_W, 246 + chip.h, g, 'Three op-amp instrumentation amplifier'), cap: 'G = (1 + 2·R1 / Rg) · (R3 / R2)', out, warn,
        note: 'Worst-case CMRR assumes all four difference-stage resistors sit at opposite tolerance limits: CMRR ≈ (1 + R3/R2) / (4 · tolerance), multiplied by the input-stage gain. Matched resistor networks do much better than discrete parts of the same tolerance.' };
    }
  }
});

tool({
  id: 'scaling-amp', name: 'Sensor scaling amplifier', cat: 'electrical', sub: 'Amplifiers and signal conditioning',
  desc: 'Map a sensor output range onto an ADC input range with one op-amp: works out the gain, offset, circuit and E96 resistors.',
  tags: 'signal conditioning level shift gain offset adc range sensor 0-10v 4-20ma span zero single supply',
  spec: {
    inputs: [
      { k: 'i1', label: 'Sensor output, low end', type: 'eng', unit: 'V', val: '0.5' },
      { k: 'i2', label: 'Sensor output, high end', type: 'eng', unit: 'V', val: '4.5' },
      { k: 'o1', label: 'Amplifier output at low end', type: 'eng', unit: 'V', val: '0' },
      { k: 'o2', label: 'Amplifier output at high end', type: 'eng', unit: 'V', val: '3.3' },
      { k: 'Vref', label: 'Reference voltage', type: 'eng', unit: 'V', val: '2.5', pos: true },
      { k: 'R', label: 'Base resistor', type: 'eng', unit: 'Ω', val: '10k', pos: true }
    ],
    compute(v) {
      if (v.i1 === v.i2) throw new Error('the two sensor values must differ');
      const m = (v.o2 - v.o1) / (v.i2 - v.i1), b = v.o1 - m * v.i1, R = v.R, Vr = v.Vref, am = Math.abs(m), ab = Math.abs(b), tiny = 1e-9;
      let name, P = {}, f, g = '', hh = 285;
      SK.W = AMP_W; SK.xmap = [[9, 27], [40, 58], [44, 62], [170, 146], [250, 192], [310, 252], [340, 278], [382, 304], [400, 318], [404, 322]];
      const E = x => (x > 0 ? nearE(x, 96) : 0), ev = (o, k) => o[k] ? eng(o[k], 'Ω') : '';
      /* Vin shows its range beside the terminal, high over low; Vref shows its value; the output does the same at the right */
      const inTerm = (y, l) => l === 'Vin' ? SK.term(40, y) + SK.txt(9, y - 29, 'Vin', 'middle', 'k-t k-v') + SK.ed(v, 'i2', 9, y - 8, 'middle') + SK.ed(v, 'i1', 9, y + 18, 'middle')
        : SK.term(40, y) + SK.txt(9, y - 15, 'Vref', 'middle', 'k-t k-v') + SK.ed(v, 'Vref', 9, y + 5, 'middle');
      const outTerm = () => SK.wire(310, 95, 400, 95) + SK.term(404, 95) + SK.txt(382, 66, 'Vout', 'middle', 'k-t k-v') + SK.ed(v, 'o2', 382, 87, 'middle') + SK.ed(v, 'o1', 382, 113, 'middle');
      const pv = n => (P[n] === R ? [ev(A, n), v, 'R'] : [ev(A, n), null, null]);   /* the base resistor is editable wherever it sits */
      if (m > 0 && b >= -tiny) {
        const need = m + b / Vr;
        if (need >= 1 - tiny) {
          name = 'Non-inverting amplifier with summed reference';
          if (b > tiny) { P.R2 = R; P.R1 = R * b / (m * Vr); }
          if (need > 1 + 1e-6) { P.Rg = R; P.Rf = (need - 1) * R; }
          f = (p, x) => (1 + (p.Rf && p.Rg ? p.Rf / p.Rg : 0)) * (p.R1 ? (x * p.R2 + Vr * p.R1) / (p.R1 + p.R2) : x);
        } else {
          name = 'Unity-gain buffer with resistor network';
          P.R1 = R / m; if (b > tiny) P.R2 = R * Vr / b; if (1 - need > 1e-6) P.R3 = R / (1 - need);
          f = (p, x) => (x / p.R1 + (p.R2 ? Vr / p.R2 : 0)) / (1 / p.R1 + (p.R2 ? 1 / p.R2 : 0) + (p.R3 ? 1 / p.R3 : 0));
        }
      } else if (m > 0) {
        name = 'Non-inverting amplifier with reference on the inverting side';
        const n = ab / Vr; P.Rf = R; P.Rg1 = R / n;
        if (m >= 1 + n - tiny) { if (m - 1 - n > 1e-6) P.Rg2 = R / (m - 1 - n); }
        else { const k = m / (1 + n); P.Rb = R; P.Ra = R * (1 - k) / k; }
        f = (p, x) => (p.Ra ? x * p.Rb / (p.Ra + p.Rb) : x) * (1 + p.Rf / p.Rg1 + (p.Rg2 ? p.Rf / p.Rg2 : 0)) - Vr * p.Rf / p.Rg1;
      } else if (m < 0 && b > tiny) {
        name = 'Inverting amplifier with offset on the non-inverting input';
        const vp = b / (1 + am);
        if (vp > Vr * (1 + 1e-9)) throw new Error(`this needs ${fmt(vp, 4)} V on the non-inverting input, above the reference. Use a higher reference voltage`);
        P.Rg = R; P.Rf = am * R; P.R2 = R; if (Vr / vp - 1 > 1e-6) P.R1 = R * (Vr / vp - 1);
        f = (p, x) => -(p.Rf / p.Rg) * x + Vr * (p.R1 ? p.R2 / (p.R1 + p.R2) : 1) * (1 + p.Rf / p.Rg);
      } else if (m < 0) {
        name = 'Inverting summing amplifier';
        P.Rg1 = R; P.Rf = am * R; if (ab > tiny) P.Rg2 = P.Rf * Vr / ab;
        f = (p, x) => -(p.Rf / p.Rg1) * x - (p.Rg2 ? p.Rf / p.Rg2 * Vr : 0);
      } else throw new Error('the output must change across the sensor range');
      const A = {}; for (const k in P) A[k] = E(P[k]);
      /* schematics */
      const fbBelow = (hasG) => SK.wire(250, 110, 238, 110, 238, 165) + SK.dot(238, 165) + SK.part('r', 238, 165, 340, 165, 'Rf', ...pv('Rf')) + SK.wire(340, 165, 340, 95) + SK.dot(340, 95);
      if (name.startsWith('Non-inverting amplifier with summed')) {
        hh = 250; g = SK.opamp(250, 95, true) + outTerm();
        if (A.R1) g += inTerm(60, 'Vin') + SK.part('r', 44, 60, 140, 60, 'R1', ...pv('R1')) + SK.wire(140, 60, 165, 60, 165, 80) + inTerm(115, 'Vref') + SK.part('r', 44, 115, 140, 115, 'R2', ...pv('R2')) + SK.wire(140, 115, 165, 115, 165, 80) + SK.dot(165, 80) + SK.wire(165, 80, 250, 80);
        else g += inTerm(80, 'Vin') + SK.wire(44, 80, 250, 80);
        if (A.Rf) g += fbBelow() + SK.part('r', 238, 165, 238, 225, 'Rg', ...pv('Rg')) + SK.gnd(238, 225);
        else g += SK.wire(250, 110, 238, 110, 238, 150, 340, 150, 340, 95) + SK.dot(340, 95);
      } else if (name.startsWith('Unity')) {
        hh = 215; g = SK.opamp(250, 95, true) + outTerm() + SK.wire(250, 110, 238, 110, 238, 150, 340, 150, 340, 95) + SK.dot(340, 95) + inTerm(60, 'Vin') + SK.part('r', 44, 60, 140, 60, 'R1', ...pv('R1')) + SK.wire(140, 60, 165, 60, 165, 80, 250, 80);
        if (A.R2) g += inTerm(115, 'Vref') + SK.part('r', 44, 115, 140, 115, 'R2', ...pv('R2')) + SK.wire(140, 115, 165, 115, 165, 80) + SK.dot(165, 80);
        if (A.R3) g += SK.dot(165, 115) + SK.part('r', 165, 115, 165, 190, 'R3', ...pv('R3')) + SK.gnd(165, 190) + (A.R2 ? '' : SK.wire(165, 80, 165, 115));
      } else if (name.startsWith('Non-inverting amplifier with reference')) {
        g = SK.opamp(250, 95, true) + outTerm() + fbBelow() + SK.wire(238, 165, 238, 200) + SK.dot(238, 200) + SK.part('r', 238, 200, 110, 200, 'Rg1', ...pv('Rg1')) + SK.term(106, 200) + SK.ed(v, 'Vref', 92, 205, 'end', 'Vref ');
        if (A.Rg2) g += SK.part('r', 238, 200, 238, 262, 'Rg2', ...pv('Rg2')) + SK.gnd(238, 262); else hh = 232;
        if (A.Ra) g += inTerm(80, 'Vin') + SK.part('r', 44, 80, 150, 80, 'Ra', ...pv('Ra')) + SK.wire(150, 80, 250, 80) + SK.dot(175, 80) + SK.part('r', 175, 80, 175, 160, 'Rb', ...pv('Rb'), { left: true }) + SK.gnd(175, 160);
        else g += inTerm(80, 'Vin') + SK.wire(44, 80, 250, 80);
      } else if (name.startsWith('Inverting amplifier')) {
        hh = 240; g = SK.opamp(250, 95, false) + outTerm() + inTerm(80, 'Vin') + SK.part('r', 44, 80, 170, 80, 'Rg', ...pv('Rg')) + SK.wire(170, 80, 250, 80) + ampTopFb('Rf', ...pv('Rf')) + SK.wire(250, 110, 232, 110, 232, 150) + inTerm(150, 'Vref');
        if (A.R1) g += SK.part('r', 44, 150, 232, 150, 'R1', ...pv('R1')) + SK.dot(232, 150) + SK.part('r', 232, 150, 232, 215, 'R2', ...pv('R2')) + SK.gnd(232, 215);
        else g += SK.wire(44, 150, 232, 150);
      } else {
        hh = 170; g = SK.opamp(250, 95, false) + outTerm() + ampTopFb('Rf', ...pv('Rf')) + ampPlusGnd();
        if (A.Rg2) g += inTerm(55, 'Vin') + SK.part('r', 44, 55, 150, 55, 'Rg1', ...pv('Rg1')) + SK.wire(150, 55, 170, 55, 170, 80) + inTerm(115, 'Vref') + SK.part('r', 44, 115, 150, 115, 'Rg2', ...pv('Rg2')) + SK.wire(150, 115, 170, 115, 170, 80) + SK.dot(170, 80) + SK.wire(170, 80, 250, 80);
        else g += inTerm(80, 'Vin') + SK.part('r', 44, 80, 170, 80, 'Rg1', ...pv('Rg1')) + SK.wire(170, 80, 250, 80);
      }
      SK.xmap = null;
      /* a reference or base value that this topology does not use still gets a box, labelled, at the foot */
      const chip = SK.chips(v, [['Vref', 'Vref (not needed)'], ['R', 'R base']].filter(c => !g.includes(`data-k="${c[0]}"`)), 12, hh, AMP_W - 24);
      const a1 = f(A, v.i1), a2 = f(A, v.i2), span = v.o2 - v.o1, xs = linspace(Math.min(v.i1, v.i2), Math.max(v.i1, v.i2), 30);
      const out = [{ l: 'Circuit', t: name }, { l: 'Gain needed', v: m, u: 'V/V', hl: true }, { l: 'Offset needed', v: b, eng: 'V', hl: true }, { h: 'Resistors, nearest E96' },
        ...Object.keys(A).map(k => ({ l: k, v: A[k], eng: 'Ω', hl: true })), { h: 'Result with these resistors' },
        { l: 'Output at low end', v: a1, eng: 'V' }, { l: 'Output at high end', v: a2, eng: 'V' }, { l: 'Zero error', v: (a1 - v.o1) / span * 100, u: '% of span' }, { l: 'Span error', v: ((a2 - a1) - span) / span * 100, u: '% of span' }];
      return {
        svg: [svgWrap(AMP_W, hh + chip.h, g + chip.s, name), plotSVG({ series: [{ pts: xs.map(x => [x, f(A, x)]), name: 'Output with E96 parts' }, { pts: [] }, { pts: xs.map(x => [x, m * x + b]), name: 'Target' }], xl: 'Sensor output, V', yl: 'Amplifier output, V', h: 210 })],
        cap: `Vout = ${fmt(m, 4)} · Vin ${b < 0 ? '−' : '+'} ${fmt(ab, 4)} V`, out,
        warn: [['', 'Check that the output range sits inside what the op-amp can drive on its supply. For 0 V outputs on a single supply, use a rail-to-rail output part and expect a few millivolts of residual.']]
      };
    }
  }
});
