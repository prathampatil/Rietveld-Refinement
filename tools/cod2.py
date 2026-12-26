"""Look up measured unit cells in the Crystallography Open Database, by formula. Resumable, three requests at a time."""
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import requests

P='/tmp/app/cod.json'; done=json.load(open(P)) if os.path.exists(P) else {}
mp=json.load(open('/tmp/app/mp2.json'))
def hill(f):
    from pymatgen.core import Composition
    c=Composition(f).get_integer_formula_and_factor()[0]; c=Composition(c); d={e.symbol:int(round(a)) for e,a in c.items()}
    k=sorted(d)
    if 'C' in d: k=['C']+(['H'] if 'H' in d else [])+[x for x in k if x not in('C','H')]
    return ' '.join(x+(str(d[x]) if d[x]!=1 else '') for x in k)
K=['file','a','b','c','alpha','beta','gamma','sgNumber','celltemp','cellpressure','year','mineral','flags','duplicateof','status']
s=requests.Session(); s.headers['User-Agent']='phase-library-builder/1.0'
def get(f):
    for i in range(4):
        try:
            r=s.get('https://www.crystallography.net/cod/result',params={'formula':hill(f),'format':'json'},timeout=25); r.raise_for_status()
            return f,[{k:x.get(k) for k in K} for x in r.json()]
        except Exception: time.sleep(1+i*2)
    return f,None
todo=[f for f in dict.fromkeys(o['f'] for o in mp[:int(sys.argv[1])]) if f not in done]
todo=[f for f in json.load(open('/tmp/app/tools/extras.json')) if f not in done]+todo
t=time.time()
with ThreadPoolExecutor(6) as p:
    for i,(f,r) in enumerate(p.map(get,todo)):
        if r is not None: done[f]=r
        if i%50==0: json.dump(done,open(P+'.t','w')); os.replace(P+'.t',P); print(i,len(todo),round(time.time()-t),flush=True)
json.dump(done,open(P+'.t','w')); os.replace(P+'.t',P); print('end',len(done))
