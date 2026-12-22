(function(){
'use strict';
const form=document.getElementById('ambulatoryForm');
const panel=document.getElementById('ambulatoryScenario');
const fields=document.getElementById('scenarioFields');
const output=document.getElementById('scenarioOutput');
const error=document.getElementById('scenarioError');
const pairs=[['A','B'],['C','D'],['E','F'],['G','H'],['X','Z'],['W','K']];
const inputs={};
for(const [manual,aided] of pairs){
 const label=document.createElement('label');
 label.textContent=manual+' → '+aided+' (movilizaciones/día) ';
 const input=document.createElement('input');
 input.type='number';input.min='0';input.step='any';input.value='0';input.required=true;
 inputs[manual]=input;label.append(input);fields.append(label);
}
function invalidate(){output.replaceChildren();error.textContent='';}
function reset(){for(const input of Object.values(inputs))input.value='0';invalidate();}
form.addEventListener('input',reset);
form.addEventListener('reset',reset);
document.getElementById('loadAmbulatory').addEventListener('change',reset);
panel.addEventListener('input',invalidate);
document.getElementById('runScenario').addEventListener('click',()=>{
 invalidate();
 try{
  if(!form.reportValidity())return;
  const baseline=Object.fromEntries(new FormData(form));
  const conversions={};
  for(const [key,input] of Object.entries(inputs)){
   if(!input.reportValidity())return;
   conversions[key]=input.valueAsNumber;
  }
  const {before,after}=window.MAPOAmbulatorioSimulation.simulate(baseline,conversions);
  const table=document.createElement('table');
  const head=table.createTHead().insertRow();
  for(const label of ['Indicador','Inicial','Simulado']){
   const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);
  }
  const body=table.createTBody();
  const format=v=>v==null?'No aplicable':typeof v==='number'?new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(v):v;
  for(const [key,label] of Object.entries({st:'ST',sp:'SP',stp:'STP',lta:'LTA',lpa:'LPA',pLTA:'ATTPERST (%)',pLPA:'ATTPERSP (%)',fst:'FST',fsp:'FSP',frequency:'Frecuencia por operador',exposure:'Exposición provisional'})){
   const row=body.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=label;row.append(th);
   row.insertCell().textContent=format(before[key]);row.insertCell().textContent=format(after[key]);
  }
  output.append(table);
 }catch(e){error.textContent=e.message;}
});
document.getElementById('resetScenario').addEventListener('click',reset);
})();
