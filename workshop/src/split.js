/* Cut parts that are bigger than the printer into pieces that go back together */
export function addSplit(K) {
  const { U, D, box, cyl } = K, off2 = (s, d) => K.off(s, d);
  const cuts = (lo, hi, max) => { const n = Math.max(1, Math.ceil((hi - lo) / max - 1e-6)); return Array.from({ length: n - 1 }, (_, i) => lo + (hi - lo) * (i + 1) / n); };
  /* inside test at a cut face: slice the solid on the plane, return its 2D section in (u,v) */
  const section = (m, ax, pos) => { const r = ax === 0 ? m.translate(-pos, 0, 0).rotate(0, -90, 0) : ax === 1 ? m.translate(0, -pos, 0).rotate(90, 0, 0) : m.translate(0, 0, -pos); return r.slice(0); };
  // maps a point in the section back to 3D
  const back = (ax, pos, u, v) => ax === 0 ? [pos, v, u] : ax === 1 ? [u, pos, v] : [u, v, pos];
  const alongAxis = (m, ax) => ax === 0 ? m.rotate(0, 90, 0) : ax === 1 ? m.rotate(-90, 0, 0) : m;
  /* joints: 'dowel' pins, 'dovetail' (flat parts), 'magnet', 'none' */
  const splitBodies = (bodies, size, { joint = 'auto', gap = .15, pin = 5, label = false, count = null } = {}) => {
    let all = U(bodies.map(b => b.m)), B = K.bb(all); const lim = size.map(s => s - .5); const C = [cuts(B.x0, B.x1, lim[0]), cuts(B.y0, B.y1, lim[1]), cuts(B.z0, B.z1, lim[2])]; if (count) [0, 1, 2].forEach(a => { const n = count[a] || 1, lo = [B.x0, B.y0, B.z0][a], hi = [B.x1, B.y1, B.z1][a]; if (n > 1) C[a] = Array.from({ length: n - 1 }, (_, i) => lo + (hi - lo) * (i + 1) / n); });
    const flat = B.h <= 14; if (joint === 'auto') joint = flat ? 'dovetail' : 'dowel'; let pins = 0; const pinSizes = new Map();
    let list = [{ bodies: bodies.map(b => ({ ...b })), idx: [0, 0, 0] }];
    for (let ax = 0; ax < 3; ax++) C[ax].forEach((pos, ci) => {
      const next = [];
      for (const pc of list) {
        const a = pc.bodies.map(b => { const n = [0, 0, 0]; n[ax] = 1; const [p, q] = b.m.splitByPlane(n, pos); return { b, p, q }; }); const hiM = U(a.map(x => x.p)), loM = U(a.map(x => x.q)); if (hiM.isEmpty() || loM.isEmpty() || hiM.volume() < 1 || loM.volume() < 1) { next.push(hiM.isEmpty() || hiM.volume() < 1 ? { ...pc, bodies: a.map(x => ({ ...x.b, m: x.q })).filter(x => !x.m.isEmpty()) } : { bodies: a.map(x => ({ ...x.b, m: x.p })).filter(x => !x.m.isEmpty()), idx: pc.idx.map((v, k) => k === ax ? v + 1 : v) }); continue; }
        let addLo = null, cutHi = null, cutBoth = null; const sec = section(U(pc.bodies.map(b => b.m)), ax, pos);
        if (joint === 'dovetail' && ax < 2) { // 2D tabs from the low side into the high side, clipped to the solid
          const s = sec.bounds(), lo = ax === 0 ? s.min[1] : s.min[0], hi = ax === 0 ? s.max[1] : s.max[0], len = hi - lo, n = Math.max(1, Math.floor(len / 34)), w = Math.min(14, len / n * .42), dp = Math.min(9, w * .75); const tab = o => K.poly([[-1, -w * .36 - o], [dp + o, -w * .56 - o], [dp + o, w * .56 + o], [-1, w * .36 + o]]); const P = []; for (let i = 0; i < n; i++) { const t = lo + len * (i + .5) / n; const c2 = K.U2(sec); const uv = ax === 0 ? K.rect(400, w * 1.25).translate(0, t) : K.rect(w * 1.25, 400).translate(t, 0); if (c2.intersect(uv).area() < w * B.h * .35) continue; P.push(t); }
          const mk = o => U(P.map(t => { const x = K.ext(tab(o), B.h + 20, B.z0 - 10); return ax === 0 ? x.translate(pos, t, 0) : x.rotate(0, 0, 90).translate(t, pos, 0); })); if (P.length) { addLo = mk(0); cutHi = mk(gap); } }
        else if (joint !== 'none') { // pins or magnets where the section is thick enough
          const r = joint === 'magnet' ? 3.05 : null; let rr = pin / 2, inner = K.off(sec, -(rr + 1.6)); if (joint !== 'magnet') while (inner.isEmpty() && rr > 1.25) { rr -= .25; inner = K.off(sec, -(rr + 1.1)); } else { rr = r; inner = K.off(sec, -(rr + 1.2)); }
          const pts = []; for (const isl of inner.isEmpty() ? [] : inner.decompose()) { const b = K.bounds2(isl); const cand = []; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) { const q = [b.x0 + b.w * i / 14, b.y0 + b.h * j / 14]; if (isl.windingNumber([q])[0]) cand.push(q); } if (!cand.length) { const q = isl.toPolygons()[0][0]; cand.push(q); } const want = Math.min(6, Math.max(isl.area() > 300 ? 2 : 1, Math.round(Math.max(b.w, b.h) / 60) + 1)); let ch = [cand.reduce((m, q) => q[0] + q[1] < m[0] + m[1] ? q : m)]; while (ch.length < want) { let bst = null, bd = 0; for (const q of cand) { const d = Math.min(...ch.map(z => Math.hypot(z[0] - q[0], z[1] - q[1]))); if (d > bd) { bd = d; bst = q; } } if (!bst || bd < rr * 4) break; ch.push(bst); } pts.push(...ch); }
          const dep = joint === 'magnet' ? 2.2 : 8; if (pts.length) { cutBoth = U(pts.map(([u, v]) => { const q = back(ax, pos, u, v); return alongAxis(K.M.cylinder(dep * 2, rr + (joint === 'magnet' ? .05 : gap), rr + (joint === 'magnet' ? .05 : gap), 32, true), ax).translate(q[0], q[1], q[2]); })); if (joint === 'dowel') { pins += pts.length; pinSizes.set(rr, (pinSizes.get(rr) || 0) + pts.length); } else pins += pts.length * 2; } }
        const mod = (x, side) => { let m = side ? x.p : x.q; if (cutBoth) m = m.subtract(cutBoth); if (cutHi && side) m = m.subtract(cutHi); if (addLo && !side) m = m.add(x.b.m.intersect(addLo)); return { ...x.b, m }; };
        next.push({ bodies: a.map(x => mod(x, 0)).filter(x => !x.m.isEmpty()), idx: pc.idx }, { bodies: a.map(x => mod(x, 1)).filter(x => !x.m.isEmpty()), idx: pc.idx.map((v, k) => k === ax ? v + 1 : v) });
      }
      list = next;
    });
    if (label && list.length > 1) for (const pc of list) { /* engrave the piece name on one of its cut faces */
      const u = U(pc.bodies.map(b => b.m)); let done = false; for (const ax of [2, 0, 1]) { if (done || pc.idx[ax] === 0) continue; const pos = C[ax][pc.idx[ax] - 1]; const s = section(u, ax, pos + .3); const inn = off2(s, -4.5); if (inn.isEmpty()) continue; const q = inn.decompose().sort((a, b) => b.area() - a.area())[0], c = q.toPolygons()[0][0], bq = K.bounds2(q), ctr = q.windingNumber([[bq.cx, bq.cy]])[0] ? [bq.cx, bq.cy] : c; const t = K.text(tag(pc.idx), { font: 'montserrat', size: 5 }); if (!t.translate(...ctr).subtract(s).isEmpty()) continue; let m = K.ext(t.mirror([1, 0]), 1.2, -.6); m = ax === 0 ? m.rotate(0, 90, 0).rotate(90, 0, 0) : ax === 1 ? m.rotate(-90, 0, 0) : m; const p3 = back(ax, pos, ctr[0], ctr[1]); m = m.translate(...p3); pc.bodies = pc.bodies.map(b => ({ ...b, m: D(b.m, m) })); done = true; } }
    return { pieces: list, joint, pins, pinSizes, B };
  };
  const tag = i => String.fromCharCode(65 + i[0]) + (i[1] + 1) + (i[2] ? '-' + (i[2] + 1) : '');
  const splitPart = (part, size, o = {}) => {
    const r = splitBodies(part.bodies, size, o), out = []; if (r.pieces.length < 2) return [part];
    /* a cut can leave separate islands in one block: give each its own piece */
    r.pieces = r.pieces.flatMap(pc => { const u = U(pc.bodies.map(b => b.m)), L = u.decompose().filter(q => q.volume() > 4); if (L.length < 2) return [pc]; return L.map((q, i) => ({ ...pc, sub: String.fromCharCode(97 + i), bodies: pc.bodies.map(b => ({ ...b, m: pc.bodies.length === 1 ? q : b.m.intersect(q) })).filter(b => !b.m.isEmpty()) })); });
    r.pieces.forEach((pc, i) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9; for (const b of pc.bodies) { const q = K.bb(b.m); x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); y0 = Math.min(y0, q.y0); y1 = Math.max(y1, q.y1); z0 = Math.min(z0, q.z0); } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; out.push({ ...part, name: `${part.name} ${tag(pc.idx)}${pc.sub || ''}`, bodies: pc.bodies.map(b => ({ ...b, m: b.m.translate(-cx, -cy, -z0) })), asm: part.asm.map(m => mulT(m, cx, cy, z0)), split: true }); });
    if (r.joint === 'dowel') for (const [rr, c] of r.pinSizes) out.push({ name: `Joining pin ${(rr * 2).toFixed(1)} mm`, qty: c * part.qty, asm: [], hideAsm: true, bodies: [{ m: K.hull(cyl(rr - .6, 15.4, rr - .6), cyl(rr, 14.2, rr, .6)), color: part.bodies[0].color, name: 'Pin' }] });
    return out;
  };
  const mulT = (m, x, y, z) => { const o = m.slice(); o[12] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[13] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[14] = m[2] * x + m[6] * y + m[10] * z + m[14]; return o; };
  Object.assign(K, { splitBodies, splitPart, mulT });
}
