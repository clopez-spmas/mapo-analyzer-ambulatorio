/* La pantalla de movilizaciones ahora es gestionada íntegramente por
   mobilizations.js. Se conserva la API de navegación por compatibilidad. */
(function(){'use strict';
 function refresh(){
  const step=typeof selectedStudy!=='undefined'&&typeof currentStep!=='undefined'?MAPO_STUDIES[selectedStudy]?.steps?.[currentStep]:null;
  if(step?.custom==='mobilizations')window.renderMobilizations?.();
 }
 window.MAPOModuleNavigator={refresh,renderMobilizationSelector:()=>window.renderMobilizationSelector?.()};
})();
