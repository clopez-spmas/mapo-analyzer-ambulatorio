/* Planificación preventiva documental. No participa en los cálculos MAPO. */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
function state(){formData.planificacionPreventiva=formData.planificacionPreventiva||{medidas:[],alternativas:'',aprobadoPor:'',fechaAprobacion:''};return formData.planificacionPreventiva;}
function screen(){return document.getElementById('planningPanel');}
// Una medida por factor mejorado; el texto una vez incorporado pertenece al técnico.
const STANDARD_MEASURES={
 "fa": "Dotar a cada pareja de personas trabajadoras de los equipos de ayuda menores necesarios (sábanas y/o tablas deslizantes, rollbord, grúas de bipedestación, cinturones ergonómicos, etc.), con el objetivo de facilitar las movilizaciones auxiliadas de residentes parcialmente colaboradores y reducir la sobrecarga biomecánica del personal.",
 "fs": "Mejorar la suficiencia numérica de los equipos de ayuda mayores (grúas pasivas o de transferencia), incrementando su dotación hasta garantizar una ratio mínima de una grúa por cada ocho residentes no colaboradores.\n\nEl porcentaje de las movilizaciones totales con equipamiento de ayuda será mayor o igual al 90%.",
 "ff": "Programar una formación específica teórico-práctica, de una duración mínima de 6 horas (al menos 3 horas prácticas), dirigida a todo el personal expuesto a la movilización de personas, conforme a los criterios establecidos en la metodología MAPO.\n\nLa formación deberá centrarse en la correcta selección y utilización de los equipos de ayuda mayores y menores, en función del grado de colaboración del residente y del tipo de movilización o transferencia a realizar, con el objetivo de evitar los levantamientos manuales y minimizar la sobrecarga biomecánica del personal.\n\nAsimismo, se deberá verificar periódicamente la eficacia de la formación mediante la observación directa de los procedimientos de trabajo y del uso efectivo y correcto de los equipos de ayuda durante las movilizaciones."
};
function addStandardMeasures(p,improved){
 for(const factor of improved){
  const medida=STANDARD_MEASURES[factor];if(!medida)continue;
  const managed=p.medidasEstandarizadas||(p.medidasEstandarizadas={});
  if(managed[factor])continue;
  if(!p.medidas.some(m=>m.factorSimulado===factor||m.medida===medida))p.medidas.push({medida,origen:'Simulación MAPO',factorSimulado:factor});
  managed[factor]=true;
  window.MAPOCloseGuard?.markDirty();
 }
}
function capture(){
 const p=state(),host=screen();if(!host||host.hidden)return;
 host.querySelectorAll('[data-plan-index]').forEach(el=>{const i=Number(el.dataset.planIndex),key=el.dataset.planField;p.medidas[i]=p.medidas[i]||{};p.medidas[i][key]=el.value;});
 ['alternativas','aprobadoPor','fechaAprobacion'].forEach(k=>{const el=host.querySelector('[data-plan-meta="'+k+'"]');if(el)p[k]=el.value;});
}
function draw(selectSimulation=false){
 const p=state(),host=screen();if(!host)return;
 const improved=window.MAPOSimulation?.getImprovedFactors?.()||[];
 const changes=(selectSimulation&&window.MAPOSimulation?.getProposedChanges?.()||[]).filter(c=>!(improved.includes(c.factor)&&STANDARD_MEASURES[c.factor]));
 let html='<div class="section-heading"><div class="step-title-row"><h2>Planificación de la prevención</h2><button type="button" class="help-trigger" id="planHelp" aria-label="Ayuda sobre planificación preventiva" aria-haspopup="dialog">?</button></div></div>';
 html+='<div class="actions"><button type="button" class="secondary" id="returnPlanResults">← Volver a resultados</button><button type="button" id="planAdd">+ Añadir medida</button></div>';
 if(changes.length)html+='<div class="registry-card"><h3>Seleccionar mejoras de la simulación</h3><p>Las modificaciones simuladas son propuestas de prueba basadas todavía en hospitalización. Revise su aplicabilidad al servicio ambulatorio; no son medidas implantadas.</p>'+changes.map((c,i)=>'<label style="display:block"><input type="checkbox" data-plan-sim="'+i+'"> '+esc(c.description)+'</label>').join('')+'<button type="button" id="planImport">Incorporar seleccionadas</button></div>';


 html+='<div class="plan-measures" style="display:grid;gap:20px;margin:20px 0;">'+
 p.medidas.map((m,i)=>'<div class="plan-measure-item" style="padding-bottom:18px;border-bottom:1px solid var(--border,#dce5ef);">'+
 '<label id="planMeasureLabel'+i+'" for="planMeasure'+i+'" style="display:block;margin-bottom:8px;font-weight:600;">Medida propuesta'+(p.medidas.length>1?' '+(i+1):'')+'</label>'+
 '<textarea id="planMeasure'+i+'" data-plan-field="medida" data-plan-index="'+i+'" rows="5" style="width:100%;min-height:130px;box-sizing:border-box;resize:vertical;padding:12px;font:inherit;line-height:1.5;" placeholder="Describa la medida preventiva propuesta...">'+esc(m.medida||'')+'</textarea>'+
 '<div class="actions" style="margin-top:10px;justify-content:flex-end;"><button type="button" class="secondary" data-plan-remove="'+i+'">Eliminar medida</button></div></div>').join('')+
 '</div>';
 html+='<div class="actions"><button type="button" class="secondary" id="planSaveJson">Guardar estudio JSON</button><button type="button" class="secondary" id="planReturnBottom">Volver a resultados</button></div>';
 html+='<div class="actions mapo-sequence-navigation"><button type="button" class="secondary" id="planPrevious">Anterior</button><button type="button" class="secondary" id="planNext">Siguiente</button></div>';
 host.innerHTML=html;
 host.querySelector('#planHelp').onclick=()=>window.MAPODialog.alert("En servicios ambulatorios, priorice reducir los levantamientos manuales y aumentar el uso efectivo de equipos de ayuda en las movilizaciones totales y parciales. Considere el nivel de exposición y, a igualdad de nivel, STP; los factores de camillas/sillas, ambiente y formación orientan las medidas.\n\nLa simulación todavía utiliza el motor de hospitalización. No dé por demostrada la reducción de exposición con sus resultados de prueba ni con las medidas importadas. Verifique la eficacia tras su implantación.",'Planificación preventiva en servicios ambulatorios');
 host.querySelectorAll('[data-plan-field],[data-plan-meta]').forEach(e=>e.addEventListener('input',capture));
 if(window.MAPOTextTemplates?.richEditor)host.querySelectorAll('textarea[data-plan-field="medida"]').forEach(area=>{
  const measure=p.medidas[Number(area.dataset.planIndex)];
  const rich=window.MAPOTextTemplates.richEditor(area,()=>{measure.medida=area.value;measure.medidaHtml=area.dataset.richHtml||'';window.MAPOCloseGuard?.markDirty();});
  rich.setText(measure.medida||'',measure.medidaHtml);area.style.display='none';
  rich.wrapper.querySelector('[contenteditable]')?.setAttribute('aria-labelledby','planMeasureLabel'+area.dataset.planIndex);area.after(rich.wrapper);
 });
 const redraw=()=>{capture();draw(false);};
 host.querySelector('#planAdd').onclick=()=>{capture();p.medidas.push({});draw(false);};
 host.querySelectorAll('[data-plan-remove]').forEach(e=>e.onclick=()=>{capture();p.medidas.splice(Number(e.dataset.planRemove),1);window.MAPOCloseGuard?.markDirty();draw(false);});
 if(changes.length)host.querySelector('#planImport').onclick=()=>{capture();host.querySelectorAll('[data-plan-sim]:checked').forEach(e=>{const c=changes[Number(e.dataset.planSim)];if(c)p.medidas.push({medida:c.description,origen:'Simulación MAPO'});});draw(false);};
 const back=()=>{capture();window.MAPOResultScreens?.showResult?.();};
 host.querySelector('#planPrevious').onclick=()=>{capture();window.MAPOResultScreens?.showSimulation?.();};host.querySelector('#planNext').onclick=()=>{capture();window.MAPOResultScreens?.showWord?.();};
 host.querySelector('#returnPlanResults').onclick=back;host.querySelector('#planReturnBottom').onclick=back;
 host.querySelector('#planSaveJson').onclick=()=>{capture();const b=document.getElementById('saveStudy');if(b)b.click();};
}
function open(withSimulation=false){
 window.MAPOSimulation?.capture?.();
 if(typeof formData==='undefined'||!formData)return;
 const host=screen();if(!host)return;
 ['accessScreen','studySelection','roomSetup','moduleHub','studyPanel','result','globalResults','multiRoomResultsHub','mapoSimulation','reportTablesPanel','wordReportPanel','templateAdmin'].forEach(id=>{const el=document.getElementById(id);if(el)el.hidden=true;});
 addStandardMeasures(state(),window.MAPOSimulation?.getImprovedFactors?.()||[]);
 host.hidden=false;host.removeAttribute('aria-hidden');host.style.removeProperty('display');draw(withSimulation);host.scrollIntoView({block:'start'});
}
function init(){
 const result=document.getElementById('result');if(!result)return;
 const head=result.querySelector('.section-heading .actions')||result.querySelector('.section-heading')||result;
 if(!document.getElementById('openMapoPlanning')){const b=document.createElement('button');b.id='openMapoPlanning';b.type='button';b.className='secondary';b.textContent='Planificación preventiva';b.onclick=()=>open(false);head.appendChild(b);}
}
window.MAPOPlanning={open,capture};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();