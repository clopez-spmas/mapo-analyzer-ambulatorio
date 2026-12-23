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
