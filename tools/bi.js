// NiO + Bi2O3: does the absorption correction bring the weighed values back, and at what particle size?
const fs=require('fs');require('../src/engine.js');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
const D='/home/user/cedergrouphub/dara/dataset/precursor_mixture/';
for(const [f,els] of [['NiO_0p6007-Bi2O3_0p4008--8min.xrdml','Ni O Bi'],['NiO_0p3035-Bi2O3_0p3016-Li2CO3_0p3997--8min.xrdml','Ni O Bi Li C'],['V2O5_0p4005-NiO_0p6016--8min.xrdml','V O Ni']]){const p=XRD.parsePattern(fs.readFileSync(D+f,'utf8')),d=XRD.prepare(p.x,p.y,{min:10,max:100}),E=new Set(els.split(' ')),m=XRD.search(d,lib.filter(q=>q.els.every(e=>E.has(e))),{inst:{src:'Cu',r2:.5},max:4})[0],r=XRD.report(d,m);
console.log(f);for(const u of [0,1,2,3,5,8])console.log('  ',u,'um',XRD.microabsorption(r.phases,u).wt.map((w,i)=>r.phases[i].f+' '+w.toFixed(1)).join(', '),XRD.microabsorption(r.phases,u).coarse)}
