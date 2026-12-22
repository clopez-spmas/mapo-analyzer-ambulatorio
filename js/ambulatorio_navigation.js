(function(){
'use strict';
const ids=['ambulatoryIdentification','ambulatoryStudy','ambulatoryResult','ambulatoryScenario','preventivePlan'];
const panels=ids.map(id=>document.getElementById(id));
const form=document.getElementById('ambulatoryForm');
const prev=document.getElementById('ambulatoryPrevious'),next=document.getElementById('ambulatoryNext');
let step=0;
function show(i){step=i;panels.forEach((p,j)=>p.hidden=j!==i);prev.hidden=i===0;next.hidden=i===panels.length-1;document.getElementById('ambulatoryProgress').style.width=((i+1)/panels.length*100)+'%';panels[i].scrollIntoView({block:'start'});}
form.addEventListener('submit',()=>{if(document.getElementById('ambulatoryResults').children.length&&!document.getElementById('ambulatoryError').textContent)show(2);});
prev.onclick=()=>show(Math.max(0,step-1));
next.onclick=()=>{if(step===0){if(document.getElementById('ambulatoryService').reportValidity())show(1);return;}if(step===1){form.requestSubmit();return;}show(Math.min(panels.length-1,step+1));};
document.getElementById('recoverIdentification').onclick=()=>document.getElementById('loadAmbulatory').click();
show(0);
})();
