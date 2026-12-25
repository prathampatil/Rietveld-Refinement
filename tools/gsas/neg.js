// file checks: each bad input must be refused with a clear message, each good one accepted
require('/tmp/app/src/engine.js');const fs=require('fs');XRD.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const T=(n,f,bad)=>{let m='accepted',ok=true;try{const v=f();m='accepted '+(typeof v==='string'?v:'')}catch(e){m=e.message;ok=false}console.log(ok!==bad?'ok ':'BAD',n,'->',m)};
const D='/home/user/cedergrouphub/dara/dataset/precursor_mixture/',x=fs.readFileSync(D+fs.readdirSync(D)[0],'utf8'),scan=x.match(/<scan [\s\S]*<\/scan>/)[0];
const one=XRD.parsePattern(x);
T('xrdml repeat',()=>{const p=XRD.parsePattern(x.replace(scan,scan+scan));return 'sum ratio '+p.y[50]/one.y[50]},false);
T('xrdml mixed',()=>XRD.parsePattern(x.replace(scan,scan+scan.replace(/<endPosition>[^<]+/,'<endPosition>50'))),true);
const g=(a,b,s)=>{let o='';for(let v=a;v<b;v+=s)o+=v.toFixed(3)+' '+(100+(v*37%11|0))+'\n';return o};
T('gap',()=>XRD.parsePattern(g(10,30,.02)+g(40,60,.02)),true);T('small gap',()=>XRD.parsePattern(g(10,30,.02)+g(30.1,60,.02)),false);T('uneven',()=>XRD.parsePattern(g(10,30,.02)+g(30,60,.04)),false);
T('flat',()=>{const p=XRD.parsePattern(g(10,30,.02));XRD.prepare(p.x,p.y.map(()=>5))},true);T('tiny range',()=>XRD.prepare(one.x,one.y,{min:20,max:20.1}),true);
const c=fs.readFileSync('/tmp/app/cif/4320499.cif','latin1');T('cif',()=>'mass '+XRD.massOf(XRD.parseCif(c,'a')),false);
const M=(h,a,ops=1)=>`data_x\n_cell_length_a 4.2\n_cell_length_b 4.2\n_cell_length_c 4.2\n_cell_angle_alpha 90\n_cell_angle_beta 90\n_cell_angle_gamma 90\n${h}\n${ops?"loop_\n_symmetry_equiv_pos_as_xyz\n'x,y,z'\n":''}loop_\n_atom_site_label\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\n_atom_site_occupancy\n${a}\n`;
T('plain',()=>XRD.parseCif(M('',"Ni1 0 0 0 1")),false);T('no position',()=>XRD.parseCif(M('',"Ni1 0 0 0 1\nO1 ? ? ? 1")),true);T('occupancy 2',()=>XRD.parseCif(M('',"Ni1 0 0 0 2")),true);T('no symmetry given',()=>XRD.parseCif(M("_symmetry_space_group_name_H-M 'F m -3 m'","Ni1 0 0 0 1",0)),true);T('P1 without ops',()=>XRD.parseCif(M("_symmetry_space_group_name_H-M 'P 1'","Ni1 0 0 0 1",0)),false);T('bad cell',()=>XRD.parseCif(M('',"Ni1 0 0 0 1").replace('beta 90','beta 0')),true);
// how many of the 6000 structure files now fail that did not before?
const base={};globalThis.XRD=null;require('/mnt/project-files/rietveld-app/src/engine.js');const old=globalThis.XRD;old.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
delete require.cache[require.resolve('/tmp/app/src/engine.js')];require('/tmp/app/src/engine.js');const nw=globalThis.XRD;nw.setScattering(JSON.parse(fs.readFileSync('/tmp/app/sf.json')));
const lib=JSON.parse(fs.readFileSync('/tmp/app/library.json')).phases,inlib=new Set(lib.map(p=>String(p.cod)));let n=0,why={},il=[];
for(const f of fs.readdirSync('/tmp/app/cif')){const t=fs.readFileSync('/tmp/app/cif/'+f,'latin1');let a;try{a=old.parseCif(t)}catch(e){continue}n++;try{nw.parseCif(t)}catch(e){const k=e.message.replace(/Atom \S+/,'Atom').slice(0,60);why[k]=(why[k]||0)+1;if(inlib.has(f.replace('.cif','')))il.push(f+' '+a.f+' '+e.message)}}
console.log('files read before',n,'refused now',why,'in library:',il.length,il.slice(0,40).join('\n'));
