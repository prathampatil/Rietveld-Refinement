/* A small PDF writer: text, tables and vector plots on A4 pages, with the fonts every PDF reader has.
   Plain script; exposes globalThis.PDFDoc. No dependencies. */
{
/* Character widths, in thousandths of the font size, from code 32 on (Adobe's font metrics). */
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 0, 556, 0, 0, 0, 0, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 222, 222, 333, 333, 350, 556, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 0, 556, 0, 0, 0, 0, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 278, 278, 500, 500, 350, 556, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556];
const SYMBOL = { α: [97, 631], β: [98, 549], γ: [103, 411], δ: [100, 494], ε: [101, 439], ζ: [122, 494], η: [104, 603], θ: [113, 521], κ: [107, 549], λ: [108, 549], μ: [109, 576], ν: [110, 521], ξ: [120, 493], π: [112, 549], ρ: [114, 549], σ: [115, 603], τ: [116, 439], φ: [102, 521], χ: [99, 549], ψ: [121, 686], ω: [119, 686],
  Γ: [71, 603], Δ: [68, 612], Θ: [81, 741], Λ: [76, 686], Ξ: [88, 645], Π: [80, 768], Σ: [83, 592], Φ: [70, 763], Ψ: [89, 795], Ω: [87, 768], '√': [214, 549], '≥': [179, 549], '≤': [163, 549], '≈': [187, 549], '≠': [185, 549], '−': [45, 549], '→': [174, 987], '∞': [165, 713] };
const CP1252 = { '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '\u00a0': 0x20 };
const LOW = '₀₁₂₃₄₅₆₇₈₉', HIGH = { '⁰': '0', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−' }, BAR = '\u0305';
const num = v => String(+v.toFixed(2));
/* Text as pieces that one font can draw: [{font: R B or S, codes, w (em), shift, k (scale), bar}] */
function pieces(text, bold) {
  const out = [], put = (font, code, w, o = {}) => { const l = out[out.length - 1]; if (l && l.font === font && !l.shift === !o.shift && l.shift === o.shift && !l.bar && !o.bar) { l.codes.push(code); l.w += w * (o.k || 1); } else out.push({ font, codes: [code], w: w * (o.k || 1), k: 1, ...o }); };
  const one = (c, o) => {
    if (SYMBOL[c]) return put('S', SYMBOL[c][0], SYMBOL[c][1] / 1000, o);
    const i = CP1252[c] || c.charCodeAt(0), t = bold ? BOLD : REGULAR; if (i >= 32 && t[i - 32]) return put(bold ? 'B' : 'R', i, t[i - 32] / 1000, o);
    const p = c.normalize('NFKD')[0]; one(p !== c && p.charCodeAt(0) < 256 ? p : '?', o); // a letter these fonts lack
  };
  const s = [...String(text)];
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (c === BAR || c < ' ') continue; const l = LOW.indexOf(c);
    one(l >= 0 ? String(l) : HIGH[c] || c, l >= 0 ? { shift: -0.14, k: 0.72 } : HIGH[c] ? { shift: 0.33, k: 0.72 } : s[i + 1] === BAR ? { bar: 1 } : {});
  }
  return out;
}
const hex = c => { const v = parseInt(c.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(x => num(x / 255)).join(' '); };
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

globalThis.PDFDoc = class {
  constructor(title) { this.title = title; this.W = 595.28; this.H = 841.89; this.m = 42; this.pages = []; this.alpha = new Map(); this.page(); }
  get w() { return this.W - 2 * this.m; }
  page() { this.pages.push([]); this.y = this.m; return this; }
  need(h) { if (this.y + h > this.H - this.m - 18) this.page(); return this; } // start a new page when h does not fit
  put(s) { this.pages[this.pages.length - 1].push(s); }
  width(text, size = 9, bold = false) { return pieces(text, bold).reduce((a, p) => a + p.w, 0) * size; }
  /* x, y: baseline in points from the top left corner. */
  text(x, y, text, { size = 9, bold = false, color = '#101a33', align = 'left', up = false } = {}) {
    const P = pieces(text, bold), w = P.reduce((a, p) => a + p.w, 0) * size; let at = align === 'right' ? -w : align === 'center' ? -w / 2 : 0;
    const place = (a, b) => up ? `0 1 -1 0 ${num(x - b)} ${num(this.H - y + a)}` : `1 0 0 1 ${num(x + a)} ${num(this.H - y + b)}`; // along and above the baseline
    for (const p of P) {
      this.put(`BT ${hex(color)} rg /${p.font} ${num(size * p.k)} Tf ${place(at, (p.shift || 0) * size)} Tm <${p.codes.map(c => c.toString(16).padStart(2, '0')).join('')}> Tj ET`);
      if (p.bar) this.put(`q ${hex(color)} RG ${num(size * 0.06)} w ${place(at, 0)} cm ${num(0.06 * size)} ${num(0.8 * size)} m ${num((p.w - 0.06) * size)} ${num(0.8 * size)} l S Q`);
      at += p.w * size;
    }
    return w;
  }
  rect(x, y, w, h, color) { this.put(`q ${hex(color)} rg ${num(x)} ${num(this.H - y - h)} ${num(w)} ${num(h)} re f Q`); }
  line(x1, y1, x2, y2, color = '#d4d9e4', w = 0.6) { this.put(`q ${hex(color)} RG ${num(w)} w ${num(x1)} ${num(this.H - y1)} m ${num(x2)} ${num(this.H - y2)} l S Q`); }
  wrap(text, width, size = 9, bold = false) {
    const out = []; let l = '';
    for (const t of String(text).split(/\s+/)) { const n = l ? l + ' ' + t : t; if (l && this.width(n, size, bold) > width) { out.push(l); l = t; } else l = n; }
    if (l) out.push(l); return out;
  }
  cut(text, width, size, bold) { const s = [...String(text)]; if (this.width(text, size, bold) <= width) return String(text); while (s.length > 1 && this.width(s.join('') + '…', size, bold) > width) s.pop(); return s.join('') + '…'; }
  para(text, { size = 9, color = '#101a33', bullet = false, gap = 4, bold = false } = {}) {
    const x = this.m + (bullet ? 11 : 0);
    this.wrap(text, this.w - (bullet ? 11 : 0), size, bold).forEach((l, i) => { this.need(size * 1.4); if (bullet && !i) this.text(this.m + 1, this.y + size, '•', { size, color }); this.text(x, this.y + size, l, { size, color, bold }); this.y += size * 1.4; });
    this.y += gap; return this;
  }
  heading(text, { size = 12.5, keep = 60 } = {}) { this.need(size + 10 + keep); if (this.y > this.m) this.y += 9; this.text(this.m, this.y + size, text, { size, bold: true }); this.y += size + 7; return this; }
  /* cols: [{t: heading, n: numeric, sw: colour squares, max: widest in points}], rows: lists of texts, or {sw, t} for a cell with a colour square. */
  table(cols, rows, { size = 8.2 } = {}) {
    const val = c => c && c.t !== undefined ? String(c.t) : String(c ?? ''), box = c => c && c.sw ? 11 : 0, pad = 9;
    const fit = s => cols.map((c, i) => Math.min(c.max || 1e9, Math.max(this.width(c.t, s, true), ...rows.map(r => this.width(val(r[i]), s) + box(r[i]))))), sum = a => a.reduce((x, y) => x + y, 0);
    let s = size, w = fit(s), room = this.w - pad * (cols.length - 1); while (sum(w) > room && s > 6) { s -= 0.2; w = fit(s); }
    if (sum(w) > room) { const k = room / sum(w); w = w.map(v => v * k); }
    const h = s * 1.62, xs = w.map((_, i) => this.m + sum(w.slice(0, i)) + pad * i), cell = (c, i, y, o) => { const t = this.cut(val(c), w[i] - box(c) + 0.5, s, o.bold); if (box(c)) this.rect(xs[i], y - s * 0.72, s * 0.8, s * 0.8, c.sw); this.text(cols[i].n ? xs[i] + w[i] : xs[i] + box(c), y, t, { size: s, align: cols[i].n ? 'right' : 'left', ...o }); };
    const head = () => { cols.forEach((c, i) => cell(c.t, i, this.y + s, { bold: true })); this.y += h; this.line(this.m, this.y - s * 0.28, this.m + this.w, this.y - s * 0.28, '#54607a', 0.7); };
    this.need(3 * h); head();
    for (const r of rows) { if (this.y + h > this.H - this.m - 18) { this.page(); head(); } r.forEach((c, i) => cell(c, i, this.y + s, {})); this.y += h; this.line(this.m, this.y - s * 0.28, this.m + this.w, this.y - s * 0.28, '#e4e8f0', 0.4); }
    this.y += 6; return this;
  }
  gs(a) { const k = num(a); if (!this.alpha.has(k)) this.alpha.set(k, 'G' + this.alpha.size); return '/' + this.alpha.get(k) + ' gs '; }
  /* Draws the plots made by the page: path (M, L, Z), line, circle, rect and text, scaled to the given width. */
  svg(src, x, y, width) {
    const [, , vw, vh] = /viewBox="([^"]+)"/.exec(src)[1].split(/\s+/).map(Number), k = width / vw, X = v => num(x + v * k), Y = v => num(this.H - y - v * k);
    for (const e of src.matchAll(/<(path|line|circle|rect|text)\b([^>]*?)\/?>(?:([^<]*)<\/text>)?/g)) {
      const a = Object.fromEntries([...e[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])), f = n => +a[n] || 0, stroke = a.stroke && a.stroke !== 'none', fill = a.fill !== 'none' && (a.fill || e[1] !== 'line' && e[1] !== 'path');
      const op = a.opacity === undefined ? 1 : +a.opacity; if (!op || e[1] === 'rect' && !f('width')) continue;
      if (e[1] === 'text') { const t = /translate\(([-\d.]+) ([-\d.]+)\) rotate\(-90\)/.exec(a.transform || ''); this.text(x + (t ? +t[1] : f('x')) * k, y + (t ? +t[2] : f('y')) * k, unesc(e[3] || ''), { size: f('font-size') * k, color: a.fill, align: { middle: 'center', end: 'right' }[a['text-anchor']] || 'left', up: !!t }); continue; }
      let d = '';
      if (e[1] === 'path') d = (a.d || '').replace(/([ML])\s*([-\d.]+)[ ,]([-\d.]+)|Z/g, (m, c, p, q) => m === 'Z' ? 'h ' : `${X(+p)} ${Y(+q)} ${c === 'M' ? 'm' : 'l'} `);
      if (e[1] === 'line') d = `${X(f('x1'))} ${Y(f('y1'))} m ${X(f('x2'))} ${Y(f('y2'))} l `;
      if (e[1] === 'rect') d = `${X(f('x'))} ${Y(f('y') + f('height'))} ${num(f('width') * k)} ${num(f('height') * k)} re `;
      if (e[1] === 'circle') { const c = 0.5523, r = f('r'), u = f('cx'), v = f('cy'), P = (p, q) => `${X(u + p * r)} ${Y(v + q * r)} `; d = P(1, 0) + 'm ' + P(1, c) + P(c, 1) + P(0, 1) + 'c ' + P(-c, 1) + P(-1, c) + P(-1, 0) + 'c ' + P(-1, -c) + P(-c, -1) + P(0, -1) + 'c ' + P(c, -1) + P(1, -c) + P(1, 0) + 'c '; }
      if (!d || !fill && !stroke) continue; const dash = a['stroke-dasharray'] ? `[${a['stroke-dasharray'].split(/[\s,]+/).map(v => num(v * k)).join(' ')}] 0 d ` : '';
      this.put(`q 1 j ${this.gs(op * (fill && a['fill-opacity'] !== undefined ? +a['fill-opacity'] : 1))}${fill ? hex(a.fill || '#000000') + ' rg ' : ''}${stroke ? `${hex(a.stroke)} RG ${num((a['stroke-width'] === undefined ? 1 : +a['stroke-width']) * k)} w ${dash}` : ''}${d}${fill ? stroke ? 'B' : 'f' : 'S'} Q`);
    }
    return vh * k;
  }
  /* The finished file. foot: text at the left of every page's foot. */
  async blob(foot = '') {
    this.pages.forEach((p, i) => { const last = p, y = this.H - this.m + 6, o = { size: 7.5, color: '#54607a' }, keep = this.pages; this.pages = [last]; this.text(this.m, y, foot, o); this.text(this.W - this.m, y, `Page ${i + 1} of ${keep.length}`, { ...o, align: 'right' }); this.pages = keep; });
    const enc = new TextEncoder(), parts = [], at = []; let size = 0; const add = b => { const v = typeof b === 'string' ? enc.encode(b) : b; parts.push(v); size += v.length; };
    const obj = (n, ...b) => { at[n] = size; add(`${n} 0 obj\n`); b.forEach(add); add('\nendobj\n'); }, str = s => '<feff' + [...String(s)].flatMap(c => c.length > 1 ? [c.charCodeAt(0), c.charCodeAt(1)] : [c.charCodeAt(0)]).map(v => v.toString(16).padStart(4, '0')).join('') + '>';
    add('%PDF-1.4\n'); add(new Uint8Array([37, 226, 227, 207, 211, 10])); const N = this.pages.length, id = i => 7 + 2 * i;
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${N} /Kids [${this.pages.map((_, i) => id(i) + ' 0 R').join(' ')}] >>`);
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'); obj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>');
    obj(6, `<< /Title ${str(this.title)} /Creator (Phase fit) /CreationDate (D:${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}Z) >>`);
    const res = `<< /Font << /R 3 0 R /B 4 0 R /S 5 0 R >> /ExtGState << ${[...this.alpha].map(([a, n]) => `/${n} << /ca ${a} /CA ${a} >>`).join(' ')} >> >>`;
    for (let i = 0; i < N; i++) {
      let c = enc.encode(this.pages[i].join('\n')), z = ''; if (typeof CompressionStream === 'function') { c = new Uint8Array(await new Response(new Blob([c]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); z = '/Filter /FlateDecode '; }
      obj(id(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources ${res} /Contents ${id(i) + 1} 0 R >>`); obj(id(i) + 1, `<< ${z}/Length ${c.length} >>\nstream\n`, c, '\nendstream');
    }
    const x = size, n = 7 + 2 * N; add(`xref\n0 ${n}\n0000000000 65535 f \n` + at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${n} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
};
}
