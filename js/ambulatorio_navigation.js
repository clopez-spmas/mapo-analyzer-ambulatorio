(function(){
'use strict';
const $=id=>document.getElementById(id);
const ids=['ambulatoryIdentification','ambulatoryHub','ambulatoryStudy','ambulatoryResult','ambulatoryScenario','preventivePlan'];
const panels=ids.map($),form=$('ambulatoryForm'),fields=[...form.querySelectorAll('fieldset')];
const titles=['Datos organizativos','Movilizaciones','Equipamiento y ambiente'];
const descriptions=['Accesos diarios y operadores equivalentes','Recuento de movilizaciones totales y parciales','Factores de equipamiento y ambiente'];
const prev=$('ambulatoryPrevious'),next=$('ambulatoryNext');
let step=0,module=0;
function show(i){step=i;panels.forEach((p,j)=>p.hidden=j!==i);prev.hidden=i===0;next.hidden=i===1||i===5;prev.textContent=i===2?'Volver a módulos':'Anterior';next.textContent=i===2?'Guardar y volver':i===3?'Simular mejoras':i===4?'Planificación preventiva':'Siguiente';$('hubService').textContent=$('ambulatoryService').value;$('ambulatoryProgress').style.width=((module+1)/fields.length*100)+'%';panels[i].scrollIntoView({block:'start'});}
function openModule(i){module=i;fields.forEach((f,j)=>f.hidden=j!==i);show(2);}
titles.forEach((title,i)=>{const b=document.createElement('button');b.type='button';b.className='module-hub-item';const n=document.createElement('span'),t=document.createElement('strong'),d=document.createElement('small');n.textContent='Módulo '+(i+1);t.textContent=title;d.textContent=descriptions[i];b.append(n,t,d);b.onclick=()=>openModule(i);$('ambulatoryModules').append(b);});
form.addEventListener('submit',()=>{if($('ambulatoryResults').children.length&&!$('ambulatoryError').textContent)show(3);else if($('ambulatoryError').textContent){show(2);}});
$('hubCalculate').onclick=()=>{const invalid=[...form.elements].find(e=>e.willValidate&&!e.validity.valid);if(invalid){const i=fields.findIndex(f=>f.contains(invalid));if(i>=0)openModule(i);else show(0);invalid.reportValidity();return;}form.requestSubmit();};
$('hubSave').onclick=()=>$('saveAmbulatory').click();
prev.onclick=()=>show(step===2||step===3?1:Math.max(0,step-1));
next.onclick=()=>{if(step===0){if($('ambulatoryService').reportValidity())show(1);return;}if(step===2){show(1);return;}show(Math.min(5,step+1));};
$('recoverIdentification').onclick=()=>$('loadAmbulatory').click();
show(0);
})();
