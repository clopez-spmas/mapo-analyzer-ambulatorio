const HOSPITALIZATION_MOBILIZATIONS=[
{id:'head_bed',name:'Desplazamiento hacia la cabecera de la cama',source:'MAPO'},{id:'bed_wheelchair',name:'De la cama a la silla de ruedas / sillón / silla',source:'MAPO'},{id:'wheelchair_bed',name:'De la silla de ruedas / sillón / silla a la cama',source:'MAPO'},{id:'bed_stretcher',name:'De la cama a la camilla',source:'MAPO'},{id:'stretcher_bed',name:'De la camilla a la cama',source:'MAPO'},{id:'wheelchair_toilet',name:'De la silla de ruedas al WC',source:'MAPO'},{id:'toilet_wheelchair',name:'Del WC a la silla de ruedas',source:'MAPO'},{id:'bed_turning',name:'Rotación en la cama y cambio postural (cambio de decúbito)',source:'MAPO'},{id:'sit_to_stand',name:'Levantamiento de posición sentada a postura de pie',source:'MAPO'},{id:'bed_shower',name:'De la cama a la silla de ducha / baño',source:'Complementaria'},{id:'shower_bed',name:'De la silla de ducha / baño a la cama',source:'Complementaria'},{id:'wheelchair_armchair',name:'De la silla de ruedas a sillón / butaca',source:'Complementaria'},{id:'armchair_wheelchair',name:'Del sillón / butaca a la silla de ruedas',source:'Complementaria'},{id:'reposition_chair',name:'Reposicionamiento del paciente en silla de ruedas / sillón',source:'Complementaria'},{id:'move_up_bed',name:'Desplazamiento del paciente hacia arriba en la cama',source:'Complementaria'},{id:'sit_edge',name:'De acostado a sentado en el borde de la cama',source:'Complementaria'}];
// Los registros antiguos con valores se conservan como tareas personalizadas, no como opciones predefinidas.
const RETIRED_MOBILIZATIONS={"roll_bed":"Giro / rodamiento de un lado a otro en la cama","floor_recovery":"Recuperación de un paciente desde el suelo","bed_exam":"De la cama a mesa de exploración / procedimiento","exam_bed":"De mesa de exploración / procedimiento a la cama","giro_cama":"Giro / rodamiento de un lado a otro en la cama","suelo":"Recuperación de un paciente desde el suelo","cama_exploracion":"De la cama a mesa de exploración / procedimiento","exploracion_cama":"De mesa de exploración / procedimiento a la cama"};
function recoverRetiredMobilizations(d){
 if(!d?.entries)return d;
 if(!Array.isArray(d.custom))d.custom=[];
 for(const [id,name] of Object.entries(RETIRED_MOBILIZATIONS)){
  const e=d.entries[id];
  const hasData=e&&['manualTotal','manualPartial','aidedTotal','aidedPartial'].some(k=>Array.isArray(e[k])&&e[k].some(v=>Number(v)>0));
  if(hasData&&!d.custom.some(x=>x.id===id))d.custom.push({id,name,category:null,turn:null});
 }
 return d;
}
const MOBILIZATION_LIMITS={maxCustom:20};
function emptyMobilizationEntry(){return{manualTotal:[0,0,0],manualPartial:[0,0,0],aidedTotal:[0,0,0],aidedPartial:[0,0,0]};}
function emptyMobilizationData(){return{entries:{},custom:[]};}
function mobilizationScope(cat,turn){return `${String(cat??'')}_${String(turn??'')}`;}
function mobilizationData(){if(!formData.mobilizations)formData.mobilizations=emptyMobilizationData();return recoverRetiredMobilizations(formData.mobilizations);}
const MOB_COLUMNS=[
 {key:'aidedTotal',label:'Totales con ayuda',group:'Totales',kind:'Con ayuda'},
 {key:'manualTotal',label:'Totales sin ayuda',group:'Totales',kind:'Sin ayuda'},
 {key:'aidedPartial',label:'Parciales con ayuda',group:'Parciales',kind:'Con ayuda'},
 {key:'manualPartial',label:'Parciales sin ayuda',group:'Parciales',kind:'Sin ayuda'}
];
const LEGACY_SP_COLUMNS=MOB_COLUMNS.filter(c=>c.group==='Parciales');
const MOB_TURNS=['Mañana','Tarde','Noche'];
function mobEscape(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function customForTurn(d,turn){
 return (d.custom||[]).filter(x=>{
  if(x.archivedTotalOnly)return false;
  if(x.turn!==null&&x.turn!==undefined&&x.turn!==''&&[0,1,2].includes(Number(x.turn)))return Number(x.turn)===turn;
  const scope=String(x.scope||'').match(/_([012])$/);if(scope)return Number(scope[1])===turn;
  const e=d.entries[x.id];const turns=[0,1,2].filter(i=>MOB_COLUMNS.some(({key})=>Number(e?.[key]?.[i]||0)>0));
  return turns.length?turns.includes(turn):turn===0;
 });
}
function mobInput(k,s,v,name,label){return `<input class="mob-count" type="number" min="0" step="1" data-mob-key="${k}" data-mob-shift="${s}" value="${Number(v)||0}" aria-label="${mobEscape(name+' — '+label+' — '+MOB_TURNS[s])}">`;}
function mobTable(turn,d){
 const regular=HOSPITALIZATION_MOBILIZATIONS;
 const cells=(e,name)=>LEGACY_SP_COLUMNS.map(({key,label})=>`<td data-mob-column="${label}">${mobInput(key,turn,e?.[key]?.[turn],name,label)}</td>`).join('');
 const rows=regular.map(x=>`<tr data-mob-id="${x.id}"><th scope="row"><div class="mob-task-name">${x.name}</div></th>${cells(d.entries[x.id],x.name)}</tr>`).join('');
 const custom=customForTurn(d,turn);
 const customRows=custom.map(x=>{const i=d.custom.indexOf(x);return `<tr data-mob-id="${mobEscape(x.id)}" data-custom="true"><th scope="row"><div class="mob-custom-fields"><input class="mob-custom-name" data-custom-index="${i}" value="${mobEscape(x.name)}" placeholder="Describa la movilización" aria-label="Nombre de la movilización personalizada"><button type="button" class="secondary" data-remove-custom-mob="${i}">Eliminar</button></div></th>${cells(d.entries[x.id],x.name||'Movilización personalizada')}</tr>`;}).join('');
 return `<div class="mob-table-wrap"><table class="mob-table mob-turn-table"><thead><tr><th scope="col">Tarea de movilización</th>${LEGACY_SP_COLUMNS.map(({group,kind})=>`<th scope="col"><span>${group}</span><span>${kind}</span></th>`).join('')}</tr></thead><tbody>${rows}<tr class="mob-section"><td colspan="3">Otras movilizaciones definidas por el usuario</td></tr>${customRows||'<tr class="mob-empty-custom"><td colspan="3">Ninguna.</td></tr>'}</tbody></table></div><div class="actions"><button type="button" id="addCustomMob">Añadir otra movilización</button><button type="button" class="secondary" id="selectAnotherMobTurn">Seleccionar otro turno</button></div><div id="mobSummary" class="schedule-preview"></div>`;
}
function captureMobilizations(){window.MAPOAmbulatoryST?.capture();window.MAPOAmbulatorySPPC?.capture();window.MAPOAmbulatorySPNC?.capture();const d=mobilizationData();document.querySelectorAll('[data-mob-id]').forEach(r=>{const id=r.dataset.mobId;if(!d.entries[id])d.entries[id]=emptyMobilizationEntry();r.querySelectorAll('.mob-count').forEach(i=>{const k=i.dataset.mobKey,s=Number(i.dataset.mobShift);d.entries[id][k][s]=Math.max(0,Math.floor(Number(i.value||0)));});if(r.dataset.custom==='true'){const n=Number(r.querySelector('.mob-custom-name')?.dataset.customIndex);if(Number.isInteger(n)&&d.custom[n])d.custom[n].name=r.querySelector('.mob-custom-name').value.trim();}});return d;}
function renderMobilizationSelector(){window.MAPOMobilizationSelection={turn:null,category:null};renderMobilizations();}
function renderMobilizations(selectedCategory=null,selectedTurn=null){
 const host=$('formContainer');if(!host)return;
 const sel=window.MAPOMobilizationSelection||{turn:null,category:null};
 const raw=selectedTurn??sel.turn;
 const turn=raw!==null&&raw!==undefined&&[0,1,2].includes(Number(raw))?Number(raw):null;
 window.MAPOMobilizationSelection={turn,category:null};
 const d=mobilizationData();
 $('studyTitle').textContent=MAPO_STUDIES[selectedStudy].title;
 $('studyDescription').textContent='Evaluación MAPO · Paso '+(currentStep+1)+' de '+MAPO_STUDIES[selectedStudy].steps.length+': Tareas de movilización';
 host.classList.add('mobilization-host');
 host.innerHTML=`<div class="mobilization-screen"><section id="ambulatoryST"></section><section id="ambulatorySPPC"></section><section id="ambulatorySPNC"></section><section id="ambulatoryCounts" aria-live="polite"></section></div>`;
 window.MAPOAmbulatoryST.render(document.getElementById('ambulatoryST'));
 window.MAPOAmbulatorySPPC.render(document.getElementById('ambulatorySPPC'));
 window.MAPOAmbulatorySPNC.render(document.getElementById('ambulatorySPNC'));
 refreshAmbulatoryCounts();
 bindMobilizations();if(turn!==null)updateMobilizationSummary();
 window.MAPONavigation?.bindStandard?.();
}
function bindMobilizations(){
 document.querySelectorAll('[data-mob-turn]').forEach(b=>b.onclick=()=>{captureMobilizations();renderMobilizations(null,Number(b.dataset.mobTurn));});
 $('mobHelpBtn')?.addEventListener('click',()=>{$('mobHelp').hidden=!$('mobHelp').hidden;});
 $('selectAnotherMobTurn')?.addEventListener('click',()=>{captureMobilizations();renderMobilizationSelector();});
 document.querySelectorAll('[data-remove-custom-mob]').forEach(b=>b.onclick=async()=>{captureMobilizations();const d=mobilizationData(),i=Number(b.dataset.removeCustomMob),entry=d.custom[i];if(!entry)return;if(!await window.MAPODialog.confirm('¿Eliminar esta movilización personalizada y sus datos?'))return;const e=d.entries[entry.id],turn=window.MAPOMobilizationSelection?.turn;if(e){for(const k of ['manualPartial','aidedPartial'])e[k][turn]=0;}const hasPartials=e&&['manualPartial','aidedPartial'].some(k=>e[k]?.some(v=>Number(v)>0));const hasTotals=e&&['manualTotal','aidedTotal'].some(k=>e[k]?.some(v=>Number(v)>0));if(!hasPartials){if(hasTotals)entry.archivedTotalOnly=true;else{d.custom.splice(i,1);delete d.entries[entry.id];}}renderMobilizations();});
 document.querySelectorAll('[data-mob-key]').forEach(i=>i.addEventListener('input',()=>{captureMobilizations();updateMobilizationSummary();}));
 document.querySelectorAll('[data-custom-index]').forEach(i=>i.addEventListener('input',captureMobilizations));
 $('addCustomMob')?.addEventListener('click',()=>{captureMobilizations();const d=mobilizationData(),turn=window.MAPOMobilizationSelection?.turn;if(turn==null)return;
  // Se conservan las hasta 20 tareas por cada una de las cuatro categorías antiguas.
  if(customForTurn(d,turn).length>=4*MOBILIZATION_LIMITS.maxCustom){$('error').textContent='Máximo 80 movilizaciones personalizadas por turno.';$('error').hidden=false;return;}
  const id=`custom_${Date.now()}_${d.custom.length}`;d.custom.push({id,name:'',scope:mobilizationScope('all',turn),category:null,turn});d.entries[id]=emptyMobilizationEntry();renderMobilizations();
 });
}
function mobilizationTotals(){const d=captureMobilizations(),t={manualTotal:[0,0,0],manualPartial:[0,0,0],aidedTotal:[0,0,0],aidedPartial:[0,0,0]};Object.values(d.entries).forEach(e=>['manualTotal','manualPartial','aidedTotal','aidedPartial'].forEach(k=>e[k].forEach((v,i)=>t[k][i]+=Number(v||0))));const sum=k=>t[k].reduce((a,b)=>a+b,0),LTM=sum('manualTotal'),LTA=sum('aidedTotal'),LPM=sum('manualPartial'),LPA=sum('aidedPartial'),ST=LTM+LTA,SP=LPM+LPA,STP=ST+SP;return{totals:t,ST,SP,LTA,LPA,STP,pctLTA:ST?LTA/ST*100:null,pctLPA:SP?LPA/SP*100:null};}
function updateMobilizationSummary(){const x=mobilizationTotals();if($('mobSummary'))$('mobSummary').innerHTML=`<strong>Recuento provisional de parciales por turno (no válido como SP ambulatorio)</strong> · SP=${formatMapoNumber(x.SP)} · LPA=${formatMapoNumber(x.LPA)}`; }
function validateMobilizations(){const x=mobilizationTotals();if(x.ST===0&&x.SP===0)throw Error('Debe registrar al menos una tarea de movilización.');return x;}
window.HOSPITALIZATION_MOBILIZATIONS=HOSPITALIZATION_MOBILIZATIONS;

function ambulatoryCounts(form=formData){
 const columns={},errors=[],absences={};
 const isMissing=v=>v==null||v==='';
 const validCount=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 for(const [key,api,total,letters,label] of [
 ['ST',window.MAPOAmbulatoryST,form.nc,'ABCD','Levantamiento total (ST) — NC'],
 ['SPPC',window.MAPOAmbulatorySPPC,form.pc,'EFGH','Levantamiento parcial (SP) — PC'],
 ['SPNC',window.MAPOAmbulatorySPNC,form.nc,'XZWK','Levantamiento parcial (SP) — NC']]){
 const category=key==='SPPC'?'PC':'NC';
 const patientTotal=isMissing(total)&&form.accesosDiariosTotales===0?0:total;
 const fail=message=>errors.push(label+': '+message);
 if(!validCount(patientTotal)){fail('Indique el promedio diario de '+category+' en Pacientes (0 si no existen).');continue;}
 let d=form.ambulatoryMobilizations?.[key];
 if(!d){
  if(patientTotal===0){[...letters].forEach(l=>columns[l]=0);absences[key]='No hay pacientes '+category+'.';continue;}
  fail('Complete la ficha de Tareas de movilización o confirme que no se realizan estos levantamientos.');continue;
 }
 // Una ausencia expresamente confirmada no necesita reparto de grupos:
 // se revisan las frecuencias conservadas, pero no se inventa una distribución.
 if(patientTotal>0&&d.absent===true){
  const tasks=d.tasks??{},custom=d.custom??[];
  if(typeof tasks!=='object'||Array.isArray(tasks)||!Array.isArray(custom)){fail('Revise las tareas registradas en esta ficha.');continue;}
  const rows=[...Object.values(tasks),...custom.map(x=>x?.counts)];
  if(rows.some(row=>!Array.isArray(row)||row.length!==4||row.some(v=>!isMissing(v)&&(!Number.isInteger(v)||v<0)))){fail('Revise las frecuencias registradas aunque se haya confirmado la ausencia.');continue;}
  if(rows.some(row=>row.some(v=>v>0))){fail('La ausencia está confirmada, pero existen frecuencias positivas. Revise la confirmación y las tareas.');continue;}
  [...letters].forEach(l=>columns[l]=0);absences[key]='Ausencia de levantamientos confirmada.';continue;
 }
 if(patientTotal===0)d={...d,groups:d.groups??[0,0],tasks:d.tasks??{},custom:d.custom??[]};
 if(!Array.isArray(d.groups)||d.groups.length!==2||!d.tasks||typeof d.tasks!=='object'||Array.isArray(d.tasks)||!Array.isArray(d.custom)){fail('Revise los grupos y las tareas registradas en esta ficha.');continue;}
 const groups=patientTotal===0?d.groups.map(v=>isMissing(v)?0:v):d.groups;
 if(groups.some(v=>!validCount(v))){fail('Complete los dos grupos de '+category+'; escriba 0 si no existe un grupo.');continue;}
 const status=api.groupStatus({...d,groups},patientTotal);
 if(!status.ok){fail(status.text);continue;}
 const rows=[...Object.entries(d.tasks).map(([id,counts])=>({name:api.tasks?.find(t=>t[0]===id)?.[1]||id,counts})),...d.custom.map(x=>({name:x?.name,counts:x?.counts,custom:true}))];
 const result=[];
 for(const row of rows){
  const name=String(row.name||'').trim();
  if(!Array.isArray(row.counts)||row.counts.length!==4){fail('Revise las cuatro frecuencias de '+(name||'Otra movilización')+'.');break;}
  if(row.custom&&!name&&row.counts.some(n=>n>0)){fail('Identifique la otra movilización registrada.');break;}
  const values=[];let invalid=false;
  for(let i=0;i<4;i++){
   const group=groups[Math.floor(i/2)],v=row.counts[i],place=(name||'Otra movilización')+' — '+category+' '+(1+Math.floor(i/2))+' ('+(i%2?'con ayudas':'manual')+')';
   if(isMissing(v)&&(group===0||d.absent===true)){values.push(0);continue;}
   if(isMissing(v)){fail('Introduzca la frecuencia de '+place+' (0 si no se realiza).');invalid=true;break;}
   if(!Number.isInteger(v)||v<0){fail('La frecuencia de '+place+' debe ser un entero no negativo.');invalid=true;break;}
   if(v>0&&group===0){fail('Hay una frecuencia positiva en '+place+', pero el grupo tiene 0 accesos. Revise Pacientes y el reparto.');invalid=true;break;}
   values.push(v);
  }
  if(invalid)break;
  result.push(values);
 }
 if(result.length!==rows.length)continue;
 const positive=result.some(row=>row.some(v=>v>0));
 if(d.absent===true&&positive){fail('La ausencia está confirmada, pero existen frecuencias positivas. Revise la confirmación y las tareas.');continue;}
 if(patientTotal>0&&!positive&&d.absent!==true){fail('No hay levantamientos registrados. Complete las tareas o marque «No se realizan estos levantamientos».');continue;}
 if(!positive)absences[key]=patientTotal===0?'No hay pacientes '+category+'.':'Ausencia de levantamientos confirmada.';
 [...letters].forEach((l,i)=>columns[l]=result.reduce((sum,row)=>sum+row[i],0)*groups[Math.floor(i/2)]);
 }
 if(errors.length)return {columns,errors,absences};
 const {A,B,C,D,E,F,G,H,X,Z,W,K}=columns;
 const ST=A+B+C+D,LTA=B+D,SP=E+F+G+H+X+Z+W+K,LPA=F+H+Z+K;
 // NC y PC describen accesos que requieren movilización en el servicio.
 if(form.nc>0&&ST+X+Z+W+K===0)errors.push('Pacientes / Tareas de movilización: existen pacientes NC pero no se registra ningún levantamiento total ni parcial de NC. Revise los datos.');
 if(form.pc>0&&E+F+G+H===0)errors.push('Pacientes / Tareas de movilización: existen pacientes PC pero no se registra ningún levantamiento parcial de PC. Revise los datos.');
 return {columns,errors,absences,ST,LTA,SP,LPA,STP:ST+SP};
}
function refreshAmbulatoryCounts(){
 const host=document.getElementById('ambulatoryCounts');if(!host)return;
 const x=ambulatoryCounts(),fmt=formatMapoNumber;
 host.replaceChildren();
 const h=document.createElement('h3');h.textContent='Recuento diario de movilizaciones';host.append(h);
 // Reutilizar la tabla de tareas y sus anchos de columna, también en móvil.
 const wrap=document.createElement('div');wrap.className='mob-table-wrap';
 const table=document.createElement('table');table.className='mob-table mob-turn-table ambulatory-counts-table';wrap.append(table);
 const labels=['Tipo de movilización','Grupo 1 · Manual','Grupo 1 · Con ayudas','Grupo 2 · Manual','Grupo 2 · Con ayudas'];
 const head=table.createTHead().insertRow();
 for(const label of labels){const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);}
 const body=table.createTBody();
 for(const [label,keys] of [['Levantamiento total (ST) — NC','ABCD'],['Levantamiento parcial (SP) — PC','EFGH'],['Levantamiento parcial (SP) — NC','XZWK']]){
  const row=body.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=label;row.append(th);
  [...keys].forEach((k,i)=>{
   const td=row.insertCell();td.setAttribute('data-mob-column',labels[i+1]);
   const code=document.createElement('span');code.className='amb-count-code';code.textContent=k;
   const value=document.createElement('strong');value.className='amb-summary-value';value.textContent=fmt(x.columns[k]);td.append(code,value);
  });
 }
 host.append(wrap);
 if(x.errors.length){const p=document.createElement('p');p.className='schedule-preview st-warning';p.textContent=x.errors.join(' ');host.append(p);return;}
 const summary=document.createElement('div');
 renderAmbulatorySummaryCards(summary,[['ST','Suma de levantamientos totales'],['LTA','Levantamientos totales con ayudas'],['SP','Suma de levantamientos parciales'],['LPA','Levantamientos parciales con ayudas'],['STP','Operaciones de levantamientos de pacientes no autónomos']].map(([key,label])=>[key+' · '+label,fmt(x[key])]));
 host.append(summary);
}
window.MAPOAmbulatoryCounts={calculate:ambulatoryCounts,refresh:refreshAmbulatoryCounts};
