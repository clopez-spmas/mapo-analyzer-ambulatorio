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
const MOB_TURNS=['Mañana','Tarde','Noche'];
function mobEscape(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function customForTurn(d,turn){
 return (d.custom||[]).filter(x=>{
  if(x.turn!==null&&x.turn!==undefined&&x.turn!==''&&[0,1,2].includes(Number(x.turn)))return Number(x.turn)===turn;
  const scope=String(x.scope||'').match(/_([012])$/);if(scope)return Number(scope[1])===turn;
  const e=d.entries[x.id];const turns=[0,1,2].filter(i=>MOB_COLUMNS.some(({key})=>Number(e?.[key]?.[i]||0)>0));
  return turns.length?turns.includes(turn):turn===0;
 });
}
function mobInput(k,s,v,name,label){return `<input class="mob-count" type="number" min="0" step="1" data-mob-key="${k}" data-mob-shift="${s}" value="${Number(v)||0}" aria-label="${mobEscape(name+' — '+label+' — '+MOB_TURNS[s])}">`;}
function mobTable(turn,d){
 const regular=HOSPITALIZATION_MOBILIZATIONS;
 const cells=(e,name)=>MOB_COLUMNS.map(({key,label})=>`<td data-mob-column="${label}">${mobInput(key,turn,e?.[key]?.[turn],name,label)}</td>`).join('');
 const rows=regular.map(x=>`<tr data-mob-id="${x.id}"><th scope="row"><div class="mob-task-name">${x.name}</div></th>${cells(d.entries[x.id],x.name)}</tr>`).join('');
 const custom=customForTurn(d,turn);
 const customRows=custom.map(x=>{const i=d.custom.indexOf(x);return `<tr data-mob-id="${mobEscape(x.id)}" data-custom="true"><th scope="row"><div class="mob-custom-fields"><input class="mob-custom-name" data-custom-index="${i}" value="${mobEscape(x.name)}" placeholder="Describa la movilización" aria-label="Nombre de la movilización personalizada"><button type="button" class="secondary" data-remove-custom-mob="${i}">Eliminar</button></div></th>${cells(d.entries[x.id],x.name||'Movilización personalizada')}</tr>`;}).join('');
 return `<div class="mob-table-wrap"><table class="mob-table mob-turn-table"><thead><tr><th scope="col">Tarea de movilización</th>${MOB_COLUMNS.map(({group,kind})=>`<th scope="col"><span>${group}</span><span>${kind}</span></th>`).join('')}</tr></thead><tbody>${rows}<tr class="mob-section"><td colspan="5">Otras movilizaciones definidas por el usuario</td></tr>${customRows||'<tr class="mob-empty-custom"><td colspan="5">Ninguna.</td></tr>'}</tbody></table></div><div class="actions"><button type="button" id="addCustomMob">Añadir otra movilización</button><button type="button" class="secondary" id="selectAnotherMobTurn">Seleccionar otro turno</button></div><div id="mobSummary" class="schedule-preview"></div>`;
}
function captureMobilizations(){const d=mobilizationData();document.querySelectorAll('[data-mob-id]').forEach(r=>{const id=r.dataset.mobId;if(!d.entries[id])d.entries[id]=emptyMobilizationEntry();r.querySelectorAll('.mob-count').forEach(i=>{const k=i.dataset.mobKey,s=Number(i.dataset.mobShift);d.entries[id][k][s]=Math.max(0,Math.floor(Number(i.value||0)));});if(r.dataset.custom==='true'){const n=Number(r.querySelector('.mob-custom-name')?.dataset.customIndex);if(Number.isInteger(n)&&d.custom[n])d.custom[n].name=r.querySelector('.mob-custom-name').value.trim();}});return d;}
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
 host.innerHTML=`<div class="mobilization-screen"><div class="step-title-row"><h3>Tareas de movilización de pacientes</h3><button type="button" class="help-trigger" id="mobHelpBtn" aria-label="Ayuda sobre las movilizaciones">?</button><div class="help-popover" id="mobHelp" hidden><strong>Cómo registrar las movilizaciones</strong><p>En la ficha ambulatoria se distinguen los levantamientos totales de pacientes NC y los parciales de pacientes PC y NC. Registre las transferencias habituales (por ejemplo, silla de ruedas a camilla de exploración y retorno por separado), distinguiendo manuales y con ayuda.</p><p>La ficha definitiva multiplica la frecuencia de cada tarea por el número de pacientes del grupo correspondiente. <strong>Pantalla en pruebas:</strong> todavía conserva las columnas por turno de hospitalización, sin grupos de pacientes. No interprete los totales actuales como ST/SP ambulatorios.</p></div></div><div class="mobilization-navigation"><div class="mobilization-turn-buttons">${MOB_TURNS.map((name,i)=>`<button type="button" class="secondary mob-turn-btn ${turn===i?'selected':''}" data-mob-turn="${i}" aria-pressed="${turn===i}">${name}</button>`).join('')}</div></div>${turn===null?'<p class="schedule-preview">Seleccione el turno que desea revisar. El registro por grupos de pacientes del modelo ambulatorio está pendiente de adaptación.</p>':`<h4 class="mob-turn-heading">Turno de ${MOB_TURNS[turn]}</h4>${mobTable(turn,d)}`}</div>`;
 bindMobilizations();if(turn!==null)updateMobilizationSummary();
 window.MAPONavigation?.bindStandard?.();
}
function bindMobilizations(){
 document.querySelectorAll('[data-mob-turn]').forEach(b=>b.onclick=()=>{captureMobilizations();renderMobilizations(null,Number(b.dataset.mobTurn));});
 $('mobHelpBtn')?.addEventListener('click',()=>{$('mobHelp').hidden=!$('mobHelp').hidden;});
 $('selectAnotherMobTurn')?.addEventListener('click',()=>{captureMobilizations();renderMobilizationSelector();});
 document.querySelectorAll('[data-remove-custom-mob]').forEach(b=>b.onclick=async()=>{captureMobilizations();const d=mobilizationData(),i=Number(b.dataset.removeCustomMob),entry=d.custom[i];if(!entry)return;if(!await window.MAPODialog.confirm('¿Eliminar esta movilización personalizada y sus datos?'))return;d.custom.splice(i,1);delete d.entries[entry.id];renderMobilizations();});
 document.querySelectorAll('.mob-count').forEach(i=>i.addEventListener('input',()=>{captureMobilizations();updateMobilizationSummary();}));
 document.querySelectorAll('.mob-custom-name').forEach(i=>i.addEventListener('input',captureMobilizations));
 $('addCustomMob')?.addEventListener('click',()=>{captureMobilizations();const d=mobilizationData(),turn=window.MAPOMobilizationSelection?.turn;if(turn==null)return;
  // Se conservan las hasta 20 tareas por cada una de las cuatro categorías antiguas.
  if(customForTurn(d,turn).length>=4*MOBILIZATION_LIMITS.maxCustom){$('error').textContent='Máximo 80 movilizaciones personalizadas por turno.';$('error').hidden=false;return;}
  const id=`custom_${Date.now()}_${d.custom.length}`;d.custom.push({id,name:'',scope:mobilizationScope('all',turn),category:null,turn});d.entries[id]=emptyMobilizationEntry();renderMobilizations();
 });
}
function mobilizationTotals(){const d=captureMobilizations(),t={manualTotal:[0,0,0],manualPartial:[0,0,0],aidedTotal:[0,0,0],aidedPartial:[0,0,0]};Object.values(d.entries).forEach(e=>['manualTotal','manualPartial','aidedTotal','aidedPartial'].forEach(k=>e[k].forEach((v,i)=>t[k][i]+=Number(v||0))));const sum=k=>t[k].reduce((a,b)=>a+b,0),LTM=sum('manualTotal'),LTA=sum('aidedTotal'),LPM=sum('manualPartial'),LPA=sum('aidedPartial'),ST=LTM+LTA,SP=LPM+LPA,STP=ST+SP;return{totals:t,ST,SP,LTA,LPA,STP,pctLTA:ST?LTA/ST*100:null,pctLPA:SP?LPA/SP*100:null};}
function updateMobilizationSummary(){const x=mobilizationTotals();if($('mobSummary'))$('mobSummary').innerHTML=`<strong>Totales de prueba del registro heredado (no válidos como ST/SP ambulatorios)</strong> · ST=${x.ST} · LTA=${x.LTA} · %LTA=${x.ST?x.pctLTA.toFixed(1)+'%':'No procede'} · SP=${x.SP} · LPA=${x.LPA} · %LPA=${x.SP?x.pctLPA.toFixed(1)+'%':'No procede'} · STP=${x.STP}${!x.ST&&Number(formData.nc)>0?'<p>Advertencia: existen pacientes NC sin levantamientos totales registrados. Revise la situación.</p>':''}${!x.SP&&Number(formData.pc)>0?'<p>Advertencia: existen pacientes PC sin levantamientos parciales registrados. Revise la situación.</p>':''}`;}
function validateMobilizations(){const x=mobilizationTotals();if(x.ST===0&&x.SP===0)throw Error('Debe registrar al menos una tarea de movilización.');return x;}
window.HOSPITALIZATION_MOBILIZATIONS=HOSPITALIZATION_MOBILIZATIONS;
