const fs=require('fs');require('../src/engine.js');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
const D='/tmp/w2/mend/XRD & XRF raw data/XRD/';
for(const f of fs.readdirSync(D).filter(f=>/chi$/.test(f)).slice(0,4)){const p=XRD.parsePattern(fs.readFileSync(D+f,'utf8'));
for(const l of [1.0,1.5406]){const d=XRD.prepare(p.x,p.y,{min:7,max:60}),c=lib.filter(q=>q.els.every(e=>['Ca','P','O','H','C'].includes(e)));
const A=XRD.search(d,c,{inst:{src:'Cu',l1:l,l2:l*1.0025,r2:0},max:3});console.log(f,l,c.length,A.slice(0,2).map(m=>m.rwp.toFixed(1)+' '+m.phases.map((q,i)=>(q.ph.label||q.ph.f)+'-'+q.ph.sg+' '+JSON.stringify(XRD.diagnostics(m,i))+XRD.weights(m)[i].wt.toFixed(0)).join('+')).join(' || '))}}
