/* MAPO Analyzer — controlador único de navegación.
   RESPONSABILIDADES:
   - Anterior/Siguiente en todas las pantallas del estudio, incluidas las 12 pantallas de movilizaciones.
   - Transición identificación del estudio -> primera unidad.
   - Nunca genera una segunda navegación.
   multi_room.js mantiene el estado de las unidades.
   study_io.js mantiene Guardar/Cargar.
*/
(function(){'use strict';
 const $=id=>document.getElementById(id);
 const multi=()=>window.MAPOMultiRoom;
 const showError=e=>{const x=$('error');if(x){x.textContent=e?.message||String(e);x.hidden=false;}};
 function state(){const m=multi()?.state;return m&&Array.isArray(m.rooms)&&m.rooms.length?m:null;}
 function current(){const m=state();return m?Number(m.rooms[m.active]?.currentStep||0):(typeof currentStep!=='undefined'?Number(currentStep)||0:0);}
 function total(){const study=typeof selectedStudy!=='undefined'?selectedStudy:null;const steps=study&&typeof MAPO_STUDIES!=='undefined'?MAPO_STUDIES[study]?.steps:null;return steps?.length||0;}
 function previous(){try{const m=state();if(document.querySelector('#formContainer .dashboard-grid')&&m){multi().syncCurrentRoom();$('studyPanel').hidden=true;$('roomSetup').hidden=false;$('roomCount').value=m.rooms.length;multi().prepareRoomSetup();return;}if(m){m.rooms[m.active].currentStep=current();if(current()>0)multi().previousStep();return;}if(typeof window.saveStep!=='function'||typeof window.renderStep!=='function')throw Error('La navegación del estudio no está disponible.');window.saveStep();const get=window.MAPO_CURRENT_STEP_GET;if(!get)throw Error('No se ha inicializado el controlador de pasos.');window.MAPO_CURRENT_STEP_SET(Math.max(0,get()-1));window.renderStep();}catch(e){showError(e);}}
 function next(){try{const m=state();if(m){m.rooms[m.active].currentStep=current();if(current()<total()-1)multi().nextStep();return;}if(typeof window.saveStep!=='function'||typeof window.renderStep!=='function')throw Error('La navegación del estudio no está disponible.');window.saveStep();const get=window.MAPO_CURRENT_STEP_GET;if(!get)throw Error('No se ha inicializado el controlador de pasos.');if(get()<total()-1)window.MAPO_CURRENT_STEP_SET(get()+1);window.renderStep();}catch(e){showError(e);}}
 function ensureBar(){const panel=$('studyPanel'),bar=$('legacyStepActions');if(!panel||!bar)return null;let p=$('previousStep'),n=$('nextStep');if(!p){p=document.createElement('button');p.id='previousStep';p.type='button';p.className='secondary';p.textContent='Anterior';bar.insertBefore(p,bar.firstChild);}if(!n){n=document.createElement('button');n.id='nextStep';n.type='button';n.textContent='Siguiente';bar.appendChild(n);}let home=$('directAccess');if(!home){home=document.createElement('button');home.id='directAccess';home.type='button';home.className='secondary';home.textContent='Accesos directos';home.onclick=()=>{try{const m=multi();if(!state())return;m.syncCurrentRoom();if(m.state.study==='hospitalizacion')m.openHospitalDashboard();else m.renderModuleHub();}catch(e){showError(e);}};bar.insertBefore(home,n);}return {p,n,home};}
 function syncStepHeader(){
  const study=typeof selectedStudy!=='undefined'?MAPO_STUDIES[selectedStudy]:null;
  if(!study||!$('studyPanel')||$('studyPanel').hidden)return;
  const dashboard=!!document.querySelector('#formContainer .dashboard-grid');
  const step=typeof currentStep!=='undefined'?Number(currentStep):0,def=study.steps[step];
  if(!dashboard&&!def)return;
  const title=$('studyTitle'),desc=$('studyDescription'),bar=$('progressBar');
  const value=dashboard?study.description+' · Accesos directos':study.description+' · Paso '+(step+1)+' de '+study.steps.length+': '+def.title;
  if(title&&title.textContent!==study.title)title.textContent=study.title;
  if(desc&&desc.textContent!==value)desc.textContent=value;
  const width=dashboard?'0%':((step+1)/study.steps.length*100)+'%';
  if(bar&&bar.style.width!==width)bar.style.width=width;
 }
 function bindStandard(){syncStepHeader();const c=ensureBar();if(!c)return;const {p,n,home}=c;if(p.dataset.navigationOwner!=='navigation_controller'){p.onclick=previous;p.dataset.navigationOwner='navigation_controller';}if(n.dataset.navigationOwner!=='navigation_controller'){n.onclick=next;n.dataset.navigationOwner='navigation_controller';}const step=current(),last=total()-1;const dashboard=!!document.querySelector('#formContainer .dashboard-grid');home.hidden=dashboard||!state();p.hidden=!dashboard&&step<=0;n.hidden=!dashboard&&step>=last;const calc=$('calculate');if(calc)calc.hidden=dashboard||step!==last;window.MAPOStudyIO?.ensureControls?.();}
 function bindRoomSetup(){const host=$('roomSetup');if(!host)return;let bar=$('roomSetupNavigation');if(!bar){bar=document.createElement('div');bar.id='roomSetupNavigation';bar.className='actions';bar.innerHTML='<button type="button" id="roomSetupBack" class="secondary">Anterior</button><button type="button" id="roomSetupSave" class="secondary">Guardar estudio</button><button type="button" id="roomSetupLoad" class="secondary">Cargar estudio</button><button type="button" id="roomSetupNext">Siguiente</button>';host.appendChild(bar);}
  if(host.dataset.roomNavigationBound!=='navigation_controller'){
   host.addEventListener('click',e=>{
    const button=e.target.closest('#roomSetupBack,#roomSetupSave,#roomSetupLoad,#roomSetupNext');
    if(!button||!host.contains(button))return;
    if(button.id==='roomSetupBack'){e.preventDefault();e.stopImmediatePropagation();host.hidden=true;$('studySelection').hidden=false;return;}
    if(button.id==='roomSetupSave'){e.preventDefault();e.stopImmediatePropagation();multi()?.saveMultiStudy?.();return;}
    if(button.id==='roomSetupLoad'){e.preventDefault();e.stopImmediatePropagation();$('loadMultiStudyFile')?.click();return;}
    if(button.id==='roomSetupNext'){
     e.preventDefault();e.stopImmediatePropagation();
     try{const m=multi();if(!m?.state?.study)throw Error('Debe seleccionar un tipo de estudio.');m.beginSelectedStudy(m.state.study);}catch(err){showError(err);}
    }
   },true);
   host.dataset.roomNavigationBound='navigation_controller';
  }
  ['roomSetupBack','roomSetupSave','roomSetupLoad','roomSetupNext'].forEach(id=>{const b=$(id);if(b)b.dataset.navigationOwner='navigation_controller';});
 }
 function studySelection(){document.querySelectorAll('.study-option').forEach(b=>{if(b.dataset.navigationBound)return;b.dataset.navigationBound='1';b.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();multi()?.openStudySetup?.(b.dataset.study);},true);});}
 function roomSetup(){const n=$('roomCount');if(n&&!n.dataset.navigationBound){n.dataset.navigationBound='1';const f=()=>multi()?.prepareRoomSetup?.();n.addEventListener('input',f);n.addEventListener('change',f);}}
 const render=window.renderStep;window.renderStep=function(){const result=render.apply(this,arguments);syncStepHeader();return result;};
 function init(){bindStandard();studySelection();bindRoomSetup();roomSetup();const panel=$('studyPanel');if(panel){new MutationObserver(()=>{if(!$('studyPanel').hidden)bindStandard();}).observe(panel,{subtree:true,childList:true});}setInterval(()=>{if(!$('studyPanel')?.hidden)bindStandard();},250);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
 window.MAPONavigation={previous,next,bindStandard,bindRoomSetup};
})();
