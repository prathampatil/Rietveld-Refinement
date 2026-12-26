const fs=require('fs');require(process.argv[2]);XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const lib=XRD.openLibrary(JSON.parse(fs.readFileSync('/tmp/app/library.json')));
const cod={'In2O3':1538147,'La(OH)3':4031381,'TiO2':7206075,'NiO':4320499,'Bi2O3':1526458,'V2O5':4124511,'ZrO2':2108450,'MnCO3':1548822,'Li2CO3':9009641,'ZnO':2300450};
const e=[];for(let j=0;j<6;j++){if(!fs.existsSync(`/tmp/w/sim${j}.json`))continue;const t=JSON.parse(fs.readFileSync(`/tmp/w/sim${j}.json`)),p=XRD.parsePattern(fs.readFileSync(`/tmp/w/sim${j}.xy`,'utf8')),d=XRD.prepare(p.x,p.y),P=t.f.map(f=>lib.find(q=>String(q.cod)===String(cod[f]))),m=XRD.fitChosen(d,P,{inst:{src:'Cu',r2:.5}}),r=XRD.report(d,m);
console.log('Rwp',m.rwp.toFixed(1),'gof',m.gof.toFixed(2),t.f.map((f,i)=>{const q=r.phases.find(z=>z.f===f);e.push(Math.abs(q.wt-t.w[i]));return`${f} true ${t.w[i]} app ${q.wt.toFixed(1)}±${q.dwt.toFixed(1)} mass ${(XRD.massOf(P[i])/t.mass[i]).toFixed(4)} md${q.md.toFixed(2)}`}).join(' | '))}
console.log('mean',(e.reduce((a,b)=>a+b)/e.length).toFixed(2),'max',Math.max(...e).toFixed(2))
