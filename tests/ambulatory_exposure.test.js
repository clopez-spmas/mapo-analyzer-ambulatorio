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
 f.ambulatoryFF={total:10,training:true,practice:true,info:true,verified:true,trained:10,informed:10,months:1,hours:6,adequate:true};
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
 assert.equal(data.rooms[0].lastResult.nivel,'Alto');
 assert.equal(actual.na,18);assert.equal(actual.nc,10);assert.equal(actual.pc,8);assert.equal(actual.op,10.25);
 assert.equal(actual.ST,30);assert.equal(actual.LTA,13);assert.equal(actual.SP,44);assert.equal(actual.LPA,22);
 assert.equal(actual.STP,74);assert.equal(actual.nivel,'Alto');assert.equal(c.formatMapoNumber(actual.ATTPERST),'43,33');assert.equal(c.formatMapoNumber(actual.ATTPERSP),'50,00');
 for(const k of ['FST','FSP','FB','FA','FF'])assert.equal(actual[k].errors.length,0);
 console.log('JSON verificado:',JSON.stringify(actual));
});
