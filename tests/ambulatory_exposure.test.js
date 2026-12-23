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
  ambulatoryMobilizations:{ST:{groups:[1,0],tasks:{test:st},custom:[]},SPPC:{groups:[1,0],tasks:{test:sp},custom:[]},SPNC:{groups:[1,0],tasks:{},custom:[]}},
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
test('Ausencia de NA, validación de datos y casos sin denominador',()=>{
 const {c}=context(),calc=c.MAPOAmbulatoryExposure.calculate;
 assert.equal(calc({accesosDiariosTotales:3,nc:0,pc:0,op:0}).nivel,'Ausente');
 assert.throws(()=>calc({...sample(),op:0}),/Op debe ser mayor/);
 assert.throws(()=>calc({...sample(),accesosDiariosTotales:1}),/no puede superar/);
 assert.throws(()=>calc({...sample(),nc:''}),/promedios diarios/);
 assert.throws(()=>calc(sample([0,0,0,0],[0,0,0,0])),/STP = 0/);
 assert.throws(()=>calc(sample([0,0,0,0],[1,9,0,0])),/pendiente de confirmación/);
 assert.throws(()=>calc(sample([1,9,0,0],[0,0,0,0])),/pendiente de confirmación/);
 assert.equal(calc(sample([2,8,0,0],[0,0,0,0])).nivel,'Alto');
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
