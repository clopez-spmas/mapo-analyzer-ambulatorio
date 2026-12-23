/* MAPO Servicios ambulatorios — simulación independiente de la evaluación.
   Los cambios son hipótesis: nunca se escriben en formData ni en lastResult.
   Se reutiliza el motor del Word, sin índices ni multiplicadores hospitalarios. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const clone=v=>JSON.parse(JSON.stringify(v));
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>formatMapoNumber(v,'No procede');
const pct=v=>v==null?'No procede':fmt(v)+' %';
const kinds=[
 ['ST','FST','NC','Levantamientos totales (ST) — NC','MAPOAmbulatoryST'],
 ['SPPC','FSP','PC','Levantamientos parciales (SP) — PC','MAPOAmbulatorySPPC'],
 ['SPNC','FSP','NC','Levantamientos parciales (SP) — NC','MAPOAmbulatorySPNC']
];
const registryNames={camillas:'Camillas',sillas:'Sillas de ruedas',consultas:'Salas de consulta',habitaciones:'Habitaciones de hospital de día'};
const factors={FST:'Factor equipamiento para levantamiento total',FSP:'Factor equipamiento para levantamiento parcial',FB:'Factor camilla/silla de ruedas',FA:'Factor ambiente/entorno',FF:'Factor formación'};
const severity={Alta:3,Media:2,Irrelevante:1};
const factorValue=f=>f?.errors?.length?'Pendiente de completar':f?.level||'No procede';
const color=v=>({Alto:'#a51e26',Alta:'#a51e26',Medio:'#986000',Media:'#986000',Irrelevante:'#207044',Ausente:'#207044'}[v]||'inherit');
function formationFields(){
 const training=d=>d.training===true,information=d=>d.info===true||d.practice===true;
 return [
  ['total','Número total de personas trabajadoras del servicio','integer'],
  ['training','¿Se ha realizado formación específica en MMP?','bool'],
  ['months','¿Hace cuántos meses?','number',training],
  ['hours','¿Cuántas horas por persona trabajadora?','number',training],
  ['trained','¿A cuántas personas trabajadoras?','integer',training],
  ...window.MAPOAmbulatoryFF.courseCriteria().map(([key,label])=>[key,label,'bool',training]),
  ['practice','¿Se ha realizado entrenamiento en el uso de equipos?','bool'],
  ['info','¿Se ha entregado información mediante material informativo relativo a MMP?','bool'],
  ['informed','Número de personas trabajadoras que recibieron información o entrenamiento (sin duplicidades)','integer',information],
  ['verified','¿Se ha realizado la evaluación de la eficacia de la formación/información?','bool'],
  ['courseEffective','¿Se ha confirmado la eficacia de la formación específica en MMP?','bool',d=>training(d)&&d.verified===true],
  ['infoEffective','¿Se ha confirmado la eficacia de la información/entrenamiento?','bool',d=>information(d)&&d.verified===true]
 ];
}
// Las frecuencias son enteras por acceso de un paciente del grupo. No se
// distribuye un porcentaje global ni se redondean los recuentos ponderados.
function mobilizationRows(form){
 const rows=[];
 for(const [kind,factor,category,section,api] of kinds){
  const data=form.ambulatoryMobilizations?.[kind];
  if(!data||data.absent===true)continue;
  const append=(id,name,counts,custom)=>{
   if(!Array.isArray(counts))return;
   for(let group=0;group<2;group++){
    const manual=counts[2*group],aided=counts[2*group+1],patients=data.groups?.[group];
    if(!(patients>0)||!(manual+aided>0))continue;
    rows.push({key:'mob:'+rows.length,kind,factor,category,section,group,patients,id,custom,name,manual,aided,total:manual+aided});
   }
  };
  Object.entries(data.tasks||{}).forEach(([id,counts])=>append(id,window[api].tasks.find(t=>t[0]===id)?.[1]||id,counts,false));
  (data.custom||[]).forEach((row,i)=>append(i,row.name||'Otra movilización',row.counts,true));
 }
 return rows;
}
function registryRows(form){
 const rows=[];
 for(const factor of ['FB','FA']){
  const data=form['ambulatory'+factor]||{};
  const specs=window['MAPOAmbulatory'+factor].criteria();
  for(const [kind,labels] of Object.entries(specs)){
   if(!Array.isArray(data[kind]))continue;
   data[kind].forEach((row,index)=>{
    if(!row||typeof row!=='object')return;
    rows.push({factor,kind,index,name:row.name||'Tipo '+(index+1),units:row.units,
     flags:labels.map((label,j)=>({key:'flag:'+factor+':'+kind+':'+index+':'+j,label,index:j,value:row.flags?.[j]}))});
   });
  }
 }
 return rows;
}
const currentValue=(edits,key,value)=>has(edits,key)?edits[key]:value;
function formationDraft(base,edits){
 const d={...(base.ambulatoryFF||{})};
 for(const [key] of formationFields())if(has(edits,'ff:'+key))d[key]=edits['ff:'+key];
 return d;
}
function description(row){return row.section+' · '+row.name+' · '+row.category+' '+(row.group+1);}
const labelValue=v=>typeof v==='boolean'?(v?'Sí':'No'):v==null||v===''?'Sin indicar':typeof v==='number'?fmt(v):String(v);
// API pura: calcula de nuevo ambas situaciones desde una copia. Las únicas
// modificaciones posibles son las que se ofrecen en la ficha de simulación.
function evaluate(base,edits={}){
 const original=window.MAPOAmbulatoryExposure.calculate(base);
 const form=clone(base),changes=[],allowed=new Set(['op']);
 const record=(factor,label,before,after,format=labelValue)=>{
  if(before!==after)changes.push({factor,label,before,after,description:label+': '+format(before)+' → '+format(after),source:'Simulación MAPO'});
 };
 for(const row of mobilizationRows(base)){
  allowed.add(row.key);
  if(!has(edits,row.key))continue;
  const aided=edits[row.key];
  if(!Number.isInteger(aided)||aided<0||aided>row.total)throw Error(description(row)+': indique un número entero de operaciones con ayudas entre 0 y '+row.total+'.');
  if(aided===row.aided)continue;
  const data=form.ambulatoryMobilizations[row.kind];
  const counts=row.custom?data.custom[row.id].counts:data.tasks[row.id];
  counts[row.group*2]=row.total-aided;counts[row.group*2+1]=aided;
  record(row.factor,description(row)+' — con ayudas por paciente',row.aided,aided);
 }
 if(has(edits,'op')){
  const op=edits.op;
  if(typeof op!=='number'||!Number.isFinite(op)||op<0)throw Error('Op simulado: indique un valor numérico no negativo.');
  form.op=op;record('Op','Op (hipótesis de organización)',base.op,op);
 }
 for(const row of registryRows(base)){
  for(const flag of row.flags){
   allowed.add(flag.key);
   if(!has(edits,flag.key))continue;
   const value=edits[flag.key];
   if(typeof value!=='boolean')throw Error(registryNames[row.kind]+' · '+row.name+': seleccione Sí o No en '+flag.label+'.');
   if(value===flag.value)continue;
   const target=form['ambulatory'+row.factor][row.kind][row.index];
   if(!Array.isArray(target.flags))target.flags=[];
   target.flags[flag.index]=value;
   record(row.factor,registryNames[row.kind]+' · '+row.name+' · '+flag.label,flag.value,value);
  }
 }
 const draft=formationDraft(base,edits);
 for(const [key,label,type,visible] of formationFields()){
  const edit='ff:'+key;allowed.add(edit);
  if(!has(edits,edit)||visible&&!visible(draft))continue;
  const value=edits[edit];
  if(type==='bool'&&typeof value!=='boolean')throw Error('FF: seleccione Sí o No en '+label);
  // Un campo vacío se conserva nulo, para que FF indique qué falta.
  if(type!=='bool'&&value!==null&&(typeof value!=='number'||!Number.isFinite(value)||value<0||type==='integer'&&!Number.isInteger(value)))throw Error('FF: revise '+label+'.');
  form.ambulatoryFF??={};
  form.ambulatoryFF[key]=value;
  record('FF',label,base.ambulatoryFF?.[key],value);
 }
 if(Object.keys(edits).some(k=>!allowed.has(k)))throw Error('El escenario contiene cambios que ya no corresponden a la evaluación original. Restablezca los valores.');
 const simulated=window.MAPOAmbulatoryExposure.calculate(form);
 // Incluso con grupos fraccionarios, el cambio manual/auxiliado conserva
 // matemáticamente los totales. Tolerar solo error de representación binaria.
 for(const k of ['ST','SP','STP']){
  if(Math.abs(original[k]-simulated[k])>16*Number.EPSILON*Math.max(1,original[k],simulated[k]))throw Error('La simulación no puede modificar '+k+'. Revise la redistribución.');
 }
 return {original,simulated,form,changes};
}
// Un escenario por servicio y sesión de trabajo, como en la pantalla anterior.
// Si cambian los datos evaluados, se abandona el escenario obsoleto; no se
// aplican cambios de un tipo de equipo o tarea a otra ficha distinta.
const sessions=new WeakMap();
let active=null;
const relevant=['accesosDiariosTotales','nc','pc','op','ambulatoryMobilizations','ambulatoryFB','ambulatoryFA','ambulatoryFF'];
function signature(form){return JSON.stringify(relevant.map(k=>form[k]));}
function context(){
 const roomState=window.MAPOMultiRoom?.state;
 const form=window.MAPOReportState?.().form||window.formData;
 if(!form||typeof form!=='object')throw Error('No hay una evaluación de servicios ambulatorios para simular.');
 return {key:roomState?.rooms?.[roomState.active]||form,form,label:roomState?.rooms?.[roomState.active]?.name||form.unidad||''};
}
function loadSession(){
 const ctx=context(),stamp=signature(ctx.form),previous=sessions.get(ctx.key);
 if(previous?.stamp===stamp){previous.label=ctx.label;return previous;}
 const state={base:clone(ctx.form),label:ctx.label,stamp,edits:{},resetByChange:!!previous};
 sessions.set(ctx.key,state);return state;
}
function currentEvaluation(){
 try{
  const ctx=context(),state=sessions.get(ctx.key);
  if(!state||state.stamp!==signature(ctx.form))return null;
  const result=evaluate(state.base,state.edits);
  return result.changes.length?result:null;
 }catch(e){return null;}
}
function reportResult(){return currentEvaluation()?.simulated||null;}
function improvedFactors(){
 const x=currentEvaluation();if(!x)return [];
 return Object.keys(factors).filter(k=>severity[x.original[k]?.level]>severity[x.simulated[k]?.level]&&!x.original[k]?.errors?.length&&!x.simulated[k]?.errors?.length);
}
function proposedChanges(){return currentEvaluation()?.changes||[];}
function summaryHtml(x){
 const a=x.original,b=x.simulated;
 const rows=[
  ['ST — Levantamientos totales',fmt(a.ST),fmt(b.ST)],
  ['LTA — Levantamientos totales con ayudas',fmt(a.LTA),fmt(b.LTA)],
  ['ATTPERST',pct(a.ATTPERST),pct(b.ATTPERST)],
  ['FST — '+factors.FST,factorValue(a.FST),factorValue(b.FST)],
  ['SP — Levantamientos parciales',fmt(a.SP),fmt(b.SP)],
  ['LPA — Levantamientos parciales con ayudas',fmt(a.LPA),fmt(b.LPA)],
  ['ATTPERSP',pct(a.ATTPERSP),pct(b.ATTPERSP)],
  ['FSP — '+factors.FSP,factorValue(a.FSP),factorValue(b.FSP)],
  ['STP — Operaciones de movilización de pacientes no autónomos',fmt(a.STP),fmt(b.STP)],
  ['Op — Personas trabajadoras presentes',fmt(a.op),fmt(b.op)],
  ['F — Frecuencia de movilizaciones por persona trabajadora y día',fmt(a.F),fmt(b.F)],
  ['SRCLL',a.FB.errors.length?'Pendiente':fmt(a.FB.SRCLL),b.FB.errors.length?'Pendiente':fmt(b.FB.SRCLL)],
  ['FB — '+factors.FB,factorValue(a.FB),factorValue(b.FB)],
  ['PMAMB',a.FA.errors.length?'Pendiente':fmt(a.FA.PMAMB),b.FA.errors.length?'Pendiente':fmt(b.FA.PMAMB)],
  ['FA — '+factors.FA,factorValue(a.FA),factorValue(b.FA)],
  ['Cobertura de formación',a.FF.errors.length?'Pendiente':pct(a.FF.coverage),b.FF.errors.length?'Pendiente':pct(b.FF.coverage)],
  ['FF — '+factors.FF,factorValue(a.FF),factorValue(b.FF)]
 ];
 const notes=result=>[result.criterion,...result.notes,...Object.keys(factors).flatMap(k=>{const f=result[k];return [...(f.errors||[]).map(e=>k+': '+e),...(f.reason?[k+': '+f.reason]:[]),...(f.criterion?[k+': '+f.criterion]:[]),...(f.notes||[])];})].filter(Boolean).map(esc).join(' ');
 // No se muestra una diferencia porcentual de nivel ni una reducción del índice.
 return '<div class="simulation-summary"><div><span>Exposición original</span><strong style="color:'+color(a.nivel)+'">'+esc(a.nivel)+'</strong></div><div aria-hidden="true">→</div><div><span>Exposición simulada</span><strong class="sim-score" style="color:'+color(b.nivel)+'">'+esc(b.nivel)+'</strong></div></div>'+
 '<div class="mob-table-wrap"><table class="mapo-report-table mapo-result-table"><thead><tr><th scope="col">Indicador</th><th scope="col">Evaluación original</th><th scope="col">Escenario simulado</th></tr></thead><tbody>'+rows.map(([label,from,to])=>'<tr><th scope="row">'+esc(label)+'</th><td style="color:'+color(from)+'">'+esc(from)+'</td><td style="color:'+color(to)+'"><strong>'+esc(to)+'</strong></td></tr>').join('')+'</tbody></table></div>'+
 '<p class="schedule-preview"><strong>Evaluación original:</strong> '+notes(a)+'</p><p class="schedule-preview"><strong>Escenario simulado:</strong> '+notes(b)+'</p>'+
 '<div class="simulation-summary-changes"><h3>Resumen de cambios simulados</h3>'+(x.changes.length?'<ul>'+x.changes.map(c=>'<li>'+esc(c.description)+'</li>').join('')+'</ul>':'<p>No se ha modificado ninguna condición.</p>')+'</div>';
}
function factorSection(key,html){return '<section class="simulation-factor"><div class="simulation-factor-head"><h3>'+key+' — '+esc(factors[key])+'</h3></div>'+html+'</section>';}
function numberInput(key,value,label,attrs=''){
 return '<input type="number" min="0" '+attrs+' data-sim-number="'+esc(key)+'" value="'+esc(value??'')+'" aria-label="'+esc(label)+'">';
}
function mobilizationHtml(state,factor){
 const rows=mobilizationRows(state.base);
 return kinds.filter(k=>k[1]===factor).map(([kind,,category,section])=>{
  const selected=rows.filter(r=>r.kind===kind);
  return '<h4>'+esc(section)+'</h4>'+(!selected.length?'<p class="sim-muted">No se realizan estos levantamientos en la evaluación original.</p>':
   '<div class="mob-table-wrap sim-mob-wrap"><table class="mob-table sim-mob-table"><thead><tr><th scope="col">Tarea de movilización</th><th scope="col">Grupo / accesos diarios</th><th scope="col">Total por paciente</th><th scope="col">Manual original</th><th scope="col">Con ayudas original</th><th scope="col">Manual simulado</th><th scope="col">Con ayudas simulado</th></tr></thead><tbody>'+
   selected.map(row=>{
    const aided=currentValue(state.edits,row.key,row.aided),manual=Number.isInteger(aided)&&aided>=0&&aided<=row.total?row.total-aided:null;
    return '<tr><th scope="row">'+esc(row.name)+'</th><td>'+row.category+' '+(row.group+1)+' · '+fmt(row.patients)+'</td><td>'+fmt(row.total)+'</td><td>'+fmt(row.manual)+'</td><td>'+fmt(row.aided)+'</td><td><strong data-sim-manual="'+row.key+'">'+fmt(manual)+'</strong></td><td>'+numberInput(row.key,aided,description(row)+' — con ayudas simulado','step="1" max="'+row.total+'"')+'</td></tr>';
   }).join('')+'</tbody></table></div>');
 }).join('');
}
function choice(key,label,value,original,extra=''){
 return '<div '+extra+'><strong>'+esc(label)+'</strong><div class="choice-row">'+[true,false].map(v=>'<label class="choice"><input type="radio" name="amb-choice-sim-'+esc(key)+'" data-sim-bool="'+esc(key)+'" value="'+String(v)+'" '+(value===v?'checked':'')+'> '+(v?'Sí':'No')+'</label>').join('')+'</div><small>Original: '+esc(labelValue(original))+'</small></div>';
}
function registryHtml(state,factor){
 const rows=registryRows(state.base),data=state.base['ambulatory'+factor]||{};
 return Object.keys(window['MAPOAmbulatory'+factor].criteria()).map(kind=>{
  const subset=rows.filter(row=>row.kind===kind);
  return '<h4>'+esc(registryNames[kind])+'</h4>'+(!subset.length?'<p class="sim-muted">'+(data[kind+'Absent']===true?'Ausencia confirmada en la evaluación original.':'Sin tipos registrados; complete primero la evaluación original.')+'</p>':
   subset.map(row=>'<div class="registry-card bath-registry-card"><h4>'+esc(row.name)+' — '+fmt(row.units)+' unidades</h4><div class="registry-questions room-question-grid">'+row.flags.map(flag=>choice(flag.key,flag.label,currentValue(state.edits,flag.key,flag.value),flag.value)).join('')+'</div></div>').join(''));
 }).join('');
}
function formationHtml(state){
 const draft=formationDraft(state.base,state.edits);
 return '<div class="registry-card bath-registry-card"><div class="registry-questions room-question-grid amb-formation-questions">'+formationFields().map(([key,label,type,visible])=>{
  const orig=state.base.ambulatoryFF?.[key],value=currentValue(state.edits,'ff:'+key,orig);
  const attr='data-sim-ff-field="'+key+'"'+(visible&&!visible(draft)?' hidden':'');
  if(type==='bool')return choice('ff:'+key,label,value,orig,attr);
  return '<div '+attr+'><label><strong>'+esc(label)+'</strong>'+numberInput('ff:'+key,value,label,type==='integer'?'step="1"':'step="any"')+'</label><small>Original: '+esc(labelValue(orig))+'</small></div>';
 }).join('')+'</div></div>';
}
function updateFormationVisibility(host,state){
 const draft=formationDraft(state.base,state.edits);
 for(const [key,,,visible] of formationFields()){
  const el=host.querySelector('[data-sim-ff-field="'+key+'"]');
  if(el)el.hidden=!!visible&&!visible(draft);
 }
}
function compare(host,state){
 const summary=host.querySelector('#simComparison');
 try{summary.innerHTML=summaryHtml(evaluate(state.base,state.edits));}
 catch(e){summary.innerHTML='<div class="error" role="alert">'+esc(e.message)+'</div><p>Corrija los datos del escenario para calcular la comparación. La evaluación original no ha cambiado.</p>';}
}
function render(){
 const panel=$('mapoSimulation'),state=active;
 let host=panel.querySelector('#simContent');
 if(!host){host=document.createElement('div');host.id='simContent';panel.append(host);}
 host.innerHTML='<div class="section-heading"><div><h2>Simulación de mejoras MAPO'+(state.label?' — '+esc(state.label):'')+'</h2><p>Compare la evaluación original con un escenario de intervención. Los cambios son hipótesis; no modifican la evaluación ni acreditan medidas implantadas. El escenario se conserva durante esta sesión, no en el JSON del estudio.</p></div><button type="button" class="secondary" id="closeMapoSimulation">Volver a resultados</button></div>'+
 (state.resetByChange?'<p class="schedule-preview">Los datos de la evaluación han cambiado. Se ha iniciado un escenario nuevo con los datos actuales.</p>':'')+
 '<div id="simComparison" aria-live="polite"></div>'+
 '<p>Redistribuya las operaciones manuales y con ayudas por tarea y grupo. El número de accesos y el total de operaciones (ST, SP y STP) se mantienen. El uso de ayudas debe ser viable para los pacientes y equipos previstos.</p>'+
 factorSection('FST',mobilizationHtml(state,'FST'))+factorSection('FSP',mobilizationHtml(state,'FSP'))+
 '<section class="simulation-factor"><div class="simulation-factor-head"><h3>Organización y frecuencia de movilización</h3></div><p>Op original: <strong>'+fmt(state.base.op)+'</strong>. Si se modifica Op, se recalcula F; no cambia el nivel de exposición por sí solo. Op simulado es una hipótesis de presencia efectiva, no el número de personas de la plantilla.</p><div class="grid"><label>Op simulado'+numberInput('op',state.edits.op,'Op simulado','step="any" placeholder="Mantener Op original"')+'</label></div></section>'+
 '<p>FB, FA y FF orientan las medidas preventivas; no modifican por sí mismos el nivel de exposición. Se simulan las características de los tipos y unidades ya registrados.</p>'+
 factorSection('FB',registryHtml(state,'FB'))+factorSection('FA',registryHtml(state,'FA'))+factorSection('FF',formationHtml(state))+
 '<div class="actions"><button type="button" id="recalcMapoSimulation">Recalcular simulación</button><button type="button" id="resetMapoSimulation" class="secondary">Restablecer valores originales</button><button type="button" id="simToPlan" class="secondary">Seleccionar mejoras para planificación preventiva</button></div>';
 state.resetByChange=false;
 const pending=()=>{host.querySelector('#simComparison').innerHTML='<p class="schedule-preview">Escenario modificado. Seleccione «Recalcular simulación» para actualizar los resultados.</p>';};
 const mob=new Map(mobilizationRows(state.base).map(row=>[row.key,row]));
 host.querySelectorAll('[data-sim-number]').forEach(input=>input.addEventListener('input',()=>{
  const key=input.dataset.simNumber;
  const value=input.value===''?null:Number(input.value);
  if(key==='op'&&value===null&&!input.validity?.badInput)delete state.edits.op;
  else state.edits[key]=value;
  if(mob.has(key)){
   const row=mob.get(key),manual=Number.isInteger(value)&&value>=0&&value<=row.total?row.total-value:null;
   host.querySelector('[data-sim-manual="'+key+'"]').textContent=fmt(manual);
  }
  pending();
 }));
 host.querySelectorAll('[data-sim-bool]').forEach(input=>input.addEventListener('change',()=>{
  if(!input.checked)return;
  state.edits[input.dataset.simBool]=input.value==='true';updateFormationVisibility(host,state);pending();
 }));
 host.querySelector('#closeMapoSimulation').onclick=close;
 host.querySelector('#recalcMapoSimulation').onclick=()=>{compare(host,state);host.querySelector('#simComparison').scrollIntoView?.({block:'start'});};
 host.querySelector('#resetMapoSimulation').onclick=()=>{state.edits={};render();};
 host.querySelector('#simToPlan').onclick=()=>{
  try{evaluate(state.base,state.edits);}
  catch(e){compare(host,state);host.querySelector('#simComparison').scrollIntoView?.({block:'start'});return;}
  return window.MAPOResultScreens?.showPlanning?.();
 };
 compare(host,state);
}
function open(){
 const ctx=context();
 window.MAPOAmbulatoryExposure.calculate(ctx.form); // Rechazar un original incompleto.
 if(!$('mapoSimulation'))return false;
 active=loadSession();render();return true;
}
function close(){return window.MAPOResultScreens?.showResult?.();}
// Las entradas se capturan inmediatamente, no hay que copiar campos al estudio.
function capture(){return currentEvaluation();}
window.MAPOSimulation=Object.freeze({evaluate,mobilizationRows,registryRows,open,close,capture,getReportResult:reportResult,getProposedChanges:proposedChanges,getImprovedFactors:improvedFactors});
})();
