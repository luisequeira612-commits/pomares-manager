/* Ejecutar: node scripts/league-finance-simulation.cjs
   Diez temporadas completas de liga regular, 20 clubes, misma franquicia y semilla fija.
   No simula playoffs; estos se auditan por separado en tests/engine.test.cjs.
   Informa caja y resultado operativo antes del premio de la siguiente temporada. */
const fs=require("node:fs");
const vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js"]){
 vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
 if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
 if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
 if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
}
const e=context.window.PM_ENGINE;
function seeded(seed,fn){
 const original=Math.random;let value=seed>>>0;
 Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
 try{return fn();}finally{Math.random=original;}
}
// También se fija la aleatoriedad al crear la partida y al generar cada pretemporada.
const state=seeded(20261214,()=>e.newState());
function finishDerby(){
 const counts={};
 seeded(7000+state.season,()=>{
  while(state.midseasonBreak?.phase==="derby"){
   const current=e.currentDerbyTurn(state),key=current.player.id,n=counts[key]||0;
   counts[key]=n+1;e.derbyAction(state,"swing");
  }
 });
}
function finishMidseason(){finishDerby();seeded(8000+state.season,()=>e.simulateAllStarGame(state));}
function simulateSeason(){
 while(state.round<76){
  if(state.round===40&&!state.midseasonBreak?.completed)finishMidseason();
  const result=e.simulateRound(state);
  if(!result)throw new Error("La temporada se detuvo en la jornada "+state.round);
 }
}
const output=[];
for(let year=0;year<10;year++){
 seeded(20261215+year*1009,simulateSeason);
 const clubs=state.teams.map(club=>{
  const f=club.finance,report=f.financialHistory.at(-1);
  if(!report)throw new Error(club.name+" no archivó el balance de la temporada "+state.season);
  if(report.homeGames!==38||report.awayGames!==38)throw new Error(club.name+" no completó 38 localías y 38 visitas");
  if(report.revenue!==report.gate+report.merchandise+report.sponsorship)throw new Error(club.name+" tiene ingresos desglosados inconsistentes");
  if(report.profit!==report.revenue-report.payroll-report.upkeep)throw new Error(club.name+" tiene gastos o beneficio inconsistentes");
  return {name:club.name,cash:f.cash,profit:report.profit,revenue:report.revenue,payroll:report.payroll,upkeep:report.upkeep};
 });
 const sorted=[...clubs].sort((a,b)=>a.cash-b.cash);
 output.push({season:state.season,clubs:clubs.length,totalCash:clubs.reduce((n,c)=>n+c.cash,0),negativeCash:clubs.filter(c=>c.cash<0).length,profitableClubs:clubs.filter(c=>c.profit>0).length,averageProfit:Math.round(clubs.reduce((n,c)=>n+c.profit,0)/clubs.length),lowestCash:sorted[0].name+" ("+Math.round(sorted[0].cash)+")",highestCash:sorted.at(-1).name+" ("+Math.round(sorted.at(-1).cash)+")"});
 if(year<9)seeded(9000+state.season,()=>e.newSeason(state));
}
console.log("SIMULACIÓN DE 10 TEMPORADAS COMPLETAS · SOLO TEMPORADA REGULAR · SIN PLAYOFFS");
console.table(output);
console.log("BALANCE FINAL Y DESGLOSE ACUMULADO POR CLUB");
console.table(state.teams.map(club=>{
 const reports=club.finance.financialHistory;
 const sum=key=>reports.reduce((total,report)=>total+(Number(report[key])||0),0);
 return {
  club:club.name,
  cash:Math.round(club.finance.cash),
  gate:Math.round(sum("gate")),
  merchandise:Math.round(sum("merchandise")),
  sponsorship:Math.round(sum("sponsorship")),
  payroll:Math.round(sum("payroll")),
  upkeep:Math.round(sum("upkeep")),
  operatingProfit:Math.round(sum("profit")),
  seasons:reports.length
 };
}));
