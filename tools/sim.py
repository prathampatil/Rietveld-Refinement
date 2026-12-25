"""Iron oxide test pattern made with pymatgen, not with the app's own engine: intensities, doublet, background and counting noise."""
import numpy as np,sys
from pymatgen.core import Structure,Lattice
from pymatgen.analysis.diffraction.xrd import XRDCalculator
mag=Structure.from_spacegroup('Fd-3m',Lattice.cubic(8.3960),['Fe','Fe','O'],[[0]*3,[.625]*3,[.3799]*3])
hem=Structure.from_spacegroup('R-3c',Lattice.hexagonal(5.0356,13.7489),['Fe','O'],[[0,0,.35530],[.3059,0,.25]])
wus=Structure.from_spacegroup('Fm-3m',Lattice.cubic(4.3070),['Fe','O'],[[0]*3,[.5]*3])
def make(w,seed,path,nz=1,disp=0.03):
    x=np.arange(15,90.001,.02);y=np.zeros_like(x);rng=np.random.default_rng(seed)
    for s,f,fw in zip((mag,hem,wus),w,(.16,.13,.22)):
        if not f: continue
        M=s.composition.weight;V=s.volume
        for lam,k in((1.540593,2/3),(1.544427,1/3)):
            p=XRDCalculator(lam,debye_waller_factors={'Fe':.4,'O':.5}).get_pattern(s,scaled=False,two_theta_range=(10,95))
            for t,i in zip(p.x,p.y):
                c=t+disp*np.cos(np.radians(t/2));g=fw/np.cos(np.radians(t/2));d=x-c
                y+=k*i*f/(M*V)*(.5*2/np.pi/g/(1+4*(d/g)**2)+.5*2*np.sqrt(np.log(2)/np.pi)/g*np.exp(-4*np.log(2)*(d/g)**2))
    y*=6000/y.max(); b=420*np.exp(-(x-15)/30)+160
    np.savetxt(path,np.c_[x,rng.poisson((y+b)*nz)],fmt=['%.2f','%d'])
if __name__=='__main__':
    for i,w in enumerate([(50,35,15),(80,20,0),(20,60,20),(60,0,40),(90,7,3),(33,33,34)]): make(w,i,f'/tmp/app/sim_{w[0]}_{w[1]}_{w[2]}.xy')
