"""Choose one measured structure per phase from COD and download its CIF. Resumable."""
import json
import math
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import requests

mp=json.load(open('/tmp/app/mp2.json'));cod=json.load(open('/tmp/app/cod.json'));ex=json.load(open('/tmp/app/tools/extras.json'))
os.makedirs('/tmp/app/cif',exist_ok=True)
def num(v):
    try: return float(re.sub(r'\(.*','',str(v)))
    except ValueError: return None
def vol(c):
    a,b,d=c[:3];x,y,z=[math.cos(math.radians(q)) for q in c[3:]]
    return a*b*d*math.sqrt(max(1e-9,1-x*x-y*y-z*z+2*x*y*z))
def good(f):
    o=[]
    for r in cod.get(f) or []:
        v=[num(r[k]) for k in('a','b','c','alpha','beta','gamma')]
        if None in v or not r['sgNumber']: continue
        if 'coordinates' not in (r['flags'] or '') or r['status'] in('retracted','errors') or r['duplicateof']: continue
        T=num(r['celltemp']);P=num(r['cellpressure'])
        if (T is not None and not 270<=T<=310) or (P is not None and P>1000): continue
        sg=int(r['sgNumber'])
        if 143<=sg<=167 and abs(v[5]-120)>1: continue
        o.append(dict(file=r['file'],sg=sg,V=vol(v),cell=v,y=int(r['year'] or 0)))
    return o
KS=(1/4,1/3,1/2,1,2,3,4)
def pick(g,V0):
    """entries whose volume sits in the busiest 0.6% window; compressed samples in pressure series fall outside it"""
    if V0:
        h=[]
        for x in g:
            k=min(KS,key=lambda k:abs(math.log(x['V']/V0/k)))
            q=x['V']/V0/k
            if .84<q<1.1: h.append((q,x))
    else: h=[(x['V'],x) for x in g]
    if not h: return []
    top=sorted(p for p,_ in h)[-1-len(h)//12]
    def dens(q): return sum(math.exp(-((p/q-1)/.006)**2) for p,_ in h)*max(.05,1+10*(q/top-1))
    m=max((dens(q),q) for q,_ in h)[1]
    return [x for q,x in sorted(h,key=lambda t:(abs(t[0]/m-1)> .004,abs(t[0]/m-1)//.001,-t[1]['y']))][:3]
if __name__=='__main__':
    want={}
    for o in mp[:int(sys.argv[1])]:
        p=pick([x for x in good(o['f']) if x['sg']==o['sg']],vol(o['cell']))
        if p: want[o['id']]=p
    have={(o['f'],o['sg']) for o in mp}
    for f in []:
        by={}
        for x in good(f): by.setdefault(x['sg'],[]).append(x)
        for sg,g in by.items():
            if (f,sg) not in have:
                p=pick(g,None)
                if p: want[f'x|{f}|{sg}']=[dict(x,k=len(g)) for x in p]
    json.dump(want,open('/tmp/app/pick2.json','w'))
    files=[x['file'] for p in want.values() for x in p[:1]]; files=[f for f in dict.fromkeys(files) if not os.path.exists(f'/tmp/app/cif/{f}.cif')]
    s=requests.Session(); s.headers['User-Agent']='phase-library-builder/1.0'
    def get(f):
        for i in range(4):
            try:
                r=s.get(f'https://www.crystallography.net/cod/{f}.cif',timeout=25); r.raise_for_status(); open(f'/tmp/app/cif/{f}.cif','wb').write(r.content); return 1
            except Exception: time.sleep(1+i*2)
        return 0
    t=time.time()
    with ThreadPoolExecutor(8) as p: print('phases',len(want),'files',len(files),'ok',sum(p.map(get,files)),round(time.time()-t))
