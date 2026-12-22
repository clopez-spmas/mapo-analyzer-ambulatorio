(function(root){
'use strict';
// Each scenario converts manual movements to assisted movements without changing volume.
function simulate(baseline,conversions){
 const before=root.MAPOAmbulatorioFactors.evaluate(baseline);
 const scenario={...baseline};
 for(const [manual,aided] of [['A','B'],['C','D'],['E','F'],['G','H'],['X','Z'],['W','K']]){
  const amount=conversions?.[manual]??0;
  if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0||amount>Number(baseline[manual]))throw new Error('Conversión inválida: '+manual);
  scenario[manual]=Number(baseline[manual])-amount;
  scenario[aided]=Number(baseline[aided])+amount;
 }
 return {before,after:root.MAPOAmbulatorioFactors.evaluate(scenario),scenario};
}
root.MAPOAmbulatorioSimulation=Object.freeze({simulate});
})(globalThis);
