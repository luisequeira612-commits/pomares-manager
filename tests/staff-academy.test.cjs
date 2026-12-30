const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup(){
 const context={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js","js/u23-simulation.js"]){
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 return {engine:context.window.PM_ENGINE,staff:context.window.PM_STAFF_ACADEMY,u23:context.window.PM_U23};
}
test("cada club recibe empleados profesionales y un cuerpo técnico U23 autónomo",()=>{
 const {engine,staff}=setup(),state=engine.newState();
 const overview=staff.staffOverview(state,state.userTeamId);
 assert.equal(overview.employees.length,9);
 assert.ok(overview.employees.some(person=>person.role==="sportingDirector"));
 assert.ok(overview.employees.some(person=>person.role==="academyDirector"));
 assert.ok(overview.employees.every(person=>person.annualSalary>0&&person.contractYears>=1));
 assert.ok(Object.values(overview.delegation.u23).every(Boolean),"U23 debe quedar delegado por defecto");
 assert.ok(Object.values(overview.delegation.firstTeam).every(value=>value===null),"el primer equipo conserva el control manual por defecto");
});
test("Pomares U23 genera un calendario de ida y vuelta para los veinte clubes",()=>{
 const {engine}=setup(),state=engine.newState(),competition=state.staffSystem.competition;
 assert.equal(competition.name,"Pomares U23");
 assert.equal(competition.schedule.length,152);
 assert.ok(competition.schedule.every(round=>round.length===10));
 assert.equal(competition.schedule.flat().length,1520);
});
test("cada camada anual presenta veinte jóvenes de 15 a 17 y el director firma a los mejores",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId;
 const intake=staff.startIntake(state,clubId);
 assert.equal(intake.candidates.length,20);
 assert.ok(intake.candidates.every(player=>player.age>=15&&player.age<=17));
 assert.ok(intake.signedCount>=3&&intake.signedCount<=8);
 assert.ok(intake.signedIds.every(id=>state.staffSystem.clubs[clubId].academy.roster.some(player=>player.id===id)));
 assert.equal(staff.startIntake(state,clubId).signedCount,intake.signedCount,"no debe duplicar la camada en la misma temporada");
});
test("la academia conserva a los jugadores hasta los 23 y libera a los 24",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId;
 const academy=state.staffSystem.clubs[clubId].academy;
 const player=academy.roster[0];player.age=23;
 let result=staff.processEligibility(state,clubId);
 assert.ok(academy.roster.some(item=>item.id===player.id),"23 años sigue siendo elegible");
 player.age=24;result=staff.processEligibility(state,clubId);
 assert.ok(!academy.roster.some(item=>item.id===player.id));
 assert.ok(result.released.some(item=>item.id===player.id));
});
test("los prospectos excepcionales de 18 y 19 años generan recomendaciones de ascenso",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId,academy=state.staffSystem.clubs[clubId].academy;
 const player=academy.roster[0];Object.assign(player,{age:18,isElite:true,overall:72,potential:95});
 const reports=staff.recommendations(state,clubId);
 assert.ok(reports.some(report=>report.type==="promotion"&&report.playerId===player.id));
});
test("la delegación del primer equipo es opcional y valida empleados",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId,overview=staff.staffOverview(state,clubId);
 const director=overview.employees.find(person=>person.role==="sportingDirector");
 assert.equal(staff.setDelegation(state,clubId,"firstTeam","sales",director.id),director.id);
 assert.equal(staff.setDelegation(state,clubId,"firstTeam","sales",null),null);
 assert.throws(()=>staff.setDelegation(state,clubId,"firstTeam","sales","missing"),/Empleado no encontrado/);
});
test("la academia y los empleados sobreviven al guardado y la carga",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const context={window:{},PM_DATA:null,localStorage:storage,console,Math};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js"]){
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 const engine=context.window.PM_ENGINE,state=engine.newState(),clubId=state.userTeamId;
 engine.save(state);const loaded=engine.load();
 assert.equal(loaded.staffSystem.clubs[clubId].staff.employees.length,9);
 const academy=loaded.staffSystem.clubs[clubId].academy;
 assert.equal(academy.roster.length,18+academy.annualIntakes.find(item=>item.season===loaded.season).signedCount,"debe conservar tanto la plantilla inicial como los reclutados de la primera camada");
});
test("el desarrollo anual mejora atributos según edad, potencial y calidad técnica",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId;
 const data=state.staffSystem.clubs[clubId],player=data.academy.roster[0];
 Object.assign(player,{age:17,overall:45,potential:90,role:"position",position:"SS",attributes:{contact:40,power:45,speed:42,defense:43},seasonStats:{G:40,PA:120,AB:100,H:30}});
 const before=player.overall,focusBefore=player.attributes.contact;
 const report=staff.developAcademy(state,clubId).find(item=>item.playerId===player.id);
 assert.ok(report.gain>0,"debe existir progreso anual");
 assert.ok(player.overall>before&&player.overall<=player.potential);
 assert.ok(player.attributes.contact>focusBefore||Object.values(player.attributes).some((value,index)=>value>[40,45,42,43][index]));
 assert.equal(player.seasonStats.G,undefined,"las estadísticas de temporada deben reiniciarse tras la evaluación");
 assert.equal(player.development.history.length,1);
});
test("el desarrollo nunca supera el potencial y no fuerza crecimiento cuando ya se alcanzó",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId;
 const player=state.staffSystem.clubs[clubId].academy.roster[0];
 Object.assign(player,{age:19,overall:80,potential:80,attributes:{contact:80,power:80,speed:80,defense:80},seasonStats:{G:25}});
 const report=staff.developPlayer(player,state.staffSystem.clubs[clubId],state.season);
 assert.equal(report.gain,0);
 assert.equal(player.overall,80);
 assert.deepEqual(Object.keys(player.seasonStats),[]);
});
test("el entrenamiento U23 queda registrado al cierre de temporada",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId;
 const academy=state.staffSystem.clubs[clubId].academy,player=academy.roster[0];
 Object.assign(player,{age:18,overall:50,potential:90,attributes:{contact:45,power:50,speed:48,defense:47},seasonStats:{G:35,PA:110,AB:95,H:28}});
 staff.rollover(state);
 assert.ok(player.age===19);
 assert.ok(player.development.history.some(item=>item.season===state.season-1));
 assert.equal(academy.developmentHistory.at(-1).season,state.season-1);
});
test("U23 disputa cuatro jornadas dobles en dos fechas libres tras cada serie profesional",()=>{
 const {engine,u23}=setup(),state=engine.newState(),competition=state.staffSystem.competition;
 const addDays=(value,days)=>{const date=new Date(value+"T00:00:00Z");date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);};
 const professionalDates=new Set(state.schedule.map(round=>round[0].date));
 const firstProfessionalFinal=state.schedule[3][0].date;
 assert.equal(competition.schedule[0][0].date,addDays(firstProfessionalFinal,1));
 assert.equal(competition.schedule[1][0].date,addDays(firstProfessionalFinal,1));
 assert.equal(competition.schedule[2][0].date,addDays(firstProfessionalFinal,2));
 assert.equal(competition.schedule[3][0].date,addDays(firstProfessionalFinal,2));
 assert.ok(competition.schedule.every(round=>round.every(game=>!professionalDates.has(game.date))),"ningún partido U23 debe coincidir con el calendario profesional");
 const finances=JSON.stringify(state.teams.map(team=>({cash:team.finance.cash,revenue:team.finance.lifetimeRevenue,expenses:team.finance.lifetimeExpenses})));
 engine.playSportingOnly=(simulation,fixture)=>({homeId:fixture.home,awayId:fixture.away,homeRuns:3,awayRuns:1});
 const completed=u23.simulateOffDays(state);
 assert.equal(completed.length,4);
 assert.equal(competition.round,4);
 const digests=state.news.filter(item=>item.type==="u23-result");
 assert.equal(digests.length,2,"debe publicar un resumen por cada día libre con doble jornada");
 assert.ok(digests.every(item=>item.message.includes("Pomares U23")));
 assert.equal(JSON.stringify(state.teams.map(team=>({cash:team.finance.cash,revenue:team.finance.lifetimeRevenue,expenses:team.finance.lifetimeExpenses}))),finances,"U23 no debe modificar finanzas");
});
test("la temporada U23 mantiene 152 jornadas distribuidas en fechas profesionales independientes",()=>{
 const {engine}=setup(),state=engine.newState(),schedule=state.staffSystem.competition.schedule;
 assert.equal(schedule.length,152);
 assert.equal(schedule.flat().length,1520);
 const mainDates=new Set(state.schedule.map(round=>round[0].date));
 assert.ok(schedule.every(round=>round.every(game=>game.date&&!mainDates.has(game.date))));
});
test("las partidas U23 existentes migran sus fechas sin perder jornadas ya jugadas",()=>{
 const {engine,staff}=setup(),state=engine.newState(),competition=state.staffSystem.competition;
 competition.round=7;
 competition.schedule.forEach(round=>round.forEach(game=>{delete game.date;}));
 staff.initialize(state);
 assert.equal(competition.schedule.length,152);
 assert.equal(competition.round,7);
 assert.ok(competition.schedule.every(round=>round.every(game=>game.date)));
});


test("los salarios del cuerpo técnico se mantienen en una escala razonable y migran partidas existentes",()=>{
 const {engine,staff}=setup(),state=engine.newState(),clubId=state.userTeamId;
 const employees=staff.staffOverview(state,clubId).employees;
 assert.equal(employees.length,9);
 assert.ok(employees.every(person=>person.annualSalary>=90000&&person.annualSalary<=250000));
 assert.ok(Math.max(...employees.map(person=>person.annualSalary))<=250000,"ningún empleado debe acercarse al millón anual");
 const legacy=state.staffSystem.clubs[clubId].staff.employees[0];
 legacy.annualSalary=1000000;
 staff.initialize(state);
 assert.ok(legacy.annualSalary<=250000,"los guardados existentes deben normalizar los salarios antiguos");
});
