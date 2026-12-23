const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function setup(){
 // Lightweight DOM double for wiring tests, not a browser or layout test.
 class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.style={removeProperty(){}};this.hidden=true;this.nodes=new Map();this.children=[];this.handlers={};this.dataset={};}
  set innerHTML(html){
   this.html=html;this.nodes.clear();this.children=[];
   for(const match of html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g))this.nodes.set('#'+match[1],new Element());
   for(const match of html.matchAll(/<input[^>]+data-sim-number="([^"]+)"[^>]*>/g)){
    const e=new Element('input');e.dataset.simNumber=match[1];e.value=match[0].match(/\bvalue="([^"]*)"/)?.[1]||'';this.nodes.set('[data-sim-number="'+match[1]+'"]',e);
   }
   for(const match of html.matchAll(/data-sim-manual="([^"]+)"/g))this.nodes.set('[data-sim-manual="'+match[1]+'"]',new Element());
  }
  get innerHTML(){return this.html||'';}
  querySelector(sel){return sel===':scope > .result-screen-navigation'?{}:this.nodes.get(sel)||this.children.find(e=>sel==='#'+e.id)||null;}
  querySelectorAll(sel){if(sel==='[data-sim-number]')return [...this.nodes.values()].filter(e=>e.dataset.simNumber);return [];}
  append(...children){this.children.push(...children);}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(){} removeAttribute(){} scrollIntoView(){}
 }
 const elements=new Map(),document={readyState:'loading',createElement:t=>new Element(t),getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},querySelectorAll(){return [];},addEventListener(){}};
 const c=vm.createContext({document,console,addEventListener(){},scrollTo(){}});
 c.window=c;c.MAPODialog={alert(msg){throw Error(msg);}};
 for(const file of ['mapo.js','app.js','ambulatory_st.js','ambulatory_sp.js','mobilizations.js','ambulatory_exposure.js','mapo_simulation.js','result_screens.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file),'utf8'),c,{filename:file});
 }
 return {c,elements};
}
function sample(){
 return {accesosDiariosTotales:6,nc:4,pc:2,op:2,
  ambulatoryMobilizations:{ST:{groups:[1.5,2.5],tasks:{stretcher_exam:[1,0,1,1]},custom:[{id:'custom_0',name:'Otra transferencia',counts:[0,2,2,0]}]},SPPC:{groups:[0.5,1.5],tasks:{bed_exam:[2,0,1,1]},custom:[]},SPNC:{groups:[2,2],tasks:{turning:[1,0,0,1]},custom:[]}},
  ambulatoryFB:{camillas:[{name:'Camilla A',units:3,flags:[true,true,true,true]}],sillas:[{name:'Silla A',units:2,flags:[true,true,true,true,true,true]}]},
  ambulatoryFA:{consultas:[{name:'Consulta A',units:2,flags:[true,true,true,true,true,true]}],habitaciones:[{name:'Habitación A',units:1,flags:[true,true,true,true,true]}]},
  ambulatoryFF:{total:10,training:false,practice:true,info:true,verified:true,informed:10,infoEffective:true},
  bathTypes:[{name:'Baño no puntuable',units:1,space:true}]};
}
const assisted=(api,form,kind)=>Object.fromEntries(Array.from(api.mobilizationRows(form)).filter(r=>!kind||r.kind===kind).map(r=>[r.key,r.total]));
test('Simulación: conserva grupos, accesos, tareas personalizadas, ST/SP/STP y original sin mutar',()=>{
 const {c}=setup(),api=c.MAPOSimulation,f=sample(),before=JSON.stringify(f);
 const a=api.evaluate(f,{});assert.equal(a.changes.length,0);assert.equal(a.original.nivel,'Alto');assert.deepEqual(a.original,a.simulated);
 const b=api.evaluate(f,assisted(api,f,'ST'));
 assert.equal(b.simulated.nivel,'Medio');assert.equal(b.simulated.ATTPERST,100);assert.equal(b.simulated.FST.level,'Irrelevante');
 assert.equal(b.simulated.ATTPERSP,a.original.ATTPERSP);assert.equal(b.simulated.FSP.level,'Alta');
 const d=api.evaluate(f,assisted(api,f));assert.equal(d.simulated.nivel,'Irrelevante');assert.equal(d.simulated.ATTPERSP,100);
 for(const x of [a,b,d]){
  for(const key of ['ST','SP','STP','na','nc','pc','op','F'])assert.equal(x.original[key],x.simulated[key],key);
  for(const key of ['ST','SPPC','SPNC'])assert.equal(JSON.stringify(x.form.ambulatoryMobilizations[key].groups),JSON.stringify(f.ambulatoryMobilizations[key].groups));
  assert.equal(x.simulated.mapo,undefined);
 }
 assert.equal(JSON.stringify(d.form.ambulatoryMobilizations.ST.custom[0].counts),'[0,2,0,2]');
 assert.ok(d.changes.some(x=>x.description.includes('Otra transferencia')));
 assert.equal(JSON.stringify(f),before);
});
test('Simulación: exactitud de los umbrales, posibilidad de empeorar y límites de recuentos',()=>{
 const {c}=setup(),api=c.MAPOSimulation;
 const f=sample();f.nc=1;f.pc=0;f.accesosDiariosTotales=1;f.ambulatoryMobilizations={ST:{groups:[1,0],tasks:{stretcher_exam:[10,0,0,0]},custom:[]},SPNC:{absent:true}};
 const [row]=api.mobilizationRows(f);
 for(const [aided,level,fst] of [[4,'Alto','Alta'],[5,'Alto','Media'],[8,'Alto','Media'],[9,'Irrelevante','Irrelevante'],[10,'Irrelevante','Irrelevante']]){
  const r=api.evaluate(f,{[row.key]:aided}).simulated;assert.equal(r.nivel,level);assert.equal(r.FST.level,fst);assert.equal(r.ATTPERSP,null);
 }
 f.ambulatoryMobilizations.ST.tasks.stretcher_exam=[1,9,0,0];
 assert.equal(api.evaluate(f,{[row.key]:8}).simulated.nivel,'Alto');
 for(const bad of [-1,11,1.5,null,'3',Infinity])assert.throws(()=>api.evaluate(f,{[row.key]:bad}),/número entero.*entre 0 y 10/);
 assert.throws(()=>api.evaluate(f,{nc:0}),/cambios que ya no corresponden/);
 assert.throws(()=>api.evaluate(f,{op:0}),/Op debe ser mayor/);
 assert.throws(()=>api.evaluate(f,{op:-1}),/Op simulado/);
 assert.throws(()=>api.evaluate({...f,op:null}, {op:2}),/Op debe ser mayor/);
});
test('Simulación: FB, FA, FF y Op se recalculan sin cambiar la exposición; formación no se presume adecuada',()=>{
 const {c}=setup(),api=c.MAPOSimulation,f=sample(),before=JSON.stringify(f);
 const flags=Object.fromEntries(Array.from(api.registryRows(f)).flatMap(r=>r.flags.map(flag=>[flag.key,false])));
 const ff={'ff:training':true,'ff:months':24,'ff:hours':6,'ff:trained':8,'ff:courseTheoryPractice':true,'ff:courseAidPractice':true,'ff:courseOrganizedByCenter':true,'ff:courseEffective':true};
 const r=api.evaluate(f,{...flags,...ff,op:4});
 assert.equal(r.original.nivel,'Alto');assert.equal(r.simulated.nivel,'Alto');
 assert.equal(r.original.FB.level,'Alta');assert.equal(r.simulated.FB.level,'Irrelevante');assert.equal(r.simulated.FB.SRCLL,0);
 assert.equal(r.original.FA.level,'Alta');assert.equal(r.simulated.FA.level,'Irrelevante');assert.equal(r.simulated.FA.PMAMB,0);
 assert.equal(r.original.FF.level,'Alta');assert.equal(r.simulated.FF.level,'Irrelevante');assert.equal(r.simulated.FF.coverage,80);
 assert.equal(r.simulated.F,r.original.STP/4);assert.equal(r.simulated.F,r.original.F/2);assert.equal(r.simulated.STP,r.original.STP);
 assert.equal(api.evaluate(f,{...ff,'ff:hours':5}).simulated.FF.level,'Alta');
 assert.equal(api.evaluate(f,{...ff,'ff:trained':5}).simulated.FF.level,'Media');
 assert.equal(api.evaluate(f,{...ff,'ff:months':25,'ff:courseEffective':false}).simulated.FF.level,'Alta');
 assert.equal(api.evaluate(f,{'ff:training':true}).simulated.FF.errors.length>0,true);
 assert.equal(api.evaluate(f,{'ff:training':false,'ff:trained':10}).changes.length,0,'No declarar cambios en campos de formación no aplicables');
 assert.equal(JSON.stringify(r.form.bathTypes),JSON.stringify(f.bathTypes));
 assert.equal(JSON.stringify(f),before);
});
test('Simulación: ausencias justificadas y factores pendientes no se convierten en resultados favorables',()=>{
 const {c}=setup(),api=c.MAPOSimulation;
 const f={accesosDiariosTotales:0,nc:0,pc:0,op:0,ambulatoryFF:{total:0},ambulatoryFB:{camillasAbsent:true,sillasAbsent:true},ambulatoryFA:{consultasAbsent:true,habitacionesAbsent:true}};
 const r=api.evaluate(f,{});assert.equal(r.simulated.nivel,'Ausente');assert.equal(r.simulated.F,null);assert.equal(r.simulated.FST.level,null);assert.equal(r.simulated.FSP.level,null);assert.equal(r.simulated.FB.level,null);assert.equal(r.simulated.FA.level,null);assert.equal(r.simulated.FF.level,null);
 assert.equal(api.mobilizationRows(f).length,0);
 const s=sample();delete s.ambulatoryFB;delete s.ambulatoryFA;
 const pending=api.evaluate(s,assisted(api,s));
 assert.equal(pending.simulated.nivel,'Irrelevante');assert.ok(pending.simulated.FB.errors.length);assert.ok(pending.simulated.FA.errors.length);assert.equal(pending.simulated.FB.level,undefined);
});
test('Simulación: navegación, recálculo, restablecer, aislamiento por servicio y actualización del original',()=>{
 const {c,elements}=setup(),api=c.MAPOSimulation,f=sample(),other=sample();
 c.roomOne={name:'Servicio A',formData:f};c.roomTwo={name:'Servicio B',formData:other};
 c.MAPOMultiRoom={state:{rooms:[c.roomOne,c.roomTwo],active:0}};
 c.fixture=f;vm.runInContext("selectedStudy='hospitalizacion';formData=fixture",c);
 assert.equal(c.MAPOResultScreens.showSimulation(),true);
 const panel=elements.get('mapoSimulation'),host=panel.querySelector('#simContent'),summary=host.querySelector('#simComparison');
 assert.equal(panel.hidden,false);assert.equal(elements.get('result').hidden,true);
 assert.match(host.innerHTML,/Simulación de mejoras MAPO — Servicio A/);
 assert.match(host.innerHTML,/Factor ambiente\/entorno/);assert.match(host.innerHTML,/registry-questions room-question-grid/);
 assert.match(summary.innerHTML,/Exposición simulada/);assert.doesNotMatch(summary.innerHTML,/índice MAPO/);
 const [row]=api.mobilizationRows(f),input=host.querySelector('[data-sim-number="'+row.key+'"]');
 input.value=String(row.total);input.handlers.input();
 assert.match(summary.innerHTML,/Escenario modificado/);
 assert.equal(host.querySelector('[data-sim-manual="'+row.key+'"]').textContent,'0,00');
 host.querySelector('#recalcMapoSimulation').onclick();
 assert.match(summary.innerHTML,/Resumen de cambios simulados/);
 assert.ok(api.getProposedChanges().length);assert.equal(api.getReportResult().mapo,undefined);
 assert.ok(api.getReportResult().LTA>c.MAPOReportState().result.LTA);
 input.value='';input.handlers.input();host.querySelector('#recalcMapoSimulation').onclick();
 assert.match(summary.innerHTML,/número entero/);assert.equal(api.getReportResult(),null);
 input.value=String(row.total);input.handlers.input();host.querySelector('#recalcMapoSimulation').onclick();
 const modified=api.getReportResult().LTA;
 c.MAPOMultiRoom.state.active=1;c.fixture=other;vm.runInContext("formData=fixture",c);
 assert.equal(c.MAPOResultScreens.showSimulation(),true);assert.equal(api.getReportResult(),null);
 c.MAPOMultiRoom.state.active=0;c.fixture=f;vm.runInContext("formData=fixture",c);
 assert.equal(c.MAPOResultScreens.showSimulation(),true);assert.equal(api.getReportResult().LTA,modified);
 host.querySelector('#resetMapoSimulation').onclick();assert.equal(api.getReportResult(),null);
 const input2=host.querySelector('[data-sim-number="'+row.key+'"]');input2.value=String(row.total);input2.handlers.input();
 f.op=3;assert.equal(api.getReportResult(),null);assert.equal(c.MAPOResultScreens.showSimulation(),true);
 assert.match(host.innerHTML,/Los datos de la evaluación han cambiado/);assert.equal(api.getReportResult(),null);
});
if(process.env.MAPO_TEST_JSON)test('Simulación con el JSON aportado: Alto → Medio → Irrelevante y frecuencia',()=>{
 const {c}=setup(),api=c.MAPOSimulation,f=JSON.parse(fs.readFileSync(process.env.MAPO_TEST_JSON,'utf8')).rooms[0].formData,before=JSON.stringify(f);
 const initial=api.evaluate(f,{}).original;assert.equal(initial.ST,30);assert.equal(initial.SP,44);assert.equal(initial.STP,74);assert.equal(initial.F,74/10.25);assert.equal(initial.nivel,'Alto');
 // Convertir los dos levantamientos manuales del grupo NC 2 (7 accesos)
 // y conservar el levantamiento manual del grupo NC 1 (3 accesos).
 const st=Object.fromEntries(Array.from(api.mobilizationRows(f)).filter(r=>r.kind==='ST'&&r.group===1).map(r=>[r.key,r.total]));
 const middle=api.evaluate(f,st).simulated;assert.equal(middle.ATTPERST,90);assert.equal(middle.ATTPERSP,50);assert.equal(middle.nivel,'Medio');
 const sp=Object.fromEntries(Array.from(api.mobilizationRows(f)).filter(r=>r.kind!=='ST').map(r=>[r.key,r.total]));
 const both=api.evaluate(f,{...st,...sp}).simulated;assert.equal(both.ATTPERST,90);assert.equal(both.ATTPERSP,100);assert.equal(both.nivel,'Irrelevante');
 for(const r of [initial,middle,both]){assert.equal(r.STP,74);assert.equal(r.F,74/10.25);}
 const newOp=api.evaluate(f,{...st,...sp,op:12}).simulated;assert.equal(newOp.nivel,'Irrelevante');assert.equal(c.formatMapoNumber(newOp.F),'6,17');
 const registry=Object.fromEntries(Array.from(api.registryRows(f)).flatMap(row=>row.flags.map(flag=>[flag.key,false])));
 const allFactors=api.evaluate(f,{...registry,'ff:training':true,'ff:months':12,'ff:hours':6,'ff:trained':15,'ff:courseTheoryPractice':true,'ff:courseAidPractice':true,'ff:courseOrganizedByCenter':true,'ff:courseEffective':true}).simulated;
 assert.equal(allFactors.nivel,'Alto');assert.equal(allFactors.FB.level,'Irrelevante');assert.equal(allFactors.FA.level,'Irrelevante');assert.equal(allFactors.FF.level,'Irrelevante');
 assert.equal(JSON.stringify(f),before);
 console.log('JSON simulación:',JSON.stringify([initial,middle,both,newOp,allFactors].map(r=>({nivel:r.nivel,ST:r.ST,SP:r.SP,STP:r.STP,LTA:r.LTA,LPA:r.LPA,ATTPERST:r.ATTPERST,ATTPERSP:r.ATTPERSP,F:r.F,FB:r.FB.level,FA:r.FA.level,FF:r.FF.level}))));
});
