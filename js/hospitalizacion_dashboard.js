/* Navegación por resumen para Hospitalización.
   Este módulo NO sustituye renderStep ni los controles de navegación.
   El controlador único de navegación es navigation_controller.js.
*/
(function(){
  /* Los accesos se obtienen de la definición vigente de pasos, sin índices antiguos. */
  const descriptions={
    'Identificación del servicio ambulatorio':'Datos de empresa, centro, servicio y visita.',
    'Descripción — Factores organizativos':'Descripción del centro, organización del servicio y pacientes.',
    'Descripción — Frecuencia':'Tareas habituales y frecuencia de movilización por turno.',
    'Descripción — Formación':'Información descriptiva de formación.',
    'Descripción — Equipos de ayuda disponibles':'Fotografías y datos de equipos de elevación.',
    'Descripción — Ayudas menores disponibles':'Registro de ayudas menores, presencia y unidades.',
    'Descripción — Instalaciones':'Descripción de consultas y habitaciones de hospital de día.',
    'Personas trabajadoras que realizan MMP':'Turnos, horarios y cálculo de Op.',
    'Pacientes':'Promedios diarios de accesos totales, NC, PC y NA.',
    'Tareas de movilización':'Levantamientos totales (ST) y parciales (SP) por grupos NC y PC.',
    'Factor de elevación (FS)':'Criterios FST ambulatorios; cálculo de hospitalización en pruebas.',
    'Factor de ayudas menores (FA)':'Criterios FSP ambulatorios; cálculo de hospitalización en pruebas.',
    'Factor de sillas de ruedas (FC)':'Sillas de ruedas y PMSR; FB pendiente de adaptación.',
    'Factor ambiente — baños':'Baños para higiene y baños con WC, PMB y PMWC.',
    'Habitaciones — cálculo de PMH':'Habitaciones de hospital de día y PMH.',
    'Factor formación (FF)':'Evaluación del factor FF.'
  };
  function groupsForStudy(){
    const steps=MAPO_STUDIES?.[selectedStudy]?.steps||[],multi=(window.MAPOMultiRoom?.state?.rooms?.length||1)>1;
    const out=[];
    steps.forEach((step,i)=>{
      if(step.title==='Factor ambiente — baños'){
        out.push({i,t:'Baños para higiene (PMB)',d:'Registro descriptivo legado; no puntúa en PMAMB ambulatorio.',bathKind:'bath'});
        out.push({i,t:'Baños con WC (PMWC)',d:'Registro descriptivo legado; no puntúa en PMAMB ambulatorio.',bathKind:'wc'});
      }else out.push({i,t:step.reportKey==='organizacion'?(multi?'Descripción del centro y del servicio':'Descripción del centro'):step.title==='Habitaciones — cálculo de PMH'?'Habitaciones (PMH)':step.custom==='wheelchairs'?'Sillas de ruedas (FC)':step.title==='Descripción — Equipos de ayuda disponibles'?'Equipos de ayuda mayores disponibles':step.title.replace(/^Descripción — (?=Instalaciones$|Factores organizativos$|Frecuencia$|Equipos de ayuda disponibles$|Ayudas menores disponibles$|Formación$)/,''),d:step.reportKey==='organizacion'?(multi?'Descripción general del centro y específica del servicio.':'Descripción del centro, organización del servicio y pacientes.'):descriptions[step.title]||'Datos de evaluación MAPO.'});
    });
    return out;
  }
  function status(i){
    const step=MAPO_STUDIES?.[selectedStudy]?.steps?.[i];if(!step)return 'Pendiente';
    if(step.custom==='reportDescription'){if(window.MAPOTextTemplates){const key=step.reportKey==='organizacion'?((window.MAPOMultiRoom?.state?.rooms?.length||1)>1?'unidad':'centro_unico'):step.reportKey,r=formData.informeDescriptivo?.textosModelo?.[key]||((key==='centro_unico'&&window.MAPOTextTemplates.recordFor(formData,key).texto)?true:null);return r?'En curso':'Pendiente';}return formData.informeDescriptivo?.[step.reportKey]?'Completado':'Pendiente';}
    if(step.custom==='reportMinorAids')return Object.keys(formData.informeDescriptivo?.ayudasMenores||{}).length?'En curso':'Pendiente';
    if(step.custom==='reportEquipment')return (formData.informeDescriptivo?.equipos||[]).length?'En curso':'Pendiente';
    if(step.custom==='pmh')return (formData.roomTypes||[]).length?'En curso':'Pendiente';
    if(step.custom==='wheelchairs')return (formData.wheelchairTypes||[]).length?'En curso':'Pendiente';
    if(step.custom==='mobilizations')return (formData.ambulatoryMobilizations?.ST||Object.keys(formData.mobilizations?.entries||{}).length)?'En curso':'Pendiente';
    if(step.shiftSchedule)return formData.workerSchedule?'En curso':'Pendiente';
    if(step.title==='Factor ambiente — baños')return (formData.bathTypes||[]).length||(formData.wcTypes||[]).length?'En curso':'Pendiente';
    if(step.questionGroup)return 'En curso';
    if(step.fields)return step.fields.some(([key])=>formData[key]!==undefined&&formData[key]!=='')?'En curso':'Pendiente';
    return 'Pendiente';
  }
  function openResultScreen(kind){
    const api=window.MAPOResultScreens;
    if(kind==='result')return (window.MAPOMultiRoom?.state?.rooms?.length||1)>1?api?.showMultiRoomHub?.():api?.showResult?.();
    if(kind==='simulation')return api?.showSimulation?.();
    if(kind==='planning')return api?.showPlanning?.();
    if(kind==='word')return api?.showWord?.();
    return false;
  }
  function renderDashboard(){
    const groups=groupsForStudy();
    const host=document.getElementById('formContainer');
    if(!host)return;
    host.innerHTML=`<div class="dashboard-grid">${groups.map(g=>`<button type="button" class="dashboard-card" data-dashboard-step="${g.i}" ${g.bathKind?`data-dashboard-bath="${g.bathKind}"`:``}><span class="dashboard-number">${g.i+1}</span><span><strong>${g.t}</strong><small>${g.d}</small><em>${status(g.i)}</em></span></button>`).join('')}<button type="button" class="dashboard-card dashboard-result-shortcut" data-result-screen="result"><span class="dashboard-number">✓</span><span><strong>Resultados MAPO</strong><small>Consultar la exposición, frecuencia y, en estudios multiservicio, prioridad de intervención.</small><em>Resultado</em></span></button><button type="button" class="dashboard-card dashboard-result-shortcut" data-result-screen="simulation"><span class="dashboard-number">↗</span><span><strong>Simulación MAPO</strong><small>Comparar la exposición y los factores tras simular medidas preventivas.</small><em>Simulación</em></span></button><button type="button" class="dashboard-card dashboard-result-shortcut" data-result-screen="planning"><span class="dashboard-number">☑</span><span><strong>Planificación preventiva</strong><small>Revisar y planificar medidas a partir de la evaluación y la simulación.</small><em>Planificación</em></span></button><button type="button" class="dashboard-card dashboard-result-shortcut" data-result-screen="word" disabled><span class="dashboard-number">▣</span><span><strong>Generar informe Word</strong><small>Pendiente de adaptación de la plantilla ambulatoria.</small><em>Informe Word</em></span></button></div>`;
    document.getElementById('previousStep').hidden=true;
    document.getElementById('nextStep').hidden=true;
    document.getElementById('calculate').hidden=true;
    document.getElementById('progressBar').style.width='0%';
    document.getElementById('studyTitle').textContent=MAPO_STUDIES[selectedStudy].title;
    document.getElementById('studyDescription').textContent=MAPO_STUDIES[selectedStudy].description+' · Accesos directos';
    const openStep=i=>{
      const m=window.MAPOMultiRoom?.state;
      if(m?.rooms?.length&&m.rooms[m.active])m.rooms[m.active].currentStep=i;
      currentStep=i;
      window.renderStep();
      window.MAPONavigation?.bindStandard?.();
    };
    host.querySelectorAll('[data-dashboard-step]').forEach(b=>b.onclick=()=>{
      const kind=b.dataset.dashboardBath;
      if(kind)window.MAPOBathrooms?.selectKind?.(kind);
      openStep(Number(b.dataset.dashboardStep));
      if(kind)window.MAPOBathrooms?.selectKind?.(kind);
    });
    host.querySelectorAll('[data-result-screen]').forEach(b=>b.onclick=e=>{
      e.preventDefault();
      e.stopPropagation();
      openResultScreen(b.dataset.resultScreen);
    });
  }
  window.goToMapoStep=i=>{
    currentStep=Number(i)||0;
    window.renderStep();
    window.MAPONavigation?.bindStandard?.();
  };
  window.showHospitalizacionDashboard=()=>{
    renderDashboard();
  };
  window.renderHospitalizacionDashboard=renderDashboard;
})();