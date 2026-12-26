# Structures that COD has several times (or as a named mineral) but that no library phase covers. Downloads one or two CIFs for each.
import concurrent.futures as F
import json
import math
import os
import subprocess
import sys

c=json.load(open('/tmp/app/cod.json'));L=json.load(open('/tmp/app/library.json'))['phases'];have={}
def vol(a,b,g,al,be,ga):
    x,y,z=[math.cos(math.radians(v)) for v in(al,be,ga)];return a*b*g*math.sqrt(max(0,1-x*x-y*y-z*z+2*x*y*z))
for p in L:have.setdefault(p['f'],[]).append((p['sg'],vol(*p['cell'])))
out={}
for f,es in c.items():
    g={}
    for e in es:
        try:s=int(e['sgNumber']);cell=[float(e[k]) for k in('a','b','c','alpha','beta','gamma')]
        except Exception:continue
        if e['cellpressure'] and float(e['cellpressure'] or 0)>200:continue
        if e['celltemp'] and not 250<float(e['celltemp'])<320:continue
        if s<3 or 'coordinates' not in(e['flags'] or '') or e.get('duplicateof'):continue
        g.setdefault(s,[]).append((vol(*cell),e,cell))
    for s,q in g.items():
        q.sort(key=lambda t:t[0]);i=0
        while i<len(q):
            k=[t for t in q if abs(t[0]/q[i][0]-1)<.03 and t[0]>=q[i][0]];i+=len(k)
            if any(h==s and min(abs(t[0]*m/v-1) for t in k for m in(1,2,3,.5,1/3))<.22 for h,v in have.get(f,[])):continue
            if len(k)<2 and not(k[0][1]['mineral']) :continue
            if len(k)<2 and (k[0][1]['year'] or '0')<'1950':continue
            k.sort(key=lambda t:-int(t[1]['year'] or 0));out[f'x|{f}|{s}|{round(k[0][0])}']=[dict(file=t[1]['file'],sg=s,V=t[0],cell=t[2],y=t[1]['year'],k=len(k),m=t[1]['mineral']) for t in k[:3]]
print(len(out));json.dump(out,open('/tmp/app/gaps.json','w'))
if len(sys.argv)>1:
    ids=[t['file'] for v in out.values() for t in v[:1]];ids=[i for i in ids if not os.path.exists(f'/tmp/app/cif/{i}.cif')]
    def get(i):
        p=f'/tmp/app/cif/{i}.cif';subprocess.run(['curl','-sf','--retry','4','--retry-all-errors','-m','20','--connect-timeout','8','-o',p,f'https://www.crystallography.net/cod/{i}.cif'])
    with F.ThreadPoolExecutor(12) as x:list(x.map(get,ids))
    print('got',sum(os.path.exists(f'/tmp/app/cif/{i}.cif') for i in ids),'of',len(ids))
