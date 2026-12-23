const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
function setup(){
 class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.style={};this.children=[];this.textContent='';this.className='';this.name='';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  addEventListener(){}
  click(){this.clicked=true;}
 }
 const nodes=new Map();
 function walk(node){
  const found=[];for(const child of node.children||[]){found.push(child,...walk(child));}return found;
 }
 const document={
  createElement:tag=>new Element(tag),
  createTextNode:text=>({textContent:text}),
  getElementById(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);},
  querySelectorAll(selector){
   if(selector==='input[type=radio]')return walk(document.getElementById('formContainer')).filter(x=>x.type==='radio');
   return [];
  },
  addEventListener(){}
 };
 const context=vm.createContext({document,console,addEventListener(){}});
 context.window=context;
 const mapo=fs.readFileSync(path.join(__dirname,'../js/mapo.js'),'utf8');
 const app=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8');
 vm.runInContext(mapo,context);
 vm.runInContext(app,context);
 const host=document.getElementById('formContainer');
 return {context,host,walk};
}
test('FB y FA reutilizan la jerarquía de Baños y conservan la edición de cada ficha',()=>{
 const {context,host,walk}=setup();
 for(const [factor,custom,key1,key2,badge1,badge2] of [
  ['FB','ambulatoryFB','camillas','sillas','PMCLL','PMSR'],
  ['FA','ambulatoryFA','consultas','habitaciones','PMA','PMH']
 ]){
  vm.runInContext(`formData={};selectedStudy='hospitalizacion';currentStep=0;MAPO_STUDIES={hospitalizacion:{title:'Prueba',steps:[{custom:'${custom}'}]}};renderStep()`,context);
  // Crear dos fichas, rellenar, recargar por navegación estándar y editar.
  let sections=host.children.filter(n=>n.tagName==='SECTION');
  sections[0].children.find(n=>n.className==='secondary bath-add-top').onclick();
  sections=host.children.filter(n=>n.tagName==='SECTION');
  sections[1].children.find(n=>n.className==='secondary bath-add-top').onclick();
  let cards=walk(host).filter(n=>n.className==='registry-card bath-registry-card');
  assert.equal(cards.length,2);
  for(const [i,card] of cards.entries()){
   assert.equal(card.children[0].className,'registry-card-head');
   assert.equal(card.children[0].children[0].textContent,'Tipo 1');
   assert.equal(card.children[0].children[1].children[0].textContent,[badge1,badge2][i]);
   const fields=card.children[1];assert.equal(fields.className,'grid');
   fields.children[0].children[0].value='Descripción de prueba';
   fields.children[0].children[0].oninput();
   fields.children[1].children[0].value='3';
   fields.children[1].children[0].oninput();
   const questions=card.children[2];assert.equal(questions.className,'registry-questions');
   for(const question of questions.children){
    assert.equal(question.children[0].tagName,'STRONG');
    assert.equal(question.children[1].className,'choice-row');
    const no=question.children[1].children[1].children[0];no.checked=true;no.onchange();
   }
  }
  assert.equal(context['MAPOAmbulatory'+factor].calculate(vm.runInContext('formData',context)).errors.length,0);
  vm.runInContext('renderStep()',context);
  cards=walk(host).filter(n=>n.className==='registry-card bath-registry-card');
  const yes=cards[0].children[2].children[0].children[1].children[0].children[0];
  yes.checked=true;yes.onchange();
  assert.equal(vm.runInContext(`formData.${custom}.${key1}[0].flags[0]`,context),true);
  assert.equal(vm.runInContext(`formData.${custom}.${key2}[0].units`,context),3);
  assert.equal(walk(host).filter(n=>n.type==='file').every(n=>n.hidden),true);
  const addPhoto=walk(cards[0]).find(n=>n.textContent==='Añadir fotografía');addPhoto.onclick();
  assert.equal(walk(cards[0]).find(n=>n.type==='file').clicked,true);
  // Eliminar sólo el tipo seleccionado.
  cards[0].children[0].children[1].children[1].onclick();
  assert.equal(vm.runInContext(`formData.${custom}.${key1}.length`,context),0);
  assert.equal(vm.runInContext(`formData.${custom}.${key2}.length`,context),1);
 }
});

test('FF usa los mismos recuadros de Baños y mantiene sus campos condicionales y cálculo',()=>{
 const {context,host,walk}=setup();
 vm.runInContext("formData={};selectedStudy='hospitalizacion';currentStep=0;MAPO_STUDIES={hospitalizacion:{title:'Prueba',steps:[{custom:'ambulatoryFF'}]}};renderStep()",context);
 function panel(){
  const section=walk(host).find(n=>n.className==='registry-card bath-registry-card');
  assert.ok(section);
  const grid=section.children[0];
  assert.ok(grid.className.split(' ').includes('registry-questions'));
  return grid;
 }
 function answer(label,value){
  const card=panel().children.find(n=>n.children[0]?.textContent===label);
  assert.ok(card,'No se encuentra '+label);
  assert.equal(card.children[0].tagName,'STRONG');
  assert.equal(card.children[1].className,'choice-row');
  const input=card.children[1].children[value?0:1].children[0];input.checked=true;input.onchange();
 }
 function number(label,value){
  const card=panel().children.find(n=>n.children[0]?.children?.[0]?.textContent===label);
  assert.ok(card,'No se encuentra '+label);
  const input=card.children[0].children[1];assert.equal(input.type,'number');input.value=String(value);input.oninput();
 }
 const d=()=>vm.runInContext('formData.ambulatoryFF',context);
 assert.equal(panel().children.length,5);
 number('Número total de personas trabajadoras del servicio',10);
 answer('¿Se ha realizado formación específica en MMP?',true);
 assert.equal(panel().children.length,11);
 number('¿Hace cuántos meses?',12);
 number('¿Cuántas horas por persona trabajadora?',6);
 number('¿A cuántas personas trabajadoras?',8);
 answer('¿El curso fue teórico-práctico?',true);
 answer('¿Incluyó una parte práctica dedicada a la utilización de equipos de ayuda?',true);
 answer('¿El curso fue organizado por el propio centro hospitalario?',true);
 answer('¿Se ha realizado entrenamiento en el uso de equipos?',true);
 answer('¿Se ha entregado información mediante material informativo relativo a MMP?',false);
 number('Número de personas trabajadoras que recibieron información o entrenamiento (sin duplicidades)',9);
 answer('¿Se ha realizado la evaluación de la eficacia de la formación/información?',false);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).coverage,80);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).infoCoverage,90);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).level,'Irrelevante');
 number('¿Cuántas horas por persona trabajadora?',5.99);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).level,'Alta');
 assert.match(walk(host).find(n=>n.className==='schedule-preview').textContent,/Curso adecuado: No.*duración inferior a 6 horas/);
 number('¿Cuántas horas por persona trabajadora?',6);
 answer('¿Se ha realizado la evaluación de la eficacia de la formación/información?',true);
 assert.equal(panel().children.length,14);
 answer('¿Se ha confirmado la eficacia de la formación específica en MMP?',true);
 answer('¿Se ha confirmado la eficacia de la información/entrenamiento?',false);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).courseEffective,true);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).infoEffective,false);
 answer('¿Se ha realizado la evaluación de la eficacia de la formación/información?',false);
 assert.match(walk(host).find(n=>n.className==='schedule-preview').textContent,/80,00 %.*90,00 %/);
 vm.runInContext('renderStep()',context);
 const training=panel().children[1].children[1].children[0].children[0];assert.equal(training.checked,true);
 answer('¿Se ha realizado formación específica en MMP?',false);
 assert.equal(panel().children.length,6);
 assert.equal(d().trained,8); // Los datos originales se conservan al ocultar el bloque.
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).coverage,0);
 assert.equal(context.MAPOAmbulatoryFF.calculate({ambulatoryFF:d()}).level,'Alta');
});
