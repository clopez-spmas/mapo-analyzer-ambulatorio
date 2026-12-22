(function(){
'use strict';
const host=document.getElementById('preventivePlan');
const output=document.getElementById('planRows');
let measures=[];
let proposals=[];
function capture(){output.querySelectorAll('textarea').forEach((el,i)=>{measures[i].medida=el.value;});return {medidas:measures.map(m=>({...m}))};}
function draw(){
 output.replaceChildren();
 measures.forEach((m,i)=>{
 const item=document.createElement('div');item.className='plan-measure-item';
 const label=document.createElement('label');label.textContent='Medida propuesta '+(i+1);
 const area=document.createElement('textarea');area.rows=5;area.style.width='100%';area.value=m.medida||'';label.append(area);item.append(label);
 const button=document.createElement('button');button.type='button';button.textContent='Eliminar medida';button.onclick=()=>{capture();measures.splice(i,1);draw();};item.append(button);output.append(item);
 });
}
function restore(data){measures=Array.isArray(data?.medidas)?data.medidas.filter(m=>m&&typeof m.medida==='string').map(m=>({medida:m.medida,origen:m.origen})):[];draw();}
function setProposals(changes){
 proposals=changes.filter(c=>typeof c==='string');
 const list=document.getElementById('planProposals');list.replaceChildren();
 proposals.forEach((c,i)=>{const label=document.createElement('label');label.style.display='block';const input=document.createElement('input');input.type='checkbox';input.value=i;label.append(input,document.createTextNode(' '+c));list.append(label);});
}
document.getElementById('generatePlan').onclick=()=>{capture();host.querySelectorAll('#planProposals input:checked').forEach(el=>{const medida=proposals[Number(el.value)];if(medida&&!measures.some(m=>m.medida===medida))measures.push({medida,origen:'Simulación MAPO'});});draw();};
document.getElementById('addPlanMeasure').onclick=()=>{capture();measures.push({medida:''});draw();};
window.MAPOAmbulatorioPlanning={capture,restore,setProposals};
})();
