/* UI de resultados MAPO. Solo presentación; no modifica cálculos. */
(function(){
'use strict';
const $=id=>document.getElementById(id),pct=v=>v==null?'No procede':formatMapoNumber(v)+' %';
function getResult(){const r=window.MAPOReportState?.().result;return window.MAPOAmbulatoryExposure?.isResult(r)?r:null;}
const value=v=>formatMapoNumber(v,'No procede');
const factor=x=>x?.errors?.length?'Pendiente de completar':x?.level||'No procede';
function resultHtml(r){
 const rows=[
 ['Nivel de exposición','Criterio de exposición según el Word',r.nivel],
 ['Accesos/día','Número de accesos de pacientes/día',value(r.accesses)],
 ['NA','Número de accesos de pacientes no autónomos',value(r.na)],
 ['NC','Número de accesos de pacientes no colaboradores',value(r.nc)],
 ['PC','Número de accesos de pacientes parcialmente colaboradores',value(r.pc)],
 ['Op','Número de personas trabajadoras presentes en las 24 horas',value(r.op)],
 ['ST','Número de levantamientos totales',value(r.ST)],
 ['LTA','Levantamientos totales con ayudas',value(r.LTA)],
 ['ATTPERST','Porcentaje de levantamientos totales con ayudas',pct(r.ATTPERST)],
 ['FST','Factor equipamiento para levantamiento total',factor(r.FST)],
 ['SP','Número de levantamientos parciales',value(r.SP)],
 ['LPA','Levantamientos parciales con ayudas',value(r.LPA)],
 ['ATTPERSP','Porcentaje de levantamientos parciales con ayudas',pct(r.ATTPERSP)],
 ['FSP','Factor equipamiento para levantamiento parcial',factor(r.FSP)],
 ['STP','Operaciones de movilización de pacientes no autónomos',value(r.STP)],
 ['SRCLL','Puntuación media de inadecuación de sillas de ruedas y camillas',r.FB.errors.length?'Pendiente de completar':value(r.FB.SRCLL)],
 ['FB','Factor camilla/silla de ruedas',factor(r.FB)],
 ['PMAMB','Puntuación media de inadecuación del ambiente/entorno',r.FA.errors.length?'Pendiente de completar':value(r.FA.PMAMB)],
 ['FA','Factor ambiente/entorno',factor(r.FA)],
 ['FF','Factor formación',factor(r.FF)]
 ];
 return '<table class="mapo-report-table mapo-result-table"><thead><tr><th>Indicador</th><th>Descripción</th><th>Valor</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+r[0]+'</th><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join('')+'</tbody></table>';
}
function copyResult(button){const table=$('breakdown')?.querySelector('.mapo-result-table');if(!table)return;const clone=table.cloneNode(true);clone.style.cssText='width:100%;border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt';clone.querySelectorAll('th,td').forEach(c=>{c.style.border='1px solid #b7b7b7';c.style.padding='8px';c.style.verticalAlign='middle';});const html='<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'+clone.outerHTML+'</body></html>',text=table.innerText;try{if(navigator.clipboard&&window.ClipboardItem)navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})]);else{const h=document.createElement('div');h.contentEditable='true';h.style.position='fixed';h.style.left='-9999px';h.innerHTML=html;document.body.appendChild(h);const range=document.createRange();range.selectNodeContents(h);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);document.execCommand('copy');sel.removeAllRanges();h.remove();}button.textContent='✓ Tabla copiada';setTimeout(()=>button.textContent='Copiar tabla para Word',1800);}catch(e){button.textContent='No se pudo copiar';setTimeout(()=>button.textContent='Copiar tabla para Word',1800);}}
function render(){
 const r=$('result'),result=getResult();if(!r||!result)return;
 const breakdown=$('breakdown');if(!breakdown)return;
 const mr=window.MAPOMultiRoom,s=mr?.state,room=s?.rooms?.[s.active],multi=Array.isArray(s?.rooms)&&s.rooms.length>1;
 const title=r.querySelector('.section-heading h2');if(title)title.textContent=multi?'Resultado — '+(room?.name||('Servicio '+(s.active+1))):'Resultado de la evaluación';
 $('mapoValue').textContent=result.nivel.toUpperCase();
 $('classification').textContent=result.criterion;
 $('mapoValue').style.color=({Ausente:'#207044',Irrelevante:'#207044',Medio:'#986000',Alto:'#a51e26'}[result.nivel]||'');
 const pending=['FB','FA','FF'].filter(k=>result[k]?.errors?.length);
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const notes=[...(result.notes||[]),...['FB','FA','FF'].map(k=>result[k].reason).filter(Boolean)];
 const details=pending.map(k=>esc(k)+': '+result[k].errors.map(esc).join(' '));
 breakdown.innerHTML='<h3>Nivel de exposición MAPO</h3>'+resultHtml(result)+(notes.length?'<p class="schedule-preview">'+notes.map(esc).join(' ')+'</p>':'')+(pending.length?'<p class="schedule-preview">Otros factores pendientes de completar (no modifican el nivel de exposición): '+details.join(' · ')+'</p>':'')+'<div class="report-table-actions" style="margin-top:10px"><button type="button" id="copyMapoResultTable">Copiar tabla para Word</button></div>';
 const b=$('copyMapoResultTable');if(b)b.onclick=()=>copyResult(b);
 for(const id of ['openMapoSimulation','openMapoPlanning','openGeneratorFromResult']){const el=$(id);if(el){el.disabled=true;el.title='Pendiente de adaptación a servicios ambulatorios';}}
}
function watch(){const r=$('result');if(!r)return;const obs=new MutationObserver(()=>{if(!r.hidden&&getResult())render();});obs.observe(r,{attributes:true,attributeFilter:['hidden']});if(!r.hidden&&getResult())render();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();window.MAPOResultsUI={render};
})();