// Amorphous content on the round-robin mixtures (see cpd.js): each phase in turn plays the weighed-in standard.
// The real scans hold no glass, so the right answer is 0; the same scans diluted with a simulated silica-glass hump
// and fresh counting noise give known amounts. node amorphous.js <folder with the .prn files> [n/of]
const fs=require('fs'),path=require('path');require('../src/engine.js');require('../src/data/library.js');require('../src/data/elements.js');XRD.setScattering(ELEMENTS);const lib=XRD.openLibrary(LIBRARY);
const [,,D,sh]=process.argv,[a,b]=(sh||'0/1').split('/').map(Number),C='Corundum',Z='Zincite',F='Fluorite',N=[C,Z,F];
const W={'cpd-1c':[5.04,93.59,1.36],'cpd-1d':[13.53,32.89,53.58],'cpd-1e':[55.12,15.25,29.62],'cpd-1f':[27.06,55.22,17.72],'cpd-1g':[31.37,34.21,34.42],'cpd-1h':[35.12,30.19,34.69]};
let s=1;const rnd=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296},gauss=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(2*Math.PI*rnd());
const jobs=Object.keys(W).filter(k=>k!=='cpd-1c').flatMap(k=>[0,20,50].map(g=>[k,g])).filter((_,i)=>i%b===a);
for(const [k,g] of jobs){const p=XRD.parsePattern(fs.readFileSync(path.join(D,k+'.prn'),'utf8'));s=k.charCodeAt(5)*1000+g+1;
 const y=g?p.y.map((v,i)=>{const x=p.x[i],h=900*Math.exp(-4*Math.LN2*((x-21.8)/8.5)**2)+150*Math.exp(-4*Math.LN2*((x-45)/25)**2)+60,m=v*(1-g/100)+h*g/100;return Math.max(0,Math.round(m+Math.sqrt(m)*gauss()))}):p.y;
 const d=XRD.prepare(p.x,y,{min:15,max:140}),els=new Set(['Al','O','Zn','Ca','F']),m=XRD.search(d,lib.filter(q=>q.els.every(e=>els.has(e))),{inst:{src:'Cu',r2:.5,mono:26.6},max:5})[0],r=XRD.report(d,m),L=XRD.likelyError(r.phases,0),ph=r.phases.map((q,i)=>({label:q.label,wt:q.wt,err:L[i]}));
 N.forEach((n,i)=>{const w=W[k][i]*(1-g/100),j=ph.findIndex(q=>q.label===n),q=j<0?null:XRD.amorphous(ph,j,w),want=100*(g/100)/(1-w/100);
  console.log(JSON.stringify({k,glass:g,std:n,added:+w.toFixed(1),want:+want.toFixed(1),got:q&&+q.total.toFixed(1),err:q&&+q.err.toFixed(1),in:q&&Math.abs(q.total-want)<=q.err,phases:ph.length,humps:r.humps.map(h=>+h.x.toFixed(0)),rwp:+r.rwp.toFixed(1)}))});}
