// Single minerals from the RRUFF project (rruff.info): does the search put the right structure first when the elements are given?
// node rruff.js <set.json> <n/of> [every k-th]   rruff.py makes set.json, with the library structures that match each mineral.
const fs=require('fs');require('../src/engine.js');require('../src/data/library.js');require('../src/data/elements.js');XRD.setScattering(ELEMENTS);const lib=XRD.openLibrary(LIBRARY);
const [,,set,sh,ev]=process.argv,[a,b]=(sh||'0/1').split('/').map(Number),K=+(ev||1);
const T=JSON.parse(fs.readFileSync(set)).filter((_,i)=>i%K===0).filter((_,i)=>i%b===a);
for(const t of T){const o={id:t.id,name:t.name};try{
 const p=XRD.parsePattern(fs.readFileSync(t.f,'latin1'),t.f),d=XRD.prepare(p.x,p.y),els=new Set(t.els),pool=lib.filter(q=>q.els.every(e=>els.has(e)));
 const right=new Set(t.match);o.pool=pool.length;o.known=right.size;o.named=pool.some(q=>q.label===t.name);const s=Date.now();
 const A=pool.length?XRD.search(d,pool,{inst:{src:'Cu',r2:.5},max:4}):[];o.s=+((Date.now()-s)/1e3).toFixed(1);
 const R=A.map(m=>{const w=XRD.weights(m);const g=XRD.report(d,m);return{rwp:+m.rwp.toFixed(1),gof:+m.gof.toFixed(2),pk:[g.peaks.filter(q=>q.ok).length,g.peaks.length],ph:m.phases.map((q,i)=>({id:q.ph.id,l:q.ph.label||q.ph.f,wt:+w[i].wt.toFixed(1),ok:right.has(q.ph.id)})).sort((x,y)=>y.wt-x.wt)}});
 o.first=!!(R[0]&&R[0].ph[0].ok);o.alone=o.first&&R[0].ph.filter(q=>q.wt>5&&!q.ok).length===0;o.listed=R.some(r=>r.ph[0].ok);o.gof=R[0]&&R[0].gof;o.pk=R[0]&&R[0].pk;o.R=R.slice(0,3).map(r=>r.rwp+' '+r.ph.map(q=>(q.ok?'+':'')+q.l+' '+q.wt).join(', '));
}catch(e){o.err=e.message}console.log(JSON.stringify(o));}
