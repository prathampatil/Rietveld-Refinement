// Weighed two- and three-phase mixtures from the Dara dataset: does the search find the right phases and masses?
const fs=require('fs'),path=require('path');require('../src/engine.js');
XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
const D='/home/user/cedergrouphub/dara/dataset/precursor_mixture/',[,,pat,sh]=process.argv;
let fl=fs.readdirSync(D).filter(f=>f.includes(pat||'8min')).sort();const [a,b]=(sh||'0/1').split('/').map(Number);fl=fl.filter((_,i)=>i%b===a);
const GAS=new Set(['H','C','N','O','F','Cl']);
const norm=f=>{const o={};const rec=(s,m)=>{const re=/\(([^()]*)\)(\d*)|([A-Z][a-z]?)(\d*)/g;let k;while((k=re.exec(s)))k[1]!==undefined?rec(k[1],m*(+k[2]||1)):o[k[3]]=(o[k[3]]||0)+m*(+k[4]||1)};rec(f,1);return Object.keys(o).sort().map(k=>k+o[k]).join('')};
let ok=0,err=[];
for(const f of fl){const want={};let tot=0;for(const s of f.split('--')[0].split('-')){const [c,w]=s.split('_');want[norm(c)]=+w.replace('p','.');tot+=+w.replace('p','.')}
 const els=new Set();for(const c in want)for(const e of c.match(/[A-Z][a-z]?/g))els.add(e);
 const p=XRD.parsePattern(fs.readFileSync(D+f,'utf8')),d=XRD.prepare(p.x,p.y,{min:10,max:100});
 const cand=lib.filter(q=>q.els.every(e=>els.has(e)));const t=Date.now();
 const ans=XRD.search(d,cand,{inst:{src:'Cu',r2:0.5},max:5});const m=ans[0],w=XRD.weights(m);const g={};m.phases.forEach((q,i)=>{const k=norm(q.ph.f);g[k]=(g[k]||0)+w[i].wt});
 const good=Object.keys(want).sort().join()===Object.keys(g).sort().join();ok+=good;
 if(good)for(const k in want)err.push(Math.abs(g[k]-100*want[k]/tot));
 console.log(good?'OK  ':'MISS',f.slice(0,60),`${((Date.now()-t)/1000).toFixed(1)}s cand ${cand.length} Rwp ${m.rwp.toFixed(1)} gof ${m.gof.toFixed(1)} disp ${m.disp.toFixed(3)} |`,Object.keys(want).map(k=>k+':'+(100*want[k]/tot).toFixed(0)).join(' '),'| got',m.phases.map((q,i)=>`${q.ph.label||q.ph.f}/${q.ph.sg}${q.ph.cod?'':'*'} [${Object.values(XRD.evidence(m,i)).map(v=>v.toFixed(2))} ${(g=>g.verdict[0]+g.hit+'/'+g.lines+' '+g.share.toFixed(2))(XRD.diagnostics(m,i))}] ${w[i].wt.toFixed(1)}±${w[i].dwt.toFixed(1)} md${q.md.toFixed(2)}`).join(' + '),'| next',ans.slice(1,3).map(a=>a.phases.map(q=>q.ph.f+'/'+q.ph.sg).join('+')+' '+a.rwp.toFixed(1)).join(' ; '));}
console.log('correct',ok,'of',fl.length,'mean abs wt error',(err.reduce((a,b)=>a+b,0)/err.length).toFixed(2),'max',Math.max(...err).toFixed(1));
