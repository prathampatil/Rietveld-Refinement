// Simulated 40/60 mixtures in which one phase has strong preferred orientation: does the search still find both?
// node texture.js <engine.js> <part>/<parts> [filter, for example 0.5]
const fs=require('fs');require(process.argv[2]);const X=XRD;X.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));const lib=X.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
const ONLY=process.argv[4]?new RegExp(process.argv[4]):null;const [a,b]=process.argv[3].split('/').map(Number);
const pick=(f,sg)=>lib.find(p=>p.f===f&&p.sg===sg&&p.cod)||lib.find(p=>p.f===f&&p.sg===sg);
// plate, partner, axis
const C=[['MoO3',62,'TiO2',141,[0,1,0]],['Mg(OH)2',164,'MgO',225,[0,0,1]],['Ca(OH)2',164,'CaCO3',167,[0,0,1]],['Bi2O3',14,'ZnO',186,[0,1,0]],['Ni(OH)2',164,'NiO',225,[0,0,1]],['CaCO3',167,'CaO',225,[1,0,4]],['Co(OH)2',164,'Co3O4',227,[0,0,1]],['ZnO',186,'TiO2',136,[0,0,1]]];
let i=0;for(const [f,sg,g,sg2,ax] of C)for(const md of [0.7,0.5,0.4]){if(ONLY&&!ONLY.test(f+'+'+g+' '+md))continue;if(i++%b!==a)continue;const P=pick(f,sg),Q=pick(g,sg2);if(!P||!Q){console.log('NOPHASE',f,g,lib.filter(p=>p.els.join()===(P?Q:P)?.els?.join()).length,[...new Set(lib.filter(p=>p.f.length<9&&p.els.every(e=>f.includes(e))).map(p=>p.f+'/'+p.sg))].slice(0,8).join(' '));continue}
const x=Float64Array.from({length:4501},(_,k)=>10+k*0.02),m={src:'Cu',l1:X.SOURCES.Cu.l1,l2:X.SOURCES.Cu.l2,r2:.5,mono:0,zero:0,disp:0.04,W:0.004,U:0.002,x,phases:[]};
const y=new Float64Array(x.length);let s=1;const frac=[0.4,0.6];
[P,Q].forEach((ph,k)=>{const p=X.newPhase(ph,'Cu',m.l1,100);p.X=.05;p.Y=.05;if(!k){p.ax=ax;p.md=md}const o=new Float64Array(x.length);X.profile(m,p,o);const V=X.recip(ph.cell).V,sc=frac[k]*V/p.R.M;for(let j=0;j<x.length;j++)y[j]+=sc*o[j];});
const mx=Math.max(...y);for(let j=0,z=7+i;j<x.length;j++){const v=8000*y[j]/mx+120;z=(z*16807)%2147483647;const u=z/2147483647;z=(z*16807)%2147483647;y[j]=Math.max(0,Math.round(v+Math.sqrt(v)*Math.sqrt(-2*Math.log(u))*Math.cos(6.2832*z/2147483647)))}
const els=new Set([...P.els,...Q.els]),d=X.prepare(x,y,{min:10,max:100}),t=Date.now(),A=X.search(d,lib.filter(p=>p.els.every(e=>els.has(e))),{inst:{src:'Cu',r2:.5},max:4}),r=A[0],w=X.weights(r),n=r.phases.map(p=>p.ph.f).sort().join();
console.log(n===[f,g].sort().join()?'OK  ':'MISS',f+'+'+g,'md',md,'Rwp',r.rwp.toFixed(1),r.phases.map((p,k)=>p.ph.f+'/'+p.ph.sg+' '+w[k].wt.toFixed(0)+'% md'+p.md.toFixed(2)).join(' + '),((Date.now()-t)/1e3).toFixed(0)+'s');}
