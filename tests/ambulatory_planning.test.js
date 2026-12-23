const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function setup(){
 // DOM double for navigation and input wiring; layout needs browser validation.
 const unescape=s=>String(s??'').replace(/&amp;|&lt;|&gt;|&quot;|&#39;/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[x]));
 class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.style={removeProperty(){}};this.hidden=true;this.nodes=new Map();this.children=[];this.handlers={};this.dataset={};this.value='';this.checked=false;}
  set innerHTML(html){
   this.html=html;this.nodes.clear();this.children=[];
   for(const match of html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g))this.nodes.set('#'+match[1],new Element());
   for(const m of html.matchAll(/<(input|select|textarea|button)\b([^>]*data-plan-[^>]*)>(?:([^<]*)<\/textarea>)?/g)){
    const el=new Element(m[1]),attrs=m[2];
    for(const a of attrs.matchAll(/data-plan-([\w-]+)="([^"]*)"/g)){
     const k='plan'+a[1].split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join('');
     el.dataset[k]=unescape(a[2]);
    }
    el.value=unescape(attrs.match(/\bvalue="([^"]*)"/)?.[1]??m[3]??'');
    if(el.tagName==='SELECT'){
     const options=html.slice(m.index+m[0].length).split('</select>')[0];
     el.value=unescape(options.match(/value="([^"]*)"\s+selected/)?.[1]||'');
    }
    const key=el.dataset.planIndex!==undefined?'[data-plan-index="'+el.dataset.planIndex+'"][data-plan-field="'+el.dataset.planField+'"]':
     el.dataset.planMeta!==undefined?'[data-plan-meta="'+el.dataset.planMeta+'"]':
     el.dataset.planProposal!==undefined?'proposal:'+el.dataset.planProposal+':'+el.value:
     el.dataset.planImport!==undefined?'import:'+el.dataset.planImport:
     el.dataset.planRemove!==undefined?'remove:'+el.dataset.planRemove:'unknown';
    this.nodes.set(key,el);
   }
   for(const m of html.matchAll(/<input[^>]+data-sim-number="([^"]+)"[^>]*>/g)){
    const e=new Element('input');e.dataset.simNumber=m[1];e.value=unescape(m[0].match(/\bvalue="([^"]*)"/)?.[1]);this.nodes.set('[data-sim-number="'+m[1]+'"]',e);
   }
   for(const m of html.matchAll(/data-sim-manual="([^"]+)"/g))this.nodes.set('[data-sim-manual="'+m[1]+'"]',new Element());
  }
  get innerHTML(){return this.html||'';}
  querySelector(sel){return sel===':scope > .result-screen-navigation'?{}:this.nodes.get(sel)||this.children.find(e=>sel==='#'+e.id)||this.children.map(e=>e.querySelector(sel)).find(Boolean)||null;}
  querySelectorAll(sel){
   const all=[...this.nodes.values(),...this.children.flatMap(e=>e.querySelectorAll(sel))];
   if(sel==='[data-plan-field],[data-plan-meta]')return all.filter(n=>n.dataset.planField!==undefined||n.dataset.planMeta!==undefined);
   if(sel==='[data-plan-index][data-plan-field]')return all.filter(n=>n.dataset.planIndex!==undefined&&n.dataset.planField!==undefined);
   if(sel==='[data-plan-import]')return all.filter(n=>n.dataset.planImport!==undefined);
   if(sel==='[data-plan-remove]')return all.filter(n=>n.dataset.planRemove!==undefined);
   const p=sel.match(/^\[data-plan-proposal="([^"]+)"\]:checked$/);if(p)return all.filter(n=>n.dataset.planProposal===p[1]&&n.checked);
   if(sel==='[data-sim-number]')return all.filter(n=>n.dataset.simNumber);
   return [];
  }
  append(...children){this.children.push(...children);}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(){} removeAttribute(){} scrollIntoView(){}
  click(){this.clicked=true;}
 }
 const nodes=new Map();
 const document={readyState:'loading',createElement:t=>new Element(t),getElementById(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);},querySelectorAll(){return [];},addEventListener(){}};
 const c=vm.createContext({document,console,addEventListener(){},scrollTo(){}});
 c.window=c;c.MAPODialog={alert(msg){throw Error(msg);}};
 for(const file of ['mapo.js','app.js','ambulatory_st.js','ambulatory_sp.js','mobilizations.js','ambulatory_exposure.js','study_io.js','multi_room.js','mapo_simulation.js','mapo_planning.js','result_screens.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file),'utf8'),c,{filename:file});
 }
 return {c,nodes};
}
function sample(){
 return {empresa:'Empresa de prueba',centroTrabajo:'Centro A',unidad:'Servicio A',fecha:'2026-12-23',accesosDiariosTotales:4,nc:2,pc:2,op:2,
  ambulatoryMobilizations:{ST:{groups:[2,0],tasks:{stretcher_exam:[2,0,0,0]},custom:[]},SPPC:{groups:[2,0],tasks:{bed_exam:[2,0,0,0]},custom:[]},SPNC:{absent:true}},
  ambulatoryFB:{camillas:[{name:'Camilla A',units:3,flags:[true,true,true,true]}],sillas:[{name:'Silla A',units:2,flags:[true,true,true,true,true,true]}]},
  ambulatoryFA:{consultas:[{name:'Consulta A',units:2,flags:[true,true,true,true,true,true]}],habitaciones:[{name:'Habitación A',units:1,flags:[true,true,true,true,true]}]},
  ambulatoryFF:{total:10,training:false,practice:true,info:true,verified:true,informed:10,infoEffective:true},
  bathTypes:[{name:'Baño no puntuable',units:1,space:true}]};
}
const factors=p=>new Set(Array.from(p,x=>x.factor));
function allAssisted(api,form){return Object.fromEntries(Array.from(api.mobilizationRows(form)).map(r=>[r.key,r.total]));}
test('Planificación: propuestas por FST, FSP, FB, FA y FF según evaluación, sin requisitos hospitalarios',()=>{
 const {c}=setup(),api=c.MAPOPlanning,f=sample(),before=JSON.stringify(f);
 const proposals=api.assessmentProposals(f);
 assert.deepEqual(factors(proposals),new Set(['FST','FSP','FB','FA','FF']));
 const t=proposals.map(p=>p.medida).join(' ');
 assert.match(t,/ATTPERST igual o superior al 90 %/);assert.match(t,/ATTPERSP igual o superior al 90 %/);
 assert.match(t,/6 horas/);assert.match(t,/75 %/);assert.match(t,/90 cm/);assert.match(t,/120 cm/);assert.match(t,/15 cm/);assert.match(t,/85 cm/);
 assert.doesNotMatch(t,/residentes|una grúa por cada ocho|3 horas prácticas|Baño no puntuable/);
 assert.ok(proposals.some(p=>p.description.includes('Camilla A')));
 assert.equal(JSON.stringify(f),before);
 // Una deficiencia concreta sigue siendo informativa, aunque la puntuación
 // ponderada del factor se encuentre en el tramo irrelevante.
 f.ambulatoryFB.camillas[0].flags=[true,false,false,false];f.ambulatoryFB.sillas[0].flags=[false,false,false,false,false,false];
 assert.equal(c.MAPOAmbulatoryExposure.calculate(f).FB.level,'Irrelevante');
 assert.equal(api.assessmentProposals(f).filter(p=>p.factor==='FB').length,1);
});
test('Planificación: ausencia y factores pendientes, formación adaptada al motivo de inadecuación',()=>{
 const {c}=setup(),api=c.MAPOPlanning,f=sample();
 assert.equal(api.assessmentProposals({accesosDiariosTotales:0,nc:0,pc:0,op:0}).length,0);
 f.ambulatoryFF={total:10,training:true,practice:false,info:false,verified:false,months:25,hours:6,trained:8,courseTheoryPractice:true,courseAidPractice:true,courseOrganizedByCenter:true};
 const verify=api.assessmentProposals(f).find(p=>p.factor==='FF');
 assert.match(verify.medida,/Verificar la eficacia de la formación específica ya realizada/);
 f.ambulatoryFF.months=10;f.ambulatoryFF.trained=5;
 assert.match(api.assessmentProposals(f).find(p=>p.factor==='FF').medida,/Ampliar la cobertura/);
 f.ambulatoryFF.hours=null;assert.equal(api.assessmentProposals(f).some(p=>p.factor==='FF'),false);
});
test('Planificación: orden multiservicio no fija la prioridad de las medidas; respeta empates y centros',()=>{
 const {c}=setup(),api=c.MAPOPlanning,f=sample(),other=sample();
 other.ambulatoryMobilizations.ST.tasks.stretcher_exam=[4,0,0,0];
 let ctx=api.planContext(f,[{name:'A',formData:f},{name:'B',formData:other}],0);assert.equal(ctx.result.nivel,'Alto');assert.equal(ctx.order,'2');
 other.ambulatoryMobilizations.ST.tasks.stretcher_exam=[2,0,0,0];
 ctx=api.planContext(f,[{name:'A',formData:f},{name:'B',formData:other}],0);assert.equal(ctx.order,'1');
 ctx=api.planContext(f,[{name:'A',formData:f},{name:'B',formData:{}}],0);assert.equal(ctx.order,'1 (provisional)');
 other.centroTrabajo='Otro centro';assert.equal(api.planContext(f,[{name:'A',formData:f},{name:'B',formData:other}],0).order,'No asignada');
 assert.equal(api.planContext(f).order,'No procede — servicio único');
 const plan={medidas:[]};api.importProposals(plan,api.assessmentProposals(f));
 assert.ok(plan.medidas.every(m=>m.prioridad===''&&m.fechaPrevista===''&&m.fechaRealizacion===''&&m.responsable===''&&m.presupuesto===''));
 assert.equal(api.pendingPriorities(plan),plan.medidas.length);
});
test('Planificación: importar mejoras simuladas de los cinco factores y Op, no empeoramientos',()=>{
 const {c}=setup(),api=c.MAPOPlanning,sim=c.MAPOSimulation,f=sample(),before=JSON.stringify(f);
 const flags=Object.fromEntries(Array.from(sim.registryRows(f)).flatMap(r=>r.flags.map(flag=>[flag.key,false])));
 const ff={'ff:training':true,'ff:months':12,'ff:hours':6,'ff:trained':10,'ff:courseTheoryPractice':true,'ff:courseAidPractice':true,'ff:courseOrganizedByCenter':true,'ff:courseEffective':true};
 const scenario=sim.evaluate(f,{...allAssisted(sim,f),...flags,...ff,op:4});
 const proposals=api.simulationProposals(scenario);
 assert.deepEqual(factors(proposals),new Set(['FST','FSP','FB','FA','FF','Op']));
 assert.equal(scenario.simulated.nivel,'Irrelevante');
 assert.ok(proposals.find(p=>p.factor==='FST').medida.includes('100,00 %'));
 assert.ok(proposals.find(p=>p.factor==='Op').medida.includes('2,00 a 4,00'));
 const worse=sim.evaluate(scenario.form,{...Object.fromEntries(Array.from(sim.mobilizationRows(scenario.form)).map(r=>[r.key,0])),'ff:hours':3,op:1,[sim.registryRows(scenario.form)[0].flags[0].key]:true});
 assert.equal(api.simulationProposals(worse).length,0);
 assert.equal(JSON.stringify(f),before);
});
test('Planificación: importación seleccionada, sin duplicados ni sobrescribir edición; contrato de columnas Word',()=>{
 const {c}=setup(),api=c.MAPOPlanning,f=sample(),p={medidas:[]};
 const proposals=api.assessmentProposals(f);
 assert.equal(api.importProposals(p,[proposals[0]]),1);
 const first=p.medidas[0];first.medida='Medida revisada por técnico';first.prioridad='Alta';first.fechaPrevista='2027-01-15';first.presupuesto='0,00 €';first.fechaRealizacion='2027-01-20';first.responsable='Responsable A';first.medidaHtml='<b>Medida revisada por técnico</b>';
 assert.equal(api.importProposals(p,[proposals[0]]),0);assert.equal(first.medida,'Medida revisada por técnico');
 assert.equal(api.importProposals(p,[proposals[1]]),1);assert.equal(api.pendingPriorities(p),1);
 p.alternativas='Alternativa técnica';p.aprobadoPor='Persona A';p.fechaAprobacion='2027-01-21';
 f.planificacionPreventiva=p;
 const before=JSON.stringify(f),doc=api.reportData(f);
 assert.equal(JSON.stringify(doc.headers),JSON.stringify(['Riesgo/aspecto deficiente','Prioridad','Medida propuesta','Fecha prevista aplicación','Presupuesto','Fecha de realización','Responsable']));
 assert.equal(doc.rows.length,2);assert.match(doc.rows[0][0],/FST/);
 assert.equal(JSON.stringify(doc.rows[0].slice(1)),JSON.stringify(['Alta','Medida revisada por técnico','15/01/2027','0,00 €','20/01/2027','Responsable A']));
 assert.equal(doc.rows[1][1],'');assert.equal(doc.fechaEvaluacion,'23/12/2026');
 assert.equal(doc.alternativas,'Alternativa técnica');assert.equal(doc.aprobadoPor,'Persona A');assert.equal(doc.fechaAprobacion,'21/01/2027');
 assert.equal(JSON.stringify(f),before);
 p.medidas.splice(0,1);assert.equal(api.importProposals(p,[proposals[0]]),1);
});
test('Planificación: navegación desde simulación, edición, guardado JSON y aislamiento por servicio',()=>{
 const {c,nodes}=setup(),api=c.MAPOPlanning,sim=c.MAPOSimulation,roomOne={name:'Servicio A',formData:sample()},roomTwo={name:'Servicio B',formData:sample()};
 const mr=c.MAPOMultiRoom;mr.state.rooms=[roomOne,roomTwo];mr.state.study='hospitalizacion';mr.state.active=0;mr.restoreCurrentRoom();
 assert.equal(c.MAPOResultScreens.showSimulation(),true);
 const simHost=nodes.get('mapoSimulation').querySelector('#simContent'),[row]=sim.mobilizationRows(c.MAPOReportState().form),input=simHost.querySelector('[data-sim-number="'+row.key+'"]');
 input.value=String(row.total);input.handlers.input();
 assert.equal(simHost.querySelector('#simToPlan').onclick(),true);
 const panel=nodes.get('planningPanel'),host=panel.querySelector('#planContent');
 assert.equal(panel.hidden,false);assert.equal(nodes.get('mapoSimulation').hidden,true);
 assert.match(host.innerHTML,/Propuestas derivadas de la simulación/);
 assert.match(host.innerHTML,/Orden de intervención entre servicios/);
 // Introducir únicamente una propuesta, asignar prioridad y demás campos.
 host.querySelector('proposal:simulation:0').checked=true;host.querySelector('import:simulation').onclick();
 let plan=c.MAPOReportState().form.planificacionPreventiva;assert.equal(plan.medidas.length,1);assert.equal(plan.medidas[0].factor,'FST');
 for(const [key,value] of Object.entries({medida:'Medida seleccionada y revisada',prioridad:'Media',fechaPrevista:'2027-02-01',presupuesto:'100,00 €',fechaRealizacion:'',responsable:'Persona responsable'})){
  const field=host.querySelector('[data-plan-index="0"][data-plan-field="'+key+'"]');assert.ok(field,key);field.value=value;field.handlers.input();
 }
 const approved=host.querySelector('[data-plan-meta="aprobadoPor"]');approved.value='Aprobación A';approved.handlers.input();
 assert.equal(roomOne.formData.planificacionPreventiva.medidas[0].medida,'Medida seleccionada y revisada');
 assert.equal(roomOne.formData.planificacionPreventiva.medidas[0].prioridad,'Media');assert.equal(roomOne.lastResult.nivel,'Alto');
 assert.equal(c.MAPOReportState().result.nivel,'Alto');
 assert.equal(api.pendingPriorities(plan),0);
 host.querySelector('#planSaveJson').onclick();assert.equal(nodes.get('saveStudy').clicked,true);
 const snapshot=mr.snapshotMulti();assert.equal(snapshot.rooms[0].formData.planificacionPreventiva.medidas[0].presupuesto,'100,00 €');
 assert.equal(snapshot.rooms[1].formData.planificacionPreventiva,undefined);
 mr.state.active=1;mr.restoreCurrentRoom();assert.equal(c.MAPOResultScreens.showPlanning(),true);
 assert.equal(c.MAPOReportState().form.planificacionPreventiva.medidas.length,0);
 // Reabrir tras serializar el estudio. Los datos no deben depender del DOM.
 mr.state.rooms=JSON.parse(JSON.stringify(snapshot.rooms));mr.state.active=0;mr.restoreCurrentRoom();
 assert.equal(c.MAPOResultScreens.showPlanning(),true);plan=c.MAPOReportState().form.planificacionPreventiva;
 assert.equal(plan.medidas[0].responsable,'Persona responsable');assert.equal(plan.aprobadoPor,'Aprobación A');
 host.querySelector('remove:0').onclick();assert.equal(plan.medidas.length,0);assert.equal(mr.state.rooms[0].formData.planificacionPreventiva.medidas.length,0);
});
if(process.env.MAPO_TEST_JSON)test('Planificación con el JSON aportado: propuestas, mejoras y datos reales sin alterar resultado',()=>{
 const {c}=setup(),api=c.MAPOPlanning,sim=c.MAPOSimulation,data=JSON.parse(fs.readFileSync(process.env.MAPO_TEST_JSON,'utf8')),f=data.rooms[0].formData,before=JSON.stringify(f);
 const ctx=api.planContext(f,data.rooms,0);assert.equal(ctx.result.nivel,'Alto');assert.equal(ctx.result.STP,74);assert.equal(c.formatMapoNumber(ctx.result.F),'7,22');assert.equal(ctx.order,'No procede — servicio único');
 const proposals=api.assessmentProposals(f);assert.deepEqual(factors(proposals),new Set(['FST','FSP','FB','FA','FF']));
 assert.equal(proposals.length,5);assert.match(proposals.find(p=>p.factor==='FB').description,/TIPO 1/);assert.match(proposals.find(p=>p.factor==='FA').description,/CONSULTA/);
 const scenario=sim.evaluate(f,allAssisted(sim,f)),improvements=api.simulationProposals(scenario);
 assert.deepEqual(factors(improvements),new Set(['FST','FSP']));assert.equal(scenario.simulated.nivel,'Irrelevante');
 const p={medidas:[]};assert.equal(api.importProposals(p,proposals),5);assert.equal(api.pendingPriorities(p),5);assert.equal(api.importProposals(p,proposals),0);
 const report=api.reportData({...f,planificacionPreventiva:p});assert.equal(report.rows.length,5);assert.ok(report.rows.every(row=>row[1]===''&&row[3]===''&&row[4]===''&&row[5]===''&&row[6]===''));
 assert.equal(JSON.stringify(f),before);
 console.log('JSON planificación:',JSON.stringify({nivel:ctx.result.nivel,STP:ctx.result.STP,F:ctx.result.F,propuestas:proposals.map(p=>p.factor),mejoras:improvements.map(p=>p.factor),prioridadesPendientes:api.pendingPriorities(p)}));
});
