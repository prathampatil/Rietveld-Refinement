const fs=require('fs');require('/tmp/app/src/engine.js');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));const out=[];
for(const p of lib){const bad=[],A=[];for(const e in p.atoms)for(const a of p.atoms[e])A.push([e,...a]);
 const c=XRD.countFormula(p.f),n={};for(const a of A)n[a[0]]=(n[a[0]]||0)+(a[4]??1);const z=Object.keys(c).filter(e=>e!=='H').map(e=>(n[e]||0)/c[e]),Z=z.reduce((a,b)=>a+b,0)/z.length;
 if(z.length&&z.some(v=>Math.abs(v/Z-1)>.06))bad.push('composition '+z.map(v=>v.toFixed(2)));
 const rho=1.66054*XRD.massOf(p)/XRD.recip(p.cell).V;if(rho<.05||rho>23)bad.push('density '+rho.toFixed(2));
 if(A.some(a=>a[4]>1.05||a[4]<=0))bad.push('occupancy '+Math.max(...A.map(a=>a[4])));
 // sites too full or too close
 const G=((c)=>{const [a,b,d,al,be,ga]=c,r=Math.PI/180;return[a*a,b*b,d*d,2*a*b*Math.cos(ga*r),2*a*d*Math.cos(be*r),2*b*d*Math.cos(al*r)]})(p.cell);
 let m=9,w='';if(A.length<=400)for(let i=0;i<A.length;i++){for(let j=0;j<i;j++){if((A[i][4]??1)+(A[j][4]??1)<=1.05||A[i][0]==='H'||A[j][0]==='H')continue;const d=[1,2,3].map(k=>{const v=A[i][k]-A[j][k];return v-Math.round(v)}),q=G[0]*d[0]**2+G[1]*d[1]**2+G[2]*d[2]**2+G[3]*d[0]*d[1]+G[4]*d[0]*d[2]+G[5]*d[1]*d[2];if(q<m*m){m=Math.sqrt(Math.max(0,q));w=A[i][0]+'-'+A[j][0]}}}
 if(m<1.0)bad.push('distance '+w+' '+m.toFixed(2));
 if(bad.length)out.push([p.f,p.sg,p.cod||p.mp,'n'+p.n,bad.join('; ')].join(' | '))}
console.log(out.length+'\n'+out.join('\n'))
