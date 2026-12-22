/* Motor independiente. MAPO ambulatorio: recuentos de movilizaciones.
 * No calcula todavía la clasificación de exposición. */
(function(root){
  'use strict';
  const keys=['A','B','C','D','E','F','G','H','X','Z','W','K'];
  function calculate(input){
    const values={};
    for(const key of keys){
      const raw=input?.[key];
      if(raw===undefined||raw===null||String(raw).trim()===''||
         !['number','string'].includes(typeof raw)||
         !Number.isFinite(Number(raw))||Number(raw)<0){
        throw new Error('Dato pendiente o inválido: '+key);
      }
      values[key]=Number(raw);
    }
    const sum=(...names)=>names.reduce((total,key)=>total+values[key],0);
    const st=sum('A','B','C','D'),lta=sum('B','D');
    const sp=sum('E','F','G','H','X','Z','W','K'),lpa=sum('F','H','Z','K');
    return {st,lta,sp,lpa,stp:st+sp,pLTA:st?100*lta/st:null,pLPA:sp?100*lpa/sp:null};
  }
  root.MAPOAmbulatorioEngine=Object.freeze({calculate,keys:Object.freeze(keys)});
})(globalThis);
