/* Ejecutar: node scripts/league-finance-simulation.cjs
   Diez temporadas completas de liga regular, 20 clubes, misma franquicia y semilla fija.
   No simula playoffs; estos se auditan por separado en tests/engine.test.cjs.
   Informa caja y resultado operativo antes del premio de la siguiente temporada. */
const fs=require("node:fs");
const vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js"]){
 if(file==="js/engine.js")vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context,{filename:"js/engine/attendance.js"});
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
 while(state.round<152){
  if(state.round===76&&!state.midseasonBreak?.completed)finishMidseason();
  const result=e.simulateRound(state);
  if(!result)throw new Error("La temporada se detuvo en la jornada "+state.round);
 }
}
const output=[],ledgerBySeason=[],upkeepCounterfactual=[],counterfactualByClub=new Map();
function cashSnapshot(){return new Map(state.teams.map(club=>{const awards=club.finance.awardHistory||[],transfers=club.finance.transferHistory||[];return [club.id,{cash:Number(club.finance.cash)||0,lifetimeRevenue:Number(club.finance.lifetimeRevenue)||0,lifetimeExpenses:Number(club.finance.lifetimeExpenses)||0,awardTotal:awards.reduce((sum,item)=>sum+(Number(item.performancePrize)||0),0),transferPurchaseTotal:transfers.filter(item=>item.type==="purchase").reduce((sum,item)=>sum+(Number(item.price)||0),0),transferSaleTotal:transfers.filter(item=>item.type==="sale").reduce((sum,item)=>sum+(Number(item.price)||0),0),awardEntries:awards.length,transferEntries:transfers.length,stadiumLevel:Number(club.stadium?.upgradeLevel)||0,academyLevel:Number(club.finance.academyLevel)||1,trainingLevel:Number(club.finance.trainingLevel)||1}];}));}
for(let year=0;year<10;year++){
 const completedSeason=state.season,opening=cashSnapshot();
 seeded(20261215+year*1009,simulateSeason);
 const afterGames=cashSnapshot();
 const clubs=state.teams.map(club=>{
  const f=club.finance,report=f.financialHistory.at(-1);
  if(!report)throw new Error(club.name+" no archivó el balance de la temporada "+state.season);
  if(report.homeGames!==76||report.awayGames!==76)throw new Error(club.name+" no completó 76 localías y 76 visitas");
  if(report.revenue!==report.gate+report.merchandise+report.sponsorship)throw new Error(club.name+" tiene ingresos desglosados inconsistentes");
  if(report.profit!==report.revenue-report.payroll-report.upkeep)throw new Error(club.name+" tiene gastos o beneficio inconsistentes");
  const start=opening.get(club.id),gameEnd=afterGames.get(club.id);
  const stadiumCostPerGame=18000+start.stadiumLevel*9000;
  const facilityCostPerGame=Math.round((start.academyLevel*7000+start.trainingLevel*6000)*.9);
  const modeledBaselineUpkeep=76*stadiumCostPerGame+152*facilityCostPerGame;
  if(modeledBaselineUpkeep!==report.upkeep)throw new Error(club.name+" tiene mantenimiento archivado distinto del modelo desglosado: "+(report.upkeep-modeledBaselineUpkeep));
  const homeOnlyStadiumUpkeep=76*stadiumCostPerGame+152*facilityCostPerGame;
  const upkeepSavings=report.upkeep-homeOnlyStadiumUpkeep;
  const counterfactualProfit=report.profit+upkeepSavings;
  const operatingCashDelta=gameEnd.cash-start.cash;
  if(operatingCashDelta!==report.profit)throw new Error(club.name+" tiene diferencia entre caja de temporada regular y beneficio operativo: "+(operatingCashDelta-report.profit));
  return {name:club.name,cash:f.cash,profit:report.profit,revenue:report.revenue,payroll:report.payroll,upkeep:report.upkeep,stadiumLevel:start.stadiumLevel,academyLevel:start.academyLevel,trainingLevel:start.trainingLevel,homeOnlyStadiumUpkeep,upkeepSavings,counterfactualProfit};
 });
 clubs.forEach(club=>{const item=counterfactualByClub.get(club.name)||{club:club.name,seasons:0,baselineProfit:0,homeOnlyProfit:0,upkeepSavings:0};item.seasons++;item.baselineProfit+=club.profit;item.homeOnlyProfit+=club.counterfactualProfit;item.upkeepSavings+=club.upkeepSavings;counterfactualByClub.set(club.name,item);});
 const transition=[];
 if(year<9){
  const before=afterGames;
  seeded(9000+state.season,()=>e.newSeason(state));
  const after=cashSnapshot();
  state.teams.forEach(club=>{
   const a=before.get(club.id),b=after.get(club.id);
   const awardDelta=b.awardTotal-a.awardTotal;
   const transferIn=b.transferSaleTotal-a.transferSaleTotal;
   const transferOut=b.transferPurchaseTotal-a.transferPurchaseTotal;
   const revenueDelta=b.lifetimeRevenue-a.lifetimeRevenue;
   const expenseDelta=b.lifetimeExpenses-a.lifetimeExpenses;
   const otherExpenses=expenseDelta-transferOut;
   if(a.awardEntries>=20||b.awardEntries>=20||a.transferEntries>=30||b.transferEntries>=30)throw new Error(club.name+" alcanzó el límite de historial financiero; la simulación necesita contadores acumulados para una conciliación segura");
   if(transferIn<0||transferOut<0||awardDelta<0||otherExpenses<0||revenueDelta!==awardDelta+transferIn)throw new Error(club.name+" tiene movimientos de pretemporada no clasificados en los acumulados históricos");
   const cashDelta=b.cash-a.cash;
   const classifiedDelta=awardDelta+transferIn-transferOut-otherExpenses;
   const unexplainedDelta=Math.round(cashDelta-classifiedDelta);
   if(unexplainedDelta!==0)throw new Error(club.name+" tiene caja no conciliada en la transición de pretemporada "+state.season+": "+unexplainedDelta);
   transition.push({club:club.name,season:state.season,cashBefore:Math.round(a.cash),award:awardDelta,transferIn,transferOut,otherExpenses,cashAfter:Math.round(b.cash),cashDelta:Math.round(cashDelta),unexplainedDelta,stadiumLevelBefore:a.stadiumLevel,stadiumLevelAfter:b.stadiumLevel});
  });
 }
 ledgerBySeason.push({season:completedSeason,clubs:state.teams.map(club=>{
  const report=club.finance.financialHistory.at(-1),a=opening.get(club.id),b=afterGames.get(club.id);
  return {club:club.name,openingCash:Math.round(a.cash),operatingProfit:Math.round(report.profit),cashAfterRegular:Math.round(b.cash),closingCash:Math.round(club.finance.cash)};
 }),transition});
 const sorted=[...clubs].sort((a,b)=>a.cash-b.cash);
 upkeepCounterfactual.push({season:state.season,clubs:clubs.length,baselineNegative:clubs.filter(c=>c.profit<0).length,baselineProfitable:clubs.filter(c=>c.profit>0).length,baselineProfit:clubs.reduce((n,c)=>n+c.profit,0),homeOnlyNegative:clubs.filter(c=>c.counterfactualProfit<0).length,homeOnlyProfitable:clubs.filter(c=>c.counterfactualProfit>0).length,homeOnlyProfit:clubs.reduce((n,c)=>n+c.counterfactualProfit,0),upkeepSavings:clubs.reduce((n,c)=>n+c.upkeepSavings,0)});
 output.push({season:completedSeason,clubs:clubs.length,totalCash:clubs.reduce((n,c)=>n+c.cash,0),negativeCash:clubs.filter(c=>c.cash<0).length,profitableClubs:clubs.filter(c=>c.profit>0).length,averageProfit:Math.round(clubs.reduce((n,c)=>n+c.profit,0)/clubs.length),lowestCash:sorted[0].name+" ("+Math.round(sorted[0].cash)+")",highestCash:sorted.at(-1).name+" ("+Math.round(sorted.at(-1).cash)+")"});
}
console.log("SIMULACIÓN DE 10 TEMPORADAS COMPLETAS · SOLO TEMPORADA REGULAR · SIN PLAYOFFS");
console.table(output);
console.log("CONTRAFactual MECÁNICO: MANTENIMIENTO DEL ESTADIO SOLO EN 76 LOCALÍAS; ACADEMIA Y ENTRENAMIENTO EN 152 PARTIDOS");
console.table(upkeepCounterfactual);
console.log("CONTRAFactual ACUMULADO POR CLUB (solo resultado operativo; no recalcula decisiones de IA ni pretemporadas)");
console.table([...counterfactualByClub.values()].map(item=>({...item,baselineProfit:Math.round(item.baselineProfit),homeOnlyProfit:Math.round(item.homeOnlyProfit),upkeepSavings:Math.round(item.upkeepSavings)})));
console.log("CONCILIACIÓN DE CAJA POR CLUB Y TEMPORADA (antes de la pretemporada siguiente)");
console.table(ledgerBySeason.flatMap(item=>item.clubs.map(row=>({...row,season:item.season}))));
console.log("MOVIMIENTOS DE PRETEMPORADA: premios, ingresos por ventas, compras y otros gastos");
console.table(ledgerBySeason.flatMap(item=>item.transition));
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
