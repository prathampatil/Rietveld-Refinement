"""Finds the named minerals that the library lacks in the Crystallography Open Database (COD) and downloads their CIF files.

python3 minerals.py index     lists the entries of the mineralogy journals into /tmp/app/cod_minerals
python3 minerals.py pick      writes /tmp/app/minerals_pick.json, one entry for each distinct cell of a missing mineral
python3 minerals.py get       downloads the CIF files (about ten minutes)
Then: node minerals.js. It refuses entries with errors, so repeat pick, get and minerals.js until pick finds nothing new. Last: node build.js, node pack.js.

minerals_extra.json holds entries for which COD gives no mineral name. They were matched by elements and cell to minerals in the RRUFF list."""
import glob
import json
import os
import re
import sys
import time
import warnings

warnings.filterwarnings('ignore')
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool

import requests
from pymatgen.core import Composition, Lattice

APP, OUT = '/tmp/app', '/tmp/app/cod_minerals'; URL = 'https://www.crystallography.net/cod/result'; AGENT = {'User-Agent': 'phase-library-builder/1.0'}
JOURNALS = ['American Mineralogist', 'The Canadian Mineralogist', 'European Journal of Mineralogy', 'Mineralogical Magazine', 'Zeitschrift fur Kristallographie', 'Acta Crystallographica Section B', 'Acta Crystallographica Section C',
    'Acta Crystallographica Section E', 'Acta Crystallographica', 'Doklady Akademii Nauk SSSR', 'Kristallografiya', 'Physics and Chemistry of Minerals', 'Neues Jahrbuch fur Mineralogie, Monatshefte', 'Mineralogical Journal',
    'Tschermaks Mineralogische und Petrographische Mitteilungen', 'Crystallography Reports', 'Minerals', 'Clays and Clay Minerals', 'Journal of Geosciences', 'Naturwissenschaften', 'Science', 'Monatshefte fur Chemie',
    'Mineralogy and Petrology', 'Neues Jahrbuch fur Mineralogie, Abhandlungen', 'Neues Jahrbuch fur Mineralogie-Monatshefte', 'Bulletin de Mineralogie',
    'Bulletin de la Societe Francaise de Mineralogie et de Cristallographie', 'Journal of Mineralogical and Petrological Sciences', 'Contributions to Mineralogy and Petrology', 'Rendiconti della Societa Italiana di Mineralogia e Petrologia',
    'Soviet Physics Crystallography', 'Soviet Physics Doklady', 'Arkiv for Mineralogi och Geologi', 'Powder Diffraction', 'Zeolites', 'Doklady Earth Sciences', 'Geology of Ore Deposits', 'Zapiski Vserossijskogo Mineralogicheskogo Obshchestva',
    'Schweizerische Mineralogische und Petrographische Mitteilungen', 'Journal of Solid State Chemistry', 'Materials Research Bulletin', 'Periodico di Mineralogia']

def ask(params, tries=6):
    for i in range(tries):
        try: r = requests.get(URL, params=params, headers=AGENT, timeout=90); r.raise_for_status(); return r.content
        except Exception: time.sleep(1 + i)

def rows(path):
    s = open(path, encoding='utf-8', errors='replace').read()
    try: return json.loads(s)
    except Exception: return json.loads(s[:s.rfind('},{')] + '}]')  # a long answer can be cut short: keep the whole records

def num(v):
    try: return float(re.sub(r'\(.*', '', str(v)))
    except ValueError: return None

def index():
    os.makedirs(OUT, exist_ok=True)
    def one(q):
        c = ask({'journal': q, 'format': 'json'})
        if c: open(f'{OUT}/{q}.json', 'wb').write(c)
        return q, len(c or b'')
    with ThreadPoolExecutor(4) as p: print(dict(p.map(one, [q for q in JOURNALS if not os.path.exists(f'{OUT}/{q}.json')])))

def entries():
    seen, out = set(), []
    for f in sorted(glob.glob(OUT + '/*.json')):
        for x in rows(f):
            c = [num(x[k]) for k in ('a', 'b', 'c', 'alpha', 'beta', 'gamma')]; T, P = num(x['celltemp']), num(x['cellpressure'])
            if x['file'] in seen or None in c or 'coordinates' not in (x['flags'] or '') or x['status'] in ('retracted', 'errors') or x['duplicateof']: continue
            if T is not None and not 270 <= T <= 310 or P is not None and P > 1000: continue  # room conditions only
            seen.add(x['file']); out.append(dict(file=x['file'], name=tidy(x['mineral']), cell=c, year=int(x['year'] or 0), sg=int(x['sgNumber'] or 0), comp={e: float(n or 1) for e, n in re.findall(r'([A-Z][a-z]?)([\d.]*)', x['formula'] or '')}))
    return out

def tidy(n):
    n = re.sub(r'\s*\((synthetic|deuterated).*\)', '', n or '').strip(); n = re.sub(r'^(\d+[A-Z]+\d*) (\w+)$', r'\2-\1', n); n = re.sub(r'\s*\((Diadochite|Al-rich)\)$| -(?= )', '', n)
    if re.search(r'\d+ [CK]\b|\d \w+ spinel|^Natural |^Chromian |bearing |dimorph|^Barium iron|exchanged|micas|\?|-rich |bismuthian|synthetic|modified|,|GPa|pressure|crystal data|subgroup|\([^)]*$|^Maya blue|^(Oxygen|Nitrogen|Argon|Helium|Neon|Krypton|Xenon|Hydrogen)$', n, re.I): return ''
    return re.sub(r'^Monoclinic cry', 'Cry', n[:1].upper() + n[1:])

def same(a, b): return abs(a.volume / b.volume - 1) < .09 and a.find_mapping(b, ltol=.03, atol=3) is not None

def primitive(p):  # the reduced cell, from the pure translations among the symmetry operations
    import numpy as np
    L = Lattice.from_parameters(*p['cell']); v = [np.eye(3)[i] for i in range(3)]
    for o in OPS[p['o']]:
        t = [q.replace(' ', '') for q in o.split(',')]
        if all(re.fullmatch(rf'\+?{a}([+-][\d./]+)?|([\d./]+)\+{a}', q.lower()) for a, q in zip('xyz', t)): v.append(np.array([eval(re.sub('[xyz]', '0', q.lower())) % 1 for q in t]))
    best = None
    for i in range(len(v)):
        for j in range(i):
            for k in range(j):
                m = np.array([v[i], v[j], v[k]]); d = abs(np.linalg.det(m))
                if d > 1e-3 and (best is None or d < best[0] - 1e-6): best = d, m
    return Lattice(best[1] @ L.matrix)

def init(ops, lib, groups):
    global OPS, LIB, GROUPS; OPS, GROUPS = ops, groups; LIB = [(set(p['a'][0::5]) - {'H'}, Lattice.from_parameters(*p['cell']), primitive(p)) for p in lib]

def one(n):
    out = []; g = sorted(GROUPS[n], key=lambda o: (len(o['comp']), sum(abs(v - round(v)) > .01 for v in o['comp'].values()), -o['year']))  # the cleanest composition first, then the newest
    if len(g) > 3:  # leave out records whose elements do not fit the others of this name
        k = Counter(e for o in g for e in o['comp']); g = [o for o in g if all(e in o['comp'] for e in k if e != 'H' and k[e] >= .9 * len(g)) and all(k[e] >= .2 * len(g) for e, v in o['comp'].items() if v > .1 * sum(o['comp'].values()))]
    for o in g:
        A = Lattice.from_parameters(*o['cell']); E = set(o['comp']) - {'H'}
        if any(same(A, Lattice.from_parameters(*q['cell'])) for q in out): continue
        out.append(dict(o, have=any((e == E or e <= E and len(E - e) == 1 and len(e) > 1) and (same(A, c) or same(A, r)) for e, c, r in LIB)))
        if len(out) == 3: break
    return [dict(file=o['file'], name='' if re.search(r'[A-Z][a-z]?\d|[\[(].*\d', n) and not re.search(r'[a-z]{4}', n) else n, n=len(g), comp=o['comp']) for o in out if not o['have']]

def pick():
    f = APP + '/minerals_bad.json'; bad = set(json.load(open(f))) if os.path.exists(f) else set()  # refused by an earlier run
    lib = json.load(open(APP + '/library_base.json')); groups = {}  # the library without these minerals, from build.js
    for o in entries():
        if o['name'] and 'D' not in o['comp'] and o['file'] not in bad: groups.setdefault(o['name'], []).append(o)
    with Pool(4, init, (lib['ops'], lib['phases'], groups)) as p: P = [x for v in p.map(one, list(groups), chunksize=20) for x in v]
    have = {x['file'] for x in P}; P += [x for x in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/minerals_extra.json')) if x['file'] not in have | bad]
    json.dump(names(lib['phases'], groups), open(APP + '/minerals_names.json', 'w'))
    json.dump(P, open(APP + '/minerals_pick.json', 'w')); print(len(groups), 'named minerals,', len(P), 'structures to add')

def names(lib, groups):  # mineral names for library compounds without one: same formula, space group and cell volume
    share = lambda c: {e: v / sum(c.values()) for e, v in c.items()}; by, out = {}, {}
    for n, g in groups.items():
        if re.search(r'[\d ]|^(Chlorite|Mica|Pyroxene|Feldspar|Olivine)$', n): continue
        for o in g: by.setdefault((o['sg'], ''.join(sorted(o['comp']))), []).append((n, share(o['comp']), Lattice.from_parameters(*o['cell']).volume))
    for p in lib:
        if p.get('label'): continue
        c = Composition(p['f']).get_el_amt_dict(); f = share(c); v = Lattice.from_parameters(*p['cell']).volume
        k = Counter(n for n, s, w in by.get((p['sg'], ''.join(sorted(c))), []) if abs(w / v - 1) < .06 and all(abs(s[e] - f[e]) < .004 for e in f))
        if k: out[p['id']] = k.most_common(1)[0][0]
    return out

def get():
    want = [x['file'] for x in json.load(open(APP + '/minerals_pick.json')) if not os.path.exists(f"{APP}/cif/{x['file']}.cif")]
    def run(k):  # COD is slow to open a connection, and fast on one that stays open
        s = requests.Session()
        for i in want[k::3]:
            for _ in range(12):
                try: r = s.get(f'https://www.crystallography.net/cod/{i}.cif', headers=AGENT, timeout=25); r.raise_for_status(); open(f'{APP}/cif/{i}.cif', 'wb').write(r.content); break
                except Exception: s.close(); s = requests.Session(); time.sleep(.3)
    with ThreadPoolExecutor(3) as p: list(p.map(run, range(3)))
    print('still missing', [i for i in want if not os.path.exists(f'{APP}/cif/{i}.cif')])

if __name__ == '__main__': {'index': index, 'pick': pick, 'get': get}[sys.argv[1]]()
