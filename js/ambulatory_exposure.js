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
 const FB=window.MAPOAmbulatoryFB.calculate(data),FA=window.MAPOAmbulatoryFA.calculate(data),FF=window.MAPOAmbulatoryFF.calculate(data);
 const notes=[];
 if(accesses===0&&(missing(form.nc)||missing(form.pc)))notes.push('Sin accesos de pacientes: NC y PC son necesariamente 0.');
 if(ST===0)notes.push(nc===0?'ATTPERST y FST: no proceden porque no hay pacientes NC.':'ATTPERST y FST: no proceden; ausencia de levantamientos totales confirmada.');
 if(SP===0)notes.push(na===0?'ATTPERSP y FSP: no proceden porque no hay pacientes NA.':'ATTPERSP y FSP: no proceden; ausencia de levantamientos parciales confirmada.');
 if(STP===0&&op==null)notes.push('Op no es necesario para estimar la exposición cuando no hay movilizaciones.');
 return {model:MODEL,...exposure,accesses,nc,pc,na,op,ST,SP,LTA,LPA,STP,ATTPERST,ATTPERSP,FST,FSP,FB,FA,FF,notes};
}
const isResult=r=>r?.model===MODEL&&['Ausente','Irrelevante','Medio','Alto'].includes(r.nivel);
window.MAPOAmbulatoryExposure=Object.freeze({calculate,classify,isResult,MODEL});
})();
