const fs=require('fs');require('../src/engine.js');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
for(const f of fs.readdirSync('/tmp/app').filter(f=>/^sim_/.test(f))){const p=XRD.parsePattern(fs.readFileSync('/tmp/app/'+f,'utf8')),d=XRD.prepare(p.x,p.y),t=Date.now();
const c=lib.filter(q=>q.els.every(e=>e==='Fe'||e==='O'));const A=XRD.search(d,c,{inst:{src:'Cu',r2:.5},max:4});
console.log(f,c.length,((Date.now()-t)/1e3).toFixed(1)+'s',A.slice(0,3).map(m=>{const w=XRD.weights(m);return m.rwp.toFixed(2)+'/'+m.rexp.toFixed(2)+' '+m.phases.map((q,i)=>`${q.ph.label||q.ph.f+'-'+q.ph.sg}${q.ph.cod?'':'*'} ${w[i].wt.toFixed(1)}±${w[i].dwt.toFixed(1)}`).join(' + ')}).join('  ||  '));}
