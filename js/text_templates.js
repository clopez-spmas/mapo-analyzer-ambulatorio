/* Motor descriptivo independiente del cálculo MAPO. */
(function(){
'use strict';
const known=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))&&Number(v)>=0;
const sum=(a)=>a.length&&a.every(known)?a.reduce((s,v)=>s+Number(v),0):null;
// Los tipos añadidos sin ningún dato son filas de reserva, no registros incompletos.
const roomRecords=f=>(f.roomTypes||[]).filter(row=>!Object.values(row||{}).every(v=>v==null||typeof v==='string'&&v.trim()===''));
const roomCount=f=>sum(roomRecords(f).map(row=>row.units));
const list=(a,k,n)=>Array.isArray(a)&&a.length&&a.every(x=>known(x[n])&&(Number(x[n])===0||String(x[k]||'').trim()))?a.filter(x=>Number(x[n])>0).map(x=>x[n]+' × '+x[k]).join('; ')||'Ninguno registrado':null;
const labels={sabana:'Sábana deslizante',tabla:'Tabla deslizante',cinturon:'Cinturón ergonómico',rollbord:'ROLLBORD',gruaActiva:'Grúa de bipedestación'};
// Los registros de ambiente/equipos usan true para deficiencia; sillas usan false.
function deficiencies(rows,name,count,criteria,bad=true){
 if(!Array.isArray(rows)||!rows.length||!rows.every(x=>known(x[count])))return null;
 const active=rows.filter(x=>Number(x[count])>0);
 if(!active.length)return 'Ninguna unidad registrada';
 if(!active.every(x=>String(x[name]||'').trim()&&criteria.every(([k])=>typeof x[k]==='boolean')))return null;
 return active.map(x=>{const problems=criteria.filter(([k])=>x[k]===bad).map(([,label])=>label);return x[name]+' ('+x[count]+'): '+(problems.length?problems.join('; '):'Sin deficiencias en los criterios registrados');}).join('\n');
}
// Cada registro corresponde a una unidad. No se convierte un total del centro en dotaciones ficticias.
function workerStudyCounts(forms){
 const integer=v=>known(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
 const category=key=>{const values=forms.map(f=>integer(key==='otrosTrabajadoresMMP'&&(f[key]==null||f[key]==='')?0:f[key]));return values.length&&values.every(v=>v!==null)&&Number.isSafeInteger(values.reduce((a,b)=>a+b,0))?values.reduce((a,b)=>a+b,0):null;};
 const enfermeria=category('auxEnfermeria'),geriatria=category('auxGeriatria'),otros=category('otrosTrabajadoresMMP');
 const total=[enfermeria,geriatria,otros].every(v=>v!==null)&&Number.isSafeInteger(enfermeria+geriatria+otros)?enfermeria+geriatria+otros:null;
 return {enfermeria,geriatria,otros,total};
}
function values(f,forms=[f]){
const d=f.informeDescriptivo||{},org=f.organizacionAmbulatoria||{},minor=d.ayudasMenores||{};
const minors=[...Object.entries(labels).map(([k,t])=>({tipo:t,numero:minor[k]?.presencia===false?0:minor[k]?.presencia===true?minor[k]?.numero:null})),...(d.ayudasMenoresAdicionales||[]).map(x=>({tipo:x.descripcion,numero:x.presencia===false?0:x.presencia===true?x.numero:null}))];
const wc=f.wheelchairs,types=[...(window.WHEELCHAIR_PREDEFINED||[]),...(window.WHEELCHAIR_COMMON||[]),...(wc?.custom||[])];const chairs=wc?.entries?Object.entries(wc.entries).map(([id,e])=>({tipo:types.find(t=>t.id===id)?.name||types.find(t=>t.id===id)?.label||id,numero:e.count,brakes:e.brakes,arms:e.arms,back:e.back,width:e.width,footrests:e.footrests,maintenance:e.maintenance})):null;
const entries=Object.values(f.mobilizations?.entries||{}),categories=[['LTA','aidedTotal'],['LTM','manualTotal'],['LPA','aidedPartial'],['LPM','manualPartial']];
const routines=entries.length&&entries.every(e=>categories.every(([,k])=>Array.isArray(e[k])&&e[k].length===3&&e[k].every(known)))?['Mañana','Tarde','Noche'].map((label,i)=>label+': '+categories.map(([l,k])=>l+' '+sum(entries.map(e=>e[k][i]))).join(', ')).join('\n'):null;
const schedule=f.workerSchedule, shifts=['morning','afternoon','night'], shiftNames=['Mañana','Tarde','Noche'];
const horarios=schedule?.shifts&&shifts.every(k=>schedule.shifts[k]?.start&&schedule.shifts[k]?.end)?shifts.map((k,i)=>shiftNames[i]+': '+schedule.shifts[k].start+'–'+schedule.shifts[k].end).join('; '):null;
const presence=f.presenceByShift;
const dotacion=presence&&shifts.every(k=>known(presence[k]))?shifts.map((k,i)=>shiftNames[i]+': '+presence[k]).join('; '):null;
const numeric=v=>known(v)?Number(v):null;
const accesos=numeric(f.accesosDiariosTotales),nc=numeric(f.nc),pc=numeric(f.pc);
const na=nc!==null&&pc!==null&&(accesos===null||nc+pc<=accesos+1e-9)?Number((nc+pc).toFixed(10)):null;
const autonomos=accesos!==null&&na!==null?Number(Math.max(0,accesos-na).toFixed(10)):null;
const profileItems=window.MAPOPatientProfiles?.reportItems(f)||[];
const count=v=>known(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
const category=(key,old)=>count(f[key]==null||f[key]===''?org[old]:f[key]);
const enfermeria=category('auxEnfermeria','enfermeria'),geriatria=category('auxGeriatria','auxiliares'),otros=category('otrosTrabajadoresMMP','celadores'),limitacion=category('personalLimitacionMMP','limitacionesMMP');
const workersTotal=[enfermeria,geriatria,otros].every(v=>v!==null)?enfermeria+geriatria+otros:null;
const studyWorkers=workerStudyCounts(forms);
// Los horarios tienen filas de reserva vacías. Sumar personas, sin ponderar horas ni días.
function schedulePeople(rows){
 if(!Array.isArray(rows))return null;
 let total=0;
 for(const r of rows){
  if(!r||typeof r!=='object')return null;
  const empty=r.people==null||r.people==='';
  if(empty&&!r.start&&!r.end&&!String(r.label||'').trim())continue;
  const n=count(r.people);
  if(n===null)return null;
  total+=n;
 }
 return Number.isSafeInteger(total)?total:null;
}
const personalCompleto=schedulePeople(schedule?.full),personalParcial=schedulePeople(schedule?.partial);
// Detallar cada horario sin confundir dotaciones de filas con plantilla distinta ni con Op.
function scheduleDetails(rows){
 if(!Array.isArray(rows))return null;
 const active=rows.filter(r=>r&&(r.start||r.end||r.people!=null&&r.people!==''||String(r.label||'').trim()));
 if(!active.length)return 'Sin horarios registrados';
 if(!active.every(r=>count(r.people)!==null&&(Number(r.people)===0||(/^([01]\d|2[0-3]):[0-5]\d$/.test(r.start||'')&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.end||'')&&r.start!==r.end))))return null;
 const registered=active.filter(r=>Number(r.people)>0);
 return registered.length?registered.map(r=>r.start+'–'+r.end+': '+Number(r.people)+' persona(s)'+(Array.isArray(r.daysWorked?.selected)&&r.daysWorked.selected.length?' ('+(r.daysWorked.type==='longshort'?'Semana larga/semana corta':r.daysWorked.selected.join(', '))+')':'')).join('; '):'Sin dotación registrada';
}
const hygiene=f.ayudasHigiene||{},hygieneLabels={camillaDucha:'Camilla para la ducha',baneraErgonomica:'Bañera ergonómica',duchaErgonomica:'Ducha ergonómica',elevadorBanera:'Elevador para bañera fija'};
const hygieneItems=[...Object.entries(hygieneLabels).map(([k,t])=>({tipo:t,numero:hygiene[k]?.presencia===false?0:hygiene[k]?.presencia===true?hygiene[k]?.numero:null})),...(f.ayudasHigieneAdicionales||[]).map(x=>({tipo:x.descripcion,numero:x.presencia===false?0:x.presencia===true?x.numero:null}))];
const bool=v=>v===true||/^(sí|si|yes)$/i.test(String(v))?true:v===false||/^no$/i.test(String(v))?false:null;
const answer=v=>bool(v)===null?null:bool(v)?'Sí':'No';
const rooms=roomRecords(f);
const roomExtras=rooms.map(x=>({...x,...Object.fromEntries(['observations','bedHeight','sideRails','doorWidth','noWheels'].map(k=>[k,bool(x[k])]))}));
const beds=f.camasRegulablesInforme;
const bedDetails=Array.isArray(beds)&&beds.length&&beds.every(x=>known(x.numero)&&(Number(x.numero)===0||String(x.descripcion||'').trim()))?beds.filter(x=>Number(x.numero)>0).map(x=>x.descripcion+' ('+x.numero+'): '+[['electrica','Regulación eléctrica'],['pedal','Accionamiento mediante pedal'],['manual','Regulación manual']].map(([k,l])=>l+': '+(answer(x[k])??'Sin registrar')).concat('Nodos: '+(known(x.nodos)?x.nodos:'Sin registrar')).join('; ')).join('\n')||'Ninguna unidad registrada':null;
return {
servicio:String(f.unidad||'').trim()||null,
servicios:forms.map(x=>String(x.unidad||'').trim()).filter(Boolean).join('; ')||null,
horario_consultas:String(org.horarioConsultas??'').trim()||null,
dias_utilizacion:count(org.diasUtilizacion)!==null&&Number(org.diasUtilizacion)<=7?Number(org.diasUtilizacion):null,
accesos_diarios:accesos,
personal_enfermeria:enfermeria,
personal_auxiliar:geriatria,
personal_celadores:otros,
detalle_horarios_completos:scheduleDetails(schedule?.full),
detalle_horarios_parciales:scheduleDetails(schedule?.partial),
perfil_pacientes:profileItems.length?profileItems.map(item=>String(item).trim().replace(/\.+$/,'')).join('; '):'Sin perfiles adicionales registrados',
auxiliares_enfermeria:enfermeria,
auxiliares_geriatria:geriatria,
otros_trabajadores_mmp:otros,
trabajadores_movilizacion:workersTotal,
auxiliares_enfermeria_estudio:studyWorkers.enfermeria,
auxiliares_geriatria_estudio:studyWorkers.geriatria,
otros_trabajadores_mmp_estudio:studyWorkers.otros,
trabajadores_movilizacion_estudio:studyWorkers.total,
personal_jornada_completa:personalCompleto,
personal_jornada_parcial:personalParcial,
trabajadores_limitacion:limitacion,
caracteristicas_camas_regulables:bedDetails,
deficiencias_habitaciones_complementarias:deficiencies(roomExtras,'description','units',[['observations','Obstáculos fijos'],['bedHeight','Altura de cama fija'],['sideRails','Barras laterales inadecuadas'],['doorWidth','Puerta inferior a 85 cm'],['noWheels','Cama sin ruedas']]),
entrenamiento_equipos:answer(f.ff_entrenamiento_equipos),
material_informativo:answer(f.ff_material_informativo),
curso_adecuado:answer(f.ff_curso),
cobertura_formacion:known(f.ff_cobertura)&&Number(f.ff_cobertura)<=100?Number(f.ff_cobertura):null,
formacion_menos_dos_anos:answer(f.ff_antiguedad),
verificacion_eficacia:answer(f.ff_eficacia),
criterio_informacion_ff:answer(f.ff_informacion),
deficiencias_habitaciones:deficiencies(rooms,'description','units',[['between','Espacio cama-cama/cama-pared inferior a 90 cm'],['foot','Espacio libre a los pies de cama inferior a 120 cm'],['bedSection','Levantamiento manual de una sección de la cama'],['underbed','Espacio cama-suelo inferior a 15 cm'],['chairHeight','Altura del asiento del sillón inferior a 50 cm']]),
deficiencias_banos_higiene:deficiencies(f.bathTypes,'description','units',[['space','Espacio insuficiente para ayudas'],['door','Puerta inferior a 85 cm'],['obstacles','Obstáculos fijos']]),
deficiencias_banos_wc:deficiencies(f.wcTypes,'description','units',[['space','Espacio insuficiente para silla de ruedas'],['height','Altura del WC inadecuada'],['bar','Barra lateral ausente o inadecuada'],['door','Puerta inferior a 85 cm'],['lateral','Espacio lateral inferior a 80 cm']]),
deficiencias_ayudas_mayores:deficiencies(d.equiposAyudaDetalle,'tipo','numero',[['requisitos','Carencia de requisitos preliminares'],['paciente','Carencia de adaptabilidad al paciente'],['ambiente','Carencia de adaptabilidad al ambiente'],['mantenimiento','Carencia de mantenimiento']]),
deficiencias_sillas_ruedas:deficiencies(chairs,'tipo','numero',[['brakes','Frenos inadecuados'],['arms','Reposabrazos inadecuados'],['back','Respaldo inadecuado'],['width','Anchura inadecuada']],false),
deficiencias_sillas_complementarias:deficiencies(chairs,'tipo','numero',[['footrests','Reposapiés inadecuados'],['maintenance','Mantenimiento inadecuado']],false),
pacientes_autonomos:autonomos,pacientes_encamados:null,pacientes_no_colaboradores_no_encamados:null,numero_banos_higiene:sum((f.bathTypes||[]).map(x=>x.units)),numero_banos_wc:sum((f.wcTypes||[]).map(x=>x.units)),numero_camas_regulables:sum((f.camasRegulablesInforme||[]).map(x=>x.numero)),listado_ayudas_higiene:list(hygieneItems,'tipo','numero'),numero_sillas_ruedas:chairs?sum(chairs.map(x=>x.numero)):null,meses_desde_formacion:numeric(f.ff_meses_formacion),personas_formadas:numeric(f.ff_personas_formadas),personas_informadas:numeric(f.ff_personas_informadas),unidad:f.unidad||null,horarios_turnos:horarios,dotacion_turnos:dotacion,op:known(f.op)?Number(Number(f.op).toFixed(3)):null,listado_sillas_ruedas:list(chairs,'tipo','numero'),movilizaciones_turnos:routines,empresa:f.empresa||null,centro:f.centroTrabajo||null,direccion:f.direccion||null,unidades:forms.map(x=>x.unidad).filter(Boolean).join('; ')||null,camas_estudio:sum(forms.map(x=>x.camas)),habitaciones_estudio:sum(forms.map(roomCount)),camas:known(f.camas)?f.camas:null,habitaciones:roomCount(f),tipos_habitaciones:list(rooms,'description','units'),banos_higiene:list(f.bathTypes,'description','units'),banos_wc:list(f.wcTypes,'description','units'),camas_regulables:list(f.camasRegulablesInforme,'descripcion','numero'),pacientes:accesos,nc,pc,na,listado_ayudas_mayores:list(d.equiposAyudaDetalle,'tipo','numero'),listado_ayudas_menores:list(minors,'tipo','numero'),horas_formacion:known(f.ff_horas_formacion)?f.ff_horas_formacion:null};
}
// Las líneas marcadas se omiten únicamente si el valor es un cero numérico confirmado.
// Un valor desconocido conserva el texto y su aviso de dato pendiente.
function resolve(t,v){
 const source=String(t||'');
 const conditional=source.includes('[[OMITIR_SI_CERO:')?source.split(/\r?\n/).flatMap(line=>{
  const m=/^\[\[OMITIR_SI_CERO:([a-z_]+)\]\]/.exec(line);
  if(!m)return [line];
  return known(v[m[1]])&&Number(v[m[1]])===0?[]:[line.slice(m[0].length)];
 }).join('\n'):source;
 const pending=[];
 const text=conditional.replace(/\{\{([a-z_]+)\}\}/g,(_,k)=>{if(!Object.hasOwn(v,k)||v[k]==null){pending.push(k);return '[Pendiente: '+k+']';}return typeof v[k]==='number'?v[k].toLocaleString('es-ES',{useGrouping:false,maximumFractionDigits:10}):String(v[k]);});
 return {text,pending};
}
const cache=new Map();
async function load(key,kind){
 if(key==='centro_unico'){
  if(kind==='modelo')return [await load('centro','modelo'),await load('unidad','modelo')].filter(Boolean).join('\n\n');
  const center=splitTemplate(await load('centro','obligatorio')),unit=splitTemplate(await load('unidad','obligatorio'));
  // Para un único servicio, el nombre se muestra en su descripción específica, no como lista del centro.
  const general=[center.before,center.after].filter(Boolean).join('\n').split(/\r?\n/).filter(line=>!line.includes('{{servicios}}')).join('\n').trim();
  const specific=[unit.before,unit.after].filter(Boolean).join('\n');
  return [general,specific,center.mandatory||unit.mandatory?'[[REDACCION_OBLIGATORIA]]':'[[REDACCION_OPCIONAL]]'].filter(Boolean).join('\n\n');
 }
 const path='plantillas_texto/'+key+'/'+kind+'.txt';if(!cache.has(path)){const response=await fetch(path,{cache:'no-cache'});if(!response.ok)throw Error('No se pudo cargar '+path);cache.set(path,(await response.text()).trim());}return cache.get(path);}
function richEditor(area,onSave,variables){
 const wrapper=document.createElement('div'),edit=document.createElement('div');
 edit.contentEditable='true';edit.setAttribute('role','textbox');edit.setAttribute('aria-multiline','true');edit.style.cssText='min-height:180px;border:1px solid #aab8c5;border-radius:6px;padding:12px;white-space:pre-wrap;overflow-wrap:anywhere';
 function clean(html){const doc=new DOMParser().parseFromString(html,'text/html');const allowed=new Set(['B','STRONG','I','EM','P','DIV','BR','UL','OL','LI']);for(const e of [...doc.body.querySelectorAll('*')]){if(!allowed.has(e.tagName)){e.replaceWith(document.createTextNode(e.textContent||''));continue;}for(const a of [...e.attributes])e.removeAttribute(a.name);}return doc.body.innerHTML;}
 function sync(){area.value=edit.innerText;area.dataset.richHtml=clean(edit.innerHTML);onSave();}
 function setText(text,html){if(html)edit.innerHTML=clean(html);else edit.textContent=text||'';}
 edit.addEventListener('input',sync);edit.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));sync();});
 area.hidden=true;wrapper.append(edit);return {wrapper,setText,appendText(text){if(edit.innerText.trim()){edit.append(document.createElement('br'),document.createElement('br'));}edit.append(document.createTextNode(text));sync();}};
}
function fitPhotoCaption(field,reference){
 const fit=()=>{if(!field.isConnected)return;field.style.height='0px';field.style.height=Math.ceil(Math.max(85,reference.getBoundingClientRect().height,field.scrollHeight+2))+'px';};
 field.addEventListener('input',fit);requestAnimationFrame(fit);
 const observer=new ResizeObserver(()=>{if(!field.isConnected){observer.disconnect();return;}fit();});observer.observe(reference);
}
function mountPhotos(host,record,key){
 const photos=Array.isArray(record.fotos)?record.fotos:(record.fotos=[]);
 const panel=document.createElement('section');panel.className='mapo-photo-grid';panel.dataset.photoKind=key;
 const title=document.createElement('h4');title.textContent='Fotografías';
 const rows=document.createElement('div'),status=document.createElement('p');status.setAttribute('role','status');
 const add=document.createElement('button');add.type='button';add.className='secondary mapo-photo-add';
 const descLabel='Texto explicativo de la foto';
 const button=(label,cls='secondary')=>{const el=document.createElement('button');el.type='button';el.className=cls;el.textContent=label;return el;};
 add.textContent='+ Añadir fotografía';
 const cell=()=>{const el=document.createElement('div');el.className='mapo-photo-cell';return el;};
 function dirty(){window.MAPOCloseGuard?.markDirty();}
 async function imageData(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)throw Error('Seleccione una imagen JPEG, PNG o WebP de hasta 25 MB.');
  const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo procesar la imagen.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',0.82);}finally{URL.revokeObjectURL(url);}
 }
 // Igual que en equipos mayores: añadir crea una fila vacía, no abre el selector.
 function addRow(){
  const photo={imagen:'',pie:record.piePendiente||''};photos.push(photo);delete record.piePendiente;dirty();render();return photo;
 }
 function rowInput(photo){return rows.querySelector('[data-photo-index="'+photos.indexOf(photo)+'"] input[type="file"]');}
 async function ingest(files,target){
  if(!files.length)return;
  if(files.length!==1){status.textContent='Seleccione o arrastre una sola fotografía por fila.';return;}
  try{
   const imagen=await imageData(files[0]);if(!panel.isConnected)return;
   if(!target)target=addRow();
   if(!photos.includes(target))return;
   target.imagen=imagen;dirty();render();status.textContent='Fotografía incorporada al estudio.';
  }catch(e){status.textContent=e.message;}
 }
 function bindDrop(zone,target){
  zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('mapo-photo-drag');});
  zone.addEventListener('dragleave',()=>zone.classList.remove('mapo-photo-drag'));
  zone.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();zone.classList.remove('mapo-photo-drag');ingest([...e.dataTransfer.files],target);});
 }
 function captionField(value,aria,placeholder,save){
  const field=document.createElement('textarea');field.className='mapo-photo-caption';field.rows=2;field.placeholder=placeholder;field.setAttribute('aria-label',aria);field.value=value||'';field.addEventListener('input',()=>{save(field.value);dirty();});return field;
 }
 function render(){
  rows.replaceChildren();
  const header=document.createElement('div');header.className='mapo-photo-head';header.innerHTML='<span>Imagen</span><span>'+descLabel+'</span>';rows.append(header);
  if(!photos.length){
   const row=document.createElement('div');row.dataset.photoEmpty='';row.className='mapo-photo-row';
   const left=cell(),right=cell(),drop=button('Seleccionar o arrastrar imagen','secondary mapo-photo-drop');
   drop.dataset.photoImage='';drop.onclick=()=>rowInput(addRow())?.click();bindDrop(drop,null);
   const caption=captionField(record.piePendiente,'Pie de foto pendiente','+ Introducir texto explicativo de la foto',value=>record.piePendiente=value);
   caption.dataset.photoCaption='';left.append(drop);right.append(caption);row.append(left,right);rows.append(row);fitPhotoCaption(caption,drop);
  }
  for(const [i,photo] of photos.entries()){
   const row=document.createElement('div');row.dataset.photoRow='';row.dataset.photoIndex=String(i);row.className='mapo-photo-row';
   const left=cell(),right=cell(),input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;input.setAttribute('aria-label','Imagen de la fotografía '+(i+1));input.onchange=()=>{const files=[...input.files];input.value='';ingest(files,photo);};
   let reference;
   if(photo.imagen){
    const frame=document.createElement('div');frame.dataset.photoImage='';frame.className='mapo-photo-frame';
    const img=document.createElement('img');if(/^data:image\/(jpeg|png|webp);base64,/i.test(photo.imagen))img.src=photo.imagen;img.alt='Fotografía del servicio ambulatorio';frame.append(img);bindDrop(frame,photo);reference=frame;
   }else{
    const drop=button('Seleccionar o arrastrar imagen','secondary mapo-photo-drop');drop.dataset.photoImage='';drop.onclick=()=>input.click();bindDrop(drop,photo);reference=drop;
   }
   const caption=captionField(photo.pie,'Pie de foto','+ Introducir texto explicativo de la foto',value=>photo.pie=value);caption.dataset.photoCaption='';
   const actions=document.createElement('div');actions.className='mapo-photo-actions';
   const imageActions=document.createElement('div');imageActions.className='mapo-photo-image-actions';
   if(photo.imagen){
    const change=button('Cambiar imagen');change.onclick=()=>input.click();
    const removeImage=button('Quitar imagen');removeImage.onclick=()=>{photo.imagen='';dirty();render();};
    imageActions.append(change,removeImage);
   }
   const remove=button('Eliminar fila');remove.onclick=async()=>{if(!await window.MAPODialog?.confirm('¿Eliminar esta fila y su contenido?'))return;const index=photos.indexOf(photo);if(index>=0)photos.splice(index,1);dirty();render();};
   actions.append(imageActions,remove);
   left.append(reference,input);right.append(caption);row.append(left,right,actions);rows.append(row);fitPhotoCaption(caption,reference);
  }
 }
 add.onclick=()=>{addRow();status.textContent='';};
 panel.append(title,rows,add,status);host.append(panel);render();
}
const sectionNames={centro_unico:'Descripción del centro',centro:'Descripción general del centro',unidad:'Descripción específica del servicio ambulatorio',frecuencia:'Frecuencia de movilizaciones',instalaciones:'Instalaciones',equipos:'Ayudas mayores',menores:'Ayudas menores',sillas:'Sillas de ruedas',formacion:'Formación'};
function sectionKeys(forms){return Object.keys(sectionNames).filter(k=>forms.length<=1?!['centro','unidad'].includes(k):k!=='centro_unico');}
const justifiable=new Set(['banos_higiene','banos_wc','camas_regulables','horas_formacion']);
function justifiedValues(vals,record){const out={...vals};for(const [k,v] of Object.entries(record.justificaciones||{}))if(justifiable.has(k)&&Object.hasOwn(out,k)&&out[k]==null&&typeof v==='string'&&v.trim())out[k]='No procede ('+v.trim()+')';return out;}
function splitTemplate(template){
 const source=String(template||''),matches=[...source.matchAll(/\[\[REDACCION_(OBLIGATORIA|OPCIONAL)\]\]/g)];
 if(matches.length>1)throw Error('Solo se admite un marcador de redacción por apartado.');
 const m=matches[0];
 return m?{before:source.slice(0,m.index).trim(),after:source.slice(m.index+m[0].length).trim(),mandatory:m[1]==='OBLIGATORIA'}:{before:source.trim(),after:'',mandatory:false};
}
function recordFor(f,key){
 const d=f.informeDescriptivo||{},r=d.textosModelo||{};
 if(key==='centro_unico'){
  if(r.centro_unico)return r.centro_unico;
  const records=['centro','unidad'].map(k=>recordFor(f,k));
  const htmlText=s=>String(s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).replace(/\r?\n/g,'<br>');
  const active=records.filter(x=>String(x.texto||'').trim()||String(x.html||'').trim());
  const texto=active.map(x=>x.texto||'').filter(Boolean).join('\n\n');
  const html=active.some(x=>x.html)?active.map(x=>'<div>'+(x.html||htmlText(x.texto))+'</div>').join(''):'';
  return {texto,html,revisado:false,justificaciones:Object.assign({},...records.map(x=>x.justificaciones||{}))};
 }
 const legacy=d[key==='unidad'?'organizacion':key];return r[key]||(key==='unidad'?r.organizacion:null)||{texto:typeof legacy==='string'?legacy:'',revisado:false};
}
function signature(required,record,vals){return JSON.stringify([required,resolve(record.texto||'',vals),record.html||'',(record.fotos||[]).filter(photo=>photo?.imagen||String(photo?.pie||'').trim()),record.justificaciones||{}]);}
async function validate(forms){
 const errors=[],warnings=[];
 for(let i=0;i<forms.length;i++){
  const f=forms[i],vals=values(f,forms);
  for(const key of sectionKeys(forms)){
   if(key==='centro'&&i!==0)continue;
   const record=recordFor(f,key),where=(['centro','centro_unico'].includes(key)?'Centro':f.unidad||'Servicio '+(i+1))+' / '+sectionNames[key];
   const effective=justifiedValues(vals,record),template=await load(key,'obligatorio'),parts=splitTemplate(template),required=resolve(template,effective),optional=resolve(record.texto||'',effective);
   if(parts.mandatory&&!String(record.texto||'').trim())errors.push({unit:i,key,message:where+': debe redactar el texto obligatorio.'});
   if(/\bxxx\b/i.test(String(record.texto||'')))errors.push({unit:i,key,message:where+': sustituya los marcadores XXX por datos reales.'});
   for(const k of new Set([...required.pending,...optional.pending]))errors.push({unit:i,key,variable:k,message:where+': '+k+' pendiente.'});
   if((record.texto||record.html||(record.fotos||[]).some(photo=>photo?.imagen||String(photo?.pie||'').trim()))&&(!record.revisado||record.firma!==signature(required,record,effective)))warnings.push({unit:i,key,message:where+': contenido sin revisar o modificado desde la revisión.'});
  }
 }
 return {errors,warnings};
}
function mount(host,key,f,legacyKey){
 const mr=window.MAPOMultiRoom?.state;
 if((mr?.rooms?.length||1)<=1&&['centro','unidad','centro_unico'].includes(key)){
  key='centro_unico';
  const existing=host.querySelector('[data-text-template="centro_unico"]');
  if(existing)return existing;
  host.querySelectorAll('[data-text-template="centro"],[data-text-template="unidad"]').forEach(el=>el.remove());
 }
 const owner=key==='centro'&&mr?.rooms?.length&&mr.active!==0?(mr.rooms[0].formData||(mr.rooms[0].formData={})):f;
 const d=owner.informeDescriptivo||(owner.informeDescriptivo={}),records=d.textosModelo||(d.textosModelo={});
 const record=records[key]||(records[key]={...recordFor(owner,key)});record.texto=String(record.texto||'');
 const section=document.createElement('section');section.dataset.textTemplate=key;section.className='registry-card';section.style.marginTop='16px';
 const title=document.createElement('h3');title.textContent=sectionNames[key]||'Descripción complementaria';
 if(key==='unidad'&&f.unidad)title.textContent+=': '+f.unidad;
 if(key==='centro_unico')title.hidden=true;
 const makeFixed=()=>{const el=document.createElement('div');el.style.cssText='white-space:pre-wrap;background:#f1f5fa;padding:12px;border-radius:6px;margin:8px 0';return el;};
 const before=makeFixed(),after=makeFixed();before.textContent='Cargando texto protegido…';after.hidden=true;
 const area=document.createElement('textarea');area.rows=10;area.style.width='100%';area.value=record.texto;
 const editorLabel=document.createElement('h4');editorLabel.textContent='Redacción complementaria del técnico';
 const modelPanel=document.createElement('div');modelPanel.hidden=true;modelPanel.style.margin='10px 0';const modelBody=document.createElement('div');modelBody.hidden=true;modelBody.style.display='none';
 const summary=document.createElement('button');summary.type='button';summary.className='secondary';summary.textContent='Mostrar texto modelo';summary.setAttribute('aria-expanded','false');summary.onclick=()=>{const show=modelBody.hidden;modelBody.hidden=!show;modelBody.style.display=show?'block':'none';summary.textContent=show?'Ocultar texto modelo':'Mostrar texto modelo';summary.setAttribute('aria-expanded',String(show));};
 const modelView=document.createElement('div');modelView.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;padding:12px;border:1px solid #ccd5df;border-radius:6px;margin:8px 0;user-select:text';
 const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='Añadir texto modelo completo';
 const modelHelp=document.createElement('button');modelHelp.type='button';modelHelp.className='help-trigger';modelHelp.textContent='?';modelHelp.setAttribute('aria-label','Ayuda sobre el texto modelo');modelHelp.setAttribute('aria-expanded','false');
 const modelHelpBox=document.createElement('div');modelHelpBox.className='help-popover';modelHelpBox.hidden=true;modelHelpBox.id='help_modelo_'+key;modelHelp.dataset.help='modelo_'+key;modelHelp.setAttribute('aria-controls',modelHelpBox.id);modelHelpBox.textContent="Seleccione y copie un fragmento o añada el ejemplo completo. Sustituya los marcadores XXX y adapte cada afirmación a los datos observados del servicio ambulatorio. Los modelos son orientativos, no datos del estudio.";
 modelHelp.onclick=()=>{modelHelpBox.hidden=!modelHelpBox.hidden;modelHelp.setAttribute('aria-expanded',String(!modelHelpBox.hidden));};
 const modelHeader=document.createElement('div');modelHeader.hidden=true;modelHeader.style.display='none';
 modelHeader.style.cssText='display:none;margin:10px 0';const controls=document.createElement('div');controls.className='step-title-row';controls.append(summary,modelHelp,modelHelpBox);modelHeader.append(controls,modelPanel);

 const copyButton=document.createElement('button');copyButton.type='button';copyButton.className='secondary';copyButton.textContent='Copiar texto modelo';copyButton.style.marginRight='8px';
 copyButton.onclick=async()=>{try{await navigator.clipboard.writeText(modelView.textContent);copyButton.textContent='Texto copiado';setTimeout(()=>{copyButton.textContent='Copiar texto modelo';},2000);}catch(e){const range=document.createRange();range.selectNodeContents(modelView);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);copyButton.textContent='Texto seleccionado: pulse Ctrl+C o Cmd+C';}};
 modelBody.append(modelView,copyButton,button);modelPanel.append(modelBody);
 const status=document.createElement('p');status.setAttribute('role','status');
 const check=document.createElement('input');check.type='checkbox';check.checked=!!record.revisado;
 const label=document.createElement('label');label.className='mapo-text-reviewed';const reviewText=document.createElement('span');reviewText.textContent='Marcar texto como revisado';label.append(check,reviewText);
 function save(){record.texto=area.value;record.html=area.dataset.richHtml||'';record.revisado=false;check.checked=false;if(legacyKey)d[legacyKey]=area.value;window.MAPOCloseGuard?.markDirty();}
 function currentForms(){return (window.MAPOMultiRoom?.state?.rooms||[]).map((r,i)=>i===window.MAPOMultiRoom.state.active?f:r.formData||{});}
 function currentValues(){const forms=currentForms();return values(key==='centro'?(forms[0]||owner):f,forms.length?forms:[f]);}
 const rich=richEditor(area,save,currentValues());rich.setText(record.texto,record.html);area.dataset.richHtml=record.html||'';
 area.addEventListener('input',save);check.addEventListener('change',()=>{refresh();record.revisado=check.checked;window.MAPOCloseGuard?.markDirty();});
 let model='';button.onclick=()=>{if(model.trim()){rich.appendText(model);status.textContent='Modelo añadido. Revise y adapte el contenido antes de marcarlo como revisado.';refresh();}};
 const reasons=document.createElement('div');
 const generated=document.createElement('details');generated.open=false;const generatedTitle=document.createElement('summary');generatedTitle.textContent='Consultar texto automático del informe (datos del estudio). Este texto se incorporará al informe de forma automática';generated.append(generatedTitle,before,after);if(key==='centro'){
 const titleRow=document.createElement('div');titleRow.className='step-title-row';
 const help=document.createElement('button');help.type='button';help.className='help-trigger';help.textContent='?';help.setAttribute('aria-label','Ayuda sobre la descripción general del centro');help.setAttribute('aria-expanded','false');
 const helpBox=document.createElement('div');helpBox.className='help-popover';helpBox.hidden=true;helpBox.style.display='none';helpBox.textContent='Este texto general del centro se comparte entre los servicios ambulatorios evaluados y se incluye una sola vez en el informe.';
 help.onclick=()=>{helpBox.hidden=!helpBox.hidden;helpBox.style.display=helpBox.hidden?'none':'block';help.setAttribute('aria-expanded',String(!helpBox.hidden));};
 titleRow.append(title,help,helpBox);section.append(titleRow);
 }else if(key==='unidad'||(key!=='centro_unico'&&!host.querySelector(':scope > .step-title-row > h3')))section.append(title);
  section.append(editorLabel,modelHeader,area,rich.wrapper,reasons,label,status);host.append(section);
 if(['instalaciones','menores','sillas'].includes(key))mountPhotos(section,record,key);
 let mandatoryTemplate=null;
 function refresh(){
  if(mandatoryTemplate===null)return;
  const t=mandatoryTemplate,parts=splitTemplate(t),raw=currentValues(),effective=justifiedValues(raw,record),result=resolve(t,effective),left=resolve(parts.before,effective),right=resolve(parts.after,effective);
  // Montar el desplegable exclusivamente cuando existe texto automático real.
  if(left.text.trim()||right.text.trim()){if(!generated.isConnected)section.insertBefore(generated,editorLabel);}else generated.remove();
  editorLabel.textContent=parts.mandatory?'Complete este apartado. El texto introducido se incorporará automáticamente al informe Word.':'Redacción complementaria del técnico (opcional)';
  before.hidden=!left.text.trim();before.textContent=left.text;before.style.background=left.pending.length?'#fff3d6':'#f1f5fa';
  after.hidden=!right.text.trim();after.textContent=right.text;after.style.background=right.pending.length?'#fff3d6':'#f1f5fa';
  const candidates=[...new Set([...resolve(t,raw).pending,...resolve(record.texto||'',raw).pending])].filter(k=>justifiable.has(k)),fingerprint=candidates.join('|');
  if(reasons.dataset.keys!==fingerprint){reasons.dataset.keys=fingerprint;reasons.replaceChildren();for(const k of candidates){const row=document.createElement('label');row.textContent='Justificación de no aplicación: '+k;const input=document.createElement('textarea');input.rows=2;input.placeholder='Solo si realmente no procede; no utilizar para datos desconocidos.';input.value=record.justificaciones?.[k]||'';input.oninput=()=>{(record.justificaciones||(record.justificaciones={}))[k]=input.value;record.revisado=false;check.checked=false;window.MAPOCloseGuard?.markDirty();refresh();};row.append(input);reasons.append(row);}}
  const sig=signature(result,record,effective);if(record.firma!==sig){record.revisado=false;check.checked=false;}record.firma=sig;
 }
 load(key,'obligatorio').then(t=>{mandatoryTemplate=t;refresh();section.dataset.automaticTextReady='true';}).catch(e=>{status.textContent='No se pudo cargar el texto automático: '+e.message;});
 load(key,'modelo').then(t=>{model=t;modelView.textContent=t;modelPanel.hidden=!t.trim();modelHeader.hidden=!t.trim();modelHeader.style.display=t.trim()?'block':'none';}).catch(e=>{status.textContent=e.message;});
 function refreshConnected(){if(section.isConnected)refresh();else{host.removeEventListener('input',refreshConnected);host.removeEventListener('change',refreshConnected);}}host.addEventListener('input',refreshConnected);host.addEventListener('change',refreshConnected);
 return section;
}
window.MAPOTextTemplates={fitPhotoCaption,workerStudyCounts,sectionKeys,values,resolve,load,mount,richEditor,validate,justifiedValues,splitTemplate,recordFor,sectionNames};
})();