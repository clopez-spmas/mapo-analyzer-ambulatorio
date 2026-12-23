/* MAPO ambulatorio: levantamientos parciales por grupos PC y NC. */
(function(){
 for(const kind of ['PC','NC']){
 'use strict';
 const tasksPC=[
  ['stretcher_exam','De la camilla a la camilla de exploración'],
  ['wheelchair_exam','De la silla de ruedas a la camilla de exploración'],
  ['bed_exam','De la cama a la camilla de exploración'],
  ['exam_stretcher','De la camilla de exploración a la camilla'],
  ['exam_wheelchair','De la camilla de exploración a la silla de ruedas'],
  ['exam_bed','De la camilla de exploración a la cama']
 ];
 const tasks=kind==='PC'?tasksPC:[['turning','Rotación en la cama y cambio postural'],['trunk','Levantamiento del tronco']];
 const columns=(kind==='PC'?['E','F','G','H']:['X','Z','W','K']).map((l,i)=>kind+' '+(1+Math.floor(i/2))+' — '+(i%2?'con ayudas':'manual')+' ('+l+')');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const zeros=()=>[0,0,0,0];
 const known=v=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=0;
 const num=v=>v===''?'':Number(v);
 const fmt=formatMapoNumber;
 function data(form=formData){
  form.ambulatoryMobilizations??={};
  if(!form.ambulatoryMobilizations['SP'+kind]){
   form.ambulatoryMobilizations['SP'+kind]={groups:[known(form[kind.toLowerCase()])?Number(form[kind.toLowerCase()]):'',0],tasks:{},custom:[]};
  }
  const d=form.ambulatoryMobilizations['SP'+kind];
  d.groups??=['',''];d.tasks??={};d.custom??=[];
  return d;
 }

 function groupStatus(d,nc){
  if(!known(nc))return {ok:false,text:'Pendiente: indique el promedio diario de '+kind+' en la pantalla Pacientes.'};
  if(d.absent===true&&Number(nc)>0)return {ok:true,text:'Ausencia de levantamientos confirmada. No es necesario repartir los accesos.'};
  if(Number(nc)===0&&d.groups.every(v=>v==null||v===''||Number(v)===0))return {ok:true,text:'No hay pacientes '+kind+'. Reparto no aplicable.'};
  if(!d.groups.every(known))return {ok:false,text:'Introduzca un promedio no negativo en '+kind+' 1 y '+kind+' 2; indique 0 si solo existe un grupo.'};
  const sum=d.groups.reduce((s,n)=>s+Number(n),0);
  if(Math.abs(sum-Number(nc))>1e-8)return {ok:false,text:''+kind+' 1 + '+kind+' 2: '+fmt(sum)+' de '+fmt(nc)+'. Ajuste el reparto para que coincida con '+kind+' y no se dupliquen accesos.'};
  return {ok:true,text:''+kind+' 1 + '+kind+' 2: '+fmt(sum)+' de '+fmt(nc)+'. Reparto completo.'};
 }
 function row(id,name,values,custom=false){
  return '<tr data-st-row="'+esc(id)+'"'+(custom?' data-st-custom="true"':'')+'><th scope="row">'+(custom?'<div class="mob-custom-fields"><input type="text" class="mob-custom-name" data-st-name value="'+esc(name)+'" placeholder="Describa la movilización" aria-label="Nombre de la otra movilización"><button type="button" class="secondary" data-st-remove="'+esc(id)+'">Eliminar</button></div>':esc(name))+'</th>'+columns.map((label,i)=>'<td data-mob-column="'+label+'"><input class="mob-count" type="number" min="0" step="1" data-st-count="'+i+'" value="'+esc(Array.isArray(values)?(values[i]??''):0)+'" aria-label="'+esc((name||'Otra movilización')+' — '+label)+'"></td>').join('')+'</tr>';
 }
 function capture(form=formData){
  const host=document.getElementById('ambulatorySP'+kind);
  if(!host)return form.ambulatoryMobilizations?.['SP'+kind];
  const d=data(form);
  host.querySelectorAll('[data-st-group]').forEach(i=>{d.groups[Number(i.dataset.stGroup)]=num(i.value);});
  host.querySelectorAll('[data-st-row]').forEach(r=>{
   const counts=[...r.querySelectorAll('[data-st-count]')].map(i=>i.value===''?null:Number(i.value));
   if(r.dataset.stCustom==='true'){const e=d.custom.find(x=>x.id===r.dataset.stRow);if(e){e.name=r.querySelector('[data-st-name]').value;e.counts=counts;}}
   else d.tasks[r.dataset.stRow]=counts;
  });
  const absent=host.querySelector('[data-st-absent]');
  if(absent)d.absent=absent.checked;
  return d;
 }
 function refresh(){
  const d=capture(),host=document.getElementById('ambulatorySP'+kind);if(!host||!d)return;
  const fields=[...host.querySelectorAll('[data-st-count]')],invalid=fields.some(i=>i.value!==''&&!i.validity.valid);
  const unnamed=d.custom.some(x=>!String(x.name||'').trim()&&x.counts.some(n=>n>0));
  const emptyGroup=[0,1].some(g=>Number(d.groups[g])===0&&[...Object.values(d.tasks),...d.custom.map(x=>x.counts)].some(c=>Number(c[g*2])>0||Number(c[g*2+1])>0));
  const absent=host.querySelector('[data-st-absent]'),absentLabel=host.querySelector('[data-st-absent-label]'),notice=host.querySelector('[data-st-absence-notice]');
  const total=formData[kind.toLowerCase()],positive=[...Object.values(d.tasks),...d.custom.map(x=>x.counts)].some(row=>row.some(n=>n>0));
  const applicable=known(total)&&Number(total)>0;
  absentLabel.hidden=!applicable||positive;absent.disabled=!applicable||positive;
  if(positive||!applicable){absent.checked=false;d.absent=false;}
  notice.textContent=known(total)&&Number(total)===0?'No hay pacientes '+kind+'. Esta ficha no procede.':applicable&&!positive&&!d.absent?'Si no se realizan estos levantamientos, confirme su ausencia.':'';
  notice.hidden=!notice.textContent;
  const group=groupStatus(d,formData[kind.toLowerCase()]),out=host.querySelector('#sp'+kind+'GroupSummary');
  out.textContent=group.text;out.classList.toggle('st-warning',!group.ok);
  const warning=host.querySelector('#sp'+kind+'TaskWarning');
  warning.textContent=!d.absent&&fields.some(i=>i.value===''&&Number(d.groups[Math.floor(Number(i.dataset.stCount)/2)])>0)?'Complete las frecuencias vacías de los grupos con pacientes (0 si no se realiza).':invalid?'Las frecuencias deben ser números enteros no negativos.':unnamed?'Identifique las otras movilizaciones que tengan tareas registradas.':emptyGroup?'Hay tareas asignadas a un grupo con 0 accesos '+kind+'. Revise el reparto.':'';
  warning.hidden=!warning.textContent;
  window.MAPOAmbulatoryCounts?.refresh();
 }
 function render(host){
  const d=data(),nc=known(formData[kind.toLowerCase()])?fmt(formData[kind.toLowerCase()]):'Pendiente';
  host.innerHTML='<div class="step-title-row"><h3>Levantamiento parcial (SP) — pacientes '+kind+'</h3><button type="button" class="help-trigger" id="sp'+kind+'HelpBtn" aria-label="Ayuda sobre levantamientos parciales" aria-expanded="false">?</button><div class="help-popover" id="sp'+kind+'Help" hidden><strong>Registro de SP por grupos '+kind+'</strong><p>Agrupe los accesos '+kind+' que tengan el mismo patrón de movilización. Use '+kind+' 1 si todos realizan las mismas tareas; '+kind+' 2 permite distinguir otra pauta. '+kind+' 1 + '+kind+' 2 debe coincidir con el promedio diario '+kind+' de Pacientes.</p><p>Indique cuántas veces por acceso se realiza cada transferencia, diferenciando manual y con ayudas. Registre ida y vuelta por separado. Utilice 0 si no se realiza. No cuente la misma operación en las dos columnas.</p><p>El recuento diario pondera las frecuencias por los accesos del grupo.</p></div></div>'+
   '<p>Distribuya los accesos diarios entre '+kind+' 1 y '+kind+' 2 según su pauta de movilización. Registre las operaciones por paciente y acceso, no por turno.</p>'+
   '<div class="st-nc-groups"><div class="st-group-label st-nc-total"><span>'+kind+' total (Pacientes)</span><output class="st-nc-value" aria-label="'+kind+' total de Pacientes">'+nc+'</output></div>'+[0,1].map(g=>'<label class="st-group-label">'+kind+' '+(g+1)+'<input type="number" min="0" step="any" data-st-group="'+g+'" value="'+esc(d.groups[g])+'" aria-label="'+kind+' '+(g+1)+'"></label>').join('')+'</div>'+
   '<p id="sp'+kind+'GroupSummary" class="schedule-preview" role="status"></p>'+
   '<div class="mob-table-wrap st-table-wrap"><table class="mob-table mob-turn-table st-table"><thead><tr><th scope="col">Tarea de movilización</th>'+columns.map(t=>'<th scope="col"><span>'+t.split(' — ')[0]+'</span><span>'+t.split(' — ')[1]+'</span></th>').join('')+'</tr></thead><tbody>'+tasks.map(([id,name])=>row(id,name,d.tasks[id])).join('')+'<tr class="mob-section"><td colspan="5">Otras movilizaciones parciales</td></tr>'+d.custom.map(x=>row(x.id,x.name,x.counts,true)).join('')+'</tbody></table></div>'+
   '<label class="choice" data-st-absent-label><input type="checkbox" data-st-absent '+(d.absent===true?'checked':'')+'> No se realizan estos levantamientos</label><p class="schedule-preview" data-st-absence-notice hidden></p>'+'<div class="actions"><button type="button" id="addSP'+kind+'Task">Añadir otra movilización</button></div><p id="sp'+kind+'TaskWarning" class="st-warning" role="status" hidden></p>'+
   ''+
   '';
  host.querySelector('#sp'+kind+'HelpBtn').onclick=()=>{const help=host.querySelector('#sp'+kind+'Help');help.hidden=!help.hidden;host.querySelector('#sp'+kind+'HelpBtn').setAttribute('aria-expanded',String(!help.hidden));};
  host.addEventListener('input',refresh);
  host.querySelector('#addSP'+kind+'Task').onclick=()=>{capture();if(d.custom.length>=20){window.MAPODialog.alert('Máximo de 20 movilizaciones adicionales.');return;}let id='st_other_'+Date.now();while(d.custom.some(x=>x.id===id))id+='_';d.custom.push({id,name:'',counts:zeros()});host.removeEventListener('input',refresh);render(host);host.querySelector('[data-st-row="'+id+'"] [data-st-name]')?.focus();};
  host.querySelectorAll('[data-st-remove]').forEach(b=>b.onclick=async()=>{if(!await window.MAPODialog.confirm('¿Eliminar esta movilización parcial y sus datos?'))return;capture();d.custom=d.custom.filter(x=>x.id!==b.dataset.stRemove);host.removeEventListener('input',refresh);render(host);});
  refresh();
 }
 window['MAPOAmbulatorySP'+kind]={data,render,capture,groupStatus,tasks};
 }
})();
