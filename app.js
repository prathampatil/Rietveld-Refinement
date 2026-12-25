/* Phase fit: the page. The maths lives in engine.js and runs in a worker. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = globalThis.XRD; X.setScattering(ELEMENTS);
const libs = X.openLibrary(LIBRARY), own = [];
const S = { step: 1, items: [], at: 0, trouble: '', els: new Set(), off: new Set(), view: 'overlay', zoom: null, hide: new Set(), tab: 'peaks', lab: true, sq: false, cal: null, um: 0, spike: { id: '', pct: 0 } };
/* S.items holds every loaded pattern. These belong to the one being looked at, number S.at. */
for (const k of ['raw', 'name', 'note', 'res', 'cur', 'set']) Object.defineProperty(S, k, { get: () => S.items[S.at] ? S.items[S.at][k] : null, set: v => { if (S.items[S.at]) S.items[S.at][k] = v; } });
const VERSION = 5, MOST = 100, many = () => S.items.length > 1, forget = () => { for (const t of S.items) { t.res = null; t.err = ''; } }; // forget: the settings changed, so the results no longer hold
const LIGHT = { bg: '#ffffff', ink: '#101a33', mut: '#54607a', line: '#d4d9e4', c: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'] };
const hue = h => `var(--c${h % 8})`;
const live = () => ({ bg: 'var(--bg)', ink: 'var(--ink)', mut: 'var(--mut)', line: 'var(--line)', c: LIGHT.c.map((_, j) => hue(j)) });
const sub = f => esc(f).replace(/(\d+(?:\.\d+)?)/g, '<sub>$1</sub>');
const name = p => p.label && p.label !== p.f ? `${esc(p.label)} (${sub(p.f)})` : sub(p.f);
const plain = p => p.label && p.label !== p.f ? p.label : p.f, low = s => String(s).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]), nice = p => p.label && p.label !== p.f ? p.label : low(p.f);
const hkl = (v, bar = true) => { const s = v.map(n => n < 0 ? (bar ? String(-n).split('').map(c => c + '\u0305').join('') : '-' + -n) : String(n)); return `(${s.join(v.some(n => Math.abs(n) > 9) || !bar ? ' ' : '')})`; };
const sg = s => esc(s || '').replace(/_(\d)/g, '<sub>$1</sub>').replace(/-(\d)/g, '$1\u0305'), sgText = s => (s || '').replace(/_(\d)/g, (m, d) => low(d)).replace(/-(\d)/g, '$1\u0305');
const untag = h => h.replace(/<sub>(.*?)<\/sub>/g, (m, d) => low(d)).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const render = (el, h) => { if (el.shows !== h) el.innerHTML = el.shows = h; }; // leaves unchanged buttons in place, so that a click on them is not lost
const fx = (v, n) => v == null || !isFinite(v) ? '' : v.toFixed(n);

/* ---- steps ---- */
const STEPS = ['Pattern', 'Elements', 'Phases', 'Results'];
function go(n) {
  S.step = n; for (let i = 1; i < 5; i++) $('s' + i).hidden = i !== n;
  steps(); if (n === 1) preview(); if (n === 2) table(); if (n === 3) candidates(); if (n === 4) { if (!S.res) S.at = S.items.findIndex(t => t.res); results(); } scrollTo(0, 0);
}
function steps() {
  const n = S.step; render($('steps'), STEPS.map((t, i) => `<li><button ${i + 1 === n ? 'aria-current="step"' : ''} data-n="${i + 1}" ${i + 1 > reach() ? 'disabled' : ''}>${i + 1}. ${t}</button></li>`).join(''));
}
const reach = () => !S.raw || !range() ? 1 : S.items.some(t => t.res) ? 4 : S.els.size || $('unk').checked ? 3 : 2;
$('steps').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled && !S.busy) go(+b.dataset.n); };

/* ---- 1 pattern ---- */
const pattern = (text, nm, note = '') => ({ name: nm.replace(/\.[^.]+$/, ''), raw: X.parsePattern(text, nm), note, res: null, cur: 0, set: null, pct: null, err: '' });
function load(items, set = {}, trouble = '') {
  S.items = items; S.at = 0; S.trouble = trouble; S.um = 0; S.spike = { id: '', pct: 0 }; S.off.clear(); S.zoom = null;
  if (items.length) {
    const lo = Math.min(...items.map(t => t.raw.x[0])), hi = Math.max(...items.map(t => t.raw.x[t.raw.x.length - 1])); $('lo').value = Math.max(Math.floor(lo * 100) / 100, set.lo ?? 0); $('hi').value = Math.min(Math.ceil(hi * 100) / 100, set.hi ?? 180);
    if (set.src) $('src').value = set.src; if (set.wl) $('wl').value = set.wl; if ('ka2' in set) $('ka2').checked = set.ka2; $('wlrow').hidden = $('src').value !== 'own';
    if (set.els) { S.els = new Set(set.els); $('unk').checked = false; }
    stale();
  }
  table(); go(1);
}
async function readFiles(list) {
  const F = [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), ok = [], bad = []; if (!F.length) return;
  for (const f of F.slice(0, MOST)) {
    const say = t => bad.push(F.length > 1 ? `${f.name}: ${t}` : t); let text; try { text = await f.text(); } catch { say('I could not read that file.'); continue; }
    try { ok.push(pattern(text, f.name)); } catch (e) { say(e.message); }
  }
  if (F.length > MOST) bad.push(`Only the first ${MOST} of ${F.length} files were loaded.`); load(ok, {}, bad.join('\n'));
}
$('file').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await readFiles(f); };
for (const t of ['dragenter', 'dragover']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('over'); });
for (const t of ['dragleave', 'drop']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.remove('over'); });
$('drop').addEventListener('drop', e => { readFiles(e.dataTransfer.files); });
$('ex').innerHTML = EXAMPLES.map((e, i) => `<button data-i="${i}">${esc(e.title)}</button>`).join('');
$('ex').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = EXAMPLES[b.dataset.i]; const y = x.y, a = []; for (let i = 0; i < y.length; i++) a.push((x.x0 + i * x.dx).toFixed(4) + ' ' + y[i]); load([pattern(a.join('\n'), x.title + '.xy', x.note)], x); };
$('files').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x) { const i = +b.dataset.x; S.items.splice(i, 1); S.at = Math.min(i < S.at ? S.at - 1 : S.at, S.items.length - 1); } else S.at = +b.dataset.i; preview(); };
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
  const p = $('pre'), ok = S.raw && range(); $('err1').textContent = S.raw && !ok ? 'The 2θ range is too short to fit. Make it wider than 5°.' : S.trouble;
  $('files').hidden = !many(); render($('files'), many() ? `<p>${S.items.length} patterns loaded. Each is fitted on its own, with the same settings. Choose one to see it.</p><ul>${S.items.map((t, i) => `<li><button data-i="${i}" aria-pressed="${i === S.at}">${esc(t.name)}</button><button class="at" data-x="${i}" aria-label="Remove ${esc(t.name)}">Remove</button></li>`).join('')}</ul>` : '');
  p.hidden = !ok; $('n1').disabled = !ok; steps(); if (!ok) return; const W = p.clientWidth || 700, H = 250, C = live(), [a, b] = range(), x = [], y = [];
  S.raw.x.forEach((v, i) => { if (v >= a && v <= b) { x.push(v); y.push(S.raw.y[i]); } }); if (x.length < 50) { p.innerHTML = `<p class="hint">${esc(S.name)} has fewer than 50 points in this 2θ range.</p>`; return; }
  let mx = 0; for (const v of y) mx = Math.max(mx, v); const f = v => 10 + (v - x[0]) / (x[x.length - 1] - x[0]) * (W - 20), g = v => H - 52 - v / mx * (H - 66);
  p.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Loaded pattern">${axis(x[0], x[x.length - 1], f, H - 48, C, W)}<path d="${path(x, y, f, g, W)}" fill="none" stroke="${C.ink}" stroke-width="1.3"/></svg><p class="hint">${esc(S.name)}: ${x.length} points, 2θ ${x[0].toFixed(1)}° to ${x[x.length - 1].toFixed(1)}°${S.note ? '. ' + esc(S.note) : ''}</p>`;
}
$('n1').onclick = () => go(2);

/* ---- 2 elements ---- */
const ROWS = ['H,,,,,,,,,,,,,,,,,He', 'Li,Be,,,,,,,,,,,B,C,N,O,F,Ne', 'Na,Mg,,,,,,,,,,,Al,Si,P,S,Cl,Ar', 'K,Ca,Sc,Ti,V,Cr,Mn,Fe,Co,Ni,Cu,Zn,Ga,Ge,As,Se,Br,Kr', 'Rb,Sr,Y,Zr,Nb,Mo,Tc,Ru,Rh,Pd,Ag,Cd,In,Sn,Sb,Te,I,Xe', 'Cs,Ba,La,Hf,Ta,W,Re,Os,Ir,Pt,Au,Hg,Tl,Pb,Bi,Po,At,Rn', ',,,Ce,Pr,Nd,Pm,Sm,Eu,Gd,Tb,Dy,Ho,Er,Tm,Yb,Lu,', ',,,Th,Pa,U,Np,Pu,Am,Cm,,,,,,,,'];
const NAMES = Object.fromEntries('H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium'.split(',').map(t => t.split(' ')));
const inLib = new Set(libs.flatMap(p => p.els));
function table() {
  $('pt').innerHTML = ROWS.map(r => r.split(',').map(e => e ? `<button data-e="${e}" title="${NAMES[e]}" aria-label="${e}, ${NAMES[e]}" aria-pressed="${S.els.has(e)}" ${inLib.has(e) ? '' : 'disabled'}>${e}</button>` : '<i></i>').join('')).join('');
  standard(); $('picked').textContent = $('unk').checked ? '' : S.els.size ? `${[...S.els].join(', ')}: ${pool().length} phases in the library` : 'No elements picked yet.';
  $('n2').disabled = !(S.els.size && pool().length) && !$('unk').checked; steps();
}
const pool = () => [...own, ...libs.filter(p => p.id === S.spike.id || p.els.every(e => S.els.has(e)))];
/* Crystalline powders that laboratories weigh in to measure amorphous content. */
const STANDARDS = [['Corundum', 'Corundum'], ['Zincite', 'Zinc oxide'], ['Fluorite', 'Fluorite'], ['Silicon', 'Silicon'], ['Rutile', 'Rutile'], ['Eskolaite', 'Chromium oxide'], ['Cerianite', 'Cerium oxide'], ['Lanthanum hexaboride', 'Lanthanum hexaboride'], ['Periclase', 'Magnesium oxide'], ['Halite', 'Halite']]
  .map(([l, t]) => { const p = libs.filter(q => q.label === l && q.cod).sort((a, b) => (b.n || 0) - (a.n || 0))[0]; return p && { id: p.id, t: `${t} (${low(p.f)})` }; }).filter(Boolean);
const byId = id => own.find(p => p.id === id) || libs.find(p => p.id === id), percent = v => { const n = parseFloat(v); return n > 0 && n < 100 ? n : 0; };
function standard() {
  const L = STANDARDS.slice(), p = S.spike.id && byId(S.spike.id); if (p && !L.some(q => q.id === p.id)) L.push({ id: p.id, t: nice(p) });
  $('sp').innerHTML = '<option value="">Nothing</option>' + L.map(q => `<option value="${esc(q.id)}">${esc(q.t)}</option>`).join(''); $('sp').value = S.spike.id; $('spp').value = S.spike.pct || ''; $('spw').hidden = !S.spike.id;
}
$('sp').onchange = e => { S.spike.id = e.target.value; S.off.delete(S.spike.id); $('spw').hidden = !S.spike.id; forget(); table(); };
$('spp').oninput = e => { S.spike.pct = percent(e.target.value); for (const t of S.items) t.pct = null; absorb(); };
$('pt').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.e; S.els.has(v) ? S.els.delete(v) : S.els.add(v); forget(); table(); $('pt').querySelector(`[data-e="${v}"]`).focus(); };
$('unk').onchange = () => { forget(); table(); };
$('b2').onclick = () => go(1); $('n2').onclick = () => go(3);

/* ---- 3 candidates ---- */
const LISTED = 400;
const matching = P => { const q = $('q').value.trim().toLowerCase(); return q ? P.filter(p => (plain(p) + ' ' + p.f).toLowerCase().includes(q)) : P; };
function candidates() {
  const u = $('unk').checked, P = u ? own : pool(), M = matching(P), some = !!$('q').value.trim();
  $('cl').textContent = u ? `All ${libs.length} library phases will be compared with your pattern, and the most promising tested in combination. This can take a minute or two.` : `${P.length} phases contain only the elements you picked${S.spike.id ? ', counting the powder you mixed in' : ''}. Untick any that cannot be in your sample. The most often reported come first.`;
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
let crew = [], code = null, wrapUp = null;
function boot() {
  const main = function () { self.onmessage = e => { const { data, inst, els, how, max, raw, ops, own, need, keep } = e.data; XRD.setScattering(els); const tell = (f, t) => self.postMessage({ f, t });
    try { const d = XRD.prepare(data.x, data.y, data.range); const P = own.concat(XRD.openLibrary({ ops, phases: raw })); const opt = { inst, max, tell, need };
      const M = how === 'fit' ? [XRD.fitChosen(d, P, opt)] : how === 'all' ? XRD.guess(d, P, opt) : XRD.search(d, P, opt);
      self.postMessage({ done: M.slice(0, keep).map(m => XRD.report(d, m)) }); } catch (x) { self.postMessage({ err: x.message || String(x) }); } }; };
  code ||= URL.createObjectURL(new Blob([`(${globalThis.XRD_FACTORY})(self);(${main})();`], { type: 'text/javascript' })); return new Worker(code);
}
function busy(on) { S.busy = on; $('prog').hidden = !on; $('n3').disabled = on; $('b3').disabled = on; if (!on) count(); }
$('n3').onclick = () => {
  const u = $('unk').checked, how = u ? 'all' : $('how2').checked ? 'fit' : 'search', P = u ? libs : ticked(), ids = new Set(P.map(p => p.id)), [a, b] = range(), n = S.items.length, part = new Array(n).fill(0);
  const job = { inst: inst(), els: ELEMENTS, how, max: +$('mx').value, need: ids.has(S.spike.id) ? [S.spike.id] : [], keep: n > 1 ? 3 : 5, ops: LIBRARY.ops, raw: LIBRARY.phases.filter(p => ids.has(p.id)), own: own.filter(p => !S.off.has(p.id)) };
  const set = { source: $('src').value === 'own' ? $('wl').value + ' Å' : $('src').value + ' Kα', ka2: $('ka2').checked, mono: $('mono').value, range: [a, b], cal: S.cal && `${S.cal.which}, ${S.cal.file}`, how: { all: 'whole library, elements unknown', fit: 'chosen phases only', search: 'best combination of the ticked phases' }[how], els: u ? '' : [...S.els].join(' ') };
  let next = 0, done = 0; forget(); busy(true); $('err3').textContent = ''; $('fill').style.width = '0'; $('ptxt').textContent = 'Starting';
  const show = (i, f, t) => { part[i] = f; $('fill').style.width = 100 * part.reduce((x, y) => x + y, 0) / n + '%'; $('ptxt').textContent = n > 1 ? `${done} of ${n} patterns done. ${t}` : t; };
  wrapUp = () => { // everything has run, or was stopped
    for (const w of crew) w.terminate(); crew = []; wrapUp = null; busy(false); const first = S.items.findIndex(t => t.res);
    if (first < 0) { const e = S.items[0].err; $('err3').textContent = n > 1 ? 'No pattern could be fitted. ' + e : e; return; }
    for (const t of S.items) if (!t.res && !t.err) t.err = 'Not fitted, because you stopped the run.';
    absorb(); paint(); S.at = first; S.zoom = null; S.hide.clear(); S.tab = 'peaks'; go(4);
  };
  const start = w => {
    if (next >= n) return; const i = next++, t = S.items[i];
    const end = err => { t.err = err; done++; show(i, 1, ''); if (done === n) wrapUp(); };
    w.onerror = e => { w.terminate(); crew = crew.filter(v => v !== w); end('The fit stopped: ' + (e.message || 'unknown error')); if (next < n && wrapUp) { const v = boot(); crew.push(v); start(v); } };
    w.onmessage = ({ data: m }) => {
      if (m.t) return show(i, m.f, m.t);
      if (!m.err && m.done.length) { t.res = m.done; t.cur = 0; t.set = set; for (const r of t.res) for (const p of r.phases) p.wt0 = p.wt; end(''); }
      else end(m.err ? 'The fit stopped: ' + m.err : 'None of these phases matches the pattern. Check the X-ray source and the elements, or add a CIF.');
      start(w);
    };
    w.postMessage({ ...job, data: { x: t.raw.x, y: t.raw.y, range: { min: a, max: b } } });
  };
  crew = Array.from({ length: Math.min(n, Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1))) }, boot); crew.slice().forEach(start);
};
$('stop').onclick = () => { if (many() && S.items.some(t => t.res) && wrapUp) return wrapUp(); for (const w of crew) w.terminate(); crew = []; wrapUp = null; forget(); busy(false); };

/* ---- 4 results ---- */
const R = () => S.res[S.cur];
function absorb() { for (const t of S.items) for (const r of t.res || []) { const L = X.likelyError(r.phases.map(p => ({ wt: p.wt0, dwt: p.dwt, mu: p.mu, rho: p.rho })), S.um), c = S.um > 0 && r.phases.length > 1 ? X.microabsorption(r.phases.map(p => ({ wt: p.wt0, mu: p.mu, rho: p.rho })), S.um) : null; r.coarse = c && c.coarse; r.phases.forEach((p, i) => { p.wt = c ? c.wt[i] : p.wt0; p.err = L[i]; });
  const j = r.phases.findIndex(p => p.id === S.spike.id), w = t.pct ?? S.spike.pct; r.am = j >= 0 && w ? X.amorphous(r.phases, j, w) : null; } }
/* What to say about the amount of phase j: its share of the sample when a weighed-in standard gives that, else of the crystalline part. */
const amount = (r, j) => r.am ? r.am.phases[j] : { wt: r.phases[j].wt, err: r.phases[j].err }, share = (r, j) => { const a = amount(r, j); return a ? a.wt.toFixed(1) + '%' : 'standard'; };
const order = r => r.phases.map((p, i) => i).sort((a, b) => (r.am ? (a === r.am.std) - (b === r.am.std) : 0) || r.phases[b].wt - r.phases[a].wt);
/* One color per phase, the same in every pattern of a batch. */
const kind = p => plain(p) + '|' + p.f;
function paint() {
  const sum = new Map(); for (const t of S.items) (t.res || []).forEach((r, i) => r.phases.forEach(p => sum.set(kind(p), (sum.get(kind(p)) || 0) + (i ? 1e-6 : 1) * p.wt))); const rank = [...sum.keys()].sort((a, b) => sum.get(b) - sum.get(a));
  for (const t of S.items) for (const r of t.res || []) { if (!many()) { r.hue = r.phases.map((_, i) => i); continue; } const used = new Set(); r.hue = r.phases.map(p => { let h = rank.indexOf(kind(p)) % 8; while (used.has(h) && used.size < 8) h = (h + 1) % 8; used.add(h); return h; }); }
}
const signed = (v, n) => { const t = Math.abs(v).toFixed(n); return (v < 0 && +t ? '−' : v > 0 && +t ? '+' : '') + t; }, swell = p => 100 * (X.recip(p.cell).V / X.recip(p.cell0).V - 1); // cell volume against the starting structure
const found = p => `${p.diag.hit} of ${p.diag.lines} of its own lines found`;
function results() {
  if (!S.res) return; const r = R(), P = r.phases, flat = r.disp, sp = S.spike.id, here = P.some(p => p.id === sp);
  $('comp').innerHTML = '<h2>Composition</h2><p class="hint" id="of"></p><div id="rows"></div>' +
    (P.length > 1 || sp ? `<div class="um"><label for="stdp">Powder you weighed in, to measure amorphous content</label><select id="stdp"><option value="">Nothing</option>${sp && !here ? `<option value="${esc(sp)}">${esc(nice(byId(sp)))}, not in this answer</option>` : ''}${P.map(p => `<option value="${esc(p.id)}">${esc(nice(p))}</option>`).join('')}</select><div id="stdr"><label for="stdw">Its weight % in the mixture${many() ? ', for this pattern' : ''}</label><input id="stdw" type="number" min="0.1" max="99" step="0.1" value="${(S.items[S.at].pct ?? S.spike.pct) || ''}"></div></div>` : '') +
    (P.length > 1 ? `<div class="um"><label for="um">Particle size in µm, if you know it${many() ? ' (all patterns)' : ''}</label><input id="um" type="number" min="0" max="100" step="0.5" value="${S.um || ''}"><p class="hint" id="umh"></p></div>` : '') +
    (P.length > 1 ? '<p class="hint">The ± is the usual error, judged from 20 weighed oxide mixtures. About 1 result in 4 is further off, and other kinds of sample may do worse.</p>' : '') +
    `<dl><dt>Misfit, Rwp</dt><dd>${r.rwp.toFixed(1)}%</dd>${r.counts ? `<dt>Best possible, Rexp</dt><dd>${r.rexp.toFixed(1)}%</dd><dt>Goodness of fit</dt><dd>${r.gof.toFixed(2)}</dd>` : ''}<dt>Peaks explained</dt><dd>${r.peaks.filter(p => p.ok).length} of ${r.peaks.length}</dd><dt>Peak shift from sample height</dt><dd>${signed(flat, 3)}°</dd></dl>${r.counts ? '<p class="hint">Goodness of fit is Rwp divided by Rexp. 1 is perfect.</p>' : '<p class="hint">These intensities are not raw counts, so a goodness of fit cannot be given.</p>'}`;
  if ($('stdp')) {
    $('stdp').value = sp; $('stdr').hidden = !sp; $('stdp').onchange = e => { S.spike.id = e.target.value; $('stdr').hidden = !S.spike.id; absorb(); amounts(); };
    $('stdw').oninput = e => { const v = percent(e.target.value); if (many()) S.items[S.at].pct = v; else { S.spike.pct = v; S.items[0].pct = null; } absorb(); amounts(); };
  }
  if ($('um')) $('um').oninput = e => { S.um = Math.min(100, Math.max(0, +e.target.value || 0)); absorb(); amounts(); };
  $('exp').innerHTML = [['pdf', 'Report (PDF)'], ...(many() ? [['allpdf', 'Report on all patterns (PDF)'], ['allcsv', 'All patterns (CSV)']] : []), ['png', 'Plot (PNG)'], ['comp', 'Phase contents (CSV)'], ['peaks', 'Peak matching (CSV)'], ['refl', 'All reflections (CSV)'], ['curves', 'Fitted curves (CSV)']].map(([k, t]) => `<button data-k="${k}">${t}</button>`).join(''); $('saved').textContent = '';
  for (const b of $('view').children) b.setAttribute('aria-pressed', b.dataset.v === S.view);
  amounts();
}
/* Everything that follows from the weight percents, which change while a particle size is typed. The box itself and
   the export buttons are left alone, so that typing keeps the focus and the next click is not lost. */
function amounts() {
  const r = R(), P = r.phases, am = r.am, by = S.by = order(r), col = j => hue(r.hue[j]);
  batch();
  $('ans').hidden = S.res.length < 2;
  $('ans').innerHTML = S.res.map((q, i) => `<button role="tab" data-i="${i}" aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}"><span>${i + 1}. ${q.phases.slice().sort((a, b) => b.wt - a.wt).map(p => esc(nice(p))).join(' + ')}</span><span class="mut">misfit Rwp ${q.rwp.toFixed(1)}%</span></button>`).join('');
  const row = (c, t, w, v, small) => `<div class="row"><i class="sw" style="background:${c}"></i><span>${t}</span><b>${v}</b>${w === null ? '' : `<div class="meter"><i style="width:${w}%;background:${c}"></i></div>`}<small style="margin:0">${small}</small></div>`;
  const rows = by.map(j => { const q = amount(r, j); return q ? row(col(j), name(P[j]), q.wt, q.wt.toFixed(1) + '%', `${P.length > 1 ? `± ${Math.max(1, q.err).toFixed(0)} points, ` : ''}${sg(P[j].sym)}. ${found(P[j])}`) : row(col(j), name(P[j]), null, 'standard', `Weighed in at ${am.added}%, found as ${am.found.toFixed(1)}% of the crystalline part`); });
  if (am) rows.splice(by.length - 1, 0, row('var(--mut)', 'Amorphous', Math.max(0, am.total), Math.max(0, am.total).toFixed(1) + '%', `± ${Math.max(1, am.err).toFixed(0)} points${am.total < am.err ? ', so none is established' : ''}`));
  $('rows').innerHTML = rows.join(''); $('of').textContent = am ? 'Weight percent of your sample, with the powder you weighed in taken out.' : 'Weight percent of the crystalline part.';
  if ($('umh')) $('umh').textContent = S.um ? 'The weights are corrected for X-ray absorption in particles of this size. Clear the box to undo.' : 'Corrects the weights for X-ray absorption inside the particles.';
  const w = warnings(r, S.items[S.at]); $('warn').innerHTML = `<h2>${w.length ? 'Check before you trust it' : 'Nothing unusual found'}</h2>` + (w.length ? `<ul>${w.map(t => `<li>${t}</li>`).join('')}</ul>` : '<p class="mut">Still look at the difference curve: it should be flat.</p>');
  $('leg').innerHTML = by.map(j => `<button data-j="${j}" aria-pressed="${!S.hide.has(j)}"><i class="sw" style="background:${col(j)}"></i>${esc(nice(P[j]))}</button>`).join('');
  $('ptab').innerHTML = [['peaks', 'Measured peaks'], ...by.map(j => [String(j), nice(P[j])])].map(([v, t]) => `<button data-t="${v}" aria-pressed="${S.tab === v}">${esc(t)}</button>`).join('');
  $('det').innerHTML = `<table><thead><tr><th>Phase</th><th>Space group</th><th>a, b, c (Å)</th><th>α, β, γ (°)</th><th class="n">Cell volume change (%)</th><th class="n">Density (g/cm³)</th><th class="n">Absorption (1/cm)</th><th class="n">Crystallite size (nm)</th>${r.cal ? '<th class="n">Microstrain (×10⁻⁶)</th>' : ''}<th>Texture</th><th>Structure from</th></tr></thead><tbody>${by.map(j => { const p = P[j]; return `<tr><td>${name(p)}</td><td>${sg(p.sym)}</td><td>${p.cell.slice(0, 3).map(v => v.toFixed(4)).join(', ')}</td><td>${p.cell.slice(3).map(v => +v.toFixed(2)).join(', ')}</td><td class="n">${signed(swell(p), 2)}</td><td class="n">${fx(p.rho, 2)}</td><td class="n">${p.mu.toFixed(0)}</td><td class="n">${p.size && p.size < 150 ? (r.cal ? '' : '≥ ') + p.size.toFixed(0) : 'over 150'}</td>${r.cal ? `<td class="n">${p.strain.toFixed(0)}</td>` : ''}<td>${p.ax && Math.abs(p.md - 1) > 0.03 ? `${hkl(p.ax)}, factor ${p.md.toFixed(2)}` : 'none found'}</td><td>${esc(p.src)}</td></tr>`; }).join('')}</tbody></table><p class="hint">${r.cal ? 'Size and strain are corrected with your standard scan. They assume the same size in every direction.' : 'Crystallite size is a lower limit, because without a standard scan the broadening from the instrument is counted as if it came from the sample.'} It is not the particle size: one particle can hold many crystallites. The volume change is against the library structure, and a large one can mean a solid solution.</p>`;
  draw(); tables();
}
function warnings(r, item) {
  const w = [], P = r.phases, miss = r.peaks.filter(p => !p.ok), fs = P.map(p => p.f), t = p => name(p);
  if (r.peaks.length && miss.length > r.peaks.length / 2) w.push('These phases explain fewer than half of the peaks, so the answer is probably wrong or incomplete. The right phase may be missing from the library or from your choice of elements. You can add its CIF file in step 3.');
  else if (r.counts ? r.rwp > 20 || r.gof > 6 : r.rwp > 60) w.push('The fit is poor. A phase may be missing, or the X-ray source may be set wrongly.'); // Rwp is always high when the background has been subtracted
  if (Math.abs(r.disp) > 0.25) w.push(`The peaks are shifted by ${signed(r.disp, 2)}°, more than sample height usually explains. Check that the sample was level with the holder, and that the X-ray source is right.`);
  if (miss.length) w.push(`${miss.length} peak${miss.length > 1 ? 's are' : ' is'} not explained by these phases: 2θ ${miss.slice(0, 5).map(p => p.tt.toFixed(1) + '°').join(', ')}${miss.length > 5 ? ' and more' : ''}.`);
  if (P.some(p => p.sg === 227 && p.f === 'Fe3O4') || P.some(p => p.label === 'Maghemite')) w.push('XRD often cannot tell magnetite from maghemite (γ-Fe₂O₃). Confirm with Mössbauer or Raman if it matters.');
  const riv = item.res.findIndex((q, i) => i !== item.cur && q.rwp < r.rwp * 1.04 && q.phases.map(p => p.f).sort().join() !== fs.slice().sort().join()); if (riv >= 0) w.push(`Answer ${riv + 1} fits about as well. Use what you know of the chemistry to choose.`);
  const mu = P.filter(p => p.wt > 3).map(p => p.mu), hi = Math.max(...mu), lo = Math.min(...mu); if (mu.length > 1 && hi / lo > 2.5 && hi > 900) w.push('These phases absorb X-rays very differently, so the weight percent can be off by 10 points or more unless the powder is very fine. ' + (S.um ? 'The correction for particle size reduces this but does not remove it.' : 'If you know the particle size, enter it under Composition.'));
  if (r.coarse) w.push('These particles are too coarse for the absorption correction to be reliable. Grinding the sample finer is the only real cure.');
  if (r.humps.length) w.push(`There is a broad hump near 2θ ${r.humps.map(h => h.x.toFixed(0) + '°').join(' and ')}. It points to glass, a sample holder or other amorphous matter${r.am ? '' : ', which the weight percent leaves out. To measure it, mix in a weighed amount of a crystalline powder and scan again'}.`);
  if (S.spike.id && !P.some(p => p.id === S.spike.id)) w.push(`${name(byId(S.spike.id))}, the powder you weighed in, is not in this answer, so the amorphous content cannot be worked out.`);
  if (r.am && r.am.total < -r.am.err) w.push(`${t(P[r.am.std])} came out well below the ${r.am.added}% that was weighed in, which amorphous matter cannot cause. Check the amount, and whether the powders were mixed evenly and absorb X-rays alike.`);
  if (P.length > 1) P.filter(p => p.diag.verdict !== 'strong').forEach(p => w.push(`${t(p)} is not certain: ${found(p)}.`));
  P.filter(p => p.edge).forEach(p => w.push(`The unit cell of ${t(p)} was stretched as far as the program allows, so it may be the wrong phase or a different composition.`));
  P.filter((p, j) => p.wt < 2 && !(r.am && r.am.std === j)).forEach(p => w.push(`${t(p)} is below 2%, close to the detection limit.`));
  P.filter(p => p.ax && (p.md < 0.75 || p.md > 1.35)).forEach(p => w.push(`${t(p)} has strongly aligned crystals, which makes its weight percent less certain.`));
  P.filter(p => /^Materials/.test(p.src)).forEach(p => w.push(`${t(p)} rests on a calculated structure, because no measured one was found.`));
  if (r.also) w.push(`${r.also} slightly distorted version${r.also > 1 ? 's' : ''} of the same phases fit${r.also > 1 ? '' : 's'} equally well and ${r.also > 1 ? 'are' : 'is'} not listed.`);
  return w;
}
$('ans').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.cur = +b.dataset.i; S.hide.clear(); S.tab = 'peaks'; results(); };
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
  const r = R(), P = r.phases, col = j => hue(r.hue[j]);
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
  const { r, by, view, zoom, hide, lab, sq: root } = { r: R(), by: S.by, view: S.view, zoom: S.zoom, hide: S.hide, lab: S.lab, sq: S.sq, ...o };
  const P = r.phases, vis = by.filter(j => !hide.has(j)), [a, b] = zoom || [r.x[0], r.x[r.x.length - 1]], fs = o.fs || 13, k = fs / 13, tint = j => C.c[r.hue[j] % 8];
  let i0 = 0, i1 = r.x.length; while (r.x[i0] < a) i0++; while (r.x[i1 - 1] > b) i1--;
  const x = r.x.slice(i0, i1), cut = v => v.slice(i0, i1), sq = v => root ? Math.sqrt(Math.max(0, v)) : v, L = 8, Rr = W - 8, f = v => L + (v - a) / (b - a) * (Rr - L);
  const y = cut(r.y), c = cut(r.calc), bg = cut(r.bg), Z = P.map((_, j) => cut(r.curves[j]).map((v, i) => v + bg[i]));
  let mx = 0, mn = Infinity; for (let i = 0; i < y.length; i++) { mx = Math.max(mx, y[i], c[i]); mn = Math.min(mn, y[i], bg[i]); } mn = sq(Math.max(0, mn)) * 0.96; mx = sq(mx);
  const out = [], dots = (g, w = 1) => `<path d="${path(x, y.map(sq), f, g, W)}" fill="none" stroke="${C.mut}" stroke-width="${w * k}" opacity=".75"/>`, line = (v, g, s, w) => `<path d="${path(x, v.map(sq), f, g, W)}" fill="none" stroke="${s}" stroke-width="${w * k}" stroke-linejoin="round"/>`;
  const fill = (j, g) => { const p = path(x, Z[j].map(sq), f, g, W), q = path(x.slice().reverse(), bg.slice().reverse().map(sq), f, g, W); return `<path d="${p}L${q.slice(1)}Z" fill="${tint(j)}" fill-opacity=".22" stroke="none"/>` + line(Z[j], g, tint(j), 1.6); };
  const tags = (list, g, top, y0) => { // rotated (hkl) labels, strongest first, skipped where they would touch
    if (!lab) return ''; const used = []; let s = '';
    for (const q of list) { const px = f(q.x); if (px < L + 6 || px > Rr - 4 || used.some(u => Math.abs(u - px) < 14 * k)) continue; used.push(px); const py = Math.max(top + 46 * k, g(sq(q.v)) - 9 * k); s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${2.6 * k}" fill="${tint(q.j)}"/><text transform="translate(${(px + 4 * k).toFixed(1)} ${(py - 6 * k).toFixed(1)}) rotate(-90)" font-size="${12 * k}" fill="${C.ink}">${hkl(q.hkl)}</text>`; if (used.length > (o.max || 26)) break; }
    return s; };
  const at = v => { let l = 0, h = x.length - 1; while (l < h) { const m = (l + h) >> 1; x[m] < v ? l = m + 1 : h = m; } return l; };
  const labs = j => P[j].lines.filter(l => l.tt >= a && l.tt <= b && l.I > 1.2).map(l => { const i = at(l.tt); return { x: l.tt, v: Math.max(y[i], c[i], y[i - 1] || 0, y[i + 1] || 0), z: Z[j][i], j, hkl: l.hkl, a: l.a }; }).sort((p, q) => q.a - p.a);
  const ticks = (j, Y, h) => P[j].lines.filter(l => l.tt >= a && l.tt <= b && l.I > 0.3).map(l => `<line x1="${f(l.tt).toFixed(1)}" x2="${f(l.tt).toFixed(1)}" y1="${Y}" y2="${Y + h}" stroke="${tint(j)}" stroke-width="${1.6 * k}"/>`).join('');
  const rest = (Y, top) => { // measured minus fit, at the scale of the plot above or less
    const d = y.map((v, i) => v - c[i]); let dm = 0; for (const v of d) dm = Math.max(dm, Math.abs(v)); const sc = Math.min(top, 26 * k / (dm || 1)), Y0 = Y + 34 * k;
    out.push(`<line x1="${L}" x2="${Rr}" y1="${Y0}" y2="${Y0}" stroke="${C.line}"/><path d="${path(x, d, f, v => Y0 - v * sc, W)}" fill="none" stroke="${C.mut}" stroke-width="${k}"/><text x="${L}" y="${Y0 - 22 * k}" font-size="${fs}" fill="${C.mut}">measured minus fit</text>`);
    return Y0 + 34 * k;
  };
  let H;
  if (view === 'overlay') {
    const h = (o.h || 360), top = 8, g = v => top + h - (v - mn) / (mx - mn || 1) * (h - 62 * k);
    for (const j of vis) out.push(fill(j, g)); out.push(dots(g, 1.2), line(c, g, C.ink, 1.1), tags(vis.flatMap(labs).sort((p, q) => q.a - p.a), g, top));
    let Y = top + h + 10 * k; for (const j of vis) { out.push(ticks(j, Y, 9 * k)); Y += 14 * k; }
    Y = rest(Y, (h - 62 * k) / ((root ? mx * mx : mx) || 1)); out.push(axis(a, b, f, Y, C, W, '2θ (degrees)', fs)); H = Y + 42 * k;
  } else {
    const st = view === 'stacked', h0 = (o.h || 360) * (st ? 0.5 : 0.42), hs = st ? 96 * k : 150 * k; let Y = 8;
    const g0 = v => Y + h0 - (v - mn) / (mx - mn || 1) * (h0 - 12); out.push(dots(g0, 1.2), line(c, g0, C.ink, 1.1), `<text x="${L}" y="${Y + 14 * k}" font-size="${fs}" fill="${C.ink}">Measured and fit</text>`); Y += h0 + 12 * k;
    for (const j of vis) {
      const y0 = Y, w = root ? r.curves[j].slice(i0, i1).map(v => Math.sqrt(v)) : cut(r.curves[j]); let m = 1e-9; for (const v of w) m = Math.max(m, v); const top = st ? Math.max(m, (mx - mn) * 0.12) : m, g = v => y0 + hs - v / top * (hs - (lab ? 60 : 18) * k);
      const p = path(x, w, f, g, W); out.push(`<path d="${p}L${f(x[x.length - 1])} ${g(0)}L${f(x[0])} ${g(0)}Z" fill="${tint(j)}" fill-opacity=".22"/><path d="${p}" fill="none" stroke="${tint(j)}" stroke-width="${1.6 * k}"/>`);
      if (lab) { const used = []; for (const q of labs(j)) { const px = f(q.x); if (px < L + 6 || used.some(u => Math.abs(u - px) < 14 * k)) continue; used.push(px); const py = g(w[at(q.x)]) - 5 * k; out.push(`<text transform="translate(${(px + 4 * k).toFixed(1)} ${py.toFixed(1)}) rotate(-90)" font-size="${12 * k}" fill="${C.ink}">${hkl(q.hkl)}</text>`); if (used.length > 24) break; } }
      out.push(`<rect x="${L}" y="${y0 + 3 * k}" width="${10 * k}" height="${10 * k}" rx="2" fill="${tint(j)}"/><text x="${L + 15 * k}" y="${y0 + 12 * k}" font-size="${fs}" fill="${C.ink}">${esc(nice(P[j]))}, ${share(r, j)}</text>`); out.push(ticks(j, y0 + hs + 3 * k, 7 * k)); Y += hs + 22 * k;
    }
    Y = rest(Y, (h0 - 12) / ((root ? mx * mx : mx) || 1)); out.push(axis(a, b, f, Y, C, W, '2θ (degrees)', fs)); H = Y + 42 * k;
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
    const col = j => hue(r.hue[j]); t.innerHTML = `2θ ${x.toFixed(2)}°, d ${(r.l1 / (2 * Math.sin((x - r.zero - r.disp * Math.cos(x * Math.PI / 360)) * Math.PI / 360))).toFixed(3)} Å` + hit.map(({ l, j }) => `<br><i class="sw" style="background:${col(j)}"></i> ${esc(nice(r.phases[j]))} ${hkl(l.hkl)}, d ${l.d.toFixed(3)} Å`).join('');
    t.hidden = false; const w = t.offsetWidth; t.style.left = (q + 14 + w > el.clientWidth ? q - 14 - w : q + 14) + 'px'; t.style.top = '10px'; });
  addEventListener('pointerup', e => { if (from === null || !F) return; const q = px(e), a = F.inv(Math.min(from, q)), b = F.inv(Math.max(from, q)), wide = Math.abs(q - from) > 8; from = null; if (wide) { S.zoom = [Math.max(F.a, a), Math.min(F.b, b)]; if (S.zoom[1] - S.zoom[0] < 0.4) S.zoom = [S.zoom[0] - 0.2, S.zoom[0] + 0.4]; } draw(); });
  el.addEventListener('pointerleave', () => { const t = el.querySelector('.tip'); if (t) t.hidden = true; const c = el.querySelector('#cross'); if (c) c.setAttribute('opacity', 0); });
}

/* ---- several patterns ---- */
function summary() { // the shown answer of every pattern, side by side
  const all = S.items.map((t, i) => ({ t, i, r: t.res && t.res[t.cur] })), ok = all.filter(q => q.r), kinds = new Map();
  for (const q of ok) { q.wt = new Map(); q.r.phases.forEach((p, j) => { const a = amount(q.r, j); if (!a) return; const k = kind(p), was = q.wt.get(k); q.wt.set(k, { wt: a.wt + (was ? was.wt : 0), err: Math.hypot(a.err, was ? was.err : 0) }); const c = kinds.get(k) || { k, p, hue: q.r.hue[j], sum: 0 }; c.sum += a.wt; kinds.set(k, c); }); if (q.r.am) q.am = { wt: Math.max(0, q.r.am.total), err: q.r.am.err }; }
  return { all, ok, cols: [...kinds.values()].sort((a, b) => b.sum - a.sum), am: ok.some(q => q.am) };
}
/* Weight percent of each phase against the pattern number. */
function trend(W, C, M, o = {}) {
  const fs = o.fs || 13, H = o.H || 230, n = M.all.length, L = 3.2 * fs, R0 = W - 10, B = H - 3 * fs, T = 10, x = i => L + (R0 - L) * (i + 0.5) / n, y = v => B - (B - T) * v / 100, cols = M.cols.slice(0, 8).map(c => ({ get: q => q.wt && q.wt.get(c.k), c: C.c[c.hue % 8] })); if (M.am) cols.push({ get: q => q.am, c: C.mut });
  const step = [1, 2, 5, 10, 20, 50].find(s => n / s <= W / (3 * fs)) || 100, out = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${R0}" y1="${y(v)}" y2="${y(v)}" stroke="${C.line}"/><text x="${L - 6}" y="${y(v) + fs * 0.35}" text-anchor="end" font-size="${fs}" fill="${C.mut}">${v}</text>`);
  for (let i = 0; i < n; i++) if ((i + 1) % step === 0 || step === 1 || i === 0) out.push(`<text x="${x(i)}" y="${B + 1.4 * fs}" text-anchor="middle" font-size="${fs}" fill="${C.mut}">${i + 1}</text>`);
  for (const c of cols) { let d = '', pen = false; const dots = []; for (const q of M.all) { const v = c.get(q); if (!v) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x(q.i).toFixed(1)} ${y(v.wt).toFixed(1)}`; pen = true; dots.push(`<circle cx="${x(q.i).toFixed(1)}" cy="${y(v.wt).toFixed(1)}" r="${(n > 40 ? 2.5 : 4) * fs / 13}" fill="${c.c}" stroke="${C.bg}" stroke-width="1.5"/>`); } out.push(`<path d="${d}" fill="none" stroke="${c.c}" stroke-width="2" stroke-linejoin="round"/>`, ...dots); }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Weight percent of each phase in every pattern">${out.join('')}<text x="${(L + R0) / 2}" y="${H - 0.4 * fs}" text-anchor="middle" font-size="${fs}" fill="${C.mut}">Pattern number</text></svg>`;
}
function batch() {
  $('batch').hidden = !many(); if (!many()) return; const M = summary(), at = v => v ? v.wt.toFixed(1) : '–', bad = M.all.length - M.ok.length;
  $('bsum').textContent = `${M.ok.length} of ${M.all.length} fitted. Weight percent of the ${M.am ? 'sample where a weighed-in powder was found, else of the crystalline part' : 'crystalline part'}. Choose a pattern to see its fit below.`;
  $('bt').innerHTML = `<table><thead><tr><th class="n">No.</th><th>Pattern</th>${M.cols.map(c => `<th class="n"><i class="sw" style="background:${hue(c.hue)}"></i> ${esc(nice(c.p))}</th>`).join('')}${M.am ? '<th class="n"><i class="sw" style="background:var(--mut)"></i> Amorphous</th>' : ''}<th class="n">Rwp (%)</th><th class="n">Peaks not explained</th><th class="n">Things to check</th></tr></thead><tbody>${M.all.map(q => `<tr class="${q.r ? '' : 'no'}${q.i === S.at ? ' on' : ''}" ${q.r ? `data-i="${q.i}"` : ''}><td class="n">${q.i + 1}</td><td>${q.r ? `<button class="at" ${q.i === S.at ? 'aria-current="true"' : ''}>${esc(q.t.name)}</button>` : esc(q.t.name)}</td>${q.r ? M.cols.map(c => `<td class="n">${at(q.wt.get(c.k))}</td>`).join('') + (M.am ? `<td class="n">${at(q.am)}</td>` : '') + `<td class="n">${q.r.rwp.toFixed(1)}</td><td class="n">${q.r.peaks.filter(p => !p.ok).length}</td><td class="n">${warnings(q.r, q.t).length}</td>` : `<td colspan="${M.cols.length + M.am + 3}">${esc(q.t.err)}</td>`}</tr>`).join('')}</tbody></table>`;
  const el = $('bplot'); el.hidden = M.ok.length < 2; if (!el.hidden) el.innerHTML = trend(Math.max(300, el.clientWidth), live(), M) + '<div class="tip" hidden></div>'; $('shown').textContent = `Pattern ${S.at + 1}: ${S.name}`;
}
const pick = i => { if (i === S.at || !S.items[i] || !S.items[i].res) return; S.at = i; S.hide.clear(); S.tab = 'peaks'; const r = R(); if (S.zoom && (S.zoom[0] < r.x[0] || S.zoom[1] > r.x[r.x.length - 1])) S.zoom = null; results(); };
$('bt').onclick = e => { const t = e.target.closest('tr[data-i]'); if (!t) return; const i = +t.dataset.i; pick(i); $('bt').querySelector(`tr[data-i="${i}"] button`).focus({ preventScroll: true }); };
{ const el = $('bplot'), spot = e => { const s = el.querySelector('svg'), b = s.getBoundingClientRect(), L = 3.2 * 13, i = Math.floor((e.clientX - b.left - L) / (b.width - 10 - L) * S.items.length); return i >= 0 && i < S.items.length ? i : -1; };
  el.addEventListener('pointermove', e => { const i = spot(e), t = el.querySelector('.tip'); if (i < 0) { t.hidden = true; return; } const M = summary(), q = M.all[i], b = el.getBoundingClientRect(), px = e.clientX - b.left;
    t.innerHTML = `${i + 1}. ${esc(q.t.name)}` + (q.r ? M.cols.filter(c => q.wt.has(c.k)).map(c => `<br><i class="sw" style="background:${hue(c.hue)}"></i> ${esc(nice(c.p))} ${q.wt.get(c.k).wt.toFixed(1)}%`).join('') + (q.am ? `<br><i class="sw" style="background:var(--mut)"></i> Amorphous ${q.am.wt.toFixed(1)}%` : '') : `<br>${esc(q.t.err)}`);
    t.hidden = false; const w = t.offsetWidth; t.style.left = (px + 14 + w > el.clientWidth ? Math.max(0, px - 14 - w) : px + 14) + 'px'; t.style.top = '10px'; });
  el.addEventListener('pointerleave', () => { const t = el.querySelector('.tip'); if (t) t.hidden = true; }); el.addEventListener('click', e => pick(spot(e))); }

/* ---- PDF report ---- */
const settings = (t, r) => [['Pattern', t.name], ['X-ray source', t.set.source + (t.set.ka2 ? ' with Kα2' : '')], ['Monochromator', t.set.mono || 'none'], ['2θ range fitted', `${r.x[0].toFixed(2)}° to ${r.x[r.x.length - 1].toFixed(2)}°`], ['Search', t.set.how], ...(t.set.els ? [['Elements given', t.set.els.replace(/ /g, ', ')]] : []), ['Standard scan', t.set.cal || 'none'], ['Particle size used for absorption', S.um ? S.um + ' µm' : 'not used'], ['Weighed-in powder', r.am ? `${nice(r.phases[r.am.std])}, ${r.am.added}% of the mixture` : 'none'], ['Answer shown', `${t.cur + 1} of ${t.res.length}`]];
function writeUp(D, t, full) { // one pattern: composition and fit on one page, then the details
  const r = t.res[t.cur], P = r.phases, by = order(r), am = r.am, tint = j => LIGHT.c[r.hue[j] % 8], ok = r.peaks.filter(p => p.ok).length, shown = { r, by, zoom: null, hide: new Set(), sq: false };
  D.text(D.m, D.y + 17, D.cut(t.name, D.w, 17, true), { size: 17, bold: true }); D.y += 27; if (t.note) D.para(t.note, { color: LIGHT.mut, size: 8.5 });
  D.heading('Composition', { size: 12 }); D.para(am ? `Weight percent of the sample, with the ${nice(P[am.std])} that was weighed in taken out.` : 'Weight percent of the crystalline part. Amorphous matter is not counted.', { color: LIGHT.mut, size: 8.5 });
  const rows = by.map(j => { const p = P[j], q = amount(r, j); return [{ sw: tint(j), t: nice(p) }, low(p.f), sgText(p.sym), q ? q.wt.toFixed(1) : 'standard', q && P.length > 1 ? '± ' + Math.max(1, q.err).toFixed(0) : '', `${p.diag.hit} of ${p.diag.lines}`, p.src]; });
  if (am) rows.splice(by.length - 1, 0, [{ sw: LIGHT.mut, t: 'Amorphous' }, '', '', Math.max(0, am.total).toFixed(1), '± ' + Math.max(1, am.err).toFixed(0), '', '']);
  D.table([{ t: 'Phase', max: 150 }, { t: 'Formula', max: 90 }, { t: 'Space group' }, { t: 'Weight %', n: 1 }, { t: 'Likely error', n: 1 }, { t: 'Own lines found', n: 1 }, { t: 'Structure from', max: 130 }], rows, { size: 8.6 });
  if (am) D.para(`${nice(P[am.std])} was weighed in at ${am.added}% and found as ${am.found.toFixed(1)}% of the crystalline part.${am.total < am.err ? ' The amorphous share is smaller than its likely error, so none is established.' : ''}`, { size: 8.5 });
  D.heading('Fit', { size: 12, keep: 330 }); D.para(`Misfit Rwp ${r.rwp.toFixed(1)}%${r.counts ? `, best possible Rexp ${r.rexp.toFixed(1)}%, goodness of fit ${r.gof.toFixed(2)}` : ''}. ${ok} of ${r.peaks.length} peaks explained. Peak shift from sample height ${signed(r.disp, 3)}°.`, { size: 8.8 });
  let x = D.m; D.y += 2; for (const j of by) { const s = `${nice(P[j])}, ${share(r, j)}`, w = D.width(s, 8.2) + 22; if (x > D.m && x + w > D.m + D.w - 95) { x = D.m; D.y += 12; } D.rect(x, D.y, 7, 7, tint(j)); D.text(x + 10, D.y + 6.6, s, { size: 8.2 }); x += w; } D.text(D.m + D.w, D.y + 6.6, 'dots: measured, black: fit', { size: 7.5, color: LIGHT.mut, align: 'right' }); D.y += 13;
  D.y += D.svg(figure(1100, LIGHT, { ...shown, view: 'overlay', lab: true, fs: 17, h: 430, max: 30 }).svg, D.m, D.y, D.w) + 4;
  const w = warnings(r, t).map(untag); D.heading(w.length ? 'Check before you trust it' : 'Nothing unusual found', { size: 12, keep: 24 }); if (!w.length) D.para('Still look at the difference curve: it should be flat.', { size: 8.8 }); for (const v of w) D.para(v, { bullet: true, size: 8.8, gap: 2 });
  if (!full) return;
  D.page().heading('Each phase on its own'); D.y += D.svg(figure(1100, LIGHT, { ...shown, view: 'separate', lab: true, fs: 17, h: 460 }).svg, D.m, D.y, D.w) + 4;
  D.heading('Phase details'); D.table([{ t: 'Phase', max: 110 }, { t: 'a, b, c (Å)' }, { t: 'α, β, γ (°)' }, { t: 'Volume change (%)', n: 1 }, { t: 'Density (g/cm³)', n: 1 }, { t: 'Absorption (1/cm)', n: 1 }, { t: 'Size (nm)', n: 1 }, ...(r.cal ? [{ t: 'Strain (×10⁻⁶)', n: 1 }] : []), { t: 'Texture' }], by.map(j => { const p = P[j]; return [{ sw: tint(j), t: nice(p) }, p.cell.slice(0, 3).map(v => v.toFixed(4)).join(', '), p.cell.slice(3).map(v => +v.toFixed(2)).join(', '), signed(swell(p), 2), fx(p.rho, 2), p.mu.toFixed(0), p.size && p.size < 150 ? (r.cal ? '' : '≥ ') + p.size.toFixed(0) : 'over 150', ...(r.cal ? [p.strain.toFixed(0)] : []), p.ax && Math.abs(p.md - 1) > 0.03 ? `${hkl(p.ax)}, factor ${p.md.toFixed(2)}` : 'none found']; }));
  D.heading('Peak matching'); D.table([{ t: '2θ (°)', n: 1 }, { t: 'd (Å)', n: 1 }, { t: 'Height (%)', n: 1 }, { t: 'Phase', max: 150 }, { t: '(hkl)', max: 110 }, { t: 'Calculated 2θ (°)', n: 1 }, { t: 'Difference (°)', n: 1 }, { t: 'Calculated d (Å)', n: 1 }, { t: 'Share (%)', n: 1 }], r.peaks.flatMap(p => (p.ok ? p.who : [null]).map((q, i) => [i ? '' : p.tt.toFixed(2), i ? '' : p.d.toFixed(4), i ? '' : p.I.toFixed(1), ...(q ? [{ sw: tint(q.j), t: nice(P[q.j]) }, [q.hkl, ...(q.alt || [])].map(v => hkl(v)).join(', '), q.tt.toFixed(2), signed(p.tt - q.tt, 2), q.dcalc.toFixed(4), (100 * q.share).toFixed(0)] : ['not explained'])])));
  D.heading('How it was fitted'); D.table([{ t: 'Setting' }, { t: 'Value' }], settings(t, r), { size: 8.6 });
  D.para('Each phase is calculated from its crystal structure. Scale, unit cell, peak width, preferred orientation, sample height and a smooth background are refined by weighted least squares. Atom positions and thermal motion stay fixed.', { size: 8.8 });
  D.para(P.length > 1 ? 'The likely error is judged from 20 weighed oxide mixtures. About 1 result in 4 is further off, and other kinds of sample may do worse. It does not cover a wrong phase.' : 'With a single phase, no error is given for the weight percent.', { size: 8.8 });
}
async function pdf(all) {
  const D = new PDFDoc(all ? `Phase fit report, ${S.items.length} patterns` : `Phase fit report, ${S.name}`), when = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), M = all && summary();
  if (all) {
    D.text(D.m, D.y + 17, `${S.items.length} patterns`, { size: 17, bold: true }); D.y += 27; D.para(`${M.ok.length} fitted. Weight percent of the ${M.am ? 'sample where a weighed-in powder was found, else of the crystalline part' : 'crystalline part'}.`, { color: LIGHT.mut, size: 8.8 });
    if (M.ok.length > 1) D.y += D.svg(trend(1100, LIGHT, M, { fs: 18, H: 400 }), D.m, D.y, D.w) + 8;
    const at = v => v ? v.wt.toFixed(1) : '–', C = M.cols.slice(0, 9); D.table([{ t: 'No.', n: 1 }, { t: 'Pattern', max: 170 }, ...C.map(c => ({ t: nice(c.p), n: 1, max: 80 })), ...(M.am ? [{ t: 'Amorphous', n: 1 }] : []), { t: 'Rwp (%)', n: 1 }], M.all.map(q => [q.i + 1, q.t.name, ...(q.r ? [...C.map(c => q.wt.has(c.k) ? { sw: LIGHT.c[c.hue % 8], t: at(q.wt.get(c.k)) } : '–'), ...(M.am ? [q.am ? { sw: LIGHT.mut, t: at(q.am) } : '–'] : []), q.r.rwp.toFixed(1)] : [])]));
    for (const q of M.all) if (!q.r) D.para(`${q.t.name}: ${q.t.err}`, { bullet: true, size: 8.8, gap: 2 }); if (M.cols.length > C.length) D.para(`${M.cols.length - C.length} more phases, found in small amounts, are on the pages that follow.`, { size: 8.8 });
    for (const q of M.ok) { D.page(); writeUp(D, q.t, false); }
  } else writeUp(D, S.items[S.at], true);
  return D.blob(`Phase fit ${VERSION}, ${when}. prathampatil.github.io/Rietveld-Refinement`);
}

/* ---- export ---- */
const csv = rows => '\ufeff' + rows.map(r => r.map(v => /[",\n]/.test(v = String(v ?? '')) ? `"${v.replace(/"/g, '""')}"` : v).join(',')).join('\r\n');
const dl = globalThis.claude?.use ? globalThis.claude.use('downloads').catch(() => null) : Promise.resolve(null);
async function save(filename, blob) {
  const d = await dl; try { if (d) await d.save({ filename, data: blob }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } $('saved').textContent = `Saved ${filename}`; } catch (e) { $('saved').textContent = 'The file was not saved.'; }
}
$('exp').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const r = R(), P = r.phases, by = S.by, n = S.name.replace(/[^\w.-]+/g, '_') || 'pattern', k = b.dataset.k, put = (s, rows) => save(`${n}_${s}.csv`, new Blob([csv(rows)], { type: 'text/csv' })), H = v => hkl(v, false), am = r.am;
  if (k === 'pdf' || k === 'allpdf') { $('saved').textContent = 'Writing the report'; try { return save(k === 'pdf' ? `${n}_report.pdf` : 'all_patterns_report.pdf', await pdf(k === 'allpdf')); } catch (x) { $('saved').textContent = 'The report could not be written: ' + x.message; return; } }
  if (k === 'allcsv') { const M = summary(), at = v => v ? [v.wt.toFixed(2), Math.max(1, v.err).toFixed(1)] : ['', '']; return save('all_patterns.csv', new Blob([csv([['No.', 'Pattern', ...M.cols.flatMap(c => [`${plain(c.p)} (weight %)`, 'Likely error (±)']), ...(M.am ? ['Amorphous (weight %)', 'Likely error (±)'] : []), 'Weight % is of', 'Rwp (%)', 'Peaks explained', 'Peaks measured', 'Things to check'], ...M.all.map(q => [q.i + 1, q.t.name, ...(q.r ? [...M.cols.flatMap(c => at(q.wt.get(c.k))), ...(M.am ? at(q.am) : []), q.r.am ? 'the sample' : 'the crystalline part', q.r.rwp.toFixed(2), q.r.peaks.filter(p => p.ok).length, q.r.peaks.length, warnings(q.r, q.t).map(untag).join(' ')] : [q.t.err])])])], { type: 'text/csv' })); }
  if (k === 'comp') return put('phase_contents', [['Phase', 'Formula', 'Space group', 'Weight %', 'Likely error (±)', 'Fit uncertainty (counting noise only)', 'Weight % before absorption correction', ...(am ? ['Weight % of the sample, without the weighed-in powder', 'Likely error of that (±)'] : []), 'Own lines found', 'Own lines expected', 'Crystallite size (nm)', 'Microstrain (x1e-6)', 'Texture axis', 'March-Dollase factor', 'a (Å)', 'b (Å)', 'c (Å)', 'alpha', 'beta', 'gamma', 'Cell volume against library (%)', 'Density (g/cm3)', 'Linear absorption (1/cm)', 'Structure from'], ...by.map(j => { const p = P[j]; return [plain(p), p.f, p.sym, p.wt.toFixed(2), P.length > 1 ? Math.max(1, p.err).toFixed(1) : '', p.dwt.toFixed(2), p.wt0.toFixed(2), ...(am ? am.phases[j] ? [am.phases[j].wt.toFixed(2), am.phases[j].err.toFixed(1)] : ['weighed in', ''] : []), p.diag.hit, p.diag.lines, p.size && p.size < 150 ? (r.cal ? '' : 'at least ') + p.size.toFixed(0) : 'over 150', r.cal ? p.strain.toFixed(0) : 'needs a standard scan', p.ax ? H(p.ax) : 'none', p.ax ? p.md.toFixed(3) : 1, ...p.cell.map(v => v.toFixed(5)), swell(p).toFixed(3), p.rho.toFixed(3), p.mu.toFixed(1), p.src]; }), ...(am ? [['Amorphous', '', '', '', '', '', '', Math.max(0, am.total).toFixed(2), am.err.toFixed(1)], [], ['Weighed-in powder', plain(P[am.std])], ['Weight % weighed in', am.added], ['Weight % found in the crystalline part', am.found.toFixed(2)], ['Amorphous before rounding up to zero (%)', am.total.toFixed(2)]] : []), [], ['Rwp (%)', r.rwp.toFixed(2)], ...(r.counts ? [['Rexp (%)', r.rexp.toFixed(2)], ['Goodness of fit', r.gof.toFixed(2)]] : []), ['Peak shift from sample height (deg)', r.disp.toFixed(4)], ['Peaks explained', `${r.peaks.filter(p => p.ok).length} of ${r.peaks.length}`], [], ['File', S.name], ['X-ray source', S.set.source + (S.set.ka2 ? ' with Kα2' : '')], ['Monochromator', S.set.mono || 'none'], ['2theta range (deg)', `${r.x[0].toFixed(2)} to ${r.x[r.x.length - 1].toFixed(2)}`], ['Search', S.set.how], ['Elements', S.set.els], ['Standard scan', S.set.cal || 'none'], ['Particle size for absorption (µm)', S.um || 'not used'], ['Answer', `${S.cur + 1} of ${S.res.length}`], ['Program', `Phase fit ${VERSION}`]]);
  if (k === 'peaks') return put('peak_matching', [['2theta (deg)', 'd (Å)', 'Height (%)', 'Phase', 'hkl', 'Calculated 2theta (deg)', 'Difference (deg)', 'Calculated d (Å)', 'Share (%)'], ...r.peaks.flatMap(p => p.ok ? p.who.map(q => [p.tt.toFixed(3), p.d.toFixed(4), p.I.toFixed(1), plain(P[q.j]), [q.hkl, ...(q.alt || [])].map(H).join(' '), q.tt.toFixed(3), (p.tt - q.tt).toFixed(3), q.dcalc.toFixed(4), (100 * q.share).toFixed(0)]) : [[p.tt.toFixed(3), p.d.toFixed(4), p.I.toFixed(1), 'not explained']])]);
  if (k === 'refl') return put('reflections', [['Phase', 'hkl', '2theta (deg)', 'd (Å)', 'Relative intensity (%)'], ...by.flatMap(j => P[j].lines.map(l => [plain(P[j]), [l.hkl, ...(l.alt || [])].map(H).join(' '), l.tt.toFixed(3), l.d.toFixed(4), l.I.toFixed(2)]))]);
  if (k === 'curves') return put('curves', [['2theta (deg)', 'Measured', 'Fit', 'Background', ...by.map(j => plain(P[j])), 'Difference'], ...r.x.map((x, i) => [x.toFixed(4), r.y[i].toFixed(2), r.calc[i].toFixed(2), r.bg[i].toFixed(2), ...by.map(j => r.curves[j][i].toFixed(2)), (r.y[i] - r.calc[i]).toFixed(2)])]);
  const W = 1200, f = figure(W, LIGHT, { h: 520, fs: 17, max: 34 }), im = new Image(), sc = 2.5, c = document.createElement('canvas'), g = c.getContext('2d'), font = "17px 'Red Hat Text',Arial,sans-serif", rwp = `Rwp ${r.rwp.toFixed(1)}%`;
  g.font = font; const right = W - 40 - g.measureText(rwp).width, tags = []; let x = 10, row = 0;
  for (const j of by.filter(j => !S.hide.has(j))) { const t = `${nice(P[j])}, ${share(r, j)}`, w = 22 + g.measureText(t).width; if (x > 10 && x + w > right) { x = 10; row++; } tags.push({ j, t, x, y: 14 + 26 * row }); x += w + 24; }
  const lg = 44 + 26 * row; c.width = W * sc; c.height = (f.H + lg) * sc; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(f.svg);
  try { await im.decode(); } catch (x) { $('saved').textContent = 'This browser could not draw the plot as a picture.'; return; }
  g.scale(sc, sc); g.fillStyle = '#fff'; g.fillRect(0, 0, W, f.H + lg); g.drawImage(im, 0, lg, W, f.H); g.font = font;
  for (const q of tags) { g.fillStyle = LIGHT.c[r.hue[q.j] % 8]; g.fillRect(q.x, q.y, 15, 15); g.fillStyle = LIGHT.ink; g.fillText(q.t, q.x + 22, q.y + 14); } g.fillStyle = LIGHT.mut; g.fillText(rwp, W - 10 - g.measureText(rwp).width, 28);
  c.toBlob(z => save(`${n}_fit.png`, z), 'image/png');
};
$('b4').onclick = () => go(3); $('again').onclick = () => { S.items = []; S.trouble = ''; go(1); };
let tm, wide = 0; new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w === wide) return; wide = w; clearTimeout(tm); tm = setTimeout(() => S.step === 4 ? (batch(), draw()) : S.step === 1 && preview(), 60); }).observe(document.querySelector('main')); // only the width matters
$('libn').textContent = `${libs.length} phases, ${libs.filter(p => p.cod).length} with measured structures.`;
document.querySelector('main').inert = false; table(); $('ex').querySelector('button').click();
}
