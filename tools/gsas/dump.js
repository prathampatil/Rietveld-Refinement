// engine path, share -> JSON of fits with known phases, 8min+2min
const fs=require('fs');require(process.argv[2]);XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
const pick={'In2O3':206,'La(OH)3':176,'TiO2':141,'NiO':225,'Bi2O3':14,'V2O5':59,'ZrO2':14,'MnCO3':167,'Li2CO3':15,'ZnO':186};
const D='/home/user/cedergrouphub/dara/dataset/precursor_mixture/',out=[];
const P={};for(const f in pick){const c=lib.filter(p=>p.f===f&&p.sg===pick[f]);P[f]=c.filter(p=>p.cod).sort((a,b)=>(b.n||0)-(a.n||0))[0]||c[0];if(process.argv[3]==='list')console.log(f,c.length,P[f].cod,P[f].cell.join(' '),P[f].id)}
if(process.argv[3]!=='list'){for(const f of fs.readdirSync(D).filter(f=>f.includes(process.argv[3])).sort()){const w=f.split('--')[0].split('-').map(s=>s.split('_')),p=XRD.parsePattern(fs.readFileSync(D+f,'utf8')),d=XRD.prepare(p.x,p.y,{min:10,max:100}),m=XRD.fitChosen(d,w.map(v=>P[v[0]]),{inst:{src:'Cu',r2:.5}}),r=XRD.report(d,m),t=w.reduce((a,v)=>a+ +v[1].replace('p','.'),0);
out.push({f,rwp:m.rwp,disp:m.disp,W:m.W,U:m.U,ph:w.map(v=>{const q=r.phases.find(z=>z.f===v[0]),mp=m.phases.find(z=>z.ph.f===v[0]);return{f:v[0],true:100*v[1].replace('p','.')/t,wt:q.wt,dwt:q.dwt,cell:q.cell,mu:q.mu,rho:q.rho,X:mp.X,Y:mp.Y,md:q.md,ax:q.ax,B:.5+(mp.B||0)}})})}
console.log(JSON.stringify(out))}
