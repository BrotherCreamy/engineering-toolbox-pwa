'use strict';
/* Civil: hydraulics and concrete quantities. */

tool({
  id: 'manning', name: 'Open channel flow (Manning)', cat: 'civil', sub: 'Hydraulics and drainage',
  desc: 'Flow, velocity and Froude number in rectangular and trapezoidal channels and part-full pipes, with the wetted section drawn to scale.',
  tags: 'manning equation channel drain culvert pipe stormwater hydraulic radius froude normal depth gravity flow',
  spec: {
    inputs: [
      { k: 'shape', label: 'Section', type: 'seg', val: 'trap', opts: [['rect', 'Rectangular'], ['trap', 'Trapezoidal'], ['pipe', 'Pipe']] },
      { k: 'b', label: 'Bottom width', dim: 'len', unit: 'm', val: 1.2, pos: true, show: v => v.shape !== 'pipe' },
      { k: 'z', label: 'Side slope, horizontal per 1 vertical', val: 1.5, nn: true, show: v => v.shape === 'trap' },
      { k: 'D', label: 'Internal diameter', dim: 'len', unit: 'mm', val: 600, pos: true, show: v => v.shape === 'pipe' },
      { k: 'y', label: 'Water depth', dim: 'len', unit: 'm', val: 0.4, pos: true },
      { k: 'S', label: 'Bed slope', unit: '%', val: 0.5, pos: true },
      { k: 'nk', label: 'Surface', type: 'select', val: '0.013', opts: [['0.010', 'Smooth plastic pipe (n = 0.010)'], ['0.013', 'Concrete, trowelled or precast (n = 0.013)'], ['0.017', 'Concrete, rough or shotcrete (n = 0.017)'], ['0.024', 'Corrugated metal (n = 0.024)'], ['0.022', 'Earth channel, clean (n = 0.022)'], ['0.035', 'Natural stream or grassed swale (n = 0.035)'], ['c', 'Custom roughness']] },
      { k: 'n', label: "Manning's n", val: 0.013, pos: true, show: v => v.nk === 'c' }
    ],
    compute(v) {
      const n = v.nk === 'c' ? v.n : +v.nk, S = v.S / 100, y = v.y, warn = []; let A, P, T, g = '', full = null;
      const W = DW(560); let H = 226; SK.W = W;
      if (v.shape === 'pipe') {
        const D = v.D; if (y > D) throw new Error('depth is more than the pipe diameter');
        const th = 2 * Math.acos(clamp(1 - 2 * y / D, -1, 1)); A = D * D / 8 * (th - Math.sin(th)); P = D * th / 2; T = D * Math.sin(th / 2);
        const Af = Math.PI * D * D / 4; full = Af * (1 / n) * (D / 4) ** (2 / 3) * Math.sqrt(S);
        H = 240; const R = 85, cx = Math.min(W / 2, W - 182), cy = 110, hw = R * Math.sin(th / 2), wy = cy + R - y / D * 2 * R;
        g = (y >= D ? `<circle class="k-water" cx="${cx}" cy="${cy}" r="${R}"/>` : `<path class="k-water" d="M${r2(cx - hw)} ${r2(wy)}A${R} ${R} 0 ${th > Math.PI ? 1 : 0} 0 ${r2(cx + hw)} ${r2(wy)}Z"/>`) +
          `<circle class="k-w" cx="${cx}" cy="${cy}" r="${R}"/><path class="k-acc" d="M${r2(cx - hw)} ${r2(wy)}H${r2(cx + hw)}"/>` + SK.dimV(cx + R + 26, wy, cy + R, fmt(y * 1000, 4) + ' mm', 1, undefined, v, 'y', { e: [cx + hw, cx] }) + SK.dimH(cx - R, cx + R, cy + R + 26, 'D ' + fmt(D * 1000, 4) + ' mm', undefined, v, 'D', { e: cy });
      } else {
        const z = v.shape === 'trap' ? v.z : 0; A = (v.b + z * y) * y; P = v.b + 2 * y * Math.sqrt(1 + z * z); T = v.b + 2 * z * y;
        const dTot = y * 1.35, wTot = v.b + 2 * z * dTot, s = Math.min((W - 170) / wTot, 130 / dTot), cx = W / 2 - 24, by = 46 + dTot * s; H = by + 46;
        const xb = v.b * s / 2, xt = xb + z * dTot * s, xw = xb + z * y * s, ty = by - dTot * s, wy = by - y * s;
        g = `<path class="k-water" d="M${r2(cx - xw)} ${r2(wy)}L${r2(cx - xb)} ${by}H${r2(cx + xb)}L${r2(cx + xw)} ${r2(wy)}Z"/>` +
          `<path class="k-w" d="M${r2(cx - xt - 30)} ${r2(ty)}H${r2(cx - xt)}L${r2(cx - xb)} ${by}H${r2(cx + xb)}L${r2(cx + xt)} ${r2(ty)}H${r2(cx + xt + 30)}"/><path class="k-acc" d="M${r2(cx - xw)} ${r2(wy)}H${r2(cx + xw)}"/>` +
          SK.dimH(cx - xb, cx + xb, by + 28, fmt(v.b, 4) + ' m', undefined, v, 'b', { e: by }) + SK.dimV(cx + xt + 46, wy, by, fmt(y, 4) + ' m', 1, undefined, v, 'y', { e: [cx + xw, cx + xb] }) + SK.dimH(cx - xw, cx + xw, ty - 14, 'surface ' + fmt(T, 4) + ' m', undefined, null, null, { e: wy }) +
          /* side slope written on the bank it describes */
          (v.shape === 'trap' ? SK.ed(v, 'z', cx - (xb + xt) / 2 - 10, (by + ty) / 2 + 5, 'end', '1 : ') : '');
      }
      const R = A / P, V = (1 / n) * R ** (2 / 3) * Math.sqrt(S), Q = V * A, Dh = A / T, Fr = T > 0 ? V / Math.sqrt(9.80665 * Dh) : 0;
      const regime = Fr < 0.95 ? ['good', 'Subcritical (tranquil)'] : Fr > 1.05 ? ['warn', 'Supercritical (rapid)'] : ['warn', 'Near critical'];
      if (V < 0.6) warn.push(['warn', 'Velocity is below about 0.6 m/s, so silt is likely to settle.']);
      if (V > 4) warn.push(['warn', 'Velocity is above about 4 m/s. Check for scour and abrasion of the lining.']);
      if (regime[0] === 'warn' && Fr <= 1.05) warn.push(['warn', 'Flow near critical depth is unstable and wavy. Change the slope or section to move away from Fr = 1.']);
      const out = [{ l: 'Flow rate', v: Q, dim: 'flow', unit: 'L/s', hl: true }, { l: 'Velocity', v: V, dim: 'vel', unit: 'm/s', hl: true }, { l: 'Froude number', v: Fr }, { l: 'Flow regime', t: `<span class="pill ${regime[0]}">${regime[1]}</span>` },
        { h: 'Section' }, { l: 'Flow area', v: A, dim: 'area', unit: 'm²' }, { l: 'Wetted perimeter', v: P, dim: 'len', unit: 'm' }, { l: 'Hydraulic radius', v: R, dim: 'len', unit: 'm' }, { l: 'Surface width', v: T, dim: 'len', unit: 'm' }];
      if (full !== null) out.push({ h: 'Pipe' }, { l: 'Capacity flowing full', v: full, dim: 'flow', unit: 'L/s' }, { l: 'Share of full capacity', v: Q / full * 100, u: '%' }, { l: 'Depth / diameter', v: y / v.D * 100, u: '%' });
      const chip = SK.chips(v, [['S', 'bed slope'], ['n', 'roughness n']], 12, H, W - 24);
      return { svg: svgWrap(W, H + chip.h, g + chip.s, 'Channel cross-section with water level', 'grid'), out, warn,
        note: 'V = (1/n) · R^(2/3) · S^(1/2), uniform flow in SI units. Roughness values are typical mid-range figures; a circular pipe carries its maximum flow at about 94% depth, slightly more than when full.' };
    }
  }
});

tool({
  id: 'concrete-volume', name: 'Concrete volume', cat: 'civil', sub: 'Concrete',
  desc: 'Volume, mass and bag count for slabs, footings and round piers, with an allowance for waste.',
  tags: 'concrete slab footing pier column pour cubic metres bags premix quantity estimate',
  spec: {
    inputs: [
      { k: 'shape', label: 'Element', type: 'seg', val: 'slab', opts: [['slab', 'Slab'], ['block', 'Footing'], ['round', 'Round pier']] },
      { k: 'L', label: 'Length', dim: 'len', unit: 'm', val: 6, pos: true, show: v => v.shape !== 'round' },
      { k: 'W', label: 'Width', dim: 'len', unit: 'm', val: 4, pos: true, show: v => v.shape !== 'round' },
      { k: 'T', label: 'Thickness', dim: 'len', unit: 'mm', val: 100, pos: true, show: v => v.shape === 'slab' },
      { k: 'D', label: 'Diameter', dim: 'len', unit: 'mm', val: 450, pos: true, show: v => v.shape === 'round' },
      { k: 'H', label: 'Depth', dim: 'len', unit: 'mm', val: 600, pos: true, show: v => v.shape !== 'slab' },
      { k: 'N', label: 'How many', val: 1, pos: true },
      { k: 'waste', label: 'Allowance for waste', unit: '%', val: 8, nn: true },
      { k: 'rho', label: 'Density', unit: 'kg/m³', val: 2400, pos: true },
      { k: 'bag', label: 'Yield of one premix bag', dim: 'vol', unit: 'L', val: 9, pos: true, hint: 'Printed on the bag. A 20 kg bag usually makes about 9 litres.' }
    ],
    compute(v) {
      const each = v.shape === 'slab' ? v.L * v.W * v.T : v.shape === 'block' ? v.L * v.W * v.H : Math.PI * v.D * v.D / 4 * v.H, net = each * v.N, tot = net * (1 + v.waste / 100);
      const Wd = DW(560); SK.W = Wd; let g, gh = 214;
      if (v.shape === 'round') {
        const s = Math.min(150 / v.D, 130 / v.H), rx = v.D * s / 2, ry = rx * 0.32, h = v.H * s, cx = Wd / 2 - 20, ty = 40; gh = ty + h + ry + 46;
        g = `<path class="k-fill" d="M${cx - rx} ${ty}v${h}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-h}"/><ellipse class="k-fill" cx="${cx}" cy="${ty}" rx="${rx}" ry="${ry}"/>` + SK.dimH(cx - rx, cx + rx, ty + h + ry + 28, fmt(v.D * 1000, 4) + ' mm', undefined, v, 'D', { e: ty + h }) + SK.dimV(cx + rx + 24, ty, ty + h, fmt(v.H * 1000, 4) + ' mm', 1, undefined, v, 'H', { e: cx + rx });
      } else {
        const t = v.shape === 'slab' ? v.T : v.H, s = Math.min((Wd - 180) / (v.L + 0.4 * v.W), 220 / v.W, 90 / t), l = v.L * s, w = v.W * s * 0.5, hh = Math.max(4, t * s), dx = w * 0.8, dy = w * 0.6, x0 = Math.max(86, (Wd - l - dx) / 2), y0 = 30 + dy;
        gh = y0 + hh + 44;
        g = `<path class="k-fill" d="M${x0} ${y0}h${l}v${hh}h${-l}z"/><path class="k-fill" d="M${x0} ${y0}l${dx} ${-dy}h${l}l${-dx} ${dy}z"/><path class="k-fill" d="M${x0 + l} ${y0}l${dx} ${-dy}v${hh}l${-dx} ${dy}z"/>` +
          SK.dimH(x0, x0 + l, y0 + hh + 28, fmt(v.L, 4) + ' m', undefined, v, 'L', { e: y0 + hh }) + SK.dimA(x0 + l, y0 + hh, x0 + l + dx, y0 + hh - dy, 16, fmt(v.W, 4) + ' m', v, 'W') + SK.dimV(x0 - 18, y0, y0 + hh, fmt(t * 1000, 4) + ' mm', -1, undefined, v, v.shape === 'slab' ? 'T' : 'H', { e: x0 });
      }
      g += SK.ed(v, 'N', Wd - 14, 24, 'end', '× ');
      const chip = SK.chips(v, [['waste', 'waste'], ['rho', 'density'], ['bag', 'bag yield']], 12, gh, Wd - 24);
      return {
        svg: svgWrap(Wd, gh + chip.h, g + chip.s, 'Concrete element', 'grid'),
        out: [{ l: 'Volume to order', v: tot, dim: 'vol', unit: 'm³', hl: true }, { l: 'Net volume', v: net, dim: 'vol', unit: 'm³' }, { l: 'Mass', v: tot * v.rho, dim: 'mass', unit: 't' }, { l: 'Premix bags', v: Math.ceil(tot / v.bag - 1e-9), hl: true }],
        note: 'Ready-mix is usually ordered in 0.2 m³ steps. For a slab on ground, uneven subgrade can add more than the allowance, so check the average depth.'
      };
    }
  }
});
