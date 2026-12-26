"""Prepares the test on RRUFF minerals for rruff.js: python3 -I rruff.py <folder with XY_Processed> <folder with DIF> <data/library.js> <out.json>

Keeps plain measured Cu powder scans that state a cell, a chemistry and a space group, and lists for each the library
structures that count as right: no element the mineral lacks, and the same lattice (lengths within 3%, angles within 3 degrees,
volume within 9%), in the setting given or after reduction. The files are RRUFF's and are not in this repository."""
import glob
import json
import re
import sys
import warnings

warnings.filterwarnings('ignore')
from collections import Counter
from multiprocessing import Pool

import numpy as np
from pymatgen.core import Lattice

EL = set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Th U'.split())
PRIM = {'P': np.eye(3), 'I': np.array([[-.5, .5, .5], [.5, -.5, .5], [.5, .5, -.5]]), 'F': np.array([[0, .5, .5], [.5, 0, .5], [.5, .5, 0]]), 'A': np.array([[1, 0, 0], [0, .5, .5], [0, -.5, .5]]),
        'B': np.array([[.5, 0, .5], [0, 1, 0], [-.5, 0, .5]]), 'C': np.array([[.5, .5, 0], [-.5, .5, 0], [0, 0, 1]]), 'R': np.array([[2/3, 1/3, 1/3], [-1/3, 1/3, 1/3], [-1/3, -2/3, 1/3]])}

def reduced(a):
    cell, sym = a; L = Lattice.from_parameters(*cell); c = (sym or 'P')[0]
    if c == 'R' and abs(cell[5] - 120) > 1: c = 'P'
    n = Lattice(PRIM.get(c, PRIM['P']) @ L.matrix).get_niggli_reduced_lattice(); return [round(v, 4) for v in (*n.abc, *n.angles)]

def matches(t):
    els = set(t['els']); A = Lattice.from_parameters(*t['cell']); B = Lattice.from_parameters(*t['red'])
    return [i for i, e, c, r in LIB if e <= els and any(abs(x.volume / y.volume - 1) < .09 and x.find_mapping(y, ltol=.03, atol=3) is not None for x, y in ((c, A), (r, B)))]

def prepare(lat):
    global LIB; LIB = lat

if __name__ == '__main__':
    xy, dif, library, out = sys.argv[1:]
    s = open(library).read(); lib = json.loads(s[s.index('phases: [') + 8:s.rindex('}')]); sg = {}; keep = []; skip = Counter()
    for f in glob.glob(dif + '/*'):
        i = re.search(r'(R\d{6})', f); m = re.search(r'SPACE GROUP:\s*(\S+)', open(f, encoding='latin-1').read())
        if i and m: sg.setdefault(i[1], m[1])
    for f in sorted(glob.glob(xy + '/*')):
        h = dict(re.findall(r'^##([^=\n]+)=(.*)$', open(f, encoding='latin-1').read(), re.M)); rid = h['RRUFFID'].strip(); chem = h.get('IDEAL CHEMISTRY', '')
        c = re.search(r'a:\s*([\d.]+)\S*\s*b:\s*([\d.]+)\S*\s*c:\s*([\d.]+)\S*\s*alpha:\s*([\d.]+)\S*\s*beta:\s*([\d.]+)\S*\s*gamma:\s*([\d.]+)', h.get('CELL PARAMETERS', ''))
        els = sorted({e for e in re.findall(r'[A-Z][a-z]?', re.sub(r'\[box\]|\^[^^]*\^|_[^_]*_', ' ', chem)) if e in EL})
        why = 'not a plain measured Cu powder scan' if h.get('DIFFRACTION SAMPLE DESCRIPTION', '').strip() not in ('Powder', 'Powder, cell parameters are from single crystal') else 'no cell' if not c else 'no chemistry' if not els else 'no space group' if rid not in sg else ''
        if why: skip[why] += 1
        else: keep.append(dict(f=f, name=h['NAMES'].strip(), id=rid, els=els, chem=chem, cell=[float(v) for v in c.groups()], sg=sg[rid]))
    with Pool(4) as p:
        A = p.map(reduced, [(o['cell'], o['sg']) for o in keep], chunksize=50); B = p.map(reduced, [(q['cell'], q.get('sym')) for q in lib], chunksize=200)
    for o, a in zip(keep, A): o['red'] = a
    lat = [(q['id'], set(q['a'][0::5]), Lattice.from_parameters(*q['cell']), Lattice.from_parameters(*b)) for q, b in zip(lib, B)]
    with Pool(4, prepare, (lat,)) as p: M = p.map(matches, keep, chunksize=20)
    for o, m in zip(keep, M): o['match'] = m
    json.dump(keep, open(out, 'w')); print(len(keep), 'scans of', len({o['name'] for o in keep}), 'minerals,', sum(bool(m) for m in M), 'with their structure in the library. Left out:', dict(skip))
