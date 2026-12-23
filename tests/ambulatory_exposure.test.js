const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function context(){
 const elements=new Map();
 const document={readyState:'loading',
  getElementById(id){if(!elements.has(id))elements.set(id,{style:{},textContent:'',hidden:true,addEventListener(){}});return elements.get(id);},
  querySelectorAll(){return [];},addEventListener(){}
 };
 const c=vm.createContext({document,console,addEventListener(){}});
 c.window=c;
 for(const file of ['mapo.js','app.js','ambulatory_st.js','ambulatory_sp.js','mobilizations.js','ambulatory_exposure.js','study_io.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file),'utf8'),c,{filename:file});
 }
 return {c,elements};
}
function sample(st=[1,9,0,0],sp=[1,9,0,0]){
 return {accesosDiariosTotales:2,nc:1,pc:1,na:2,op:1,
  ambulatoryMobilizations:{ST:{groups:[1,0],tasks:{test:st},custom:[]},SPPC:{groups:[1,0],tasks:{test:sp},custom:[]},SPNC:{groups:[1,0],tasks:{},custom:[],absent:true}},
  ambulatoryFB:{camillas:[],camillasAbsent:true,sillas:[],sillasAbsent:true},
  ambulatoryFA:{consultas:[],consultasAbsent:true,habitaciones:[],habitacionesAbsent:true},
  ambulatoryFF:{total:1,training:false,practice:false,info:false,verified:false}};
}
test('Clasificación del esquema resumen: Alto tiene precedencia, Medio e Irrelevante',()=>{
 const {c}=context(),calc=c.MAPOAmbulatoryExposure.calculate;
 for(const [st,sp,nivel] of [[[2,8,0,0],[1,9,0,0],'Alto'],[[6,4,0,0],[6,4,0,0],'Alto'],[[1,9,0,0],[2,8,0,0],'Medio'],[[1,9,0,0],[1,9,0,0],'Irrelevante']]){
  const r=calc(sample(st,sp));assert.equal(r.nivel,nivel);assert.equal(r.STP,20);assert.equal(r.mapo,undefined);
 }
 const r=calc(sample([1001,8999,0,0]));assert.equal(r.ATTPERST,89.99);assert.equal(r.nivel,'Alto');
 const almost=calc(sample([10001,89999,0,0]));assert.equal(c.formatMapoNumber(almost.ATTPERST),'90,00');assert.equal(almost.nivel,'Alto');
});
test('Ceros justificados: NA ausente, categoría ausente y un único tipo de levantamiento',()=>{
 const {c}=context(),calc=c.MAPOAmbulatoryExposure.calculate;
 for(const data of [{accesosDiariosTotales:3,nc:0,pc:0,op:0},{accesosDiariosTotales:0,nc:null,pc:null}]){
  const r=calc(data);assert.equal(r.nivel,'Ausente');assert.equal(r.ATTPERST,null);assert.equal(r.ATTPERSP,null);assert.equal(r.STP,0);assert.ok(r.notes.length);
 }
 const onlyPC=sample();onlyPC.nc=0;delete onlyPC.ambulatoryMobilizations.ST;delete onlyPC.ambulatoryMobilizations.SPNC;
 assert.equal(calc(onlyPC).nivel,'Irrelevante');assert.equal(calc(onlyPC).ATTPERST,null);
 onlyPC.ambulatoryMobilizations.SPPC.tasks.test=[2,8,null,null];
 assert.equal(calc(onlyPC).nivel,'Medio');
 const onlyNC=sample();onlyNC.pc=0;delete onlyNC.ambulatoryMobilizations.SPPC;
 const irrelevant=calc(onlyNC);assert.equal(irrelevant.nivel,'Irrelevante');assert.equal(irrelevant.ATTPERSP,null);
 onlyNC.ambulatoryMobilizations.ST.tasks.test=[2,8,0,0];assert.equal(calc(onlyNC).nivel,'Alto');
 onlyNC.ambulatoryMobilizations.ST.tasks.test=[0,0,null,null];onlyNC.ambulatoryMobilizations.ST.absent=true;onlyNC.ambulatoryMobilizations.ST.groups=[null,null];
 onlyNC.ambulatoryMobilizations.SPNC={groups:[1,0],tasks:{turning:[3,7,0,0]},custom:[]};
 assert.equal(calc(onlyNC).nivel,'Medio');assert.equal(calc(onlyNC).ATTPERST,null);
 onlyNC.ambulatoryMobilizations.SPNC.tasks.turning=[1,9,0,0];assert.equal(calc(onlyNC).nivel,'Irrelevante');
});
test('Ceros no justificados: mensajes localizados para datos omisos o contradictorios',()=>{
 const {c}=context(),calc=c.MAPOAmbulatoryExposure.calculate;
 assert.throws(()=>calc({...sample(),op:0}),/Op debe ser mayor/);
 assert.throws(()=>calc({...sample(),op:null}),/Op debe ser mayor/);
 assert.throws(()=>calc({...sample(),accesosDiariosTotales:1}),/no puede superar/);
 assert.throws(()=>calc({...sample(),nc:''}),/Pacientes: complete el promedio diario de NC/);
 assert.throws(()=>calc({...sample(),pc:null}),/Pacientes: complete el promedio diario de PC/);
 const blank=sample([0,0,0,0]);assert.throws(()=>calc(blank),/Levantamiento total.*No hay levantamientos registrados/);
 blank.ambulatoryMobilizations.ST.absent=true;assert.throws(()=>calc(blank),/existen pacientes NC pero no se registra/);
 const pc=sample();pc.ambulatoryMobilizations.SPPC.tasks.test=[0,0,0,0];pc.ambulatoryMobilizations.SPPC.absent=true;assert.throws(()=>calc(pc),/existen pacientes PC pero no se registra/);
 const missing=sample();delete missing.ambulatoryMobilizations.ST;assert.throws(()=>calc(missing),/Levantamiento total.*Complete la ficha/);
 const missingCell=sample();missingCell.ambulatoryMobilizations.ST.tasks.test=[null,9,0,0];assert.throws(()=>calc(missingCell),/Introduzca la frecuencia.*NC 1.*manual/);
 const group=sample();group.ambulatoryMobilizations.ST.groups=[1,null];assert.throws(()=>calc(group),/Complete los dos grupos de NC/);
 const contradiction=sample();contradiction.ambulatoryMobilizations.ST.absent=true;assert.throws(()=>calc(contradiction),/ausencia está confirmada/);
 const absentCategory=sample();absentCategory.nc=0;assert.throws(()=>calc(absentCategory),/Ajuste el reparto/);
 const absentNA={accesosDiariosTotales:0,nc:0,pc:0,op:0,ambulatoryFF:{total:0}};
 assert.equal(calc(absentNA).FF.level,null);assert.equal(calc(absentNA).FF.errors.length,0);
 assert.ok(calc({...sample(),ambulatoryFF:{total:0}}).FF.errors.length);
});
test('Captura de tareas: diferencia una frecuencia borrada de un cero y conserva la confirmación',()=>{
 const {c}=context(),fixture=sample();
 const row={dataset:{stRow:'test'},querySelectorAll:()=>[{value:''},{value:'0'},{value:'0'},{value:'0'}]};
 const host={querySelectorAll(sel){return sel==='[data-st-group]'?[{dataset:{stGroup:'0'},value:'1'},{dataset:{stGroup:'1'},value:'0'}]:[row];},querySelector(){return {checked:true};}};
 c.document.getElementById=()=>host;
 for(const api of [c.MAPOAmbulatoryST,c.MAPOAmbulatorySPPC,c.MAPOAmbulatorySPNC]){
  const d=api.capture(fixture);assert.equal(d.tasks.test[0],null);assert.equal(d.tasks.test[1],0);assert.equal(d.absent,true);
 }
});
test('Los factores FB, FA y FF no modifican el nivel de exposición',()=>{
 const {c}=context(),calc=c.MAPOAmbulatoryExposure.calculate;
 const f=sample();const r=calc(f);
 f.ambulatoryFF={total:10,training:true,practice:true,info:true,verified:true,trained:10,informed:10,months:1,hours:6,courseTheoryPractice:true,courseAidPractice:true,courseOrganizedByCenter:true,courseEffective:true,infoEffective:true};
 f.ambulatoryFB={camillas:[{name:'Camilla',units:1,flags:[true,true,true,true]}],sillas:[{name:'Silla',units:1,flags:[true,true,true,true,true,true]}]};
 const r2=calc(f);assert.equal(r.FF.level,'Alta');assert.equal(r2.FF.level,'Irrelevante');assert.equal(r2.FB.level,'Alta');assert.equal(r.nivel,r2.nivel);
});
test('Persistencia: invalida índices hospitalarios y no conserva resultados obsoletos',()=>{
 const {c}=context();vm.runInContext("selectedStudy='hospitalizacion'",c);
 const calc=c.MAPOAmbulatoryExposure.calculate,refresh=c.MAPOStudyIO.refreshCalculatedResult;
 assert.equal(refresh(sample(),{mapo:3,nivel:'Medio'}),null);
 assert.equal(refresh(sample([2,8,0,0]),calc(sample())).nivel,'Alto');
 assert.equal(refresh({...sample(),op:0},calc(sample())),null);
});
test('Frecuencia F = STP / Op: precisión original y denominadores justificados',()=>{
 const {c}=context(),calc=c.MAPOAmbulatoryExposure.calculate;
 const r=calc({...sample(),op:3});
 assert.equal(r.STP,20);assert.equal(r.F,20/3);assert.equal(c.formatMapoNumber(r.F),'6,67');
 const absent={accesosDiariosTotales:5,nc:0,pc:0};
 assert.equal(calc({...absent,op:4}).F,0);
 for(const op of [0,null,undefined]){
  const no=calc({...absent,op});assert.equal(no.F,null);assert.ok(no.notes.some(n=>n.includes('Frecuencia (F): no procede')));
 }
 assert.throws(()=>calc({...sample(),op:0}),/Op debe ser mayor/);
 assert.throws(()=>calc({...sample(),op:null}),/Op debe ser mayor/);
});
test('Prioridad multiservicio: exposición, STP, empates y datos pendientes',()=>{
 const {c}=context(),compare=c.MAPOAmbulatoryExposure.prioritySummary;
 const room=(name,formData)=>({name,formData:{centroTrabajo:'Centro A',...formData},lastResult:{model:'obsoleto',nivel:'Ausente',STP:0}});
 const rooms=[
  room('Medio con más operaciones',sample([10,90,0,0],[60,40,0,0])),
  room('Alto con frecuencia alta',sample([2,8,0,0])),
  room('Ausente',{accesosDiariosTotales:4,nc:0,pc:0,op:0}),
  room('Alto con más STP',{...sample([4,16,0,0],[10,10,0,0]),op:20}),
  room('Pendiente',{accesosDiariosTotales:10,nc:null,pc:1}),
  room('Alto empatado',{...sample([4,16,0,0],[10,10,0,0]),op:2,ambulatoryFF:{}}),
  room('Irrelevante con más operaciones',sample([100,900,0,0],[100,900,0,0]))
 ];
 const before=JSON.stringify(rooms),summary=compare(rooms);
 assert.deepEqual(Array.from(summary.entries,e=>e.index),[3,5,1,0,6,2,4]);
 assert.deepEqual(Array.from(summary.entries,e=>e.priority),[1,1,2,3,4,null,null]);
 assert.equal(summary.entries[0].result.F,2);assert.equal(summary.entries[2].result.F,20);
 assert.equal(summary.entries[4].result.STP,2000);assert.equal(summary.entries[5].result.nivel,'Ausente');
 assert.equal(summary.pending,1);assert.equal(summary.provisional,true);assert.match(summary.entries[6].error,/Pacientes/);
 assert.equal(JSON.stringify(rooms),before,'No se mutan los datos originales ni se reutilizan resultados obsoletos');
 const single=compare([rooms[1]]);assert.equal(single.entries[0].priority,null);assert.equal(single.comparable,false);
 const different=compare([rooms[1],room('Otro centro',{...sample(),centroTrabajo:'Centro B'})]);
 assert.equal(different.centerMismatch,true);assert.equal(different.comparable,false);assert.ok(different.entries.every(e=>e.priority===null));
 const near=[room('STP menor',{...sample(),nc:1.0001,accesosDiariosTotales:3}),room('STP mayor',{...sample(),nc:1.0002,accesosDiariosTotales:3})];
 near.forEach(r=>{r.formData.ambulatoryMobilizations.ST.groups[0]=r.formData.nc;r.formData.ambulatoryMobilizations.SPNC.groups[0]=r.formData.nc;});
 const precision=compare(near);
 assert.equal(c.formatMapoNumber(precision.entries[0].result.STP),c.formatMapoNumber(precision.entries[1].result.STP));
 assert.deepEqual(Array.from(precision.entries,e=>e.priority),[1,2]);assert.equal(precision.entries[0].name,'STP mayor');
 const decimal=[[0.1,0.2],[0.15,0.15]].map(([nc,pc],i)=>{
  const f=sample([0,1,0,0],[0,1,0,0]);f.nc=nc;f.pc=pc;f.ambulatoryMobilizations.ST.groups[0]=nc;f.ambulatoryMobilizations.SPPC.groups[0]=pc;f.ambulatoryMobilizations.SPNC.groups[0]=nc;
  return room('Decimal '+i,f);
 });
 assert.deepEqual(Array.from(compare(decimal).entries,e=>e.priority),[1,1]);

});
test('Persistencia actualiza frecuencia de un resultado anterior sin F',()=>{
 const {c}=context();vm.runInContext("selectedStudy='hospitalizacion'",c);
 const r=c.MAPOAmbulatoryExposure.calculate(sample());delete r.F;
 const updated=c.MAPOStudyIO.refreshCalculatedResult({...sample(),op:2},r);
 assert.equal(updated.F,10);
});
test('Pantallas de resultados: frecuencia y prioridad accesibles desde el estudio multiservicio',()=>{
 const {c,elements}=context();
 const get=c.document.getElementById.bind(c.document);
 c.document.getElementById=id=>{
  const e=get(id);e.style.removeProperty=()=>{};e.setAttribute=()=>{};e.removeAttribute=()=>{};
  e.querySelector=sel=>sel===':scope > .result-screen-navigation'?{}:null;e.querySelectorAll=()=>[];return e;
 };
 c.scrollTo=()=>{};c.MAPODialog={alert(msg){throw Error(msg);}};
 for(const file of ['multi_room.js','mapo_results_ui.js','result_screens.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file),'utf8'),c,{filename:file});
 }
 const mr=c.MAPOMultiRoom;mr.state.study='hospitalizacion';
 mr.state.rooms=[{name:'Menos STP',formData:sample([2,8,0,0])},{name:'Más STP',formData:{...sample([4,16,0,0],[10,10,0,0]),op:4}},{name:'Sin datos',formData:{}}];mr.state.active=0;mr.restoreCurrentRoom();
 const sum=mr.prioritySummary();assert.equal(sum.entries[0].name,'Más STP');
 assert.equal(c.MAPOResultScreens.showMultiRoomHub(),true);
 const hub=elements.get('multiRoomResultsHub').innerHTML;
 assert.ok(hub.indexOf('Más STP')<hub.indexOf('Menos STP'));
 assert.match(hub,/Orden provisional/);assert.match(hub,/<th scope="col">F<\/th>/);assert.match(hub,/10,00/);assert.match(hub,/data-mr-review="2"/);
 // El resultado individual conserva la frecuencia y el número de prioridad relativo.
 c.calculateCurrentAmbulatoryResult();c.MAPOResultsUI.render();
 const html=elements.get('breakdown').innerHTML;
 assert.match(html,/Frecuencia de movilizaciones de pacientes/);assert.match(html,/2 \(provisional\)/);assert.match(html,/20,00/);
});
test('Botón Calcular exposición: motor real, sin tipología ni índice hospitalario',()=>{
 const {c,elements}=context();
 c.fixture=sample([2,8,0,0]);c.MAPO_STUDIES={hospitalizacion:{steps:[{custom:'ambulatoryFF'}]}};
 c.MAPOResultScreens={showResult(){c.opened=true;}};
 vm.runInContext("selectedStudy='hospitalizacion';formData=fixture",c);
 elements.get('calculate').onclick();assert.equal(c.opened,true);
 assert.equal(c.MAPOReportState().result.nivel,'Alto');assert.equal(elements.get('error').hidden,true);
});
if(process.env.MAPO_TEST_JSON)test('JSON aportado: recuento y exposición del motor real',()=>{
 const {c,elements}=context();const data=JSON.parse(fs.readFileSync(process.env.MAPO_TEST_JSON,'utf8'));
 c.fixture=data.rooms[0].formData;c.MAPO_STUDIES={hospitalizacion:{steps:[{custom:'ambulatoryFF'}]}};
 c.MAPOMultiRoom={state:{active:0,rooms:data.rooms}};
 c.MAPOResultScreens={showResult(){c.opened=true;}};
 vm.runInContext("selectedStudy='hospitalizacion';formData=fixture",c);
 elements.get('calculate').onclick();assert.equal(c.opened,true);
 assert.equal(elements.get('error').hidden,true);
 const actual=c.MAPOReportState().result;
 assert.equal(data.rooms[0].lastResult.nivel,'Alto');assert.equal(data.rooms[0].lastResult.F,74/10.25);
 assert.equal(actual.na,18);assert.equal(actual.nc,10);assert.equal(actual.pc,8);assert.equal(actual.op,10.25);
 assert.equal(actual.ST,30);assert.equal(actual.LTA,13);assert.equal(actual.SP,44);assert.equal(actual.LPA,22);
 assert.equal(actual.STP,74);assert.equal(actual.F,74/10.25);assert.equal(c.formatMapoNumber(actual.F),'7,22');assert.equal(c.MAPOAmbulatoryExposure.prioritySummary(data.rooms).entries[0].priority,null);assert.equal(actual.nivel,'Alto');assert.equal(c.formatMapoNumber(actual.ATTPERST),'43,33');assert.equal(c.formatMapoNumber(actual.ATTPERSP),'50,00');
 for(const k of ['FST','FSP','FB','FA','FF'])assert.equal(actual[k].errors.length,0);
 assert.equal(actual.FF.level,'Alta');assert.equal(actual.FF.coverage,0);assert.equal(actual.FF.infoCoverage,100);
 console.log('JSON verificado:',JSON.stringify(actual));
});
