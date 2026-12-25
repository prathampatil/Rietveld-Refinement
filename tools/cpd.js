// IUCr round-robin samples (CPD, 1999): weighed mixtures from another laboratory, with a graphite monochromator.
// node cpd.js <folder with the .prn files> [n/of]
const fs=require('fs'),path=require('path');require('../src/engine.js');require('../src/data/library.js');require('../src/data/elements.js');XRD.setScattering(ELEMENTS);const lib=XRD.openLibrary(LIBRARY);
const [,,D,sh]=process.argv,C='Corundum',Z='Zincite',F='Fluorite';
const W={'cpd-1a':{[C]:1.15,[Z]:4.04,[F]:94.81},'cpd-1b':{[C]:94.31,[Z]:1.36,[F]:4.33},'cpd-1c':{[C]:5.04,[Z]:93.59,[F]:1.36},'cpd-1d':{[C]:13.53,[Z]:32.89,[F]:53.58},'cpd-1e':{[C]:55.12,[Z]:15.25,[F]:29.62},'cpd-1f':{[C]:27.06,[Z]:55.22,[F]:17.72},'cpd-1g':{[C]:31.37,[Z]:34.21,[F]:34.42},'cpd-1h':{[C]:35.12,[Z]:30.19,[F]:34.69},'cpd-2':{[C]:21.27,[Z]:19.94,[F]:22.53,Brucite:36.26},'cpd-4':{[C]:50.46,Magnetite:19.64,Zircon:29.90},corundum:{[C]:100},fluorite:{[F]:100},zincite:{[Z]:100},brucite:{Brucite:100},magnetit:{Magnetite:100},zircon:{Zircon:100}};
const E={[C]:'Al O',[Z]:'Zn O',[F]:'Ca F',Brucite:'Mg O H',Magnetite:'Fe O',Zircon:'Zr Si O'},[a,b]=(sh||'0/1').split('/').map(Number);
Object.keys(W).filter((_,i)=>i%b===a).forEach(k=>{const w=W[k],els=new Set(Object.keys(w).flatMap(n=>E[n].split(' '))),p=XRD.parsePattern(fs.readFileSync(path.join(D,k+'.prn'),'utf8')),d=XRD.prepare(p.x,p.y,{min:15,max:140}),t=Date.now();
 const A=XRD.search(d,lib.filter(q=>q.els.every(e=>els.has(e))),{inst:{src:'Cu',r2:.5,mono:26.6},max:5}),m=A[0],r=XRD.report(d,m),g={};r.phases.forEach(q=>{const n=q.f==='Mg(OH)2'?'Brucite':q.label;g[n]=(g[n]||0)+q.wt});
 const ok=Object.keys(w).sort().join()===Object.keys(g).sort().join(),e=Object.keys(w).map(n=>(g[n]||0)-w[n]);
 const L=XRD.likelyError(r.phases,0);
 console.log(JSON.stringify({k,ok,s:+((Date.now()-t)/1e3).toFixed(1),rwp:+r.rwp.toFixed(1),want:w,got:Object.fromEntries(r.phases.map((q,i)=>[q.label+'/'+q.sg,[+q.wt.toFixed(1),+L[i].toFixed(1),+q.md.toFixed(2)]])),miss:e.map(v=>+v.toFixed(1)),humps:r.humps.length,next:A.slice(1,3).map(q=>q.phases.map(p=>p.ph.label).join('+')+' '+q.rwp.toFixed(1))}));});
