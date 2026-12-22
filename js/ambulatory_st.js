/* MAPO ambulatorio — ficha de levantamientos totales (ST), dos grupos de NC.
   Las frecuencias son operaciones por acceso de un paciente del grupo.
   El cálculo ponderado y la conexión al motor se realizarán en el punto 8.
   Nunca se convierten ni mezclan los registros por turno de hospitalización. */
(function(){
 'use strict';
 const tasks=[
  ['stretcher_exam','De la camilla a la camilla de exploración'],
  ['wheelchair_exam','De la silla de ruedas a la camilla de exploración'],
  ['bed_exam','De la cama a la camilla de exploración'],
  ['exam_stretcher','De la camilla de exploración a la camilla'],
  ['exam_wheelchair','De la camilla de exploración a la silla de ruedas'],
  ['exam_bed','De la camilla de exploración a la cama']
 ];
 const columns=['Grupo 1 — manual (A)','Grupo 1 — con ayudas (B)','Grupo 2 — manual (C)','Grupo 2 — con ayudas (D)'];
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const zeros=()=>[0,0,0,0];
 const known=v=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=0;
 const num=v=>v===''?'':Number(v);
 const fmt=v=>Number(v).toLocaleString('es-ES',{maximumFractionDigits:10});
 function data(form=formData){
  form.ambulatoryMobilizations??={};
  if(!form.ambulatoryMobilizations.ST){
   form.ambulatoryMobilizations.ST={groups:[known(form.nc)?Number(form.nc):'',0],tasks:{},custom:[]};
  }
  return form.ambulatoryMobilizations.ST;
 }
 function hasLegacyST(form){
  return Object.values(form.mobilizations?.entries||{}).some(e=>['manualTotal','aidedTotal'].some(k=>Array.isArray(e[k])?e[k].some(v=>Number(v)>0):Number(e[k])>0))||
   Object.values(form.tasks||{}).some(t=>Object.values(t||{}).some(r=>Number(r?.tm)>0||Number(r?.ta)>0))||
   (form.customTasks||[]).some(t=>Number(t.tm)>0||Number(t.ta)>0);
 }
 function groupStatus(d,nc){
  if(!known(nc))return {ok:false,text:'Pendiente: indique el promedio diario de NC en la pantalla Pacientes.'};
  if(!d.groups.every(known))return {ok:false,text:'Introduzca un promedio no negativo en cada grupo; indique 0 si no existe el segundo.'};
  const sum=d.groups.reduce((s,n)=>s+Number(n),0);
  if(Math.abs(sum-Number(nc))>1e-8)return {ok:false,text:'Grupos NC: '+fmt(sum)+' de '+fmt(nc)+'. Ajuste el reparto para que coincida con NC y no se dupliquen accesos.'};
  return {ok:true,text:'Grupos NC: '+fmt(sum)+' de '+fmt(nc)+'. Reparto completo.'};
 }
 function row(id,name,values,custom=false){
  return '<tr data-st-row="'+esc(id)+'"'+(custom?' data-st-custom="true"':'')+'><th scope="row">'+(custom?'<div class="mob-custom-fields"><input type="text" class="mob-custom-name" data-st-name value="'+esc(name)+'" placeholder="Describa la movilización" aria-label="Nombre de la otra movilización"><button type="button" class="secondary" data-st-remove="'+esc(id)+'">Eliminar</button></div>':esc(name))+'</th>'+columns.map((label,i)=>'<td data-mob-column="'+label+'"><input class="mob-count" type="number" min="0" step="1" data-st-count="'+i+'" value="'+esc(values?.[i]??0)+'" aria-label="'+esc((name||'Otra movilización')+' — '+label)+'"></td>').join('')+'</tr>';
 }
 function capture(form=formData){
  const host=document.getElementById('ambulatoryST');
  if(!host)return form.ambulatoryMobilizations?.ST;
  const d=data(form);
  host.querySelectorAll('[data-st-group]').forEach(i=>{d.groups[Number(i.dataset.stGroup)]=num(i.value);});
  host.querySelectorAll('[data-st-row]').forEach(r=>{
   const counts=[...r.querySelectorAll('[data-st-count]')].map(i=>i.value===''?0:Number(i.value));
   if(r.dataset.stCustom==='true'){const e=d.custom.find(x=>x.id===r.dataset.stRow);if(e){e.name=r.querySelector('[data-st-name]').value;e.counts=counts;}}
   else d.tasks[r.dataset.stRow]=counts;
  });
  return d;
 }
 function refresh(){
  const d=capture(),host=document.getElementById('ambulatoryST');if(!host||!d)return;
  const group=groupStatus(d,formData.nc),out=host.querySelector('#stGroupSummary');
  out.textContent=group.text;out.classList.toggle('st-warning',!group.ok);
  const fields=[...host.querySelectorAll('[data-st-count]')],invalid=fields.some(i=>i.value!==''&&!i.validity.valid);
  const unnamed=d.custom.some(x=>!String(x.name||'').trim()&&x.counts.some(n=>n>0));
  const emptyGroup=[0,1].some(g=>Number(d.groups[g])===0&&[...Object.values(d.tasks),...d.custom.map(x=>x.counts)].some(c=>Number(c[g*2])>0||Number(c[g*2+1])>0));
  const warning=host.querySelector('#stTaskWarning');
  warning.textContent=invalid?'Las frecuencias deben ser números enteros no negativos.':unnamed?'Identifique las otras movilizaciones que tengan tareas registradas.':emptyGroup?'Hay tareas asignadas a un grupo con 0 accesos NC. Revise el reparto.':'';
  warning.hidden=!warning.textContent;
 }
 function render(host){
  const d=data(),nc=known(formData.nc)?fmt(formData.nc):'Pendiente';
  host.innerHTML='<div class="step-title-row"><h3>Levantamientos totales (ST) — pacientes NC</h3><button type="button" class="help-trigger" id="stHelpBtn" aria-label="Ayuda sobre levantamientos totales" aria-expanded="false">?</button><div class="help-popover" id="stHelp" hidden><strong>Registro de ST por grupos NC</strong><p>Agrupe los accesos NC que tengan el mismo patrón de movilización. Use un solo grupo si todos realizan las mismas tareas; el segundo permite distinguir otra pauta. Los dos grupos deben sumar el promedio diario NC de Pacientes.</p><p>Indique cuántas veces por acceso se realiza cada transferencia, diferenciando manual y con ayudas. Registre ida y vuelta por separado. Utilice 0 si no se realiza. No cuente la misma operación en las dos columnas.</p><p>El recuento ponderado ST, LTA y el porcentaje con ayudas se incorporarán en el punto 8.</p></div></div>'+
   '<p>Distribuya los accesos NC en dos grupos según su pauta de movilización. Registre las operaciones por paciente y acceso, no por turno.</p>'+
   '<div class="st-nc-groups"><div class="schedule-preview"><strong>NC diarios (Pacientes)</strong><div class="st-nc-value">'+nc+'</div></div>'+[0,1].map(g=>'<label class="st-group-label">Promedio diario NC — grupo '+(g+1)+'<input type="number" min="0" step="any" data-st-group="'+g+'" value="'+esc(d.groups[g])+'" aria-label="Promedio diario NC — grupo '+(g+1)+'"></label>').join('')+'</div>'+
   '<p id="stGroupSummary" class="schedule-preview" role="status"></p>'+
   '<div class="mob-table-wrap st-table-wrap"><table class="mob-table mob-turn-table st-table"><thead><tr><th scope="col">Tarea de movilización</th>'+columns.map(t=>'<th scope="col"><span>'+t.split(' — ')[0]+'</span><span>'+t.split(' — ')[1]+'</span></th>').join('')+'</tr></thead><tbody>'+tasks.map(([id,name])=>row(id,name,d.tasks[id])).join('')+'<tr class="mob-section"><td colspan="5">Otras movilizaciones totales</td></tr>'+d.custom.map(x=>row(x.id,x.name,x.counts,true)).join('')+'</tbody></table></div>'+
   '<div class="actions"><button type="button" id="addSTTask">Añadir otra movilización</button></div><p id="stTaskWarning" class="st-warning" role="status" hidden></p>'+
   '<p class="small">Registro en pruebas: los recuentos ponderados y el cálculo de exposición todavía no están vinculados a esta tabla.</p>'+
   (hasLegacyST(formData)?'<p class="schedule-preview st-warning">Se conservan los levantamientos totales antiguos por turno en el estudio; no se han convertido a grupos NC. Revise y registre el patrón en esta tabla.</p>':'');
  host.querySelector('#stHelpBtn').onclick=()=>{const help=host.querySelector('#stHelp');help.hidden=!help.hidden;host.querySelector('#stHelpBtn').setAttribute('aria-expanded',String(!help.hidden));};
  host.addEventListener('input',refresh);
  host.querySelector('#addSTTask').onclick=()=>{capture();if(d.custom.length>=20){window.MAPODialog.alert('Máximo de 20 movilizaciones adicionales.');return;}let id='st_other_'+Date.now();while(d.custom.some(x=>x.id===id))id+='_';d.custom.push({id,name:'',counts:zeros()});host.removeEventListener('input',refresh);render(host);host.querySelector('[data-st-row="'+id+'"] [data-st-name]')?.focus();};
  host.querySelectorAll('[data-st-remove]').forEach(b=>b.onclick=async()=>{if(!await window.MAPODialog.confirm('¿Eliminar esta movilización total y sus datos?'))return;capture();d.custom=d.custom.filter(x=>x.id!==b.dataset.stRemove);host.removeEventListener('input',refresh);render(host);});
  refresh();
 }
 window.MAPOAmbulatoryST={data,render,capture,groupStatus,hasLegacyST,tasks};
})();
