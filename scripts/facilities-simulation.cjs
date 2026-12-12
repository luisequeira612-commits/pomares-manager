/* Ejecutar: node scripts/facilities-simulation.cjs
   Diez temporadas, misma franquicia y semilla por nivel.
   El porcentaje alcanzado se mide en la primera cohorte (9 ciclos de desarrollo). */
const fs=require("node:fs");
const vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/engine.js"]){
 vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
 if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
 if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
}
const engine=context.window.PM_ENGINE,teamId=context.PM_DATA.teams[0].id;
function run(level){
 let seed=20261212;
 context.Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const state=engine.newState(teamId),club=state.teams.find(t=>t.id===teamId);
 club.finance.academyLevel=level;club.finance.trainingLevel=level;state.economy=club.finance;
 let firstSeason=null;
 for(let season=0;season<10;season++){engine.newSeason(state);if(season===0)firstSeason=state.season;}
 const prospects=state.teams.flatMap(t=>t.players||[]).concat(state.freeAgents||[]).filter(p=>p.bornAs==="academy"&&p.academyTeamId===club.id);
 const firstCohort=prospects.filter(p=>p.academySeason===firstSeason);
 const averagePotential=prospects.length?prospects.reduce((n,p)=>n+p.potential,0)/prospects.length:0;
 const attainment=firstCohort.length?firstCohort.reduce((n,p)=>n+(p.potential>0?p.overall/p.potential*100:0),0)/firstCohort.length:0;
 return {level,prospects:prospects.length,averagePotential:Number(averagePotential.toFixed(1)),cohortSample:firstCohort.length,potentialReachedPct:Number(attainment.toFixed(1)),starsProduced:prospects.filter(p=>p.overall>=85).length};
}
console.table([1,5,10].map(run));
context.Math.random=Math.random;
