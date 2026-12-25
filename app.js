/* Phase fit: the page. The maths lives in engine.js and runs in a worker. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = globalThis.XRD; X.setScattering(ELEMENTS);
const libs = X.openLibrary(LIBRARY), own = [];
const S = { step: 1, name: '', raw: null, els: new Set(), off: new Set(), res: null, cur: 0, view: 'overlay', zoom: null, hide: new Set(), tab: 'peaks', hot: null, lab: true, sq: false, cal: null, um: 0 };
const LIGHT = { bg: '#ffffff', ink: '#101a33', mut: '#54607a', line: '#d4d9e4', c: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'] };
const col = j => `var(--c${j % 8})`;
const live = () => ({ bg: 'var(--bg)', ink: 'var(--ink)', mut: 'var(--mut)', line: 'var(--line)', c: LIGHT.c.map((_, j) => col(j)) });
const sub = f => esc(f).replace(/(\d+)/g, '<sub>$1</sub>');
const name = p => p.label && p.label !== p.f ? `${esc(p.label)} (${sub(p.f)})` : sub(p.f);
const plain = p => p.label && p.label !== p.f ? p.label : p.f, low = s => String(s).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]), nice = p => p.label && p.label !== p.f ? p.label : low(p.f);
const hkl = (v, bar = true) => { const s = v.map(n => n < 0 ? (bar ? String(-n).split('').map(c => c + '\u0305').join('') : '-' + -n) : String(n)); return `(${s.join(v.some(n => Math.abs(n) > 9) || !bar ? ' ' : '')})`; };
const sg = s => esc(s || '').replace(/_(\d)/g, '<sub>$1</sub>').replace(/-(\d)/g, '$1\u0305');
const fx = (v, n) => v == null || !isFinite(v) ? '' : v.toFixed(n);

/* ---- steps ---- */
const STEPS = ['Pattern', 'Elements', 'Phases', 'Results'];
function go(n) {
  S.step = n; for (let i = 1; i < 5; i++) $('s' + i).hidden = i !== n;
  steps(); if (n === 1) preview(); if (n === 3) candidates(); if (n === 4) results(); scrollTo(0, 0);
}
function steps() {
  const n = S.step; $('steps').innerHTML = STEPS.map((t, i) => `<li><button ${i + 1 === n ? 'aria-current="step"' : ''} data-n="${i + 1}" ${i + 1 > reach() ? 'disabled' : ''}>${i + 1}. ${t}</button></li>`).join('');
}
const reach = () => !S.raw || !range() ? 1 : S.res ? 4 : S.els.size || $('unk').checked ? 3 : 2;
$('steps').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled && !S.busy) go(+b.dataset.n); };

/* ---- 1 pattern ---- */
function load(text, nm, set = {}) {
  $('err1').textContent = '';
  try {
    S.raw = X.parsePattern(text, nm); S.um = 0; S.off.clear(); S.name = nm.replace(/\.[^.]+$/, ''); S.res = null; S.zoom = null;
    const x = S.raw.x; $('lo').value = Math.max(Math.floor(x[0] * 100) / 100, set.lo ?? 0); $('hi').value = Math.min(Math.ceil(x[x.length - 1] * 100) / 100, set.hi ?? 180);
    if (set.src) $('src').value = set.src; if (set.wl) $('wl').value = set.wl; if ('ka2' in set) $('ka2').checked = set.ka2; $('wlrow').hidden = $('src').value !== 'own';
    if (set.els) { S.els = new Set(set.els); $('unk').checked = false; table(); }
    stale();
  } catch (e) { S.raw = null; $('err1').textContent = e.message; }
  go(1);
}
const readFile = f => f.text().then(t => load(t, f.name)).catch(() => { $('err1').textContent = 'I could not read that file.'; });
$('file').onchange = e => { if (e.target.files[0]) readFile(e.target.files[0]); e.target.value = ''; };
for (const t of ['dragenter', 'dragover']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('over'); });
for (const t of ['dragleave', 'drop']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.remove('over'); });
$('drop').addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) readFile(f); });
$('ex').innerHTML = EXAMPLES.map((e, i) => `<button data-i="${i}">${esc(e.title)}</button>`).join('');
$('ex').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = EXAMPLES[b.dataset.i]; const y = x.y, a = []; for (let i = 0; i < y.length; i++) a.push((x.x0 + i * x.dx).toFixed(4) + ' ' + y[i]); load(a.join('\n'), x.title + '.xy', x); S.note = x.note; preview(); };
$('src').onchange = () => { if (S.cal) uncal('The X-ray source changed, so choose the standard scan again.'); $('wlrow').hidden = $('src').value !== 'own'; if ($('src').value === 'own') $('ka2').checked = false; };
const stale = () => { const b = beam(); if (S.cal && (S.cal.src !== b.src || S.cal.r2 !== b.r2 || Math.abs(S.cal.l1 - (b.l1 || X.SOURCES[b.src].l1)) > 1e-6 || S.cal.mono !== b.mono)) uncal('The X-ray settings changed, so choose the standard scan again.'); };
for (const i of ['ka2', 'wl', 'mono']) $(i).addEventListener('change', stale);
for (const i of ['lo', 'hi']) $(i).onchange = preview;
const range = () => { let a = parseFloat($('lo').value), b = parseFloat($('hi').value); if (!isFinite(a)) a = -1; if (!isFinite(b)) b = 999; return b - a > 5 ? [a, b] : null; }; // null: too short to fit
const CRYSTAL = { graphite: 3.354, germanium: 3.266 }; // spacing of the reflecting planes, Å
const beam = () => {
  const s = $('src').value, r2 = $('ka2').checked ? 0.5 : 0, own = +$('wl').value || 1, b = s === 'own' ? { src: near(own), l1: own, l2: own * 1.00249, r2 } : { src: s, r2 };
  const d = CRYSTAL[$('mono').value], q = d ? (b.l1 || X.SOURCES[s].l1) / (2 * d) : 0; return { ...b, mono: q && q < 1 ? 2 * Math.asin(q) * 180 / Math.PI : 0 }; // its 2θ polarises the beam
};
const inst = () => ({ ...beam(), cal: S.cal });
function uncal(msg = '') { S.cal = null; $('uncal').hidden = true; $('calmsg').textContent = msg || "It removes the instrument's own peak width and 2θ offset, which gives true crystallite sizes."; }
$('uncal').onclick = () => uncal();
$('cal').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('calmsg').textContent = 'Reading the standard scan';
  try { const p = X.parsePattern(await f.text(), f.name); await new Promise(r => setTimeout(r, 30)); S.cal = X.calibrate(X.prepare(p.x, p.y), $('std').value, beam()); S.cal.file = f.name; S.cal.mono = beam().mono; $('uncal').hidden = false;
    $('calmsg').textContent = `Using ${f.name}: ${S.cal.lines} lines matched, zero offset ${S.cal.zero.toFixed(3)}°.`; } catch (x) { uncal(x.message); }
};
const near = w => Object.entries(X.SOURCES).sort((a, b) => Math.abs(a[1].l1 - w) - Math.abs(b[1].l1 - w))[0][0];
const prepared = () => { const [a, b] = range(); return X.prepare(S.raw.x, S.raw.y, { min: a, max: b }); };
function preview() {
  const p = $('pre'), ok = S.raw && range(); if (S.raw) $('err1').textContent = ok ? '' : 'The 2θ range is too short to fit. Make it wider than 5°.';
  p.hidden = !ok; $('n1').disabled = !ok; steps(); if (!ok) return; const W = p.clientWidth || 700, H = 250, C = live(), [a, b] = range(), x = [], y = [];
  S.raw.x.forEach((v, i) => { if (v >= a && v <= b) { x.push(v); y.push(S.raw.y[i]); } }); if (x.length < 50) { p.innerHTML = ''; return; }
  let mx = 0; for (const v of y) mx = Math.max(mx, v); const f = v => 10 + (v - x[0]) / (x[x.length - 1] - x[0]) * (W - 20), g = v => H - 52 - v / mx * (H - 66);
  p.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Loaded pattern">${axis(x[0], x[x.length - 1], f, H - 48, C, W)}<path d="${path(x, y, f, g, W)}" fill="none" stroke="${C.ink}" stroke-width="1.3"/></svg><p class="hint">${esc(S.name)}: ${x.length} points, 2θ ${x[0].toFixed(1)}° to ${x[x.length - 1].toFixed(1)}°${S.note && EXAMPLES.some(e => e.title === S.name) ? '. ' + esc(S.note) : ''}</p>`;
}
$('n1').onclick = () => go(2);

/* ---- 2 elements ---- */
const ROWS = ['H,,,,,,,,,,,,,,,,,He', 'Li,Be,,,,,,,,,,,B,C,N,O,F,Ne', 'Na,Mg,,,,,,,,,,,Al,Si,P,S,Cl,Ar', 'K,Ca,Sc,Ti,V,Cr,Mn,Fe,Co,Ni,Cu,Zn,Ga,Ge,As,Se,Br,Kr', 'Rb,Sr,Y,Zr,Nb,Mo,Tc,Ru,Rh,Pd,Ag,Cd,In,Sn,Sb,Te,I,Xe', 'Cs,Ba,La,Hf,Ta,W,Re,Os,Ir,Pt,Au,Hg,Tl,Pb,Bi,Po,At,Rn', ',,,Ce,Pr,Nd,Pm,Sm,Eu,Gd,Tb,Dy,Ho,Er,Tm,Yb,Lu,', ',,,Th,Pa,U,Np,Pu,Am,Cm,,,,,,,,'];
const NAMES = Object.fromEntries('H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium'.split(',').map(t => t.split(' ')));
const inLib = new Set(libs.flatMap(p => p.els));
function table() {
  $('pt').innerHTML = ROWS.map(r => r.split(',').map(e => e ? `<button data-e="${e}" title="${NAMES[e]}" aria-label="${e}, ${NAMES[e]}" aria-pressed="${S.els.has(e)}" ${inLib.has(e) ? '' : 'disabled'}>${e}</button>` : '<i></i>').join('')).join('');
  $('picked').textContent = $('unk').checked ? '' : S.els.size ? `${[...S.els].join(', ')}: ${pool().length} phases in the library` : 'No elements picked yet.';
  $('n2').disabled = !(S.els.size && pool().length) && !$('unk').checked;
}
const pool = () => [...own, ...libs.filter(p => p.els.every(e => S.els.has(e)))];
$('pt').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.e; S.els.has(v) ? S.els.delete(v) : S.els.add(v); S.res = null; table(); $('pt').querySelector(`[data-e="${v}"]`).focus(); };
$('unk').onchange = () => { S.res = null; table(); };
$('b2').onclick = () => go(1); $('n2').onclick = () => go(3);

/* ---- 3 candidates ---- */
const LISTED = 400;
const matching = P => { const q = $('q').value.trim().toLowerCase(); return q ? P.filter(p => (plain(p) + ' ' + p.f).toLowerCase().includes(q)) : P; };
function candidates() {
  const u = $('unk').checked, P = u ? own : pool(), M = matching(P), some = !!$('q').value.trim();
  $('cl').textContent = u ? `All ${libs.length} library phases will be compared with your pattern, and the most promising tested in combination. This can take a minute or two.` : `${P.length} phases contain only the elements you picked. Untick any that cannot be in your sample. The most often reported come first.`;
  $('cand').hidden = u && !own.length; for (const i of ['q', 'all', 'none']) $(i).hidden = u; $('all').textContent = some ? 'Tick these' : 'Tick all'; $('none').textContent = some ? 'Untick these' : 'Untick all'; $('how2').disabled = u; if (u) $('how1').checked = true;
  $('cand').innerHTML = (M.slice(0, LISTED).map(p => `<label><input type="checkbox" data-id="${esc(p.id)}" ${S.off.has(p.id) ? '' : 'checked'}><span>${name(p)}</span><span>${sg(p.sym)}</span><small>${p.own ? `your file <button class="at" data-del="${esc(p.id)}" aria-label="Remove ${esc(plain(p))}">Remove</button>` : p.cod ? 'measured structure' : 'calculated structure'}</small></label>`).join('') || '<label>No phase matches.</label>')
    + (M.length > LISTED ? `<p class="hint">Only the first ${LISTED} of ${M.length} are listed. Every ticked phase is tested, listed or not. To find one, filter by name or formula above.</p>` : '');
  count();
}
const ticked = () => ($('unk').checked ? own : pool()).filter(p => !S.off.has(p.id));
function count() { const n = ticked().length; $('n3').disabled = !$('unk').checked && !n || ($('how2').checked && n > 8); $('n3').textContent = $('how2').checked && n > 8 ? 'Tick 8 phases or fewer' : 'Run the fit'; $('nt').textContent = $('unk').checked ? '' : `${n} of ${pool().length} ticked`; }
$('cand').onchange = e => { const id = e.target.dataset.id; e.target.checked ? S.off.delete(id) : S.off.add(id); count(); };
$('cand').onclick = e => { const id = e.target.dataset.del; if (!id) return; e.preventDefault(); own.splice(own.findIndex(p => p.id === id), 1); S.off.delete(id); candidates(); };
$('q').oninput = candidates; $('all').onclick = () => { matching(pool()).forEach(p => S.off.delete(p.id)); candidates(); }; $('none').onclick = () => { matching(pool()).forEach(p => S.off.add(p.id)); candidates(); };
$('how1').onchange = $('how2').onchange = count; $('b3').onclick = () => go(2);
$('cif').onchange = async e => { $('err3').textContent = ''; for (const f of e.target.files) try { const p = X.parseCif(await f.text(), f.name); p.els = Object.keys(p.atoms); const i = own.findIndex(q => q.id === p.id); i < 0 ? own.push(p) : own[i] = p; } catch (x) { $('err3').textContent = `${f.name}: ${x.message}`; } e.target.value = ''; candidates(); };

/* ---- run ---- */
let worker = null, code = null;
function boot() {
  const main = function () { self.onmessage = e => { const { data, inst, els, how, max, raw, ops, own } = e.data; XRD.setScattering(els); const tell = (f, t) => self.postMessage({ f, t });
    try { const d = XRD.prepare(data.x, data.y, data.range); const P = own.concat(XRD.openLibrary({ ops, phases: raw })); const opt = { inst, max, tell };
      const M = how === 'fit' ? [XRD.fitChosen(d, P, opt)] : how === 'all' ? XRD.guess(d, P, opt) : XRD.search(d, P, opt);
      self.postMessage({ done: M.map(m => XRD.report(d, m)) }); } catch (x) { self.postMessage({ err: x.message || String(x) }); } }; };
  code ||= URL.createObjectURL(new Blob([`(${globalThis.XRD_FACTORY})(self);(${main})();`], { type: 'text/javascript' })); return new Worker(code);
}
function busy(on) { S.busy = on; $('prog').hidden = !on; $('n3').disabled = on; $('b3').disabled = on; if (!on) count(); }
$('n3').onclick = () => {
  const u = $('unk').checked, how = u ? 'all' : $('how2').checked ? 'fit' : 'search', P = u ? libs : ticked(), ids = new Set(P.map(p => p.id)), [a, b] = range();
  busy(true); $('err3').textContent = ''; $('fill').style.width = '0'; $('ptxt').textContent = 'Starting';
  worker = boot(); worker.onerror = e => { busy(false); $('err3').textContent = 'The fit stopped: ' + (e.message || 'unknown error'); };
  worker.onmessage = ({ data: m }) => {
    if (m.t) { $('fill').style.width = 100 * m.f + '%'; $('ptxt').textContent = m.t; return; }
    worker.terminate(); worker = null; busy(false);
    if (m.err || !m.done.length) { $('err3').textContent = m.err ? 'The fit stopped: ' + m.err : 'None of these phases matches the pattern. Check the X-ray source and the elements, or add a CIF.'; return; }
    S.res = m.done; S.set = { source: $('src').value === 'own' ? $('wl').value + ' Å' : $('src').value + ' Kα', ka2: $('ka2').checked, mono: $('mono').value, range: range(), cal: S.cal && `${S.cal.which}, ${S.cal.file}`, how: { all: 'whole library, elements unknown', fit: 'chosen phases only', search: 'best combination of the ticked phases' }[how], els: u ? '' : [...S.els].join(' ') }; for (const r of S.res) for (const p of r.phases) p.wt0 = p.wt; absorb(); S.cur = 0; S.zoom = null; S.hide.clear(); S.tab = 'peaks'; S.hot = null; go(4);
  };
  worker.postMessage({ data: { x: S.raw.x, y: S.raw.y, range: { min: a, max: b } }, inst: inst(), els: ELEMENTS, how, max: +$('mx').value, ops: LIBRARY.ops, raw: LIBRARY.phases.filter(p => ids.has(p.id)), own: own.filter(p => !S.off.has(p.id)) });
};
$('stop').onclick = () => { if (worker) worker.terminate(); worker = null; busy(false); };

/* ---- 4 results ---- */
const R = () => S.res[S.cur];
function absorb() { for (const r of S.res) { const L = X.likelyError(r.phases.map(p => ({ wt: p.wt0, dwt: p.dwt, mu: p.mu, rho: p.rho })), S.um), c = S.um > 0 && r.phases.length > 1 ? X.microabsorption(r.phases.map(p => ({ wt: p.wt0, mu: p.mu, rho: p.rho })), S.um) : null; r.coarse = c && c.coarse; r.phases.forEach((p, i) => { p.wt = c ? c.wt[i] : p.wt0; p.err = L[i]; }); } }
const signed = (v, n) => { const t = Math.abs(v).toFixed(n); return (v < 0 && +t ? '−' : v > 0 && +t ? '+' : '') + t; }, swell = p => 100 * (X.recip(p.cell).V / X.recip(p.cell0).V - 1); // cell volume against the starting structure
const found = p => `${p.diag.hit} of ${p.diag.lines} of its own lines found`;
function results() {
  if (!S.res) return; const r = R(), P = r.phases, flat = r.disp;
  $('comp').innerHTML = '<h2>Composition</h2><div id="rows"></div>' +
    (P.length > 1 ? `<div class="um"><label for="um">Particle size in µm, if you know it</label><input id="um" type="number" min="0" max="100" step="0.5" value="${S.um || ''}"><p class="hint" id="umh"></p></div>` : '') +
    (P.length > 1 ? '<p class="hint">The ± is the usual error, judged from 20 weighed oxide mixtures. About 1 result in 4 is further off, and other kinds of sample may do worse.</p>' : '') +
    `<dl><dt>Misfit, Rwp</dt><dd>${r.rwp.toFixed(1)}%</dd>${r.counts ? `<dt>Best possible, Rexp</dt><dd>${r.rexp.toFixed(1)}%</dd><dt>Goodness of fit</dt><dd>${r.gof.toFixed(2)}</dd>` : ''}<dt>Peaks explained</dt><dd>${r.peaks.filter(p => p.ok).length} of ${r.peaks.length}</dd><dt>Peak shift from sample height</dt><dd>${signed(flat, 3)}°</dd></dl>${r.counts ? '<p class="hint">Goodness of fit is Rwp divided by Rexp. 1 is perfect.</p>' : '<p class="hint">These intensities are not raw counts, so a goodness of fit cannot be given.</p>'}`;
  if ($('um')) $('um').oninput = e => { S.um = Math.min(100, Math.max(0, +e.target.value || 0)); absorb(); amounts(); };
  $('exp').innerHTML = [['png', 'Plot (PNG)'], ['comp', 'Phase contents (CSV)'], ['peaks', 'Peak matching (CSV)'], ['refl', 'All reflections (CSV)'], ['curves', 'Fitted curves (CSV)']].map(([k, t]) => `<button data-k="${k}">${t}</button>`).join(''); $('saved').textContent = '';
  for (const b of $('view').children) b.setAttribute('aria-pressed', b.dataset.v === S.view);
  amounts();
}
/* Everything that follows from the weight percents, which change while a particle size is typed. The box itself and
   the export buttons are left alone, so that typing keeps the focus and the next click is not lost. */
function amounts() {
  const r = R(), P = r.phases, by = S.by = P.map((p, i) => i).sort((a, b) => P[b].wt - P[a].wt);
  $('ans').hidden = S.res.length < 2;
  $('ans').innerHTML = S.res.map((q, i) => `<button role="tab" data-i="${i}" aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}"><span>${i + 1}. ${q.phases.slice().sort((a, b) => b.wt - a.wt).map(p => esc(nice(p))).join(' + ')}</span><span class="mut">misfit Rwp ${q.rwp.toFixed(1)}%</span></button>`).join('');
  $('rows').innerHTML = by.map(j => `<div class="row"><i class="sw" style="background:${col(j)}"></i><span>${name(P[j])}</span><b>${P[j].wt.toFixed(1)}%</b><div class="meter"><i style="width:${P[j].wt}%;background:${col(j)}"></i></div><small style="margin:0">${P.length > 1 ? `± ${Math.max(1, P[j].err).toFixed(0)} points, ` : ''}${sg(P[j].sym)}. ${found(P[j])}</small></div>`).join('');
  if ($('umh')) $('umh').textContent = S.um ? 'The weights are corrected for X-ray absorption in particles of this size. Clear the box to undo.' : 'Corrects the weights for X-ray absorption inside the particles.';
  const w = warnings(r); $('warn').innerHTML = `<h2>${w.length ? 'Check before you trust it' : 'Nothing unusual found'}</h2>` + (w.length ? `<ul>${w.map(t => `<li>${t}</li>`).join('')}</ul>` : '<p class="mut">Still look at the difference curve: it should be flat.</p>');
  $('leg').innerHTML = by.map(j => `<button data-j="${j}" aria-pressed="${!S.hide.has(j)}"><i class="sw" style="background:${col(j)}"></i>${esc(nice(P[j]))}</button>`).join('');
  $('ptab').innerHTML = [['peaks', 'Measured peaks'], ...by.map(j => [String(j), nice(P[j])])].map(([v, t]) => `<button data-t="${v}" aria-pressed="${S.tab === v}">${esc(t)}</button>`).join('');
  $('det').innerHTML = `<table><thead><tr><th>Phase</th><th>Space group</th><th>a, b, c (Å)</th><th>α, β, γ (°)</th><th class="n">Cell volume change (%)</th><th class="n">Density (g/cm³)</th><th class="n">Absorption (1/cm)</th><th class="n">Crystallite size (nm)</th>${r.cal ? '<th class="n">Microstrain (×10⁻⁶)</th>' : ''}<th>Texture</th><th>Structure from</th></tr></thead><tbody>${by.map(j => { const p = P[j]; return `<tr><td>${name(p)}</td><td>${sg(p.sym)}</td><td>${p.cell.slice(0, 3).map(v => v.toFixed(4)).join(', ')}</td><td>${p.cell.slice(3).map(v => +v.toFixed(2)).join(', ')}</td><td class="n">${signed(swell(p), 2)}</td><td class="n">${fx(p.rho, 2)}</td><td class="n">${p.mu.toFixed(0)}</td><td class="n">${p.size && p.size < 150 ? (r.cal ? '' : '≥ ') + p.size.toFixed(0) : 'over 150'}</td>${r.cal ? `<td class="n">${p.strain.toFixed(0)}</td>` : ''}<td>${p.ax && Math.abs(p.md - 1) > 0.03 ? `${hkl(p.ax)}, factor ${p.md.toFixed(2)}` : 'none found'}</td><td>${esc(p.src)}</td></tr>`; }).join('')}</tbody></table><p class="hint">${r.cal ? 'Size and strain are corrected with your standard scan. They assume the same size in every direction.' : 'Crystallite size is a lower limit, because without a standard scan the broadening from the instrument is counted as if it came from the sample.'} It is not the particle size: one particle can hold many crystallites. The volume change is against the library structure, and a large one can mean a solid solution.</p>`;
  draw(); tables();
}
function warnings(r) {
  const w = [], P = r.phases, miss = r.peaks.filter(p => !p.ok), fs = P.map(p => p.f), t = p => name(p);
  if (r.rwp > 20 || (r.counts && r.gof > 6)) w.push('The fit is poor. A phase may be missing, or the X-ray source may be set wrongly.');
  if (Math.abs(r.disp) > 0.25) w.push(`The peaks are shifted by ${signed(r.disp, 2)}°, more than sample height usually explains. Check that the sample was level with the holder, and that the X-ray source is right.`);
  if (miss.length) w.push(`${miss.length} peak${miss.length > 1 ? 's are' : ' is'} not explained by these phases: 2θ ${miss.slice(0, 5).map(p => p.tt.toFixed(1) + '°').join(', ')}${miss.length > 5 ? ' and more' : ''}.`);
  if (P.some(p => p.sg === 227 && p.f === 'Fe3O4') || P.some(p => p.label === 'Maghemite')) w.push('XRD often cannot tell magnetite from maghemite (γ-Fe₂O₃). Confirm with Mössbauer or Raman if it matters.');
  const riv = S.res.findIndex((q, i) => i !== S.cur && q.rwp < r.rwp * 1.04 && q.phases.map(p => p.f).sort().join() !== fs.slice().sort().join()); if (riv >= 0) w.push(`Answer ${riv + 1} fits about as well. Use what you know of the chemistry to choose.`);
  const mu = P.filter(p => p.wt > 3).map(p => p.mu), hi = Math.max(...mu), lo = Math.min(...mu); if (mu.length > 1 && hi / lo > 2.5 && hi > 900) w.push('These phases absorb X-rays very differently, so the weight percent can be off by 10 points or more unless the powder is very fine. ' + (S.um ? 'The correction for particle size reduces this but does not remove it.' : 'If you know the particle size, enter it under Composition.'));
  if (r.coarse) w.push('These particles are too coarse for the absorption correction to be reliable. Grinding the sample finer is the only real cure.');
  if (r.humps.length) w.push(`There is a broad hump near 2θ ${r.humps.map(h => h.x.toFixed(0) + '°').join(' and ')}. It points to glass, a sample holder or other amorphous matter, which the weight percent leaves out.`);
  if (P.length > 1) P.filter(p => p.diag.verdict !== 'strong').forEach(p => w.push(`${t(p)} is not certain: ${found(p)}.`));
  P.filter(p => p.edge).forEach(p => w.push(`The unit cell of ${t(p)} was stretched as far as the program allows, so it may be the wrong phase or a different composition.`));
  P.filter(p => p.wt < 2).forEach(p => w.push(`${t(p)} is below 2%, close to the detection limit.`));
  P.filter(p => p.ax && (p.md < 0.75 || p.md > 1.35)).forEach(p => w.push(`${t(p)} has strongly aligned crystals, which makes its weight percent less certain.`));
  P.filter(p => /^Materials/.test(p.src)).forEach(p => w.push(`${t(p)} rests on a calculated structure, because no measured one was found.`));
  if (r.also) w.push(`${r.also} slightly distorted version${r.also > 1 ? 's' : ''} of the same phases fit${r.also > 1 ? '' : 's'} equally well and ${r.also > 1 ? 'are' : 'is'} not listed.`);
  return w;
}
$('ans').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.cur = +b.dataset.i; S.hide.clear(); S.tab = 'peaks'; S.hot = null; results(); };
$('ans').onkeydown = e => { const n = S.res.length, i = { ArrowRight: S.cur + 1, ArrowLeft: S.cur - 1, Home: 0, End: n - 1 }[e.key]; if (i === undefined) return; e.preventDefault(); const b = $('ans').children[(i + n) % n]; b.click(); $('ans').children[S.cur].focus(); };
$('leg').onclick = e => { const b = e.target.closest('button'); if (!b) return; const j = +b.dataset.j; S.hide.has(j) ? S.hide.delete(j) : S.hide.add(j); b.setAttribute('aria-pressed', !S.hide.has(j)); draw(); };
$('view').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.view = b.dataset.v; for (const c of $('view').children) c.setAttribute('aria-pressed', c === b); draw(); };
$('lab').onchange = e => { S.lab = e.target.checked; draw(); }; $('sq').onchange = e => { S.sq = e.target.checked; draw(); }; $('zoom').onclick = () => { S.zoom = null; draw(); };
$('ptab').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.tab = b.dataset.t; for (const c of $('ptab').children) c.setAttribute('aria-pressed', c === b); tables(); };
$('peaks').onclick = e => { // show that peak in the plot
  const t = e.target.closest('tr[data-x]'); if (!t) return; const r = R(), v = +t.dataset.x, a = r.x[0], b = r.x[r.x.length - 1];
  S.zoom = [Math.max(a, v - 2), Math.min(b, v + 2)]; draw(); $('plot').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
};
function tables() {
  const r = R(), P = r.phases;
  if (S.tab === 'peaks') $('peaks').innerHTML = `<table><thead><tr><th class="n">2θ (°)</th><th class="n">d (Å)</th><th class="n">Height (%)</th><th>Phase</th><th>(hkl)</th><th class="n">Calculated 2θ (°)</th><th class="n">Difference (°)</th><th class="n">Calculated d (Å)</th><th class="n">Share</th></tr></thead><tbody>${r.peaks.map((p, i) => { const W = p.ok ? p.who : [], c = f => W.map(f).join('<br>'); return `<tr class="${p.ok ? '' : 'no'}" data-x="${p.tt}"><td class="n"><button class="at" title="Show in the plot">${p.tt.toFixed(2)}</button></td><td class="n">${p.d.toFixed(4)}</td><td class="n">${p.I.toFixed(1)}</td>${p.ok ? `<td>${c(q => `<i class="sw" style="background:${col(q.j)}"></i> ${esc(nice(P[q.j]))}`)}</td><td>${c(q => hkl(q.hkl) + (q.alt ? ', ' + q.alt.map(v => hkl(v)).join(', ') : ''))}</td><td class="n">${c(q => q.tt.toFixed(2))}</td><td class="n">${c(q => signed(p.tt - q.tt, 2))}</td><td class="n">${c(q => q.dcalc.toFixed(4))}</td><td class="n">${c(q => (100 * q.share).toFixed(0) + '%')}</td>` : '<td colspan="6">No phase in this answer explains this peak</td>'}</tr>`; }).join('')}</tbody></table>`;
  else { const p = P[+S.tab]; $('peaks').innerHTML = `<table><thead><tr><th>(hkl)</th><th class="n">2θ (°)</th><th class="n">d (Å)</th><th class="n">Relative intensity (%)</th></tr></thead><tbody>${p.lines.map(l => `<tr data-x="${l.tt}"><td>${hkl(l.hkl)}${l.alt ? ', ' + l.alt.map(v => hkl(v)).join(', ') : ''}</td><td class="n"><button class="at" title="Show in the plot">${l.tt.toFixed(2)}</button></td><td class="n">${l.d.toFixed(4)}</td><td class="n">${l.I.toFixed(1)}</td></tr>`).join('')}</tbody></table>`; }
}

/* ---- plot ---- */
function path(x, y, f, g, W) { // keep the highest and lowest point of every pixel column
  let s = '', px = null, lo, hi, a, b; const put = () => { if (px === null) return; const p = lo.i < hi.i ? [lo, hi] : [hi, lo]; for (const q of lo.i === hi.i ? [lo] : p) s += (s ? 'L' : 'M') + f(x[q.i]).toFixed(1) + ' ' + g(q.v).toFixed(1); };
  for (let i = 0; i < x.length; i++) { const k = Math.round(f(x[i]) * 2); if (k !== px) { put(); px = k; lo = hi = { i, v: y[i] }; } else { if (y[i] < lo.v) lo = { i, v: y[i] }; if (y[i] > hi.v) hi = { i, v: y[i] }; } } put(); return s;
}
function axis(a, b, f, Y, C, W, title = '2θ (degrees)', fs = 13) {
  const sp = b - a, st = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find(s => sp / s <= Math.max(4, W / 90)) || 20; let s = `<line x1="${f(a)}" x2="${f(b)}" y1="${Y}" y2="${Y}" stroke="${C.mut}"/>`;
  for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) s += `<line x1="${f(v)}" x2="${f(v)}" y1="${Y}" y2="${Y + 5}" stroke="${C.mut}"/><text x="${f(v)}" y="${Y + 5 + fs}" text-anchor="middle" font-size="${fs}" fill="${C.mut}">${+v.toFixed(1)}</text>`;
  return s + (title ? `<text x="${(f(a) + f(b)) / 2}" y="${Y + 8 + 2.3 * fs}" text-anchor="middle" font-size="${fs}" fill="${C.mut}">${title}</text>` : '');
}
function figure(W, C, o = {}) {
  const r = R(), P = r.phases, vis = S.by.filter(j => !S.hide.has(j)), [a, b] = S.zoom || [r.x[0], r.x[r.x.length - 1]], fs = o.fs || 13, k = fs / 13;
  let i0 = 0, i1 = r.x.length; while (r.x[i0] < a) i0++; while (r.x[i1 - 1] > b) i1--;
  const x = r.x.slice(i0, i1), cut = v => v.slice(i0, i1), sq = v => S.sq ? Math.sqrt(Math.max(0, v)) : v, L = 8, Rr = W - 8, f = v => L + (v - a) / (b - a) * (Rr - L);
  const y = cut(r.y), c = cut(r.calc), bg = cut(r.bg), Z = P.map((_, j) => cut(r.curves[j]).map((v, i) => v + bg[i]));
  let mx = 0, mn = Infinity; for (let i = 0; i < y.length; i++) { mx = Math.max(mx, y[i], c[i]); mn = Math.min(mn, y[i], bg[i]); } mn = sq(Math.max(0, mn)) * 0.96; mx = sq(mx);
  const out = [], dots = (g, w = 1) => `<path d="${path(x, y.map(sq), f, g, W)}" fill="none" stroke="${C.mut}" stroke-width="${w * k}" opacity=".75"/>`, line = (v, g, s, w) => `<path d="${path(x, v.map(sq), f, g, W)}" fill="none" stroke="${s}" stroke-width="${w * k}" stroke-linejoin="round"/>`;
  const fill = (j, g) => { const p = path(x, Z[j].map(sq), f, g, W), q = path(x.slice().reverse(), bg.slice().reverse().map(sq), f, g, W); return `<path d="${p}L${q.slice(1)}Z" fill="${C.c[j % 8]}" fill-opacity=".22" stroke="none"/>` + line(Z[j], g, C.c[j % 8], 1.6); };
  const tags = (list, g, top, y0) => { // rotated (hkl) labels, strongest first, skipped where they would touch
    if (!S.lab) return ''; const used = []; let s = '';
    for (const q of list) { const px = f(q.x); if (px < L + 6 || px > Rr - 4 || used.some(u => Math.abs(u - px) < 14 * k)) continue; used.push(px); const py = Math.max(top + 46 * k, g(sq(q.v)) - 9 * k); s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${2.6 * k}" fill="${C.c[q.j % 8]}"/><text transform="translate(${(px + 4 * k).toFixed(1)} ${(py - 6 * k).toFixed(1)}) rotate(-90)" font-size="${12 * k}" fill="${C.ink}">${hkl(q.hkl)}</text>`; if (used.length > (o.max || 26)) break; }
    return s; };
  const at = v => { let l = 0, h = x.length - 1; while (l < h) { const m = (l + h) >> 1; x[m] < v ? l = m + 1 : h = m; } return l; };
  const labs = j => P[j].lines.filter(l => l.tt >= a && l.tt <= b && l.I > 1.2).map(l => { const i = at(l.tt); return { x: l.tt, v: Math.max(y[i], c[i], y[i - 1] || 0, y[i + 1] || 0), z: Z[j][i], j, hkl: l.hkl, a: l.a }; }).sort((p, q) => q.a - p.a);
  const ticks = (j, Y, h) => P[j].lines.filter(l => l.tt >= a && l.tt <= b && l.I > 0.3).map(l => `<line x1="${f(l.tt).toFixed(1)}" x2="${f(l.tt).toFixed(1)}" y1="${Y}" y2="${Y + h}" stroke="${C.c[j % 8]}" stroke-width="${1.6 * k}"/>`).join('');
  const rest = (Y, top) => { // measured minus fit, at the scale of the plot above or less
    const d = y.map((v, i) => v - c[i]); let dm = 0; for (const v of d) dm = Math.max(dm, Math.abs(v)); const sc = Math.min(top, 26 * k / (dm || 1)), Y0 = Y + 34 * k;
    out.push(`<line x1="${L}" x2="${Rr}" y1="${Y0}" y2="${Y0}" stroke="${C.line}"/><path d="${path(x, d, f, v => Y0 - v * sc, W)}" fill="none" stroke="${C.mut}" stroke-width="${k}"/><text x="${L}" y="${Y0 - 22 * k}" font-size="${fs}" fill="${C.mut}">measured minus fit</text>`);
    return Y0 + 34 * k;
  };
  let H;
  if (S.view === 'overlay') {
    const h = (o.h || 360), top = 8, g = v => top + h - (v - mn) / (mx - mn || 1) * (h - 62 * k);
    for (const j of vis) out.push(fill(j, g)); out.push(dots(g, 1.2), line(c, g, C.ink, 1.1), tags(vis.flatMap(labs).sort((p, q) => q.a - p.a), g, top));
    let Y = top + h + 10 * k; for (const j of vis) { out.push(ticks(j, Y, 9 * k)); Y += 14 * k; }
    Y = rest(Y, (h - 62 * k) / ((S.sq ? mx * mx : mx) || 1)); out.push(axis(a, b, f, Y, C, W, '2θ (degrees)', fs)); H = Y + 42 * k;
  } else {
    const st = S.view === 'stacked', h0 = (o.h || 360) * (st ? 0.5 : 0.42), hs = st ? 96 * k : 150 * k; let Y = 8;
    const g0 = v => Y + h0 - (v - mn) / (mx - mn || 1) * (h0 - 12); out.push(dots(g0, 1.2), line(c, g0, C.ink, 1.1), `<text x="${L}" y="${Y + 14 * k}" font-size="${fs}" fill="${C.ink}">Measured and fit</text>`); Y += h0 + 12 * k;
    for (const j of vis) {
      const y0 = Y, w = S.sq ? r.curves[j].slice(i0, i1).map(v => Math.sqrt(v)) : cut(r.curves[j]); let m = 1e-9; for (const v of w) m = Math.max(m, v); const top = st ? Math.max(m, (mx - mn) * 0.12) : m, g = v => y0 + hs - v / top * (hs - (S.lab ? 60 : 18) * k);
      const p = path(x, w, f, g, W); out.push(`<path d="${p}L${f(x[x.length - 1])} ${g(0)}L${f(x[0])} ${g(0)}Z" fill="${C.c[j % 8]}" fill-opacity=".22"/><path d="${p}" fill="none" stroke="${C.c[j % 8]}" stroke-width="${1.6 * k}"/>`);
      if (S.lab) { const used = []; for (const q of labs(j)) { const px = f(q.x); if (px < L + 6 || used.some(u => Math.abs(u - px) < 14 * k)) continue; used.push(px); const py = g(w[at(q.x)]) - 5 * k; out.push(`<text transform="translate(${(px + 4 * k).toFixed(1)} ${py.toFixed(1)}) rotate(-90)" font-size="${12 * k}" fill="${C.ink}">${hkl(q.hkl)}</text>`); if (used.length > 24) break; } }
      out.push(`<rect x="${L}" y="${y0 + 3 * k}" width="${10 * k}" height="${10 * k}" rx="2" fill="${C.c[j % 8]}"/><text x="${L + 15 * k}" y="${y0 + 12 * k}" font-size="${fs}" fill="${C.ink}">${esc(nice(P[j]))}, ${P[j].wt.toFixed(1)}%</text>`); out.push(ticks(j, y0 + hs + 3 * k, 7 * k)); Y += hs + 22 * k;
    }
    Y = rest(Y, (h0 - 12) / ((S.sq ? mx * mx : mx) || 1)); out.push(axis(a, b, f, Y, C, W, '2θ (degrees)', fs)); H = Y + 42 * k;
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H.toFixed(0)}" width="${W}" height="${H.toFixed(0)}" font-family="'Red Hat Text',Arial,sans-serif" role="img" aria-label="Measured pattern with fitted phase curves">${out.join('')}<line id="cross" y1="0" y2="${H - 42 * k}" stroke="${C.ink}" stroke-dasharray="3 3" opacity="0"/><rect id="sel" y="0" height="${H - 42 * k}" fill="${C.ink}" opacity=".12" width="0"/></svg>`, H, inv: px => a + (px - L) / (Rr - L) * (b - a), f, a, b };
}
let F = null;
function draw() {
  if (S.step !== 4 || !S.res) return; const el = $('plot'), W = Math.max(300, el.clientWidth); F = figure(W, live(), { max: W < 600 ? 14 : 26 }); el.innerHTML = F.svg + '<div class="tip" hidden></div>'; $('zoom').hidden = !S.zoom;
}
{ let from = null; const el = $('plot'), px = e => { const b = el.querySelector('svg').getBoundingClientRect(); return (e.clientX - b.left); };
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && F) from = px(e); });
  el.addEventListener('pointermove', e => { if (!F || !S.res) return; const q = px(e), t = el.querySelector('.tip'), c = el.querySelector('#cross'), s = el.querySelector('#sel');
    if (from !== null) { s.setAttribute('x', Math.min(from, q)); s.setAttribute('width', Math.abs(q - from)); }
    const x = F.inv(q); if (x < F.a || x > F.b) { t.hidden = true; c.setAttribute('opacity', 0); return; } c.setAttribute('x1', q); c.setAttribute('x2', q); c.setAttribute('opacity', .6);
    const r = R(), tol = (F.b - F.a) * 7 / el.clientWidth, hit = r.phases.flatMap((p, j) => S.hide.has(j) ? [] : p.lines.filter(l => Math.abs(l.tt - x) < tol && l.I > 0.3).map(l => ({ l, j }))).sort((a, b) => b.l.a - a.l.a).slice(0, 4);
    t.innerHTML = `2θ ${x.toFixed(2)}°, d ${(r.l1 / (2 * Math.sin((x - r.zero - r.disp * Math.cos(x * Math.PI / 360)) * Math.PI / 360))).toFixed(3)} Å` + hit.map(({ l, j }) => `<br><i class="sw" style="background:${col(j)}"></i> ${esc(nice(r.phases[j]))} ${hkl(l.hkl)}, d ${l.d.toFixed(3)} Å`).join('');
    t.hidden = false; const w = t.offsetWidth; t.style.left = (q + 14 + w > el.clientWidth ? q - 14 - w : q + 14) + 'px'; t.style.top = '10px'; });
  addEventListener('pointerup', e => { if (from === null || !F) return; const q = px(e), a = F.inv(Math.min(from, q)), b = F.inv(Math.max(from, q)), wide = Math.abs(q - from) > 8; from = null; if (wide) { S.zoom = [Math.max(F.a, a), Math.min(F.b, b)]; if (S.zoom[1] - S.zoom[0] < 0.4) S.zoom = [S.zoom[0] - 0.2, S.zoom[0] + 0.4]; } draw(); });
  el.addEventListener('pointerleave', () => { const t = el.querySelector('.tip'); if (t) t.hidden = true; const c = el.querySelector('#cross'); if (c) c.setAttribute('opacity', 0); });
}

/* ---- export ---- */
const csv = rows => '\ufeff' + rows.map(r => r.map(v => /[",\n]/.test(v = String(v ?? '')) ? `"${v.replace(/"/g, '""')}"` : v).join(',')).join('\r\n');
const dl = globalThis.claude?.use ? globalThis.claude.use('downloads').catch(() => null) : Promise.resolve(null);
async function save(filename, blob) {
  const d = await dl; try { if (d) await d.save({ filename, data: blob }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } $('saved').textContent = `Saved ${filename}`; } catch (e) { $('saved').textContent = 'The file was not saved.'; }
}
$('exp').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const r = R(), P = r.phases, by = S.by, n = S.name.replace(/[^\w.-]+/g, '_') || 'pattern', k = b.dataset.k, put = (s, rows) => save(`${n}_${s}.csv`, new Blob([csv(rows)], { type: 'text/csv' })), H = v => hkl(v, false);
  if (k === 'comp') return put('phase_contents', [['Phase', 'Formula', 'Space group', 'Weight %', 'Likely error (±)', 'Fit uncertainty (counting noise only)', 'Weight % before absorption correction', 'Own lines found', 'Own lines expected', 'Crystallite size (nm)', 'Microstrain (x1e-6)', 'Texture axis', 'March-Dollase factor', 'a (Å)', 'b (Å)', 'c (Å)', 'alpha', 'beta', 'gamma', 'Cell volume against library (%)', 'Density (g/cm3)', 'Linear absorption (1/cm)', 'Structure from'], ...by.map(j => { const p = P[j]; return [plain(p), p.f, p.sym, p.wt.toFixed(2), P.length > 1 ? Math.max(1, p.err).toFixed(1) : '', p.dwt.toFixed(2), p.wt0.toFixed(2), p.diag.hit, p.diag.lines, p.size && p.size < 150 ? (r.cal ? '' : 'at least ') + p.size.toFixed(0) : 'over 150', r.cal ? p.strain.toFixed(0) : 'needs a standard scan', p.ax ? H(p.ax) : 'none', p.ax ? p.md.toFixed(3) : 1, ...p.cell.map(v => v.toFixed(5)), swell(p).toFixed(3), p.rho.toFixed(3), p.mu.toFixed(1), p.src]; }), [], ['Rwp (%)', r.rwp.toFixed(2)], ...(r.counts ? [['Rexp (%)', r.rexp.toFixed(2)], ['Goodness of fit', r.gof.toFixed(2)]] : []), ['Peak shift from sample height (deg)', r.disp.toFixed(4)], ['Peaks explained', `${r.peaks.filter(p => p.ok).length} of ${r.peaks.length}`], [], ['File', S.name], ['X-ray source', S.set.source + (S.set.ka2 ? ' with Kα2' : '')], ['Monochromator', S.set.mono || 'none'], ['2theta range (deg)', `${r.x[0].toFixed(2)} to ${r.x[r.x.length - 1].toFixed(2)}`], ['Search', S.set.how], ['Elements', S.set.els], ['Standard scan', S.set.cal || 'none'], ['Particle size for absorption (µm)', S.um || 'not used'], ['Answer', `${S.cur + 1} of ${S.res.length}`], ['Program', 'Phase fit 3']]);
  if (k === 'peaks') return put('peak_matching', [['2theta (deg)', 'd (Å)', 'Height (%)', 'Phase', 'hkl', 'Calculated 2theta (deg)', 'Difference (deg)', 'Calculated d (Å)', 'Share (%)'], ...r.peaks.flatMap(p => p.ok ? p.who.map(q => [p.tt.toFixed(3), p.d.toFixed(4), p.I.toFixed(1), plain(P[q.j]), [q.hkl, ...(q.alt || [])].map(H).join(' '), q.tt.toFixed(3), (p.tt - q.tt).toFixed(3), q.dcalc.toFixed(4), (100 * q.share).toFixed(0)]) : [[p.tt.toFixed(3), p.d.toFixed(4), p.I.toFixed(1), 'not explained']])]);
  if (k === 'refl') return put('reflections', [['Phase', 'hkl', '2theta (deg)', 'd (Å)', 'Relative intensity (%)'], ...by.flatMap(j => P[j].lines.map(l => [plain(P[j]), [l.hkl, ...(l.alt || [])].map(H).join(' '), l.tt.toFixed(3), l.d.toFixed(4), l.I.toFixed(2)]))]);
  if (k === 'curves') return put('curves', [['2theta (deg)', 'Measured', 'Fit', 'Background', ...by.map(j => plain(P[j])), 'Difference'], ...r.x.map((x, i) => [x.toFixed(4), r.y[i].toFixed(2), r.calc[i].toFixed(2), r.bg[i].toFixed(2), ...by.map(j => r.curves[j][i].toFixed(2)), (r.y[i] - r.calc[i]).toFixed(2)])]);
  const W = 1200, f = figure(W, LIGHT, { h: 520, fs: 17, max: 34 }), im = new Image(), sc = 2.5, c = document.createElement('canvas'), g = c.getContext('2d'), font = "17px 'Red Hat Text',Arial,sans-serif", rwp = `Rwp ${r.rwp.toFixed(1)}%`;
  g.font = font; const right = W - 40 - g.measureText(rwp).width, tags = []; let x = 10, row = 0;
  for (const j of by.filter(j => !S.hide.has(j))) { const t = `${nice(P[j])} ${P[j].wt.toFixed(1)}%`, w = 22 + g.measureText(t).width; if (x > 10 && x + w > right) { x = 10; row++; } tags.push({ j, t, x, y: 14 + 26 * row }); x += w + 24; }
  const lg = 44 + 26 * row; c.width = W * sc; c.height = (f.H + lg) * sc; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(f.svg);
  try { await im.decode(); } catch (x) { $('saved').textContent = 'This browser could not draw the plot as a picture.'; return; }
  g.scale(sc, sc); g.fillStyle = '#fff'; g.fillRect(0, 0, W, f.H + lg); g.drawImage(im, 0, lg, W, f.H); g.font = font;
  for (const q of tags) { g.fillStyle = LIGHT.c[q.j % 8]; g.fillRect(q.x, q.y, 15, 15); g.fillStyle = LIGHT.ink; g.fillText(q.t, q.x + 22, q.y + 14); } g.fillStyle = LIGHT.mut; g.fillText(rwp, W - 10 - g.measureText(rwp).width, 28);
  c.toBlob(z => save(`${n}_fit.png`, z), 'image/png');
};
$('b4').onclick = () => go(3); $('again').onclick = () => { S.res = null; S.raw = null; $('n1').disabled = true; go(1); };
let tm; const ro = new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(() => S.step === 4 ? draw() : S.step === 1 && preview(), 60); }); ro.observe($('plot')); ro.observe(document.querySelector('main'));
$('libn').textContent = `${libs.length} phases, ${libs.filter(p => p.cod).length} with measured structures.`;
document.querySelector('main').inert = false; table(); $('ex').querySelector('button').click();
}
