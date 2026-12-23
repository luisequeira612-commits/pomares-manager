/* Ejecutar: node scripts/stadium-expansion-simulation.cjs
   Diagnóstico A/B/C: capacidad anual máxima de ampliación de estadios.
   Ejecuta 10 temporadas completas con la misma semilla por escenario.
   No modifica js/engine.js ni los guardados: instrumenta el motor solo en memoria. */
const fs=require("node:fs");
const vm=require("node:vm");
const SCENARIOS=[{id:"A",annualCapacity:1000},{id:"B",annualCapacity:3000},{id:"C",annualCapacity:5000}];
function seeded(seed,fn){
 const original=Math.random;let value=seed>>>0;
 Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
 try{return fn();}finally{Math.random=original;}
}
function patchStadiumInvestment(source,maxAnnualCapacity){
 const start=source.indexOf("function aiStadiumInvestment(state){");
 const end=source.indexOf("function aiPlayerSeasonPerformance",start);
 if(start<0||end<0)throw new Error("No se encontró aiStadiumInvestment");
 const replacement=`function aiStadiumInvestment(state){
  state.teams.forEach(club=>{
   const f=clubFinanceReady(club),stadium=club.stadium;
   if(club.id===state.userTeamId||state.teams.some(t=>t.id===state.userTeamId&&t.stadiumId===club.stadiumId))return;
   if(!stadium||(Number(stadium.capacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)>=50000||stadium.lastUpgradeSeason===state.season)return;
   const rank=standings(state).findIndex(t=>t.id===club.id),success=rank<0?0:(APP_CONFIG.TOTAL_TEAMS-rank)/(APP_CONFIG.TOTAL_TEAMS-1);
   const capacityNeed=1-(Number(stadium.capacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)/50000;
   const priority=clamp(.035+success*.13+capacityNeed*.08,0,.22);
   if(stableRoll(state.season+":"+club.id+":stadium-priority")>=priority)return;
   let added=0;
   while(added<${maxAnnualCapacity}&&stadium.capacity<50000){
    const cost=stadiumUpgradeCost(stadium.upgradeLevel||0);
    if(f.cash<cost*1.65)break;
    f.cash-=cost;f.lifetimeExpenses+=cost;
    stadium.upgradeLevel=(Number(stadium.upgradeLevel)||0)+1;
    stadium.capacity=Math.min(50000,(Number(stadium.baseCapacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)+stadium.upgradeLevel*1000);
    added+=1000;
   }
   if(added>0){
    stadium.lastUpgradeSeason=state.season;
    state.teams.filter(t=>t.stadiumId===club.stadiumId).forEach(t=>{
     const tf=clubFinanceReady(t);tf.stadiumLevel=stadium.upgradeLevel;tf.capacity=stadium.capacity;
    });
   }
  });
 }`;
 return source.slice(0,start)+replacement+"\n"+source.slice(end);
}
function runScenario(scenario){
 const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js"]){
  let source=fs.readFileSync(file,"utf8");
  if(file==="js/engine.js")source=patchStadiumInvestment(source,scenario.annualCapacity);
  if(file==="js/engine.js")vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context,{filename:"js/engine/attendance.js"});
  vm.runInNewContext(source,context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 const e=context.window.PM_ENGINE,state=seeded(20261214,()=>e.newState());
 function finishDerby(){
  seeded(7000+state.season,()=>{
   while(state.midseasonBreak?.phase==="derby")e.derbyAction(state,"swing");
  });
 }
 function simulateSeason(){
  while(state.round<152){
   if(state.round===76&&!state.midseasonBreak?.completed){
    finishDerby();seeded(8000+state.season,()=>e.simulateAllStarGame(state));
   }
   if(!e.simulateRound(state))throw new Error("Temporada detenida en jornada "+state.round);
  }
 }
 const stadiums=()=>new Map(state.teams.filter(c=>c.stadium).map(c=>[c.stadiumId,{
  id:c.stadiumId,name:c.stadium.name,capacity:Number(c.stadium.capacity)||0,
  level:Number(c.stadium.upgradeLevel)||0,base:Number(c.stadium.baseCapacity)||0
 }]));
 const opening=stadiums(),annual=[],clubTotals=new Map(state.teams.map(c=>[c.id,{
  club:c.name,openingCapacity:Number(c.stadium?.capacity)||0,openingLevel:Number(c.stadium?.upgradeLevel)||0,
  addedSeats:0,upgradeEvents:0,upgradeCost:0,finalCapacity:0,finalLevel:0,cash:0,
  gate:0,profit:0
 }]));
 for(let year=0;year<10;year++){
  const completedSeason=state.season;
  seeded(20261215+year*1009,simulateSeason);
  state.teams.forEach(c=>{
   const row=c.finance.financialHistory.at(-1),item=clubTotals.get(c.id);
   if(!row||row.homeGames!==76||row.awayGames!==76)throw new Error(c.name+" no completó sus 152 partidos");
   item.gate+=Number(row.gate)||0;item.profit+=Number(row.profit)||0;
  });
  let upgrades=[];
  if(year<9){
   const before=stadiums();
   seeded(9000+state.season,()=>e.newSeason(state));
   const after=stadiums();
   for(const [id,next] of after){
    const prev=before.get(id);if(!prev)continue;
    const seats=next.capacity-prev.capacity;
    if(seats>0){
     const club=state.teams.find(c=>c.stadiumId===id);
     const item=clubTotals.get(club.id);item.addedSeats+=seats;item.upgradeEvents++;
     upgrades.push({season:state.season,club:club.name,stadium:next.name,addedSeats:seats,capacity:next.capacity,level:next.level});
    }
   }
   // El coste acumulado se obtiene del gasto de caja atribuible al salto de nivel.
   state.teams.forEach(c=>{
    const item=clubTotals.get(c.id),prev=before.get(c.stadiumId),next=after.get(c.stadiumId);
    if(prev&&next&&next.level>prev.level){
     for(let level=prev.level;level<next.level;level++)item.upgradeCost+=Math.round(1200000*Math.pow(1.5,level));
    }
   });
  }
  annual.push({season:completedSeason,stadiumsExpanded:upgrades.length,seatsAdded:upgrades.reduce((n,x)=>n+x.addedSeats,0),clubsExpanded:upgrades.length,upgrades});
 }
 state.teams.forEach(c=>{
  const item=clubTotals.get(c.id);item.finalCapacity=Number(c.stadium?.capacity)||0;
  item.finalLevel=Number(c.stadium?.upgradeLevel)||0;item.cash=Math.round(c.finance.cash);
 });
 const values=[...clubTotals.values()];
 return {
  scenario:scenario.id,maxSeatsPerSeason:scenario.annualCapacity,
  expandedStadiums:annual.reduce((n,x)=>n+x.stadiumsExpanded,0),
  totalNewSeats:annual.reduce((n,x)=>n+x.seatsAdded,0),
  totalInvestment:values.reduce((n,x)=>n+x.upgradeCost,0),
  negativeCashClubs:values.filter(x=>x.cash<0).length,
  annual,clubs:values
 };
}
const results=SCENARIOS.map(runScenario);
console.log("AMPLIACIONES DE ESTADIOS · 10 TEMPORADAS · MISMA SEMILLA · 20 CLUBES");
console.table(results.map(r=>({
 escenario:r.scenario,maximoAnual:r.maxSeatsPerSeason,estadiosAmpliados:r.expandedStadiums,
 nuevasPlazas:r.totalNewSeats,inversion:r.totalInvestment,clubesConCajaNegativa:r.negativeCashClubs
})));
console.log("EVOLUCIÓN ANUAL");
console.table(results.flatMap(r=>r.annual.map(y=>({
 escenario:r.scenario,temporada:y.season,estadiosAmpliados:y.stadiumsExpanded,
 plazasAñadidas:y.seatsAdded
}))));
console.log("RESULTADO POR CLUB");
console.table(results.flatMap(r=>r.clubs.map(c=>({escenario:r.scenario,...c}))));
