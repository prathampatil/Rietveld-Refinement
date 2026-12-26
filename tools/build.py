"""Merge Materials Project atoms with measured COD cells into the app's phase library."""
import json
import re
import statistics as st
import sys

mp=json.load(open('/tmp/app/mp.json')); cod=json.load(open('/tmp/app/cod.json')); N=int(sys.argv[1])
names=json.load(open('/tmp/app/tools/names.json'))
def num(v):
    try: return float(re.sub(r'\(.*','',str(v)))
    except ValueError: return None
def match(o):
    c=o['cell'];g=[]
    for r in cod.get(o['f'],[]):
        try: v=[num(r[k]) for k in('a','b','c','alpha','beta','gamma')]; sg=int(r['sgNumber'] or 0)
        except Exception: continue
        if None in v or sg!=o['sg'] or r['status'] in('retracted','errors') or 'theor' in (r['flags'] or ''): continue
        T=num(r['celltemp']);P=num(r['cellpressure'])
        if T is not None and not 270<=T<=310: continue
        if P is not None and P>1000: continue
        if any(abs(a/b-1)>.045 for a,b in zip(v[:3],c[:3])) or any(abs(a-b)>2.5 for a,b in zip(v[3:],c[3:])): continue
        g.append((v,r['file']))
    if not g: return None
    m=[st.median(x[0][i] for x in g) for i in range(6)]
    best=min(g,key=lambda x:sum(abs(a/b-1) for a,b in zip(x[0],m)))
    return best[0],best[1],len(g)
out=[];seen=set()
fe=[o for o in mp if set(o['atoms'])<={'Fe','O'}]
for o in mp[:N]+fe:
    if o['id'] in seen: continue
    seen.add(o['id']); h=match(o); e=dict(id=o['id'],f=o['f'],sg=o['sg'],sym=o['sym'],cell=[round(x,4) for x in o['cell']],n=o['n'],eh=o['eh'],atoms={k:[x for q in v for x in q] for k,v in o['atoms'].items()},mp=o['id'])
    if h: e['cell']=[round(x,5) for x in h[0]]; e['cod']=h[1]
    k=f"{o['f']}|{o['sg']}"
    if k in names: e['label']=names[k]
    out.append(e)
json.dump(out,open('/tmp/app/lib.json','w'),separators=(',',':'))
print(len(out),'measured cell',sum('cod' in o for o in out),'named',sum('label' in o for o in out))
print([(o['f'],o['sym'],o['cell'][:3],o.get('cod')) for o in out if o['f'] in('Fe3O4','Fe2O3','FeO','ZnO','TiO2')][:9])
