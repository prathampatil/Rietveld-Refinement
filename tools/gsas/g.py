"""GSAS-II as an independent referee. sim: patterns with known weights for the app to solve. fit: the real scans."""
import glob
import json
import os
import re
import shutil
import sys

import numpy as np
from GSASII import GSASIIscriptable as G

C={'In2O3':1538147,'La(OH)3':4031381,'TiO2':7206075,'NiO':4320499,'Bi2O3':1526458,'V2O5':4124511,'ZrO2':2108450,'MnCO3':1548822,'Li2CO3':9009641,'ZnO':2300450}
D='/home/user/cedergrouphub/dara/dataset/precursor_mixture/'
U=.5/(8*np.pi**2)
def phases(p,names,h):
    out=[]
    for n in names:
        t=open(f'/tmp/app/cif/{C[n]}.cif',encoding='latin1').read();t=re.sub(r'(?m)^(\S+\s+[A-Z][a-z]?)(\d?[+-]\d?|\d[+-])(\s)',r'\1\3',t);cf=f'/tmp/w/cifn_{C[n]}_{sys.argv[1]}{sys.argv[2]}.cif';open(cf,'w').write(t)
        ph=p.add_phase(cf,phasename=re.sub(r'\W','',n),histograms=[h],fmthint='CIF')
        for a in ph.atoms(): a.data[a.cia]='I'; a.data[a.cia+1]=U
        out.append(ph)
    return out
def mass(ph): return ph.data['General']['Mass']
mode,job=sys.argv[1],int(sys.argv[2])
wd=f'/tmp/w/{mode}{job}';shutil.rmtree(wd,ignore_errors=True);os.makedirs(wd);os.chdir(wd)
rng=np.random.default_rng(job)
if mode=='sim':
    mixes=[(('NiO','Bi2O3'),(60,40)),(('V2O5','NiO'),(40,60)),(('ZrO2','La(OH)3','ZnO'),(20,30,50)),(('Li2CO3','In2O3'),(70,30)),(('TiO2','MnCO3','V2O5'),(10,30,60)),(('Bi2O3','Li2CO3','TiO2'),(10,60,30))]
    names,w=mixes[job];p=G.G2Project(newgpx='s.gpx')
    h=p.add_simulated_powder_histogram('s','/tmp/w/cu.instprm',10,100,Tstep=.02,phases=[]);P=phases(p,names,h)
    for ph,x in zip(P,w): ph.getHAPvalues(h).__setitem__('Scale',[x/mass(ph)*10,False]); ph.getHAPvalues(h)['Size'][1][0]=.15
    h.set_refinements({'Background':{'type':'chebyschev-1','no. coeffs':3,'coeffs':[0.,0.,0.],'refine':False}})
    h.SampleParameters['Scale']=[1.,False]
    p.data['Controls']['data']['max cyc']=0;p.do_refinements([{}])
    x=h.getdata('X');y=np.array(h.getdata('Ycalc'));y=y/y.max()*20000+300+200*np.exp(-(x-10)/25)
    np.savetxt(f'/tmp/w/sim{job}.xy',np.c_[x,rng.poisson(y)],fmt=['%.4f','%d'])
    json.dump({'f':names,'w':w,'mass':[mass(q) for q in P]},open(f'/tmp/w/sim{job}.json','w'))
else:
    f=sorted(glob.glob(D+'*8min*'))[job];t=open(f,encoding='utf-8-sig').read()
    c=np.array(re.search(r'<(?:intensities|counts)[^>]*>([^<]+)<',t)[1].split(),float);pos=re.search(r'<positions axis="2Theta"[\s\S]*?</positions>',t)[0]
    a,b=[float(re.search(f'<{k}Position>([^<]+)',pos)[1]) for k in('start','end')]
    x=np.linspace(a,b,len(c));k=(x>=10.5)&(x<=99.5)
    np.savetxt('d.xye',np.c_[x[k],c[k],np.sqrt(np.maximum(c[k],1))],fmt='%.5f')
    ws=[s.rsplit('_',1) for s in os.path.basename(f).split('--')[0].split('-')];names=[s[0] for s in ws]
    p=G.G2Project(newgpx='f.gpx');h=p.add_powder_histogram('d.xye','/tmp/w/cu.instprm',fmthint='xye');P=phases(p,names,h)
    app=next(r for r in json.load(open('/tmp/w/base_8min.json')) if r['f']==os.path.basename(f))
    for ph,q in zip(P,app['ph']): ph.data['General']['Cell'][1:7]=q['cell'];ph.data['General']['Cell'][7]=float(np.linalg.det(np.array([[1]]))) if 0 else ph.data['General']['Cell'][7]
    from GSASII import GSASIIlattice as L
    for ph in P: ph.data['General']['Cell'][7]=L.calc_V(L.cell2A(ph.data['General']['Cell'][1:7]))
    p.data['Controls']['data']['max cyc']=8
    res={'f':os.path.basename(f)}
    def step(tag,d=None,hap=None,cell=False,adp=False):
        if d: h.set_refinements(d)
        for ph in P:
            if hap: ph.set_HAP_refinements(hap,histograms=[h])
            if cell: ph.set_refinements({'Cell':True})
            if adp: ph.set_refinements({'Atoms':{'all':'U'}})
        p.refine();res[tag]={'rwp':h.get_wR(),'wt':[100*v[0] for v in (h.ComputeMassFracs()[q.name] for q in P)]}
    # one phase keeps Scale=1, the histogram scale carries the total
    for ph in P: ph.set_HAP_refinements({'Scale':True},histograms=[h])
    P[0].set_HAP_refinements({'Scale':False},histograms=[h])
    step('s0',{'Background':{'type':'chebyschev-1','no. coeffs':10,'refine':True},'Sample Parameters':['Scale']})
    h.set_refinements({'Sample Parameters':['Scale','Shift']});step('s1')
    step('s2',hap={'Size':{'type':'isotropic','refine':True}},cell=True)
    step('fixedB',hap={'Mustrain':{'type':'isotropic','refine':True}})
    for _ in range(3):
        o=res['fixedB']['rwp'];step('fixedB')
        if o-res['fixedB']['rwp']<.02*o: break
    json.dump(res,open(f'/tmp/w/gfit{job}.json','w'))
