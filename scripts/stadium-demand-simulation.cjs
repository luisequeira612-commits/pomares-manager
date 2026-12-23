/* Diagnóstico reproducible de demanda y aforo en cinco temporadas.
   Replica la demanda de producción y compara factores sin modificar el motor ni los guardados. Ejecutar: node scripts/stadium-demand-simulation.cjs
   La validación CI de este diagnóstico se ejecuta de forma aislada.
*/
const fs=require("node:fs"),vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js"]){
 if(file==="js/engine.js")vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context,{filename:"js/engine/attendance.js"});
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
 if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
 if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
 if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
}
const e=context.window.PM_ENGINE,SIMULATION_SEASONS=5;
function seeded(seed,fn){const original=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=original;}}
function stableRoll(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0)/4294967295;}
function bucket(meta){return{id:meta.id,name:meta.name,games:0,attendance:0,capacityTotal:0,demandTotal:0,baseTotal:0,winsTotal:0,popularityTotal:0,ticketFactorTotal:0,popularityFactorTotal:0,sellouts:0,nearFull:0,level:meta.level};}
function add(b,attendance,capacity,demand,metrics){b.games++;b.attendance+=attendance;b.capacityTotal+=capacity;b.demandTotal+=demand;b.baseTotal+=metrics.base;b.winsTotal+=metrics.wins;b.popularityTotal+=metrics.popularity;b.ticketFactorTotal+=metrics.ticketFactor;b.popularityFactorTotal+=metrics.popularityFactor;if(attendance>=capacity)b.sellouts++;if(capacity>0&&attendance/capacity>=.9)b.nearFull++;}
const state=seeded(20261214,()=>e.newState()),clubs=new Map(),stadiums=new Map(),annual=[];
state.stadiumDemandExponent=0;
if(state.schedule.length!==152)throw Error("El diagnóstico requiere el calendario vigente de 152 jornadas");
const demandScenarios=[0,.2,.25,.3].map(capacityExponent=>({capacityExponent,games:0,capacity:0,attendance:0,extraAttendance:0,extraRevenue:0,revenue:0,sellouts:0,nearFull:0,capacityFactorTotal:0}));
function finishMidseason(){const counts={};seeded(7000+state.season,()=>{while(state.midseasonBreak?.phase==="derby"){const turn=e.currentDerbyTurn(state),id=turn.player.id,n=counts[id]||0;counts[id]=n+1;e.derbyAction(state,"swing");}});seeded(8000+state.season,()=>e.simulateAllStarGame(state));}
for(let year=0;year<SIMULATION_SEASONS;year++){
 const season=state.season,summary={season,games:0,attendance:0,capacity:0,demand:0,base:0,wins:0,popularity:0,ticketFactor:0,popularityFactor:0,sellouts:0,nearFull:0};
 while(state.round<state.schedule.length){
  if(state.round===76&&!state.midseasonBreak?.completed)finishMidseason();
  const round=state.round,games=state.schedule[round],expected=games.map(game=>{
   const home=state.teams.find(t=>t.id===game.home),away=state.teams.find(t=>t.id===game.away);
   if(!home||!away)throw Error("Enfrentamiento inválido en "+season+"/"+round);
   const cap=Math.max(0,Number(home.stadium?.capacity)||5000),price=home.id===state.userTeamId?Math.max(1,Number(e.economyReady(state).ticketPrice)||120):120;
   const wins=Math.max(0,Number(home.wins)||0),popularity=e.clubPopularityScore(home),base=900+wins*35+Math.max(0,(Number(home.strength)||60)-(Number(away.strength)||60))*18;
   const variance=.85+stableRoll(String(season)+":"+round+":"+home.id)*.3,ticketFactor=e.ticketDemandFactor(price),popularityFactor=e.clubPopularityFactor(popularity);
   const scenarioDemands=demandScenarios.map(scenario=>e.projectedAttendance(home,away,price,season,round,state,scenario.capacityExponent)),demand=scenarioDemands[0];
   return {home,cap,price,demand,scenarioDemands,variance,metrics:{base,wins,popularity,ticketFactor,popularityFactor}};
  }),results=seeded(20261215+year*1009+round,()=>e.simulateRound(state));
  if(!results||results.length!==games.length)throw Error("Jornada incompleta: "+round);
  results.forEach((result,i)=>{
   const {home,cap,price,demand,scenarioDemands,metrics}=expected[i];
   // simulateRound usa el simulador rápido y no adjunta attendance al resultado.
   // La asistencia del motor es projectedAttendance(): demanda calculada limitada por el aforo.
   const attendance=demand;
   demandScenarios.forEach((scenario,scenarioIndex)=>{
    const capacityFactor=Math.pow(Math.max(1,cap/5000),scenario.capacityExponent),scenarioDemand=scenarioDemands[scenarioIndex],scenarioAttendance=scenarioDemand,extraAttendance=Math.max(0,scenarioAttendance-attendance);
    scenario.games++;scenario.capacity+=cap;scenario.attendance+=scenarioAttendance;scenario.extraAttendance+=extraAttendance;scenario.capacityFactorTotal+=capacityFactor;
    scenario.revenue+=scenarioAttendance*price*1.08;scenario.extraRevenue+=extraAttendance*price*1.08;
    if(scenarioAttendance>=cap)scenario.sellouts++;
    if(cap>0&&scenarioAttendance/cap>=.9)scenario.nearFull++;
   });
   if(!Number.isFinite(attendance)||attendance<0)throw Error("Asistencia proyectada inválida en "+season+"/"+round);
   if(!clubs.has(home.id))clubs.set(home.id,bucket({id:home.id,name:home.name,level:Number(home.stadium?.upgradeLevel)||0}));
   add(clubs.get(home.id),attendance,cap,demand,metrics);
   clubs.get(home.id).level=Math.max(clubs.get(home.id).level,Number(home.stadium?.upgradeLevel)||0);
   const id=home.stadium?.id||home.stadiumId||home.id;
   if(!stadiums.has(id))stadiums.set(id,bucket({id,name:home.stadium?.name||home.name,level:Number(home.stadium?.upgradeLevel)||0}));
   add(stadiums.get(id),attendance,cap,demand,metrics);
   stadiums.get(id).level=Math.max(stadiums.get(id).level,Number(home.stadium?.upgradeLevel)||0);
   summary.games++;summary.attendance+=attendance;summary.capacity+=cap;summary.demand+=demand;summary.base+=metrics.base;summary.wins+=metrics.wins;summary.popularity+=metrics.popularity;summary.ticketFactor+=metrics.ticketFactor;summary.popularityFactor+=metrics.popularityFactor;
   if(attendance>=cap)summary.sellouts++;
   if(cap>0&&attendance/cap>=.9)summary.nearFull++;
   
  });
 }
 summary.occupancyPct=summary.capacity?Number((100*summary.attendance/summary.capacity).toFixed(2)):0;
 summary.avgDemand=summary.games?Number((summary.demand/summary.games).toFixed(1)):0;
 summary.avgBase=summary.games?Number((summary.base/summary.games).toFixed(1)):0;
 summary.avgWins=summary.games?Number((summary.wins/summary.games).toFixed(1)):0;
 summary.avgPopularity=summary.games?Number((summary.popularity/summary.games).toFixed(1)):0;
 summary.avgTicketFactor=summary.games?Number((summary.ticketFactor/summary.games).toFixed(3)):0;
 summary.avgPopularityFactor=summary.games?Number((summary.popularityFactor/summary.games).toFixed(3)):0;
 if(summary.games!==state.schedule.length*state.schedule[0].length)throw Error("La simulación no completó las 152 jornadas de "+season+": "+summary.games+" partidos");
 annual.push(summary);
 if(year<SIMULATION_SEASONS-1)seeded(9000+season,()=>e.newSeason(state));
}
if(demandScenarios.some(s=>s.games===0||s.games!==demandScenarios[0].games||s.capacity!==demandScenarios[0].capacity))throw Error("Escenarios de demanda incompletos o no comparables");
const baseline=demandScenarios.find(s=>s.capacityExponent===0),selected=demandScenarios.find(s=>s.capacityExponent===.3);
const selectedOccupancy=selected.capacity?100*selected.attendance/selected.capacity:0,selectedSelloutRate=selected.games?100*selected.sellouts/selected.games:0,selectedNearFullRate=selected.games?100*selected.nearFull/selected.games:0,revenueLift=baseline.revenue?selected.extraRevenue/baseline.revenue:0;
if(selectedOccupancy<45||selectedOccupancy>65||selectedSelloutRate>35||selectedNearFullRate>40||revenueLift>.12)throw Error("La variante de capacidad excede los límites de ocupación, llenos o ingresos: "+JSON.stringify({selectedOccupancy,selectedSelloutRate,selectedNearFullRate,revenueLift}));
console.log("REGRESIÓN DE ESTADIOS",{selectedExponent:selected.capacityExponent,occupancyPct:+selectedOccupancy.toFixed(2),selloutPct:+selectedSelloutRate.toFixed(2),nearFullPct:+selectedNearFullRate.toFixed(2),additionalGateAndMerchPct:+(revenueLift*100).toFixed(2)});
function report(b){const occ=b.capacityTotal?100*b.attendance/b.capacityTotal:0,rate=b.games?100*b.sellouts/b.games:0,near=b.games?100*b.nearFull/b.games:0;return{name:b.name,homeGames:b.games,occupancyPct:+occ.toFixed(2),avgAttendance:+(b.attendance/b.games).toFixed(1),avgCapacity:+(b.capacityTotal/b.games).toFixed(1),avgDemand:+(b.demandTotal/b.games).toFixed(1),avgWins:+(b.winsTotal/b.games).toFixed(1),avgPopularity:+(b.popularityTotal/b.games).toFixed(1),avgTicketFactor:+(b.ticketFactorTotal/b.games).toFixed(3),avgPopularityFactor:+(b.popularityFactorTotal/b.games).toFixed(3),nearFullGames:b.nearFull,nearFullPct:+near.toFixed(2),sellouts:b.sellouts,selloutPct:+rate.toFixed(2)};}
console.log("SENSIBILIDAD POR CAPACIDAD (factor sublineal sobre la asistencia proyectada; mismas temporadas y partidos)");
console.table(demandScenarios.map(s=>({capacityExponent:s.capacityExponent,games:s.games,avgCapacityFactor:s.games?+(s.capacityFactorTotal/s.games).toFixed(3):0,occupancyPct:s.capacity?+(100*s.attendance/s.capacity).toFixed(2):0,nearFullPct:s.games?+(100*s.nearFull/s.games).toFixed(2):0,sellouts:s.sellouts,selloutPct:s.games?+(100*s.sellouts/s.games).toFixed(2):0,additionalAttendance5Seasons:s.extraAttendance,gateAndMerchRevenue5Seasons:Math.round(s.revenue),additionalGateAndMerchRevenue5Seasons:Math.round(s.extraRevenue)})));
console.log("EVOLUCIÓN ANUAL");console.table(annual.map(x=>({season:x.season,games:x.games,occupancyPct:x.occupancyPct,avgDemand:x.avgDemand,avgBase:x.avgBase,avgWins:x.avgWins,avgPopularity:x.avgPopularity,avgTicketFactor:x.avgTicketFactor,avgPopularityFactor:x.avgPopularityFactor,nearFull:x.nearFull,sellouts:x.sellouts})));
console.log("POR ESTADIO (agrupa estadios compartidos)");console.table([...stadiums.values()].map(report).sort((a,b)=>b.occupancyPct-a.occupancyPct));
console.log("POR CLUB");console.table([...clubs.values()].map(report).sort((a,b)=>b.occupancyPct-a.occupancyPct));
const total=[...stadiums.values()].reduce((a,b)=>({games:a.games+b.games,sellouts:a.sellouts+b.sellouts,nearFull:a.nearFull+b.nearFull,attendance:a.attendance+b.attendance,capacity:a.capacity+b.capacityTotal}),{games:0,sellouts:0,nearFull:0,attendance:0,capacity:0});
console.log("TOTAL ESTADIOS",{stadiums:stadiums.size,...total,occupancyPct:total.capacity?Number((100*total.attendance/total.capacity).toFixed(2)):0,caveat:"Asistencia proyectada, no venta observada. Los escenarios de taquilla estiman taquilla + merchandising al 8%."});
