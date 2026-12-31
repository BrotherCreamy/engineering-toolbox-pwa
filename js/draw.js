'use strict';
/* Drawing helpers: SVG wrapper, plots, dimension lines and schematic symbols (IEC style). All return SVG strings. */

/* Drawings wider than 500 units keep 72% of their size on phones and scroll sideways, so labels stay readable. */
const svgWrap = (w, h, inner, label = 'diagram', cls = '') =>
  `<svg viewBox="0 0 ${w} ${h}" class="${cls}" role="img" aria-label="${esc(label)}"${cls !== 'plot' && w > 500 ? ` style="--mw:${Math.round(w * 0.72)}px"` : ''}>${inner}</svg>`;
const narrow = () => (window.innerWidth || 1000) < 600;

function niceScale(a, b, n = 5) {
  if (!(b > a)) { const d = Math.abs(a) || 1; a -= d * 0.5; b += d * 0.5; }
  const s = (b - a) / n, p = 10 ** Math.floor(Math.log10(s)), f = s / p;
  const st = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  const lo = Math.floor(a / st + 1e-9) * st, hi = Math.ceil(b / st - 1e-9) * st, t = [];
  for (let x = lo; x <= hi + st * 1e-6; x += st) t.push(Math.abs(x) < st * 1e-9 ? 0 : Number(x.toPrecision(12)));
  return { lo, hi, t };
}

/* o: {series:[{pts:[[x,y]],name,area}], xlog, xl, yl, w, h, ymin, ymax, xfmt, yfmt, vl:[{x,label}], label} */
function plotSVG(o) {
  const W = o.w || (narrow() ? 380 : 600), H = o.h || 250, named = o.series.some(s => s.name);
  const m = { l: 58, r: 16, t: named ? 26 : 12, b: 40 };
  let x0 = Infinity, x1 = -Infinity, ya = Infinity, yb = -Infinity;
  for (const s of o.series) for (const p of s.pts) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (isFinite(p[1])) { if (p[1] < ya) ya = p[1]; if (p[1] > yb) yb = p[1]; }
  }
  if (o.ymin !== undefined) ya = o.ymin; if (o.ymax !== undefined) yb = o.ymax;
  const ys = niceScale(ya, yb, 5), y0 = ys.lo, y1 = ys.hi;
  const fx = o.xlog ? Math.log10 : x => x;
  const X = x => m.l + (fx(x) - fx(x0)) / ((fx(x1) - fx(x0)) || 1) * (W - m.l - m.r);
  const Y = y => H - m.b - (clamp(y, y0, y1) - y0) / (y1 - y0) * (H - m.t - m.b);
  const yf = o.yfmt || (v => fmt(v, 4)), xf = o.xfmt || (o.xlog ? v => eng(v, '', 3).replace(' ', '') : v => fmt(v, 4));
  let g = '';
  for (const t of ys.t) g += `<line class="gr" x1="${m.l}" x2="${W - m.r}" y1="${r2(Y(t))}" y2="${r2(Y(t))}"/><text x="${m.l - 6}" y="${r2(Y(t) + 4)}" text-anchor="end">${yf(t)}</text>`;
  let xt = [];
  if (o.xlog) for (let d = Math.ceil(Math.log10(x0) - 1e-9); d <= Math.floor(Math.log10(x1) + 1e-9); d++) xt.push(10 ** d);
  else xt = niceScale(x0, x1, 6).t.filter(t => t >= x0 - 1e-12 && t <= x1 + 1e-12);
  for (const t of xt) g += `<line class="gr" x1="${r2(X(t))}" x2="${r2(X(t))}" y1="${m.t}" y2="${H - m.b}"/><text x="${r2(X(t))}" y="${H - m.b + 15}" text-anchor="middle">${xf(t)}</text>`;
  g += `<path class="ax" d="M${m.l} ${m.t}V${H - m.b}H${W - m.r}"/>`;
  if (y0 < 0 && y1 > 0) g += `<line class="ax" x1="${m.l}" x2="${W - m.r}" y1="${r2(Y(0))}" y2="${r2(Y(0))}"/>`;
  for (const v of o.vl || []) if (v.x >= x0 && v.x <= x1) g += `<line class="mk" x1="${r2(X(v.x))}" x2="${r2(X(v.x))}" y1="${m.t}" y2="${H - m.b}"/><text x="${r2(X(v.x) + 4)}" y="${m.t + 11}">${esc(v.label || '')}</text>`;
  o.series.forEach((s, i) => {
    let d = '', pen = false;
    for (const p of s.pts) { if (!isFinite(p[1])) { pen = false; continue; } d += (pen ? 'L' : 'M') + r2(X(p[0])) + ' ' + r2(Y(p[1])); pen = true; }
    if (s.area && s.pts.length) { const b = r2(Y(clamp(0, y0, y1))); g += `<path class="a${i}" d="${d}L${r2(X(s.pts[s.pts.length - 1][0]))} ${b}L${r2(X(s.pts[0][0]))} ${b}Z"/>`; }
    g += `<path class="s${i}" d="${d}"/>`;
  });
  if (named) { let lx = m.l; o.series.forEach((s, i) => { if (!s.name) return; g += `<path class="s${i}" d="M${lx} 12h18"/><text x="${lx + 23}" y="16">${esc(s.name)}</text>`; lx += 34 + s.name.length * 6.8; }); }
  if (o.xl) g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xl)}</text>`;
  if (o.yl) g += `<text transform="translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(o.yl)}</text>`;
  return svgWrap(W, H, g, o.label || 'plot', 'plot');
}
const logspace = (a, b, n) => Array.from({ length: n }, (_, i) => a * (b / a) ** (i / (n - 1)));
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

/* ---------- dimension lines and arrows ---------- */
const SK = {
  txt: (x, y, s, anchor = 'middle', cls = 'k-t') => `<text x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}" class="${cls}">${s}</text>`,
  wire: (...p) => { let d = ''; for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + r2(p[i]) + ' ' + r2(p[i + 1]); return `<path class="k-w" d="${d}"/>`; },
  dot: (x, y) => `<circle class="k-d" cx="${x}" cy="${y}" r="3"/>`,
  term: (x, y, label, anchor = 'end') => `<circle class="k-b" cx="${x}" cy="${y}" r="3.5"/>` + (label ? SK.txt(x + (anchor === 'end' ? -8 : anchor === 'start' ? 8 : 0), y + (anchor === 'middle' ? -9 : 4), label, anchor, 'k-t k-v') : ''),
  gnd: (x, y) => `<path class="k-w" d="M${x} ${y}v7M${x - 9} ${y + 7}h18M${x - 6} ${y + 11}h12M${x - 3} ${y + 15}h6"/>`,
  arrow(x1, y1, x2, y2, cls = 'k-acc') {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8, w = 0.42;
    const p = (da) => `${r2(x2 - h * Math.cos(a + da))} ${r2(y2 - h * Math.sin(a + da))}`;
    return `<path class="${cls}" d="M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}M${p(w)}L${r2(x2)} ${r2(y2)}L${p(-w)}"/>`;
  },
  /* A boxed, tappable value bound to input k. Falls back to plain text (alt) when that input is not on show. */
  ed(v, k, x, y, anchor = 'middle', pre = '', alt) {
    if (!(v && v._lab && k in v._lab)) return SK.txt(x, y, alt !== undefined ? alt : pre + fmt(v[k]), anchor, 'k-t k-v');
    const lab = pre + v._lab[k], big = narrow(), w = lab.length * (big ? 8.5 : 7.3) + 12, h = big ? 23 : 19;
    const bx = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w + 6 : x - 6;
    return `<g class="k-edg" data-k="${k}" tabindex="0" role="button" aria-label="Edit ${esc(lab)}"><rect class="k-edb" x="${r2(bx)}" y="${r2(y - h + 5)}" width="${r2(w)}" height="${h}" rx="3"/><text x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}" class="k-ed">${esc(lab)}</text></g>`;
  },
  dimH(x1, x2, y, label, cls = 'k-dim', v, k) {
    return `<path class="${cls}" d="M${r2(x1)} ${y - 5}v10M${r2(x2)} ${y - 5}v10M${r2(x1)} ${y}H${r2(x2)}M${r2(x1 + 6)} ${y - 3}L${r2(x1)} ${y}L${r2(x1 + 6)} ${y + 3}M${r2(x2 - 6)} ${y - 3}L${r2(x2)} ${y}L${r2(x2 - 6)} ${y + 3}"/>` + (k ? SK.ed(v, k, (x1 + x2) / 2, y - 8, 'middle', '', label) : SK.txt((x1 + x2) / 2, y - 5, label));
  },
  dimV(x, y1, y2, label, side = 1, cls = 'k-dim', v, k) {
    return `<path class="${cls}" d="M${x - 5} ${r2(y1)}h10M${x - 5} ${r2(y2)}h10M${x} ${r2(y1)}V${r2(y2)}M${x - 3} ${r2(y1 + 6)}L${x} ${r2(y1)}L${x + 3} ${r2(y1 + 6)}M${x - 3} ${r2(y2 - 6)}L${x} ${r2(y2)}L${x + 3} ${r2(y2 - 6)}"/>` + (k ? SK.ed(v, k, x + 11 * side, (y1 + y2) / 2 + 4, side > 0 ? 'start' : 'end', '', label) : SK.txt(x + 7 * side, (y1 + y2) / 2 + 4, label, side > 0 ? 'start' : 'end'));
  },
  /* two-terminal part drawn from (x1,y1) to (x2,y2). type: r c l d v i sw */
  part(type, x1, y1, x2, y2, name, val, v, k) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const B = { r: 30, c: 8, l: 36, d: 14, v: 28, i: 28, sw: 24 }[type], a = (len - B) / 2, b = a + B, c = len / 2;
    let s = `<path class="k-w" d="M0 0H${r2(a)}M${r2(b)} 0H${r2(len)}"/>`;
    if (type === 'r') s += `<rect class="k-b" x="${r2(a)}" y="-7" width="30" height="14"/>`;
    else if (type === 'c') s += `<path class="k-w" d="M${r2(a)} -11V11M${r2(b)} -11V11"/>`;
    else if (type === 'l') s += `<path class="k-w" d="M${r2(a)} 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0"/>`;
    else if (type === 'd') s += `<path class="k-f" d="M${r2(a)} -8L${r2(b)} 0L${r2(a)} 8Z"/><path class="k-w" d="M${r2(b)} -8V8"/>`;
    else if (type === 'v') s += `<circle class="k-b" cx="${r2(c)}" cy="0" r="14"/>`;
    else if (type === 'i') s += `<circle class="k-b" cx="${r2(c)}" cy="0" r="14"/><path class="k-w" d="M${r2(c - 8)} 0H${r2(c + 8)}M${r2(c + 3)} -4L${r2(c + 8)} 0L${r2(c + 3)} 4"/>`;
    else if (type === 'sw') s += `<path class="k-w" d="M${r2(a)} 0L${r2(b - 3)} -10"/><circle class="k-d" cx="${r2(a)}" cy="0" r="2.5"/><circle class="k-d" cx="${r2(b)}" cy="0" r="2.5"/>`;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, horiz = Math.abs(dx) >= Math.abs(dy), off = type === 'v' || type === 'i' ? 19 : 14;
    let t = '';
    if (type === 'v') { const ux = dx / len * 6.5, uy = dy / len * 6.5; t += SK.txt(mx + ux, my + uy + 4, '+', 'middle', 'k-pm') + SK.txt(mx - ux, my - uy + 4, '−', 'middle', 'k-pm'); }
    const live = k && v && v._lab && k in v._lab;
    if (horiz) { if (name) t += SK.txt(mx, my - off + 1, name); if (val) t += live ? SK.ed(v, k, mx, my + off + 13) : SK.txt(mx, my + off + 10, val, 'middle', 'k-t k-v'); }
    else { if (name) t += SK.txt(mx + off + 2, my - 4, name, 'start'); if (val) t += live ? SK.ed(v, k, mx + off + 6, my + 15, 'start') : SK.txt(mx + off + 2, my + 12, val, 'start', 'k-t k-v'); }
    return `<g transform="translate(${r2(x1)} ${r2(y1)}) rotate(${r2(ang)})">${s}</g>${t}`;
  },
  /* op-amp body. Inputs at (x, y-15) and (x, y+15), output at (x+60, y). plusTop puts the non-inverting input on top. */
  opamp(x, y, plusTop) {
    return `<path class="k-b" d="M${x} ${y - 32}V${y + 32}L${x + 60} ${y}Z"/>` +
      SK.txt(x + 9, y - 11, plusTop ? '+' : '−', 'middle', 'k-t') + SK.txt(x + 9, y + 19, plusTop ? '−' : '+', 'middle', 'k-t');
  }
};
