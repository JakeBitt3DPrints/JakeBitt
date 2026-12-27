/* Pictures -> outlines, colour layers and height maps */
export function addImage(K) {
  const { C, clamp } = K;
  const sampleCache = {};
  const px = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x / w * 2 - 1, 1 - y / h * 2); const o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3] == null ? 255 : c[3]; } return { w, h, data: d }; };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  /* built-in example pictures, drawn in code */
  const sample = (kind) => {
    if (sampleCache[kind]) return sampleCache[kind]; let r;
    if (kind === 'photo') r = px(420, 300, (x, y) => {
      let c = mix([250, 214, 170], [92, 132, 190], ss(-.2, 1, y)); const sd = Math.hypot(x * 1.4 - .55, y - .42); c = mix(c, [255, 250, 232], 1 - ss(.15, .17, sd)); c = mix(c, [255, 236, 200], .5 * (1 - ss(.17, .55, sd)));
      const layers = [[.18, .3, 2.1, .6, [150, 160, 190]], [-.08, .24, 3.1, 2.2, [105, 122, 152]], [-.3, .15, 4.3, 4.1, [62, 86, 104]]];
      for (const [b, a, f, p, col] of layers) { const h = b + a * (Math.sin(x * f + p) * .6 + Math.sin(x * f * 2.3 + p * 2) * .28 + Math.sin(x * f * 6.1 + p) * .08); c = mix(c, col, 1 - ss(h - .008, h + .008, y)); if (y < h) c = mix(c, [255, 255, 255], .16 * ss(h - .3, h, y)); }
      const w = -.55 + .02 * Math.sin(x * 9); if (y < w) c = mix([120, 160, 190], [40, 66, 96], ss(w, -1, y)).map(v => v + 16 * Math.sin(y * 90 + Math.sin(x * 12) * 2));
      for (const [tx, th, ty] of [[-.78, .62, -.62], [-.6, .46, -.6], [-.92, .5, -.64], [.86, .56, -.63], [.7, .4, -.6]]) { const q = (y - ty) / th; if (q > 0 && q < 1) { const tier = (q * 5) % 1, half = th * .26 * (1 - q) * (1.15 - .4 * tier); if (Math.abs((x - tx) * 1.4) < half) c = mix([24, 44, 42], [44, 74, 60], ss(-half, half, (x - tx) * 1.4)); } }
      return c;
    });
    else if (kind === 'logo') { // geometric fox, 4 flat colours on transparent
      const inP = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
      const O1 = [232, 118, 46], O2 = [196, 84, 34], W0 = [248, 244, 234], K0 = [34, 34, 42]; const L = [[[[-.02, .3], [.3, .38], [.72, .88], [.84, .3], [.8, -.05], [0, -.86], [-.02, -.86]], O1], [[[.84, .3], [.8, -.05], [.36, -.42], [.52, .12]], O2], [[[.72, .88], [.84, .3], [.5, .46]], K0], [[[.8, -.05], [.44, -.02], [.2, -.3], [.11, -.62], [-.02, -.62], [-.02, -.9], [.06, -.86]], W0], [[[.18, .06], [.46, .16], [.34, -.02]], K0], [[[-.02, -.62], [.13, -.62], [.07, -.8], [0, -.88], [-.02, -.88]], K0]];
      r = px(480, 480, (x, y) => { let c = [0, 0, 0, 0]; const X = Math.abs(x) * 1.02; for (const [P, q] of L) if (inP(P, X, y * 1.02)) c = [...q, 255]; return c; });
    }
    else r = px(400, 400, (x, y) => { // sitting cat silhouette
      const e = (cx, cy, a, b, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot), X = (x - cx) * c + (y - cy) * s, Y = -(x - cx) * s + (y - cy) * c; return (X / a) ** 2 + (Y / b) ** 2 < 1; };
      const tri = (ax, ay, bx, by, cx, cy) => { const s = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry); const a = s(x, y, ax, ay, bx, by), b = s(x, y, bx, by, cx, cy), c = s(x, y, cx, cy, ax, ay); return !((a < 0 || b < 0 || c < 0) && (a > 0 || b > 0 || c > 0)); };
      const tail = (() => { const a = Math.atan2(y + .52, x - .42), R = Math.hypot(x - .42, y + .52); return Math.abs(R - .3) < .065 && a > -1.7 && a < 1.9; })();
      const on = e(0, .42, .3, .25) || tri(-.29, .46, -.25, .86, -.03, .62) || tri(.29, .46, .25, .86, .03, .62) || e(0, -.38, .37, .5) || e(0, .08, .22, .3) || e(-.17, -.82, .17, .1) || e(.17, -.82, .17, .1) || tail;
      return on ? [20, 20, 24] : [0, 0, 0, 0]; });
    return sampleCache[kind] = r;
  };
  const img = (v, kind) => v && v.data ? v : sample(kind || (v && v.sample) || 'logo');
  const lum = (d, o) => .2126 * d[o] + .7152 * d[o + 1] + .0722 * d[o + 2];
  const hasAlpha = im => { let n = 0; for (let i = 3; i < im.data.length; i += 4) if (im.data[i] < 128) n++; return n > im.w * im.h * .01; };
  const otsu = (im) => { const H = new Float64Array(256); let n = 0; for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] > 128) { H[lum(im.data, i) | 0]++; n++; } let sum = 0; for (let i = 0; i < 256; i++) sum += i * H[i]; let wb = 0, sb = 0, best = 0, t = 128; for (let i = 0; i < 256; i++) { wb += H[i]; if (!wb || wb === n) continue; sb += i * H[i]; const mb = sb / wb, mf = (sum - sb) / (n - wb), v = wb * (n - wb) * (mb - mf) ** 2; if (v > best) { best = v; t = i; } } return t; };
  const blur = (f, w, h, r) => { if (r < .3) return f; const passes = 2, rr = Math.max(1, Math.round(r)); let a = f, b = new Float32Array(f.length); for (let p = 0; p < passes; p++) { for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let i = -rr; i <= rr; i++) s += a[o + clamp(i, 0, w - 1)]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * rr + 1); s += a[o + Math.min(w - 1, x + rr + 1)] - a[o + Math.max(0, x - rr)]; } } const c = new Float32Array(f.length); for (let x = 0; x < w; x++) { let s = 0; for (let i = -rr; i <= rr; i++) s += b[clamp(i, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / (2 * rr + 1); s += b[Math.min(h - 1, y + rr + 1) * w + x] - b[Math.max(0, y - rr) * w + x]; } } a = c; } return a; };
  /* marching squares with linear interpolation; f>0.5 is inside. Returns closed rings in pixel units, y up */
  const contour = (f, w, h, lvl = .5) => {
    const W = w + 2, at = (x, y) => x < 1 || y < 1 || x > w || y > h ? 0 : f[(y - 1) * w + x - 1], next = new Map(), pt = new Map();
    const eh = (x, y) => (y * W + x) * 2, ev = (x, y) => (y * W + x) * 2 + 1;
    const P = (k, x0, y0, a, x1, y1, b) => { if (!pt.has(k)) { const t = clamp((lvl - a) / (b - a), .001, .999); pt.set(k, [x0 + (x1 - x0) * t - 1.5 + .5, h - (y0 + (y1 - y0) * t) + .5]); } return k; };
    for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1); const k = (a > lvl ? 1 : 0) | (b > lvl ? 2 : 0) | (c > lvl ? 4 : 0) | (d > lvl ? 8 : 0); if (k === 0 || k === 15) continue;
      const T = () => P(eh(x, y), x, y, a, x + 1, y, b), R = () => P(ev(x + 1, y), x + 1, y, b, x + 1, y + 1, c), B = () => P(eh(x, y + 1), x, y + 1, d, x + 1, y + 1, c), L = () => P(ev(x, y), x, y, a, x, y + 1, d);
      const s = (p, q) => next.set(p, q); const mid = (a + b + c + d) / 4 > lvl;
      switch (k) { case 1: s(T(), L()); break; case 2: s(R(), T()); break; case 3: s(R(), L()); break; case 4: s(B(), R()); break; case 5: if (mid) { s(T(), R()); s(B(), L()); } else { s(T(), L()); s(B(), R()); } break; case 6: s(B(), T()); break; case 7: s(B(), L()); break; case 8: s(L(), B()); break; case 9: s(T(), B()); break; case 10: if (mid) { s(L(), T()); s(R(), B()); } else { s(R(), T()); s(L(), B()); } break; case 11: s(R(), B()); break; case 12: s(L(), R()); break; case 13: s(T(), R()); break; case 14: s(L(), T()); break; }
    }
    const rings = []; while (next.size) { const st = next.keys().next().value; let k = st; const r = []; while (next.has(k)) { r.push(pt.get(k)); const n = next.get(k); next.delete(k); k = n; } if (r.length > 2) rings.push(r); }
    return rings;
  };
  const fieldShape = (f, w, h, { minArea = 6, tol = .35 } = {}) => { const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[i][1] - r[j][1]); return Math.abs(a / 2); }; const rs = contour(f, w, h).filter(r => area(r) > minArea); if (!rs.length) return K.EMPTY2(); return C.evenOdd(rs).simplify(tol); };
  /* silhouette of a picture as an outline, in pixels */
  const mask = (im, { thr = null, invert = false, soft = 1, mode = 'auto' } = {}) => {
    const { w, h, data } = im, f = new Float32Array(w * h), al = mode === 'alpha' || (mode === 'auto' && hasAlpha(im)); const t = thr == null ? otsu(im) : thr * 2.55;
    for (let i = 0; i < w * h; i++) { const a = data[i * 4 + 3] / 255; let v = al ? a : (lum(data, i * 4) < t ? 1 : 0) * a; if (!al) v = clamp((t - lum(data, i * 4)) / 40 + .5, 0, 1) * a; if (invert) v = (al ? 1 : a) - v; f[i] = v; }
    return { f: blur(f, w, h, soft), w, h };
  };
  const trace = (im, size, o = {}) => { const m = mask(im, o); const c = fieldShape(m.f, m.w, m.h, { minArea: o.minArea || 12, tol: .3 }); return c.isEmpty() ? c : K.fit2(c, size, o.height || size); };
  /* sRGB helpers */
  const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
  const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  const hex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const unhex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  /* reduce to k flat colours (k-means++ in Lab). Transparent pixels get label 255. */
  const quantize = (im, k, { palette = null, dropBg = false, smooth = 1 } = {}) => {
    const { w, h, data } = im, n = w * h, L = new Float32Array(n * 3), lb = new Uint8Array(n).fill(255), on = []; for (let i = 0; i < n; i++) if (data[i * 4 + 3] > 127) { const q = lab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); L.set(q, i * 3); on.push(i); }
    let cs; const dist = (i, c) => (L[i * 3] - c[0]) ** 2 + (L[i * 3 + 1] - c[1]) ** 2 + (L[i * 3 + 2] - c[2]) ** 2;
    if (!on.length) return { labels: lb, colors: [], w, h };
    if (palette) cs = palette.map(p => lab(...unhex(p)));
    else { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const S = []; const st = Math.max(1, Math.floor(on.length / 9000)); for (let i = 0; i < on.length; i += st) S.push(on[i]); cs = [[0, 1, 2].map(q => L[S[S.length >> 1] * 3 + q])]; while (cs.length < k) { let tot = 0; const d = S.map(i => { const m = Math.min(...cs.map(c => dist(i, c))); tot += m; return m; }); if (tot < 1) break; let r = rnd() * tot, j = 0; while (j < d.length - 1 && (r -= d[j]) > 0) j++; cs.push([L[S[j] * 3], L[S[j] * 3 + 1], L[S[j] * 3 + 2]]); } for (let it = 0; it < 14; it++) { const a = cs.map(() => [0, 0, 0, 0]); for (const i of S) { let b = 0, m = 1e9; cs.forEach((c, j) => { const d = dist(i, c); if (d < m) { m = d; b = j; } }); a[b][0] += L[i * 3]; a[b][1] += L[i * 3 + 1]; a[b][2] += L[i * 3 + 2]; a[b][3]++; } cs = cs.map((c, j) => a[j][3] ? [a[j][0] / a[j][3], a[j][1] / a[j][3], a[j][2] / a[j][3]] : c); } }
    const acc = cs.map(() => [0, 0, 0, 0]); for (const i of on) { let b = 0, m = 1e9; cs.forEach((c, j) => { const d = dist(i, c); if (d < m) { m = d; b = j; } }); lb[i] = b; for (let q = 0; q < 3; q++) acc[b][q] += data[i * 4 + q]; acc[b][3]++; }
    for (let p = 0; p < smooth; p++) { const src = lb.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (src[i] === 255) continue; const c = {}; let bk = src[i], bv = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const l = src[i + dy * w + dx]; if (l === 255) continue; const v = c[l] = (c[l] || 0) + 1; if (v > bv) { bv = v; bk = l; } } lb[i] = bk; } }
    let bg = -1; if (dropBg) { const c = {}; const add = i => { if (lb[i] !== 255) c[lb[i]] = (c[lb[i]] || 0) + 1; }; for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); } for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); } bg = +Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!isNaN(bg)) { const st = []; const push = i => { if (lb[i] === bg) { lb[i] = 255; st.push(i); } }; for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); } while (st.length) { const i = st.pop(), x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < n - w) push(i + w); } } }
    const colors = acc.map((a, j) => ({ hex: palette ? palette[j] : a[3] ? hex([a[0] / a[3], a[1] / a[3], a[2] / a[3]]) : '#888888', n: a[3], id: j }));
    return { labels: lb, colors, w, h };
  };
  /* flat colour regions that tile together without gaps or overlaps, fitted into size x size mm */
  const colorShapes = (q, size, { height = size, minArea = 14 } = {}) => {
    const { w, h, labels } = q, ind = l => { const f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = (l === null ? labels[i] !== 255 : labels[i] === l) ? 1 : 0; return blur(f, w, h, 1); };
    const sil = fieldShape(ind(null), w, h, { minArea }); if (sil.isEmpty()) return { sil, list: [] };
    const used = q.colors.filter(c => labels.includes(c.id)).sort((a, b) => b.n - a.n); let done = K.EMPTY2(); const list = [];
    used.slice(1).forEach(c => { let s = fieldShape(ind(c.id), w, h, { minArea }).intersect(sil).subtract(done); if (s.isEmpty()) return; done = done.add(s); list.push({ hex: c.hex, cs: s }); });
    if (used.length) list.unshift({ hex: used[0].hex, cs: sil.subtract(done) });
    const b = K.bounds2(sil), s = Math.min(size / b.w, height / b.h), T = c => c.translate(-b.cx, -b.cy).scale([s, s]).simplify(.02); return { sil: T(sil), list: list.map(l => ({ hex: l.hex, cs: T(l.cs) })), scale: s };
  };
  /* smooth greyscale sampler. returns f(u,v)->0..1 (v up), after brightness/contrast/gamma/invert */
  const tone = (im, { bright = 0, contrast = 0, gamma = 1, invert = false, soft = 0, crop = null, fill = 1 } = {}) => {
    const { w, h, data } = im; let f = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { const a = data[i * 4 + 3] / 255; f[i] = lum(data, i * 4) / 255 * a + fill * (1 - a); } if (soft) f = blur(f, w, h, soft);
    const c = 1 + contrast / 50, b = bright / 100; for (let i = 0; i < f.length; i++) { let v = clamp((f[i] - .5) * c + .5 + b, 0, 1); if (gamma !== 1) v = v ** (1 / gamma); f[i] = invert ? 1 - v : v; }
    let x0 = 0, y0 = 0, cw = w, ch = h; if (crop) { const ar = crop; if (w / h > ar) { cw = h * ar; x0 = (w - cw) / 2; } else { ch = w / ar; y0 = (h - ch) / 2; } }
    return (u, v) => { const x = clamp(x0 + u * cw - .5, 0, w - 1), y = clamp(y0 + (1 - v) * ch - .5, 0, h - 1), xi = Math.min(w - 2, x | 0), yi = Math.min(h - 2, y | 0), fx = x - xi, fy = y - yi, o = yi * w + xi; return (f[o] * (1 - fx) + f[o + 1] * fx) * (1 - fy) + (f[o + w] * (1 - fx) + f[o + w + 1] * fx) * fy; };
  };
  /* distance-to-edge lookup for a 2D shape (mm) */
  const edt1 = (f, n, d, v, z) => { let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; } };
  const distField = (cs, cell = .4) => {
    const b = K.bounds2(cs); cell = Math.max(cell, Math.max(b.w, b.h) / 900); const pad = 2, w = Math.ceil(b.w / cell) + 2 * pad, h = Math.ceil(b.h / cell) + 2 * pad, x0 = b.x0 - pad * cell, y0 = b.y0 - pad * cell, sq = new Float64Array(w * h).fill(1e12);
    // exact distance to boundary segments near the edge, propagated outward by EDT
    for (const ring of cs.toPolygons()) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const ax = (ring[j][0] - x0) / cell, ay = (ring[j][1] - y0) / cell, bx = (ring[i][0] - x0) / cell, by = (ring[i][1] - y0) / cell, l = Math.hypot(bx - ax, by - ay), n = Math.ceil(l * 2) + 1; for (let s = 0; s <= n; s++) { const px = ax + (bx - ax) * s / n, py = ay + (by - ay) * s / n; for (let gy = Math.floor(py); gy <= Math.floor(py) + 1; gy++) for (let gx = Math.floor(px); gx <= Math.floor(px) + 1; gx++) { if (gx < 0 || gy < 0 || gx >= w || gy >= h) continue; const d = (gx - px) ** 2 + (gy - py) ** 2, o = gy * w + gx; if (d < sq[o]) sq[o] = d; } } }
    const N = Math.max(w, h), f = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = sq[y * w + x]; edt1(f, h, d, v, z); for (let y = 0; y < h; y++) sq[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = sq[y * w + x]; edt1(f, w, d, v, z); for (let x = 0; x < w; x++) sq[y * w + x] = Math.sqrt(d[x]) * cell; }
    return (x, y) => { const X = clamp((x - x0) / cell, 0, w - 1.001), Y = clamp((y - y0) / cell, 0, h - 1.001), xi = X | 0, yi = Y | 0, a = X - xi, c = Y - yi, o = yi * w + xi; return (sq[o] * (1 - a) + sq[o + 1] * a) * (1 - c) + (sq[o + w] * (1 - a) + sq[o + w + 1] * a) * c; };
  };
  /* puffy solid: flat bottom, vertical edge, domed smooth top */
  const puff = (cs, h, { edge = h * .3, R = null, res = 1.1, tex = null } = {}) => {
    if (cs.isEmpty()) return K.EMPTY3(); const c2 = cs.simplify(.03), dist = distField(c2, .35), b = K.bounds2(c2); if (!R) { let m = 0; for (let i = 0; i < 4000; i++) { const x = b.x0 + b.w * ((i * .618034) % 1), y = b.y0 + b.h * ((i * .381966 * 1.618) % 1); if (c2.windingNumber) m = Math.max(m, 0); } R = h; }
    let m = K.ext(c2, 1).refineToLength(Math.max(res, Math.sqrt(b.w * b.h) / 130)); const top = h - edge;
    return m.warp(p => { if (p[2] > .5) { const d = Math.min(1, dist(p[0], p[1]) / R), q = Math.sqrt(1 - (1 - d) * (1 - d)); p[2] = edge + top * q + (tex ? tex(p[0], p[1], q) * Math.min(1, d * 3) : 0); } else p[2] = p[2] * 0; });
  };
  const noise2 = (() => { const p = new Uint8Array(512); let s = 1234; for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; const g = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }, F = t => t * t * t * (t * (t * 6 - 15) + 10); return (x, y, z = 0) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const a = X & 255, b = Y & 255, c = Z & 255, u = F(x), v = F(y), w = F(z), A = p[a] + b, AA = p[A] + c, AB = p[A + 1] + c, B = p[a + 1] + b, BA = p[B] + c, BB = p[B + 1] + c, L = (s, e, t) => s + (e - s) * t; return L(L(L(g(p[AA], x, y, z), g(p[BA], x - 1, y, z), u), L(g(p[AB], x, y - 1, z), g(p[BB], x - 1, y - 1, z), u), v), L(L(g(p[AA + 1], x, y, z - 1), g(p[BA + 1], x - 1, y, z - 1), u), L(g(p[AB + 1], x, y - 1, z - 1), g(p[BB + 1], x - 1, y - 1, z - 1), u), v), w); }; })();
  Object.assign(K, { img, sample, mask, trace, quantize, colorShapes, tone, fieldShape, contour, blurField: blur, distField, puff, noise: noise2, otsu, hasAlpha, lab, hex, unhex, edt1, lum });
}
