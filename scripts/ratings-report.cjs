/* Ejecutar: node scripts/ratings-report.cjs
   Imprime la distribución real de OVR y el balance de los 20 clubes. */
const fs=require("node:fs");
const vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/engine.js"]){
 if(file==="js/engine.js"){
  vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context,{filename:"js/engine/attendance.js"});
  vm.runInNewContext(fs.readFileSync("js/engine/finance-core.js","utf8"),context,{filename:"js/engine/finance-core.js"});
 }
 vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
 if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
 if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
}
const state=context.window.PM_ENGINE.newState();
const report=context.window.PM_ROSTERS.validateRatings(state.teams);
console.log("VALIDACIÓN GLOBAL:",report.valid?"CORRECTA":"CON ERRORES");
if(report.errors.length)console.error(report.errors.join("\n"));
console.log("DISTRIBUCIÓN REAL DE OVERALL");
console.table(report.distribution);
console.log("PROMEDIOS DE LOS 20 EQUIPOS (titulares, banca y ponderado)");
console.table(report.teamReports);
console.log("Promedio titular liga:",report.leagueStarterAverage,"· Diferencia máxima:",report.starterAverageRange);
if(!report.valid)process.exitCode=1;
