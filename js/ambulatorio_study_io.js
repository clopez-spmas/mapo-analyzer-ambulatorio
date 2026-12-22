(function(root){
'use strict';
const version=1;
function encode(data){return JSON.stringify({module:'ambulatorio',version,data},null,2);}
function decode(text){
 const obj=JSON.parse(text);
 if(!obj||obj.module!=='ambulatorio'||obj.version!==version||!obj.data||typeof obj.data!=='object'||Array.isArray(obj.data))throw new Error('Archivo de estudio incompatible.');
 return obj.data;
}
function download(data){
 const url=URL.createObjectURL(new Blob([encode(data)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='mapo-ambulatorio.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
root.MAPOAmbulatorioStudyIO=Object.freeze({encode,decode,download});
})(globalThis);
