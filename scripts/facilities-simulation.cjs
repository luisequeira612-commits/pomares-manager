/* Ejecutar: node scripts/facilities-simulation.cjs
   Compara 10 temporadas con instalaciones 1, 5 y 10. */
const fs=require("node:fs");
const vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/engine.js"]){
 vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
 if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
 if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
}
const engine=context.window.PM_ENGINE,state=engine.newState();
const selected=[{team:state.teams[0],level:1},{team:state.teams[1],level:5},{team:state.teams[2],level:10}];
selected.forEach(({team,level})=>{team.finance.academyLevel=level;team.finance.trainingLevel=level;});
let seed=20261212;
const originalRandom=context.Math.random;
context.Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
try{for(let season=0;season<10;season++)engine.newSeason(state);}
finally{context.Math.random=originalRandom;}
const report=selected.map(({team,level})=>{
 const prospects=state.teams.flatMap(t=>t.players||[]).concat(state.freeAgents||[]).filter(p=>p.bornAs==="academy"&&p.academyTeamId===team.id);
 const averagePotential=prospects.length?prospects.reduce((n,p)=>n+p.potential,0)/prospects.length:0;
 const attainment=prospects.length?prospects.reduce((n,p)=>n+(p.potential>0?p.overall/p.potential*100:0),0)/prospects.length:0;
 const stars=prospects.filter(p=>p.overall>=85).length;
 return {team:team.name,level,prospects:prospects.length,averagePotential:Number(averagePotential.toFixed(1)),potentialReachedPct:Number(attainment.toFixed(1)),starsProduced:stars};
});
console.table(report);
