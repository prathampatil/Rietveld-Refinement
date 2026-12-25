// Library = measured COD structure where one reads cleanly, else the computed Materials Project one.
const fs=require('fs');require('../src/engine.js');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const J=f=>JSON.parse(fs.readFileSync(f)),mp=J('/tmp/app/mp.json').concat(fs.existsSync('/tmp/app/mp2.json')?J('/tmp/app/mp2.json'):[]),pick={...(fs.existsSync('/tmp/app/pick2.json')?J('/tmp/app/pick2.json'):{}),...J('/tmp/app/pick.json')},names=J(__dirname+'/names.json'),ops=[],oi=new Map(),phases=[],why={};
const O=o=>{const k=o.join(';');if(!oi.has(k)){oi.set(k,ops.length);ops.push(o)}return oi.get(k)},r=v=>+v.toFixed(4);
const count=(f)=>{const o={};const rec=(s,m)=>{const re=/\(([^()]*)\)([\d.]*)|([A-Z][a-z]?)([\d.]*)/g;let k;while((k=re.exec(s)))k[1]!==undefined?rec(k[1],m*(+k[2]||1)):o[k[3]]=(o[k[3]]||0)+m*(+k[4]||1)};while(/\([^()]*\([^()]*\)/.test(f))break;rec(f,1);return o};
// Two atoms that cannot both be there (closer than 1 angstrom, sites more than full) mean a misprinted or misread file.
function clash(q){const A=Object.entries(q.atoms).flatMap(([e,v])=>e==='H'?[]:v.filter(a=>a[3]>0)),c=q.cell,k=Math.PI/180,G=[c[0]**2,c[1]**2,c[2]**2,2*c[0]*c[1]*Math.cos(c[5]*k),2*c[0]*c[2]*Math.cos(c[4]*k),2*c[1]*c[2]*Math.cos(c[3]*k)];
  for(let i=0;i<A.length;i++)for(let j=0;j<i;j++){if(A[i][3]+A[j][3]<=1.05)continue;const d=[0,1,2].map(n=>{const v=A[i][n]-A[j][n];return v-Math.round(v)});if(G[0]*d[0]**2+G[1]*d[1]**2+G[2]*d[2]**2+G[3]*d[0]*d[1]+G[4]*d[0]*d[2]+G[5]*d[1]*d[2]<1)return true}return false}
function fromCod(f,sg,list){for(const c of list||[]){const p=`/tmp/app/cif/${c.file}.cif`;if(!fs.existsSync(p))continue;let q;try{q=XRD.parseCif(fs.readFileSync(p,'latin1'))}catch(e){why[e.message.slice(0,34)]=(why[e.message.slice(0,34)]||0)+1;continue}
  const w=count(f),n={};for(const e in q.atoms)n[e]=q.atoms[e].reduce((s,a)=>s+a[3],0);const ks=Object.keys(w).filter(e=>e!=='H');if(ks.some(e=>!n[e])||Object.keys(n).some(e=>!w[e])){why.elements=(why.elements||0)+1;continue}
  const z=n[ks[0]]/w[ks[0]];if(ks.some(e=>Math.abs(n[e]/w[e]/z-1)>.06)){why.ratio=(why.ratio||0)+1;continue}
  if(q.at.length>90)continue;if(clash(q)){why['atoms on top of each other']=(why['atoms on top of each other']||0)+1;continue}return{cell:c.cell.map(v=>+v.toFixed(5)),o:O(q.ops),a:q.at.filter(a=>a[4]>0).flatMap(a=>[a[0],r(a[1]),r(a[2]),r(a[3]),+a[4].toFixed(3)]),cod:c.file,csym:q.sym}}return null}
let meas=0;// An early description of a structure that later work replaced with one of higher symmetry (V2O5: 1936, now Pmmn).
let same=0;const SEEN={};const OLD=new Set(['V2O5|31']);
const push=(e,g)=>{e.f=e.f.replace(/\(HO\)/g,"(OH)");if(OLD.has(`${e.f}|${e.sg}`))return;const c=count(e.f),gc=Object.values(c).reduce((a,b)=>{while(b)[a,b]=[b,a%b];return a}),V=XRD.recip(e.cell).V,k=Object.keys(c).sort().map(x=>x+c[x]/gc).join('')+'|'+e.sg;
 if((SEEN[k]||=[]).some(v=>Math.abs(v/V-1)<.04)&&!e.keep){same++;return}SEEN[k].push(V);const l=names[`${e.f}|${e.sg}`];if(l)e.label=l;phases.push(e)};
for(const m of mp){const g=fromCod(m.f,m.sg,pick[m.id]);if(g){meas++;push({id:m.id,f:m.f,sg:m.sg,sym:m.sym,cell:g.cell,o:g.o,a:g.a,n:m.n,eh:m.eh,cod:g.cod,mp:m.id})}
  else{const a=[];for(const e in m.atoms)for(const x of m.atoms[e])a.push(e,...x.map(r),1);push({id:m.id,f:m.f,sg:m.sg,sym:m.sym,cell:m.cell,o:O(['x,y,z']),a,n:m.n,eh:m.eh,mp:m.id})}}
let ex=0;for(const k in pick)if(k[0]==='x'){const[,f,sg]=k.split('|'),g=fromCod(f,+sg,pick[k]);if(g){ex++;push({id:'cod-'+g.cod,f,sg:+sg,sym:g.csym,cell:g.cell,o:g.o,a:g.a,n:pick[k][0].k,eh:0.03,cod:g.cod})}}
// Structures the Materials Project list lacks: see gaps.py.
const GP=fs.existsSync('/tmp/app/gaps.json')?J('/tmp/app/gaps.json'):{},used=new Set(phases.map(p=>p.cod));let gp=0;
for(const k in GP){const[,f,sg]=k.split('|'),q=GP[k][0],g=fromCod(f,+sg,GP[k]);if(!g||used.has(g.cod))continue;used.add(g.cod);gp++;const e={id:'cod-'+g.cod,f,sg:+sg,sym:g.csym,cell:g.cell,o:g.o,a:g.a,n:q.k,eh:0.03,cod:g.cod};if(q.m)e.label=q.m.replace(/^\w/,c=>c.toUpperCase());push(e)}
// What minerals.py compares with. It also finds mineral names for compounds that have none.
fs.writeFileSync('/tmp/app/library_base.json',JSON.stringify({ops,phases}));
const MN=fs.existsSync('/tmp/app/minerals_names.json')?J('/tmp/app/minerals_names.json'):{};for(const p of phases)if(!p.label&&MN[p.id])p.label=MN[p.id];
// Named minerals that are still missing: see minerals.py and minerals.js.
let mi=0;for(const {ops:q,...e} of fs.existsSync('/tmp/app/minerals.json')?J('/tmp/app/minerals.json'):[])if(!used.has(e.cod)){used.add(e.cod);mi++;push({...e,o:O(q)})}
// COD often writes screw axes without a mark (P21/c): add it, so that the page can show a subscript. Monoclinic symbols are shortened (C12/m1 to C2/m).
for(const p of phases){let s=(p.sym||'').replace(/ /g,'');if(p.sg>2&&p.sg<16)s=s.replace(/\(.*\)$/,'').replace(/^([A-Z])1((?:2_?1?)?(?:\/?[abcdmn])?)1$/,'$1$2');if(p.sg>142&&p.sg<168)s=s.replace(/^P3([12])(?=21$|12$|$)/,'P3_$1');if(!s.includes('_')){if(p.sg<75)s=s.replace(/21/g,'2_1');else if(p.sg<143&&![89,90,97].includes(p.sg))s=s.replace(/^([PI])4([123])/,'$14_$2').replace(/212$/,'2_12');else if(p.sg<195&&p.sg>167)s=s.replace(/^P6([1-5])(?!m|2$)/,'P6_$1');else if([212,213,214].includes(p.sg))s=s.replace(/4([13])/,'4_$1');}p.sym=s}
fs.writeFileSync('/tmp/app/library.json',JSON.stringify({ops,phases}));console.log(phases.length,'same',same,'measured',phases.filter(p=>p.cod).length,'extras',ex,'gaps',gp,'minerals',mi,(fs.statSync('/tmp/app/library.json').size/1e6).toFixed(2),'MB',why);
const L=XRD.openLibrary({ops,phases});for(const f of['Fe3O4','Fe2O3','FeO','V2O5','La(OH)3','Li2CO3'])console.log(f,L.filter(p=>p.f===f).slice(0,4).map(p=>[p.sg,p.cell.slice(0,3).join(' '),p.cod,XRD.massOf(p).toFixed(0)].join(' | ')));
