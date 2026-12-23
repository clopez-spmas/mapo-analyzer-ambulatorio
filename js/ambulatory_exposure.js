/* MAPO Servicios ambulatorios — Word V2 diciembre 2025, esquema resumen.
   El nivel de exposición NO es un índice multiplicativo.
   FB, FA y FF orientan la intervención, no modifican el nivel de exposición. */
(function(){
'use strict';
const MODEL='mapo-ambulatorio-exposicion-v1';
const known=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function classify({na,nc,ST,SP,ATTPERST,ATTPERSP}){
 if(na===0)return {nivel:'Ausente',criterion:'Ausencia de pacientes no autónomos (NA).'};
 if(ST>0&&nc>0&&ATTPERST<90)return {nivel:'Alto',criterion:'Presencia de pacientes NC que requieren MMP y ATTPERST inferior al 90 %.'};
 if(ST+SP===0)throw Error('Existen pacientes NA pero no se han registrado movilizaciones (STP = 0). Revise los datos de Pacientes y Tareas de movilización.');
 // El Word no define de forma exhaustiva las combinaciones con denominadores nulos.
 if(ST===0||SP===0)throw Error('Uno de los tipos de levantamiento no se realiza. El criterio de exposición para denominadores nulos está pendiente de confirmación metodológica.');
 if(ATTPERSP<90&&ATTPERST>=90)return {nivel:'Medio',criterion:'ATTPERSP inferior al 90 % y ATTPERST igual o superior al 90 %.'};
 if(ATTPERST>=90&&ATTPERSP>=90)return {nivel:'Irrelevante',criterion:'ATTPERST y ATTPERSP iguales o superiores al 90 %.'};
 throw Error('Los datos no corresponden a un criterio de exposición del Word. Revise las movilizaciones.');
}
function calculate(form){
 if(!form||!known(form.nc)||!known(form.pc)||!known(form.accesosDiariosTotales))throw Error('Complete los promedios diarios de accesos totales, NC y PC en Pacientes.');
 const {nc,pc}=form,na=nc+pc,accesses=form.accesosDiariosTotales;
 if(na>accesses+1e-9)throw Error('NC + PC no puede superar los accesos diarios totales.');
 // Sin NA, los recuentos de fichas no existentes son necesariamente cero.
 const data=na===0?{...form,ambulatoryMobilizations:{...form.ambulatoryMobilizations}}:form;
 if(na===0)for(const key of ['ST','SPPC','SPNC'])if(!data.ambulatoryMobilizations[key])data.ambulatoryMobilizations[key]={groups:[0,0],tasks:{},custom:[]};
 const counts=window.MAPOAmbulatoryCounts.calculate(data);
 if(counts.errors.length)throw Error('Revise Tareas de movilización: '+counts.errors.join(' '));
 const {ST,SP,LTA,LPA,STP}=counts;
 if(![ST,SP,LTA,LPA,STP].every(known)||LTA>ST||LPA>SP)throw Error('Los recuentos de movilizaciones no son válidos.');
 if(na===0&&STP>0)throw Error('Hay movilizaciones de pacientes no autónomos registradas, pero NA = 0. Revise los datos.');
 const op=known(form.op)?form.op:null;
 if(STP>0&&!(op>0))throw Error('Complete Personas trabajadoras / turnos: Op debe ser mayor que 0 cuando hay movilizaciones.');
 // Comparar los porcentajes sin redondear; los dos decimales son solo de presentación.
 const FST=window.MAPOAmbulatoryEquipment.calculate('FST',data);
 const FSP=window.MAPOAmbulatoryEquipment.calculate('FSP',data);
 const ATTPERST=FST.percentage,ATTPERSP=FSP.percentage;
 const exposure=classify({na,nc,ST,SP,ATTPERST,ATTPERSP});
 const FB=window.MAPOAmbulatoryFB.calculate(form),FA=window.MAPOAmbulatoryFA.calculate(form),FF=window.MAPOAmbulatoryFF.calculate(form);
 return {model:MODEL,...exposure,accesses,nc,pc,na,op,ST,SP,LTA,LPA,STP,ATTPERST,ATTPERSP,FST,FSP,FB,FA,FF};
}
const isResult=r=>r?.model===MODEL&&['Ausente','Irrelevante','Medio','Alto'].includes(r.nivel);
window.MAPOAmbulatoryExposure=Object.freeze({calculate,classify,isResult,MODEL});
})();
