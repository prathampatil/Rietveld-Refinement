"""Pick the most-studied observed phases from the Materials Project bulk file and write conventional cells."""
import pyarrow.parquet as pq, pickle
from multiprocessing import Pool
F='/tmp/s.parquet'
GAS={'H','He','N','O','F','Ne','Cl','Ar','Kr','Xe','Br'}
def rec(m): return sum(len(v) for k,v in (m or []) if 'icsd' in k and v is not None)
d=pq.read_table(F,columns=['theoretical','deprecated','database_IDs','elements','nsites','formula_pretty','symmetry','energy_above_hull','material_id']).to_pandas()
d['n']=d.database_IDs.map(rec); d['sg']=d.symmetry.map(lambda s:s['number'])
o=d[(~d.theoretical)&(~d.deprecated.fillna(False))].copy()
els=o.elements.map(set)
bad=els.map(lambda e: e<=GAS or ('C' in e and 'H' in e) or 'D' in e)
o=o[~bad&(o.nsites<=120)]
o=o[(o.energy_above_hull<0.15)|(o.n>=8)]
o=o.sort_values('n',ascending=False).drop_duplicates(['formula_pretty','sg'])
top=o.head(5000)
# everything in common simple oxide systems used for the first tests
fe=o[o.elements.map(lambda e:set(e)<={'Fe','O'})]
import pandas as pd
sel=pd.concat([top,fe]).drop_duplicates('material_id')
print(len(o),len(top),top.n.min(),o.head(2000).n.min(),len(sel))
sel[['material_id','formula_pretty','sg','n','energy_above_hull','elements']].to_pickle('/tmp/app/sel.pkl')
