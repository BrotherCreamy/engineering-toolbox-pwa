'use strict';
/* Drawing helpers: SVG wrapper, plots, dimension lines and schematic symbols (IEC style). All return SVG strings. */

/* A drawing is shown at true size: w and h are pixels. It only shrinks if the pane is narrower than w. */
function svgWrap(w, h, inner, label = 'diagram', cls = '') {
  SK.W = 0; SK.xmap = null;
  return `<svg viewBox="0 0 ${r2(w)} ${r2(h)}" width="${r2(w)}" height="${r2(h)}" class="${cls}" role="img" aria-label="${esc(label)}">${inner}</svg>`;
}
const narrow = () => VISW < 440;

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
  const W = o.w || DW(600), H = o.h || 250, named = o.series.some(s => s.name);
  const m = { l: o.yl ? 58 : 46, r: 16, t: named ? 26 : 12, b: 40 };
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
  /* marker lines. With v and k the label is a boxed value that edits input k. */
  (o.vl || []).forEach((v, i) => {
    if (!(v.x >= x0 && v.x <= x1)) return;
    const px = X(v.x), live = v.k && v.v && v.v._lab && v.k in v.v._lab, right = px > (m.l + W - m.r) / 2;
    g += `<line class="mk" x1="${r2(px)}" x2="${r2(px)}" y1="${m.t}" y2="${H - m.b}"/>` +
      (live ? SK.ed(v.v, v.k, px + (right ? -9 : 9), H - m.b - 10 - i * 25, right ? 'end' : 'start', v.label + ' ') : `<text x="${r2(px + (right ? -4 : 4))}" y="${m.t + 11 + i * 13}" text-anchor="${right ? 'end' : 'start'}">${esc(v.label || '')}</text>`);
  });
  o.series.forEach((s, i) => {
    let d = '', pen = false;
    for (const p of s.pts) { if (!isFinite(p[1])) { pen = false; continue; } d += (pen ? 'L' : 'M') + r2(X(p[0])) + ' ' + r2(Y(p[1])); pen = true; }
    if (s.area && s.pts.length) { const b = r2(Y(clamp(0, y0, y1))); g += `<path class="a${i}" d="${d}L${r2(X(s.pts[s.pts.length - 1][0]))} ${b}L${r2(X(s.pts[0][0]))} ${b}Z"/>`; }
    g += `<path class="s${i}" d="${d}"/>`;
  });
  if (named) { let lx = 14; o.series.forEach((s, i) => { if (!s.name) return; g += `<path class="s${i}" d="M${lx} 12h18"/><text x="${lx + 23}" y="16">${esc(s.name)}</text>`; lx += 34 + s.name.length * 6.8; }); }
  if (o.xl) g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xl)}</text>`;
  if (o.yl) g += `<text transform="translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(o.yl)}</text>`;
  return svgWrap(W, H, g, o.label || 'plot', 'plot');
}
const logspace = (a, b, n) => Array.from({ length: n }, (_, i) => a * (b / a) ** (i / (n - 1)));
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

/* ---------- dimension lines, labels and schematic symbols ----------
   SK.W: width of the drawing being built, so boxed values stay inside it.
   SK.xmap: optional [[from, to], ...] that squeezes x coordinates, so one schematic layout fits a narrow pane
   without shrinking its symbols or text. Both are cleared by svgWrap. */
const CH = 7.25;                                  /* advance of one character of drawing text, px */
const SK = {
  W: 0, xmap: null,
  mx(x) {
    const m = SK.xmap; if (!m) return x;
    if (x <= m[0][0]) return x - m[0][0] + m[0][1];
    for (let i = 1; i < m.length; i++) if (x <= m[i][0]) return m[i - 1][1] + (x - m[i - 1][0]) / (m[i][0] - m[i - 1][0]) * (m[i][1] - m[i - 1][1]);
    return x - m[m.length - 1][0] + m[m.length - 1][1];
  },
  txt: (x, y, s, anchor = 'middle', cls = 'k-t') => `<text x="${r2(SK.mx(x))}" y="${r2(y)}" text-anchor="${anchor}" class="${cls}">${s}</text>`,
  wire: (...p) => { let d = ''; for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + r2(SK.mx(p[i])) + ' ' + r2(p[i + 1]); return `<path class="k-w" d="${d}"/>`; },
  dot: (x, y) => `<circle class="k-d" cx="${r2(SK.mx(x))}" cy="${y}" r="3"/>`,
  term: (x, y, label, anchor = 'end') => `<circle class="k-b" cx="${r2(SK.mx(x))}" cy="${y}" r="3.5"/>` + (label ? SK.txt(x + (anchor === 'end' ? -8 : anchor === 'start' ? 8 : 0), y + (anchor === 'middle' ? -9 : 4), label, anchor, 'k-t k-v') : ''),
  gnd: (x, y) => { x = r2(SK.mx(x)); return `<path class="k-w" d="M${x} ${y}v7M${x - 9} ${y + 7}h18M${x - 6} ${y + 11}h12M${x - 3} ${y + 15}h6"/>`; },
  arrow(x1, y1, x2, y2, cls = 'k-acc') {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8, w = 0.42;
    const p = (da) => `${r2(x2 - h * Math.cos(a + da))} ${r2(y2 - h * Math.sin(a + da))}`;
    return `<path class="${cls}" d="M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}M${p(w)}L${r2(x2)} ${r2(y2)}L${p(-w)}"/>`;
  },
  /* A boxed, tappable value bound to input k. Falls back to plain text (alt) when that input is not on show.
     y is the text baseline; the box runs from y - 15 to y + 6. */
  ed(v, k, x, y, anchor = 'middle', pre = '', alt, shown) {
    x = SK.mx(x);
    if (!(v && v._lab && k in v._lab)) return `<text x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}" class="k-t k-v">${alt !== undefined ? alt : pre + fmt(v[k])}</text>`;
    const lab = shown !== undefined ? shown : pre + v._lab[k], w = lab.length * CH + 12, h = 21;
    let bx = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w + 6 : x - 6;
    const sh = bx < 2 ? 2 - bx : SK.W && bx + w > SK.W - 2 ? SK.W - 2 - bx - w : 0; bx += sh; x += sh;
    return `<g class="k-edg" data-k="${k}" tabindex="0" role="button" aria-label="Edit ${esc(lab)}"><rect class="k-edb" x="${r2(bx)}" y="${r2(y - 15)}" width="${r2(w)}" height="${h}" rx="3"/><text x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}" class="k-ed">${esc(lab)}</text></g>`;
  },
  /* A titled set of boxed values tied by a leader line to the part of the drawing they belong to (from = [x, y] on that part).
     For properties with no geometry of their own, such as an op-amp's datasheet figures. Returns { s, h }. */
  group(v, title, items, x, y, maxW, from) {
    const keep = SK.xmap; SK.xmap = null;
    const tw = title.length * CH + 10; let cx = x + tw, cy = y + 15, s = '';
    for (const [k, pre] of items) {
      if (!(v._lab && k in v._lab)) continue;
      const w = (pre + (pre ? ' ' : '') + v._lab[k]).length * CH + 12;
      if (cx > x + tw && cx + w > x + maxW) { cx = x + tw; cy += 27; }
      s += SK.ed(v, k, cx + 6, cy, 'start', pre ? pre + ' ' : ''); cx += w + 8;
    }
    SK.xmap = keep; if (!s) return { s: '', h: 0 };
    const h = cy - y + 12, ly = from && from[1] > y ? y + h - 4 : y + 2;      /* the leader runs straight up or down to the nearer edge of the set */
    return { s: SK.txt(x, y + 15, title, 'start', 'k-t') + (from ? `<path class="k-dim" d="M${r2(from[0])} ${r2(from[1])}V${r2(ly)}"/><circle class="k-dimf" cx="${r2(from[0])}" cy="${r2(from[1])}" r="2"/>` : '') + s, h };
  },
  /* A wrapped row of boxed values for inputs that have no natural place in the drawing. items: [[k, 'short name'], ...].
     Returns { s, h }: the markup and the height used. Inputs that are not on show are skipped. */
  chips(v, items, x, y, maxW) {
    const keep = SK.xmap; SK.xmap = null;
    let cx = x, cy = y + 15, s = '';
    for (const [k, pre] of items) {
      if (!(v._lab && k in v._lab)) continue;
      const w = (pre + ' ' + v._lab[k]).length * CH + 12;
      if (cx > x && cx + w > x + maxW) { cx = x; cy += 27; }
      s += SK.ed(v, k, cx + 6, cy, 'start', pre + ' '); cx += w + 8;
    }
    SK.xmap = keep;
    return { s, h: s ? cy - y + 12 : 0 };
  },
  /* ---- dimensions, drawn the drafting way: thin extension lines running from the object past the dimension line, and
     slender filled arrowheads that end on them. A span too short to hold its arrowheads gets them outside, pointing in. ---- */
  _head(x, y, ux, uy) {                              /* arrowhead with its tip at (x, y), pointing along (ux, uy) */
    const bx = x - ux * 8, by = y - uy * 8;
    return `M${r2(x)} ${r2(y)}L${r2(bx - uy * 2.4)} ${r2(by + ux * 2.4)}L${r2(bx + uy * 2.4)} ${r2(by - ux * 2.4)}Z`;
  },
  /* dimension line from a to b. oa, ob: points on the object that the extension lines come from (null for none).
     tail: extra length of line past b, for a label that sits beside a short span. */
  _dim(ax, ay, bx, by, oa, ob, tail = 0) {
    const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, out = len < 24, t = out ? 14 : 0, q = out ? 1 : -1;
    let ln = `M${r2(ax - ux * t)} ${r2(ay - uy * t)}L${r2(bx + ux * (t + tail))} ${r2(by + uy * (t + tail))}`;
    for (const [o, d] of [[oa, [ax, ay]], [ob, [bx, by]]]) {
      if (!o) continue; const l = Math.hypot(d[0] - o[0], d[1] - o[1]); if (l < 6) continue;
      const wx = (d[0] - o[0]) / l, wy = (d[1] - o[1]) / l; ln += `M${r2(o[0] + wx * 3)} ${r2(o[1] + wy * 3)}L${r2(d[0] + wx * 4)} ${r2(d[1] + wy * 4)}`;
    }
    return `<path class="k-dim" d="${ln}"/><path class="k-dimf" d="${SK._head(ax, ay, ux * q, uy * q)}${SK._head(bx, by, -ux * q, -uy * q)}"/>`;
  },
  /* horizontal dimension at height y. opt.e: y of the object edge the extension lines start from, one value or [left, right]; null for none.
     opt.at 'right' puts the label at the end of the line, out to x = opt.tx (for thicknesses). opt.pre: text before a boxed value. */
  dimH(x1, x2, y, label, cls, v, k, opt = {}) {
    const e = opt.e === undefined ? [y - 9, y - 9] : Array.isArray(opt.e) ? opt.e : [opt.e, opt.e], pre = opt.pre || '';
    const o = i => (e[i] == null ? null : [i ? x2 : x1, e[i]]);
    if (opt.at === 'right') {
      const end = Math.max(opt.tx || 0, x2 + (x2 - x1 < 24 ? 14 : 0) + 6);
      return SK._dim(x1, y, x2, y, o(0), o(1), end - x2 - (x2 - x1 < 24 ? 14 : 0)) + (k ? SK.ed(v, k, end + 9, y + 5, 'start', pre, label) : SK.txt(end + 5, y + 4, label, 'start'));
    }
    return SK._dim(x1, y, x2, y, o(0), o(1)) + (k ? SK.ed(v, k, (x1 + x2) / 2, y - 10, 'middle', pre, label) : label ? SK.txt((x1 + x2) / 2, y - 6, label) : '');
  },
  /* vertical dimension at x, label beside it on side (1 right, -1 left). opt.e: x of the object edge, one value or [top, bottom]; null for none. */
  dimV(x, y1, y2, label, side = 1, cls, v, k, opt = {}) {
    const e = opt.e === undefined ? [x - 9 * side, x - 9 * side] : Array.isArray(opt.e) ? opt.e : [opt.e, opt.e], pre = opt.pre || '';
    const o = i => (e[i] == null ? null : [e[i], i ? y2 : y1]);
    return SK._dim(x, y1, x, y2, o(0), o(1)) + (k ? SK.ed(v, k, x + 12 * side, (y1 + y2) / 2 + 5, side > 0 ? 'start' : 'end', pre, label) : label ? SK.txt(x + 7 * side, (y1 + y2) / 2 + 4, label, side > 0 ? 'start' : 'end') : '');
  },
  /* aligned dimension of the edge from (x1, y1) to (x2, y2), set off from it by off (its sign picks the side). */
  dimA(x1, y1, x2, y2, off, label, v, k, pre = '') {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len * Math.sign(off), ny = (x2 - x1) / len * Math.sign(off), d = Math.abs(off);
    const ax = x1 + nx * d, ay = y1 + ny * d, bx = x2 + nx * d, by = y2 + ny * d, live = k && v && v._lab && k in v._lab;
    const chars = live ? (pre + v._lab[k]).length + 2 : String(label).length, r = chars * CH / 2 * Math.abs(nx) + 11 * Math.abs(ny) + 5, cx = (ax + bx) / 2 + nx * r, cy = (ay + by) / 2 + ny * r;
    return SK._dim(ax, ay, bx, by, [x1, y1], [x2, y2]) + (k ? SK.ed(v, k, cx, cy + 5, 'middle', pre, label) : SK.txt(cx, cy + 4, label));
  },
  /* thickness measured along any direction, from (ax, ay) to (bx, by), with its boxed value at the end of the line beyond b */
  dimT(ax, ay, bx, by, v, k, pre = '') {
    const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len, t = (len < 24 ? 14 : 0) + 12;
    return SK._dim(ax, ay, bx, by, null, null, 12) + SK.ed(v, k, bx + ux * t + 9, by + uy * t + 5, 'start', pre);
  },
  /* two-terminal part drawn from (x1,y1) to (x2,y2). type: r c l d v i sw. With v and k the value is a boxed, editable label.
     opt.left puts the labels of an upright part on its left. opt.away = [x, y] stacks name and value on the side facing away from that point. */
  part(type, x1, y1, x2, y2, name, val, v, k, opt = {}) {
    x1 = SK.mx(x1); x2 = SK.mx(x2);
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
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, half = { r: 7, c: 11, l: 7, d: 8, v: 14, i: 14, sw: 10 }[type];
    const keep = SK.xmap; SK.xmap = null;
    let t = '';
    if (type === 'v') { const ux = dx / len * 6.5, uy = dy / len * 6.5; t += SK.txt(mx + ux, my + uy + 4, '+', 'middle', 'k-pm') + SK.txt(mx - ux, my - uy + 4, '−', 'middle', 'k-pm'); }
    const live = k && v && v._lab && k in v._lab;
    const vch = live ? v._lab[k].length + 2 : String(val || '').length;
    if (opt.away && Math.hypot(mx - opt.away[0], my - opt.away[1]) > 12) {   /* name over value, as one block on the outer side */
      let nx = -dy / len, ny = dx / len; if (nx * (mx - opt.away[0]) + ny * (my - opt.away[1]) < 0) { nx = -nx; ny = -ny; }
      const bw = Math.max(String(name || '').length, vch) * CH, bh = (name ? 15 : 0) + (val ? (live ? 22 : 15) : 0);
      const d = half + bw / 2 * Math.abs(nx) + bh / 2 * Math.abs(ny) + 5, bx = mx + nx * d, top = my + ny * d - bh / 2;
      if (name) t += SK.txt(bx, top + 11, name);
      if (val) t += live ? SK.ed(v, k, bx, top + bh - 6) : SK.txt(bx, top + bh - 3, val, 'middle', 'k-t k-v');
    } else if (Math.abs(dy) / len > 0.94) {          /* upright: name and value beside it, on the right unless opt.left */
      const sd = opt.left ? -1 : 1, off = (half + 7) * sd, an = opt.left ? 'end' : 'start';
      if (name) t += SK.txt(mx + off, my - 6, name, an);
      if (val) t += live ? SK.ed(v, k, mx + off + 5 * sd, my + 15, an) : SK.txt(mx + off, my + 11, val, an, 'k-t k-v');
    } else {                                         /* name on the upper side, value on the lower, each clear of a sloping part */
      let nx = -dy / len, ny = dx / len; if (ny > 0) { nx = -nx; ny = -ny; }
      const at = (chars, side, hh) => { const d = half + chars * CH / 2 * Math.abs(nx) + hh * Math.abs(ny) + 4; return [mx + side * nx * d, my + side * ny * d]; };
      if (name) { const q = at(String(name).length, 1, 6); t += SK.txt(q[0], q[1] + 4, name); }
      if (val) { const q = at(live ? v._lab[k].length + 2 : String(val).length, -1, live ? 11 : 6); t += live ? SK.ed(v, k, q[0], q[1] + 5) : SK.txt(q[0], q[1] + 4, val, 'middle', 'k-t k-v'); }
    }
    SK.xmap = keep;
    return `<g transform="translate(${r2(x1)} ${r2(y1)}) rotate(${r2(ang)})">${s}</g>${t}`;
  },
  /* op-amp body. Inputs at (x, y-15) and (x, y+15), output at (x+60, y). plusTop puts the non-inverting input on top. */
  opamp(x, y, plusTop) {
    x = r2(SK.mx(x)); const keep = SK.xmap; SK.xmap = null;
    const s = `<path class="k-b" d="M${x} ${y - 32}V${y + 32}L${x + 60} ${y}Z"/>` + SK.txt(x + 9, y - 11, plusTop ? '+' : '−', 'middle', 'k-t') + SK.txt(x + 9, y + 19, plusTop ? '−' : '+', 'middle', 'k-t');
    SK.xmap = keep; return s;
  }
};
