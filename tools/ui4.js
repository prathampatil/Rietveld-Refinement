// Several patterns at once, amorphous content and the PDF reports, in a real browser. The round-robin scans are described in cpd.js.
// node ui4.js <folder with cpd-1a.prn ...> <output folder> [batch|edges|phone|dark]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),[,,D,out,mode='batch']=process.argv;fs.mkdirSync(out,{recursive:true});
const file=(c,n=`cpd-1${c}.xy`)=>({name:n,mimeType:'text/plain',buffer:fs.readFileSync(path.join(D,`cpd-1${c}.prn`))}),bad={name:'bad.xy',mimeType:'text/plain',buffer:Buffer.from('not a scan')};
(async()=>{const b=await chromium.launch(),phone=mode==='phone',p=await(await b.newContext({viewport:phone?{width:390,height:844}:{width:1300,height:950},colorScheme:mode==='dark'?'dark':'light',acceptDownloads:true})).newPage();
const say=(...a)=>console.log(mode,...a),flat=async s=>(await p.innerText(s)).replace(/\s*\n+\s*/g,' | '),shot=(n,full=true)=>p.screenshot({path:path.join(out,`${mode}-${n}.png`),fullPage:full}),check=(t,ok,x='')=>{say(ok?'ok  ':'FAIL',t,x);if(!ok)process.exitCode=1};
p.on('pageerror',e=>check('page error',false,e.message));await p.route(/fonts\.g/,r=>r.abort());await p.goto('http://127.0.0.1:8123/');await p.waitForSelector('#ex button');
const save=async k=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click(`#exp [data-k=${k}]`)]),to=path.join(out,d.suggestedFilename());await d.saveAs(to);return to};
const elements=async L=>{for(const e of await p.$$eval('#pt [aria-pressed=true]',a=>a.map(q=>q.dataset.e)))if(!L.includes(e))await p.click(`[data-e=${e}]`);for(const e of L)if(await p.getAttribute(`[data-e=${e}]`,'aria-pressed')!=='true')await p.click(`[data-e=${e}]`)};
const run=async()=>{await p.click('#n3');await p.waitForSelector('#s4:not([hidden])',{timeout:100000})},tip=async(sel,fx)=>{await p.locator(sel+' svg').scrollIntoViewIfNeeded();const q=await p.locator(sel+' svg').boundingBox();await p.mouse.move(q.x+q.width*fx,q.y+q.height*.4);await p.waitForTimeout(100);return flat(sel+' .tip')};
const L=['Al','O','Zn','Ca','F'],setup=async F=>{await p.setInputFiles('#file',F);await p.waitForFunction(n=>document.querySelectorAll('#files li').length===n,F.filter(f=>f!==bad).length);await p.fill('#lo','15');await p.selectOption('#mono','graphite')};
if(mode==='edges'){
 await setup(['d','e','g'].map(c=>file(c)));await p.click('#files [data-x="1"]');check('remove a file',(await p.locator('#files li').count())===2,await flat('#files ul'));
 await p.click('#n1');await elements(L);await p.click('#n2');await run();check('two fitted',/2 of 2/.test(await p.innerText('#bsum')));
 // standard chosen on the results page, different amounts for the two patterns
 await p.selectOption('#stdp',{label:'Corundum'});await p.fill('#stdw','13.5');await p.click('#bt tr[data-i="1"]');check('amount is per pattern',await p.inputValue('#stdw')==='');await p.fill('#stdw','31');say(await flat('#bt'));await p.click('#bt tr[data-i="0"]');check('amount is kept',await p.inputValue('#stdw')==='13.5');
 say('chart tip:',await tip('#bplot',.8));await p.mouse.down();await p.mouse.up();check('chart click opens a pattern',/^Pattern 2/.test(await p.innerText('#shown')),await p.innerText('#shown'));
 // back to one pattern: its amount can still be changed
 await p.click('#steps [data-n="1"]');await p.click('#files [data-x="0"]');check('one left, no list',await p.isHidden('#files'));await p.click('#steps [data-n="4"]');check('no batch panel',await p.isHidden('#batch'));await p.fill('#stdw','20');const a=await flat('#rows');await p.fill('#stdw','28');check('amount can be changed',a!==await flat('#rows'),await flat('#rows'));await p.fill('#stdw','60');say('too much:',await flat('#warn'));
 // stop during a batch keeps what is done
 await p.click('#again');await setup(['a','b','c','d','e','f','g','h'].map(c=>file(c)));await p.click('#n1');await elements(L);await p.click('#n2');await p.click('#n3');await p.waitForFunction(()=>/^[1-6] of 8/.test(document.querySelector('#ptxt').textContent),null,{timeout:60000,polling:20});await p.click('#stop');await p.waitForSelector('#s4:not([hidden])');const B=await flat('#bt');check('stop keeps finished ones',/you stopped the run/.test(B),await p.innerText('#bsum'));
 // open the page of results while looking at one that has none
 const no=await p.$$eval('#bt tr.no',a=>[...a].map(r=>+r.children[0].textContent-1));await p.click('#steps [data-n="1"]');await p.click(`#files [data-i="${no[0]}"]`);await p.click('#steps [data-n="4"]');check('results skip an unfitted pattern',!no.includes(+(await p.innerText('#shown')).match(/\d+/)[0]-1),await p.innerText('#shown'));
 // stop at once, then a new element clears results
 await p.click('#steps [data-n="2"]');await p.click('[data-e=Fe]');check('new element clears results',await p.isDisabled('#steps [data-n="4"]'));await p.click('#n2');await p.click('#n3');await p.click('#stop');check('stop at once',await p.isHidden('#prog')&&await p.isVisible('#s3'));
}else if(mode==='unknown'){
 await setup(['d','g'].map(c=>file(c)));await p.click('#n1');await p.check('#unk');await p.selectOption('#sp',{label:'Corundum (Al₂O₃)'});await p.fill('#spp','30');await p.click('#n2');const t=Date.now();await run();say((Date.now()-t)/1e3+' s',await flat('#bt'));
}else{
 await setup([...'abcdefgh'].map(c=>file(c)).concat(bad));check('bad file named',/bad\.xy/.test(await p.innerText('#err1')),await p.innerText('#err1'));await shot('1');
 await p.click('#n1');await elements(L);await p.selectOption('#sp',{label:'Corundum (Al₂O₃)'});await p.fill('#spp','30');await shot('2');await p.click('#n2');const t=Date.now();await run();check('8 of 8 fitted',/^8 of 8/.test(await p.innerText('#bsum')),(Date.now()-t)/1e3+' s');say(await flat('#bt'));await p.click('#bt tr[data-i="6"]');say(await flat('#comp'));await shot('4');
 say('chart tip:',await tip('#bplot',.6));await shot('tip',false);say('plot tip:',await tip('#plot',.35));
 check('page is not wider than the screen',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const k of ['allcsv','comp','allpdf','pdf','png']){const f=await save(k);check(k,fs.statSync(f).size>500,path.basename(f)+' '+fs.statSync(f).size)}
}
await b.close()})().catch(e=>{console.log(mode,'FAIL',e.message);process.exit(1)});
