const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function engine(){
 const element={style:{},addEventListener(){}};
 const c=vm.createContext({document:{getElementById(){return element;},querySelectorAll(){return [];},addEventListener(){}},addEventListener(){}});
 c.window=c;
 for(const f of ['mapo.js','app.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f),'utf8'),c,{filename:f});
 return c.MAPOAmbulatoryFF.calculate;
}
function adequate(overrides={}){
 return {total:100,training:true,practice:false,info:false,verified:false,months:24,hours:6,trained:75,
 courseTheoryPractice:true,courseAidPractice:true,courseOrganizedByCenter:true,...overrides};
}
const ff=(calc,d,form={})=>calc({...form,ambulatoryFF:d});
function expectLevel(calc,d,level){const r=ff(calc,d);assert.equal(r.errors.length,0,JSON.stringify(r.errors));assert.equal(r.level,level);return r;}

test('FF Word: cuatro requisitos acumulativos para curso adecuado y duración mínima exacta',()=>{
 const calc=engine();
 for(const h of [0,2,5.99]){
  const r=expectLevel(calc,adequate({hours:h,adequate:true,trained:100}),'Alta');
  assert.equal(r.courseAdequate,false);assert.match(r.criterion,/duración inferior a 6 horas/);
 }
 for(const hours of [6,6.01,8])assert.equal(expectLevel(calc,adequate({hours}),'Irrelevante').courseAdequate,true);
 for(const key of ['courseTheoryPractice','courseAidPractice','courseOrganizedByCenter']){
  const r=expectLevel(calc,adequate({[key]:false,trained:100,adequate:true,practice:true,informed:100}),'Alta');
  assert.equal(r.courseAdequate,false);
 }
 // Un Sí anterior y genérico no puede sustituir la confirmación de los requisitos.
 const old={total:10,training:true,practice:true,info:false,verified:true,trained:10,informed:10,months:12,hours:2,adequate:true};
 assert.equal(expectLevel(calc,old,'Alta').courseAdequate,false);
 const pending=ff(calc,{...old,hours:6});
 assert.equal(pending.level,undefined);assert.match(pending.errors.join(' '),/Confirme los requisitos del curso adecuado/);
 assert.equal(expectLevel(calc,adequate({adequate:false}),'Irrelevante').courseAdequate,true);
});
test('FF Word: curso reciente, límites exactos del 50 %, 75 % y 24 meses',()=>{
 const calc=engine();
 for(const [trained,level] of [[0,'Alta'],[49,'Alta'],[50,'Media'],[74,'Media'],[75,'Irrelevante'],[100,'Irrelevante']]){
  for(const months of [0,12,24]){
   const r=expectLevel(calc,adequate({trained,months,verified:false}),level);
   assert.equal(r.coverage,trained);
  }
 }
 for(const [trained,level] of [[4999,'Alta'],[5000,'Media'],[7499,'Media'],[7500,'Irrelevante']])expectLevel(calc,adequate({total:10000,trained}),level);
 // No exigir eficacia verificada en cursos recientes: el Word no la incluye en estas filas.
 expectLevel(calc,adequate({verified:true,courseEffective:false}),'Irrelevante');
 expectLevel(calc,adequate({trained:50,verified:true,courseEffective:null}),'Media');
});
test('FF Word: curso anterior a dos años, eficacia demostrada y cobertura ≥75 %',()=>{
 const calc=engine();
 for(const months of [24.01,25,48]){
  for(const trained of [75,100]){
   expectLevel(calc,adequate({months,trained,verified:true,courseEffective:true}),'Irrelevante');
   expectLevel(calc,adequate({months,trained,verified:true,courseEffective:false}),'Alta');
   expectLevel(calc,adequate({months,trained,verified:false,courseEffective:true}),'Alta'); // valor antiguo oculto no acredita eficacia
   const missing=ff(calc,adequate({months,trained,verified:true,courseEffective:null}));
   assert.equal(missing.level,undefined);assert.match(missing.errors.join(' '),/Confirme si la evaluación verificó la eficacia de la formación específica/);
  }
  for(const trained of [49,50,74])expectLevel(calc,adequate({months,trained,verified:true,courseEffective:true}),'Alta');
 }
 // Eficacia de información/entrenamiento no acredita eficacia de un curso anterior.
 const noCourse=ff(calc,adequate({months:25,verified:true,info:true,informed:100,infoEffective:true}));
 assert.equal(noCourse.level,undefined);assert.match(noCourse.errors.join(' '),/formación específica/);
});
test('FF Word: información, entrenamiento o ausencia de formación nunca reducen la inadecuación alta',()=>{
 const calc=engine();
 for(const kind of ['info','practice'])for(const count of [0,89,90,100]){
  for(const confirmed of [false,true]){
   const r=expectLevel(calc,{total:100,training:false,practice:false,info:false,[kind]:true,informed:count,verified:true,infoEffective:confirmed},'Alta');
   assert.equal(r.coverage,0);assert.equal(r.infoCoverage,count);
   if(count>=90&&confirmed)assert.match(r.criterion,/eficacia verificada/);
  }
 }
 expectLevel(calc,{total:100,training:false,practice:false,info:false,verified:false},'Alta');
 const jsonLegacy=expectLevel(calc,{total:15,training:false,practice:true,info:true,informed:15,verified:true},'Alta');
 assert.equal(jsonLegacy.infoCoverage,100);assert.ok(jsonLegacy.notes.some(x=>x.includes('No se ha indicado si la evaluación confirmó')));
 // Las cifras residuales de un curso desactivado no se computan.
 const stale=expectLevel(calc,adequate({training:false,practice:false,info:false,trained:100,informed:100}),'Alta');
 assert.equal(stale.coverage,0);assert.equal(stale.infoCoverage,0);assert.equal(stale.courseAdequate,null);
});
test('FF: validaciones de datos obligatorios, ausencia justificada y coherencia de coberturas',()=>{
 const calc=engine();
 const cases=[
  [{total:null},/número total/],[{total:0},/número total/],[{total:10.5},/número total/],
  [{hours:null},/horas de formación/],[{hours:-1},/horas de formación/],
  [{months:null},/meses transcurridos/],[{months:-1},/meses transcurridos/],
  [{trained:null},/personas recibieron formación/],[{trained:101},/personas recibieron formación/],[{trained:0.5},/personas recibieron formación/],
  [{training:null},/formación específica/],[{practice:null},/entrenamiento en equipos/],[{info:null},/entrega de información/],[{verified:null},/evaluación de la eficacia/],
  [{courseTheoryPractice:null},/Confirme los requisitos.*teórico-práctico/],
  [{courseAidPractice:undefined},/Confirme los requisitos.*práctica con equipos/],
  [{courseOrganizedByCenter:null},/Confirme los requisitos.*organización/],
  [{info:true,informed:null},/información o adiestramiento/],[{practice:true,informed:101},/información o adiestramiento/]
 ];
 for(const [override,pattern] of cases){
  const r=ff(calc,adequate(override));assert.match(r.errors.join(' '),pattern);assert.equal(r.level,undefined);
 }
 const none={accesosDiariosTotales:0,nc:0,pc:0,op:0};
 assert.equal(ff(calc,{total:0},none).level,null);
 assert.equal(ff(calc,{total:0},none).coverage,null);
 assert.match(ff(calc,{total:0,training:true,trained:1},none).errors.join(' '),/total.*0/);
 assert.ok(ff(calc,{total:0},{...none,op:1}).errors.length);
});
