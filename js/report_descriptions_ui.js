/* Pantallas descriptivas para el futuro informe Word: no intervienen en MAPO. */
(function(){
'use strict';
const prevRender=window.renderStep, prevSave=window.saveStep;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const note='';
const reportHelp={
 organizacion:['Nº de camas','Nº de personas trabajadoras que realizan MMC. Diferenciando entre turnos.','Nº de personas trabajadoras a tiempo parcial. Número de ellos por turno y horario.','Tipología de pacientes: nº medio diario de pacientes no colaboradores y parcialmente colaboradores.'],
 frecuencia:['Rutinas diarias en cada uno de los turnos.'],
 formacion:['¿Existe formación? Sí o No. (Hace cuánto)','Duración de la formación y nº de personas trabajadoras formados.','¿Existe entrenamiento en el uso de equipos? Sí o No.','¿Existe información? Sí o No.','¿Verificación de la formación?'],
 equipos:['Indicar presencia o no de equipos de ayuda y ayudas menores (dar número, marca y modelo). Incluir imágenes en tablas como la siguiente.','Para los equipos de ayuda se describirá su mantenimiento, adaptabilidad al medio, al ambiente y presencia de requisitos preliminares.','Describir tipos de sillas de ruedas existentes y número de sillas por cada tipo. Si se dispone de imágenes igualmente incluirlas en tablas.','Mencionar las características ergonómicas más relevantes.'],
 instalaciones:['Describir los baños para la higiene, baños con WC y habitaciones.','Tipos diferentes y número de cada uno de ellos.','Mencionar las características ergonómicas más relevantes.','Describir el tipo y número de camas regulables en altura existentes.','Si se dispone de imágenes incluirlas en tablas.']
};
function helpMarkup(key){return '<button type="button" class="help-trigger" data-report-help="'+key+'" aria-expanded="false" aria-controls="reportHelpBox">?</button><div class="help-popover" id="reportHelpBox" hidden><strong>Incluir:</strong><ul>'+reportHelp[key].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div>';}
function bindHelp(){const b=document.querySelector('[data-report-help]');if(!b)return;b.addEventListener('click',()=>{const p=$('reportHelpBox');p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden));});}
function ensure(){formData.informeDescriptivo=formData.informeDescriptivo||{};return formData.informeDescriptivo;}
function getStep(){return MAPO_STUDIES[selectedStudy]?.steps?.[currentStep];}
const minorAidTypes=[
 ['sabana','Sábana deslizante'],
 ['tabla','Tabla deslizante'],
 ['cinturon','Cinturón ergonómico'],
 ['rollbord','ROLLBORD u otro similar'],
 ['gruaActiva','Grúa activa o de bipedestación, elevador de banda torácica']
];
function minorRow(id,label,entry,extra=false){
 return '<tr><td style="padding:8px;border:1px solid #ccc">'+(extra?'<input type="text" data-minor-custom-name="'+id+'" value="'+esc(entry.descripcion||'')+'" placeholder="Nombre de la ayuda" aria-label="Nombre de otra ayuda">':esc(label))+'</td><td style="padding:8px;border:1px solid #ccc"><select data-minor-presence="'+id+'" aria-label="Presencia: '+esc(label)+'"><option value="" '+(entry.presencia==null?'selected':'')+'>Sin indicar</option><option value="si" '+(entry.presencia===true?'selected':'')+'>Sí</option><option value="no" '+(entry.presencia===false?'selected':'')+'>No</option></select></td><td style="padding:8px;border:1px solid #ccc"><input type="number" min="0" step="1" style="max-width:110px" data-minor-count="'+id+'" value="'+esc(entry.numero??'')+'" aria-label="Número: '+esc(label)+'">'+(extra?' <button type="button" class="secondary" data-minor-remove="'+id+'">Eliminar</button>':'')+'</td></tr>';
}
function renderMinorAids(d){
 const aids=d.ayudasMenores||{},extras=d.ayudasMenoresAdicionales||[];
 return '<section class="registry-card" data-minor-inspection style="margin-top:24px"><h3>Ficha de inspección de ayudas menores</h3><p>Registre la presencia y el número de unidades. Esta tabla no altera el cálculo MAPO.</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th>Ayuda</th><th>Presencia</th><th>Número</th></tr></thead><tbody>'+
 minorAidTypes.map(([id,label])=>minorRow(id,label,aids[id]||{})).join('')+
 extras.map((entry,i)=>minorRow('extra_'+i,entry.descripcion||'Otra ayuda',entry,true)).join('')+
 '</tbody></table></div><button type="button" class="secondary" id="addMinorAid">+ Añadir otra ayuda</button></section>';
}
function readMinorAids(d){
 d.ayudasMenores=d.ayudasMenores||{};
 minorAidTypes.forEach(([id])=>{
  const p=document.querySelector('[data-minor-presence="'+id+'"]');
  const n=document.querySelector('[data-minor-count="'+id+'"]');
  if(!p||!n)return;
  const entry=d.ayudasMenores[id]||{};
  entry.presencia=p.value==='si'?true:p.value==='no'?false:null;
  entry.numero=n.value===''?'':Number(n.value);
  d.ayudasMenores[id]=entry;
 });
 d.ayudasMenoresAdicionales=[...document.querySelectorAll('[data-minor-custom-name]')].map(el=>{
  const id=el.dataset.minorCustomName,p=document.querySelector('[data-minor-presence="'+id+'"]'),n=document.querySelector('[data-minor-count="'+id+'"]');
  return {descripcion:el.value,presencia:p?.value==='si'?true:p?.value==='no'?false:null,numero:n?.value===''?'':Number(n?.value||0)};
 });
}
function bindMinorAids(){
 document.querySelectorAll('[data-minor-presence],[data-minor-count],[data-minor-custom-name]').forEach(e=>e.addEventListener('input',read));
 $('addMinorAid')?.addEventListener('click',()=>{const d=ensure();readMinorAids(d);d.ayudasMenoresAdicionales=d.ayudasMenoresAdicionales||[];if(d.ayudasMenoresAdicionales.length>=50)return;d.ayudasMenoresAdicionales.push({descripcion:'',presencia:null,numero:''});renderMinorAidsScreen();});
 document.querySelectorAll('[data-minor-remove]').forEach(b=>b.addEventListener('click',()=>{const d=ensure();readMinorAids(d);d.ayudasMenoresAdicionales.splice(Number(b.dataset.minorRemove.replace('extra_','')),1);renderMinorAidsScreen();}));
}
const helpEquipmentTypes=['Elevador/Grúa tipo 1','Elevador/Grúa tipo 2','Elevador/Grúa tipo 3','Camilla tipo 1','Camilla tipo 2'];
const helpDeficiencies=[['requisitos','Carencia de requisitos preliminares'],['paciente','Carencia de adaptabilidad al paciente'],['ambiente','Carencia de adaptabilidad al ambiente'],['mantenimiento','Carencia de mantenimiento']];
function helpChoice(id,i,value,label){
 return '<select data-help-def="'+i+'" data-help-key="'+id+'" aria-label="'+esc(label)+'"><option value="" '+(value==null?'selected':'')+'>Sin indicar</option><option value="si" '+(value===true?'selected':'')+'>Sí</option><option value="no" '+(value===false?'selected':'')+'>No</option></select>';
}
function renderHelpEquipment(d){
 const entries=d.equiposAyudaDetalle||helpEquipmentTypes.map(tipo=>({tipo}));
 return '<section class="registry-card" style="margin-top:24px"><h3>Equipos de ayuda mayores — ficha de inspección</h3><p>Datos descriptivos. No modifican FS ni FA.</p><div style="overflow-x:auto"><table class="mapo-help-inspection" style="min-width:850px;width:100%;border-collapse:collapse"><thead><tr><th>Descripción del equipo</th><th>Nº de equipos</th>'+helpDeficiencies.map(x=>'<th>'+esc(x[1])+'</th>').join('')+'<th></th></tr></thead><tbody>'+entries.map((e,i)=>'<tr><td><input type="text" data-help-type="'+i+'" value="'+esc(e.tipo||'')+'" aria-label="Descripción del equipo"></td><td><input style="width:85px" type="number" min="0" step="1" data-help-count="'+i+'" value="'+esc(e.numero??'')+'" aria-label="Número de equipos"></td>'+helpDeficiencies.map(([key,label])=>'<td>'+helpChoice(key,i,e[key],label)+'</td>').join('')+'<td><button type="button" class="secondary" data-help-remove="'+i+'">Eliminar</button></td></tr>').join('')+'</tbody></table></div><button type="button" class="secondary" id="addHelpEquipment">+ Añadir equipo</button><div style="margin-top:12px"><label>¿Existe un lugar para almacenar el equipamiento? '+helpChoice('almacen',-1,d.almacenEquipos,'Almacenamiento de equipos')+'</label></div><div><label>¿Hay espacio suficiente para almacenar equipos de nueva adquisición? '+helpChoice('espacio',-1,d.espacioNuevosEquipos,'Espacio para nuevos equipos')+'</label></div></section>';
}
function readHelpEquipment(d){
 const elements=document.querySelectorAll('[data-help-type]');
 if(elements.length){
  d.equiposAyudaDetalle=[...elements].map(el=>{const i=Number(el.dataset.helpType),num=document.querySelector('[data-help-count="'+i+'"]'),row={tipo:el.value,numero:num?.value===''?'':Number(num?.value||0)};helpDeficiencies.forEach(([key])=>{const v=document.querySelector('[data-help-def="'+i+'"][data-help-key="'+key+'"]')?.value;row[key]=v==='si'?true:v==='no'?false:null;});return row;});
 }
 const a=document.querySelector('[data-help-def="-1"][data-help-key="almacen"]'),b=document.querySelector('[data-help-def="-1"][data-help-key="espacio"]');
 if(a)d.almacenEquipos=a.value==='si'?true:a.value==='no'?false:null;
 if(b)d.espacioNuevosEquipos=b.value==='si'?true:b.value==='no'?false:null;
}
function read(){
 const step=getStep(),d=ensure();
 if(step?.reportKey==='organizacion'){document.querySelectorAll('[data-amb-org]').forEach(e=>{if(!e.validity.valid)throw Error('Revise los datos organizativos: valores enteros no negativos y máximo 7 días por semana.');formData.organizacionAmbulatoria ||= {};formData.organizacionAmbulatoria[e.dataset.ambOrg]=e.value===''?'':e.type==='number'?Number(e.value):e.value;});} if(step?.custom==='reportDescription'){const e=$('mapoReportDescription');if(e)d[step.reportKey]=e.value;}
 if(step?.custom==='reportEquipment'||step?.custom==='reportMinorAids'){
  d.equipos=d.equipos||[];
  document.querySelectorAll('[data-equipo-modelo]').forEach(e=>{const i=Number(e.dataset.equipoModelo);if(d.equipos[i])d.equipos[i].modelo=e.value;});
  if(step?.custom==='reportMinorAids')readMinorAids(d);
  else readHelpEquipment(d);
 }
}
const orgFields=[['horarioConsultas','Horario de consultas','text'],['diasUtilizacion','Días de utilización por semana','number',7],['enfermeria','Personal de enfermería','number'],['auxiliares','Personal auxiliar','number'],['celadores','Celadores','number'],['limitacionesMMP','Personal con limitaciones para MMP','number']];
function mountOrganization(){
 const host=$('formContainer'), section=document.createElement('section');section.className='registry-card';section.innerHTML='<h3>Datos organizativos del servicio ambulatorio</h3><p>Plantilla por categoría profesional. No equivale al número de operadores (Op).</p><div class="amb-org-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:16px;align-items:stretch">'+orgFields.map(([key,label,type,max])=>'<label style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;margin:0"><span>'+label+'</span><input style="width:100%;margin:0;box-sizing:border-box" data-amb-org="'+key+'" type="'+type+'" '+(type==='number'?'min="0" step="1" '+(max?'max="'+max+'"':''):'')+' value="'+esc(formData.organizacionAmbulatoria?.[key]??'')+'"></label>').join('')+'</div>';host.append(section);
 section.querySelectorAll('[data-amb-org]').forEach(e=>e.addEventListener('input',()=>{if(e.validity.valid){formData.organizacionAmbulatoria ||= {};formData.organizacionAmbulatoria[e.dataset.ambOrg]=e.value===''?'':e.type==='number'?Number(e.value):e.value;}}));
}
function renderDescription(step){
 const d=ensure(),multi=(window.MAPOMultiRoom?.state?.rooms?.length||1)>1;
 $('formContainer').innerHTML='<div class="step-title-row"><h3>'+esc(step.reportKey==='organizacion'&&window.MAPOTextTemplates?(multi?'Descripción del centro y de la unidad':'Descripción del centro'):step.reportLabel)+'</h3>'+helpMarkup(step.reportKey)+'</div>'+note;
 if(step.reportKey==='organizacion')mountOrganization();
 if(window.MAPOTextTemplates){
  if(step.reportKey==='organizacion'){
   if(multi){
    window.MAPOTextTemplates.mount($('formContainer'),'centro',formData);
    window.MAPOTextTemplates.mount($('formContainer'),'unidad',formData,'organizacion');
   }else window.MAPOTextTemplates.mount($('formContainer'),'centro_unico',formData);
  }else window.MAPOTextTemplates.mount($('formContainer'),step.reportKey,formData,step.reportKey);
 }
 else {
 const area=document.createElement('textarea');area.id='mapoReportDescription';area.rows=12;area.style.width='100%';area.value=d[step.reportKey]||'';$('formContainer').append(area);area.addEventListener('input',read);
 }
 bindHelp();
}
// Los estudios anteriores podían contener una segunda galería de equipos mayores.
 // Conservar sus fotografías y sus textos en el registro superior, sin duplicados exactos.
function consolidateMajorEquipmentPhotos(d){
 const record=d.textosModelo?.equipos;
 d.equipos=Array.isArray(d.equipos)?d.equipos:[];
 if(!record)return;
 const old=Array.isArray(record.fotos)?record.fotos:[];
 const append=(modelo,imagen)=>{
  if(!modelo&&!imagen)return;
  if(!d.equipos.some(e=>String(e?.modelo||'')===modelo&&String(e?.imagen||'')===imagen))d.equipos.push({modelo,imagen});
 };
 for(const photo of old)append(String(photo?.pie||''),String(photo?.imagen||''));
 if(record.piePendiente)append(String(record.piePendiente),'');
 if(old.length||record.piePendiente){record.fotos=[];delete record.piePendiente;window.MAPOCloseGuard?.markDirty();}
}
function renderEquipment(){
 const d=ensure();consolidateMajorEquipmentPhotos(d);
 $('formContainer').innerHTML='<div class="step-title-row"><h3>Equipos de ayuda mayores</h3>'+helpMarkup('equipos')+'</div>'+note+
 '<p>Registre cada equipo en la tabla de dos columnas. Incluya la imagen y la marca/modelo de cada equipo. Puede seleccionar un archivo o arrastrar una fotografía al recuadro. No modifica los factores FS ni FA.</p>'+
 '<div class="mapo-photo-grid" data-photo-kind="equipos-registro"><div class="mapo-photo-head"><span>Imagen</span><span>Marca / modelo</span></div>'+
 (!d.equipos.length?'<div class="mapo-photo-row" data-photo-empty><div class="mapo-photo-cell"><button type="button" class="secondary mapo-photo-drop" data-start-equipment data-image-drop="new" data-photo-image>Seleccionar o arrastrar imagen</button></div><div class="mapo-photo-cell"><button type="button" class="secondary mapo-photo-drop" data-start-equipment data-photo-caption>+ Introducir marca / modelo</button></div></div>':'')+
 d.equipos.map((eq,i)=>'<div class="mapo-photo-row" data-photo-row><div class="mapo-photo-cell">'+
 (eq.imagen?'<div class="mapo-photo-frame" data-photo-image data-image-drop="'+i+'"><img src="'+esc(eq.imagen)+'" alt="Equipo de ayuda"></div>':'<button type="button" class="secondary mapo-photo-drop" data-photo-image data-image-drop="'+i+'" data-select-image="'+i+'">Seleccionar o arrastrar imagen</button>')+
 '<input hidden type="file" accept="image/png,image/jpeg,image/webp" data-equipo-imagen="'+i+'" aria-label="Imagen del equipo '+(i+1)+'"></div>'+
 '<div class="mapo-photo-cell"><textarea rows="2" class="mapo-photo-caption" data-photo-caption data-equipo-modelo="'+i+'" aria-label="Marca / modelo" placeholder="+ Introducir marca / modelo">'+esc(eq.modelo||'')+'</textarea></div>'+
 '<div class="mapo-photo-actions"><div class="mapo-photo-image-actions">'+(eq.imagen?'<button type="button" class="secondary" data-select-image="'+i+'">Cambiar imagen</button><button type="button" class="secondary" data-quitar-imagen="'+i+'">Quitar imagen</button>':'')+'</div><button type="button" class="secondary" data-quitar-equipo="'+i+'">Eliminar fila</button></div></div>').join('')+
 '<button type="button" class="secondary mapo-photo-add" id="anadirEquipoInforme">+ Añadir equipo</button><p id="equipoImageMessage" role="status"></p></div>'+renderHelpEquipment(d);
 document.querySelectorAll('[data-photo-kind="equipos-registro"] [data-photo-row]').forEach(row=>window.MAPOTextTemplates?.fitPhotoCaption(row.querySelector('[data-photo-caption]'),row.querySelector('[data-photo-image]')));
 if(window.MAPOTextTemplates)window.MAPOTextTemplates.mount($('formContainer'),'equipos',formData);
 bindHelp();document.querySelectorAll('[data-help-type],[data-help-count],[data-help-def]').forEach(e=>e.addEventListener('input',read));$('addHelpEquipment').onclick=()=>{read();d.equiposAyudaDetalle=d.equiposAyudaDetalle||helpEquipmentTypes.map(tipo=>({tipo}));d.equiposAyudaDetalle.push({tipo:''});renderEquipment();};document.querySelectorAll('[data-help-remove]').forEach(b=>b.onclick=()=>{read();d.equiposAyudaDetalle.splice(Number(b.dataset.helpRemove),1);renderEquipment();});$('anadirEquipoInforme').onclick=()=>{read();d.equipos.push({modelo:'',imagen:''});renderEquipment();};
 document.querySelectorAll('[data-start-equipment]').forEach((b,i)=>b.onclick=()=>{$('anadirEquipoInforme').click();const field=document.querySelector(i===0?'[data-equipo-imagen]':'[data-equipo-modelo]');if(i===0)field?.click();else field?.focus();});
 document.querySelectorAll('[data-equipo-modelo]').forEach(e=>e.addEventListener('input',read));
 document.querySelectorAll('[data-quitar-equipo]').forEach(b=>b.onclick=()=>{read();d.equipos.splice(Number(b.dataset.quitarEquipo),1);renderEquipment();});
 document.querySelectorAll('[data-quitar-imagen]').forEach(b=>b.onclick=()=>{read();d.equipos[Number(b.dataset.quitarImagen)].imagen='';renderEquipment();});
 function loadImage(file,i,input){
  const out=$('equipoImageMessage');
  if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){out.textContent='Formato no admitido. Use JPG, PNG o WebP.';if(input)input.value='';return;}
  if(file.size>25*1024*1024){out.textContent='La imagen supera 25 MB. Seleccione una imagen menor.';if(input)input.value='';return;}
  read();
  if(i==='new'){d.equipos.push({modelo:'',imagen:''});i=d.equipos.length-1;}
  const target=d.equipos[i];if(!target)return;
  const reader=new FileReader();
  reader.onload=()=>{
   const image=new Image();
   image.onload=()=>{
    try{
     const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
     const canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
     canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
     const ctx=canvas.getContext('2d');
     if(!ctx)throw Error('No se pudo procesar la imagen.');
     ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.drawImage(image,0,0,canvas.width,canvas.height);
     const compressed=canvas.toDataURL('image/jpeg',0.82);
     if(!d.equipos.includes(target))return;
     target.imagen=compressed;
     if(formData.informeDescriptivo===d&&getStep()?.custom==='reportEquipment')renderEquipment();
    }catch(e){out.textContent='No se pudo preparar la imagen: '+e.message;}
   };
   image.onerror=()=>{out.textContent='No se pudo interpretar la fotografía.';};
   image.src=String(reader.result||'');
  };
  reader.onerror=()=>{out.textContent='No se pudo leer la imagen.';};
  reader.readAsDataURL(file);
 }
 document.querySelectorAll('[data-select-image]').forEach(b=>b.onclick=()=>document.querySelector('[data-equipo-imagen="'+b.dataset.selectImage+'"]').click());
 document.querySelectorAll('[data-equipo-imagen]').forEach(input=>input.addEventListener('change',()=>loadImage(input.files?.[0],Number(input.dataset.equipoImagen),input)));
 document.querySelectorAll('[data-image-drop]').forEach(zone=>{zone.addEventListener('dragover',e=>{e.preventDefault();zone.style.background='#eaf4ff';});zone.addEventListener('dragleave',()=>zone.style.background='');zone.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();zone.style.background='';const files=e.dataTransfer?.files;if(!files?.length)return;if(files.length!==1){$('equipoImageMessage').textContent='Arrastre una sola fotografía por equipo.';return;}loadImage(files[0],zone.dataset.imageDrop==='new'?'new':Number(zone.dataset.imageDrop));});});
}
function renderMinorAidsScreen(){
 const d=ensure();
 const host=$('formContainer');
 host.innerHTML='<div class="step-title-row"><h3>Ayudas menores disponibles</h3></div>'+note+renderMinorAids(d);
 if(window.MAPOTextTemplates){
  const description=window.MAPOTextTemplates.mount(host,'menores',formData);
  // Trasladar la galería existente, sin duplicar ni migrar las fotografías del informe.
  const gallery=description.querySelector('[data-photo-kind="menores"]');
  if(gallery)host.insertBefore(gallery,host.querySelector('[data-minor-inspection]'));
 }
 bindMinorAids();
}
window.renderStep=function(){
 const step=getStep();
 if(step?.custom==='reportDescription'){renderDescription(step);return;}
 if(step?.custom==='reportEquipment'){renderEquipment();return;}
 if(step?.custom==='reportMinorAids'){renderMinorAidsScreen();return;}
 return prevRender();
};
window.saveStep=function(){
 const step=getStep();
 if(step?.custom==='reportDescription'||step?.custom==='reportEquipment'||step?.custom==='reportMinorAids'){read();return;}
 return prevSave();
};
window.MAPOReportDescriptions={capture:read,render:step=>{if(step?.custom==='reportDescription'){renderDescription(step);return true;}if(step?.custom==='reportEquipment'){renderEquipment();return true;}if(step?.custom==='reportMinorAids'){renderMinorAidsScreen();return true;}return false;}};
})();