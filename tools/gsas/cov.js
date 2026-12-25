const fs=require('fs');require('/tmp/app/src/engine.js');
for(const t of ['8min','2min']){let n=0,a=0,b=0,W=[],bad=[];for(const r of JSON.parse(fs.readFileSync(`/tmp/w/new_${t}.json`))){const L=XRD.likelyError(r.ph,0);r.ph.forEach((p,i)=>{n++;const e=Math.abs(p.wt-p.true);a+=e<=L[i];b+=e<=2*L[i];W.push(L[i]);if(e>L[i])bad.push(`${r.f.split('--')[0]} ${p.f} ${e.toFixed(1)}>${L[i].toFixed(1)}`)})}
W.sort((x,y)=>x-y);console.log(t,n,'within 1x',a/n,'2x',b/n,'median',W[n>>1].toFixed(1),'max',W[n-1].toFixed(1),bad)}
