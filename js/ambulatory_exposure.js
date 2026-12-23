/* MAPO Servicios ambulatorios — Word V2 diciembre 2025, esquema resumen.
   El nivel de exposición NO es un índice multiplicativo.
   FB, FA y FF orientan la intervención, no modifican el nivel de exposición. */
(function(){
'use strict';
const MODEL='mapo-ambulatorio-exposicion-v1';
const known=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function classify({na,nc,ST,SP,ATTPERST,ATTPERSP}){
 if(na===0)return {nivel:'Ausente',criterion:'Ausencia de pacientes no autónomos (NA).'};
 if(ST+SP===0)throw Error('Existen pacientes NA pero no se han registrado movilizaciones (STP = 0). Revise los datos de Pacientes y Tareas de movilización.');
 if(ST>0&&(!known(ATTPERST)||ATTPERST>100))throw Error('Revise ATTPERST: hay levantamientos totales pero falta su porcentaje con ayudas.');
 if(SP>0&&(!known(ATTPERSP)||ATTPERSP>100))throw Error('Revise ATTPERSP: hay levantamientos parciales pero falta su porcentaje con ayudas.');
 if(ST>0&&nc>0&&ATTPERST<90)return {nivel:'Alto',criterion:'Presencia de pacientes NC que requieren MMP y ATTPERST inferior al 90 %.'};
 if(SP>0&&ATTPERSP<90&&(ST===0||ATTPERST>=90))return {nivel:'Medio',criterion:ST===0?'ATTPERSP inferior al 90 %; no se realizan levantamientos totales.':'ATTPERSP inferior al 90 % y ATTPERST igual o superior al 90 %.'};
 if((ST===0||ATTPERST>=90)&&(SP===0||ATTPERSP>=90))return {nivel:'Irrelevante',criterion:ST===0?'ATTPERSP igual o superior al 90 %; no se realizan levantamientos totales.':SP===0?'ATTPERST igual o superior al 90 %; no se realizan levantamientos parciales.':'ATTPERST y ATTPERSP iguales o superiores al 90 %.'};
 throw Error('Los datos no corresponden a un criterio de exposición del Word. Revise las movilizaciones.');
}
function calculate(form){
 if(!form||!known(form.accesosDiariosTotales))throw Error('Pacientes: indique el promedio diario de accesos totales (0 si no existen).');
 const accesses=form.accesosDiariosTotales,missing=v=>v==null||v==='';
 const nc=accesses===0&&missing(form.nc)?0:form.nc,pc=accesses===0&&missing(form.pc)?0:form.pc;
 if(!known(nc)||!known(pc))throw Error('Pacientes: complete '+[!known(nc)?'el promedio diario de NC':null,!known(pc)?'el promedio diario de PC':null].filter(Boolean).join(' y ')+' (0 si no existen).');
 const na=nc+pc;
 if(na>accesses+1e-9)throw Error('Pacientes: NC + PC no puede superar los accesos diarios totales.');
 const data={...form,nc,pc};
 const counts=window.MAPOAmbulatoryCounts.calculate(data);
 if(counts.errors.length)throw Error('Revise Tareas de movilización: '+counts.errors.join(' '));
 const {ST,SP,LTA,LPA,STP}=counts;
 if(![ST,SP,LTA,LPA,STP].every(known)||LTA>ST||LPA>SP)throw Error('Los recuentos de movilizaciones no son válidos.');
 if(na===0&&STP>0)throw Error('Hay movilizaciones de pacientes no autónomos registradas, pero NA = 0. Revise los datos.');
 const op=known(form.op)?form.op:null;
 if(STP>0&&!(op>0))throw Error('Complete Personas trabajadoras / turnos: Op debe ser mayor que 0 cuando hay movilizaciones.');
 if(!missing(form.op)&&!known(form.op))throw Error('Personas trabajadoras / turnos: Op debe ser un valor no negativo.');
 // Comparar los porcentajes sin redondear; los dos decimales son solo de presentación.
 const FST=window.MAPOAmbulatoryEquipment.calculate('FST',data);
 const FSP=window.MAPOAmbulatoryEquipment.calculate('FSP',data);
 const ATTPERST=FST.percentage,ATTPERSP=FSP.percentage;
 const exposure=classify({na,nc,ST,SP,ATTPERST,ATTPERSP});
 // Word, esquema resumen: frecuencia diaria por persona trabajadora (Op).
 // Un denominador nulo justificado no se convierte en cero ni en infinito.
 const F=op>0?STP/op:null;
 if(F!==null&&!Number.isFinite(F))throw Error('Personas trabajadoras / turnos: revise Op; no se puede calcular una frecuencia válida.');
 const FB=window.MAPOAmbulatoryFB.calculate(data),FA=window.MAPOAmbulatoryFA.calculate(data),FF=window.MAPOAmbulatoryFF.calculate(data);
 const notes=[];
 if(accesses===0&&(missing(form.nc)||missing(form.pc)))notes.push('Sin accesos de pacientes: NC y PC son necesariamente 0.');
 if(ST===0)notes.push(nc===0?'ATTPERST y FST: no proceden porque no hay pacientes NC.':'ATTPERST y FST: no proceden; ausencia de levantamientos totales confirmada.');
 if(SP===0)notes.push(na===0?'ATTPERSP y FSP: no proceden porque no hay pacientes NA.':'ATTPERSP y FSP: no proceden; ausencia de levantamientos parciales confirmada.');
 if(F===null)notes.push('Frecuencia (F): no procede porque no hay movilizaciones y no se dispone de un Op positivo.');
 return {model:MODEL,...exposure,accesses,nc,pc,na,op,ST,SP,LTA,LPA,STP,F,ATTPERST,ATTPERSP,FST,FSP,FB,FA,FF,notes};
}
const isResult=r=>r?.model===MODEL&&['Ausente','Irrelevante','Medio','Alto'].includes(r.nivel);
// El Word establece la prioridad relativa por exposición y, dentro del mismo
// nivel, por STP. Recalcular siempre desde los datos de cada servicio.
const LEVEL_ORDER={Alto:3,Medio:2,Irrelevante:1,Ausente:0};
// Evitar desempates espurios por el error de representación binaria de un
// mismo recuento decimal. No redondear a la precisión de presentación.
function compareSTP(a,b){
 const delta=a-b;
 return Math.abs(delta)<=4*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:delta;
}
function prioritySummary(rooms){
 if(!Array.isArray(rooms))throw Error('No hay servicios ambulatorios para comparar.');
 const norm=v=>String(v??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es');
 // El estudio multiservicio corresponde a un único centro. No comparar si los
 // datos identificativos explícitos muestran centros o direcciones diferentes.
 const different=['centroTrabajo','direccion'].some(key=>new Set(rooms.map(r=>norm(r.formData?.[key])).filter(Boolean)).size>1);
 const entries=rooms.map((room,index)=>{
  const name=String(room.name||room.formData?.unidad||'Servicio '+(index+1));
  try{return {index,name,result:calculate(room.formData),error:null,priority:null};}
  catch(e){return {index,name,result:null,error:e.message,priority:null};}
 });
 const pending=entries.filter(e=>!e.result),valid=entries.filter(e=>e.result);
 const eligible=valid.filter(e=>e.result.nivel!=='Ausente');
 // No se inventa un desempate con F, factores ergonómicos ni orden de captura.
 // Los empates conservan el mismo número de prioridad.
 if(!different&&rooms.length>1){
  eligible.sort((a,b)=>LEVEL_ORDER[b.result.nivel]-LEVEL_ORDER[a.result.nivel]||compareSTP(b.result.STP,a.result.STP));
  let position=0,previous=null;
  for(const entry of eligible){
   if(!previous||entry.result.nivel!==previous.result.nivel||compareSTP(entry.result.STP,previous.result.STP)!==0)position++;
   entry.priority=position;previous=entry;
  }
 }
 const ordered=different?entries:[...eligible,...valid.filter(e=>e.result.nivel==='Ausente'),...pending];
 return {entries:ordered,total:rooms.length,pending:pending.length,provisional:pending.length>0,comparable:!different&&rooms.length>1,centerMismatch:different};
}
window.MAPOAmbulatoryExposure=Object.freeze({calculate,classify,isResult,prioritySummary,MODEL});
})();
