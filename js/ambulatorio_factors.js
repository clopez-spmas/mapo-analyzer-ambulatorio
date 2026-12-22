/* MAPO ambulatorio, cap. 7, pp. 136–140. */
(function(root){
'use strict';
function number(v,name,max=Infinity){
 if(v===null||v===undefined||!['string','number'].includes(typeof v)||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>max) throw new Error('Dato inválido: '+name);
 return Number(v);
}
function band(v,a,b){return v<=a?'Irrelevante':v<=b?'Media':'Alta';}
function evaluate(data){
 const t=root.MAPOAmbulatorioEngine.calculate(data);
 const nc=number(data.nc,'NC'),pc=number(data.pc,'PC'),op=number(data.op,'Op');
 if(!nc&&t.st>0)throw new Error('Levantamientos totales sin pacientes NC: revisar datos.');
 if(!nc&&!pc&&t.stp>0)throw new Error('Movilizaciones sin pacientes no autónomos.');
 const fst=t.pLTA===null?null:t.pLTA<50?'Alta':t.pLTA<90?'Media':'Irrelevante';
 const fsp=t.pLPA===null?null:t.pLPA<90?'Alta':'Irrelevante';
 let exposure=null;
 if(!nc&&!pc)exposure='Ausente';
 else if(t.stp>0)exposure=nc>0&&t.pLTA!==null&&t.pLTA<90?'Alto':t.pLPA!==null&&t.pLPA<90?'Medio':'Irrelevante';
 const fb= data.srcll===''||data.srcll==null?null:band(Math.round(number(data.srcll,'SRCLL',10)*100)/100,3.33,6.66);
 const fa= data.pmamb===''||data.pmamb==null?null:band(Math.round(number(data.pmamb,'PMamb',7.5)*100)/100,2.5,5);
 return {...t,nc,pc,op,fst,fsp,fb,fa,exposure,frequency:op>0?t.stp/op:null};
}
root.MAPOAmbulatorioFactors=Object.freeze({evaluate});
})(globalThis);
