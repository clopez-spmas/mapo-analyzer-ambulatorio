(function(root){
'use strict';
const schemas=Object.freeze({
stretchers:[1,2,2,1],wheelchairs:[1,1,1,1],
consulting:[2,2,1,1,.5,1],rooms:[2,2,1,2,.5]
});
function inventory(kind,rows){
 const weights=schemas[kind];
 if(!weights||!Array.isArray(rows))throw new Error('Inventario inválido');
 let units=0,score=0;
 for(const row of rows){
 if(!Number.isSafeInteger(row.units)||row.units<=0||!Array.isArray(row.flags)||row.flags.length!==weights.length||row.flags.some(v=>typeof v!=='boolean'))throw new Error('Ficha incompleta: '+kind);
 units+=row.units;score+=row.units*weights.reduce((s,w,i)=>s+(row.flags[i]?w:0),0);
 }
 return {units,score,mean:units?score/units:null};
}
function summarize(data){
 const c=inventory('stretchers',data.stretchers),s=inventory('wheelchairs',data.wheelchairs),a=inventory('consulting',data.consulting),h=inventory('rooms',data.rooms);
 return {c,s,a,h,srcll:c.units+s.units?(c.mean??0)+(s.mean??0):null,pmamb:a.units+h.units?(a.score+h.score)/(a.units+h.units):null};
}
function training(t){
 if(!t||typeof t.adequate!=='boolean'||typeof t.recent!=='boolean'||typeof t.verified!=='boolean'||typeof t.coverage!=='number'||!Number.isFinite(t.coverage)||t.coverage<0||t.coverage>100)return null;
 if(t.adequate&&t.coverage>=75&&(t.recent||t.verified))return 'Irrelevante';
 if(t.adequate&&t.recent&&t.coverage>=50)return 'Media';
 return 'Alta';
}
root.MAPOAmbulatorioInventory=Object.freeze({inventory,summarize,training});
})(globalThis);
