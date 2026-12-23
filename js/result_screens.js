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
 const esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 hub.innerHTML='<div class="section-heading"><div><h2>Resultados del estudio multiservicio</h2><p>Seleccione un servicio para consultar su nivel de exposición.</p></div></div><div class="multi-room-results-list">'+s.rooms.map((r,i)=>{
  const result=r.lastResult,has=window.MAPOAmbulatoryExposure.isResult(result);
  return '<div class="multi-room-result-card"><h3>Servicio '+(i+1)+': '+esc(r.name)+'</h3><p>'+(has?'<strong>Nivel de exposición: '+esc(result.nivel)+'</strong> · STP: '+formatMapoNumber(result.STP):'Pendiente de cálculo.')+'</p><div class="actions"><button type="button" data-mr-result="'+i+'" '+(has?'':'disabled')+'>Ver resultado</button></div></div>';
 }).join('')+'</div><div class="actions"><button type="button" class="secondary" id="multiRoomResultsBack">← Volver a accesos directos</button></div>';
 hub.querySelectorAll('[data-mr-result]').forEach(b=>b.onclick=()=>openRoomResult(Number(b.dataset.mrResult)));
 hub.querySelector('#multiRoomResultsBack').onclick=backToAccess;
 return openScreen('multiRoomResultsHub');
}
function showGlobalMAPO(){return pending('La priorización multiservicio se adaptará en el siguiente punto.');}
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
  box.innerHTML='<strong>Servicio en consulta</strong><label>Seleccionar servicio ambulatorio <select id="resultRoomSelector" aria-label="Seleccionar servicio ambulatorio"></select></label><p class="small">Puede cambiar de servicio sin volver a la pantalla anterior.</p>';
  const heading=host.querySelector('.section-heading');
  if(heading)heading.insertAdjacentElement('afterend',box);else host.insertBefore(box,host.firstChild);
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
function showSimulation(){return pending();}
function showWord(){return pending();}
function showPlanning(){return pending();}

function backToAccess(){const mr=window.MAPOMultiRoom;if(mr&&typeof mr.openHospitalDashboard==='function'){mr.openHospitalDashboard();window.scrollTo(0,0);return true;}if(typeof window.showHospitalizacionDashboard==='function'){$('studyPanel')?.removeAttribute('hidden');window.showHospitalizacionDashboard();window.scrollTo(0,0);return true;}const panel=$('studyPanel');if(!panel)return false;hideAll();panel.hidden=false;window.renderStep?.();window.scrollTo(0,0);return true;}
window.MAPOResultScreens=Object.freeze({showResult,showTables,showSimulation,showWord,showPlanning,showMultiRoomHub,showGlobalMAPO,openRoomResult,openRoomSimulation,openRoomTables,backToAccess});
})();