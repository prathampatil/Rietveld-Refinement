const {chromium}=require('playwright');const [,,url,out,mode]=process.argv;
(async()=>{const b=await chromium.launch(require('fs').existsSync('/opt/pw-browsers')?{}:{executablePath:'/usr/bin/google-chrome'}),wide=!/phone/.test(mode),c=await b.newContext({viewport:wide?{width:1300,height:900}:{width:390,height:844},colorScheme:/dark/.test(mode)?'dark':'light',acceptDownloads:true}),p=await c.newPage();
p.on('pageerror',e=>console.log(mode,'ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log(mode,'con',m.text()));
await p.goto(url);await p.waitForTimeout(500);await p.screenshot({path:out+'/1.png',fullPage:true});
if(/real/.test(mode)){await p.click('#ex button:nth-child(2)');}
await p.click('#n1');await p.screenshot({path:out+'/2.png',fullPage:true});await p.click('#n2');await p.screenshot({path:out+'/3.png'});await p.click('#n3');
await p.waitForSelector('#s4:not([hidden])',{timeout:50000});await p.waitForTimeout(200);await p.screenshot({path:out+'/4.png',fullPage:true});
for(const v of ['stacked','separate']){await p.click(`[data-v=${v}]`);await p.locator('.res').screenshot({path:`${out}/5${v}.png`});}
await p.click('[data-v=overlay]');const x=await p.locator('#plot').boundingBox();await p.mouse.move(x.x+x.width*.35,x.y+150);await p.waitForTimeout(80);await p.locator('.res').screenshot({path:out+'/6.png'});
if(wide){await p.mouse.down();await p.mouse.move(x.x+x.width*.5,x.y+150,{steps:4});await p.mouse.up();await p.locator('.res').screenshot({path:out+'/7.png'});}
for(const k of ['png','comp','peaks','refl','curves']){const [d]=await Promise.all([p.waitForEvent('download'),p.click(`#exp [data-k=${k}]`)]);await d.saveAs(out+'/'+d.suggestedFilename());}
console.log(mode,'overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),await p.locator('#comp').innerText());await b.close()})().catch(e=>{console.log(mode,'FAIL',e.message);process.exit(1)});
