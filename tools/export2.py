"""Turn the selected Materials Project structures into conventional cells: cell, space group, atoms."""
import json
import warnings
from multiprocessing import Pool

import pandas as pd
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

warnings.filterwarnings('ignore')
sel=pd.read_pickle('/tmp/app/sel.new.pkl').set_index('material_id')
def conv(r):
    from pymatgen.core import Structure
    from pymatgen.symmetry.analyzer import SpacegroupAnalyzer as S
    s=r['structure']
    try:
        st=Structure(s['lattice']['matrix'],[x['species'][0]['element'] for x in s['sites']],[x['abc'] for x in s['sites']])
        for tol in (0.1,0.05,0.01):
            a=S(st,tol)
            if a.get_space_group_number()==sel.loc[r['material_id'],'sg']: break
        c=a.get_conventional_standard_structure(international_monoclinic=True)
        at={}
        for x in c: at.setdefault(x.specie.symbol,[]).append([round(float(q)%1,4) for q in x.frac_coords])
        return dict(id=r['material_id'],f=sel.loc[r['material_id'],'formula_pretty'],sg=a.get_space_group_number(),sym=a.get_space_group_symbol(),sys=a.get_lattice_type(),
            cell=[round(float(v),5) for v in (*c.lattice.abc,*c.lattice.angles)],n=int(sel.loc[r['material_id'],'n']),eh=round(float(sel.loc[r['material_id'],'energy_above_hull']),4),atoms=at)
    except Exception as e: return dict(id=r['material_id'],err=str(e)[:80])
def rows():
    f=pq.ParquetFile('/tmp/s.parquet')
    for g in range(f.num_row_groups):
        ids=f.read_row_group(g,columns=['material_id'])['material_id']
        m=pc.is_in(ids,pa.array(list(sel.index),ids.type))
        if pc.sum(m).as_py(): yield from f.read_row_group(g,columns=['material_id','structure']).filter(m).to_pylist()
if __name__=='__main__':
    with Pool(4) as p: out=p.map(conv,rows(),chunksize=20)
    bad=[o for o in out if 'err' in o]; out=[o for o in out if 'err' not in o]
    out.sort(key=lambda o:-o['n']); json.dump(out,open('/tmp/app/mp2.json','w'))
    print(len(out),'bad',len(bad),bad[:2])
    print(sum(sum(map(len,o['atoms'].values())) for o in out))
    print([ (o['f'],o['sym'],o['cell']) for o in out if o['f'] in('Fe3O4','Fe2O3','FeO')][:4])
