/* MAPO Servicios ambulatorios — planificación preventiva (anexo del Word).
   La prioridad relativa del servicio y la urgencia de una medida son distintas.
   Las propuestas son editables, no acreditan implantación ni alteran cálculos. */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>formatMapoNumber(v,'No procede');
const pct=v=>v==null?'No procede':fmt(v)+' %';
const clone=v=>JSON.parse(JSON.stringify(v));
const RISK='Trastornos musculoesqueléticos — movilización manual de pacientes';
const PRIORITIES=['Inmediata','Alta','Media','Baja'];
const FACTORS={FST:'Factor equipamiento para levantamiento total',FSP:'Factor equipamiento para levantamiento parcial',FB:'Factor camilla/silla de ruedas',FA:'Factor ambiente/entorno',FF:'Factor formación',Op:'Organización y frecuencia de movilización'};
const HEADERS=['Riesgo/aspecto deficiente','Prioridad','Medida propuesta','Fecha prevista aplicación','Presupuesto','Fecha de realización','Responsable'];
const severity={Alta:3,Media:2,Irrelevante:1};
const LEVEL_COLORS={Alta:'#a51e26',Alto:'#a51e26',Media:'#986000',Medio:'#986000',Irrelevante:'#207044',Ausente:'#207044'};
const registryNames={camillas:'Camillas',sillas:'Sillas de ruedas',consultas:'Salas de consulta',habitaciones:'Habitaciones de hospital de día'};
// Orden de las características de las fichas del Word (sin puntuaciones visibles).
const registryActions={
 camillas:['Reparar o sustituir los frenos y comprobar su funcionamiento.','Dotar de camillas regulables en altura.','Adecuar las barras laterales para que no obstaculicen las transferencias.','Incorporar mecanismos de regulación o ayudas que eviten las elevaciones parciales manuales.'],
 sillas:['Reparar o sustituir los frenos y comprobar su funcionamiento.','Disponer de reposabrazos extraíbles o abatibles.','Adecuar la altura e inclinación del respaldo.','Disponer de sillas de anchura máxima adecuada (hasta 70 cm), compatibles con el paciente.','Disponer de reposapiés extraíbles o reclinables.','Revisar el mantenimiento y reparar o sustituir los elementos deteriorados.'],
 consultas:['Adecuar el espacio de trabajo para permitir el uso de equipos de ayuda.','Dotar de camilla regulable en altura.','Adecuar las barras laterales de la camilla.','Evitar la elevación manual de una sección de la camilla mediante regulación o ayudas adecuadas.','Disponer de sillones para pacientes de al menos 50 cm de altura, adecuados a sus necesidades.','Adecuar la anchura de la puerta a un mínimo de 85 cm.'],
 habitaciones:['Garantizar un espacio libre de al menos 90 cm entre camas o entre cama y pared.','Garantizar un espacio libre de al menos 120 cm desde los pies de la cama.','Dotar de camas que permitan regular sus secciones sin levantamiento manual.','Garantizar un espacio libre de al menos 15 cm entre la cama y el suelo para el uso de ayudas.','Disponer de sillones para pacientes de al menos 50 cm de altura, adecuados a sus necesidades.']
};
const standard={
 FST:'Revisar la disponibilidad, accesibilidad, adecuación y uso de los equipos de ayuda mayores en las transferencias de pacientes no colaboradores. Dotar de los equipos necesarios según las tareas y grupos de pacientes (grúas o equipos de transferencia, camillas o camas regulables y otras ayudas adecuadas) y organizar los procedimientos para evitar levantamientos totales manuales. Alcanzar un ATTPERST igual o superior al 90 % y verificar su utilización efectiva.',
 FSP:'Dotar a las personas trabajadoras de los equipos de ayuda necesarios para los levantamientos parciales de pacientes parcialmente colaboradores y no colaboradores (sábanas y/o tablas deslizantes, rollboard, cinturones ergonómicos, dispositivos de bipedestación u otras ayudas adecuadas a la tarea y al paciente). Organizar los procedimientos para evitar levantamientos parciales manuales. Alcanzar un ATTPERSP igual o superior al 90 % y verificar su utilización efectiva.',
 FF:'Programar formación específica teórico-práctica en movilización manual de pacientes, organizada por el propio centro, de al menos 6 horas por persona trabajadora y con práctica dedicada al uso de equipos de ayuda. Favorecer la cobertura de todo el personal expuesto (al menos el 75 % para el criterio de inadecuación irrelevante), mantener la formación actualizada y verificar su eficacia mediante la observación de los procedimientos y el uso de las ayudas. Para cursos de más de 24 meses, la eficacia debe estar verificada.'
};
function level(f){return !f||f.errors?.length?'Pendiente de completar':f.level||'No procede';}
function planContext(form,rooms=[],active=0){
 const result=window.MAPOAmbulatoryExposure.calculate(form);
 let order='No procede — servicio único',note='';
 if(result.nivel==='Ausente')order='No procede — exposición ausente';
 if(rooms.length>1){
  const summary=window.MAPOAmbulatoryExposure.prioritySummary(rooms.map((r,i)=>i===active?{...r,formData:form}:r));
  const entry=summary.entries.find(e=>e.index===active);
  if(result.nivel==='Ausente')order='No procede — exposición ausente';
  else if(summary.centerMismatch){order='No asignada';note='La comparación requiere que todos los servicios pertenezcan al mismo centro.';}
  else if(entry?.priority!=null){order=String(entry.priority)+(summary.provisional?' (provisional)':'');if(summary.provisional)note='Quedan '+summary.pending+' servicios pendientes de cálculo.';}
  else order='Pendiente';
 }
 return {result,order,note};
}
function suggestion(id,factor,origin,description,measure){
 return {id,factor,origen:origin,description,medida:measure};
}
function assessmentProposals(form,result=window.MAPOAmbulatoryExposure.calculate(form)){
 if(result.nivel==='Ausente')return [];
 const out=[];
 for(const [factor,p] of [['FST','ATTPERST'],['FSP','ATTPERSP']]){
  if(['Alta','Media'].includes(level(result[factor])))out.push(suggestion('evaluacion:'+factor,factor,'Evaluación MAPO',p+' = '+pct(result[p])+' · Inadecuación '+result[factor].level,standard[factor]));
 }
 // Las deficiencias constatadas orientan medidas aunque la media del factor
 // sea irrelevante. No se convierte una respuesta desconocida en deficiencia.
 for(const row of window.MAPOSimulation.registryRows(form)){
  const flags=row.flags.filter(f=>f.value===true);
  if(!flags.length)continue;
  const title=registryNames[row.kind]+' — '+row.name;
  const actions=flags.map(f=>registryActions[row.kind]?.[f.index]||'Corregir el aspecto deficiente: '+f.label+'.');
  const units=Number.isInteger(row.units)&&row.units>0?' ('+fmt(row.units)+' unidades)':'';
  out.push(suggestion('evaluacion:'+row.factor+':'+row.kind+':'+row.index+':'+row.name+':'+flags.map(f=>f.index).join(','),row.factor,'Evaluación MAPO',title+units+' · '+flags.map(f=>f.label).join('; '),
   'Adecuar los elementos registrados: '+title+units+' a las necesidades de movilización de pacientes. '+actions.join(' ')+' Verificar la adecuación tras la intervención.'));
 }
 if(['Alta','Media'].includes(level(result.FF))){
  const ff=result.FF,d=form.ambulatoryFF||{};
  const measure=ff.courseAdequate===true&&ff.coverage>=75&&d.months>24
   ?'Verificar la eficacia de la formación específica ya realizada mediante la observación directa de procedimientos y del uso correcto de equipos de ayuda. Si no se acredita su eficacia o se detectan carencias, actualizar o repetir la formación teórico-práctica conforme a los requisitos del método MAPO. Mantener una cobertura de al menos el 75 % del personal expuesto.'
   :ff.courseAdequate===true&&d.months<=24&&ff.coverage<75
    ?'Ampliar la cobertura de la formación específica teórico-práctica en movilización manual de pacientes a las personas trabajadoras pendientes de formar. Mantener los requisitos del curso adecuado (al menos 6 horas, práctica con equipos de ayuda y organización por el propio centro). Alcanzar al menos el 75 % de cobertura, procurando la totalidad del personal expuesto, y verificar la eficacia de la formación.'
    :standard.FF;
  out.push(suggestion('evaluacion:FF','FF','Evaluación MAPO','Inadecuación '+ff.level+' · '+(ff.criterion||'Cobertura de formación: '+pct(ff.coverage)),measure));
 }
 return out;
}
// La simulación expresa hipótesis concretas, no actuaciones realizadas. Solo
// se pueden importar cambios de sentido preventivo; no se recomiendan empeoramientos.
function simulationProposals(scenario){
 if(!scenario||!window.MAPOAmbulatoryExposure.isResult(scenario.original)||!window.MAPOAmbulatoryExposure.isResult(scenario.simulated)||scenario.original.nivel==='Ausente')return [];
 const {original:a,simulated:b,changes=[]}=scenario,out=[];
 const make=(factor,changes,label,measure)=>suggestion('simulacion:'+factor+':'+JSON.stringify(changes.map(c=>[c.label,c.before,c.after])),factor,'Simulación MAPO',label,measure);
 for(const [factor,p] of [['FST','ATTPERST'],['FSP','ATTPERSP']]){
  const improved=changes.filter(c=>c.factor===factor&&Number.isFinite(c.before)&&Number.isFinite(c.after)&&c.after>c.before);
  if(!improved.length||!(b[p]>a[p]))continue;
  out.push(make(factor,improved,p+': '+pct(a[p])+' → '+pct(b[p]),standard[factor]+'\n\nCambios de uso de ayudas previstos en el escenario:\n'+improved.map(c=>'• '+c.description).join('\n')+'\nObjetivo del escenario: '+pct(b[p])+'. Confirmar viabilidad y comprobar el uso efectivo antes de considerar implantada la mejora.'));
 }
 for(const factor of ['FB','FA']){
  const improved=changes.filter(c=>c.factor===factor&&c.before===true&&c.after===false);
  if(!improved.length||b[factor]?.errors?.length||severity[level(b[factor])]>severity[level(a[factor])])continue;
  out.push(make(factor,improved,'Inadecuación: '+level(a[factor])+' → '+level(b[factor]),'Corregir los siguientes aspectos deficientes de los tipos registrados, comprobando la viabilidad de las adaptaciones o sustituciones:\n'+improved.map(c=>'• '+c.label).join('\n')+'\nVerificar la adecuación de los equipos o espacios después de la intervención.'));
 }
 const ff=changes.filter(c=>c.factor==='FF');
 if(ff.length&&!b.FF.errors?.length&&b.FF.courseAdequate===true&&(severity[level(a.FF)]>severity[level(b.FF)]||Number.isFinite(a.FF.coverage)&&b.FF.coverage>a.FF.coverage)){
  // No copiar afirmaciones de eficacia ni de formación ejecutada a la medida.
  out.push(make('FF',ff,'Inadecuación: '+level(a.FF)+' → '+level(b.FF)+' · Cobertura '+pct(b.FF.coverage),standard.FF+'\n\nObjetivo del escenario: cobertura del '+pct(b.FF.coverage)+'. Confirmar las condiciones del curso y la eficacia real.'));
 }
 if(Number.isFinite(a.op)&&b.op>a.op&&Number.isFinite(a.F)&&Number.isFinite(b.F)&&b.F<a.F){
  const changesOp=changes.filter(c=>c.factor==='Op');
  if(changesOp.length)out.push(make('Op',changesOp,'Op: '+fmt(a.op)+' → '+fmt(b.op)+' · F: '+fmt(a.F)+' → '+fmt(b.F),'Revisar la organización de los turnos y la presencia efectiva del personal que realiza movilizaciones, valorando el incremento de Op de '+fmt(a.op)+' a '+fmt(b.op)+' del escenario. Comprobar la viabilidad de la organización propuesta y la distribución de las tareas. La frecuencia prevista pasaría de '+fmt(a.F)+' a '+fmt(b.F)+' operaciones por persona trabajadora y día, sin que ello modifique por sí solo el nivel de exposición.'));
 }
 return out;
}
function newMeasure(){return {riesgo:RISK,prioridad:'',medida:'',fechaPrevista:'',presupuesto:'',fechaRealizacion:'',responsable:'',factor:'',origen:'Manual'};}
function importProposals(plan,proposals){
 let added=0;
 for(const p of proposals){
  if(!p?.id||!String(p.medida||'').trim())continue;
  if(plan.medidas.some(m=>m.propuestaId===p.id||m.medida===p.medida))continue;
  plan.medidas.push({...newMeasure(),riesgo:RISK+(FACTORS[p.factor]?' — '+p.factor+' · '+FACTORS[p.factor]:''),factor:p.factor,origen:p.origen,medida:p.medida,propuestaId:p.id});added++;
 }
 return added;
}
const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v).split('-').reverse().join('/'):String(v??'');
// Contrato de datos del anexo para la siguiente fase de generación Word.
// Los campos sin determinar se dejan vacíos; jamás se deducen del índice.
function reportData(form){
 const p=form.planificacionPreventiva||{};
 return {empresa:form.empresa||'',centro:form.centroTrabajo||'',servicio:form.unidad||'',fechaEvaluacion:date(form.fecha),headers:[...HEADERS],
  rows:(Array.isArray(p.medidas)?p.medidas:[]).filter(m=>String(m?.medida||'').trim()).map(m=>[m.riesgo??RISK,PRIORITIES.includes(m.prioridad)?m.prioridad:'',m.medida,date(m.fechaPrevista),typeof m.presupuesto==='number'?fmt(m.presupuesto):String(m.presupuesto??''),date(m.fechaRealizacion),m.responsable||'']),
  alternativas:p.alternativas||'',aprobadoPor:p.aprobadoPor||'',fechaAprobacion:date(p.fechaAprobacion)};
}
function pendingPriorities(plan){return plan.medidas.filter(m=>String(m.medida||'').trim()&&!PRIORITIES.includes(m.prioridad)).length;}
function screen(){return document.getElementById('planningPanel');}
function currentForm(){return window.MAPOReportState?.().form||window.formData;}
let active=null;
function state(form){
 const p=form.planificacionPreventiva;
 if(!p||typeof p!=='object'||Array.isArray(p))form.planificacionPreventiva={medidas:[],alternativas:'',aprobadoPor:'',fechaAprobacion:''};
 if(!Array.isArray(form.planificacionPreventiva.medidas))form.planificacionPreventiva.medidas=[];
 // Conservar documentos antiguos y texto ya revisado por el técnico.
 form.planificacionPreventiva.medidas=form.planificacionPreventiva.medidas.filter(m=>m&&typeof m==='object'&&!Array.isArray(m));
 return form.planificacionPreventiva;
}
function live(){
 const rooms=window.MAPOMultiRoom?.state;
 return active&&active.form===currentForm()&&active.room===(rooms?.rooms?.[rooms.active]||null);
}
function persist(){
 if(!live())return;
 // Guardar también en el servicio activo antes de navegar a accesos directos.
 // El resto de sus datos de evaluación y lastResult no se modifican.
 if(active.room){active.room.formData??={};active.room.formData.planificacionPreventiva=clone(active.plan);}
 window.MAPOCloseGuard?.markDirty();
}
const fields=['riesgo','prioridad','medida','fechaPrevista','presupuesto','fechaRealizacion','responsable','factor'];
const metaFields=['alternativas','aprobadoPor','fechaAprobacion'];
function capture(){
 const host=screen();
 if(!live()||!host||host.hidden)return;
 let changed=false;
 host.querySelectorAll('[data-plan-index][data-plan-field]').forEach(el=>{
  const m=active.plan.medidas[Number(el.dataset.planIndex)],key=el.dataset.planField;
  if(!m||!fields.includes(key))return;
  if(String(m[key]??(key==='riesgo'?RISK:''))!==el.value){m[key]=el.value;changed=true;}
 });
 for(const key of metaFields){
  const el=host.querySelector('[data-plan-meta="'+key+'"]');
  if(el&&String(active.plan[key]??'')!==el.value){active.plan[key]=el.value;changed=true;}
 }
 if(changed)persist();
}
function selectField(key,index,value,options,label,empty){
 const known=Object.prototype.hasOwnProperty.call(options,value);
 return '<label>'+esc(label)+'<select data-plan-index="'+index+'" data-plan-field="'+key+'"><option value="">'+esc(empty)+'</option>'+
 (value&&!known?'<option value="'+esc(value)+'" selected>Valor anterior: '+esc(value)+' (revisar)</option>':'')+
 Object.entries(options).map(([v,t])=>'<option value="'+esc(v)+'" '+(value===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
}
function inputField(key,index,value,label,type='text',placeholder=''){
 if(type==='date'&&value&&!/^\d{4}-\d{2}-\d{2}$/.test(String(value)))type='text';
 return '<label>'+esc(label)+'<input type="'+type+'" data-plan-index="'+index+'" data-plan-field="'+key+'" value="'+esc(value??'')+'" '+(placeholder?'placeholder="'+esc(placeholder)+'"':'')+'></label>';
}
function metaField(key,value,label,type='text'){
 if(type==='date'&&value&&!/^\d{4}-\d{2}-\d{2}$/.test(String(value)))type='text';
 return '<label>'+esc(label)+(type==='textarea'?'<textarea rows="3" data-plan-meta="'+key+'">'+esc(value)+'</textarea>':'<input type="'+type+'" data-plan-meta="'+key+'" value="'+esc(value)+'">')+'</label>';
}
function proposalSection(title,items,p,group){
 if(!items.length)return '';
 const remaining=items.filter(x=>!p.medidas.some(m=>m.propuestaId===x.id||m.medida===x.medida));
 return '<section class="registry-card bath-registry-card"><h3>'+esc(title)+'</h3>'+
 (!remaining.length?'<p>Las propuestas disponibles ya están incorporadas.</p>':
  '<div class="plan-proposals">'+remaining.map((v,i)=>'<div class="plan-proposal"><label><input type="checkbox" data-plan-proposal="'+group+'" value="'+i+'"><span><strong>'+esc(v.factor+' — '+FACTORS[v.factor])+'</strong><small>'+esc(v.description)+'</small></span></label><details><summary>Consultar medida propuesta</summary><p class="plan-proposal-text">'+esc(v.medida)+'</p></details></div>').join('')+'</div><div class="actions"><button type="button" class="secondary" data-plan-import="'+group+'">Incorporar seleccionadas</button></div>')+'</section>';
}
function contextHtml(ctx,form){
 const r=ctx.result,pending=Object.keys(FACTORS).filter(k=>r[k]?.errors?.length);
 return '<div class="schedule-preview"><strong>Servicio ambulatorio: '+esc(active.room?.name||form.unidad||'Sin denominación')+'</strong><div class="patient-summary-grid amb-summary-grid plan-summary">'+
 [['Nivel de exposición',r.nivel],['STP',fmt(r.STP)],['F',fmt(r.F)],['Orden de intervención entre servicios',ctx.order]].map(([k,v])=>'<div><strong>'+esc(k)+'</strong><strong style="color:'+(LEVEL_COLORS[v]||'#005a9c')+'">'+esc(v)+'</strong></div>').join('')+'</div>'+
 '<div class="plan-factor-status">'+Object.keys(FACTORS).filter(k=>k!=='Op').map(k=>'<span><strong>'+k+':</strong> <span style="color:'+(LEVEL_COLORS[level(r[k])]||'inherit')+'">'+esc(level(r[k]))+'</span></span>').join('')+'</div>'+
 (ctx.note?'<p>'+esc(ctx.note)+'</p>':'')+(pending.length?'<p>Factores pendientes de completar: '+esc(pending.join(', '))+'. Revise sus fichas antes de cerrar las medidas.</p>':'')+
 '<p>La prioridad de cada medida la determina el técnico según el anexo del Word: inmediata, alta, media o baja. No se asigna automáticamente a partir del nivel de exposición ni del orden entre servicios.</p></div>';
}
function measureHtml(m,i){
 return '<section class="registry-card bath-registry-card plan-measure-item"><div class="registry-card-head"><h4>Medida '+(i+1)+'</h4><div class="actions"><button type="button" class="secondary" data-plan-remove="'+i+'">Eliminar medida</button></div></div>'+
 (m.origen&&m.origen!=='Manual'?'<p class="small">Origen: '+esc(m.origen)+'</p>':'')+
 '<div class="grid">'+inputField('riesgo',i,m.riesgo??RISK,'Riesgo/aspecto deficiente')+
 selectField('factor',i,m.factor||'',Object.fromEntries(Object.entries(FACTORS).map(([k,v])=>[k,k+' — '+v])),'Factor relacionado','Sin asignar')+
 selectField('prioridad',i,m.prioridad||'',Object.fromEntries(PRIORITIES.map(v=>[v,v])),'Prioridad','Pendiente de asignar')+'</div>'+
 '<label id="planMeasureLabel'+i+'" for="planMeasure'+i+'">Medida propuesta</label><textarea id="planMeasure'+i+'" data-plan-field="medida" data-plan-index="'+i+'" rows="5" placeholder="Describa la medida preventiva propuesta...">'+esc(m.medida||'')+'</textarea>'+
 '<div class="grid plan-measure-details">'+inputField('fechaPrevista',i,m.fechaPrevista,'Fecha prevista aplicación','date')+inputField('presupuesto',i,m.presupuesto,'Presupuesto','text','Importe o pendiente de definir')+inputField('fechaRealizacion',i,m.fechaRealizacion,'Fecha de realización','date')+inputField('responsable',i,m.responsable,'Responsable')+'</div></section>';
}
function draw(){
 const panel=screen(),p=active.plan,form=active.form,rs=window.MAPOMultiRoom?.state;
 let host=panel.querySelector('#planContent');
 if(!host){host=document.createElement('div');host.id='planContent';panel.append(host);}
 const ctx=planContext(form,rs?.rooms||[],rs?.active||0);
 const actual=assessmentProposals(form,ctx.result),sim=simulationProposals(window.MAPOSimulation?.capture?.());
 const available=items=>items.filter(x=>!p.medidas.some(m=>m.propuestaId===x.id||m.medida===x.medida));
 const groups={actual:available(actual),simulation:available(sim)};
 host.innerHTML='<div class="section-heading"><div class="step-title-row"><h2>Planificación de la prevención</h2><button type="button" class="help-trigger" id="planHelp" aria-label="Ayuda sobre planificación preventiva">?</button></div><div class="actions"><button type="button" class="secondary" id="returnPlanResults">Volver a resultados</button></div></div>'+
 contextHtml(ctx,form)+
 (actual.length?proposalSection('Propuestas derivadas de la evaluación',actual,p,'actual'):'<p class="schedule-preview">No se han generado propuestas automáticas a partir de los datos disponibles. Puede añadir medidas manualmente.</p>')+
 (sim.length?proposalSection('Propuestas derivadas de la simulación',sim,p,'simulation'):'<p class="schedule-preview">No hay mejoras simuladas válidas para incorporar. Puede acceder a la simulación para comparar escenarios.</p>')+
 '<p>Seleccione únicamente las propuestas aplicables. Revise las medidas incorporadas antes de asignar su prioridad y planificar su ejecución.</p>'+
 '<div class="actions"><button type="button" id="planAdd">+ Añadir medida</button><button type="button" class="secondary" id="planOpenSimulation">Ir a simulación</button></div>'+
 '<div id="planPriorityStatus" role="status"></div><div class="plan-measures">'+p.medidas.map(measureHtml).join('')+'</div>'+
 '<section class="registry-card bath-registry-card"><h3>Alternativas a las medidas propuestas</h3>'+metaField('alternativas',p.alternativas,'Alternativas','textarea')+'<div class="grid plan-measure-details">'+metaField('aprobadoPor',p.aprobadoPor,'Aprobado por')+metaField('fechaAprobacion',p.fechaAprobacion,'Fecha de aprobación','date')+'</div></section>'+
 '<div class="actions"><button type="button" class="secondary" id="planSaveJson">Guardar estudio JSON</button><button type="button" class="secondary" id="planReturnBottom">Volver a resultados</button></div>'+
 '<div class="actions mapo-sequence-navigation"><button type="button" class="secondary" id="planPrevious">Anterior</button><button type="button" class="secondary" id="planNext" disabled title="Pendiente de adaptación del informe Word">Siguiente</button></div>';
 function priorityStatus(){
  const n=pendingPriorities(p);
  host.querySelector('#planPriorityStatus').innerHTML=n?'<p class="schedule-preview">Medidas con prioridad pendiente de asignar: '+n+'. Seleccione su prioridad antes de cerrar la planificación.</p>':'';
 }
 host.querySelector('#planHelp').onclick=()=>window.MAPODialog.alert('Prioridad inmediata: situación de riesgo inminente que debe subsanarse de inmediato.\nPrioridad alta: situación de riesgo grave que debe subsanarse a la mayor brevedad posible.\nPrioridad media: situación de riesgo que debe subsanarse.\nPrioridad baja: baja probabilidad de accidente, sin situación de riesgo grave.\n\nEl nivel de exposición y STP establecen el orden de intervención entre servicios. F y los factores orientan las medidas, pero no determinan automáticamente estas cuatro prioridades. Revise las propuestas, determine recursos, responsables y fechas, y verifique la eficacia tras la implantación.','Planificación de la prevención');
 host.querySelectorAll('[data-plan-field],[data-plan-meta]').forEach(e=>{
  const save=()=>{capture();priorityStatus();};e.addEventListener('input',save);e.addEventListener('change',save);
 });
 if(window.MAPOTextTemplates?.richEditor)host.querySelectorAll('textarea[data-plan-field="medida"]').forEach(area=>{
  const measure=p.medidas[Number(area.dataset.planIndex)];
  const rich=window.MAPOTextTemplates.richEditor(area,()=>{measure.medida=area.value;measure.medidaHtml=area.dataset.richHtml||'';persist();priorityStatus();});
  rich.setText(measure.medida||'',measure.medidaHtml);area.style.display='none';
  rich.wrapper.querySelector('[contenteditable]')?.setAttribute('aria-labelledby','planMeasureLabel'+area.dataset.planIndex);area.after(rich.wrapper);
 });
 host.querySelector('#planAdd').onclick=()=>{capture();p.medidas.push(newMeasure());persist();draw();};
 host.querySelectorAll('[data-plan-remove]').forEach(e=>e.onclick=()=>{capture();p.medidas.splice(Number(e.dataset.planRemove),1);persist();draw();});
 host.querySelectorAll('[data-plan-import]').forEach(button=>button.onclick=()=>{
  capture();const group=button.dataset.planImport;
  const selected=[...host.querySelectorAll('[data-plan-proposal="'+group+'"]:checked')].map(e=>groups[group]?.[Number(e.value)]).filter(Boolean);
  if(importProposals(p,selected)){persist();draw();}
 });
 const back=()=>{capture();window.MAPOResultScreens?.showResult?.();};
 const simulation=()=>{capture();window.MAPOResultScreens?.showSimulation?.();};
 host.querySelector('#planPrevious').onclick=simulation;
 host.querySelector('#planOpenSimulation').onclick=simulation;
 host.querySelector('#returnPlanResults').onclick=back;host.querySelector('#planReturnBottom').onclick=back;
 host.querySelector('#planSaveJson').onclick=()=>{capture();document.getElementById('saveStudy')?.click();};
 priorityStatus();
}
function open(){
 const form=currentForm(),rs=window.MAPOMultiRoom?.state;
 if(!form||!screen())return false;
 window.MAPOAmbulatoryExposure.calculate(form);
 active={form,room:rs?.rooms?.[rs.active]||null,plan:state(form)};
 draw();return true;
}
function init(){
 const result=document.getElementById('result');if(!result)return;
 const head=result.querySelector('.section-heading .actions')||result.querySelector('.section-heading')||result;
 if(!document.getElementById('openMapoPlanning')){const b=document.createElement('button');b.id='openMapoPlanning';b.type='button';b.className='secondary';b.textContent='Planificación preventiva';b.onclick=()=>window.MAPOResultScreens?.showPlanning?.();head.appendChild(b);}
}
window.MAPOPlanning=Object.freeze({open,capture,planContext,assessmentProposals,simulationProposals,importProposals,reportData,newMeasure,pendingPriorities});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
