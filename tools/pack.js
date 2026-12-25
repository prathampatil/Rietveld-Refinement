// Writes the data files the page loads: library.js, elements.js and examples.js.
const fs=require('fs'),path=require('path');require('../src/engine.js');
const root=path.join(__dirname,'..'),out=path.join(root,'src/data');fs.mkdirSync(out,{recursive:true});
const L=JSON.parse(fs.readFileSync(path.join(root,'library.json')));
fs.writeFileSync(out+'/library.js','// Structures: Crystallography Open Database (public domain), Materials Project (CC BY 4.0, materialsproject.org).\nglobalThis.LIBRARY = { ops: '+JSON.stringify(L.ops)+',\nphases: [\n'+L.phases.map(p=>JSON.stringify(p)).join(',\n')+'\n] };\n');
fs.writeFileSync(out+'/elements.js','// Atomic number, mass, X-ray form factor and dispersion for each element.\nglobalThis.ELEMENTS = {\n'+Object.entries(JSON.parse(fs.readFileSync(path.join(root,'sf.json')))).map(([k,v])=>JSON.stringify(k)+': '+JSON.stringify(v)).join(',\n')+'\n};\n');
const D='/home/user/cedergrouphub/dara/dataset/precursor_mixture/',ex=[];
const add=(title,note,file,els,o={})=>{const p=XRD.parsePattern(fs.readFileSync(file,'utf8')),n=p.x.length;ex.push({title,note,els,x0:+p.x[0].toFixed(5),dx:+((p.x[n-1]-p.x[0])/(n-1)).toFixed(7),y:p.y.map(v=>+v.toFixed(1)),...o});};
add('Iron oxides (simulated)','Calculated pattern with noise: 50% magnetite, 35% hematite, 15% wüstite by weight',root+'/sim_50_35_15.xy',['Fe','O'],{src:'Cu',ka2:true});
const f=n=>D+fs.readdirSync(D).find(x=>x.startsWith(n)&&x.includes('8min'));
add('Weighed oxide mixture (measured)','Real scan of 30% V₂O₅, 40% NiO and 30% TiO₂ by weight, from the Dara project (MIT licence)',f('V2O5_0p3005-NiO'),['V','Ni','Ti','O'],{src:'Cu',ka2:true,lo:10});
add('Hydroxide mixture (measured)','Real scan of 10% NiO, 20% La(OH)₃ and 70% TiO₂ by weight, from the Dara project (MIT licence)',f('NiO_0p1031'),['Ni','La','Ti','O','H'],{src:'Cu',ka2:true,lo:10});
fs.writeFileSync(out+'/examples.js','globalThis.EXAMPLES = [\n'+ex.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n');
