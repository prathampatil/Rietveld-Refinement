"""X-ray form factors (IT92, neutral atoms), dispersion corrections and masses for the app."""
import json

import gemmi

L={'Cu':8047.8,'Co':6930.3,'Mo':17479.3,'Cr':5414.7,'Fe':6403.8,'Ag':22162.9}
o={}
for z in range(1,99):
    e=gemmi.Element(z)
    try: c=e.it92
    except Exception: continue
    if c is None: continue
    o[e.name]={'z':z,'m':round(e.weight,3),'c':[round(v,4) for v in (*c.a,*c.b,c.c)],'d':{k:[round(v,3) for v in (gemmi.cromer_liberman(z=z,energy=E) if z>2 else (0,0))] for k,E in L.items()}}
json.dump(o,open('/tmp/app/sf.json','w'),separators=(',',':')); print(len(o),o['Fe'])
