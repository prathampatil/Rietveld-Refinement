// Named minerals that the library lacks, from the CIF files that minerals.py picked and downloaded.
// Reads /tmp/app/minerals_pick.json ([{file, name, n, comp}]) and /tmp/app/cif, writes /tmp/app/minerals.json for build.js.
const fs=require('fs');require('../src/engine.js');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const EN={Cs:.79,Rb:.82,K:.82,Ba:.89,Na:.93,Sr:.95,Li:.98,Ca:1,La:1.1,Ce:1.12,Nd:1.14,Y:1.22,Mg:1.31,Mn:1.55,Zn:1.65,Al:1.61,Fe:1.83,Cu:1.9,Ti:1.54,Si:1.9,B:2.04,P:2.19,As:2.18,V:1.63,H:3.3,C:2.55,S:2.58,Se:2.55,N:3.04,Cl:3.38,F:3.5,O:3.44},why={},no=k=>{why[k]=(why[k]||0)+1;return null},r=(v,n=4)=>+v.toFixed(n);
// Atoms closer than 1 Å, or metal atoms closer than 2.1 Å, that are not alternatives to each other.
function clash(q){const A=Object.entries(q.atoms).flatMap(([e,v])=>e==='H'?[]:v.filter(a=>a[3]>0).map(a=>[...a,/^(H|Li|Be|B|C|N|O|F|Si|P|S|Cl|As|Se|Br|Te|I)$/.test(e)])),c=q.cell,k=Math.PI/180,G=[c[0]**2,c[1]**2,c[2]**2,2*c[0]*c[1]*Math.cos(c[5]*k),2*c[0]*c[2]*Math.cos(c[4]*k),2*c[1]*c[2]*Math.cos(c[3]*k)];
 for(let i=0;i<A.length;i++)for(let j=0;j<i;j++){if(A[i][3]+A[j][3]<=1.05)continue;const d=[0,1,2].map(n=>{const v=A[i][n]-A[j][n];return v-Math.round(v)});if(G[0]*d[0]**2+G[1]*d[1]**2+G[2]*d[2]**2+G[3]*d[0]*d[1]+G[4]*d[0]*d[2]+G[5]*d[1]*d[2]<(A[i][4]||A[j][4]?1:4.4))return true}return false}
function read(p){let q;const file=`/tmp/app/cif/${p.file}.cif`;if(!fs.existsSync(file))return no('not downloaded');try{q=XRD.parseCif(fs.readFileSync(file,'latin1'))}catch(e){return no(e.message.slice(0,34))}
 const c=p.comp,at=q.at.filter(a=>a[4]>0).map(a=>a.slice()),n={};for(const e in q.atoms)n[e]=q.atoms[e].reduce((s,a)=>s+a[3],0);
 // The atoms listed must add up to the stated formula, or some are missing or misread.
 const ks=Object.keys(c).filter(e=>e!=='H'&&e!=='D'),tot=ks.reduce((s,e)=>s+c[e],0),all=ks.reduce((s,e)=>s+(n[e]||0),0),z=all/tot;
 for(const e of ks)if(Math.abs((n[e]||0)/z-c[e])>Math.max(.1*c[e],.012*tot))return no('atoms do not match the formula');for(const e in n)if(e!=='H'&&!c[e]&&n[e]/all>.01)return no('atoms do not match the formula');
 if(at.length>110||Object.values(q.atoms).reduce((s,v)=>s+v.length,0)>900)return no('very large structure');if(clash(q))return no('atoms on top of each other');
 // A trace element that shares a site counts as the main element there. Otherwise the phase would only be tested when the trace is picked too.
 const heavy=Object.keys(n).filter(e=>e!=='H'&&e!=='O'),hs=heavy.reduce((s,e)=>s+n[e],0),swap={};
 for(const e of heavy)if(n[e]/hs<.05){const to={};let ok=true;for(const a of at)if(a[0]===e){const m=at.filter(b=>b!==a&&b[0]!==e&&b[0]!=='H'&&Math.hypot(b[1]-a[1],b[2]-a[2],b[3]-a[3])<.002&&n[b[0]]>n[e]).sort((x,y)=>y[4]-x[4])[0];m?to[m[0]]=(to[m[0]]||0)+a[4]:ok=false}if(ok)swap[e]=Object.keys(to).sort((x,y)=>to[y]-to[x])[0]}
 const end=e=>{for(let i=0;swap[e]&&i<9;i++)e=swap[e];return e},S=new Map();for(const a of at){const e=end(a[0]),k=[e,r(a[1],3),r(a[2],3),r(a[3],3)].join();S.has(k)?S.get(k)[4]+=a[4]:S.set(k,[e,...a.slice(1)])}
 const f={};for(const e in n)if(e!=='H')f[end(e)]=(f[end(e)]||0)+n[e]/z;if(c.H||c.D)f.H=(c.H||0)+(c.D||0);let m=1;for(const k of[1,2,3,4,6,8])if(Object.values(f).every(v=>Math.abs(v*k-Math.round(v*k))<.02*k)){m=k;break}
 const v=Object.entries(f).map(([e,x])=>[e,r(x*m,2)]).filter(x=>x[1]),g=v.every(x=>x[1]===Math.round(x[1]))?v.map(x=>x[1]).reduce((a,b)=>{while(b)[a,b]=[b,a%b];return a}):1;
 const e={id:'cod-'+p.file,f:v.sort((a,b)=>(a[0]==='O')-(b[0]==='O')||(EN[a[0]]||1.7)-(EN[b[0]]||1.7)).map(([e,x])=>e+(x/g===1?'':x/g)).join(''),sg:q.sg,sym:q.sym,cell:q.cell.map(x=>r(x,5)),ops:q.ops,a:[...S.values()].flatMap(a=>[a[0],r(a[1]),r(a[2]),r(a[3]),r(Math.min(1,a[4]),3)]),n:p.n,eh:0,cod:p.file,label:p.name};
 // The density tells whether atoms are missing or listed twice.
 const [a,b,g1,x,y,w]=q.cell,[X,Y,W]=[x,y,w].map(t=>Math.cos(t*Math.PI/180)),V=a*b*g1*Math.sqrt(1-X*X-Y*Y-W*W+2*X*Y*W),P=XRD.openLibrary({ops:[q.ops],phases:[{...e,o:0}]})[0],d=1.66054*XRD.massOf(P)/V,m0=fs.readFileSync(file,'latin1').match(/_exptl_crystal_density_diffrn\s+([\d.]+)/);
 if(!(d>(c.C?.8:1.3))||m0&&Math.abs(d/m0[1]-1)>.15)return no('density is off');return e}
const BAD='/tmp/app/minerals_bad.json',bad=new Set(fs.existsSync(BAD)?JSON.parse(fs.readFileSync(BAD)):[]),out=[],near=(a,b)=>{const A=a.cell.slice(0,3).sort((x,y)=>x-y),B=b.cell.slice(0,3).sort((x,y)=>x-y);return a.sg===b.sg&&A.every((v,i)=>Math.abs(v/B[i]-1)<.01)},frac=p=>{const c=XRD.countFormula(p.f)||{},t=Object.entries(c).reduce((s,[e,v])=>s+(e==='H'?0:v),0);return Object.fromEntries(Object.entries(c).filter(x=>x[0]!=='H').map(([e,v])=>[e,v/t]))};
for(const p of JSON.parse(fs.readFileSync('/tmp/app/minerals_pick.json')).sort((a,b)=>b.n-a.n)){const e=read(p);if(!e){if(fs.existsSync(`/tmp/app/cif/${p.file}.cif`))bad.add(p.file);continue}e.c=frac(e);
 // Names that differ only in small amounts of an element cannot be told apart by diffraction: keep the one reported most.
 if(out.some(o=>near(o,e)&&[...new Set([...Object.keys(o.c),...Object.keys(e.c)])].every(k=>(o.c[k]||0)>0===(e.c[k]||0)>0&&Math.abs((o.c[k]||0)-(e.c[k]||0))<.03))){no('same as another one');continue}out.push(e)}
for(const e of out)delete e.c;fs.writeFileSync('/tmp/app/minerals.json',JSON.stringify(out));console.log('minerals',out.length,(fs.statSync('/tmp/app/minerals.json').size/1e6).toFixed(2),'MB',why);
fs.writeFileSync(BAD,JSON.stringify([...bad])); // minerals.py takes another entry in place of these
