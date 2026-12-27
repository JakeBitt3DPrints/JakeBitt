/* Tiny vocabulary for describing a tool's controls. Every tool = { id, name, cat, desc, ui:[...], build(p, K) } */
export const S = (label, o = {}) => ({ t: 'sec', label, ...o });
export const N = (k, label, def, min, max, step = 1, o = {}) => ({ t: 'num', k, label, def, min, max, step, unit: 'mm', ...o });
export const X = (k, label, def, min, max, step = 1, o = {}) => N(k, label, def, min, max, step, { unit: '', ...o });      // plain count
export const G = (k, label, def, min, max, step = 1, o = {}) => N(k, label, def, min, max, step, { unit: '°', ...o });     // angle
export const T = (k, label, def, o = {}) => ({ t: 'text', k, label, def, ...o });
export const TA = (k, label, def, o = {}) => ({ t: 'area', k, label, def, ...o });
export const B = (k, label, def, o = {}) => ({ t: 'bool', k, label, def, ...o });
export const O = (k, label, def, opts, o = {}) => ({ t: 'opt', k, label, def, opts: Array.isArray(opts) ? opts.map(v => Array.isArray(v) ? v : [v, v]) : Object.entries(opts), ...o });
export const CO = (k, label, def, o = {}) => ({ t: 'color', k, label, def, ...o });
export const F = (k, def = 'fredoka', o = {}) => ({ t: 'font', k, label: 'Font', def, ...o });
export const IMG = (k, label, sample = 'logo', o = {}) => ({ t: 'img', k, label, def: null, sample, ...o });
export const MS = (k = 'mesh', label = '3D file', o = {}) => ({ t: 'mesh', k, label, def: null, ...o });
export const LI = (k, label, def, fields, o = {}) => ({ t: 'list', k, label, def, fields, ...o });
export const GRID = (k, label, def, o = {}) => ({ t: 'grid', k, label, def, ...o });
export const c = { ink: '#20242c', white: '#f4f3ee', sky: '#7cc4ef', coral: '#f0705a', gold: '#e9b949', mint: '#76c7a4', plum: '#8a6bd1', sand: '#d9c3a0', grey: '#8b93a1', silver: '#c3c9d1', red: '#d6453d', green: '#3f9b63', pink: '#f29bb7', orange: '#f08a3c', navy: '#2a4a7c', wood: '#a9744f', clear: '#dfeef7', teal: '#2f8f92', blue: '#3f7fd1', cream: '#f0e6d2' };
export const FIT = (o = {}) => N('fit', 'Fit gap', .25, .05, .8, .05, { help: 'Space between parts that go together. Raise it if your prints come out tight.', ...o });

/* ---- shared building blocks ---- */
export const fillHoles = (K, cs) => { const p = cs.toPolygons().filter(r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a > 0; }); return p.length ? K.C.nonZero(p) : K.EMPTY2(); };
/* one connected backing shape behind any artwork */
export const backing = (K, cs, margin, { fill = true, bridge = 4 } = {}) => {
  let b = K.off(cs, margin); b = K.roundIn(b, margin * .8); if (fill) b = fillHoles(K, b); let g = 0;
  while (b.decompose().length > 1 && g++ < 12) { const L = b.decompose().sort((p, q) => q.area() - p.area()), A = K.bounds2(L[0]); let best = null, bd = 1e9; const PA = L[0].toPolygons().flat(); for (const o of L.slice(1)) for (const q of o.toPolygons().flat()) for (const p of PA) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; best = [p, q]; } } if (!best) break; const e = Math.max(.5, bridge), dx = best[1][0] - best[0][0], dy = best[1][1] - best[0][1], l = Math.hypot(dx, dy) || 1; b = b.add(K.line2([[best[0][0] - dx / l * e, best[0][1] - dy / l * e], [best[1][0] + dx / l * e, best[1][1] + dy / l * e]], e)); }
  return b;
};
/* put artwork on the top face: raised, flush inlay (two colours, smooth face) or engraved */
export const FIN = (def = 'raised', o = {}) => O('fin', 'Lettering', def, { raised: 'Raised', inlay: 'Flush inlay', engrave: 'Engraved' }, o);
export const deco = (K, base, zTop, arts, mode = 'raised', depth = .8) => {
  const bodies = []; let b = base;
  for (const a of arts) { if (!a || !a.cs || a.cs.isEmpty()) continue; const m = a.mode || mode, d = a.depth || depth; if (m === 'raised') bodies.push(K.body(K.ext(a.cs, d + .01, zTop - .01), a.color, a.name || 'Lettering')); else { const s = K.ext(a.cs, d + 1, zTop - d); b = b.subtract(s); if (m === 'inlay') bodies.push(K.body(K.ext(a.cs, d, zTop - d), a.color, a.name || 'Lettering')); } }
  return { base: b, bodies };
};
export const MOUNT = (def = 'none', o = {}) => O('mount', 'Hanging', def, { none: 'None', keyhole: 'Keyhole slots', holes: 'Screw holes', magnet: 'Magnet pockets', loop: 'Hanging loop' }, o);
/* cut mounts in the back (z=0). pts = positions */
export const mounts = (K, solid, cs, kind, th, { mag = 10.2, magH = 2.1 } = {}) => {
  if (!kind || kind === 'none') return solid; const b = K.bounds2(cs), wide = b.w > 70;
  const inside = (x, y, r) => K.circle(r, 16).translate(x, y).subtract(cs).isEmpty(); const find = (x0, ty) => { for (let q = 0; q < 24; q++) for (const s of [1, -1]) { const x = x0 + s * q * b.w / 60; for (let j = 0; j < 14; j++) { const y = ty - j * b.h / 22; if (inside(x, y, 6.4)) return [x, y]; } } return null; };
  const P = (wide ? [find(b.cx - b.w * .3, b.y1 - 9), find(b.cx + b.w * .3, b.y1 - 9)] : [find(b.cx, b.y1 - 9)]).filter(Boolean); if (P.length === 2) { const y = Math.min(P[0][1], P[1][1]); if (inside(P[0][0], y, 5) && inside(P[1][0], y, 5)) P[0][1] = P[1][1] = y; }
  if (kind === 'keyhole') return th < 3 ? solid : K.D(solid, P.map(([x, y]) => K.keyhole(7.4, 3.8, Math.min(th - 1, 3.2), 6, Math.min(1.2, th * .3)).translate(x, y - 5, 0)));
  if (kind === 'holes') return K.D(solid, P.map(([x, y]) => K.cyl(2.2, th + 20, 2.2, -5).translate(x, y, 0)));
  if (kind === 'magnet') { const Q = [...P, find(b.cx, b.y0 + b.h * .35)].filter(Boolean); return K.D(solid, Q.map(([x, y]) => K.cyl(mag / 2, Math.min(magH, th - .8) + 1, mag / 2, -1).translate(x, y, 0))); }
  return solid;
};
export const loop2 = (K, r = 5, hole = 2.4) => K.circle(r).subtract(K.circle(hole));
/* library of simple icons, size = largest dimension */
export const ICONS = { none: 'None', heart: 'Heart', star: 'Star', paw: 'Paw', bone: 'Bone', house: 'House', crown: 'Crown', sun: 'Sun', moon: 'Moon', cloud: 'Cloud', bolt: 'Lightning', music: 'Music note', flower: 'Flower', leaf: 'Leaf', snow: 'Snowflake', tree: 'Pine tree', anchor: 'Anchor', arrow: 'Arrow', check: 'Check', coffee: 'Coffee cup', fish: 'Fish', dino: 'Dinosaur', car: 'Car', rocket: 'Rocket', mountain: 'Mountains', wifi: 'Wi-Fi', phone: 'Phone', mail: 'Envelope' };
export const icon = (K, name, size) => {
  const { circle, rect, poly, line2, U2, star, ngon, ellipse } = K; let s = null; const R = (x, y, w, h, r) => rect(w, h, r).translate(x, y), Ci = (x, y, r) => circle(r, 40).translate(x, y);
  switch (name) {
    case 'heart': s = K.heart(20); break; case 'star': s = K.roundOut(star(5, 10, 4.4), .5); break;
    case 'paw': s = U2(ellipse(5, 4).translate(0, -3), Ci(0, -4.4, 3.6), ellipse(1.9, 2.6).rotate(20).translate(-6.4, 1.2), ellipse(1.9, 2.6).rotate(-20).translate(6.4, 1.2), ellipse(2, 2.8).rotate(6).translate(-2.4, 5), ellipse(2, 2.8).rotate(-6).translate(2.4, 5)); break;
    case 'bone': s = U2(R(0, 0, 14, 5), Ci(-7, 2.6, 3.1), Ci(-7, -2.6, 3.1), Ci(7, 2.6, 3.1), Ci(7, -2.6, 3.1)); break;
    case 'house': s = U2(poly([[-10, 0], [10, 0], [0, 9]]), R(0, -4.5, 14, 9), R(5, 5.5, 2.4, 6)).subtract(R(0, -5.6, 4, 6.8)); break;
    case 'crown': s = U2(poly([[-9, -6], [9, -6], [10, 5], [4.6, 0], [0, 8], [-4.6, 0], [-10, 5]]), Ci(-10, 5.6, 1.4), Ci(10, 5.6, 1.4), Ci(0, 8.6, 1.6)); break;
    case 'sun': s = U2(Ci(0, 0, 5), ...Array.from({ length: 8 }, (_, i) => R(8.4, 0, 4, 1.9, .9).rotate(i * 45))); break;
    case 'moon': s = Ci(0, 0, 9).subtract(Ci(4.6, 2.4, 7.6)); break;
    case 'cloud': s = U2(Ci(-5, -1, 4), Ci(0, 2, 5.4), Ci(5.6, -.6, 4.2), R(0, -3.2, 15, 3.8, 1.8)); break;
    case 'bolt': s = poly([[2, 10], [-6, -1.4], [-.8, -1.4], [-2.4, -10], [6.4, 2.2], [1, 2.2], [4.6, 10]]); break;
    case 'music': s = U2(ellipse(3.2, 2.4).rotate(18).translate(-5, -6), ellipse(3.2, 2.4).rotate(18).translate(5, -4.4), R(-2.6, 1, 1.5, 14), R(7.4, 2.6, 1.5, 14), poly([[-3.3, 7], [8.1, 9.6], [8.1, 6], [-3.3, 3.6]])); break;
    case 'flower': s = U2(...Array.from({ length: 6 }, (_, i) => ellipse(4.2, 2.7).translate(6, 0).rotate(i * 60)), Ci(0, 0, 3)).subtract(Ci(0, 0, 2)); break;
    case 'leaf': s = Ci(-4.6, 0, 9).intersect(Ci(4.6, 0, 9)).rotate(-35).subtract(line2([[-3.6, -5.2], [2.4, 3.6]], .9)).add(line2([[-3.6, -5.2], [-6, -9]], 1.5)); break;
    case 'snow': s = U2(...Array.from({ length: 6 }, (_, i) => U2(line2([[0, 0], [0, 10]], 1.5), line2([[-3, 8.6], [0, 5.6], [3, 8.6]], 1.3), line2([[-2.2, 5], [0, 2.8], [2.2, 5]], 1.2)).rotate(i * 60))); break;
    case 'tree': s = U2(poly([[-4.6, 3.4], [4.6, 3.4], [0, 10]]), poly([[-6.4, -1.4], [6.4, -1.4], [0, 6.4]]), poly([[-8.2, -6.6], [8.2, -6.6], [0, 2.4]]), R(0, -8.2, 2.6, 3.6)); break;
    case 'anchor': s = U2(K.circle(2.6).subtract(circle(1.2)).translate(0, 7.4), R(0, -1.6, 1.9, 14), R(0, 3.2, 8, 1.8, .8), line2(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1.08 + i / 14 * .84); return [7.4 * Math.cos(a), -1 + 7.4 * Math.sin(a)]; }), 1.9), poly([[-9.6, -2.6], [-5, -2.6], [-7.8, 1.4]]), poly([[9.6, -2.6], [5, -2.6], [7.8, 1.4]])); break;
    case 'arrow': s = U2(R(-2.6, 0, 13, 4), poly([[2, -7], [10, 0], [2, 7]])); break; case 'check': s = line2([[-8, 0], [-2.4, -6], [8.6, 6.4]], 3.4); break;
    case 'coffee': s = U2(poly([[-8, 3], [5.6, 3], [4.2, -8], [-6.6, -8]]), K.circle(3.6).subtract(circle(2)).translate(6, -1.6), line2([[-4.4, 5], [-3.4, 6.8], [-4.6, 8.4], [-3.6, 10]], 1.3), line2([[1, 5], [2, 6.8], [.8, 8.4], [1.8, 10]], 1.3)); break;
    case 'fish': s = U2(ellipse(7.4, 4.6), poly([[5, 0], [11, 5], [11, -5]])).subtract(Ci(-4, 1, 1)); break;
    case 'dino': s = K.roundOut(U2(poly([[-10, -6.4], [-4, -3.6], [-3.6, -9], [-1, -9], [-.4, -5.4], [2.4, -5.4], [2.8, -9], [5.4, -9], [5.4, -2.6], [6.4, 2.6], [10, 3], [10.4, 7], [3.4, 8], [1.4, 3.4], [-2, .8], [-6, -2.4]]), poly([[-1.6, 1.4], [-3.4, 4], [.2, 3]]), poly([[.4, 3.6], [-1, 6.6], [2.4, 5.6]]), poly([[-5, -1.4], [-7, .6], [-3, .2]])), .5).subtract(Ci(6.4, 6, .7)); break;
    case 'car': s = U2(R(0, -2, 20, 5, 2), poly([[-6.6, 0], [-3.8, 5], [3.4, 5], [7, 0]]), Ci(-5.4, -4.6, 2.5), Ci(5.4, -4.6, 2.5)).subtract(U2(Ci(-5.4, -4.6, 1), Ci(5.4, -4.6, 1), poly([[-4.6, .8], [-2.8, 3.8], [-.7, 3.8], [-.7, .8]]), poly([[.7, .8], [.7, 3.8], [2.8, 3.8], [5, .8]]))); break;
    case 'rocket': s = U2(ellipse(3.8, 9), poly([[-3.4, -1], [-7.4, -6.6], [-2.6, -5.4]]), poly([[3.4, -1], [7.4, -6.6], [2.6, -5.4]]), poly([[-1.9, -8], [1.9, -8], [0, -12]])).subtract(Ci(0, 2.4, 1.6)); break;
    case 'mountain': s = poly([[-10.5, -6], [-3.6, 6.4], [.4, -.6], [3, 3], [10.5, -6]]).subtract(poly([[-5.4, 1.6], [-3.6, 3.2], [-2.4, 2], [-1, 3], [-.2, 1], [-3.6, 9], [-7, 1]]).intersect(poly([[-4.9, 2.6], [-2, 2.6], [-3.5, 5.2]]))); break;
    case 'wifi': { const arc = r => line2(Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (.25 + i / 40); return [r * Math.cos(a), r * Math.sin(a) - 6]; }), 1.9); s = U2(Ci(0, -5.6, 1.7), arc(5.4), arc(9.2), arc(13)); break; }
    case 'phone': s = rect(11, 20, 2.4).subtract(U2(rect(8.6, 14, .6).translate(0, .8), Ci(0, -8.2, .9))); break;
    case 'mail': s = rect(20, 14, 1.6).subtract(line2([[-9, 5.6], [0, -1.6], [9, 5.6]], 1.3)); break;
    default: return K.EMPTY2();
  }
  return K.fit2(s, size, size);
};
/* outline shapes used by tags, signs, coasters... */
export const SHAPES = { round: 'Rounded', rect: 'Square corners', pill: 'Pill', oval: 'Oval', circle: 'Circle', hex: 'Hexagon', oct: 'Octagon', shield: 'Shield', banner: 'Ribbon', plaque: 'Plaque', scallop: 'Scallop', heart: 'Heart', star: 'Star', bone: 'Bone', ticket: 'Ticket', arrowr: 'Arrow' };
export const shape = (K, k, w, h, r = 6) => {
  const { rect, poly, circle, U2 } = K; const S2 = cs => { const b = K.bounds2(cs); return cs.translate(-b.cx, -b.cy).scale([w / b.w, h / b.h]); };
  switch (k) { case 'rect': return rect(w, h); case 'pill': return rect(w, h, Math.min(w, h) / 2 - .01); case 'oval': return K.ellipse(w / 2, h / 2); case 'circle': return circle(Math.min(w, h) / 2);
    case 'hex': return K.roundOut(poly([[-w / 2, 0], [-w / 2 + h * .29, -h / 2], [w / 2 - h * .29, -h / 2], [w / 2, 0], [w / 2 - h * .29, h / 2], [-w / 2 + h * .29, h / 2]]), Math.min(2, r)); case 'oct': { const q = Math.min(w, h) * .22; return poly([[-w / 2 + q, -h / 2], [w / 2 - q, -h / 2], [w / 2, -h / 2 + q], [w / 2, h / 2 - q], [w / 2 - q, h / 2], [-w / 2 + q, h / 2], [-w / 2, h / 2 - q], [-w / 2, -h / 2 + q]]); }
    case 'shield': { const p = [[-1, 1], [-1, -.1]]; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([-1 + t, -.1 - .9 * Math.sin(t * Math.PI / 2) ** 1.15]); } for (let i = 11; i >= 0; i--) { const t = i / 12; p.push([1 - t, -.1 - .9 * Math.sin(t * Math.PI / 2) ** 1.15]); } p.push([1, 1], [.5, .9], [0, 1], [-.5, .9]); return S2(K.roundOut(poly(p).scale([20, 20]), .6)); }
    case 'banner': { const q = Math.min(w * .1, h * .5); return poly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - q, 0], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 + q, 0]]); }
    case 'plaque': { const q = Math.min(w, h) * .16; return rect(w, h).subtract(U2([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => circle(q, 40).translate(x * w / 2, y * h / 2)))); }
    case 'scallop': { const n = Math.max(3, Math.round(w / 9)), m = Math.max(2, Math.round(h / 9)), a = w / (n + .4), b = h / (m + .4), L = [rect(w - a * .9, h - b * .9)]; for (let i = 0; i < n; i++) for (const s of [-1, 1]) L.push(K.ellipse(a * .55, b * .55).translate((i - (n - 1) / 2) * a, s * (h / 2 - b * .55))); for (let i = 0; i < m; i++) for (const s of [-1, 1]) L.push(K.ellipse(a * .55, b * .55).translate(s * (w / 2 - a * .55), (i - (m - 1) / 2) * b)); return S2(U2(L)); }
    case 'heart': return S2(K.heart(40)); case 'star': return S2(K.roundOut(K.star(5, 20, 11), 1)); case 'bone': { const q = h * .3; return S2(K.roundIn(U2(rect(w - q * 2, h * .62), [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => circle(q, 48).translate(x * (w / 2 - q), y * (h / 2 - q)))), 2)); }
    case 'ticket': { const q = h * .16; return rect(w, h, 1.5).subtract(U2(circle(q, 32).translate(-w / 2, 0), circle(q, 32).translate(w / 2, 0))); } case 'arrowr': return K.roundOut(poly([[-w / 2, -h / 2], [w / 2 - h / 2, -h / 2], [w / 2, 0], [w / 2 - h / 2, h / 2], [-w / 2, h / 2]]), 1);
    default: return rect(w, h, r); }
};
export const linesOf = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
/* lay flat parts out in the assembled view */
export const spread = (K, items, gap = 6, cols = 0) => { const n = items.length, cc = cols || Math.ceil(Math.sqrt(n)); const w = Math.max(...items.map(i => i.w)) + gap, h = Math.max(...items.map(i => i.h)) + gap, rows = Math.ceil(n / cc); return items.map((_, i) => K.mat(((i % cc) - (cc - 1) / 2) * w, -((i / cc | 0) - (rows - 1) / 2) * h, 0)); };
export const bbPart = (K, bodies) => { let r = null; for (const b of bodies) { const q = K.bb(b.m || b); r = r ? { x0: Math.min(r.x0, q.x0), y0: Math.min(r.y0, q.y0), x1: Math.max(r.x1, q.x1), y1: Math.max(r.y1, q.y1), z0: Math.min(r.z0, q.z0), z1: Math.max(r.z1, q.z1) } : { ...q }; } return { ...r, w: r.x1 - r.x0, h: r.y1 - r.y0 }; };
export const layoutBatch = (K, parts, cols) => { const m = spread(K, parts.map(p => bbPart(K, p.bodies)), 5, cols || (parts.length > 3 ? 2 : 1)); parts.forEach((p, i) => { p.asm = [m[i]]; }); return parts; };
/* ---- layouts: {cw:[...], rh:[...], m:[{c,r,w,h}], k:{'c,r':kind}} -> rectangles, rows listed from the back/top ---- */
export const grid = (cols, rows, m = [], k = {}) => ({ cw: Array.isArray(cols) ? cols : Array(cols).fill(1), rh: Array.isArray(rows) ? rows : Array(rows).fill(1), m, k });
export const cellsOf = (g, W, D) => { const cum = a => { const s = a.reduce((x, y) => x + y, 0); let q = 0; return [0, ...a.map(v => (q += v) / s)]; }; const X = cum(g.cw), Y = cum(g.rh), nc = g.cw.length, nr = g.rh.length, used = new Set(), out = []; const add = (c0, r, w, h) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) used.add((c0 + i) + ',' + (r + j)); out.push({ c: c0, r, w, h, kind: (g.k || {})[c0 + ',' + r] || '', x0: X[c0] * W - W / 2, x1: X[c0 + w] * W - W / 2, y1: D / 2 - Y[r] * D, y0: D / 2 - Y[r + h] * D }); }; for (const q of g.m || []) if (q.c + q.w <= nc && q.r + q.h <= nr) add(q.c, q.r, q.w, q.h); for (let r = 0; r < nr; r++) for (let i = 0; i < nc; i++) if (!used.has(i + ',' + r)) add(i, r, 1, 1); return out.sort((a, b) => a.r - b.r || a.c - b.c); };
/* open-top bin with softened inside corners, optional scoop and label shelf */
export const bin = (K, { w, d, h, r = 4, wall = 1.6, floor = 1.2, scoop = false, label = false, notch = 0, pat = 'none', taper = 0 }) => {
  const iw = w - 2 * wall, id = d - 2 * wall, ir = Math.max(.6, r - wall), f = Math.min(1.6, iw / 6, id / 6); let inner = K.hull(K.ext(K.rect(iw - 2 * f, id - 2 * f, Math.max(.4, ir - f * .4)), .01, floor), K.ext(K.rect(iw, id, ir), h, floor + f)); const outer = K.rbox(w, d, h, r, .5, 0);
  if (scoop) { const R = Math.min(h - floor - 2, id * .45, 22); inner = inner.subtract(K.D(K.box(iw + 1, R, R, 0, -id / 2 + R / 2, floor), K.cyl(R, iw + 4).translate(0, 0, -iw / 2 - 2).rotate(0, 90, 0).translate(0, -id / 2 + R, floor + R))); }
  if (label) { const L = Math.min(12, id * .3); inner = inner.subtract(K.ext(K.poly([[id / 2 + .2, h - 1.2 - L], [id / 2 + .2, h - .8], [id / 2 - L, h - .8], [id / 2 - L, h - 1.8]]), iw + 1).rotate(90, 0, 90).translate(-iw / 2 - .5, 0, 0)); }
  let m = K.D(outer, inner); if (notch) m = m.subtract(K.ext(K.rect(w * notch, h, Math.min(8, w * notch / 3)).translate(0, h), 300).rotate(90, 0, 0).translate(0, 100, 0).intersect(K.box(w, d / 2, 300, 0, -d / 4 - wall, h * .45)));
  if (pat !== 'none' && h > 26) { const P = (len, z) => K.ext(K.pattern2(pat, len, h - 16, 9, 2), 600).rotate(90, 0, z).translate(z ? -300 : 0, z ? 0 : 300, h / 2 + 1); m = K.D(m, P(w - 2 * r - 6, 0).intersect(K.U(K.box(w, wall * 2 + .2, h, 0, d / 2), K.box(w, wall * 2 + .2, h, 0, -d / 2))), P(d - 2 * r - 6, 90).intersect(K.U(K.box(wall * 2 + .2, d, h, w / 2), K.box(wall * 2 + .2, d, h, -w / 2)))); }
  return m;
};
export const TINTS = [c.sky, c.coral, c.gold, c.mint, c.plum, c.sand, c.pink, c.teal];
