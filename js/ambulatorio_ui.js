(function(){
'use strict';
const engine=window.MAPOAmbulatorioEngine;
const form=document.getElementById('ambulatoryForm');
const counts=document.getElementById('ambulatoryCounts');
const results=document.getElementById('ambulatoryResults');
const error=document.getElementById('ambulatoryError');
for(const key of engine.keys){
  const label=document.createElement('label');
  label.textContent=key+' ';
  const input=document.createElement('input');
  input.type='number';input.name=key;input.min='0';input.step='any';input.required=true;
  label.append(input);counts.append(label);
}
const names={st:'ST — movilizaciones totales',lta:'LTA — totales con ayuda',sp:'SP — movilizaciones parciales',lpa:'LPA — parciales con ayuda',stp:'STP — total de movilizaciones',pLTA:'ATTPERST (%)',pLPA:'ATTPERSP (%)',fst:'FST',fsp:'FSP',fb:'FB',fa:'FA',frequency:'Frecuencia por operador',exposure:'Nivel de exposición provisional'};
function clear(){results.replaceChildren();error.textContent='';}
form.addEventListener('input',clear);
form.addEventListener('submit',event=>{
  event.preventDefault();clear();
  try{
    const data=Object.fromEntries(new FormData(form));
    const output=window.MAPOAmbulatorioFactors.evaluate(data);
    for(const [key,label] of Object.entries(names)){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;
      dd.textContent=output[key]===null?'No aplicable':typeof output[key]==='number'?new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(output[key]):output[key];
      results.append(dt,dd);
    }
  }catch(e){error.textContent=e.message;}
});
document.getElementById('saveAmbulatory').addEventListener('click',()=>window.MAPOAmbulatorioStudyIO.download(Object.fromEntries(new FormData(form))));
document.getElementById('loadAmbulatory').addEventListener('change',async event=>{
 try{
  const file=event.target.files[0];if(!file)return;
  const data=window.MAPOAmbulatorioStudyIO.decode(await file.text());
  for(const field of form.elements){
   if(field.name&&Object.hasOwn(data,field.name)&&!['string','number'].includes(typeof data[field.name]))throw new Error('Campo incompatible: '+field.name);
  }
  form.reset();
  for(const field of form.elements){if(field.name&&Object.hasOwn(data,field.name))field.value=data[field.name];}
  clear();
 }catch(e){error.textContent=e.message;}finally{event.target.value='';}
});
})();
