/* Diagnóstico reproducible de demanda y aforo en diez temporadas.
   No modifica el motor ni los guardados. Ejecutar: node scripts/stadium-demand-simulation.cjs
   La validación CI de este diagnóstico se ejecuta de forma aislada.
*/
const fs=require("node:fs"),vm=require("node:vm");
const context={window:{},console,Math,localStorage:{getItem(){return null;},setItem(){}}};
for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js"]){
 vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
 if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
 if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
 if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
}
const e=context.window.PM_ENGINE;
function seeded(seed,fn){const original=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=original;}}
function stableRoll(value){let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0)/4294967295;}
function bucket(meta){return{id:meta.id,name:meta.name,games:0,attendance:0,capacityTotal:0,demandTotal:0,baseTotal:0,winsTotal:0,popularityTotal:0,ticketFactorTotal:0,popularityFactorTotal:0,sellouts:0,nearFull:0,unmet:0,recoverable:0,extraRevenue:0,level:meta.level};}
function add(b,attendance,capacity,demand,price,metrics){b.games++;b.attendance+=attendance;b.capacityTotal+=capacity;b.demandTotal+=demand;b.baseTotal+=metrics.base;b.winsTotal+=metrics.wins;b.popularityTotal+=metrics.popularity;b.ticketFactorTotal+=metrics.ticketFactor;b.popularityFactorTotal+=metrics.popularityFactor;if(attendance>=capacity)b.sellouts++;if(capacity>0&&attendance/capacity>=.9)b.nearFull++;const lost=Math.max(0,demand-capacity),extra=Math.min(lost,1000);b.unmet+=lost;b.recoverable+=extra;b.extraRevenue+=extra*price*1.08;}
const state=seeded(20261214,()=>e.newState()),clubs=new Map(),stadiums=new Map(),annual=[];
const demandScenarios=[1.25,1.5,1.75,2].map(multiplier=>({multiplier,games:0,capacity:0,attendance:0,extraAttendance:0,extraRevenue:0,sellouts:0,unmet:0}));
const factorScenarios=[
 {name:"Actual (base)",ticket:"actual",popularity:"actual"},
 {name:"Popularidad neutral (x1)",ticket:"actual",popularity:"neutral"},
 {name:"Precio neutral (x1)",ticket:"neutral",popularity:"actual"},
 {name:"Precio y popularidad neutrales",ticket:"neutral",popularity:"neutral"}
].map(s=>({...s,games:0,capacity:0,attendance:0,demand:0,sellouts:0}));
function finishMidseason(){const counts={};seeded(7000+state.season,()=>{while(state.midseasonBreak?.phase==="derby"){const turn=e.currentDerbyTurn(state),id=turn.player.id,n=counts[id]||0;counts[id]=n+1;e.derbyAction(state,"swing");}});seeded(8000+state.season,()=>e.simulateAllStarGame(state));}
for(let year=0;year<10;year++){
 const season=state.season,summary={season,games:0,attendance:0,capacity:0,demand:0,base:0,wins:0,popularity:0,ticketFactor:0,popularityFactor:0,sellouts:0,nearFull:0,unmet:0,extraRevenue:0};
 while(state.round<76){
  if(state.round===40&&!state.midseasonBreak?.completed)finishMidseason();
  const round=state.round,games=state.schedule[round],expected=games.map(game=>{
   const home=state.teams.find(t=>t.id===game.home),away=state.teams.find(t=>t.id===game.away);
   if(!home||!away)throw Error("Enfrentamiento inválido en "+season+"/"+round);
   const cap=Math.max(0,Number(home.stadium?.capacity)||5000),price=home.id===state.userTeamId?Math.max(1,Number(e.economyReady(state).ticketPrice)||120):120;
   const wins=Math.max(0,Number(home.wins)||0),popularity=e.clubPopularityScore(home),base=900+wins*35+Math.max(0,(Number(home.strength)||60)-(Number(away.strength)||60))*18;
   const variance=.85+stableRoll(String(season)+":"+round+":"+home.id)*.3,ticketFactor=e.ticketDemandFactor(price),popularityFactor=e.clubPopularityFactor(popularity);
   const demand=Math.max(0,Math.round(base*variance*ticketFactor*popularityFactor));
   return {home,cap,price,demand,variance,metrics:{base,wins,popularity,ticketFactor,popularityFactor}};
  }),results=seeded(20261215+year*1009+round,()=>e.simulateRound(state));
  if(!results||results.length!==games.length)throw Error("Jornada incompleta: "+round);
  results.forEach((result,i)=>{
   const {home,cap,price,demand,metrics}=expected[i];
   // simulateRound usa el simulador rápido y no adjunta attendance al resultado.
   // La asistencia del motor es projectedAttendance(): demanda calculada limitada por el aforo.
   const attendance=Math.min(cap,demand);
   factorScenarios.forEach(scenario=>{
    const ticketFactor=scenario.ticket==="neutral"?1:metrics.ticketFactor;
    const popularityFactor=scenario.popularity==="neutral"?1:metrics.popularityFactor;
    const scenarioDemand=Math.max(0,Math.round(metrics.base*expected[i].variance*ticketFactor*popularityFactor));
    const scenarioAttendance=Math.min(cap,scenarioDemand);
    if(scenario.ticket==="actual"&&scenario.popularity==="actual"&&(scenarioDemand!==demand||scenarioAttendance!==attendance))throw Error("El escenario base no coincide con la demanda original");
    scenario.games++;scenario.capacity+=cap;scenario.attendance+=scenarioAttendance;scenario.demand+=scenarioDemand;
    if(scenarioAttendance>=cap)scenario.sellouts++;
   });
   demandScenarios.forEach(scenario=>{
    const scenarioDemand=Math.round(demand*scenario.multiplier),scenarioAttendance=Math.min(cap,scenarioDemand),extraAttendance=Math.max(0,scenarioAttendance-attendance);
    scenario.games++;scenario.capacity+=cap;scenario.attendance+=scenarioAttendance;scenario.extraAttendance+=extraAttendance;
    scenario.extraRevenue+=extraAttendance*price*1.08;
    if(scenarioAttendance>=cap)scenario.sellouts++;
    scenario.unmet+=Math.max(0,scenarioDemand-cap);
   });
   if(!Number.isFinite(attendance)||attendance<0)throw Error("Asistencia proyectada inválida en "+season+"/"+round);
   if(!clubs.has(home.id))clubs.set(home.id,bucket({id:home.id,name:home.name,level:Number(home.stadium?.upgradeLevel)||0}));
   add(clubs.get(home.id),attendance,cap,demand,price,metrics);
   clubs.get(home.id).level=Math.max(clubs.get(home.id).level,Number(home.stadium?.upgradeLevel)||0);
   const id=home.stadium?.id||home.stadiumId||home.id;
   if(!stadiums.has(id))stadiums.set(id,bucket({id,name:home.stadium?.name||home.name,level:Number(home.stadium?.upgradeLevel)||0}));
   add(stadiums.get(id),attendance,cap,demand,price,metrics);
   stadiums.get(id).level=Math.max(stadiums.get(id).level,Number(home.stadium?.upgradeLevel)||0);
   summary.games++;summary.attendance+=attendance;summary.capacity+=cap;summary.demand+=demand;summary.base+=metrics.base;summary.wins+=metrics.wins;summary.popularity+=metrics.popularity;summary.ticketFactor+=metrics.ticketFactor;summary.popularityFactor+=metrics.popularityFactor;
   if(attendance>=cap)summary.sellouts++;
   if(cap>0&&attendance/cap>=.9)summary.nearFull++;
   summary.unmet+=Math.max(0,demand-cap);
   summary.extraRevenue+=Math.min(Math.max(0,demand-cap),1000)*price*1.08;
  });
 }
 summary.occupancyPct=summary.capacity?Number((100*summary.attendance/summary.capacity).toFixed(2)):0;
 summary.avgDemand=summary.games?Number((summary.demand/summary.games).toFixed(1)):0;
 summary.avgBase=summary.games?Number((summary.base/summary.games).toFixed(1)):0;
 summary.avgWins=summary.games?Number((summary.wins/summary.games).toFixed(1)):0;
 summary.avgPopularity=summary.games?Number((summary.popularity/summary.games).toFixed(1)):0;
 summary.avgTicketFactor=summary.games?Number((summary.ticketFactor/summary.games).toFixed(3)):0;
 summary.avgPopularityFactor=summary.games?Number((summary.popularityFactor/summary.games).toFixed(3)):0;
 annual.push(summary);
 if(year<9)seeded(9000+season,()=>e.newSeason(state));
}
if(factorScenarios.some(s=>s.games===0||s.games!==factorScenarios[0].games||s.capacity!==factorScenarios[0].capacity))throw Error("Escenarios de demanda incompletos o no comparables");
function report(b){const occ=b.capacityTotal?100*b.attendance/b.capacityTotal:0,rate=b.games?100*b.sellouts/b.games:0,near=b.games?100*b.nearFull/b.games:0,cost=e.stadiumUpgradeCost(b.level),annualRevenue=b.extraRevenue/10;return{name:b.name,homeGames:b.games,occupancyPct:+occ.toFixed(2),avgDemand:+(b.demandTotal/b.games).toFixed(1),avgBase:+(b.baseTotal/b.games).toFixed(1),avgWins:+(b.winsTotal/b.games).toFixed(1),avgPopularity:+(b.popularityTotal/b.games).toFixed(1),avgTicketFactor:+(b.ticketFactorTotal/b.games).toFixed(3),avgPopularityFactor:+(b.popularityFactorTotal/b.games).toFixed(3),nearFullGames:b.nearFull,nearFullPct:+near.toFixed(2),sellouts:b.sellouts,selloutPct:+rate.toFixed(2),estimatedUnmetDemand:b.unmet,extraSeatsUsedIfPlus1000:b.recoverable,extraRevenue10Seasons:Math.round(b.extraRevenue),nextUpgradeCost:Math.round(cost),paybackSeasons:annualRevenue?+(cost/annualRevenue).toFixed(2):null};}
console.log("EFECTO AISLADO DE PRECIO Y POPULARIDAD (mismos partidos y misma variación determinista)");
console.table(factorScenarios.map(s=>({scenario:s.name,games:s.games,occupancyPct:s.capacity?+(100*s.attendance/s.capacity).toFixed(2):0,avgDemand:s.games?+(s.demand/s.games).toFixed(1):0,sellouts:s.sellouts,attendanceDeltaVsBase:s.attendance-factorScenarios[0].attendance})));
console.log("SENSIBILIDAD DE DEMANDA (multiplicadores hipotéticos; misma simulación base, sin repetir temporadas)");
console.table(demandScenarios.map(s=>({demandMultiplier:"x"+s.multiplier,games:s.games,occupancyPct:s.capacity?+(100*s.attendance/s.capacity).toFixed(2):0,additionalAttendance10Seasons:s.extraAttendance,additionalGateAndMerchRevenue10Seasons:Math.round(s.extraRevenue),sellouts:s.sellouts,projectedUnmetDemand:s.unmet})));
console.log("EVOLUCIÓN ANUAL");console.table(annual.map(x=>({season:x.season,games:x.games,occupancyPct:x.occupancyPct,avgDemand:x.avgDemand,avgBase:x.avgBase,avgWins:x.avgWins,avgPopularity:x.avgPopularity,avgTicketFactor:x.avgTicketFactor,avgPopularityFactor:x.avgPopularityFactor,nearFull:x.nearFull,sellouts:x.sellouts,estimatedUnmetDemand:x.unmet,extraRevenue:Math.round(x.extraRevenue)})));
console.log("POR ESTADIO (agrupa estadios compartidos)");console.table([...stadiums.values()].map(report).sort((a,b)=>b.estimatedUnmetDemand-a.estimatedUnmetDemand));
console.log("POR CLUB");console.table([...clubs.values()].map(report).sort((a,b)=>b.estimatedUnmetDemand-a.estimatedUnmetDemand));
const total=[...stadiums.values()].reduce((a,b)=>({games:a.games+b.games,sellouts:a.sellouts+b.sellouts,nearFull:a.nearFull+b.nearFull,unmet:a.unmet+b.unmet,revenue:a.revenue+b.extraRevenue}),{games:0,sellouts:0,nearFull:0,unmet:0,revenue:0});
console.log("TOTAL ESTADIOS",{stadiums:stadiums.size,...total,extraRevenue10Seasons:Math.round(total.revenue),caveat:"Asistencia y demanda proyectadas con la fórmula actual antes del límite de aforo; no son registros de asistencia observada ni ventas perdidas reales. Ingreso potencial supone hasta 1,000 asientos adicionales por partido y suma taquilla +8% merchandising; no resta coste de ampliación."});
