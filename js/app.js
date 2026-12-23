const $=id=>document.getElementById(id);
let selectedStudy=null,currentStep=0,formData={},lastResult=null;
window.MAPOReportState=()=>({form:formData,result:lastResult||{}});
function yn(v){return v===true||v==='yes';}
function num(v){return Number(v||0);}
function openResultScreen(){if(typeof window.MAPOResultScreens?.showResult==='function'){window.MAPOResultScreens.showResult();return true;}return false;}
function openReportTablesScreen(){if(typeof window.MAPOResultScreens?.showTables==='function'){window.MAPOResultScreens.showTables();return true;}return false;}
function openSimulationScreen(){if(typeof window.MAPOResultScreens?.showSimulation==='function'){window.MAPOResultScreens.showSimulation();return true;}return false;}
function partialFactorButton(key){const names={fs:'Factor de elevación (FS)',fa:'Factor de ayudas menores (FA)',fc:'Factor de sillas de ruedas (FC)',famb:'Factor ambiente (Famb)',ff:'Factor formación (FF)'};return `<div class="partial-factor-box"><button type="button" class="secondary" data-partial-factor="${key}">Cálculo parcial de ${key.toUpperCase()}</button><div id="partial_${key}" class="schedule-preview" hidden></div></div>`;}
function renderQuestion(q){if(q.type==='yesno')return `<div class="question-card"><div class="question-label">${q.label}</div><div class="choice-row"><label class="choice"><input type="radio" name="${q.id}" value="yes" ${formData[q.id]===true?'checked':''}> Sí</label><label class="choice"><input type="radio" name="${q.id}" value="no" ${formData[q.id]===false?'checked':''}> No</label><button type="button" class="help-trigger question-help" data-question-help="${q.id}">?</button></div><div class="question-help-popover" id="qhelp_${q.id}" hidden>${q.help}</div></div>`;return `<div class="question-card"><label class="question-label">${q.label}<input id="field_${q.id}" type="number" min="0" step="any" value="${formData[q.id]??''}"></label><button type="button" class="help-trigger question-help" data-question-help="${q.id}">?</button><div class="question-help-popover" id="qhelp_${q.id}" hidden>${q.help}</div></div>`;}
function renderTaskTable(){const all=[...MAPO_TASKS.map(x=>({...x,official:true})),...EXTRA_MAPO_TASKS.map(x=>({...x,official:false}))],t=formData.tasks||{},shifts=['Mañana','Tarde','Noche'];return `<p>Registre cada tarea por turno. Para cada tarea indique las veces realizadas como <strong>total manual</strong>, <strong>total con ayuda</strong>, <strong>parcial manual</strong> y <strong>parcial con ayuda</strong>.</p><button type="button" class="help-trigger" data-task-help>?</button><div class="help-popover" id="taskHelp" hidden>Registro heredado de hospitalización. En ambulatorio se deberán distinguir las transferencias a y desde la camilla de exploración y las movilizaciones parciales de PC y NC, manuales o con ayuda, según el grupo de pacientes. Esta pantalla aún no incorpora esa ficha.</div><div class="task-table">${all.map(task=>`<div class="task-block"><div class="task-title"><strong>${task.official?'MAPO':'Adicional'}</strong> ${task.label}</div>${shifts.map((s,i)=>{const r=t[task.id]?.[i]||{};return `<div class="task-shift"><span>${s}</span><label>Total manual<input data-task="${task.id}" data-shift="${i}" data-kind="tm" type="number" min="0" value="${r.tm??''}"></label><label>Total con ayuda<input data-task="${task.id}" data-shift="${i}" data-kind="ta" type="number" min="0" value="${r.ta??''}"></label><label>Parcial manual<input data-task="${task.id}" data-shift="${i}" data-kind="pm" type="number" min="0" value="${r.pm??''}"></label><label>Parcial con ayuda<input data-task="${task.id}" data-shift="${i}" data-kind="pa" type="number" min="0" value="${r.pa??''}"></label></div>`}).join('')}</div>`).join('')}</div><div class="custom-task"><h4>Otra movilización no incluida</h4><p>Máximo 20 movilizaciones personalizadas.</p><div>${renderCustomTasks()}</div><button type="button" class="secondary" id="addCustomTask">+ Añadir otra movilización</button></div><div id="taskTotals" class="schedule-preview"></div>`;}
function renderCustomTasks(){return(formData.customTasks||[]).map((x,i)=>`<div class="custom-task-row"><input data-custom-name="${i}" type="text" placeholder="Describa la movilización" value="${x.name||''}"><div class="custom-four"><input data-custom="${i}" data-kind="tm" type="number" min="0" placeholder="TM" value="${x.tm??''}"><input data-custom="${i}" data-kind="ta" type="number" min="0" placeholder="TA" value="${x.ta??''}"><input data-custom="${i}" data-kind="pm" type="number" min="0" placeholder="PM" value="${x.pm??''}"><input data-custom="${i}" data-kind="pa" type="number" min="0" placeholder="PA" value="${x.pa??''}"></div></div>`).join('');}
function readTasks(){const t={};document.querySelectorAll('[data-task]').forEach(i=>{const id=i.dataset.task,s=Number(i.dataset.shift),k=i.dataset.kind;t[id]??={};t[id][s]??={};t[id][s][k]=num(i.value);});formData.tasks=t;formData.customTasks=[...document.querySelectorAll('[data-custom-name]')].map((n,i)=>{const x={name:n.value};document.querySelectorAll(`[data-custom="${i}"]`).forEach(v=>x[v.dataset.kind]=num(v.value));return x;});renderTaskTotals();}
function taskTotals(){let st=0,lta=0,sp=0,lpa=0;Object.values(formData.tasks||{}).forEach(v=>Object.values(v).forEach(r=>{st+=num(r.tm)+num(r.ta);lta+=num(r.ta);sp+=num(r.pm)+num(r.pa);lpa+=num(r.pa);}));return{st,lta,sp,lpa,stp:st+sp,pLTA:st?100*lta/st:null,pLPA:sp?100*lpa/sp:null};}
function renderTaskTotals(){const e=$('taskTotals');if(!e)return;const r=taskTotals();e.innerHTML=`<h4>Totales calculados</h4><p>ST = <b>${formatMapoNumber(r.st)}</b> · LTA = <b>${formatMapoNumber(r.lta)}</b> · SP = <b>${formatMapoNumber(r.sp)}</b> · LPA = <b>${formatMapoNumber(r.lpa)}</b> · STP = <b>${formatMapoNumber(r.stp)}</b></p><p>%LTA = <b>${r.pLTA==null?'No procede':formatMapoNumber(r.pLTA)+'%'}</b> · %LPA = <b>${r.pLPA==null?'No procede':formatMapoNumber(r.pLPA)+'%'}</b></p>`;}
function bindPartialFactorButtons(){document.querySelectorAll('[data-partial-factor]').forEach(b=>b.onclick=()=>{try{if(typeof window.saveStep==='function')window.saveStep();const key=b.dataset.partialFactor;const box=$(`partial_${key}`);const f=window.MAPOCalculationEngine.calculateHospitalizacionFactors(formData);const labels={fs:'Factor de elevación (FS)',fa:'Factor de ayudas menores (FA)',fc:'Factor de sillas de ruedas (FC)',famb:'Factor ambiente (Famb)',ff:'Factor formación (FF)'};let value=f[key];let detail='';if(key==='famb')detail=`PMB=${formatMapoNumber(f.details.pmB)} · PMWC=${formatMapoNumber(f.details.pmWC)} · PMH=${formatMapoNumber(f.details.pmH)} · PMamb=${formatMapoNumber(f.details.pmamb)}`;if(key==='fc')detail=`PMSR=${formatMapoNumber(f.details.pmsr)} · Suficiencia=${f.details.fcSufficient?'Sí':'No'}`;if(key==='fs')detail=`Suficiencia de equipamiento=${f.details.fsSufficient?'Sí':'No'} · Adecuación por tareas=${f.details.fsAdequate==null?'No procede':f.details.fsAdequate?'Sí':'No'} · LTA=${formatMapoNumber(f.taskTotals.lta)} / ST=${formatMapoNumber(f.taskTotals.st)}`;if(key==='fa')detail=`Suficiencia de ayudas=${f.details.faSufficient?'Sí':'No'} · Adecuación por tareas=${f.details.faAdequate==null?'No procede':f.details.faAdequate?'Sí':'No'} · LPA=${formatMapoNumber(f.taskTotals.lpa)} / SP=${formatMapoNumber(f.taskTotals.sp)}`;if(key==='fs'||key==='fa'){const count=Number(formData[key==='fs'?'nc':'pc']||0);if(!count)value='No procede (sin repercusión)';else if(!f.taskTotals[key==='fs'?'st':'sp'])value='Pendiente de revisión';}if(key==='ff')detail='Resultado obtenido a partir de curso, cobertura, antigüedad/eficacia e información.';box.innerHTML=`<strong>${labels[key]} = ${typeof value==='string'?value:formatMapoNumber(value)}</strong><br><span>${detail}</span>`;box.hidden=false;}catch(e){const box=$(`partial_${b.dataset.partialFactor}`);box.innerHTML=`<span class="error">${e.message}</span>`;box.hidden=false;}});}
function bindHelp(){document.querySelectorAll('.help-trigger[data-help],.help-trigger[data-question-help],.help-trigger[data-schedule-help],.help-trigger[data-task-help]').forEach(b=>b.onclick=()=>{const box=b.dataset.help?$(`help_${b.dataset.help}`):b.dataset.questionHelp?$(`qhelp_${b.dataset.questionHelp}`):b.dataset.scheduleHelp?$('scheduleHelp'):b.dataset.taskHelp?$('taskHelp'):null;if(!box)return;const was=box.hidden;document.querySelectorAll('.help-popover,.question-help-popover').forEach(p=>p.hidden=true);document.querySelectorAll('.help-trigger[aria-expanded]').forEach(p=>p.setAttribute('aria-expanded','false'));box.hidden=!was;b.setAttribute('aria-expanded',String(was));});}
function hospitalModuleNavigator(){const steps=MAPO_STUDIES.hospitalizacion.steps;const modules=steps.slice(1).map((s,i)=>({step:i+1,title:s.title}));return `<section class="module-navigator"><div class="module-navigator-heading"><h3>Módulos de la evaluación</h3><p>Puede acceder directamente a cualquier módulo sin recorrerlos uno a uno.</p></div><div class="module-navigator-grid">${modules.map(m=>`<button type="button" class="module-navigator-item" data-module-step="${m.step}"><strong>${m.title}</strong></button>`).join('')}</div></section>`;}
function bindModuleNavigator(){document.querySelectorAll('[data-module-step]').forEach(b=>b.onclick=()=>{try{saveStep();currentStep=Number(b.dataset.moduleStep);renderStep();$('error').hidden=true;}catch(e){$('error').textContent=e.message;$('error').hidden=false;}});}
function renderStep(){const study=MAPO_STUDIES[selectedStudy],step=study.steps[currentStep];if(step.custom==='reportDescription'||step.custom==='reportEquipment'||step.custom==='reportMinorAids'){$('studyTitle').textContent=study.title;$('studyDescription').textContent='';window.MAPOReportDescriptions?.render(step);$('previousStep').hidden=currentStep===0;$('nextStep').hidden=currentStep===study.steps.length-1;$('calculate').hidden=true;$('progressBar').style.width=`${(currentStep+1)/study.steps.length*100}%`;return;}$('studyTitle').textContent=study.title;$('studyDescription').textContent='';if(step.shiftSchedule){$('formContainer').innerHTML='';if(typeof window.renderWorkerSchedule==='function'){window.renderWorkerSchedule();}else{$('formContainer').innerHTML='<div class="error">No se ha cargado el módulo de horarios.</div>';}}else if(step.custom==='mobilizations')$('formContainer').innerHTML=`<div class="step-title-row"><h3>${step.title}</h3></div>${renderTaskTable()}`;else if(step.custom==='ambulatoryFF'){renderAmbulatoryFF();}else if(step.custom==='ambulatoryFA'){renderAmbulatoryFA();}else if(step.custom==='ambulatoryFB'){renderAmbulatoryFB();}else if(step.custom==='ambulatoryFST'||step.custom==='ambulatoryFSP'){renderAmbulatoryEquipmentFactor(step);}else if(step.questionGroup){const h=MAPO_HELP[step.helpKey];$('formContainer').innerHTML=`<div class="step-title-row"><h3>${step.title}</h3><button type="button" class="help-trigger" data-help="${step.helpKey}">?</button><div class="help-popover" id="help_${step.helpKey}" hidden><strong>${h.title}</strong>${h.html}</div></div><div class="question-list">${HOSPITALIZACION_QUESTIONS[step.questionGroup].map(renderQuestion).join('')}</div>${partialFactorButton(step.questionGroup)}`;}else $('formContainer').innerHTML=`<div class="step-title-row"><h3>${step.title}</h3></div><div class="grid ${currentStep===0&&selectedStudy==='hospitalizacion'?'mapo-identification-grid':''}">${(step.fields||[]).map(([id,label,type])=>`<label><span class="mapo-field-label">${label}${id==='codigo'?' <button type="button" class="help-trigger" style="width:28px;height:28px;min-width:28px;max-width:28px;flex:0 0 28px;padding:0;border:0;border-radius:50%;background:#0078d4;color:#fff;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;font-weight:800;line-height:1" data-help="codigoSala" aria-label="Ayuda sobre el código del servicio">?</button>':''}</span>${id==='codigo'?'<span class="help-popover" id="help_codigoSala" hidden>Rellene solo si la empresa dispone de un código interno para identificar el servicio ambulatorio evaluado.</span>':''}<input id="field_${id}" type="${type}" min="0" step="any" ${id==='unidad'&&window.MAPOMultiRoom?.state?.rooms?.length?'readonly':''} value="${String(formData[id]??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}">${['solicitanteEstudio','acompananteVisita','delegadoPrevencion'].includes(id)?'<small style="display:block;margin-top:4px;color:#526476">Indique el tratamiento de cortesía: Sr./Sra. o D./Dña., seguido del nombre y apellidos.</small>':''}</label>`).join('')}${step.moduleNavigation?hospitalModuleNavigator():''}</div>`;bindHelp();bindPartialFactorButtons();bindModuleNavigator();document.querySelectorAll('input[type=radio]').forEach(r=>{if(r.name.startsWith('amb-choice-'))return;r.onchange=()=>{if(r.name==='classificationMode'&&typeof window.renderWorkerSchedule==='function'){formData.workerSchedule=formData.workerSchedule||{};formData.workerSchedule.mode=r.value;window.renderWorkerSchedule();}else formData[r.name]=r.value==='yes';};});if(step.custom==='mobilizations'){document.querySelectorAll('[data-task]').forEach(i=>i.addEventListener('input',readTasks));document.querySelectorAll('[data-custom-name],[data-custom]').forEach(i=>i.addEventListener('input',readTasks));$('addCustomTask')?.addEventListener('click',()=>{formData.customTasks=formData.customTasks||[];if(formData.customTasks.length>=20){window.MAPODialog.alert('Máximo de 20 movilizaciones personalizadas.');return;}formData.customTasks.push({name:''});renderStep();});renderTaskTotals();}$('previousStep').hidden=currentStep===0;$('nextStep').hidden=currentStep===study.steps.length-1;$('calculate').hidden=currentStep!==study.steps.length-1;$('progressBar').style.width=`${(currentStep+1)/study.steps.length*100}%`;}
function saveStep(){const step=MAPO_STUDIES[selectedStudy].steps[currentStep];if(step.custom==='reportDescription'||step.custom==='reportEquipment'||step.custom==='reportMinorAids'){window.MAPOReportDescriptions?.capture();return;}if(step.shiftSchedule){if(typeof window.saveWorkerSchedule!=='function')throw Error('No se ha cargado el módulo de horarios.');window.saveWorkerSchedule();return;}if(step.custom==='mobilizations'){readTasks();return;}if(step.questionGroup){for(const q of HOSPITALIZACION_QUESTIONS[step.questionGroup]){if(q.type==='yesno'){if(formData[q.id]===undefined)throw Error(`Debe responder: ${q.label}`);}else{const raw=$(`field_${q.id}`).value.trim();if(raw==='')throw Error(`Debe introducir: ${q.label}`);if(Number(raw)<0)throw Error(`${q.label} no puede ser negativo.`);formData[q.id]=Number(raw);}}}else for(const[id,label,type]of step.fields||[]){const input=$(`field_${id}`);if(!input)continue;const raw=input.value.trim();if(type==='number'&&raw!==''&&Number(raw)<0)throw Error(`${label} no puede ser negativo.`);formData[id]=type==='number'&&raw!==''?Number(raw):raw;}}
function selectStudy(key){const err=$('error');if(err){err.textContent='';err.hidden=true;}selectedStudy=key;currentStep=0;formData={};lastResult=null;$('studySelection').hidden=true;$('studyPanel').hidden=false;$('result').hidden=true;renderStep();}
document.querySelectorAll('.study-option').forEach(b=>b.onclick=()=>selectStudy(b.dataset.study));

$('nextStep').onclick=()=>{try{saveStep();currentStep++;renderStep();$('error').hidden=true;}catch(e){$('error').textContent=e.message;$('error').hidden=false;}};
$('previousStep').onclick=()=>{try{saveStep();currentStep--;renderStep();$('error').hidden=true;}catch(e){$('error').textContent=e.message;$('error').hidden=false;}};
// En este repositorio independiente, la clave histórica «hospitalizacion» identifica
// el formulario ambulatorio. Nunca se llama al motor hospitalario para la exposición.
function calculateCurrentAmbulatoryResult(){
 if(selectedStudy!=='hospitalizacion')throw Error('Este modelo aún está en construcción.');
 lastResult=null;
 const room=window.MAPOMultiRoom?.state?.rooms?.[window.MAPOMultiRoom.state.active];
 if(room){room.lastResult=null;room.formData=JSON.parse(JSON.stringify(formData));room.currentStep=currentStep;}
 lastResult=window.MAPOAmbulatoryExposure.calculate(formData);
 if(room)room.lastResult=JSON.parse(JSON.stringify(lastResult));
 return lastResult;
}
window.calculateCurrentAmbulatoryResult=calculateCurrentAmbulatoryResult;
$('calculate').onclick=()=>{try{saveStep();calculateCurrentAmbulatoryResult();$('error').hidden=true;if(window.MAPOMultiRoom?.state?.rooms?.length>1)window.MAPOResultScreens.showMultiRoomHub();else openResultScreen();}catch(e){$('error').textContent=e.message;$('error').hidden=false;$('result').hidden=true;}};

$('openMapoSimulation')?.addEventListener('click',e=>{if(typeof window.MAPOResultScreens?.showSimulation==='function'){e.preventDefault();e.stopImmediatePropagation();openSimulationScreen();}});
window.renderStep=renderStep;
window.saveStep=saveStep;
window.selectStudy=selectStudy;
window.openMapoResultScreen=openResultScreen;
window.openReportTablesScreen=openReportTablesScreen;
window.openMapoSimulationScreen=openSimulationScreen;

(function(){
'use strict';
let mapoHasUnsavedChanges=false;
function markMapoDirty(){mapoHasUnsavedChanges=true;}
function clearMapoDirty(){mapoHasUnsavedChanges=false;}
document.addEventListener('input',markMapoDirty,true);
document.addEventListener('change',markMapoDirty,true);
window.addEventListener('beforeunload',e=>{if(!mapoHasUnsavedChanges)return;e.preventDefault();e.returnValue='';});
window.MAPOCloseGuard={markDirty:markMapoDirty,clearDirty:clearMapoDirty};
})();
function calculateAmbulatoryEquipmentFactor(kind,form=formData){
 const counts=window.MAPOAmbulatoryCounts.calculate(form);
 if(counts.errors.length)return {errors:counts.errors};
 const total=kind==='FST'?counts.ST:counts.SP, aided=kind==='FST'?counts.LTA:counts.LPA;
 if(total===0)return {total,aided,percentage:null,level:null,errors:[],reason:kind==='FST'?(form.nc===0||form.accesosDiariosTotales===0?'No hay pacientes NC.':'No se realizan levantamientos totales.'):'No se realizan levantamientos parciales.'};
 const percentage=100*aided/total;
 return {total,aided,percentage,level:percentage>=90?'Irrelevante':kind==='FST'&&percentage>=50?'Media':'Alta',errors:[]};
}
// Resúmenes compactos como los de Pacientes de Hospitalización.
function renderAmbulatorySummaryCards(host,items){
 host.className='patient-summary-grid amb-summary-grid';host.replaceChildren();
 for(const [label,value,level] of items){
  const card=document.createElement('div');
  const title=document.createElement('strong');title.className='amb-summary-label';title.textContent=label;
  const result=document.createElement('strong');result.className='amb-summary-value';result.textContent=value;
  if(level)result.style.color=({Alta:'#a51e26',Media:'#986000',Irrelevante:'#207044'}[level]||'');
  card.append(title,result);host.append(card);
 }
}
function renderAmbulatoryEquipmentFactor(step){
 const kind=step.custom==='ambulatoryFST'?'FST':'FSP', st=kind==='FST', x=calculateAmbulatoryEquipmentFactor(kind);
 const host=document.getElementById('formContainer');
 host.innerHTML='<div class="step-title-row"><h3>'+step.title+'</h3></div><section class="registry-card bath-registry-card"><p>Porcentaje de levantamientos '+(st?'totales':'parciales')+' con ayudas ('+(st?'ATTPERST':'ATTPERSP')+')</p><p><strong>'+(st?'ATTPERST = LTA / ST × 100':'ATTPERSP = LPA / SP × 100')+'</strong></p><div id="ambFactorValues"></div><div class="mob-table-wrap"><table class="mob-table amb-criteria-table"><thead><tr><th scope="col">Porcentaje con ayudas</th><th scope="col">Inadecuación ergonómica</th></tr></thead><tbody>'+(st?'<tr><td>Inferior al 50 %</td><td>Alta</td></tr><tr><td>Desde el 50 % hasta menos del 90 %</td><td>Media</td></tr>':'<tr><td>Inferior al 90 %</td><td>Alta</td></tr>')+'<tr><td>Igual o superior al 90 %</td><td>Irrelevante</td></tr></tbody></table></div></section>';
 const box=document.getElementById('ambFactorValues');
 if(x.errors.length){box.className='schedule-preview st-warning';box.textContent='Revise Tareas de movilización: '+x.errors.join(' ');return;}
 const fmt=formatMapoNumber;
 renderAmbulatorySummaryCards(box,[
  [st?'ST — Suma de levantamientos totales':'SP — Suma de levantamientos parciales',fmt(x.total)],
  [st?'LTA — Levantamientos totales con ayudas':'LPA — Levantamientos parciales con ayudas',fmt(x.aided)],
  [st?'ATTPERST':'ATTPERSP',x.percentage===null?'No procede':fmt(x.percentage)+' %'],
  ['Inadecuación ergonómica',x.level||'No procede',x.level]
 ]);
 if(x.reason){const note=document.createElement('p');note.className='schedule-preview';note.textContent=x.reason;box.insertAdjacentElement('afterend',note);}
}
window.MAPOAmbulatoryEquipment={calculate:calculateAmbulatoryEquipmentFactor};

const ambFBSpecs={camillas:[['Inadecuado funcionamiento de los frenos',1],['Fija en altura',2],['Barras laterales inadecuadas (suponen un obstáculo)',2],['Necesidad de realizar elevaciones parciales manuales',1]],sillas:[['Inadecuado funcionamiento de los frenos',1],['Reposabrazos no extraíbles o abatibles',1],['Respaldo inadecuado H>90; inclinación>100º',1],['Anchura máxima inadecuada >70 cm',1],['Reposapiés no extraíble o no reclinable',0],['Mal estado de mantenimiento',0]]};
function calculateAmbulatoryFB(form=formData){
 const d=form.ambulatoryFB||{},out={errors:[]};
 for(const [key,spec] of Object.entries(ambFBSpecs)){
 const rows=d[key]??(d[key+'Absent']===true?[]:null);if(!Array.isArray(rows)||(!rows.length&&d[key+'Absent']!==true)){out.errors.push('Indique los tipos de '+key+' o confirme su ausencia.');continue;}if(rows.length&&d[key+'Absent']===true){out.errors.push('Se ha confirmado la ausencia de '+key+', pero hay unidades registradas. Revise la ficha.');continue;}
 let units=0,points=0;
 for(const [i,row] of rows.entries()){
  const missing=[];
  if(!row?.name?.trim())missing.push('descripción');
  if(!Number.isInteger(row?.units)||row.units<=0)missing.push('número de unidades (mayor que 0)');
  spec.forEach(([label],j)=>{if(typeof row?.flags?.[j]!=='boolean')missing.push(label.replace(/ \([0-9.]+\)$/,''));});
  if(missing.length){out.errors.push(key+', tipo '+(i+1)+': complete '+missing.join('; ')+'.');continue;}
  units+=row.units;points+=row.units*spec.reduce((n,entry,j)=>n+(row.flags[j]?entry[1]:0),0);
 }
 out[key]={units,points,mean:units?points/units:0};
 }
 if(!out.errors.length){out.PMCLL=out.camillas.mean;out.PMSR=out.sillas.mean;out.SRCLL=Math.round((out.PMCLL+out.PMSR)*100)/100;out.level=out.camillas.units+out.sillas.units===0?null:out.SRCLL<=3.33?'Irrelevante':out.SRCLL<=6.66?'Media':'Alta';if(out.level===null)out.reason='No se utilizan camillas ni sillas de ruedas.';}return out;
}
// FB y FA comparten exactamente la estructura de fichas de Baños.
const ambRegistryPresentation={
 camillas:{title:'Descripción de las camillas utilizadas habitualmente por las personas trabajadoras',badge:'PMCLL',absence:'No se utilizan camillas',add:'+ Añadir tipo de camilla',description:'Tipo / marca y modelo'},
 sillas:{title:'Descripción de las sillas de ruedas utilizadas habitualmente por las personas trabajadoras',badge:'PMSR',absence:'No se utilizan sillas de ruedas',add:'+ Añadir tipo de silla de ruedas',description:'Tipo / marca y modelo'},
 consultas:{title:'Descripción del ambiente/entorno del servicio ambulatorio con salas de consulta',badge:'PMA',absence:'No existen consultas',add:'+ Añadir tipo de sala de consulta',description:'Descripción del tipo de instalación'},
 habitaciones:{title:'Descripción del ambiente/entorno del servicio ambulatorio con habitaciones (hospital de día)',badge:'PMH',absence:'No existen habitaciones',add:'+ Añadir tipo de habitación',description:'Descripción del tipo de instalación'}
};
function renderAmbulatoryRegistrySection(key,spec,d,host,refresh,rerender){
 const config=ambRegistryPresentation[key],rows=d[key]||(d[key]=[]);
 const section=document.createElement('section');
 const title=document.createElement('h3');title.textContent=config.title;section.append(title);
 const absent=document.createElement('label');absent.className='choice';absent.style.margin='0 0 12px';
 const check=document.createElement('input');check.type='checkbox';check.checked=d[key+'Absent']===true;check.disabled=rows.length>0;
 check.onchange=()=>{d[key+'Absent']=check.checked;refresh();};
 absent.append(check,document.createTextNode(config.absence));section.append(absent);
 const add=document.createElement('button');add.type='button';add.className='secondary bath-add-top';add.textContent=config.add;
 add.onclick=()=>{d[key+'Absent']=false;rows.push({name:'',units:null,flags:spec.map(()=>null)});rerender();};section.append(add);
 const list=document.createElement('div');list.className='registry-list';
 rows.forEach((row,i)=>{
  // Mismas clases y jerarquía que renderRegistry() en bathrooms_ui.js.
  const card=document.createElement('div');card.className='registry-card bath-registry-card';
  const head=document.createElement('div');head.className='registry-card-head';
  const heading=document.createElement('h4');heading.textContent='Tipo '+(i+1);
  const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;gap:8px';
  const badge=document.createElement('span');badge.className='bath-type-badge';badge.textContent=config.badge;
  const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.style.width='auto';remove.textContent='Eliminar';
  remove.onclick=()=>{rows.splice(i,1);rerender();};controls.append(badge,remove);head.append(heading,controls);card.append(head);
  const fields=document.createElement('div');fields.className='grid';
  function field(label,type,value,change){
   const l=document.createElement('label');l.textContent=label;
   const input=document.createElement('input');input.type=type;input.value=value??'';
   if(type==='number'){input.min='1';input.step='1';}
   input.oninput=()=>{change(input.value);refresh();};l.append(input);fields.append(l);
  }
  field(config.description,'text',row.name,v=>row.name=v);
  field('Número de unidades','number',row.units,v=>row.units=v===''?null:Number(v));card.append(fields);
  const questions=document.createElement('div');questions.className='registry-questions';
  spec.forEach(([label],j)=>questions.append(ambChoice(label,row.flags[j],v=>{row.flags[j]=v;refresh();})));
  card.append(questions);
  // Conservar la fotografía de este tipo, con botones del estilo común.
  const photo=document.createElement('input');photo.type='file';photo.accept='image/*';photo.hidden=true;
  photo.onchange=()=>{if(!photo.files[0])return;const reader=new FileReader();reader.onload=()=>{row.photo=reader.result;rerender();};reader.readAsDataURL(photo.files[0]);};
  card.append(photo);
  if(row.photo){
   const frame=document.createElement('div');frame.className='mapo-photo-frame';const img=document.createElement('img');img.src=row.photo;img.alt='Fotografía del tipo '+(i+1);frame.append(img);card.append(frame);
  }
  const photoActions=document.createElement('div');photoActions.className='actions';photoActions.style.cssText='justify-content:flex-start;flex-wrap:wrap;margin-top:12px';
  const select=document.createElement('button');select.type='button';select.className='secondary';select.textContent=row.photo?'Cambiar fotografía':'Añadir fotografía';select.onclick=()=>photo.click();photoActions.append(select);
  if(row.photo){const del=document.createElement('button');del.type='button';del.className='secondary';del.textContent='Eliminar fotografía';del.onclick=()=>{delete row.photo;rerender();};photoActions.append(del);}
  card.append(photoActions);list.append(card);
 });
 if(rows.length)section.append(list);
 host.append(section);
}
function renderAmbulatoryFB(){
 const d=formData.ambulatoryFB||(formData.ambulatoryFB={}),host=document.getElementById('formContainer');host.replaceChildren();
 const heading=document.createElement('div');heading.className='step-title-row';
 const h=document.createElement('h3');h.textContent='Factor camilla/silla de ruedas (FB)';heading.append(h);host.append(heading);
 const result=document.createElement('div');result.className='schedule-preview';
 function refresh(){const x=calculateAmbulatoryFB();result.textContent=x.errors.length?x.errors.join(' '):'PMCLL = '+formatMapoNumber(x.PMCLL)+' · PMSR = '+formatMapoNumber(x.PMSR)+' · SRCLL = '+formatMapoNumber(x.SRCLL)+' · Inadecuación ergonómica: '+(x.level||'No procede');result.style.color=({Alta:'#a51e26',Media:'#986000',Irrelevante:'#207044'}[x.level]||'');}
 for(const [key,spec] of Object.entries(ambFBSpecs))renderAmbulatoryRegistrySection(key,spec,d,host,refresh,renderAmbulatoryFB);
 host.append(result);const criteria=document.createElement('p');criteria.textContent='SRCLL: 0,00–3,33 Irrelevante · 3,34–6,66 Media · 6,67–10,00 Alta';host.append(criteria);refresh();
}
window.MAPOAmbulatoryFB={calculate:calculateAmbulatoryFB,criteria:()=>Object.fromEntries(Object.entries(ambFBSpecs).map(([key,spec])=>[key,spec.map(([label])=>label)]))};

const ambFASpecs={consultas:[['Espacio inadecuado para la utilización de ayudas',2],['Camilla fija en altura',2],['Barras laterales de la camilla inadecuadas',1],['Necesidad de elevar parte de la camilla de exploración',1],['Sillón para paciente <50 cm',0.5],['Ancho de la puerta <85 cm',1]],habitaciones:[['Espacio entre cama y cama o cama y pared <90 cm',2],['Espacio libre desde los pies de la cama <120 cm',2],['Cama inadecuada requiere levantamiento manual de una sección',1],['Espacio entre la cama y el suelo <15 cm',2],['Sillón para paciente <50 cm',0.5]]};
function calculateAmbulatoryFA(form=formData){
 const d=form.ambulatoryFA||{},out={errors:[]};
 for(const [key,spec] of Object.entries(ambFASpecs)){
 const rows=d[key]??(d[key+'Absent']===true?[]:null);if(!Array.isArray(rows)||(!rows.length&&d[key+'Absent']!==true)){out.errors.push('Indique los tipos de '+key+' o confirme su ausencia.');continue;}if(rows.length&&d[key+'Absent']===true){out.errors.push('Se ha confirmado la ausencia de '+key+', pero hay unidades registradas. Revise la ficha.');continue;}
 let units=0,points=0;
 for(const [i,row] of rows.entries()){
  const missing=[];
  if(!row?.name?.trim())missing.push('descripción');
  if(!Number.isInteger(row?.units)||row.units<=0)missing.push('número de unidades (mayor que 0)');
  spec.forEach(([label],j)=>{if(typeof row?.flags?.[j]!=='boolean')missing.push(label.replace(/ \([0-9.]+\)$/,''));});
  if(missing.length){out.errors.push(key+', tipo '+(i+1)+': complete '+missing.join('; ')+'.');continue;}
  units+=row.units;points+=row.units*spec.reduce((n,entry,j)=>n+(row.flags[j]?entry[1]:0),0);
 }
 out[key]={units,points,mean:units?points/units:0};
 }
 if(!out.errors.length){out.PMA=out.consultas.units?out.consultas.mean:null;out.PMH=out.habitaciones.units?out.habitaciones.mean:null;const n=out.consultas.units+out.habitaciones.units;out.PMAMB=n?Math.round(100*(out.consultas.points+out.habitaciones.points)/n)/100:null;out.level=n?out.PMAMB<=2.5?'Irrelevante':out.PMAMB<=5?'Media':'Alta':null;if(!n)out.reason='No existen salas de consulta ni habitaciones de hospital de día.';}return out;
}
function renderAmbulatoryFA(){
 const d=formData.ambulatoryFA||(formData.ambulatoryFA={}),host=document.getElementById('formContainer');host.replaceChildren();
 const heading=document.createElement('div');heading.className='step-title-row';
 const h=document.createElement('h3');h.textContent='Factor ambiente/entorno (FA)';heading.append(h);host.append(heading);
 const result=document.createElement('div');result.className='schedule-preview';
 function refresh(){const x=calculateAmbulatoryFA();result.textContent=x.errors.length?x.errors.join(' '):'PMA = '+formatMapoNumber(x.PMA,'No procede')+' · PMH = '+formatMapoNumber(x.PMH,'No procede')+' · PMAMB = '+formatMapoNumber(x.PMAMB,'No procede')+' · Inadecuación ergonómica: '+(x.level||'No procede');result.style.color=({Alta:'#a51e26',Media:'#986000',Irrelevante:'#207044'}[x.level]||'');}
 for(const [key,spec] of Object.entries(ambFASpecs))renderAmbulatoryRegistrySection(key,spec,d,host,refresh,renderAmbulatoryFA);
 host.append(result);const criteria=document.createElement('p');criteria.textContent='PMAMB: 0,00–2,50 Irrelevante · 2,51–5,00 Media · 5,01–7,50 Alta';host.append(criteria);refresh();
}
window.MAPOAmbulatoryFA={calculate:calculateAmbulatoryFA,criteria:()=>Object.fromEntries(Object.entries(ambFASpecs).map(([key,spec])=>[key,spec.map(([label])=>label)]))};
// Word V2 diciembre 2025, apartados 1.4 y 3.4: comprobar cada requisito
// del curso por separado. El campo antiguo "adequate" no acredita estos requisitos.
const ambFFCourseCriteria=[
 ['courseTheoryPractice','¿El curso fue teórico-práctico?','curso teórico-práctico'],
 ['courseAidPractice','¿Incluyó una parte práctica dedicada a la utilización de equipos de ayuda?','práctica con equipos de ayuda'],
 ['courseOrganizedByCenter','¿El curso fue organizado por el propio centro hospitalario?','organización por el propio centro']
];
function calculateAmbulatoryFF(form=formData){
 const d=form.ambulatoryFF||{},errors=[],notes=[];
 // Cobertura sin denominador: solo procede omitirla si se confirma que no hay personal
 // y no existen accesos NA ni Op positivo. Un total vacío continúa pendiente.
 if(d.total===0&&(form.op==null||form.op===0||form.op==='')&&((form.nc===0&&form.pc===0)||form.accesosDiariosTotales===0)){
  if((d.training===true&&typeof d.trained==='number'&&d.trained>0)||((d.info===true||d.practice===true)&&typeof d.informed==='number'&&d.informed>0))return {errors:['Factor formación: hay personas formadas o informadas registradas, pero el total de personas trabajadoras es 0. Revise la ficha.']};
  return {errors:[],coverage:null,infoCoverage:null,level:null,courseAdequate:null,reason:'No hay personas trabajadoras que realicen movilizaciones.'};
 }
 const valid=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const training=d.training===true,information=d.info===true||d.practice===true;
 for(const [k,label] of [['training','formación específica'],['practice','entrenamiento en equipos'],['info','entrega de información'],['verified','evaluación de la eficacia']])if(typeof d[k]!=='boolean')errors.push('Indique Sí o No en '+label+'.');
 if(!Number.isInteger(d.total)||d.total<=0)errors.push('Indique el número total de personas trabajadoras del servicio (mayor que 0 si existe personal expuesto).');
 if(training){
  if(!valid(d.months,0,Infinity))errors.push('Indique los meses transcurridos desde la formación.');
  if(!valid(d.hours,0,Infinity))errors.push('Indique las horas de formación por persona.');
  if(!Number.isInteger(d.trained)||!valid(d.trained,0,d.total))errors.push('Indique cuántas personas recibieron formación (entre 0 y el total).');
 }
 if(information&&(!Number.isInteger(d.informed)||!valid(d.informed,0,d.total)))errors.push('Indique el número de personas que recibieron información o adiestramiento, sin duplicidades (entre 0 y el total).');
 if(errors.length)return {errors};

 const coverage=training?100*d.trained/d.total:0,infoCoverage=information?100*d.informed/d.total:0;
 const recent=training&&d.months<=24;
 let courseAdequate=null,level='Alta',criterion='';
 let failed=[],unknown=[];
 if(training){
  if(d.hours<6)failed.push('duración inferior a 6 horas');
  for(const [key,,description] of ambFFCourseCriteria){
   if(d[key]===false)failed.push('no cumple: '+description);
   else if(d[key]!==true)unknown.push(description);
  }
  // Basta un requisito incumplido para que el curso sea inadecuado. Los
  // requisitos no respondidos se señalan, pero no pueden mejorar ese resultado.
  if(failed.length){
   courseAdequate=false;
   if(unknown.length)notes.push('Complete los requisitos del curso pendientes: '+unknown.join(', ')+'. Su respuesta no cambia la inadecuación alta mientras exista algún requisito incumplido.');
  }else if(unknown.length){
   errors.push('Confirme los requisitos del curso adecuado: '+unknown.join(', ')+'.');
   // Un curso previamente marcado como adecuado no basta para una clasificación favorable.
  }else courseAdequate=true;
 }
 if(errors.length)return {errors,coverage,infoCoverage,courseAdequate};

 const evaluated=d.verified===true;
 const courseEffective=training&&evaluated?(typeof d.courseEffective==='boolean'?d.courseEffective:null):false;
 const infoEffective=information&&evaluated?(typeof d.infoEffective==='boolean'?d.infoEffective:null):false;
 if(training&&evaluated&&courseEffective===null){
  if(courseAdequate&&coverage>=75&&!recent)errors.push('Confirme si la evaluación verificó la eficacia de la formación específica en MMP. Un curso de más de 24 meses requiere eficacia verificada.');
  else notes.push('No se ha indicado el resultado de la evaluación de la eficacia de la formación específica. En este supuesto no cambia la clasificación.');
 }
 if(information&&evaluated&&infoEffective===null)notes.push('No se ha indicado si la evaluación confirmó la eficacia de la información/entrenamiento. Esto no sustituye un curso adecuado.');
 if(errors.length)return {errors,coverage,infoCoverage,courseAdequate};
 if(training&&courseAdequate){
  if(coverage>=75&&(recent||courseEffective===true)){
   level='Irrelevante';criterion=recent?'Curso adecuado de hasta 24 meses con cobertura de al menos el 75 %.':'Curso adecuado de más de 24 meses con cobertura de al menos el 75 % y eficacia verificada.';
  }else if(recent&&coverage>=50&&coverage<75){
   level='Media';criterion='Curso adecuado de hasta 24 meses con cobertura entre el 50 % y menos del 75 %.';
  }else if(!recent&&coverage>=75){
   criterion='Curso adecuado de más de 24 meses sin eficacia verificada.';
  }else if(!recent){
   criterion='Curso adecuado de más de 24 meses con cobertura inferior al 75 %; no cumple el criterio para cursos anteriores.';
  }else criterion='Curso adecuado con cobertura inferior al 50 %.';
 }else if(training){
  criterion='Curso no adecuado: '+failed.join('; ')+'.';
 }else if(information){
  criterion=infoCoverage>=90&&infoEffective===true?'Solo información/entrenamiento, con cobertura de al menos el 90 % y eficacia verificada. El Word establece inadecuación alta.':'Solo información/entrenamiento; no sustituye la formación mediante un curso adecuado.';
 }else{
  criterion='No se ha registrado formación específica, información ni entrenamiento.';
  if(evaluated)notes.push('Se ha indicado una evaluación de eficacia sin formación, información ni entrenamiento registrados. Revise las respuestas.');
 }
 return {errors,coverage,infoCoverage,courseAdequate,courseEffective:training?courseEffective:null,infoEffective:information?infoEffective:null,level,criterion,notes};
}
function renderAmbulatoryFF(){
 const d=formData.ambulatoryFF||(formData.ambulatoryFF={}),host=document.getElementById('formContainer');host.replaceChildren();
 const heading=document.createElement('div');heading.className='step-title-row';
 const h=document.createElement('h3');h.textContent='Factor formación (FF)';heading.append(h);host.append(heading);
 // Mismo contenedor y recuadros que las fichas de Baños, FB y FA.
 const section=document.createElement('section');section.className='registry-card bath-registry-card';
 const panel=document.createElement('div');panel.className='registry-questions room-question-grid amb-formation-questions';section.append(panel);host.append(section);
 const result=document.createElement('div');result.className='schedule-preview';
 function refresh(){
  const x=calculateAmbulatoryFF();
  const summary=x.reason||'Cobertura de formación: '+formatMapoNumber(x.coverage)+' % · Cobertura de información/entrenamiento: '+formatMapoNumber(x.infoCoverage)+' %'+(d.training?' · Curso adecuado: '+(x.courseAdequate===true?'Sí':x.courseAdequate===false?'No':'Pendiente'):'')+' · Inadecuación ergonómica: '+(x.level||'Pendiente');
  result.textContent=x.errors.length?x.errors.join(' '):[summary,x.criterion,...(x.notes||[])].filter(Boolean).join(' ');
  result.style.color=({Alta:'#a51e26',Media:'#986000',Irrelevante:'#207044'}[x.level]||'');
 }
 function field(key,label,type,integer=false){
  if(type==='bool'){panel.append(ambChoice(label,d[key],v=>{d[key]=v;renderAmbulatoryFF();}));return;}
  const card=document.createElement('div');
  const l=document.createElement('label');
  const title=document.createElement('strong');title.textContent=label;
  const el=document.createElement('input');el.type='number';el.min='0';el.step=integer?'1':'any';el.value=d[key]??'';
  el.oninput=()=>{d[key]=el.value===''?null:Number(el.value);refresh();};
  l.append(title,el);card.append(l);panel.append(card);
 }
 field('total','Número total de personas trabajadoras del servicio','number',true);
 field('training','¿Se ha realizado formación específica en MMP?','bool');
 if(d.training===true){
  field('months','¿Hace cuántos meses?','number');
  field('hours','¿Cuántas horas por persona trabajadora?','number');
  field('trained','¿A cuántas personas trabajadoras?','number',true);
  for(const [key,label] of ambFFCourseCriteria)field(key,label,'bool');
 }
 field('practice','¿Se ha realizado entrenamiento en el uso de equipos?','bool');
 field('info','¿Se ha entregado información mediante material informativo relativo a MMP?','bool');
 if(d.info||d.practice)field('informed','Número de personas trabajadoras que recibieron información o entrenamiento (sin duplicidades)','number',true);
 field('verified','¿Se ha realizado la evaluación de la eficacia de la formación/información?','bool');
 if(d.verified===true&&d.training===true)field('courseEffective','¿Se ha confirmado la eficacia de la formación específica en MMP?','bool');
 if(d.verified===true&&(d.info===true||d.practice===true))field('infoEffective','¿Se ha confirmado la eficacia de la información/entrenamiento?','bool');
 host.append(result);
 const p=document.createElement('p');p.textContent='Curso adecuado: teórico-práctico, de al menos 6 horas, con práctica dedicada a equipos de ayuda y organizado por el propio centro. Cobertura ≥75 % y antigüedad ≤24 meses, o >24 meses con eficacia verificada: Irrelevante. Curso adecuado reciente con cobertura ≥50 % y <75 %: Media. Solo información/entrenamiento o resto de supuestos: Alta.';
 host.append(p);refresh();
}
window.MAPOAmbulatoryFF={calculate:calculateAmbulatoryFF,courseCriteria:()=>ambFFCourseCriteria.map(([key,label])=>[key,label])};

let ambChoiceId=0;
function ambChoice(label,value,change){
 const card=document.createElement('div');
 const title=document.createElement('strong');title.textContent=label;
 const choices=document.createElement('div');choices.className='choice-row';
 const name='amb-choice-'+(++ambChoiceId);
 for(const [v,t] of [[true,'Sí'],[false,'No']]){
  const l=document.createElement('label');l.className='choice';
  const input=document.createElement('input');input.type='radio';input.name=name;input.value=v?'yes':'no';input.checked=value===v;
  input.onchange=()=>{if(input.checked)change(v);};
  l.append(input,document.createTextNode(' '+t));choices.append(l);
 }
 card.append(title,choices);return card;
}
