/* Geometry kernel for the workshop. Every solid goes through Manifold, so results are watertight by construction. */
export function makeKernel(wasm, fonts) {
  const { Manifold: M, CrossSection: C, Mesh } = wasm;
  /* ---- memory: remember every wasm object so a build can be freed in one go ---- */
  let pool = new Set();
  const keep = r => { if (r instanceof M || r instanceof C) pool.add(r); else if (Array.isArray(r) && (r[0] instanceof M || r[0] instanceof C)) r.forEach(x => pool.add(x)); return r; };
  for (const cls of [M, C]) {
    if (cls.__tracked) continue;
    for (const k of Object.getOwnPropertyNames(cls.prototype)) {
      if (k === 'constructor' || k === 'delete' || k[0] === '_') continue;
      const d = Object.getOwnPropertyDescriptor(cls.prototype, k); if (typeof d.value !== 'function' || !d.writable) continue;
      const f = d.value; cls.prototype[k] = cls === M && (k === 'add' || k === 'subtract') ? function (o) { if (o.isEmpty()) return this; if (k === 'add' && this.isEmpty()) return o; return api._keep(f.call(this, o)); } : function (...a) { return api._keep(f.apply(this, a)); };
    }
    for (const k of Object.getOwnPropertyNames(cls)) { if (typeof cls[k] !== 'function' || k === 'prototype' || k[0] === '_') continue; const f = cls[k]; try { cls[k] = (...a) => api._keep(f.apply(cls, a)); } catch (e) { /* read only */ } }
    cls.__tracked = true;
  }
  const PI = Math.PI, TAU = PI * 2, rad = d => d * PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const segs = r => Math.ceil(clamp(TAU * Math.max(r, .1) / .7, 24, 160) / 4) * 4;
  const EMPTY2 = () => keep(new C([]));
  const EMPTY3 = () => M.cube([1, 1, 1]).intersect(M.cube([1, 1, 1]).translate(5, 0, 0));
  const flat = a => a.flat(Infinity).filter(Boolean);

  /* ---------- 2D ---------- */
  const poly = (pts, rule) => rule === 'evenodd' ? C.evenOdd(Array.isArray(pts[0][0]) ? pts : [pts]) : C.nonZero(Array.isArray(pts[0][0]) ? pts : [pts]);
  const rect = (w, h, r = 0) => { r = clamp(r, 0, Math.min(w, h) / 2 - .001); if (r < .05) return C.square([w, h], true); return C.square([w - 2 * r, h - 2 * r], true).offset(r, 'Round', 2, segs(r)); };
  const rectAt = (x0, y0, x1, y1, r) => rect(x1 - x0, y1 - y0, r).translate((x0 + x1) / 2, (y0 + y1) / 2);
  const circle = (r, n) => C.circle(r, n || segs(r));
  const ngon = (n, r, rot = 0) => poly(Array.from({ length: n }, (_, i) => { const a = rad(rot) + i * TAU / n; return [r * Math.cos(a), r * Math.sin(a)]; }));
  const ellipse = (a, b) => circle(1, segs(Math.max(a, b))).scale([a, b]);
  const star = (n, r1, r2, rot = 90) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = rad(rot) + i * PI / n, r = i % 2 ? r2 : r1; return [r * Math.cos(a), r * Math.sin(a)]; }));
  const heart = (w) => { const p = []; const N = 96; for (let i = 0; i < N; i++) { const t = i / N * TAU; p.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]); } p.reverse(); const c = poly(p), b = c.bounds(), s = w / (b.max[0] - b.min[0]); return c.translate(0, -(b.max[1] + b.min[1]) / 2).scale([s, s]); };
  const off = (cs, d, j = 'Round') => cs.offset(d, j, 2, segs(Math.abs(d)));
  const smooth = (cs, r) => off(off(off(cs, r), -2 * r), r);
  const roundOut = (cs, r) => off(off(cs, -r), r);
  const roundIn = (cs, r) => off(off(cs, r), -r);
  const U2 = (...a) => { a = flat(a).filter(c => !c.isEmpty()); return a.length ? (a.length === 1 ? a[0] : C.union(a)) : EMPTY2(); };
  const bounds2 = cs => { const b = cs.bounds(); return { x0: b.min[0], y0: b.min[1], x1: b.max[0], y1: b.max[1], w: b.max[0] - b.min[0], h: b.max[1] - b.min[1], cx: (b.min[0] + b.max[0]) / 2, cy: (b.min[1] + b.max[1]) / 2 }; };
  const center2 = cs => { if (cs.isEmpty()) return cs; const b = bounds2(cs); return cs.translate(-b.cx, -b.cy); };
  const fit2 = (cs, w, h, grow = true) => { if (cs.isEmpty()) return cs; const b = bounds2(cs); let s = Math.min(w / (b.w || 1), h / (b.h || 1)); if (!grow) s = Math.min(1, s); return cs.translate(-b.cx, -b.cy).scale([s, s]); };
  const line2 = (pts, w, closed) => { const r = w / 2, out = [], n = pts.length, c = circle(r, Math.max(12, segs(r) / 2 | 0)); const m = closed ? n : n - 1; for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % n]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue; const nx = -dy / l * r, ny = dx / l * r; out.push(poly([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]])); out.push(c.translate(a[0], a[1])); } if (!closed && n) out.push(c.translate(pts[n - 1][0], pts[n - 1][1])); return U2(out); };
  const ring2 = (cs, inn, o = 0) => off(cs, o).subtract(off(cs, -inn));

  /* ---------- text ---------- */
  const flattenPath = (d, sx, ox, oy, q) => {
    const re = /([MLCQZ])([^MLCQZ]*)/g; let m, cur = [], cx = 0, cy = 0; const out = [];
    while ((m = re.exec(d))) {
      const v = m[2].trim() ? m[2].trim().split(/\s+/).map(Number) : [];
      if (m[1] === 'M') { if (cur.length > 2) out.push(cur); cur = [[v[0], v[1]]]; cx = v[0]; cy = v[1]; }
      else if (m[1] === 'L') { cur.push([v[0], v[1]]); cx = v[0]; cy = v[1]; }
      else if (m[1] === 'Q') { const L = Math.hypot(v[0] - cx, v[1] - cy) + Math.hypot(v[2] - v[0], v[3] - v[1]); const n = clamp(Math.ceil(Math.sqrt(L * sx) * q), 2, 14); for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.push([u * u * cx + 2 * u * t * v[0] + t * t * v[2], u * u * cy + 2 * u * t * v[1] + t * t * v[3]]); } cx = v[2]; cy = v[3]; }
      else if (m[1] === 'C') { const L = Math.hypot(v[0] - cx, v[1] - cy) + Math.hypot(v[2] - v[0], v[3] - v[1]) + Math.hypot(v[4] - v[2], v[5] - v[3]); const n = clamp(Math.ceil(Math.sqrt(L * sx) * q * 1.2), 3, 18); for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.push([u ** 3 * cx + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t ** 3 * v[4], u ** 3 * cy + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t ** 3 * v[5]]); } cx = v[4]; cy = v[5]; }
      else if (cur.length > 2) { out.push(cur); cur = []; }
    }
    if (cur.length > 2) out.push(cur);
    return out.map(c => c.map(([x, y]) => [x * sx + ox, y * sx + oy]));
  };
  const gcache = new Map();
  /* size = cap height in mm. Returns per-letter CrossSections laid out on a baseline. */
  const letters = (str, { font = 'fredoka', size = 10, spacing = 0, upper = false } = {}) => {
    const f = fonts[font] || fonts.fredoka || Object.values(fonts)[0], s = size / f.cap, out = []; let x = 0, prev = '';
    if (upper) str = str.toUpperCase();
    for (const ch of str) {
      const g = f.g[ch] || (ch === ' ' ? [300, ''] : f.g[ch.normalize('NFD')[0]] || f.g['?']); if (!g) continue;
      if (prev) x += (f.k[prev + ch] || 0) * s;
      if (g[1]) { const key = font + '|' + ch + '|' + size.toFixed(3); let rings = gcache.get(key); if (!rings) { rings = flattenPath(g[1], s, 0, 0, 1.6); if (gcache.size > 600) gcache.clear(); gcache.set(key, rings); } if (rings.length) out.push({ ch, x, adv: g[0] * s, cs: C.nonZero(rings).translate(x, 0) }); }
      x += g[0] * s + spacing; prev = ch;
    }
    return { list: out, width: x - spacing };
  };
  const text = (str, o = {}) => {
    const { size = 10, lineH = 1.45, align = 'center', valign = 'middle', bold = 0, arc = 0 } = o;
    const lines = String(str == null ? '' : str).split('\n'); const all = [];
    lines.forEach((ln, i) => {
      const L = letters(ln, o); if (!L.list.length) return;
      let items = L.list;
      if (arc) { // arc = radius; positive curves over the top, negative under the bottom
        const R = Math.abs(arc);
        all.push(U2(items.map(g => { const m = g.x + g.adv / 2 - L.width / 2, a = m / R; const c = g.cs.translate(-(g.x + g.adv / 2), 0); return arc > 0 ? c.translate(0, R).rotate(-a * 180 / PI) : c.translate(0, -R).rotate(a * 180 / PI); }))); return;
      }
      const w = L.width, ox = align === 'left' ? 0 : align === 'right' ? -w : -w / 2;
      all.push(U2(items.map(g => g.cs)).translate(ox, -i * size * lineH));
    });
    let r = U2(all); if (r.isEmpty()) return r;
    if (!arc && valign === 'middle') r = r.translate(0, (lines.length - 1) * size * lineH / 2 - size / 2);
    if (bold) r = off(r, bold);
    return r;
  };
  const textFit = (str, w, h, o = {}) => { const t = text(str, { ...o, size: 20 }); return o.bold ? off(fit2(t, w - 2 * o.bold, h - 2 * o.bold), o.bold) : fit2(t, w, h); };

  /* ---------- 3D ---------- */
  const ext = (cs, h, z = 0) => { const m = cs.isEmpty() || h <= 0 ? EMPTY3() : cs.extrude(h); return z ? m.translate(0, 0, z) : m; };
  const box = (w, d, h, x = 0, y = 0, z = 0) => !(w > 0 && d > 0 && h > 0) ? EMPTY3() : M.cube([w, d, h]).translate(x - w / 2, y - d / 2, z);
  const boxAt = (x0, y0, z0, x1, y1, z1) => !(x1 > x0 && y1 > y0 && z1 > z0) ? EMPTY3() : M.cube([x1 - x0, y1 - y0, z1 - z0]).translate(x0, y0, z0);
  const cyl = (r, h, r2 = r, z = 0, n) => { if (!(h > 0) || !(r > 0 || r2 > 0)) return EMPTY3(); const m = M.cylinder(h, Math.max(0, r), Math.max(0, r2), n || segs(Math.max(r, r2))); return z ? m.translate(0, 0, z) : m; };
  const sphere = (r, n) => M.sphere(r, n || segs(r));
  /* evaluate booleans right away: long lazy chains can trip an assertion inside the library */
  const now = m => { m.numTri(); return m; };
  const solid = a => flat(a).filter(m => !m.isEmpty()); /* empty operands in a batch crash the library */
  const U = (...a) => { a = solid(a); return a.length ? (a.length === 1 ? a[0] : now(M.union(a))) : EMPTY3(); };
  const D = (a, ...b) => { b = solid(b); return b.length ? now(a.subtract(b.length === 1 ? b[0] : now(M.union(b)))) : a; };
  const I = (a, b) => now(a.intersect(b));
  const hull = (...a) => { a = solid(a); return a.length ? now(M.hull(a)) : EMPTY3(); };
  const move = (m, x = 0, y = 0, z = 0) => m.translate(x, y, z);
  /* keep the biggest chunk, plus anything else standing on the plate */
  const mainPiece = (m, onlyOne) => { const L = m.decompose(); if (L.length < 2) return m; L.sort((a, b) => b.volume() - a.volume()); const v = L[0].volume(), z = bb(m).z0; return U(L.filter((q, i) => !i || (!onlyOne && q.volume() > v * .002 && bb(q).z0 < z + .05))); };
  const bb = m => { const b = m.boundingBox(); return { x0: b.min[0], y0: b.min[1], z0: b.min[2], x1: b.max[0], y1: b.max[1], z1: b.max[2], w: b.max[0] - b.min[0], d: b.max[1] - b.min[1], h: b.max[2] - b.min[2], cx: (b.min[0] + b.max[0]) / 2, cy: (b.min[1] + b.max[1]) / 2, cz: (b.min[2] + b.max[2]) / 2 }; };
  const floor = m => { if (m.isEmpty()) throw new Error('Nothing is left with these settings. Try less extreme values.'); const b = bb(m); return m.translate(-b.cx, -b.cy, -b.z0); };
  /* prism with chamfered bottom/top edges; any outline (steps follow layer lines) */
  const prism = (cs, h, { bot = 0, top = 0, z = 0 } = {}) => {
    if (cs.isEmpty()) return EMPTY3(); bot = Math.min(bot, h * .45); top = Math.min(top, h * .45);
    if (!bot && !top) return ext(cs, h, z);
    const st = .2, L = [ext(cs, h - bot - top, z + bot)];
    const layer = (d, z0, hh) => { const c = cs.offset(-d, 'Miter', 2); if (!c.isEmpty()) L.push(ext(c, hh, z0)); };
    if (bot) { const n = Math.max(1, Math.round(bot / st)), q = bot / n; for (let i = 0; i < n; i++) layer(bot - q * (i + .5), z + i * q, q + (i === n - 1 ? .01 : .01)); }
    if (top) { const n = Math.max(1, Math.round(top / st)), q = top / n; for (let i = 0; i < n; i++) layer(q * (i + .5), z + h - top + i * q - .01, q + .01); }
    return U(L);
  };
  /* rounded box: hull of discs for real chamfers */
  const rbox = (w, d, h, r = 3, ch = 0, cht = ch) => { r = clamp(r, .01, Math.min(w, d) / 2 - .01); if (!ch && !cht) return ext(rect(w, d, r), h); const L = [ext(rect(w, d, r), h - ch - cht, ch)]; const e = .01; if (ch) L.push(ext(rect(w - 2 * ch, d - 2 * ch, Math.max(.2, r - ch)), e)); if (cht) L.push(ext(rect(w - 2 * cht, d - 2 * cht, Math.max(.2, r - cht)), e, h - e)); return hull(L); };
  const fillet = (w, d, h, r) => { r = Math.min(r, w / 2 - .01, d / 2 - .01, h / 2 - .01); const s = sphere(r, 24); return hull([-1, 1].flatMap(i => [-1, 1].flatMap(j => [0, 1].map(k => s.translate(i * (w / 2 - r), j * (d / 2 - r), k ? h - r : r))))); };
  const revolve = (pts, n, deg = 360) => { const cs = Array.isArray(pts) ? poly(pts) : pts; const b = bounds2(cs); return cs.revolve(n || segs(b.x1), deg); };

  /* mesh from indexed triangles */
  const mesh = (verts, tris) => { const m = new Mesh({ numProp: 3, vertProperties: verts instanceof Float32Array ? verts : new Float32Array(verts), triVerts: tris instanceof Uint32Array ? tris : new Uint32Array(tris) }); return keep(new M(m)); };
  /* loft through rings of equal length (each ring CCW seen from the end of the path) */
  const loft = (rings, { closed = false } = {}) => {
    const n = rings[0].length, k = rings.length, v = new Float32Array(n * k * 3), t = []; let o = 0;
    for (const r of rings) for (const p of r) { v[o++] = p[0]; v[o++] = p[1]; v[o++] = p[2]; }
    const m = closed ? k : k - 1;
    for (let i = 0; i < m; i++) { const a = i * n, b = ((i + 1) % k) * n; for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; t.push(a + j, a + j2, b + j2, a + j, b + j2, b + j); } }
    if (!closed) {
      const cap = (r, base, flip) => { // project on dominant plane
        let nx = 0, ny = 0, nz = 0; for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); let f = az >= ax && az >= ay ? (nz > 0 ? p => [p[0], p[1]] : p => [p[1], p[0]]) : ax >= ay ? (nx > 0 ? p => [p[1], p[2]] : p => [p[2], p[1]]) : (ny > 0 ? p => [p[2], p[0]] : p => [p[0], p[2]]);
        for (const q of wasm.triangulate([r.map(f)])) flip ? t.push(base + q[0], base + q[2], base + q[1]) : t.push(base + q[0], base + q[1], base + q[2]);
      };
      cap(rings[0], 0, true); cap(rings[k - 1], (k - 1) * n, false);
    }
    const r0 = mesh(v, new Uint32Array(t)); if (r0.volume() >= 0) return r0; for (let i = 0; i < t.length; i += 3) { const q = t[i + 1]; t[i + 1] = t[i + 2]; t[i + 2] = q; } return mesh(v, new Uint32Array(t));
  };
  /* sweep a CCW 2D profile along a 3D path with a parallel-transport frame */
  const sweep = (prof, path, { closed = false, up, scale, twist = 0 } = {}) => {
    const n = path.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const T = path.map((p, i) => norm(closed ? sub(path[(i + 1) % n], path[(i - 1 + n) % n]) : sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])));
    let u = up ? norm(up) : (Math.abs(T[0][2]) < .9 ? [0, 0, 1] : [1, 0, 0]); u = norm(sub(u, T[0].map(q => q * dot(u, T[0]))));
    const rings = [], F = [];
    for (let i = 0; i < n; i++) { if (up) { const q = norm(up); u = norm(sub(q, T[i].map(k => k * dot(q, T[i])))); } else if (i) u = norm(sub(u, T[i].map(k => k * dot(u, T[i])))); F.push(u); }
    let fix = 0; if (closed && !up) { const e = norm(sub(F[n - 1], T[0].map(k => k * dot(F[n - 1], T[0])))); fix = Math.atan2(dot(cross(e, F[0]), T[0]), dot(e, F[0])); }
    for (let i = 0; i < n; i++) { const v = F[i], w = cross(v, T[i]), a = rad(twist) * i / (n - 1) + fix * i / n, c = Math.cos(a), s = Math.sin(a), k = scale ? scale(i / (n - 1)) : 1; rings.push(prof.map(([x, y]) => { const X = (x * c - y * s) * k, Y = (x * s + y * c) * k; return [path[i][0] + w[0] * X + v[0] * Y, path[i][1] + w[1] * X + v[1] * Y, path[i][2] + w[2] * X + v[2] * Y]; })); }
    return loft(rings, { closed });
  };
  const circlePts = (r, n = 24, rot = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(rot + i * TAU / n), r * Math.sin(rot + i * TAU / n)]);
  const tubePath = (path, r, o = {}) => sweep(circlePts(r, o.n || 20), path, o);

  /* radial height field: solid bounded by r(theta,z); threads, vases, lampshades... inner = null for solid or function for a hollow wall (open both ends) */
  const radial = (R, h, { n = 128, m = 64, zs, inner = null, floor: fl = 0, xy } = {}) => {
    const Z = zs || Array.from({ length: m + 1 }, (_, i) => h * i / m), pt = xy || ((r, a) => [r * Math.cos(a), r * Math.sin(a)]);
    const ring = (f, z) => Array.from({ length: n }, (_, j) => { const a = j * TAU / n, q = pt(f(a, z), a, z); return [q[0], q[1], z]; });
    const outer = Z.map(z => ring(R, z)); if (!inner) return loft(outer);
    if (fl > 0) { const iz = [fl, ...Z.filter(z => z > fl + 1e-3)]; return D(loft(outer), loft([...iz.map(z => ring(inner, z)), ring(inner, h).map(p => [p[0], p[1], h + 1])])); }
    const v = [], t = [], K1 = Z.length; for (const z of Z) for (const p of ring(R, z)) v.push(...p); for (const z of Z) for (const p of ring(inner, z)) v.push(...p);
    const o2 = n * K1; for (let i = 0; i < K1 - 1; i++) for (let j = 0; j < n; j++) { const j2 = (j + 1) % n, a = i * n + j, b = i * n + j2, c = a + n, d = b + n; t.push(a, b, d, a, d, c, o2 + a, o2 + d, o2 + b, o2 + a, o2 + c, o2 + d); }
    for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; t.push(j, o2 + j2, j2, j, o2 + j, o2 + j2); const a = (K1 - 1) * n; t.push(a + j, a + j2, o2 + a + j2, a + j, o2 + a + j2, o2 + a + j); }
    return mesh(new Float32Array(v), new Uint32Array(t));
  };
  /* screw thread as one closed height field. d = major diameter */
  const thread = (d, pitch, h, { depth = pitch * .54, starts = 1, taper = true, flat: fl = .25, n = 72 } = {}) => {
    const per = 12, m = Math.max(8, Math.ceil(h / pitch * per)), R = d / 2;
    const prof = u => { u = u - Math.floor(u); const a = fl / 2, x = u < .5 ? u : 1 - u; return clamp((x - a) / (.5 - 2 * a), 0, 1); };
    return radial((a, z) => { const u = z / pitch - a * starts / TAU / 1; let dp = depth * prof(starts === 1 ? u : z / pitch - a * starts / TAU); let r = R - dp; if (taper) { const e = Math.min(z, h - z) / pitch; if (e < .8) r = Math.min(r, R - depth * (1 - e / .8)); } return Math.max(r, R - depth); }, h, { n, m });
  };
  const hexNut = (af, h) => ext(ngon(6, af / Math.sqrt(3), 30), h);
  const screwHole = (d, head, h, z0 = 0, countersink = true) => U(cyl(d / 2, h + 2, d / 2, z0 - 1), countersink ? cyl(d / 2, (head - d) / 2, head / 2, z0 + h - (head - d) / 2) : cyl(head / 2, Math.min(h * .55, 3.2) + .01, head / 2, z0 + h - Math.min(h * .55, 3.2)), cyl(head / 2, 40, head / 2, z0 + h - .001));
  /* keyhole hanger cut into the back (z = 0 face), slot runs +y */
  const keyhole = (head = 8.5, shank = 4.2, depth = 3.2, len = 9, lip = 1.4) => U(cyl(head / 2, depth + .5, head / 2, -.5), ext(rect(shank, len, shank / 2 - .01).translate(0, len / 2), depth + .5, -.5), hull(cyl(head / 2, depth - lip, head / 2, lip), cyl(head / 2, depth - lip, head / 2, lip).translate(0, len - shank / 2, 0)));
  /* 2D honeycomb etc. used for vents and grids: list of hole centres inside a rectangle */
  const hexCenters = (w, h, p) => { const o = [], dy = p * Math.sqrt(3) / 2, ny = Math.ceil(h / dy / 2) + 1, nx = Math.ceil(w / p / 2) + 1; for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) o.push([i * p + (j & 1 ? p / 2 : 0), j * dy]); return o; };
  const pattern2 = (kind, w, h, size = 8, web = 1.6) => {
    const area = rect(w, h); let holes = [];
    if (kind === 'hex') holes = hexCenters(w, h, size).map(([x, y]) => ngon(6, (size - web) / Math.sqrt(3), 30).translate(x, y));
    else if (kind === 'dots') holes = hexCenters(w, h, size).map(([x, y]) => circle((size - web) / 2, 20).translate(x, y));
    else if (kind === 'slots') { const n = Math.floor(w / size); for (let i = 0; i < n; i++) holes.push(rect(size - web, h, (size - web) / 2 - .01).translate((i - (n - 1) / 2) * size, 0)); }
    else if (kind === 'diamond') { const nx = Math.ceil(w / size) + 1, ny = Math.ceil(h / size) + 1; for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) if ((i + j) % 2 === 0) holes.push(C.square([(size - web) * .72, (size - web) * .72], true).rotate(45).scale([1, 1]).translate(i * size / 1.95, j * size / 1.95)); }
    else if (kind === 'tri') { const s = size * 1.35, H = s * Math.sqrt(3) / 2, nx = Math.ceil(w / s) + 2, ny = Math.ceil(h / H / 2) + 1, r = s / Math.sqrt(3) - web; for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) { const x = i * s / 2, up = (i + j) & 1; holes.push(ngon(3, r, up ? 90 : -90).translate(x, j * H + (up ? -H / 6 : H / 6))); } }
    else if (kind === 'wave') { const n = Math.ceil(h / size) + 1; for (let j = -n; j <= n; j++) { const pts = []; for (let x = -w / 2 - 10; x <= w / 2 + 10; x += 1.5) pts.push([x, j * size + Math.sin(x / size * 1.6) * size * .32]); holes.push(line2(pts, Math.max(.6, size - web - size * .28))); } }
    else return EMPTY2();
    return U2(holes).intersect(area);
  };
  /* height map -> solid tile. f(u,v) gives thickness; u,v in 0..1 */
  const heightTile = (w, h, nx, ny, f, base = 0) => {
    const v = new Float32Array((nx + 1) * (ny + 1) * 6), t = []; let o = 0; const N = (nx + 1) * (ny + 1);
    for (let k = 0; k < 2; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { v[o++] = w * (i / nx - .5); v[o++] = h * (j / ny - .5); v[o++] = k ? f(i / nx, j / ny) : base; }
    const id = (i, j, k) => k * N + j * (nx + 1) + i;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { t.push(id(i, j, 1), id(i + 1, j, 1), id(i + 1, j + 1, 1), id(i, j, 1), id(i + 1, j + 1, 1), id(i, j + 1, 1), id(i, j, 0), id(i + 1, j + 1, 0), id(i + 1, j, 0), id(i, j, 0), id(i, j + 1, 0), id(i + 1, j + 1, 0)); }
    for (let i = 0; i < nx; i++) t.push(id(i, 0, 0), id(i + 1, 0, 0), id(i + 1, 0, 1), id(i, 0, 0), id(i + 1, 0, 1), id(i, 0, 1), id(i, ny, 0), id(i + 1, ny, 1), id(i + 1, ny, 0), id(i, ny, 0), id(i, ny, 1), id(i + 1, ny, 1));
    for (let j = 0; j < ny; j++) t.push(id(0, j, 0), id(0, j + 1, 1), id(0, j + 1, 0), id(0, j, 0), id(0, j, 1), id(0, j + 1, 1), id(nx, j, 0), id(nx, j + 1, 0), id(nx, j + 1, 1), id(nx, j, 0), id(nx, j + 1, 1), id(nx, j, 1));
    return mesh(v, new Uint32Array(t));
  };

  /* wrap flat art (x = around, y = up) onto a cylinder of radius R, between radii R+a and R+b */
  const wrap = (cs, R, a, b, res = 1) => cs.isEmpty() ? EMPTY3() : ext(cs, 1).refineToLength(res).warp(v => { const t = v[0] / R, r = R + (v[2] > .5 ? b : a), y = v[1]; v[0] = r * Math.cos(t); v[1] = r * Math.sin(t); v[2] = y; });
  /* ---------- parts & placement ---------- */
  const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const a = rad(rx), b = rad(ry), c = rad(rz), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); return [cc * cb, sc * cb, -sb, 0, cc * sb * sa - sc * ca, sc * sb * sa + cc * ca, cb * sa, 0, cc * sb * ca + sc * sa, sc * sb * ca - cc * sa, cb * ca, 0, x, y, z, 1]; };
  const body = (m, color, name) => ({ m, color, name });
  /* part(name, body | [bodies] | solid, {qty, asm:[mat], color}) */
  const part = (name, b, o = {}) => ({ name, bodies: (Array.isArray(b) ? b : [b]).filter(Boolean).map(x => x instanceof M ? { m: x, color: o.color || '#9bd7ff', name } : x).filter(x => !x.m.isEmpty()), qty: o.qty || (o.asm ? o.asm.length : 1), asm: o.asm || [mat()], ...o });

  const api = { M, C, Mesh, wasm, fonts, PI, TAU, rad, clamp, lerp, segs, EMPTY2, EMPTY3, poly, rect, rectAt, circle, ngon, ellipse, star, heart, off, smooth, roundOut, roundIn, U2, bounds2, center2, fit2, line2, ring2, letters, text, textFit, ext, box, boxAt, cyl, sphere, U, D, I, hull, move, bb, floor, mainPiece, prism, rbox, fillet, revolve, mesh, loft, sweep, circlePts, tubePath, radial, thread, hexNut, screwHole, keyhole, hexCenters, pattern2, wrap, heightTile, mat, body, part,
    _keep: keep, free() { for (const o of pool) { try { o.delete(); } catch (e) { /* gone */ } } pool = new Set(); } };
  const drop = p => { for (const o of p) { try { o.delete(); } catch (e) { /* gone */ } } };
  api.swap = () => { const p = pool; pool = new Set(); return p; }; api.drop = drop; api.restore = p => { pool = p; };
  M.__api = api;
  return api;
}
