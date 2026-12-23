const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function appContext(){
 const elements=new Map();
 class Element {
  constructor(){this.style={};this.children=[];this.textContent='';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  addEventListener(){}
  setAttribute(name,value){(this.attributes??={})[name]=value;}
  createTHead(){return this.addElement();}
  createTBody(){return this.addElement();}
  insertRow(){return this.addElement();}
  insertCell(){return this.addElement();}
  addElement(){const node=new Element();this.append(node);return node;}
 }
 const document={
  getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},
  querySelectorAll(){return [];},
  addEventListener(){},
  createElement(){return new Element();}
 };
 const context=vm.createContext({document,console,addEventListener(){}});
 context.window=context;
 for(const file of ['mapo.js','app.js','ambulatory_st.js','ambulatory_sp.js','mobilizations.js','text_templates.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file),'utf8'),context,{filename:file});
 }
 return {context,elements};
}
function sample(){
 return {nc:1,pc:1/3,ambulatoryMobilizations:{
  ST:{groups:[1,0],tasks:{example:[13,17,0,0]},custom:[]},
  SPPC:{groups:[1/3,0],tasks:{example:[1,2,0,0]},custom:[]},
  SPNC:{groups:[1,0],tasks:{},custom:[],absent:true}
 }};
}
test('Formato español fijo y redondeo de presentación',()=>{
 const {context}=appContext(),f=context.formatMapoNumber;
 assert.equal(f(56.6666666667),'56,67');
 assert.equal(f(1),'1,00');
 assert.equal(f(0),'0,00');
 assert.equal(f(1.005),'1,01');
 assert.equal(f(null,'No procede'),'No procede');
 assert.equal(f(undefined),'—');
 assert.equal(f(NaN),'—');
});
test('FST y FSP muestran dos decimales sin modificar los resultados ni los datos',()=>{
 const {context,elements}=appContext();
 const data=sample();context.sample=data;
 vm.runInContext('formData=sample',context);
 const before=JSON.stringify(data);
 const counts=context.MAPOAmbulatoryCounts.calculate(data);
 assert.equal(counts.ST,30);
 assert.equal(counts.LTA,17);
 assert.equal(counts.SP,1);
 assert.equal(counts.LPA,2/3);
 for(const [factor,expected] of [['FST','56,67 %'],['FSP','66,67 %']]){
  const raw=context.MAPOAmbulatoryEquipment.calculate(factor,data);
  assert.notEqual(raw.percentage,Number(raw.percentage.toFixed(2)));
  const box=context.document.getElementById('ambFactorValues');
  box.replaceChildren();
  vm.runInContext(`renderAmbulatoryEquipmentFactor({title:'Factor',custom:'ambulatory${factor}'})`,context);
  assert.equal(elements.get('ambFactorValues').className,'patient-summary-grid amb-summary-grid');
  assert.equal(elements.get('ambFactorValues').children[2].children[1].textContent,expected);
 }
 assert.equal(JSON.stringify(data),before);
 // Una cifra redondeada al umbral no cambia la clasificación original.
 data.ambulatoryMobilizations.ST.tasks.example=[10001,89999,0,0];
 const near=context.MAPOAmbulatoryEquipment.calculate('FST',data);
 assert.equal(context.formatMapoNumber(near.percentage),'90,00');
 assert.equal(near.level,'Media');
});
test('Totales ponderados y texto del informe mantienen precisión en origen',()=>{
 const {context,elements}=appContext();
 const data=sample();context.sample=data;
 vm.runInContext('formData=sample',context);
 context.document.getElementById('ambulatoryCounts');
 context.MAPOAmbulatoryCounts.refresh();
 const summary=elements.get('ambulatoryCounts').children.at(-1);
 assert.equal(summary.className,'patient-summary-grid amb-summary-grid');
 assert.equal(summary.children[3].children[1].textContent,'0,67');
 const table=elements.get('ambulatoryCounts').children[1].children[0];
 assert.equal(table.className,'mob-table mob-turn-table ambulatory-counts-table');
 assert.equal(table.children[1].children[0].children[1].attributes['data-mob-column'],'Grupo 1 · Manual');
 assert.equal(context.MAPOAmbulatoryCounts.calculate(data).LPA,2/3);
 const resolved=context.MAPOTextTemplates.resolve('OP: {{op}}',{op:10/3});
 assert.equal(resolved.text,'OP: 3,33');
});
