/* Multiphase powder diffraction engine: pattern calculation, whole-pattern refinement and phase search.
   Plain script; exposes globalThis.XRD. Runs in a page, a Web Worker or Node. No dependencies. */
globalThis.XRD_FACTORY = function (root) {
'use strict';
const RAD = Math.PI / 180;
const SOURCES = {
  Cu: { l1: 1.540593, l2: 1.544427 }, Co: { l1: 1.788996, l2: 1.792835 }, Mo: { l1: 0.709317, l2: 0.713607 },
  Cr: { l1: 2.289746, l2: 2.293663 }, Fe: { l1: 1.936042, l2: 1.939980 }, Ag: { l1: 0.559422, l2: 0.563813 },
};
let SF = {};
const setScattering = t => { SF = t; };

/* ---------- crystallography ---------- */
function recip(c) { // reciprocal metric tensor from a, b, c, alpha, beta, gamma
  const [a, b, d, al, be, ga] = c, ca = Math.cos(al * RAD), cb = Math.cos(be * RAD), cg = Math.cos(ga * RAD);
  const g = [a * a, b * b, d * d, a * b * cg, a * d * cb, b * d * ca]; // 11 22 33 12 13 23
  const det = g[0] * (g[1] * g[2] - g[5] * g[5]) - g[3] * (g[3] * g[2] - g[5] * g[4]) + g[4] * (g[3] * g[5] - g[1] * g[4]);
  return { V: Math.sqrt(det), G: [(g[1] * g[2] - g[5] ** 2) / det, (g[0] * g[2] - g[4] ** 2) / det, (g[0] * g[1] - g[3] ** 2) / det,
    (g[4] * g[5] - g[3] * g[2]) / det, (g[3] * g[5] - g[1] * g[4]) / det, (g[3] * g[4] - g[0] * g[5]) / det] };
}
const q2 = (G, h, k, l) => G[0] * h * h + G[1] * k * k + G[2] * l * l + 2 * (G[3] * h * k + G[4] * h * l + G[5] * k * l);

const FREE = { cubic: [[0, 1, 2]], tetragonal: [[0, 1], [2]], hexagonal: [[0, 1], [2]], trigonal: [[0, 1], [2]], rhombohedral: [[0, 1], [2]],
  orthorhombic: [[0], [1], [2]], monoclinic: [[0], [1], [2], [4]], triclinic: [[0], [1], [2], [3], [4], [5]] };
function systemOf(sg) {
  return sg >= 195 ? 'cubic' : sg >= 143 ? 'hexagonal' : sg >= 75 ? 'tetragonal' : sg >= 16 ? 'orthorhombic' : sg >= 3 ? 'monoclinic' : 'triclinic';
}
/* Which cell lengths and angles may change. A monoclinic cell has one free angle: usually beta, but some structures are
   described with gamma or alpha as the free one. */
function freeOf(ph) {
  const sys = systemOf(ph.sg); if (sys !== 'monoclinic') return FREE[sys];
  const off = j => Math.abs(ph.cell[j] - 90), j = [4, 5, 3].reduce((a, b) => off(b) > off(a) + 0.005 ? b : a);
  return [[0], [1], [2], [off(j) < 0.005 && /^[A-Z]11[^1]/.test(ph.sym || '') ? 5 : j]];
}
/* phase: {name, f, sg, sym, cell[6], atoms:{El:[[x,y,z,occ?],...]}} with every atom of the unit cell listed */
function massOf(ph) {
  let m = 0;
  for (const el in ph.atoms) for (const a of ph.atoms[el]) m += SF[el].m * (a[3] ?? 1);
  return m + SF.H.m * hiddenH(ph);
}
function countFormula(f) { // atoms per formula unit, or null when the text is not a plain formula
  const o = {}; let ok = true;
  const rec = (s, k) => { let i = 0; while (i < s.length) {
    if (s[i] === '(') { let d = 1, j = i + 1; while (j < s.length && d) { d += s[j] === '(' ? 1 : s[j] === ')' ? -1 : 0; j++; } const n = /^\d*\.?\d*/.exec(s.slice(j))[0]; if (d) { ok = false; return; } rec(s.slice(i + 1, j - 1), k * (n ? +n : 1)); i = j + n.length; continue; }
    const t = /^([A-Z][a-z]?)(\d*\.?\d*)/.exec(s.slice(i)); if (!t) { ok = false; return; } o[t[1]] = (o[t[1]] || 0) + k * (t[2] ? +t[2] : 1); i += t[0].length; } };
  rec(String(f || '').replace(/\s+/g, ''), 1); if (o.D) { o.H = (o.H || 0) + o.D; delete o.D; }
  return ok && Object.keys(o).length ? o : null;
}
/* X-ray structures often leave hydrogen out. It hardly scatters, but its mass counts in the weight percent:
   how many hydrogens per cell the formula has and the atom list lacks. */
function hiddenH(ph) {
  const c = countFormula(ph.f); if (!c || !c.H) return 0;
  const n = {}; for (const el in ph.atoms) n[el] = ph.atoms[el].reduce((s, a) => s + (a[3] ?? 1), 0);
  const z = Object.keys(c).filter(e => e !== 'H').map(e => (n[e] || 0) / c[e]); if (!z.length) return 0;
  const Z = z.reduce((a, b) => a + b, 0) / z.length; if (!Z || z.some(v => Math.abs(v / Z - 1) > 0.06)) return 0;
  return Math.max(0, Z * c.H - (n.H || 0));
}
function niceHkl(sys, m) { // the member a crystallographer would write for the family
  const c = m.map(([h, k, l]) => { const s = [[h, k, l], [-h, -k, -l]]; return s; }).flat();
  const neg = v => (v[0] < 0) + (v[1] < 0) + (v[2] < 0);
  c.sort((p, q) => neg(p) - neg(q) || (sys === 'cubic' ? (q[0] - p[0]) || (q[1] - p[1]) : sys === 'orthorhombic' || sys === 'monoclinic' || sys === 'triclinic' ? 0 : (q[0] >= q[1]) - (p[0] >= p[1])) || q[0] - p[0] || q[1] - p[1]);
  return c[0];
}
/* Reflection families with structure factors. A family holds the reflections that share a d-spacing and go on sharing it
   when the cell is refined. In a cell that only looks more symmetric (monoclinic with beta = 90, orthorhombic with a = b)
   some lines coincide at first and must be free to separate, so the spacing is compared in a slightly strained cell too. */
const STRAIN = [0.004, -0.003, 0.0055, 0.002, -0.0045, 0.0035];
function reflections(ph, src, dmin, B = 0.5) {
  const sys = systemOf(ph.sg), free = freeOf(ph), { V, G } = recip(ph.cell), qmax = 1 / (dmin * dmin), bent = ph.cell.slice(), id = q => Math.round(Math.log(q) * 2e5);
  free.forEach((ix, i) => ix.forEach(j => { bent[j] *= 1 + STRAIN[i]; })); const G2 = recip(bent).G;
  const H = Math.floor(ph.cell[0] / dmin), K = Math.floor(ph.cell[1] / dmin), L = Math.floor(ph.cell[2] / dmin);
  const els = Object.keys(ph.atoms), groups = new Map();
  for (let h = 0; h <= H; h++) for (let k = h ? -K : 0; k <= K; k++) for (let l = h || k ? -L : 1; l <= L; l++) {
    const q = q2(G, h, k, l);
    if (q > qmax || q < 1e-5) continue;
    const key = id(q), key2 = id(q2(G2, h, k, l)); let g = null;
    for (let i = -1; i < 2 && !g; i++) g = (groups.get(key + i) || []).find(v => Math.abs(v.key2 - key2) < 2);
    if (g) g.m.push([h, k, l]); else { if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ q, key2, m: [[h, k, l]] }); }
  }
  // exp(2 pi i h x) for every atom and every index, so that a structure factor needs only products of them.
  const wave = (atoms, j, m) => { const n = atoms.length, c = new Float64Array(n * (2 * m + 1)), s = new Float64Array(n * (2 * m + 1)); for (let i = -m, p = 0; i <= m; i++) for (let a = 0; a < n; a++, p++) { const t = 2 * Math.PI * i * atoms[a][j]; c[p] = Math.cos(t); s[p] = Math.sin(t); } return [c, s]; };
  const waves = els.map(e => { const v = ph.atoms[e]; return [v.length, ...wave(v, 0, H), ...wave(v, 1, K), ...wave(v, 2, L), Float64Array.from(v, a => a[3] ?? 1)]; });
  const out = [];
  for (const g of [...groups.values()].flat()) {
    const s2 = g.q / 4, dw = Math.exp(-2 * B * s2);
    const fs = els.map(e => {
      const c = SF[e].c, d = (SF[e].d[src] || [0, 0]);
      let f = c[8] + d[0];
      for (let i = 0; i < 4; i++) f += c[i] * Math.exp(-c[4 + i] * s2);
      return [f, d[1]];
    });
    let sum = 0; const F2 = [];
    for (const [h, k, l] of g.m) { // hkl and its opposite, which differ when the structure has no inversion centre
      let A = 0, C = 0, A2 = 0, C2 = 0;
      for (let e = 0; e < els.length; e++) {
        const [n, cx, sx, cy, sy, cz, sz, occ] = waves[e], x = (h + H) * n, y = (k + K) * n, z = (l + L) * n; let ca = 0, sa = 0;
        for (let a = 0; a < n; a++) { const c = cx[x + a] * cy[y + a] - sx[x + a] * sy[y + a], s = cx[x + a] * sy[y + a] + sx[x + a] * cy[y + a]; ca += occ[a] * (c * cz[z + a] - s * sz[z + a]); sa += occ[a] * (c * sz[z + a] + s * cz[z + a]); }
        A += fs[e][0] * ca - fs[e][1] * sa; C += fs[e][0] * sa + fs[e][1] * ca;
        A2 += fs[e][0] * ca + fs[e][1] * sa; C2 += fs[e][1] * ca - fs[e][0] * sa;
      }
      const f2 = (A * A + C * C + A2 * A2 + C2 * C2) / 2 * dw; F2.push(f2); sum += 2 * f2;
    }
    out.push({ q: g.q, F2: sum, m: g.m, w: F2 });
  }
  const rel = r => { const s2 = r.q / 4; return r.F2 / (s2 * Math.sqrt(Math.max(0.02, 1 - s2 * (SOURCES[src] || SOURCES.Cu).l1 ** 2))); };
  let top = 0; for (const r of out) top = Math.max(top, rel(r));
  const keep = out.filter(r => rel(r) > 3e-4 * top).sort((a, b) => a.q - b.q);
  for (const r of keep) {
    const mx = Math.max(...r.w), strong = r.m.filter((_, i) => r.w[i] > 0.5 * mx);
    r.hkl = niceHkl(sys, strong);
    if (sys === 'cubic') {
      const fam = new Set(r.m.filter((_, i) => r.w[i] > 0.02 * mx).map(v => v.map(Math.abs).sort((a, b) => b - a).join(' ')));
      if (fam.size > 1) r.alt = [...fam].filter(s => s !== r.hkl.map(Math.abs).sort((a, b) => b - a).join(' ')).map(s => s.split(' ').map(Number));
    }
  }
  return { refl: keep, V, M: massOf(ph), sys, free };
}

/* ---------- pattern model ---------- */
/* model = {src, l1, l2, r2 (Ka2/Ka1), mono, x, y, w, bg:[...], zero, disp, W, U, asym, phases:[{ph, R, s, e[], X, Y, md, ax}]} */
function lp(tt, mono) { // Lorentz-polarisation for flat-plate geometry
  const t = tt * RAD / 2, c2 = Math.cos(2 * t) ** 2, A = mono ? Math.cos(mono * RAD) ** 2 : 1;
  return (1 + A * c2) / ((1 + A) * Math.sin(t) ** 2 * Math.cos(t));
}
function cellNow(p) {
  const c = p.ph.cell.slice(), fr = p.R.free;
  fr.forEach((ix, i) => ix.forEach(j => { c[j] = p.ph.cell[j] * (1 + p.e[i]); }));
  return c;
}
function mdFactor(r, p, G) {
  if (!p.ax || p.md === 1) return 1;
  const a = p.ax, qa = q2(G, a[0], a[1], a[2]), R = p.md; let s = 0, n = 0;
  for (let i = 0; i < r.m.length; i++) {
    const [h, k, l] = r.m[i];
    const dot = G[0] * h * a[0] + G[1] * k * a[1] + G[2] * l * a[2] + G[3] * (h * a[1] + k * a[0]) + G[4] * (h * a[2] + l * a[0]) + G[5] * (k * a[2] + l * a[1]);
    const c2 = Math.min(1, dot * dot / (qa * q2(G, h, k, l)));
    s += r.w[i] * (R * R * c2 + (1 - c2) / R) ** -1.5; n += r.w[i];
  }
  return n ? s / n : 1;
}
function widths(m, p, th) { // Thompson-Cox-Hastings pseudo-Voigt: total width and Lorentzian share
  const t = Math.tan(th), c = Math.cos(th);
  const g = Math.sqrt(Math.max(1e-5, m.W + m.U * t * t)), l = Math.max(1e-4, (p.X + (m.X0 || 0)) / c + (p.Y + (m.Y0 || 0)) * t);
  const f = (g ** 5 + 2.69269 * g ** 4 * l + 2.42843 * g ** 3 * l * l + 4.47163 * g * g * l ** 3 + 0.07842 * g * l ** 4 + l ** 5) ** 0.2, r = l / f;
  return [f, Math.min(1, Math.max(0, 1.36603 * r - 0.47719 * r * r + 0.11116 * r ** 3))];
}
function lines(m, p) { // calculated positions for every family (Ka1), with intensity at unit scale
  const { V, G } = recip(cellNow(p)), out = [];
  for (const r of p.R.refl) {
    const [h, k, l] = r.m[0], q = q2(G, h, k, l), s = Math.sqrt(q) * m.l1 / 2;
    if (s >= 0.999) continue;
    const th = Math.asin(s), tt = 2 * th / RAD;
    out.push({ tt, pos: tt + m.zero + m.disp * Math.cos(th), th, d: 1 / Math.sqrt(q), I: r.F2 * lp(tt, m.mono) * mdFactor(r, p, G) / (V * V) * 1e-2, r });
  }
  return out;
}
function profile(m, p, out, cutoff = 14) {
  out.fill(0);
  const x = m.x, n = x.length, L = lines(m, p), two = m.r2 > 0 ? 2 : 1, norm = 1 / (1 + m.r2);
  for (const q of L) {
    const [f, eta] = widths(m, p, q.th), w = Math.min(4.5, Math.max(cutoff * f * (0.4 + eta), 3 * f));
    for (let c = 0; c < two; c++) {
      let pos = q.pos, I = q.I * norm;
      if (c) { const s = Math.sin(q.th) * m.l2 / m.l1; if (s >= 1) continue; pos += 2 * (Math.asin(s) - q.th) / RAD; I *= m.r2; }
      if (pos + w < x[0] || pos - w > x[n - 1]) continue;
      let lo = 0, hi = n; const a = pos - w; while (lo < hi) { const j = (lo + hi) >> 1; if (x[j] < a) lo = j + 1; else hi = j; }
      // Axial divergence stretches low-angle peaks towards low 2theta. The Lorentzian keeps its full area within the cutoff.
      const skew = m.asym && q.th < Math.PI / 4 ? Math.min(0.6, m.asym / Math.tan(2 * q.th)) : 0, left = 1 / (1 + skew), right = 1 / (1 - skew);
      const kg = 4 * Math.LN2 / (f * f), kl = 4 / (f * f), ag = I * (1 - eta) * 2 * Math.sqrt(Math.LN2 / Math.PI) / f, al = I * eta / (f * Math.atan(2 * w / f)), e = pos + w;
      for (let i = lo; i < n && x[i] <= e; i++) { let d = x[i] - pos; d *= d < 0 ? left : right; const d2 = d * d, g = kg * d2; out[i] += al / (1 + kl * d2) + (g < 30 ? ag * Math.exp(-g) : 0); }
    }
  }
  return out;
}
function cheb(x, n) {
  const a = x[0], b = x[x.length - 1], T = [];
  for (let k = 0; k < n; k++) {
    const t = new Float64Array(x.length);
    for (let i = 0; i < x.length; i++) { const u = 2 * (x[i] - a) / (b - a) - 1; t[i] = k === 0 ? 1 : k === 1 ? u : 2 * u * T[k - 1][i] - T[k - 2][i]; }
    T.push(t);
  }
  return T;
}
/* Background terms: a smooth polynomial, plus the measured baseline (m.base) so that a broad hump is followed. */
function bgTerms(m) { const e = m.extra || [], k = m.base ? 1 : 0, T = cheb(m.x, m.bg.length - k - e.length); if (k) T.push(m.base); return T.concat(e); }
function solve(A, b, n) { // Cholesky; returns [solution, inverse diagonal function]
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k];
    if (i === j) { if (s <= 0) return null; L[i * n + i] = Math.sqrt(s); } else L[i * n + j] = s / L[j * n + j];
  }
  const run = v => {
    const z = new Float64Array(n);
    for (let i = 0; i < n; i++) { let s = v[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * z[k]; z[i] = s / L[i * n + i]; }
    for (let i = n - 1; i >= 0; i--) { let s = z[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * z[k]; z[i] = s / L[i * n + i]; }
    return z;
  };
  return { x: run(b), run };
}
/* Levenberg-Marquardt refinement of a model. what: {cell, disp, W, U, asym, X, Y, md} flags. */
function refine(m, what, iters = 8) {
  const n = m.x.length, P = m.phases.length;
  if (!m.T || m.T.length !== m.bg.length || m.T[0].length !== n) m.T = bgTerms(m);
  const par = [];
  const add = (o, k, st, lo, hi, ph) => par.push({ o, k, st, lo, hi, ph });
  m.bg.forEach((_, i) => par.push({ o: m.bg, k: i, bg: i }));
  if (what.disp) add(m, 'disp', 2e-3, -0.6, 0.6, -1);
  if (what.zero) add(m, 'zero', 2e-3, -0.3, 0.3, -1);
  if (what.W && !m.cal) add(m, 'W', 2e-4, 4e-4, 0.25, -1);
  if (what.U && !m.cal) add(m, 'U', 5e-4, 0, 0.2, -1);
  if (what.asym && !m.cal) { m.asym ??= 0; add(m, 'asym', 4e-4, 0, 0.1, -1); }
  m.phases.forEach((p, i) => {
    par.push({ o: p, k: 's', ph: i, scale: 1, lo: 0, hi: Infinity });
    if (what.cell) p.e.forEach((_, j) => add(p.e, j, 1e-4, -(p.lim ?? 0.025), p.lim ?? 0.025, i));
    if (what.X) add(p, 'X', 4e-3, 0, 1.5, i);
    if (what.Y) add(p, 'Y', 8e-3, 0, 2, i);
    if (what.md && p.ax) add(p, 'md', 0.01, 0.35, 2, i);
  });
  const np = par.length, Y = m.phases.map(p => profile(m, p, new Float64Array(n)));
  const total = Ys => {
    const c = new Float64Array(n);
    m.bg.forEach((b, k) => { const t = m.T[k]; for (let i = 0; i < n; i++) c[i] += b * t[i]; });
    m.phases.forEach((p, j) => { const s = p.s, y = Ys[j]; for (let i = 0; i < n; i++) c[i] += s * y[i]; });
    return c;
  };
  const cost = c => { let s = 0; for (let i = 0; i < n; i++) { const d = m.y[i] - c[i]; s += m.w[i] * d * d; } return s; };
  let cur = total(Y), S = cost(cur), lam = 1e-3, cov = null, end = false, tmp = new Float64Array(n);
  for (let it = 0; it <= iters; it++) { // the last pass only measures the uncertainties, at the final parameters
    const J = par.map(q => {
      if (q.bg !== undefined) return m.T[q.bg];
      if (q.scale) return Y[q.ph];
      const v = q.o[q.k], st = v + q.st > q.hi ? -q.st : q.st, g = new Float64Array(n); q.o[q.k] = v + st;
      m.phases.forEach((p, j) => { if (q.ph !== -1 && q.ph !== j) return; if (!p.s) return; profile(m, p, tmp); const y = Y[j], f = p.s / st; for (let i = 0; i < n; i++) g[i] += f * (tmp[i] - y[i]); });
      q.o[q.k] = v; return g;
    });
    const A = new Float64Array(np * np), b = new Float64Array(np), wj = new Float64Array(n);
    for (let a = 0; a < np; a++) {
      const ja = J[a]; let s = 0;
      for (let i = 0; i < n; i++) { wj[i] = m.w[i] * ja[i]; s += wj[i] * (m.y[i] - cur[i]); } b[a] = s;
      for (let c = 0; c <= a; c++) { const jc = J[c]; let t = 0; for (let i = 0; i < n; i++) t += wj[i] * jc[i]; A[a * np + c] = A[c * np + a] = t; }
    }
    const D = Float64Array.from({ length: np }, (_, a) => A[a * np + a] || 1);
    if (end || it === iters) { cov = { A, D, np }; break; }
    let ok = false, S0 = S;
    for (let tr = 0; tr < 6 && !ok; tr++) {
      const N = new Float64Array(np * np), bb = new Float64Array(np); // scaled to unit diagonal
      for (let a = 0; a < np; a++) { bb[a] = b[a] / Math.sqrt(D[a]); for (let c = 0; c < np; c++) N[a * np + c] = A[a * np + c] / Math.sqrt(D[a] * D[c]); N[a * np + a] = 1 + lam + 1e-10; }
      const sol = solve(N, bb, np); if (!sol) { lam = Math.max(lam * 10, 1e-6); continue; }
      const old = par.map(q => q.o[q.k]);
      par.forEach((q, a) => { let v = old[a] + sol.x[a] / Math.sqrt(D[a]); if (q.lo !== undefined) v = Math.min(q.hi, Math.max(q.lo, v)); q.o[q.k] = v; });
      const Y2 = m.phases.map(p => profile(m, p, new Float64Array(n))), c2 = total(Y2), S2 = cost(c2);
      if (S2 <= S * (1 + 1e-12)) { m.phases.forEach((_, j) => { Y[j] = Y2[j]; }); cur = c2; S = S2; lam = Math.max(lam / 8, 1e-7); ok = true; }
      else { par.forEach((q, a) => { q.o[q.k] = old[a]; }); lam *= 10; }
    }
    if (!ok) { cov = { A, D, np }; break; } // nothing moved, so these are the final parameters
    if ((S0 - S) / S0 < 1e-4) end = true;
  }
  let sy = 0; for (let i = 0; i < n; i++) sy += m.w[i] * m.y[i] ** 2;
  m.calc = cur; m.Y = Y; m.S = S; m.rwp = 100 * Math.sqrt(S / sy); m.rexp = 100 * Math.sqrt(Math.max(1, n - np) / sy); m.gof = m.rwp / m.rexp; m.np = np;
  if (cov) { // covariance of the scale factors, without the damping of the search and inflated by the misfit
    const { A, D } = cov, N = new Float64Array(np * np), at = par.map((q, a) => q.scale ? a : -1).filter(a => a >= 0), k = Math.max(1, m.gof) ** 2;
    for (let a = 0; a < np; a++) { for (let c = 0; c < np; c++) N[a * np + c] = A[a * np + c] / Math.sqrt(D[a] * D[c]); N[a * np + a] = 1 + 1e-8; }
    const inv = solve(N, new Float64Array(np), np);
    m.cov = at.map(a => { if (!inv) return at.map(() => 0); const e = new Float64Array(np); e[a] = 1; const z = inv.run(e); return at.map(c => z[c] / Math.sqrt(D[a] * D[c]) * k); });
    m.phases.forEach((p, i) => { p.ds = Math.sqrt(Math.max(0, m.cov[i][i])); });
  }
  return m;
}
/* I(hkl) = K * v * m|F|^2 LP / V^2 with v the volume fraction. The model carries 1/V^2, so s = K*v and weight goes as v * density. */
function weights(m) {
  const raw = m.phases.map(p => p.s * p.R.M / recip(cellNow(p)).V);
  const t = raw.reduce((a, b) => a + b, 0) || 1;
  const C = m.cov && m.cov.length === raw.length ? m.cov : m.phases.map((p, i) => m.phases.map((_, j) => i === j ? (p.ds || 0) ** 2 : 0)), f = raw.map(v => v / t), k = m.phases.map((p, i) => p.s ? f[i] / p.s : 0);
  return f.map((v, i) => { // d f_i / d s_j = k_j (delta_ij - f_i); overlapping phases have strongly linked scales
    const g = k.map((q, j) => q * ((i === j) - v)); let e = 0; for (let a = 0; a < g.length; a++) for (let b = 0; b < g.length; b++) e += g[a] * g[b] * C[a][b];
    return { wt: 100 * v, dwt: 100 * Math.sqrt(Math.max(0, e)) };
  });
}
/* ---------- data preparation ---------- */
/* Evidence that phase j is really there: the share of its own intensity that no other phase hides, and
   how much of the pattern there would go unexplained without it. */
function evidence(m, j) {
  const Yj = m.Y[j], s = m.phases[j].s, n = m.x.length; let own = 0, all = 0, w0 = 0, w1 = 0;
  for (let i = 0; i < n; i++) {
    const a = s * Yj[i]; if (!(a > 0)) continue; all += a; let o = 0; for (let k = 0; k < m.phases.length; k++) if (k !== j) o += m.phases[k].s * m.Y[k][i];
    if (a > o && a * a * m.w[i] > 4) { own += a; const r = m.y[i] - m.calc[i]; w1 += m.w[i] * r * r; w0 += m.w[i] * (r + a) * (r + a); }
  }
  return { own: own / (all || 1), clear: w0 > 0 ? 1 - w1 / w0 : 0 };
}
/* Peaks that speak for phase j: detected peaks that it alone explains at about the right height. */
function support(m, j, pk) {
  let hit = 0; const c = m.Y[j], s = m.phases[j].s, near = (Y, i) => Math.max(Y[i], Y[i - 1] || 0, Y[i + 1] || 0);
  for (const p of pk) { const a = s * near(c, p.i); let o = 0; for (let k = 0; k < m.phases.length; k++) if (k !== j) o += m.phases[k].s * near(m.Y[k], p.i); if (a > o && a + o > 0.5 * p.h && a + o < 2 * p.h) hit++; }
  return hit;
}
/* Reflections that should be visible and that no other phase hides: how many of them are in the data?
   A phase whose own lines are mostly absent, or that rests on one or two lines out of many, is not established. */
function diagnostics(m, j) {
  const n = m.x.length, s = m.phases[j].s, own = Float64Array.from(m.Y[j], v => v * s), oth = new Float64Array(n), pk = m.pk || [];
  m.phases.forEach((p, k) => { if (k !== j) for (let i = 0; i < n; i++) oth[i] += p.s * m.Y[k][i]; });
  let top = 0; for (const v of own) top = Math.max(top, v);
  const ws = pk.map(p => p.w).sort((a, b) => a - b), width = ws[ws.length >> 1] || 0.15, tol = Math.max(0.65 * width, 0.06), at = [];
  for (let i = 1; i < n - 1; i++) {
    if (!(own[i] >= own[i - 1] && own[i] > own[i + 1])) continue;
    if (own[i] < 0.03 * top || own[i] < 6 / Math.sqrt(m.w[i]) || own[i] < oth[i]) continue;
    const q = at[at.length - 1]; if (q !== undefined && m.x[i] - m.x[q] < Math.max(0.12, 0.8 * width)) { if (own[i] > own[q]) at[at.length - 1] = i; } else at.push(i);
  }
  let hit = 0, a = 0, b = 0;
  for (const i of at) {
    const t = own[i] + oth[i], ok = pk.some(p => Math.abs(p.x - m.x[i]) <= tol && p.h > 0.4 * t && p.h < 2.5 * t);
    b += Math.sqrt(own[i]); if (ok) { hit++; a += Math.sqrt(own[i]); }
  }
  const share = b ? a / b : 0;
  return { lines: at.length, hit, share, verdict: hit >= 3 && share >= 0.7 ? 'strong' : hit >= 2 && share >= 0.4 || at.length <= 2 && hit ? 'possible' : 'weak' };
}
/* Microabsorption (Brindley): grains of a strongly absorbing phase hide part of themselves. Mean transmission of a
   sphere relative to the mixture, averaged over its volume, then a self-consistent correction of the weights. */
function tau(dmu, R, tt = 90) { // dmu in 1/cm, radius in cm
  if (!R || !dmu) return 1; const c = Math.cos(tt * RAD), s = Math.sin(tt * RAD); let sum = 0, n = 0;
  for (let i = 0; i < 16; i++) { const r = R * Math.cbrt((i + 0.5) / 16);
    for (let j = 0; j < 20; j++) { const u = 2 * (j + 0.5) / 20 - 1, z = r * u, q = r * Math.sqrt(1 - u * u);
      for (let k = 0; k < 24; k++) { const x = q * Math.cos(2 * Math.PI * (k + 0.5) / 24), f = d => -d + Math.sqrt(Math.max(0, d * d + R * R - r * r)); sum += Math.exp(-dmu * (f(-z) + f(x * s + z * c))); n++; } } }
  return sum / n;
}
function microabsorption(ph, um) { // ph: [{wt, mu, rho}], um: particle diameter in micrometres
  const R = um * 0.5e-4; let w = ph.map(p => p.wt), mean = 0;
  for (let it = 0; it < 60; it++) {
    const v = w.map((x, i) => x / ph[i].rho), V = v.reduce((a, b) => a + b, 0); mean = v.reduce((a, x, i) => a + x / V * ph[i].mu, 0);
    const c = ph.map(p => p.wt / Math.max(1e-6, tau(p.mu - mean, R))), C = c.reduce((a, b) => a + b, 0), nw = c.map(x => 100 * x / C), e = Math.max(...nw.map((x, i) => Math.abs(x - w[i])));
    w = nw.map((x, i) => (x + w[i]) / 2); if (e < 1e-4) break;
  }
  return { wt: w, coarse: Math.max(...ph.map(p => Math.abs(p.mu - mean))) * R > 0.5 };
}
/* How far off a weight percent usually is. The fit's own uncertainty covers counting noise only. On 20 weighed
   two- and three-phase oxide mixtures the misses scale with sqrt(w(100-w)), plus the absorption effect of particles
   about 3 um across; when the particle size is given, half of the correction it makes is kept as doubt. */
function likelyError(ph, um) { // ph: [{wt, dwt, mu, rho}] with wt before any correction
  if (ph.length < 2) return ph.map(() => 0);
  const c = microabsorption(ph, um || 3).wt;
  return ph.map((p, i) => { const w = um ? c[i] : p.wt; return Math.sqrt(0.0064 * w * (100 - w) + ((um ? 0.5 : 1) * (c[i] - p.wt)) ** 2 + (p.dwt || 0) ** 2); });
}
/* Amorphous content from a crystalline standard that was weighed into the sample. Amorphous matter has no lines, so the
   standard comes out as a larger share of the crystalline part than was added, and the excess gives the amorphous part.
   ph: [{wt, err}] as fitted, j: which phase is the standard, added: its weight percent in the mixture.
   Returns weight percents in the sample as it was before the standard went in. The errors of two weight percents in one
   fit are linked: when one is too high the others are too low, as in the error model above. */
function amorphous(ph, j, added) {
  const R = ph[j] && ph[j].wt / 100, a = added / 100; if (!(R > 0) || !(a > 0) || !(a < 1) || ph.length < 2) return null;
  const k = a / R, rel = p => p.wt > 0 ? (p.err || 0) / p.wt : 0, total = 100 * (1 - k) / (1 - a), whole = total < 0 ? 100 / (100 - total) : 1;
  return { std: j, added, found: 100 * R, total, err: Math.min(100, 100 * k * rel(ph[j]) / (1 - a)), phases: ph.map((p, i) => {
    if (i === j) return null; const w = p.wt / 100, link = Math.min(1, Math.sqrt(w * R / Math.max(1e-9, (1 - w) * (1 - R)))), x = rel(p), y = rel(ph[j]);
    const wt = 100 * w * k / (1 - a) * whole; return { wt, err: Math.min(100, wt * Math.sqrt(x * x + y * y + 2 * x * y * link)) };
  }) };
}
const STANDARDS = {
  LaB6: { id: 'std:LaB6', f: 'LaB6', label: 'LaB6 standard', sg: 221, sym: 'Pm-3m', cell: [4.1569, 4.1569, 4.1569, 90, 90, 90], cod: 1, n: 9, els: ['La', 'B'], atoms: { La: [[0, 0, 0]], B: [[0.1995, 0.5, 0.5], [0.8005, 0.5, 0.5], [0.5, 0.1995, 0.5], [0.5, 0.8005, 0.5], [0.5, 0.5, 0.1995], [0.5, 0.5, 0.8005]] } },
  Si: { id: 'std:Si', f: 'Si', label: 'Silicon standard', sg: 227, sym: 'Fd-3m', cell: [5.43102, 5.43102, 5.43102, 90, 90, 90], cod: 1, n: 9, els: ['Si'], atoms: { Si: [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0], [.25, .25, .25], [.25, .75, .75], [.75, .25, .75], [.75, .75, .25]] } },
};
/* Instrument profile and 2theta offset from a scan of a standard whose cell is certified. */
function calibrate(data, which, inst) {
  const d = thin(data, 0.012), m = startModel(d, { ...inst, cal: null }), base = baseline(d.x, d.y), P = newPhase(STANDARDS[which], m.src, m.l1, d.x[d.x.length - 1]);
  setBase(m, base, 6); const pk = m.pk = peaksOf(d, base), w0 = pk.map(p => p.w).sort((a, b) => a - b)[pk.length >> 1] || 0.1;
  m.W = (0.6 * w0) ** 2; P.X = 0.2 * w0; P.Y = 0.01; const f = screener(d, Float64Array.from(d.y, (v, i) => v - base[i]), w0)(screenLines(P, m), m.l1, 0.003, 0.0003);
  P.s = f.s * w0 * 1.2; m.phases.push(P); refine(m, { disp: 1 }, 10); refine(m, { disp: 1, W: 1, X: 1 }, 12); refine(m, { zero: 1, disp: 1, W: 1, U: 1, asym: 1, X: 1, Y: 1 }, 25);
  const g = diagnostics(m, 0);  if (g.hit < 5 || g.share < 0.8 || Math.abs(m.zero) > 0.29 || P.Y > 0.3 || m.rwp > 45) throw Error(`This scan does not look like ${which === 'Si' ? 'silicon' : 'LaB6'}. Check the standard and the X-ray source.`);
  return { W: m.W, U: m.U, asym: m.asym, X0: P.X, Y0: P.Y, zero: m.zero, disp: m.disp, rwp: m.rwp, lines: g.hit, which, src: m.src, l1: m.l1, r2: m.r2 };
}
const peaksOf = (d, base) => findPeaks({ ...d, gain: d.gain / (d.k || 1) }, base);
function prepare(x, y, opt = {}) {
  let xs = Float64Array.from(x), ys = Float64Array.from(y);
  const lo = opt.min ?? -Infinity, hi = opt.max ?? Infinity, keep = []; for (let i = 0; i < xs.length; i++) if (xs[i] >= lo && xs[i] <= hi) keep.push(i);
  xs = Float64Array.from(keep, i => xs[i]); ys = Float64Array.from(keep, i => ys[i]);
  if (xs.length < 50) throw Error('Fewer than 50 points are left in this 2θ range. Widen it.');
  if (!(Math.max(...ys) > 0) || ys.every(v => v === ys[0])) throw Error('There are no peaks here: the intensity is flat or never above zero.');
  let mx = 0, integer = 0; for (const v of ys) { mx = Math.max(mx, v); if (Math.abs(v - Math.round(v)) < 1e-6) integer++; }
  const counts = integer > 0.98 * ys.length && mx > 200;
  // noise from second differences: tells real counts from rescaled data
  const n = ys.length, r = []; for (let i = 1; i < n - 1; i++) r.push(Math.abs(ys[i - 1] - 2 * ys[i] + ys[i + 1]) / Math.sqrt(6) / 0.6745);
  const sm = smooth(ys, 2), ratio = []; for (let i = 1; i < n - 1; i++) if (sm[i] > 0) ratio.push(r[i - 1] ** 2 / sm[i]);
  ratio.sort((a, b) => a - b); const gain = counts ? 1 : Math.max(1e-9, ratio[ratio.length >> 1] || 1);
  const floor = Math.max(1e-9, 0.002 * mx), w = Float64Array.from(ys, (_, i) => 1 / (gain * Math.max(sm[i], floor * 0.05, counts ? 1 : 1e-9)));
  return { x: xs, y: ys, w, counts, gain, max: mx };
}
function smooth(y, k) {
  const n = y.length, o = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = -k; j <= k; j++) if (y[i + j] !== undefined) { const g = Math.exp(-j * j / (k * k)); s += g * y[i + j]; c += g; } o[i] = s / c; }
  return o;
}
function baseline(x, y, width = 1.6) { // iterative clipping with a shrinking window
  const n = x.length, st = (x[n - 1] - x[0]) / (n - 1), M = Math.max(4, Math.round(width / st));
  let z = Float64Array.from(smooth(y, 3), v => Math.log(Math.log(Math.sqrt(Math.max(v, 0) + 1) + 1) + 1));
  for (let k = M; k >= 1; k = k > 8 ? Math.floor(k * 0.85) : k - 1) { const q = z.slice(); for (let i = k; i < n - k; i++) q[i] = Math.min(z[i], (z[i - k] + z[i + k]) / 2); z = q; }
  return Float64Array.from(z, v => (Math.exp(Math.exp(v) - 1) - 1) ** 2 - 1);
}
function findPeaks(d, base) {
  const { x, y, gain } = d, n = x.length, st = (x[n - 1] - x[0]) / (n - 1), k = Math.max(1, Math.round(0.03 / st)), s = smooth(y, k), out = [];
  const b = base || baseline(x, y); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, s[i] - b[i]);
  const R = Math.max(2, Math.round(0.09 / st));
  for (let i = R; i < n - R; i++) {
    let mx = true; for (let j = 1; j <= R && mx; j++) if (s[i - j] > s[i] || s[i + j] >= s[i]) mx = false;
    if (!mx) continue;
    const h = s[i] - b[i], sig = Math.sqrt(gain * Math.max(b[i], 1e-9) / (1.8 * k + 1));
    let l = s[i], r = s[i]; const F = Math.round(1.2 / st);
    for (let j = 1; j < F && i - j >= 0 && s[i - j] <= s[i]; j++) l = Math.min(l, s[i - j]);
    for (let j = 1; j < F && i + j < n && s[i + j] <= s[i]; j++) r = Math.min(r, s[i + j]);
    const prom = s[i] - Math.max(l, r);
    if (h < 5 * sig || prom < 4 * sig || h < 0.004 * top) continue;
    const a = s[i - 1], c = s[i + 1], q = a - 2 * s[i] + c, dx = q ? 0.5 * (a - c) / q : 0;
    let L = i, U = i; while (L > 0 && s[L] - b[L] > h / 2) L--; while (U < n - 1 && s[U] - b[U] > h / 2) U++;
    out.push({ x: x[i] + dx * st, i, h, w: x[U] - x[L] });
  }
  return out;
}

/* ---------- phase search ---------- */
/* Fast screen: how much of the misfit one phase could remove, over a range of uniform cell strains. */
function screener(d, resid, width, zero = 0) {
  const { x, w } = d, n = x.length, st = (x[n - 1] - x[0]) / (n - 1), k = Math.ceil(2.2 * width / st), g = [];
  for (let j = -k; j <= k; j++) { const u = j * st / width; g.push(0.5 / (1 + 4 * u * u) + 0.5 * Math.exp(-4 * Math.LN2 * u * u)); }
  const C = new Float64Array(n), N = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0, t = 0; for (let j = -k; j <= k; j++) { const q = i + j; if (q < 0 || q >= n) continue; const e = g[j + k]; s += e * w[q] * resid[q]; t += e * e * w[q]; } C[i] = s; N[i] = t; }
  const x0 = x[0], x1 = x[n - 1];
  return (L, l1, lim, step) => {
    let best = { gain: 0, e: 0, s: 0 };
    const P = L.length, at = new Float64Array(P);
    for (let e = -lim; e <= lim + 1e-9; e += step) {
      let dot = 0, nn = 0, prev = -9;
      for (let j = 0; j < P; j++) {
        const s = l1 * L[j].iq / (2 * (1 + e)); if (s >= 0.999) { at[j] = 1e3; continue; }
        const p = at[j] = zero + 2 * Math.asin(s) / RAD; if (p < x0 || p > x1) continue;
        const i = Math.round((p - x0) / st); if (i < 0 || i >= n) continue;
        const I = L[j].I; dot += I * C[i]; nn += I * I * N[i];
        for (let q = j - 1; q >= 0 && p - at[q] < 1.5 * width; q--) { const u = (p - at[q]) / width; nn += 2 * I * L[q].I * N[i] * Math.exp(-1.2 * u * u); }
      }
      if (dot > 0 && nn > 0) { const gn = dot * dot / nn; if (gn > best.gain) best = { gain: gn, e, s: dot / nn }; }
    }
    return best;
  };
}
function newPhase(ph, src, l1, x1) {
  const dmin = l1 / (2 * Math.sin(Math.min(89, x1 / 2 + 1.5) * RAD));
  const R = reflections(ph, src, dmin);
  return { ph, R, s: 0, e: R.free.map(() => 0), X: 0.05, Y: 0.05, md: 1, ax: null, lim: ph.cod ? 0.02 : 0.03 };
}
function screenLines(P, m) {
  const V = P.R.V, all = P.R.refl.map(r => { const iq = Math.sqrt(r.q), s = iq * m.l1 / 2; return s < 0.999 ? { iq, I: r.F2 * lp(2 * Math.asin(s) / RAD, m.mono) / (V * V) * 1e-2 } : null; }).filter(Boolean);
  let t = 0; for (const a of all) t = Math.max(t, a.I);
  return all.filter(a => a.I > 0.01 * t);
}
const copy = (m, phases) => ({ ...m, bg: m.bg.slice(), phases: phases || m.phases.map(p => ({ ...p, e: p.e.slice() })) });
const keyOf = m => m.phases.map(p => p.ph.id).sort().join('+');
function thin(d, step) { // merge neighbouring points so that the search stays quick
  const n = d.x.length, st = (d.x[n - 1] - d.x[0]) / (n - 1), k = Math.max(1, Math.round(step / st)); if (k === 1) return d;
  const N = Math.floor(n / k), x = new Float64Array(N), y = new Float64Array(N), w = new Float64Array(N);
  for (let i = 0; i < N; i++) { let v = 0; for (let j = 0; j < k; j++) { x[i] += d.x[i * k + j] / k; y[i] += d.y[i * k + j] / k; v += 1 / d.w[i * k + j]; } w[i] = k * k / v; }
  return { ...d, x, y, w, k: k * (d.k || 1) };
}
function startModel(d, inst) {
  const s = SOURCES[inst.src] || SOURCES.Cu, l1 = inst.l1 || s.l1;
  return { src: inst.src in SOURCES ? inst.src : 'Cu', l1, l2: inst.l2 || s.l2, r2: inst.r2 ?? 0.5, mono: inst.mono || 0, x: d.x, y: d.y, w: d.w, ...(inst.cal ? { cal: 1, zero: inst.cal.zero, asym: inst.cal.asym || 0, W: inst.cal.W, U: inst.cal.U, X0: inst.cal.X0, Y0: inst.cal.Y0 } : { zero: 0, W: 0.006, U: 0 }), disp: 0, bg: new Array(8).fill(0), phases: [] };
}
const REACTIVE = new Set('Li Na K Rb Cs Ca Sr Ba La Ce Pr Nd Sm Eu Gd Yb'.split(' '));
const mainWidth = (m, p) => { let b = null; for (const q of lines(m, p)) if (q.tt < 100 && (!b || q.I > b.I)) b = q; return b ? widths(m, p, b.th)[0] : 0; };
/* In a mixture, a phase does not count if other phases hide it, if most of its own lines are absent, or if it is so
   much broader than the rest that it only imitates the hump of glass or other amorphous matter. */
const hidden = m => {
  if (m.phases.length < 2) return false; const W = m.phases.map(p => mainWidth(m, p)), least = Math.min(...W);
  return m.phases.some((p, j) => { if (W[j] > 1.2 && W[j] > 4 * least) return true; const e = evidence(m, j); return e.own < 0.2 || e.clear < 0.3 || diagnostics(m, j).verdict === 'weak'; });
};
/* Broad bell curves for amorphous matter, kept only while each one clearly improves the fit. */
function addHumps(m, all) {
  const x = m.x, a = x[0], b = x[x.length - 1]; m.humps = [];
  if (!m.pk.length) return m;
  for (let k = 0; k < 2; k++) {
    let best = null; const res = Float64Array.from(m.y, (v, i) => v - m.calc[i]);
    for (const f of [2.5, 4, 6, 9]) for (let c = a + 2; c < b - 2; c += f / 3) {
      const g = Float64Array.from(x, v => Math.exp(-4 * Math.LN2 * ((v - c) / f) ** 2)); let n = 0, d = 0;
      for (let i = 0; i < x.length; i++) { n += m.w[i] * g[i] * res[i]; d += m.w[i] * g[i] * g[i]; }
      if (n > 0 && (!best || n * n / d > best.v)) best = { v: n * n / d, c, f, g };
    }
    if (!best) break;
    const t = copy(m); t.extra = [...(m.extra || []), best.g]; t.bg = [...m.bg, 0]; t.T = null; refine(t, all, 6);
    if (t.rwp > 0.93 * m.rwp || t.bg[t.bg.length - 1] <= 0) break;
    const h = [...m.humps, { x: best.c, w: best.f }]; Object.assign(m, t); m.humps = h;
  }
  return m;
}
/* Preferred orientation of phase i: each likely plate or needle axis is tried, and kept if the misfit falls clearly. */
function orient(m, i, need) {
  let b = m; for (const ax of AXES[m.phases[i].R.sys]) { const t = copy(m); t.phases[i].ax = ax; t.phases[i].md = 0.9; refine(t, { md: 1 }, 5); if (t.rwp < b.rwp * need) { b = t; need = 0.96; } }
  return b;
}
/* A phase with strong texture has its lines at the wrong heights, so it looks absent until the texture is fitted. */
function settle(m) {
  let q = m; m.phases.forEach((p, i) => {
    const e = evidence(q, i); if (p.ax || e.own < 0.2 || e.clear > 0.3 && diagnostics(q, i).verdict !== 'weak') return;
    const t = orient(q, i, 0.85); if (t !== q) q = refine(t, { cell: 1, disp: 1, X: 1, md: 1 }, 5);
  });
  return q;
}
/* Find and refine phase combinations. phases: candidate list. opt: {inst, max, tell(fraction, text), need: ids of phases known to be in the sample} */
function search(data, phases, opt) {
  const tell = opt.tell || (() => {}), maxP = opt.max || 4, d = thin(data, 0.035), m0 = startModel(d, opt.inst), nx = d.x.length;
  const base = baseline(d.x, d.y), pk = findPeaks(d, base).sort((a, b) => b.h - a.h).slice(0, 12), ws = pk.map(p => p.w).sort((a, b) => a - b);
  const width = Math.min(1.2, Math.max(0.07, ws[ws.length >> 2] || 0.15)); if (!m0.cal) m0.W = Math.max(1e-3, (0.6 * width) ** 2);
  setBase(m0, base, 5); m0.pk = peaksOf(d, base);
  tell(0.02, 'Calculating candidate patterns');
  const pool = phases.map((ph, i) => { const P = newPhase(ph, m0.src, m0.l1, d.x[nx - 1]); P.L = screenLines(P, m0); P.X = 0.35 * width; if (i % 25 === 0) tell(0.02 + 0.13 * i / phases.length, 'Calculating candidate patterns'); return P; }).filter(P => P.L.length);
  // How unlikely a phase is before looking at the data: rarely reported, unstable, or known only from calculation.
  const need = new Set(opt.need || []), odd = P => P.ph.own || need.has(P.ph.id) ? 0 : (P.ph.cod ? 0 : 0.7) + ((P.ph.n || 0) < 4 ? 0.4 : 0) + ((P.ph.eh || 0) > 0.04 && (P.ph.n || 0) < 10 ? 0.8 : 0)
    + (P.ph.els.length === 1 && REACTIVE.has(P.ph.els[0]) ? 2 : 0); // these metals do not survive in air as powders
  const prior = P => 1 / (1 + 0.06 * odd(P));
  const rank = (resid, skip) => {
    const f = screener(d, resid, width, m0.zero), o = [];
    pool.forEach((P, i) => { if (skip.has(P.ph.id)) return; const lim = P.ph.cod ? 0.009 : 0.02, b = f(P.L, m0.l1, lim, 0.0006); if (b.gain > 0) o.push({ P, ...b, v: b.gain * prior(P) }); });
    return o.sort((a, b) => b.v - a.v);
  };
  const seen = new Map(); let beam = [null], best = Infinity, done = 0;
  for (let depth = 1; depth <= maxP; depth++) {
    const next = [];
    for (const par of beam) {
      const resid = new Float64Array(nx); if (par) for (let i = 0; i < nx; i++) resid[i] = d.y[i] - par.calc[i]; else for (let i = 0; i < nx; i++) resid[i] = d.y[i] - base[i];
      const have = new Set(par ? par.phases.map(p => p.ph.id) : []), c = rank(resid, have).slice(0, depth === 1 ? 12 : 7);
      for (const q of c) {
        const id = [...have, q.P.ph.id].sort().join('+'); done++;
        if (seen.has(id)) continue;
        const m = par ? copy(par) : copy(m0), P = { ...q.P, e: q.P.e.map((_, i) => q.P.R.free[i][0] < 3 ? q.e : 0), s: q.s * width * 1.2 };
        m.phases.push(P); refine(m, { cell: 1, disp: depth > 1, X: 1 }, depth === 1 ? 7 : 5);
        m.par = par ? par.rwp : null; seen.set(id, m);
        const w = weights(m);
        if (w.some(v => !(v.wt > 0.3)) || m.phases.some(p => p.s < 3 * p.ds)) { m.dead = 1; continue; }
        if (par && par.rwp - m.rwp < (opt.gain || 0.03) * par.rwp * (1 + odd(q.P))) { m.dead = 1; continue; }
        if (hidden(m)) { // a phase with no peak of its own is only patching up the fit
          const t = settle(m); if (t === m || hidden(t)) { m.dead = 1; continue; } Object.assign(m, t);
        }
        next.push(m);
        tell(Math.min(0.8, 0.15 + 0.65 * (depth - 1 + next.length / 28) / maxP), `Testing ${m.phases.map(p => p.ph.label || p.ph.f).join(' + ')}`);
      }
    }
    if (!next.length) break;
    next.sort((a, b) => a.rwp - b.rwp); const nb = next[0].rwp; beam = next.filter(m => m.rwp < 1.35 * nb).slice(0, 4);
    if (nb > best * 0.975) break; best = Math.min(best, nb);
  }
  const score = m => m.rwp * (1 + (opt.gain || 0.02) * m.phases.length) * m.phases.reduce((a, p) => a * (1 + 0.035 * odd(p)), 1);
  let list = [...seen.values()].filter(m => !m.dead).sort((a, b) => score(a) - score(b));
  // Slightly distorted versions of one phase fit equally well and would crowd out real alternatives: keep one, note the rest.
  const lead = list[0], picked = []; if (!lead) return [];
  for (const m of list) {
    if (m.rwp > Math.max(lead.rwp * 1.7, lead.rwp + 4)) continue;
    const sig = m.phases.map(p => p.ph.f).sort().join('+'), twin = picked.find(q => q.sig === sig && Math.abs(q.rwp / m.rwp - 1) < 0.06);
    if (twin) { twin.also = (twin.also || 0) + 1; continue; }
    m.sig = sig; picked.push(m); if (picked.length === (opt.answers || 5)) break;
  }
  list = picked;
  const res = list.map((m, i) => { tell(0.8 + 0.2 * i / list.length, `Refining answer ${i + 1} of ${list.length}`); const q = finish(data, m, i < 2 || opt.full); q.also = m.also; return q; });
  // A phase resting on one or two lines is doubtful: offer the same answer without it, and rank that first unless the fit gets clearly worse.
  const doubt = m => m.phases.length < 2 ? 0 : m.phases.filter((p, j) => diagnostics(m, j).verdict !== 'strong').length, lacks = m => [...need].some(i => !m.phases.some(p => p.ph.id === i)), frail = m => m.phases.length < 2 ? [] : m.phases.map((p, j) => [diagnostics(m, j), j, weights(m)[j].wt]).filter(v => !need.has(m.phases[v[1]].ph.id)).filter(v => v[0].verdict !== 'strong' || opt.wide && v[2] < 5).sort((a, b) => a[0].share * a[0].hit - b[0].share * b[0].hit), id = m => m.phases.map(p => p.ph.id).sort().join('+');
  for (const m of res.slice(0, 3)) {
    let q = m; for (let bad; (bad = frail(q)[0]);) { const t = copy(q); t.phases.splice(bad[1], 1); q = finish(data, t, true); if (!res.some(v => id(v) === id(q))) res.push(q); }
  }
  // Misfit beyond counting noise is what a phase has to explain, so a small phase in a clean pattern still gets its place.
  const excess = m => data.counts ? Math.sqrt(Math.max(m.rwp ** 2 - 0.9 * m.rexp ** 2, 0.01 * m.rwp ** 2)) : m.rwp, final = m => score(m) / m.rwp * excess(m) * 1.2 ** (doubt(m) + lacks(m)) * (opt.wide ? 1.03 ** new Set(m.phases.flatMap(p => p.ph.els)).size : 1), // with no elements given, fewer elements is the likelier answer
    sure = res.filter(m => !hidden(m)); return (sure.length ? sure : res).sort((a, b) => final(a) - final(b)).slice(0, opt.answers || 5);
}
/* No elements given. Rank the whole library by how much of the pattern each phase could explain, search among the
   best, then rank it again on what is left over, so that minor phases hidden by a strong one get their turn. */
function guess(data, phases, opt) {
  const tell = opt.tell || (() => {}), d = thin(data, 0.035), m0 = startModel(d, opt.inst), n = d.x.length, base = baseline(d.x, d.y);
  const pk = findPeaks(d, base).sort((a, b) => b.h - a.h).slice(0, 12), ws = pk.map(p => p.w).sort((a, b) => a - b), width = Math.min(1.2, Math.max(0.07, ws[ws.length >> 2] || 0.15)), top = Math.min(d.x[n - 1], 75), L = new Map();
  const rank = (resid, keep, from, to) => {
    const f = screener(d, resid, width, m0.zero), out = [];
    phases.forEach((ph, i) => {
      if (i % 60 === 0) tell(from + (to - from) * i / phases.length, `Comparing with the library, ${i} of ${phases.length}`);
      try {
        if (!L.has(ph)) L.set(ph, screenLines(newPhase(ph, m0.src, m0.l1, top), m0));
        const g = f(L.get(ph), m0.l1, ph.cod ? 0.006 : 0.015, 0.001);
        if (g.gain > 0) out.push([g.gain * (ph.cod ? 1 : 0.8) * (1 + 0.08 * Math.log10(1 + (ph.n || 0))), ph]);
      } catch (e) { L.set(ph, []); } // skip a structure that cannot be read
    });
    return out.sort((a, b) => b[0] - a[0]).slice(0, keep).map(o => o[1]);
  };
  const sub = (P, answers, a, b) => search(data, P, { gain: 0.07, wide: 1, ...opt, answers, tell: (f, t) => tell(a + (b - a) * f, t) });
  let P = rank(Float64Array.from(d.y, (v, i) => v - base[i]), 30, 0, 0.25), A = sub(P, 2, 0.25, 0.4);
  for (let k = 0; k < 2 && A.length; k++) {
    const m = A[0], r = new Float64Array(n); let j = 0;
    for (let i = 0; i < n; i++) { while (j < m.x.length - 2 && m.x[j + 1] < d.x[i]) j++; const f = Math.min(1, Math.max(0, (d.x[i] - m.x[j]) / (m.x[j + 1] - m.x[j]))); r[i] = d.y[i] - m.calc[j] * (1 - f) - m.calc[j + 1] * f; }
    const at = 0.4 + 0.3 * k, more = rank(r, 14, at, at + 0.08), keep = [...new Set(A.flatMap(q => q.phases.map(p => p.ph)))], old = A[0].rwp;
    P = [...new Set([...keep, ...P.slice(0, 12), ...more])]; const B = sub(P, k ? opt.answers || 5 : 3, at + 0.08, at + 0.3);
    if (!B.length) break; A = B;
    if (k === 0 && A[0].rwp > 0.98 * old) { A = sub(P, opt.answers || 5, 0.75, 1); break; }
  }
  return A;
}
function setBase(m, base, n) { m.base = base; m.bg = [...new Array(n).fill(0), 1]; m.T = null; m.extra = null; return m; }
const AXES = { cubic: [[1, 1, 1], [1, 0, 0], [1, 1, 0]], hexagonal: [[0, 0, 1], [1, 0, 0], [1, 1, 0], [1, 0, 4]], tetragonal: [[0, 0, 1], [1, 0, 0], [1, 1, 0]], orthorhombic: [[0, 0, 1], [0, 1, 0], [1, 0, 0]], monoclinic: [[0, 0, 1], [0, 1, 0], [1, 0, 0], [2, 0, -1]], triclinic: [[0, 0, 1], [0, 1, 0], [1, 0, 0]] };
/* Final refinement on the full data, with texture tried for each phase that carries real weight. */
function finish(data, m, texture = true, nbg = 9) {
  const d = thin(data, 0.018), q = copy(m); Object.assign(q, { x: d.x, y: d.y, w: d.w }); setBase(q, baseline(d.x, d.y), nbg); q.pk = peaksOf(d, q.base);
  const all = { cell: 1, disp: 1, W: 1, asym: 1, X: 1, Y: 1 };
  refine(q, all, 8); addHumps(q, all);
  if (texture) {
    const order = q.phases.map((p, i) => i).sort((a, b) => weights(q)[b].wt - weights(q)[a].wt);
    for (const i of order) {
      const b = orient(q, i, 0.96); if (b !== q) Object.assign(q, b);
    }
    refine(q, { ...all, md: 1 }, 8);
  }
  return q;
}
/* Refine a phase list the person has chosen. */
function fitChosen(data, phases, opt) {
  const d = thin(data, 0.035), m = startModel(d, opt.inst), base = baseline(d.x, d.y), pk = findPeaks(d, base).sort((a, b) => b.h - a.h).slice(0, 12), ws = pk.map(p => p.w).sort((a, b) => a - b);
  const width = Math.min(1.2, Math.max(0.07, ws[ws.length >> 2] || 0.15)); if (!m.cal) m.W = Math.max(1e-3, (0.6 * width) ** 2); setBase(m, base, 5); m.pk = peaksOf(d, base);
  const resid = Float64Array.from(d.y, (v, i) => v - base[i]);
  let left = phases.map(ph => { const P = newPhase(ph, m.src, m.l1, d.x[d.x.length - 1]); P.L = screenLines(P, m); P.X = 0.35 * width; return P; });
  while (left.length) {
    const f = screener(d, resid, width, m.zero), r = left.map(P => ({ P, ...f(P.L, m.l1, P.ph.cod ? 0.009 : 0.02, 0.0006) })).sort((a, b) => b.gain - a.gain)[0];
    m.phases.push({ ...r.P, e: r.P.e.map((_, i) => r.P.R.free[i][0] < 3 ? r.e : 0), s: Math.max(1e-12, r.s * width * 1.2) }); left = left.filter(P => P !== r.P);
    refine(m, { cell: 1, X: 1, disp: m.phases.length > 1 }, 6); for (let i = 0; i < resid.length; i++) resid[i] = d.y[i] - m.calc[i];
  }
  return finish(data, m, true);
}

/* ---------- report ---------- */
function absorption(p, m) { // linear absorption coefficient in 1/cm, from the imaginary scattering factors
  let f = 0; for (const e in p.ph.atoms) for (const a of p.ph.atoms[e]) f += (a[3] ?? 1) * ((SF[e].d[m.src] || [0, 0])[1]);
  return 2 * 2.8179e-13 * m.l1 * 1e-8 * f / (recip(cellNow(p)).V * 1e-24);
}
function report(data, m) {
  const x = Array.from(m.x), n = x.length, bg = new Float64Array(n), T = bgTerms(m); m.bg.forEach((b, k) => { for (let i = 0; i < n; i++) bg[i] += b * T[k][i]; });
  const wt = weights(m), curves = m.phases.map((p, j) => Array.from(m.Y[j], v => v * p.s));
  const phases = m.phases.map((p, j) => {
    const L = lines(m, p), t = Math.max(1e-12, ...L.map(q => q.I));
    return { id: p.ph.id, f: p.ph.f, label: p.ph.label || p.ph.f, sym: p.ph.sym, sg: p.ph.sg, sys: p.R.sys, wt: wt[j].wt, dwt: wt[j].dwt, cell: cellNow(p), cell0: p.ph.cell, mu: absorption(p, m), src: p.ph.own ? p.ph.src : p.ph.cod ? `COD ${p.ph.cod}` : p.ph.mp ? `Materials Project ${p.ph.mp}` : p.ph.src || '',
      size: p.X > 0.004 ? 0.9 * m.l1 / (p.X * RAD) / 10 : null, strain: p.Y * RAD / 4 * 1e6, diag: diagnostics(m, j), edge: p.e.some(v => Math.abs(v) > 0.97 * p.lim), wide: mainWidth(m, p), md: p.md, ax: p.ax, rho: p.R.M / recip(cellNow(p)).V * 1.66054,
      lines: L.filter(q => q.pos >= x[0] && q.pos <= x[n - 1] && q.I > 0.002 * t).map(q => ({ tt: q.pos, d: q.d, I: 100 * q.I / t, a: q.I * p.s, hkl: q.r.hkl, alt: q.r.alt })) };
  });
  const net = Array.from(m.y, (v, i) => v - bg[i]), pk = findPeaks({ x: m.x, y: m.y, gain: data.gain * (data.x.length > n ? n / data.x.length : 1) }, bg), top = Math.max(1e-9, ...pk.map(p => p.h));
  const typical = pk.map(p => p.w).sort((a, b) => a - b)[pk.length >> 1] || 0.15;
  const peaks = pk.map(p => {
    const parts = curves.map((c, j) => ({ j, v: Math.max(c[p.i], c[p.i - 1] || 0, c[p.i + 1] || 0) })), sum = parts.reduce((s, q) => s + q.v, 0), tol = Math.min(Math.max(0.12, 0.8 * p.w), Math.max(0.15, 1.2 * typical));
    const who = parts.filter(q => q.v > 0.05 * sum && q.v > 0.05 * p.h).sort((a, b) => b.v - a.v).map(q => {
      const near = phases[q.j].lines.filter(l => Math.abs(l.tt - p.x) < tol && l.I > 0.05).sort((a, b) => b.a * Math.exp(-(((b.tt - p.x) / (0.5 * tol)) ** 2)) - a.a * Math.exp(-(((a.tt - p.x) / (0.5 * tol)) ** 2)));
      return near[0] ? { j: q.j, share: q.v / sum, hkl: near[0].hkl, alt: near[0].alt, tt: near[0].tt, dcalc: near[0].d } : null;
    }).filter(Boolean);
    const th = (p.x - m.zero) / 2 * RAD, corr = (p.x - m.zero - m.disp * Math.cos(th)) / 2 * RAD;
    // A bump on the flank of a fitted peak, with no line of any phase under it, is noise and not a peak.
    if (!who.length && sum > 0.45 * p.h) return null;
    return { tt: p.x, d: m.l1 / (2 * Math.sin(corr)), I: 100 * p.h / top, w: p.w, who, ok: who.length > 0 && sum > 0.45 * p.h };
  }).filter(Boolean);
  return { x, y: Array.from(m.y), calc: Array.from(m.calc), bg: Array.from(bg), curves, phases, peaks, rwp: m.rwp, rexp: m.rexp, gof: m.gof, counts: data.counts, disp: m.disp, zero: m.zero, l1: m.l1, humps: (m.humps || []).map(h => ({ ...h, d: m.l1 / (2 * Math.sin(h.x / 2 * RAD)) })), cal: !!m.cal, also: m.also || 0 };
}

/* ---------- input files ---------- */
function parsePattern(text, name = '') {
  if (/<xrdMeasurement|<intensities|<counts/.test(text)) { // PANalytical xrdml
    const all = [...text.matchAll(/<(?:intensities|counts)\b[^>]*>([^<]+)</g)].map(k => k[1].trim().split(/\s+/).map(Number)), ends = [...text.matchAll(/<positions axis="2Theta"[^>]*>([\s\S]*?)<\/positions>/g)].map(k => k[1].replace(/\s+/g, ''));
    if (all.length > 1 && (all.some(v => v.length !== all[0].length) || new Set(ends).size > 1)) throw Error('This XRDML file holds several different scans. Export one scan at a time.');
    const c = all.length, p = text.match(/<positions axis="2Theta"[^>]*>([\s\S]*?)<\/positions>/); if (!c || !p) throw Error('This XRDML file has no 2θ scan in it.');
    const y = all[0].map((_, i) => all.reduce((s, v) => s + v[i], 0)), a = +(p[1].match(/<startPosition>([^<]+)/) || [])[1], b = +(p[1].match(/<endPosition>([^<]+)/) || [])[1];
    if (!(a >= 0 && b > a && b <= 180) || y.length < 50 || y.some(v => !Number.isFinite(v))) throw Error('This XRDML file has no usable 2θ range or counts.');
    return { x: y.map((_, i) => a + (b - a) * i / (y.length - 1)), y };
  }
  const rows = [];
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const s = raw.trim().replace(/^"|"$/g, '').replace(/"\s*([,;\t])\s*"/g, '$1'); if (!s || /^[#!;'"*A-Za-z]/.test(s)) continue;
    let t = s.split(/[\s;]+|,(?=\s)|\t/).filter(Boolean); if (t.length < 2) t = s.split(',');
    if (/^\d+,\d+$/.test(t[0]) && t.length >= 2) t = t.map(v => v.replace(',', '.')); else if (t.length < 2 || t.some(v => /,/.test(v))) t = s.split(/[,\s;]+/);
    const a = Number(t[0]), b = Number(t[1]); if (t[0] !== '' && t[1] !== '' && isFinite(a) && isFinite(b)) rows.push([a, b]);
  }
  rows.sort((p, q) => p[0] - q[0]); const o = rows.filter((r, i) => !i || r[0] > rows[i - 1][0]);
  if (o.length < 50) throw Error('I could not find two columns of numbers (2θ, then intensity) in this file.');
  if (o[o.length - 1][0] > 180 || o[0][0] < 0) throw Error('The first column does not look like 2θ in degrees.');
  // put unevenly spaced data on an even grid, which the screening step relies on
  const n = o.length, st = (o[n - 1][0] - o[0][0]) / (n - 1); let uneven = false; for (let i = 1; i < n; i++) if (o[i][0] - o[i - 1][0] > Math.max(10 * st, 0.3)) throw Error(`There is a gap in the data between ${o[i - 1][0].toFixed(2)}° and ${o[i][0].toFixed(2)}°. Load one continuous scan.`); else if (Math.abs(o[i][0] - o[i - 1][0] - st) > 0.2 * st) uneven = true;
  if (!uneven) return { x: o.map(r => r[0]), y: o.map(r => r[1]) };
  const x = [], y = []; let j = 0; for (let i = 0; i < n; i++) { const v = o[0][0] + i * st; while (j < n - 2 && o[j + 1][0] < v) j++; const f = (v - o[j][0]) / (o[j + 1][0] - o[j][0]); x.push(v); y.push(o[j][1] + Math.min(1, Math.max(0, f)) * (o[j + 1][1] - o[j][1])); }
  return { x, y };
}
const readOps = ops => ops.map(s => s.toLowerCase().replace(/\s/g, '').split(',').map(e => { const r = [0, 0, 0, 0]; e.replace(/([+-]?)(?:(\d+(?:\.\d+)?)(?:\/(\d+))?\*?)?([xyz])?/g, (all, s, a, b, v) => { if (!all) return ''; const q = (s === '-' ? -1 : 1) * (a ? +a / (b ? +b : 1) : 1); if (v) r['xyz'.indexOf(v)] += q; else if (a) r[3] += q; return ''; }); return r; }));
function expand(at, op) { // every atom of the unit cell from the listed ones: at = [[El, x, y, z, occupancy], ...]
  const atoms = {};
  for (const [el, x, y, z, o] of at) {
    const seen = [];
    for (const q of op) {
      const r = [0, 1, 2].map(k => { const v = q[k][0] * x + q[k][1] * y + q[k][2] * z + q[k][3]; return v - Math.floor(v + 1e-6); });
      if (!seen.some(s => s.every((v, k) => { const e = Math.abs(v - r[k]); return Math.min(e, 1 - e) < 2e-3; }))) seen.push(r);
    }
    (atoms[el] ||= []).push(...seen.map(r => [...r, o ?? 1]));
  }
  return atoms;
}
/* Library file: {ops:[[...]], phases:[{..., o: index into ops, a:[El,x,y,z,occ, ...]}]} */
function openLibrary(lib) {
  const ops = lib.ops.map(o => null);
  return lib.phases.map(p => { const els = new Set(); for (let i = 0; i < p.a.length; i += 5) els.add(p.a[i]);
    return { ...p, els: [...els], get atoms() { const at = []; for (let i = 0; i < p.a.length; i += 5) at.push(p.a.slice(i, i + 5)); const v = expand(at, ops[p.o] ||= readOps(lib.ops[p.o])); Object.defineProperty(this, 'atoms', { value: v }); return v; } }; });
}
function parseCif(text, name) {
  const tok = []; { const lines = text.split(/\r?\n/); let ml = null; for (const l of lines) { if (l[0] === ';') { if (ml === null) ml = l.slice(1); else { tok.push({ v: ml, q: 1 }); ml = null; } continue; } if (ml !== null) { ml += '\n' + l; continue; } const re = /'((?:[^']|'(?=\S))*)'(?=\s|$)|"((?:[^"]|"(?=\S))*)"(?=\s|$)|#.*$|(\S+)/g; let k; while ((k = re.exec(l))) { if (k[1] !== undefined || k[2] !== undefined) tok.push({ v: k[1] ?? k[2], q: 1 }); else if (k[3]) tok.push({ v: k[3] }); } } }
  const kv = {}, loops = []; for (let i = 0; i < tok.length;) { const t = tok[i]; if (!t.q && /^loop_$/i.test(t.v)) { const h = []; i++; while (tok[i] && !tok[i].q && tok[i].v[0] === '_') h.push(tok[i++].v.toLowerCase()); const r = []; while (tok[i] && (tok[i].q || !/^(_|loop_|data_)/i.test(tok[i].v))) { r.push(tok[i++].v); } loops.push({ h, r }); } else if (!t.q && t.v[0] === '_' && tok[i + 1]) { kv[t.v.toLowerCase()] = tok[i + 1].v; i += 2; } else i++; }
  const num = v => parseFloat(String(v).replace(/\(.*/, '')), cell = ['length_a', 'length_b', 'length_c', 'angle_alpha', 'angle_beta', 'angle_gamma'].map(k => num(kv['_cell_' + k])); if (cell.some(v => !isFinite(v))) throw Error('This CIF has no unit cell.');
  const col = (...n) => { for (const L of loops) for (const k of n) { const c = L.h.indexOf(k); if (c >= 0) return L.r.filter((_, i) => i % L.h.length === c); } return null; };
  const sg = parseInt(kv['_space_group_it_number'] || kv['_symmetry_int_tables_number']) || 0, sym = (kv['_space_group_name_h-m_alt'] || kv['_symmetry_space_group_name_h-m'] || '').replace(/\s+/g, '').replace(/:.*/, '');
  let ops = col('_space_group_symop_operation_xyz', '_symmetry_equiv_pos_as_xyz'); if (!ops) { if (sg > 1 || !sg && !/^P-?1$/i.test(sym) || /^P-1$/i.test(sym)) throw Error('This CIF lists no symmetry operations. Export it again with them included.'); ops = ['x,y,z']; }
  if (cell.slice(0, 3).some(v => v <= 0) || cell.slice(3).some(v => v <= 0 || v >= 180) || !(recip(cell).V > 0)) throw Error('This CIF has an impossible unit cell.');
  const op = readOps(ops), at = [], F = col('_atom_site_calc_flag');
  const X = col('_atom_site_fract_x'), Y = col('_atom_site_fract_y'), Z = col('_atom_site_fract_z'), O = col('_atom_site_occupancy'), S = col('_atom_site_type_symbol') || col('_atom_site_label'); if (!X || !S) throw Error('This CIF has no atom positions.');
  X.forEach((_, i) => { let el = (String(S[i]).match(/^[A-Za-z]{1,2}/) || [''])[0]; el = el[0].toUpperCase() + (el[1] || '').toLowerCase(); if (!SF[el]) el = el[0]; if (el === 'D') el = 'H'; if (!SF[el]) throw Error(`Unknown element in this CIF: ${S[i]}`); const p = [num(X[i]), num(Y[i]), num(Z[i])]; if (p.some(v => !isFinite(v))) { if (F && /^dum/i.test(F[i])) return; throw Error(`Atom ${S[i]} in this CIF has no position, so its weight would be wrong.`); } const o = O ? num(O[i]) : 1; if (o < 0 || o > 1.05) throw Error(`Atom ${S[i]} in this CIF has an impossible occupancy, ${O[i]}.`); at.push([el, ...p, isFinite(o) ? o : 1]); });
  if (!at.some(a => a[4] > 0)) throw Error('This CIF has no atom positions.');
  const atoms = expand(at, op);
  let f = (kv['_chemical_formula_sum'] || '').replace(/\s+/g, ''); if (!f || f === '?') f = Object.keys(atoms).join('');
  const guess = sg || (Math.abs(cell[0] - cell[1]) + Math.abs(cell[1] - cell[2]) < 1e-4 && cell.slice(3).every(a => a === 90) ? 195 : cell[5] === 120 ? 143 : cell.slice(3).every(a => a === 90) ? (cell[0] === cell[1] ? 75 : 16) : cell[3] === 90 && cell[5] === 90 ? 3 : 1);
  if (sg >= 143 && sg <= 167 && Math.abs(cell[5] - 120) > 0.5) throw Error('This CIF uses rhombohedral axes. Export it with hexagonal axes.');
  return { id: 'cif:' + (name || f) + ':' + cell[0], f, label: kv['_chemical_name_mineral'] && kv['_chemical_name_mineral'] !== '?' ? kv['_chemical_name_mineral'] : f, sg: guess, sym: sym || '', cell, atoms, at, ops, cod: 1, src: `your file ${name || ''}`, own: 1, n: 5, eh: 0 };
}
root.XRD = { likelyError, amorphous, countFormula, hiddenH, diagnostics, microabsorption, tau, calibrate, STANDARDS, support, evidence, guess, SOURCES, setScattering, reflections, recip, prepare, baseline, findPeaks, search, fitChosen, refine, report, weights, parsePattern, parseCif, openLibrary, massOf, expand, newPhase, startModel, profile, systemOf, lines, screener, screenLines, finish, thin };
};
globalThis.XRD_FACTORY(globalThis);
