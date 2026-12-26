import json
import sys

import numpy as np

app={r['f']:r for r in json.load(open(sys.argv[1] if len(sys.argv)>1 else 'base_8min.json'))};A=[];Gt=[];Ag=[]
for j in range(20):
    g=json.load(open(f'gfit{j}.json'));r=app[g['f']];w=g['fixedB']
    t=[p['true'] for p in r['ph']];a=[p['wt'] for p in r['ph']]
    A+=list(np.abs(np.subtract(a,t)));Gt+=list(np.abs(np.subtract(w['wt'],t)));Ag+=list(np.subtract(a,w['wt']))
    print(g['f'][:44].ljust(45),'Rwp {:.1f}/{:.1f}'.format(r['rwp'],w['rwp']),' '.join('{} {:.0f} app {:.1f} gsas {:.1f} md{:.2f};'.format(p['f'],p['true'],p['wt'],x,p['md']) for p,x in zip(r['ph'],w['wt'])))
print('mean err app',np.mean(A),'gsas',np.mean(Gt),'app-gsas',np.mean(np.abs(Ag)),np.max(np.abs(Ag)))
