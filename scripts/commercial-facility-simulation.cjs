/* Ejecutar: node scripts/commercial-facility-simulation.cjs
   Comparación diagnóstica A/B/C a diez temporadas. No modifica el motor ni los guardados.
   Los tres escenarios usan la misma semilla y simulan la temporada regular completa. */
const fs=require("node:fs");
const vm=require("node:vm");

const SCENARIOS=[
 {id:"A",name:"Sin instalación",level:0,annualMaintenance:0},
 {id:"B",name:"Niveles 5–7 IA / 1 usuario · mantenimiento bajo",level:1,annualMaintenance:100000},
 {id:"C",name:"Niveles 5–7 IA / 1 usuario · sin mantenimiento",level:1,annualMaintenance:0},
 {id:"D",name:"Comercial + 5% menos mantenimiento de academia/entrenamiento",level:1,annualMaintenance:0,facilityUpkeepMultiplier:.95},
 {id:"E",name:"Comercial + 10% menos mantenimiento de academia/entrenamiento",level:1,annualMaintenance:0,facilityUpkeepMultiplier:.90},
 {id:"F",name:"Comercial + 15% menos mantenimiento de academia/entrenamiento",level:1,annualMaintenance:0,facilityUpkeepMultiplier:.85}
];

function patchEngine(source,annualMaintenance,facilityUpkeepMultiplier=1){
 const replacements=[
  ["const base=900+wins*35+Math.max(0,strength-opponentStrength)*18,variance=",
   "const base=(900+wins*35+Math.max(0,strength-opponentStrength)*18)*(1+(Number(home?.finance?.commercialLevel)||0)*.01),variance="],
  ["const gate=attendance*e.ticketPrice,merchandise=Math.round(attendance*e.ticketPrice*.08);",
   "const commercialLevel=Number(e.commercialLevel)||0;const gate=attendance*e.ticketPrice,merchandise=Math.round(attendance*e.ticketPrice*.08*(1+commercialLevel*.02));"],
  ["const facilityUpkeep=Math.round((e.academyLevel*7000+e.trainingLevel*6000)*.9);",
   "const facilityUpkeep=(e.academyLevel*7000+e.trainingLevel*6000)*"+String(facilityUpkeepMultiplier)+";"],
  ["const upkeep=stadiumUpkeep+facilityUpkeep;",
   "const commercialUpkeep="+(annualMaintenance?String(annualMaintenance)+"/APP_CONFIG.GAMES_PER_SEASON":"0")+";const upkeep=stadiumUpkeep+facilityUpkeep+commercialUpkeep;"],
  ["const sponsorship=Math.round((600000+(Number(club.stadium?.upgradeLevel)||0)*150000+e.academyLevel*80000+e.trainingLevel*80000+club.wins*1200)/APP_CONFIG.GAMES_PER_SEASON);",
   "const sponsorship=Math.round((600000+(Number(club.stadium?.upgradeLevel)||0)*150000+e.academyLevel*80000+e.trainingLevel*80000+club.wins*1200)/APP_CONFIG.GAMES_PER_SEASON*(1+commercialLevel*.02));"]
 ];
 for(const [before,after] of replacements){
  if(!source.includes(before))throw new Error("No se pudo instrumentar el motor: "+before.slice(0,90));
  source=source.replace(before,after);
 }
 return source;
}

function seeded(seed,fn){
 const original=Math.random;let value=seed>>>0;
 Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
 try{return fn();}finally{Math.random=original;}
}

function runScenario(scenario){
 const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js"]){
  let source=fs.readFileSync(file,"utf8");
  if(file==="js/engine.js")source=patchEngine(source,scenario.annualMaintenance,scenario.facilityUpkeepMultiplier??1);
  if(file==="js/engine.js")vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context,{filename:"js/engine/attendance.js"});
   vm.runInNewContext(source,context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 const e=context.window.PM_ENGINE;
 const state=seeded(20261214,()=>e.newState());
 function applyCommercialLevels(){
  state.teams.forEach(club=>{
   club.finance.commercialLevel=scenario.level===0?0:(club.id===state.userTeamId?1:club.finance.academyLevel);
   if(club.finance.commercialLevel>0&&club.finance.commercialLevel<1)throw new Error("Nivel comercial inválido");
  });
 }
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
 const totals={gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,profit:0};
 const initialProfile=new Map(state.teams.map(club=>{
  const byIds=ids=>(ids||[]).map(id=>club.players.find(player=>player.id===id)).filter(Boolean);
  const average=players=>players.length?players.reduce((sum,player)=>sum+(Number(player.overall)||0),0)/players.length:0;
  const lineup=byIds(club.lineup),rotation=byIds(club.rotation),bullpen=byIds(club.bullpen),bench=byIds(club.bench);
  return [club.id,{
   strength:club.strength,initialPopularity:club.popularity,initialTicketPrice:club.finance.ticketPrice,initialCapacity:club.stadium?.capacity||0,initialStadiumLevel:club.stadium?.upgradeLevel||0,initialAcademyLevel:club.finance.academyLevel,initialTrainingLevel:club.finance.trainingLevel,
   lineupAverage:Number(average(lineup).toFixed(2)),rotationAverage:Number(average(rotation).toFixed(2)),bullpenAverage:Number(average(bullpen).toFixed(2)),benchAverage:Number(average(bench).toFixed(2)),
   lineupHigh80:lineup.filter(player=>player.overall>=80).length,rotationHigh80:rotation.filter(player=>player.overall>=80).length
  }];
 }));
 const perClubTotals=new Map(state.teams.map(club=>[club.id,{club:club.name,gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,profit:0}]));
 const seasonRows=[];
 applyCommercialLevels();
 for(let year=0;year<10;year++){
  const completedSeason=state.season;
  seeded(20261215+year*1009,simulateSeason);
  const clubs=state.teams.map(club=>{
   const report=club.finance.financialHistory.at(-1);
   if(!report||report.homeGames!==76||report.awayGames!==76)throw new Error(club.name+" no archivó 76 localías y 76 visitas");
   if(report.revenue!==report.gate+report.merchandise+report.sponsorship)throw new Error(club.name+" tiene ingresos inconsistentes");
   if(Math.abs(report.profit-(report.revenue-report.payroll-report.upkeep))>0.01)throw new Error(club.name+" tiene beneficio inconsistente");
   for(const key of Object.keys(totals))totals[key]+=Number(report[key])||0;
   const clubTotals=perClubTotals.get(club.id);
   for(const key of Object.keys(clubTotals))if(key!=="club")clubTotals[key]+=Number(report[key])||0;
   return {club:club.name,profit:report.profit,cash:club.finance.cash};
  });
  seasonRows.push({
   season:completedSeason,
   revenue:Math.round(clubs.reduce((sum,c)=>sum+(state.teams.find(t=>t.name===c.club).finance.financialHistory.at(-1).revenue||0),0)),
   profit:Math.round(clubs.reduce((sum,c)=>sum+c.profit,0)),
   negativeOperatingClubs:clubs.filter(c=>c.profit<0).length,
   negativeCashClubs:clubs.filter(c=>c.cash<0).length
  });
  if(year<9){
   seeded(9000+state.season,()=>e.newSeason(state));
   applyCommercialLevels();
  }
 }
 const finalClubs=state.teams.map(club=>{
  const profile=initialProfile.get(club.id),financial=perClubTotals.get(club.id);
  return {
   club:club.name,cash:Math.round(club.finance.cash),
   cumulativeProfit:Math.round(club.finance.financialHistory.reduce((sum,row)=>sum+(Number(row.profit)||0),0)),
   revenue:financial.gate+financial.merchandise+financial.sponsorship,
   gate:Math.round(financial.gate),merchandise:Math.round(financial.merchandise),sponsorship:Math.round(financial.sponsorship),
   payroll:Math.round(financial.payroll),upkeep:Math.round(financial.upkeep),
   strength:profile.strength,initialPopularity:profile.initialPopularity,finalPopularity:Math.round(Number(club.popularity)||0),
   initialTicketPrice:profile.initialTicketPrice,finalTicketPrice:club.finance.ticketPrice,
   initialStadiumLevel:profile.initialStadiumLevel,finalStadiumLevel:club.stadium?.upgradeLevel||0,
   finalCapacity:club.stadium?.capacity||0,academyLevel:club.finance.academyLevel,trainingLevel:club.finance.trainingLevel,
   lineupAverage:profile.lineupAverage,rotationAverage:profile.rotationAverage,bullpenAverage:profile.bullpenAverage,benchAverage:profile.benchAverage,
   lineupHigh80:profile.lineupHigh80,rotationHigh80:profile.rotationHigh80,
   wins:club.wins,losses:club.losses,runsFor:club.runsFor,runsAgainst:club.runsAgainst,runDifferential:club.runsFor-club.runsAgainst,
   injuredPlayers:club.players.filter(player=>player.injury&&Number(player.injury.gamesRemaining)>0).length,
   availableRotation:club.rotation.filter(id=>{const player=club.players.find(item=>item.id===id);return player&&!player.injury||player&&Number(player.injury.gamesRemaining)<=0;}).length,
   battingAverage:(()=>{const lines=club.players.filter(player=>player.role==="position").map(player=>club.playerStats?.[player.id]||{});const ab=lines.reduce((sum,line)=>sum+(Number(line.AB)||0),0),hits=lines.reduce((sum,line)=>sum+(Number(line.H)||0),0);return ab?Number((hits/ab).toFixed(3)):0;})(),
   homeRuns:club.players.filter(player=>player.role==="position").reduce((sum,player)=>sum+(Number(club.playerStats?.[player.id]?.HR)||0),0),
   pitcherERA:(()=>{const lines=club.players.filter(player=>player.role==="pitcher").map(player=>club.playerStats?.[player.id]||{});const outs=lines.reduce((sum,line)=>sum+(Number(line.IPouts)||0),0),earned=lines.reduce((sum,line)=>sum+(Number(line.ER)||0),0);return outs?Number((earned*27/outs).toFixed(2)):0;})(),
   pitcherWHIP:(()=>{const lines=club.players.filter(player=>player.role==="pitcher").map(player=>club.playerStats?.[player.id]||{});const outs=lines.reduce((sum,line)=>sum+(Number(line.IPouts)||0),0),hits=lines.reduce((sum,line)=>sum+(Number(line.HA)||0),0),walks=lines.reduce((sum,line)=>sum+(Number(line.BB_allowed)||0),0);return outs?Number(((hits+walks)*3/outs).toFixed(2)):0;})()
  };
 });
 return {
  id:scenario.id,name:scenario.name,totals:Object.fromEntries(Object.entries(totals).map(([key,value])=>[key,Math.round(value)])),
  averageProfitPerClubSeason:Math.round(totals.profit/200),
  finalCash:finalClubs.reduce((sum,c)=>sum+c.cash,0),
  negativeCashClubs:finalClubs.filter(c=>c.cash<0).length,
  negativeCumulativeOperatingClubs:finalClubs.filter(c=>c.cumulativeProfit<0).length,
  seasonRows,finalClubs
 };
}

const results=SCENARIOS.map(runScenario);
console.log("SENSIBILIDAD DE MANTENIMIENTO A/B/C/D/E/F · 10 TEMPORADAS · 20 CLUBES · 152 JUEGOS · SIN PLAYOFFS");
console.table(results.map(r=>({
 escenario:r.id,ingresos:Math.round(r.totals.gate+r.totals.merchandise+r.totals.sponsorship),
 taquilla:r.totals.gate,merchandising:r.totals.merchandise,patrocinios:r.totals.sponsorship,
 nómina:r.totals.payroll,mantenimiento:r.totals.upkeep,beneficio:r.totals.profit,
 beneficioMedioClubTemporada:r.averageProfitPerClubSeason,cajaFinal:r.finalCash,
 clubesCajaNegativa:r.negativeCashClubs,clubesBeneficioAcumuladoNegativo:r.negativeCumulativeOperatingClubs
})));
console.log("CAMBIO FRENTE A A (C$ acumulados en diez temporadas)");
console.table(results.slice(1).map(r=>({
 escenario:r.id,taquilla:r.totals.gate-results[0].totals.gate,
 merchandising:r.totals.merchandise-results[0].totals.merchandise,
 patrocinios:r.totals.sponsorship-results[0].totals.sponsorship,
 mantenimiento:r.totals.upkeep-results[0].totals.upkeep,
 beneficio:r.totals.profit-results[0].totals.profit,
 cajaFinal:r.finalCash-results[0].finalCash,
 clubesCajaNegativa:r.negativeCashClubs-results[0].negativeCashClubs
})));
console.log("EVOLUCIÓN ANUAL");
console.table(results.flatMap(r=>r.seasonRows.map(row=>({escenario:r.id,...row}))));
console.log("BALANCE FINAL Y DESGLOSE POR CLUB");
console.table(results.flatMap(r=>r.finalClubs.map(c=>({escenario:r.id,...c}))));
console.log("DIAGNÓSTICO DE CLUBES CON CAJA O BENEFICIO ACUMULADO NEGATIVO POR ESCENARIO");
console.table(results.flatMap(r=>r.finalClubs.filter(c=>c.cash<0||c.cumulativeProfit<0).map(c=>({scenario:r.id,...c}))));
console.log("COMPARACIÓN DE AJUSTES D/E/F FRENTE AL ESCENARIO C");
console.table(results.filter(r=>["D","E","F"].includes(r.id)).map(r=>({
 scenario:r.id,facilityUpkeepMultiplier:SCENARIOS.find(s=>s.id===r.id).facilityUpkeepMultiplier,
 upkeepSaved:results.find(x=>x.id==="C").totals.upkeep-r.totals.upkeep,
 profitGain:r.totals.profit-results.find(x=>x.id==="C").totals.profit,
 endingCashGain:r.finalCash-results.find(x=>x.id==="C").finalCash,
 negativeCashClubs:r.negativeCashClubs,negativeOperatingClubs:r.negativeCumulativeOperatingClubs
})));
