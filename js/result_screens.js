/* MAPO Analyzer — navegación única de pantallas de resultados. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const SCREEN_IDS=['accessScreen','studySelection','roomSetup','moduleHub','studyPanel','result','globalResults','multiRoomResultsHub','mapoSimulation','planningPanel','wordReportPanel','reportTablesPanel','templateAdmin'];
function hideAll(){SCREEN_IDS.forEach(id=>{const el=$(id);if(el){el.hidden=true;el.setAttribute('aria-hidden','true');el.style.removeProperty('display');}});}
function reveal(el){let p=el;while(p&&p!==document.body){p.hidden=false;p.removeAttribute('aria-hidden');p.style.removeProperty('display');p=p.parentElement;}el.hidden=false;el.removeAttribute('aria-hidden');}
function addBackButton(el){if(!el||el.querySelector(':scope > .result-screen-navigation'))return;const bar=document.createElement('div');bar.className='result-screen-navigation actions';const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='← Volver a accesos directos';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();backToAccess();});bar.appendChild(b);el.insertBefore(bar,el.firstChild);}
function backToEvaluation(){
 const mr=window.MAPOMultiRoom;
 if(mr?.state?.rooms?.length){mr.restoreCurrentRoom?.();}
 const study=typeof selectedStudy!=='undefined'?selectedStudy:null;
 const steps=study&&typeof MAPO_STUDIES!=='undefined'?MAPO_STUDIES[study]?.steps:null;
 if(!steps?.length)return backToAccess();
 currentStep=steps.length-1;
 if(mr?.state?.rooms?.[mr.state.active])mr.state.rooms[mr.state.active].currentStep=currentStep;
 hideAll();reveal($('studyPanel'));
 window.renderStep?.();
 window.MAPONavigation?.bindStandard?.();
 window.scrollTo(0,0);
 return true;
}
function ensureSequenceNavigation(el,previous,next){
 if(!el)return;
 let bar=el.querySelector(':scope > .mapo-sequence-navigation');
 if(!bar){bar=document.createElement('div');bar.className='actions mapo-sequence-navigation';el.appendChild(bar);}
 bar.innerHTML='';
 for(const [label,action] of [['Anterior',previous],['Siguiente',next]]){
  if(typeof action!=='function')continue;
  const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.addEventListener('click',action);bar.appendChild(b);
 }
}
function openScreen(id,after){const el=$(id);if(!el)return false;hideAll();reveal(el);addBackButton(el);if(typeof after==='function')after(el);reveal(el);window.scrollTo(0,0);return true;}
function showMultiRoomHub(){
 const mr=window.MAPOMultiRoom,s=mr?.state;if(!s||!Array.isArray(s.rooms)||s.rooms.length<=1)return showResult();
 const hub=$('multiRoomResultsHub');if(!hub)return false;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let summary;
 try{mr.syncCurrentRoom?.();summary=mr.prioritySummary();}
 catch(e){window.MAPODialog.alert(e.message);return false;}
 const fmt=v=>formatMapoNumber(v,'No procede');
 const status=summary.centerMismatch?'No se asignan prioridades: revise la identificación del centro y la dirección de cada servicio. La comparación solo es aplicable dentro de un mismo centro.':summary.pending===summary.total?'No se puede establecer la prioridad: todos los servicios están pendientes de cálculo.':summary.provisional?'Orden provisional: '+summary.pending+' de '+summary.total+' servicios están pendientes de cálculo. La prioridad definitiva requiere evaluar todos los servicios.':summary.entries.every(e=>e.result?.nivel==='Ausente')?'No procede establecer una prioridad de intervención: todos los servicios presentan exposición ausente.':'Orden de intervención: primero el nivel de exposición y, dentro del mismo nivel, mayor STP. Los empates conservan la misma prioridad.';
 hub.innerHTML='<div class="section-heading"><div><h2>Prioridad de intervención preventiva</h2><p>Resultados del estudio multiservicio</p></div></div><p class="schedule-preview">'+esc(status)+'</p><div class="mob-table-wrap"><table class="mapo-report-table mapo-result-table"><thead><tr><th scope="col">Prioridad</th><th scope="col">Servicio ambulatorio</th><th scope="col">Exposición</th><th scope="col">STP</th><th scope="col">Op</th><th scope="col">F</th><th scope="col">Acción</th></tr></thead><tbody>'+summary.entries.map(entry=>{
  const r=entry.result,i=entry.index;
  const priority=!r?'Pendiente':r.nivel==='Ausente'?'No procede':summary.centerMismatch?'No asignada':String(entry.priority??'No asignada');
  const error=entry.error?'<p class="small">'+esc(entry.error)+'</p>':'';
  return '<tr><td><strong>'+esc(priority)+'</strong></td><th scope="row">'+esc(entry.name)+error+'</th><td>'+(r?esc(r.nivel):'Pendiente')+'</td><td>'+(r?fmt(r.STP):'—')+'</td><td>'+(r?fmt(r.op):'—')+'</td><td>'+(r?fmt(r.F):'—')+'</td><td><button type="button" class="secondary" '+(r?'data-mr-result':'data-mr-review')+'="'+i+'">'+(r?'Ver resultado':'Revisar datos')+'</button>'+(r?' <button type="button" class="secondary" data-mr-plan="'+i+'">Planificación</button>':'')+'</td></tr>';
 }).join('')+'</tbody></table></div><p class="small">STP: operaciones de movilización de pacientes no autónomos. F = STP / Op: frecuencia diaria por persona trabajadora. F y los demás factores orientan las medidas preventivas, no son desempates automáticos.</p>';
 hub.querySelectorAll('[data-mr-result]').forEach(b=>b.onclick=()=>openRoomResult(Number(b.dataset.mrResult)));
 hub.querySelectorAll('[data-mr-plan]').forEach(b=>b.onclick=()=>{if(selectRoom(Number(b.dataset.mrPlan)))showPlanning();});
 hub.querySelectorAll('[data-mr-review]').forEach(b=>b.onclick=()=>{if(selectRoom(Number(b.dataset.mrReview)))backToAccess();});
 return openScreen('multiRoomResultsHub');
}
function showGlobalMAPO(){return showMultiRoomHub();}
function pending(message){window.MAPODialog.alert(message||'Función pendiente de adaptación a servicios ambulatorios.');return false;}
function selectRoom(i){const mr=window.MAPOMultiRoom,s=mr?.state;if(!s||!s.rooms?.[i])return false;s.active=i;mr.restoreCurrentRoom?.();return true;}
function roomLabel(r,i){return r?.name?.trim()||('Sala '+(i+1));}
function addRoomSwitcher(host,onChange){
  const mr=window.MAPOMultiRoom,s=mr?.state;
  if(!host||!s||!Array.isArray(s.rooms)||s.rooms.length<=1)return;
  host.querySelector('#resultRoomSwitcher')?.remove();
  const box=document.createElement('div');
  box.id='resultRoomSwitcher';
  box.className='schedule-preview result-room-switcher';
  box.innerHTML='<strong>Servicio en consulta</strong><label>Seleccionar servicio ambulatorio <select id="resultRoomSelector" aria-label="Seleccionar servicio ambulatorio"></select></label><div class="actions"><button type="button" class="secondary" id="showServicePriorities">Ver prioridad de intervención</button></div>';
  const heading=host.querySelector('.section-heading');
  if(heading)heading.insertAdjacentElement('afterend',box);else host.insertBefore(box,host.firstChild);
  box.querySelector('#showServicePriorities').onclick=showMultiRoomHub;
  const sel=box.querySelector('#resultRoomSelector');
  sel.innerHTML=s.rooms.map((r,i)=>'<option value="'+i+'" '+(i===s.active?'selected':'')+'>'+String(roomLabel(r,i)).replace(/[&<>\"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[x]))+'</option>').join('');
  sel.addEventListener('change',()=>{
    const i=Number(sel.value);
    if(!selectRoom(i))return;
    if(typeof onChange==='function'&&onChange()===false)backToAccess();
  });
}
function openRoomResult(i){if(!selectRoom(i))return false;return showResult();}
function openRoomSimulation(i){if(!selectRoom(i))return false;return showSimulation();}
function openRoomTables(i){if(!selectRoom(i))return false;return showTables();}
function showResult(){
 try{window.calculateCurrentAmbulatoryResult();}catch(e){window.MAPODialog.alert(e.message);return false;}
 return openScreen('result',()=>{window.MAPOResultsUI?.render?.();addRoomSwitcher($('result'),showResult);ensureSequenceNavigation($('result'),backToEvaluation,null);});
}
function ensureTables(){if(document.getElementById('reportTablesPanel'))return document.getElementById('reportTablesPanel');if(typeof window.MAPOReportTables?.ensurePanel==='function')return window.MAPOReportTables.ensurePanel();return null;}
function showTables(){return false;}
function showTablesArchived(){window.MAPOSimulation?.capture?.();const panel=ensureTables();if(!panel)return false;const opened=openScreen('reportTablesPanel');if(opened){window.MAPOReportTables?.render?.();addRoomSwitcher(panel,showTables);ensureSequenceNavigation(panel,showResult,showSimulation);if(!panel.dataset.defaultSelectionInitialized){panel.querySelectorAll('input[type="checkbox"]').forEach(cb=>{cb.checked=false;});panel.dataset.defaultSelectionInitialized='1';}}return opened;}
function showSimulation(){
 try{window.calculateCurrentAmbulatoryResult();if(!window.MAPOSimulation?.open?.())return false;}
 catch(e){window.MAPODialog.alert(e.message);return false;}
 return openScreen('mapoSimulation');
}
function showWord(){return pending();}
function showPlanning(){
 try{window.MAPOPlanning?.capture?.();window.calculateCurrentAmbulatoryResult();if(!window.MAPOPlanning?.open?.())return false;}
 catch(e){window.MAPODialog.alert(e.message);return false;}
 return openScreen('planningPanel');
}

function backToAccess(){const mr=window.MAPOMultiRoom;if(mr&&typeof mr.openHospitalDashboard==='function'){mr.openHospitalDashboard();window.scrollTo(0,0);return true;}if(typeof window.showHospitalizacionDashboard==='function'){$('studyPanel')?.removeAttribute('hidden');window.showHospitalizacionDashboard();window.scrollTo(0,0);return true;}const panel=$('studyPanel');if(!panel)return false;hideAll();panel.hidden=false;window.renderStep?.();window.scrollTo(0,0);return true;}
window.MAPOResultScreens=Object.freeze({showResult,showTables,showSimulation,showWord,showPlanning,showMultiRoomHub,showGlobalMAPO,openRoomResult,openRoomSimulation,openRoomTables,backToAccess});
})();