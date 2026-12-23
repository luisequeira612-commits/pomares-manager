/* Funciones puras de demanda de asistencia. Se carga antes de engine.js. */
(function(root){
 "use strict";
 function capacityDemandFactor(capacity,baseCapacity,exponent){
  const ratio=Math.max(1,Number(capacity)/Number(baseCapacity));
  const safeExponent=Number.isFinite(Number(exponent))?Math.min(.5,Math.max(0,Number(exponent))):.3;
  return Math.min(1.45,Math.max(1,Math.pow(ratio,safeExponent)));
 }
 const api=Object.freeze({capacityDemandFactor});
 root.PM_ATTENDANCE=api;
 if(typeof globalThis!=="undefined")globalThis.PM_ATTENDANCE=api;
})(typeof window!=="undefined"?window:globalThis);
