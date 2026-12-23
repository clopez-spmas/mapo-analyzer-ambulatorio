/* UI de resultados MAPO. Solo presentación; no modifica cálculos. */
(function(){
'use strict';
const $=id=>document.getElementById(id),pct=v=>v==null?'No procede':formatMapoNumber(v)+' %';
function getState(){
  const mr=window.MAPOMultiRoom,rooms=mr?.state?.rooms,active=mr?.state?.active;
  if(Array.isArray(rooms)&&rooms.length>1){
    const room=rooms[active];
    return room?{form:room.formData||{},result:room.lastResult||{}}:null;
  }
  if(typeof window.MAPOReportState==='function'){
    const s=window.MAPOReportState();
    if(s&&(Object.keys(s.result||{}).length||Object.keys(s.form||{}).length))return s;
  }
  const room=Array.isArray(rooms)?rooms[active]:null;
  return room?{form:room.formData||{},result:room.lastResult||{}}:null;
}
function getResult(){const s=getState();return s&&s.result&&Object.keys(s.result).length?s.result:null;}
const labels={
 OP:'Ocupación de personal equivalente durante la jornada evaluada',
 ST:'Número total de movilizaciones de pacientes realizadas',
 LTA:'Número de movilizaciones de pacientes no colaboradores',
 SP:'Número total de movilizaciones parciales evaluadas',
 LPA:'Número de movilizaciones parciales realizadas con ayuda',
 FS:'Factor de elevación',
 FA:'Factor de ayudas menores',
 FC:'Factor de sillas de ruedas',
 Famb:'Factor ambiental',
 FF:'Factor de formación'
};
function resultHtml(result,op){const t=result.taskTotals||{};const rows=[
['MAPO','Índice MAPO de exposición a la movilización manual de pacientes',formatMapoNumber(result.mapo)],
['Nivel de exposición','Nivel de exposición obtenido según el índice MAPO',result.nivel||''],
['OP',labels.OP,formatMapoNumber(op)],['ST',labels.ST,formatMapoNumber(t.st)],['LTA',labels.LTA,formatMapoNumber(t.lta)],['SP',labels.SP,formatMapoNumber(t.sp)],['LPA',labels.LPA,formatMapoNumber(t.lpa)],['% LTA','Porcentaje de movilizaciones de pacientes no colaboradores respecto al total',pct(t.pLTA)],['% LPA','Porcentaje de movilizaciones parciales realizadas con ayuda respecto al total',pct(t.pLPA)],['FS',labels.FS,formatMapoNumber(result.fs)],['FA',labels.FA,formatMapoNumber(result.fa)],['FC',labels.FC,formatMapoNumber(result.fc)],['Famb',labels.Famb,formatMapoNumber(result.famb)],['FF',labels.FF,formatMapoNumber(result.ff)]];return '<table class="mapo-report-table mapo-result-table"><thead><tr><th>Indicador</th><th>Descripción</th><th>Valor</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+r[0]+'</th><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join('')+'</tbody></table>';}
function copyResult(button){const table=$('breakdown')?.querySelector('.mapo-result-table');if(!table)return;const clone=table.cloneNode(true);clone.style.cssText='width:100%;border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt';clone.querySelectorAll('th,td').forEach(c=>{c.style.border='1px solid #b7b7b7';c.style.padding='8px';c.style.verticalAlign='middle';});const html='<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'+clone.outerHTML+'</body></html>',text=table.innerText;try{if(navigator.clipboard&&window.ClipboardItem)navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})]);else{const h=document.createElement('div');h.contentEditable='true';h.style.position='fixed';h.style.left='-9999px';h.innerHTML=html;document.body.appendChild(h);const range=document.createRange();range.selectNodeContents(h);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);document.execCommand('copy');sel.removeAllRanges();h.remove();}button.textContent='✓ Tabla copiada';setTimeout(()=>button.textContent='Copiar tabla para Word',1800);}catch(e){button.textContent='No se pudo copiar';setTimeout(()=>button.textContent='Copiar tabla para Word',1800);}}
function render(){const r=$('result'),result=getResult();if(!r||!result)return;const breakdown=$('breakdown');if(!breakdown)return;const state=getState(),form=state?.form||{};const mr=window.MAPOMultiRoom,s=mr?.state,room=s?.rooms?.[s.active],multi=Array.isArray(s?.rooms)&&s.rooms.length>1;const title=$('result')?.querySelector('.section-heading h2');if(title)title.textContent=multi?'Resultado — '+(room?.name||('Sala '+(s.active+1))):'Resultado de la evaluación';$('mapoValue').textContent=`MAPO = ${formatMapoNumber(result.mapo)}`;$('classification').textContent=`Nivel de exposición: ${result.nivel||''}`;breakdown.innerHTML=resultHtml(result,form.op)+'<div class="report-table-actions" style="margin-top:10px"><button type="button" id="copyMapoResultTable">Copiar tabla para Word</button></div>';const b=$('copyMapoResultTable');if(b)b.onclick=()=>copyResult(b);}
function watch(){const r=$('result');if(!r)return;const obs=new MutationObserver(()=>{if(!r.hidden&&getResult())render();});obs.observe(r,{attributes:true,attributeFilter:['hidden']});if(!r.hidden&&getResult())render();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();window.MAPOResultsUI={render};
})();