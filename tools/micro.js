// Checks of the absorption correction, the weight formula and the calibration against independent calculations.
require('../src/engine.js');const fs=require('fs');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
console.log('tau, small-x limit 1-1.5x:',[.01,.1,-.1,.3].map(x=>[x,XRD.tau(x*1e3,1e-3).toFixed(4),(1-1.5*x).toFixed(4)].join(' ')).join(' | '));
// calibration: simulate a standard, then a sample with a known 25 nm size
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},gauss=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
const sim=(phs,p)=>{const x=Float64Array.from({length:8001},(_,i)=>15+i*.0125),m=XRD.startModel({x,y:x,w:x},{src:'Cu',r2:.5});Object.assign(m,p);const y=new Float64Array(8001).fill(200);for(const [ph,X,peak,Y] of phs){const P=XRD.newPhase(ph,'Cu',m.l1,115);P.X=p.Xi+X;P.Y=p.Yi+(Y||0);const c=XRD.profile(m,P,new Float64Array(8001)),t=Math.max(...c);for(let i=0;i<8001;i++)y[i]+=c[i]/t*peak}return[x,y.map(v=>Math.max(0,Math.round(v+Math.sqrt(v)*gauss())))]};
const I={W:.004,U:.003,Xi:.02,Yi:.01,zero:.035,disp:-.02};
for(const k of ['LaB6','Si']){const [x,y]=sim([[XRD.STANDARDS[k],0,20000]],I),c=XRD.calibrate(XRD.prepare(x,y),k,{src:'Cu',r2:.5});console.log(k,JSON.stringify(c));
 const ce=lib.find(p=>p.f==='CeO2'&&p.sg===225),X=.9*1.540593/250*180/Math.PI,[a,b]=sim([[ce,X,8000]],{...I,disp:.05}),d=XRD.prepare(a,b);
 for(const cal of [null,c]){const r=XRD.report(d,XRD.fitChosen(d,[ce],{inst:{src:'Cu',r2:.5,cal}}));console.log('  25 nm sample,',cal?'calibrated':'uncalibrated','size',r.phases[0].size,'cell',r.phases[0].cell[0].toFixed(5),'true',ce.cell[0])}}
try{const ce=lib.find(p=>p.f==='CeO2'&&p.sg===225),[a,b]=sim([[ce,.1,8000]],I);console.log(XRD.calibrate(XRD.prepare(a,b),'Si',{src:'Cu',r2:.5}))}catch(e){console.log('wrong standard refused:',e.message)}
