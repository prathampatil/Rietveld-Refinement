// Input formats: every variant must read back as the same pattern.
require('../src/engine.js');const N=400,x=Array.from({length:N},(_,i)=>10+i*.05),y=x.map(v=>Math.round(100+900*Math.exp(-((v-20)**2))));
const ok=(n,t)=>{try{const p=XRD.parsePattern(t,n),e=Math.max(...p.x.map((v,i)=>Math.abs(v-x[i])),...p.y.map((v,i)=>Math.abs(v-y[i])));console.log(p.x.length===N&&e<1e-3?'ok  ':'BAD ',n,p.x.length,e)}catch(e){console.log('BAD ',n,e.message)}};
const L=f=>x.map((v,i)=>f(v.toFixed(3),y[i])).join('\n');
ok('space',L((a,b)=>a+' '+b));ok('csv header','2theta,I\n'+L((a,b)=>a+','+b));ok('tab, three columns',L((a,b)=>a+'\t'+b+'\t1'));ok('semicolon, decimal comma',L((a,b)=>a.replace('.',',')+';'+b));ok('space, decimal comma both',L((a,b)=>a.replace('.',',')+' '+b+',0'));ok('tab, decimal comma',L((a,b)=>a.replace('.',',')+'\t'+b));ok('quoted csv',L((a,b)=>`"${a}","${b}"`));ok('exponent',L((a,b)=>(+a).toExponential(6)+' '+b.toExponential(6)));
ok('reversed',L((a,b)=>a+' '+b).split('\n').reverse().join('\n'));ok('byte order mark','\ufeff'+L((a,b)=>a+' '+b));ok('comma space',L((a,b)=>a+', '+b));
