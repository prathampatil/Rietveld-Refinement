// Unknown-sample path, own file and own CIF, bad file, stop button.
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await(await b.newContext({viewport:{width:1300,height:900}})).newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:8123/');const fs=require('fs');
await p.setInputFiles('#file',{name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('hello')});await p.waitForTimeout(200);console.log('bad file:',await p.innerText('#err1'),await p.isDisabled('#n1'));
const t=fs.readFileSync('/tmp/app/sim_80_20_0.xy','utf8').trim().split('\n').filter(l=>/^\s*\d/.test(l)).map(l=>l.trim().split(/\s+/).join(',')).join('\r\n');
await p.setInputFiles('#file',{name:'mine.csv',mimeType:'text/csv',buffer:Buffer.from('2theta,intensity\r\n'+t)});await p.waitForTimeout(300);await p.click('#n1');
for(const e of ['Fe','O'])if(await p.getAttribute(`[data-e=${e}]`,'aria-pressed')!=='true')await p.click(`[data-e=${e}]`);await p.click('#n2');
await p.setInputFiles('#cif','/tmp/app/cif/9016801.cif');await p.waitForTimeout(300);console.log('own cif:',(await p.innerText('#cand label:first-child')).replace(/\n/g,' '),await p.innerText('#err3'));
await p.click('#none');await p.click('#cand label:first-child');await p.fill('#q','hematite');await p.click('#cand label:first-child');await p.click('#how2');await p.click('#n3');await p.waitForSelector('#s4:not([hidden])',{timeout:30000});console.log((await p.innerText('#comp')).replace(/\n+/g,' '));
await p.click('#steps [data-n="2"]');await p.click('#unk');await p.click('#n2');await p.click('#n3');await p.waitForTimeout(1500);await p.click('#stop');console.log('stopped',await p.isHidden('#prog'));
const s=Date.now();await p.click('#n3');await p.waitForSelector('#s4:not([hidden])',{timeout:70000});console.log((Date.now()-s)/1e3+'s',(await p.innerText('#ans')).replace(/\n+/g,' '));await p.screenshot({path:'shots/unk.png'});await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)})
