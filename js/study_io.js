/* MAPO Analyzer — única fuente de Guardar/Cargar estudio. No crea ni modifica Anterior/Siguiente. */
(function(){'use strict';
 const $=id=>document.getElementById(id);
 function clearError(){const e=$('error');if(e){e.textContent='';e.hidden=true;}}
 function captureCurrentStep(){if(!selectedStudy)return;const step=MAPO_STUDIES[selectedStudy].steps[currentStep];if(!step)return;if(step.custom==='reportDescription'||step.custom==='reportEquipment'||step.custom==='reportMinorAids'){window.MAPOReportDescriptions?.capture();return;}if(step.custom==='wheelchairs'){if(typeof window.captureWheelchairs==='function')window.captureWheelchairs();return;}if(step.custom==='pmh'||step.title==='Factor ambiente — baños'){if(typeof window.saveStep==='function')window.saveStep();return;}if(step.shiftSchedule){document.querySelectorAll('[data-worker-count]').forEach(e=>{formData[e.dataset.workerCount]=e.value===''?'':Number(e.value);});const s=formData.workerSchedule=formData.workerSchedule||{};s.mode=document.querySelector('input[name="workerModeV3"]:checked')?.value||s.mode||'auto';document.querySelectorAll('[data-v3-t]').forEach(e=>{const p=e.dataset.v3T,i=Number(e.dataset.v3I),f=e.dataset.v3F,a=p==='partial'?(s.partial??=[]):(s.full??=[]);a[i]=a[i]||{};a[i][f]=e.value;if((f==='people'||f==='reference')&&e.value!=='')a[i][f]=Number(e.value);});return;}if(step.custom==='mobilizations'){if(window.captureMobilizations&&window.MAPOMobilizationSelection?.turn!==null)window.captureMobilizations();else if(typeof readTasks==='function')readTasks();return;}if(step.questionGroup){HOSPITALIZACION_QUESTIONS[step.questionGroup].forEach(q=>{if(q.type==='yesno'){const c=document.querySelector(`input[name="${q.id}"]:checked`);if(c)formData[q.id]=c.value==='true'||c.value==='yes';}else{const i=$(`field_${q.id}`);if(i&&i.value.trim()!=='')formData[q.id]=Number(i.value);}});return;}(step.fields||[]).forEach(([id,,type])=>{const i=$(`field_${id}`);if(!i)return;const raw=i.value.trim();if(raw===''){if(id==='camas')formData[id]='';return;}formData[id]=type==='number'?Number(raw):raw;});}
 function refreshCalculatedResult(data,previous){
  if(!previous||!Number.isFinite(Number(previous.mapo))||selectedStudy!=='hospitalizacion')return previous||null;
  const op=Number(data?.op),nc=Number(data?.nc),pc=Number(data?.pc);
  if(!(op>0)||!Number.isFinite(nc)||!Number.isFinite(pc))return previous;
  const factors=window.MAPOCalculationEngine?.calculateHospitalizacionFactors?.(data);
  if(!factors||!['fs','fa','fc','famb','ff'].every(k=>Number.isFinite(factors[k])))return previous;
  const mapo=((nc/op*factors.fs)+(pc/op*factors.fa))*factors.fc*factors.famb*factors.ff;
  if(!Number.isFinite(mapo))return previous;
  return {...previous,...factors,mapo,nivel:mapo===0?'Ausente':mapo<=1.5?'Irrelevante':mapo<=5?'Medio':'Alto'};
 }
 function snapshot(){captureCurrentStep();lastResult=refreshCalculatedResult(formData,lastResult);return{format:'MAPO Analyzer Study',schemaVersion:4,savedAt:new Date().toISOString(),study:selectedStudy,currentStep,formData:JSON.parse(JSON.stringify(formData||{})),lastResult:lastResult?JSON.parse(JSON.stringify(lastResult)):null};}
 async function saveJson(data,suggestedName='MAPO_estudio.json'){
  const raw=JSON.stringify(data,null,2);
  window.MAPOBackup.validate(JSON.parse(raw));
  const blob=new Blob([raw],{type:'application/json;charset=utf-8'});
  if(!blob.size)throw Error('Archivo vacío');
  await window.MAPOBackup.store(data,true);
  if(typeof window.showSaveFilePicker==='function'){
    let handle;
    try{handle=await window.showSaveFilePicker({suggestedName,types:[{description:'Estudio MAPO (JSON)',accept:{'application/json':['.json']}}]});}
    catch(e){if(e.name==='AbortError')throw e;if(e.name!=='SecurityError'&&e.name!=='NotAllowedError')throw e;}
    if(handle){
      const writable=await handle.createWritable({keepExistingData:false});
      try{await writable.write(blob);await writable.close();}catch(e){try{await writable.abort();}catch(_){}throw e;}
      const saved=await handle.getFile();
      if(saved.size!==blob.size||await saved.text()!==raw)throw Error('La verificación del archivo ha fallado. Se conserva la copia interna.');
      window.MAPOBackup.status('JSON verificado: '+(data.rooms?.length||1)+' unidades · '+saved.size+' bytes');
      return;
    }
  }
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=suggestedName;document.body.appendChild(a);
  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  window.MAPOBackup.status('Descarga solicitada; archivo externo no verificable. Copia interna verificada.');
}

 async function loadStudyFile(file){if(!file)return;try{const text=await file.text();const data=JSON.parse(text);if(data?.format==='MAPO Analyzer Multi-Room Study'){if(typeof window.MAPOMultiRoom?.loadMultiStudyFile!=='function')throw Error('El módulo de estudios multi-sala no está disponible.');await window.MAPOMultiRoom.loadMultiStudyFile(file);return;}if(!data||data.format!=='MAPO Analyzer Study'||!data.study||!MAPO_STUDIES[data.study])throw Error('El archivo no es un estudio MAPO válido.');selectedStudy=data.study;currentStep=Math.max(0,Math.min(MAPO_STUDIES[selectedStudy].steps.length-1,(selectedStudy==='hospitalizacion'&&Number(data.schemaVersion||1)<4?(Number(data.schemaVersion||1)===3?(Number(data.currentStep)||0)+((Number(data.currentStep)||0)>=9?1:0):([0,2,5,14,7,1,3,4,6,8,10,11,12,13,15][(Number(data.currentStep)||0)+(Number(data.schemaVersion||1)<2&&Number(data.currentStep)>0?5:0)]??0)):(Number(data.currentStep)||0))));formData=data.formData&&typeof data.formData==='object'?data.formData:{};window.recoverRetiredMobilizations?.(formData.mobilizations);lastResult=refreshCalculatedResult(formData,data.lastResult||null);const selection=$('studySelection'),panel=$('studyPanel'),roomSetup=$('roomSetup'),hub=$('moduleHub');if(selection)selection.hidden=true;if(roomSetup)roomSetup.hidden=true;if(hub)hub.hidden=true;if(panel)panel.hidden=false;clearError();renderStep();window.MAPONavigation?.bindStandard?.();}catch(e){const b=$('error');if(b){b.textContent='No se pudo cargar el estudio: '+e.message;b.hidden=false;}}}
 function bind(){const save=$('saveStudy'),load=$('loadStudy');if(save&&!save.dataset.mapoBound){save.dataset.mapoBound='1';save.onclick=async()=>{try{if(window.MAPOMultiRoom?.saveMultiStudy){await window.MAPOMultiRoom.saveMultiStudy();window.MAPOCloseGuard?.clearDirty();return;}await saveJson(snapshot());window.MAPOCloseGuard?.clearDirty();}catch(e){if(e?.name!=='AbortError'){const b=$('error');if(b){b.textContent='No se pudo guardar el estudio: '+e.message;b.hidden=false;}}}};}if(load&&!load.dataset.mapoBound){load.dataset.mapoBound='1';load.onclick=()=>($('loadStudyFile')||$('loadMultiStudyFile'))?.click();}}
 function ensureControls(){let save=$('saveStudy'),load=$('loadStudy');const bar=$('legacyStepActions');if(bar){if(!save){save=document.createElement('button');save.type='button';save.id='saveStudy';save.className='secondary';save.textContent='Guardar estudio';bar.appendChild(save);}if(!load){load=document.createElement('button');load.type='button';load.id='loadStudy';load.className='secondary';load.textContent='Cargar estudio';bar.appendChild(load);}}if(!save||!load)return;let f=$('loadStudyFile');if(!f&&!$('loadMultiStudyFile')){f=document.createElement('input');f.id='loadStudyFile';f.type='file';f.accept='.json,application/json';f.hidden=true;document.body.appendChild(f);}if(f&&!f.dataset.mapoBound){f.dataset.mapoBound='1';f.onchange=e=>{const file=e.target.files?.[0];if(file){loadStudyFile(file);window.MAPOCloseGuard?.clearDirty();}e.target.value='';};}bind();}
 function init(){ensureControls();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
 window.MAPOStudyIO={saveJson,loadStudyFile,captureCurrentStep,ensureControls,refreshCalculatedResult};
})();