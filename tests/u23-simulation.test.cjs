const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup(){
 const context={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math};
 for(const file of ["js/data.js","js/facilities-config.js","js/roster-surname-banks.js","js/rosters.js","js/stats.js","js/random.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js","js/u23-simulation.js"]){
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 return {engine:context.window.PM_ENGINE,staff:context.window.PM_STAFF_ACADEMY,u23:context.window.PM_U23};
}
test("los lideratos U23 conservan todas las métricas necesarias para los top 10",()=>{
 const {engine,u23}=setup(),state=engine.newState(),club=state.teams[0],roster=state.staffSystem.clubs[club.id].academy.roster;
 roster[0].seasonStats={AB:10,H:4,HR:3,"2B":1,"3B":2,RBI:5,R:6,SB:2,BB:3,SO:4};
 roster[1].seasonStats={AB:20,H:8,HR:5,"2B":2,"3B":1,RBI:7,R:9,SB:4,BB:5,SO:6};
 roster[2].seasonStats={IPouts:30,ER:2,HA:5,BB_allowed:1,SO_pitch:7,W:2,L:1,SV:1};
 u23.updateLeaders(state,state.staffSystem.competition);
 const leaders=state.staffSystem.competition.leaders;
 assert.equal(leaders.batting.length,2);
 assert.equal(leaders.batting.find(player=>player.playerId===roster[1].id).HR,5);
 assert.equal(leaders.batting.find(player=>player.playerId===roster[0].id)["3B"],2);
 assert.equal(leaders.pitching.length,1);
 assert.equal(leaders.pitching[0].SO_pitch,7);
 assert.equal(leaders.pitching[0].W,2);
 assert.equal(leaders.pitching[0].L,1);
});
test("U23 simula diez partidos por jornada y actualiza su clasificación",()=>{
 const {engine,u23}=setup(),state=engine.newState(),result=u23.simulateRound(state);
 assert.equal(result.round,1);
 assert.equal(result.results.length,10);
 assert.equal(state.staffSystem.competition.round,1);
 assert.equal(state.staffSystem.competition.results.length,10);
 assert.equal(u23.competitionOverview(state).recentResults.length,10);
 assert.equal(state.staffSystem.competition.standings.reduce((sum,row)=>sum+row.GP,0),20);
 assert.equal(state.staffSystem.competition.standings.reduce((sum,row)=>sum+row.W,0),10);
 assert.ok(state.staffSystem.competition.standings.every(row=>row.GB>=0));
});
test("la simulación U23 no modifica las finanzas ni la plantilla del primer equipo",()=>{
 const {engine,u23}=setup(),state=engine.newState();
 const club=state.teams[0],finance=JSON.stringify(club.finance),roster=JSON.stringify(club.players);
 u23.simulateRound(state);
 assert.equal(JSON.stringify(club.finance),finance);
 assert.equal(JSON.stringify(club.players),roster);
});
test("los partidos U23 acumulan estadísticas en la academia",()=>{
 const {engine,u23}=setup(),state=engine.newState(),clubId=state.teams[0].id;
 const academy=state.staffSystem.clubs[clubId].academy;
 const before=academy.roster.reduce((sum,player)=>sum+Number(player.stats?.G||0),0);
 u23.simulateRound(state);
 const after=academy.roster.reduce((sum,player)=>sum+Number(player.stats?.G||0),0);
 assert.ok(after>before,"los jugadores U23 deben registrar apariciones");
});
test("la competición U23 completa 152 fechas y cada filial disputa 152 partidos",()=>{
 const {engine,u23}=setup(),state=engine.newState();
 for(let i=0;i<152;i++)u23.simulateRound(state);
 const overview=u23.competitionOverview(state);
 assert.equal(overview.round,152);
 assert.equal(overview.recentResults.length,1520);
 assert.ok(overview.championId);
 assert.equal(overview.standings.reduce((sum,row)=>sum+row.GP,0),3040);
 assert.equal(overview.standings.reduce((sum,row)=>sum+row.W,0),1520);
 assert.ok(overview.standings.every(row=>row.GP===152));
 const archive=overview.history.find(item=>item.season===state.season);
 assert.ok(archive,"la temporada debe archivarse al finalizar");
 assert.equal(archive.completed,true);
 assert.equal(archive.gamesPlayed,1520);
 assert.equal(archive.results.length,1520);
 assert.equal(archive.standings.length,20);
 assert.ok(archive.championName);
 assert.ok(Array.isArray(archive.leaders.batting));
 assert.ok(Array.isArray(archive.leaders.pitching));
 assert.ok(archive.playerStats.length>0);
 assert.ok(archive.playerStats.every(player=>player.clubId&&player.stats));
 assert.ok(archive.playerStats.some(player=>Number(player.stats.G)>0));
});
test("el archivo de temporada parcial conserva resultados y evita duplicados",()=>{
 const {engine,u23}=setup(),state=engine.newState();
 u23.simulateRound(state);
 const first=u23.archiveSeason(state);
 const second=u23.archiveSeason(state);
 assert.equal(first.gamesPlayed,10);
 assert.equal(second.gamesPlayed,10);
 assert.equal(state.staffSystem.competition.history.filter(item=>item.season===state.season).length,1);
 assert.equal(state.staffSystem.competition.history[0].completed,false);
});
test("avanzar el calendario profesional no simula U23 fuera de sus días libres",()=>{
 const {engine}=setup(),state=engine.newState();
 const initial=state.staffSystem.competition.round;
 state.schedule=[[]];
 state.round=0;
 engine.simulateRound(state);
 assert.equal(state.staffSystem.competition.round,initial);
});
test("un retiro se cubre con un prospecto U23 de la misma posición",()=>{
 const {engine,staff}=setup(),state=engine.newState(),club=state.teams[0],data=state.staffSystem.clubs[club.id];
 const retired={id:"retired-test",name:"Veterano",role:"position",position:"SS",lastTeamId:club.id};
 const prospect=staff.makeProspect(club,state.season,999,21,"test");prospect.position="SS";prospect.role="position";prospect.overall=68;prospect.potential=84;
 data.academy.roster.push(prospect);
 club.players.push({id:"regen-test",bornAs:"regen",role:"position",position:"SS",proDebutSeason:state.season,overall:50,potential:60,attributes:{contact:50,power:50,speed:50,defense:50}});
 const result=staff.promoteRetirementReplacements(state,[retired]);
 assert.equal(result.promoted.length,1);
 assert.ok(club.players.some(player=>player.id===prospect.id&&player.position==="SS"&&player.promotedFromAcademy));
 assert.ok(!data.academy.roster.some(player=>player.id===prospect.id));
});

test("los 20 clubes usan sus bancos aprobados en profesionales y academias U23",()=>{
 const context=(()=>{const c={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math};for(const file of ["js/data.js","js/facilities-config.js","js/roster-surname-banks.js","js/rosters.js","js/stats.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js"]){vm.runInNewContext(fs.readFileSync(file,"utf8"),c,{filename:file});if(file==="js/data.js")c.PM_DATA=c.window.PM_DATA;if(file==="js/rosters.js")c.PM_ROSTERS=c.window.PM_ROSTERS;if(file==="js/stats.js")c.PM_STATS=c.window.PM_STATS;}return c;})();
 const state=context.window.PM_ENGINE.newState();
 const banks=context.window.PM_ROSTER_NAMES.banks;
 const expected={"club-boer":75,"club-dantos":75,"club-leon":75,"club-chinandega":75,"club-rivas":75,"club-granada":75,"club-masaya":75,"club-carazo":75,"club-boaco":75,"club-chontales":75,"club-rio-san-juan":75,"club-matagalpa":75,"club-jinotega":75,"club-esteli":75,"club-nueva-segovia":75,"club-madriz":75,"club-caribe-norte":88,"club-caribe-sur":105,"club-las-minas":65,"club-zelaya-central":55};
 const hasBankSurname=(name,list)=>list.some(surname=>name.endsWith(" "+surname));
 assert.deepEqual(Object.keys(banks).sort(),Object.keys(expected).sort(),"deben existir exactamente los 20 bancos aprobados");
 for(const [id,count] of Object.entries(expected)){
  assert.equal(banks[id].length,count,id+" debe conservar el tamaño aprobado");
  const club=state.teams.find(team=>team.id===id);
  assert.ok(club,"debe existir el club profesional "+id);
  assert.equal(club.players.length,25);
  assert.ok(club.players.every(player=>hasBankSurname(player.name,banks[id])),"el roster profesional debe usar solo apellidos del banco de "+id);
  const academyData=state.staffSystem.clubs[id].academy;
  const intake=academyData.annualIntakes.find(item=>item.season===state.season);
  const signedIntakeCount=Number(intake?.signedCount)||0;
  assert.equal(academyData.roster.length,18+signedIntakeCount,"la academia debe conservar sus 18 prospectos iniciales más los fichajes de la captación anual");
  assert.ok(signedIntakeCount>=3&&signedIntakeCount<=8,"la captación anual debe incorporar entre 3 y 8 prospectos");
  assert.ok(academyData.roster.every(player=>hasBankSurname(player.name,banks[id])),"el roster U23 debe usar solo apellidos del banco de "+id);
 }
});
