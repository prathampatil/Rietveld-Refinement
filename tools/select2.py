"""Second selection: stable, observed oxides and salts of common elements that the citation-ranked list left out."""
import pandas as pd

s=pd.read_pickle('/tmp/app/sel2.pkl'); RARE=set('Tc Pm Ac Th Pa U Np Pu Am Cm Bk Cf Xe Kr Tl Os Ir Re Rh Ru Pt Pd Hg Be Cs Rb Ho Er Tm Yb Lu Tb Dy Eu Sc Au Te Se As I Br Pr Sm Gd Nd In Ga Ta Hf Cd Ge Sb Ag'.split())
sz=pd.read_pickle('/tmp/app/sz.pkl'); s['nsites']=s.material_id.map(sz)
e=s.elements.map(set); k=e.map(len); r=e.map(lambda x:len(x&RARE)); O=e.map(lambda x:'O' in x); Eh=s.energy_above_hull
q=s[(s.nsites<=64)&((O&(r==0)&(k<=3)&(Eh<.075))|(O&(r==1)&(k<=3)&(Eh<.02))|(O&(r==0)&(k==4)&(Eh<.01)&(s.nsites<=40)&(s.n>=1))|(~O&(r==0)&(Eh<.02)))]
print(len(q),q.nsites.sum(),(O&(r==0)&(k<=3)).sum()); q.to_pickle('/tmp/app/sel.new.pkl')
