const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
function finishDerby(e,s){const counts={};const original=Math.random;try{Math.random=()=>{const c=e.currentDerbyTurn(s),key=c.player.id,n=counts[key]||0;counts[key]=n+1;return c.match.active===0&&n%2===0?0:.999;};while(s.midseasonBreak?.phase==="derby")e.derbyAction(s,"swing");}finally{Math.random=original;}}
function finishMidseason(e,s){finishDerby(e,s);let call=0;const original=Math.random;Math.random=()=> (++call%2?0.1:0.9);try{e.simulateAllStarGame(s);}finally{Math.random=original;}}
function simulateFullSeason(e,s){while(s.round<152){if(s.round===76&&!s.midseasonBreak?.completed)finishMidseason(e,s);const result=e.simulateRound(s);if(!result)throw new Error("La temporada quedó detenida sin evento pendiente");}}
function simulateFullSeasonWithSeed(e,s,seed=123456789){const original=Math.random;let state=seed>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};try{simulateFullSeason(e,s);}finally{Math.random=original;}}
function engine(storage={getItem(){return null},setItem(){}}){
  const context={PM_DATA:null,window:{},localStorage:storage,console,Math};
  vm.runInNewContext(fs.readFileSync("js/data.js","utf8"),context);
  context.PM_DATA=context.window.PM_DATA;
  vm.runInNewContext(fs.readFileSync("js/facilities-config.js","utf8"),context);
  vm.runInNewContext(fs.readFileSync("js/roster-surname-banks.js","utf8"),context);
  vm.runInNewContext(fs.readFileSync("js/rosters.js","utf8"),context);
  context.PM_ROSTERS=context.window.PM_ROSTERS;
  vm.runInNewContext(fs.readFileSync("js/stats.js","utf8"),context);
  context.PM_STATS=context.window.PM_STATS;
  vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context);
  vm.runInNewContext(fs.readFileSync("js/random.js","utf8"),context);
  vm.runInNewContext(fs.readFileSync("js/engine/finance-core.js","utf8"),context);
  vm.runInNewContext(fs.readFileSync("js/engine.js","utf8"),context);
  return context.window.PM_ENGINE;
}
test("factor de demanda por capacidad conserva límites y valores de la fórmula anterior",()=>{
 const source=fs.readFileSync("js/engine/attendance.js","utf8");
 const context={window:{}};
 vm.runInNewContext(source,context);
 assert.equal(context.PM_ATTENDANCE,context.window.PM_ATTENDANCE,"el helper debe estar disponible como global en VM y navegador");
 const factor=context.window.PM_ATTENDANCE.capacityDemandFactor;
 const legacy=(capacity,base,exponent)=>Math.min(1.45,Math.max(1,Math.pow(Math.max(1,capacity/base),exponent)));
 for(const capacity of [0,5000,8000,12000,15000,30000,50000]){
  for(const exponent of [0,.2,.25,.3,.5]){
   assert.equal(factor(capacity,5000,exponent),legacy(capacity,5000,exponent));
  }
 }
 assert.equal(factor(15000,5000,-1),1);
 assert.equal(factor(15000,5000,1),1.45);
 assert.equal(factor(15000,5000,undefined),legacy(15000,5000,.3));
});
test("los factores de precio y popularidad conservan exactamente las fórmulas anteriores",()=>{
 const source=fs.readFileSync("js/engine/attendance.js","utf8");
 const context={window:{}};
 vm.runInNewContext(source,context);
 const attendance=context.window.PM_ATTENDANCE;
 const legacyClamp=(value,min,max)=>Math.min(max,Math.max(min,value));
 const legacyTicket=price=>{const safe=Number(price)||100;return legacyClamp(1.15-((safe-100)/500)-Math.max(0,safe-100)/200,.18,1.35);};
 const legacyPopularity=value=>{const score=Number.isFinite(Number(value))?legacyClamp(Number(value),0,100):50;return .65+score*.007;};
 for(const price of [undefined,null,"",0,1,50,100,150,250,500,1000,-100,Infinity,-Infinity,"250","no-num"]){
  assert.equal(attendance.ticketDemandFactor(price),legacyTicket(price),String(price));
 }
 for(const popularity of [undefined,null,"",0,25,50,75,100,150,-10,NaN,Infinity,-Infinity,"80","no-num"]){
  assert.equal(attendance.clubPopularityFactor(popularity),legacyPopularity(popularity),String(popularity));
 }
});
test("el enfrentamiento de manos modifica de forma moderada las probabilidades del turno al bate",()=>{
 const e=engine(),offense={strength:70},defense={strength:70,players:[],fielding:{}};
 const batter={bats:"Z",attributes:{contact:70,power:70,speed:70}},pitcher={throws:"D",attributes:{control:65,velocity:65,movement:65}};
 const opposite=e.calculateOutcomeProbabilities(offense,defense,pitcher,batter);
 const same=e.calculateOutcomeProbabilities(offense,defense,{...pitcher,throws:"Z"},batter);
 assert.ok(opposite.single>same.single,"el bateador debe mejorar su probabilidad de sencillo con ventaja de mano");
 assert.ok(opposite.double>same.double,"la ventaja de mano debe influir también en extrabases");
 assert.ok(opposite.strike<same.strike,"la ventaja de mano debe reducir modestamente los ponches");
 const switchHitter={...batter,bats:"A"};
 const switchVsRight=e.calculateOutcomeProbabilities(offense,defense,pitcher,switchHitter);
 const switchVsLeft=e.calculateOutcomeProbabilities(offense,defense,{...pitcher,throws:"Z"},switchHitter);
 assert.equal(switchVsRight.single,switchVsLeft.single,"el ambidiestro debe batear desde el lado opuesto al lanzador");
 assert.equal(switchVsRight.strike,switchVsLeft.strike);
 const unknownHands=e.calculateOutcomeProbabilities(offense,defense,{attributes:pitcher.attributes},{attributes:batter.attributes});
 const neutralHands=e.calculateOutcomeProbabilities(offense,defense,{...pitcher,throws:"?"},{...batter,bats:"?"});
 assert.equal(unknownHands.single,neutralHands.single,"sin datos de mano no debe aplicarse una ventaja inventada");
 for(const probabilities of [opposite,same,switchVsRight,switchVsLeft,unknownHands]){
  for(const key of ["walk","strike","homer","triple","double","single","errorChance","singleEnd"])assert.ok(Number.isFinite(probabilities[key]),key+" debe ser finita");
  assert.ok(probabilities.singleEnd>0&&probabilities.singleEnd<1,"la probabilidad acumulada debe mantenerse dentro de límites válidos");
 }
});
test("Gamecast conserva el turno siguiente al abridor sustituto por lesión",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0],home=s.teams.find(team=>team.id===game.home),fallbackId=home.rotation[1];
 e.injurePlayer(home,home.rotation[0],"minor","test");
 const session=e.startGameSession(s,game);
 assert.equal(session.pitchingState[home.id].pitcherId,fallbackId);
 assert.equal(session.pitchingState[home.id].rotationIndex,1);
 for(let i=0;i<5000&&!session.result;i++)e.advanceGameSession(s,{pitchByPitch:false});
 assert.ok(session.result,"Gamecast debe completar el partido");
 assert.equal(home.nextStarter,2,"Gamecast debe avanzar desde el abridor sustituto y no repetirlo");
});
test("la rotación avanza desde el abridor realmente utilizado si el programado está lesionado",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0],home=s.teams.find(team=>team.id===game.home),away=s.teams.find(team=>team.id===game.away);
 const fallbackId=home.rotation[1];
 e.injurePlayer(home,home.rotation[0],"minor","test");
 e.play(s,game);
 assert.equal(home.nextStarter,2,"el siguiente turno debe seguir al abridor sustituto que realmente abrió");
 assert.notEqual(home.rotation[home.nextStarter],fallbackId,"el abridor sustituto no debe repetir inmediatamente");
 assert.equal(away.nextStarter,1,"la rotación normal debe avanzar un puesto");
});
function ratingsModule(){
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync("js/data.js","utf8"),context);
 vm.runInNewContext(fs.readFileSync("js/rosters.js","utf8"),context);
 return context.window.PM_ROSTERS;
}
test("gestión automática elige los mejores titulares, jardineros y lanzadores disponibles",()=>{
 const e=engine(),players=[
  {id:"c-low",role:"position",position:"C",overall:50,potential:60,age:25},{id:"c-best",role:"position",position:"C",overall:80,potential:85,age:27,attributes:{contact:70,power:70,defense:90,speed:40}},{id:"c-bat",role:"position",position:"C",overall:72,potential:78,age:26,attributes:{contact:94,power:88,defense:72,speed:65}},
  ...["1B","2B","3B","SS"].flatMap((pos,i)=>[{id:pos+"-low",role:"position",position:pos,overall:45+i,potential:55,age:25},{id:pos+"-best",role:"position",position:pos,overall:75+i,potential:80,age:26}]),
  ...[50,70,80,60].map((overall,i)=>({id:"of-"+i,role:"position",position:"OF",overall,potential:overall+5,age:24})),
  {id:"sp-low",role:"pitcher",position:"SP",overall:40,potential:50,age:25},
  ...[80,75,70,65,60,55].map((overall,i)=>({id:"sp-"+i,role:"pitcher",position:"SP",overall,potential:overall+5,age:25})),
  {id:"rp-low",role:"pitcher",position:"RP",overall:45,potential:50,age:25},{id:"rp-best",role:"pitcher",position:"RP",overall:85,potential:90,age:25}
 ];
 const m=e.management(players);
 assert.equal(m.lineup[0],"c-bat","la selección debe ponderar el perfil ofensivo y no solo overall");
 assert.ok(m.lineup.includes("of-2")&&m.lineup.includes("of-1")&&m.lineup.includes("of-3"));
 assert.ok(!m.lineup.includes("of-0"),"el cuarto jardinero queda como suplente");
 assert.deepEqual(Array.from(m.rotation),["sp-0","sp-1","sp-2","sp-3","sp-4"]);
 assert.deepEqual(Array.from(m.bullpen),["rp-best","rp-low"]);
 assert.ok(m.bench.includes("c-low"));
});
test("la CPU adapta el orden al bate a la mano del abridor rival sin alterar al equipo del usuario",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0],home=s.teams.find(team=>team.id===game.home),away=s.teams.find(team=>team.id===game.away);
 s.userTeamId=s.teams.find(team=>team.id!==home.id&&team.id!==away.id).id;
 const user=s.teams.find(team=>team.id===s.userTeamId),userLineup=user.lineup.slice(),userFielding={...user.fielding};
 const lineup=home.lineup.slice(),zBatter=home.players.find(player=>player.id===lineup[lineup.length-1]);
 for(const player of home.players.filter(item=>item.role==="position")){
  player.overall=70;player.attributes={contact:70,power:70,speed:70,defense:70};player.bats="D";
 }
 zBatter.bats="Z";
 const opposingStarter=away.players.find(player=>player.id===away.rotation[away.nextStarter]);opposingStarter.throws="D";
 e.startGameSession(s,game);
 assert.equal(home.lineup[0],zBatter.id,"el bateador zurdo debe ganar ventaja ante un abridor derecho");
 assert.deepEqual(user.lineup,userLineup,"la CPU no debe tocar la alineación del club del usuario");
 assert.equal(JSON.stringify(user.fielding),JSON.stringify(userFielding),"la CPU no debe tocar la defensa del club del usuario");
 assert.deepEqual(s.gameSession.lineupSnapshots[home.id].lineup,home.lineup);
});
test("una nueva partida permite elegir cualquiera de los 20 equipos como club del usuario",()=>{
 const e=engine(),initial=e.newState(),chosen=initial.teams[12].id,s=e.newState(chosen);
 assert.equal(s.userTeamId,chosen);
 assert.equal(s.teams.length,20);
 assert.equal(s.season,2027);
 assert.equal(s.round,0);
 assert.equal(s.teams.reduce((n,t)=>n+t.wins+t.losses,0),0);
});
test("el calendario asigna fechas y horarios reales a las 152 jornadas de 2027",()=>{
 const e=engine(),s=e.newState();
 assert.equal(s.schedule.length,152);
 assert.equal(s.schedule[0][0].date,"2027-02-02");
 assert.equal(s.schedule[0][0].startTime,"18:00");
 assert.equal(s.schedule[39][0].date,"2027-04-09");
 assert.equal(s.schedule[40][0].date,"2027-04-13");
 assert.equal(s.schedule[75][0].date,"2027-06-11");
 assert.equal(s.schedule[76][0].date,"2027-06-22");
 assert.equal(s.schedule[151][0].date,"2027-10-29");
 for(const round of s.schedule){
  assert.equal(round.length,10);
  assert.equal(new Set(round.flatMap(g=>[g.home,g.away])).size,20);
  assert.ok(round.every(g=>g.date===round[0].date&&g.startTime==="18:00"));
 }
 const session=e.startGameSession(s,s.schedule[0][0]);
 assert.equal(session.date,"2027-02-02");
 assert.equal(session.startTime,"18:00");
});
test("calendario: cada pareja juega ocho veces y cada club termina con 76 localías",()=>{
 const state=engine().newState(),gamesByPair=new Map(),gamesByClub=new Map();
 state.teams.forEach(team=>gamesByClub.set(team.id,{games:0,home:0,away:0}));
 for(const round of state.schedule){
  assert.equal(round.length,10);
  const participants=new Set();
  for(const game of round){
   participants.add(game.home);participants.add(game.away);
   const home=gamesByClub.get(game.home),away=gamesByClub.get(game.away);
   assert.ok(home&&away,"cada partido debe usar equipos registrados");
   home.games++;home.home++;away.games++;away.away++;
   const key=[game.home,game.away].sort().join("|");
   const pair=gamesByPair.get(key)||{games:0,home:{}};
   pair.games++;pair.home[game.home]=(pair.home[game.home]||0)+1;
   gamesByPair.set(key,pair);
  }
  assert.equal(participants.size,20,"cada club debe jugar exactamente una vez por jornada");
 }
 assert.equal(gamesByPair.size,190,"cada pareja de clubes debe enfrentarse");
 for(const [key,pair] of gamesByPair){
  assert.equal(pair.games,8,"la pareja "+key+" debe jugar ocho partidos");
  assert.deepEqual(Object.values(pair.home).sort((a,b)=>a-b),[4,4],"la pareja "+key+" debe repartir la localía");
 }
 for(const [id,record] of gamesByClub){
  assert.equal(record.games,152,id+" debe disputar 152 juegos");
  assert.equal(record.home,76,id+" debe tener 76 juegos de local");
  assert.equal(record.away,76,id+" debe tener 76 juegos de visitante");
 }
});
test("el calendario usa el año de cada nueva temporada",()=>{
 const e=engine(),s=e.newState();
 assert.equal(s.season,2027);
 assert.equal(s.schedule[0][0].date,"2027-02-02");
 s.round=152;
 e.newSeason(s);
 assert.equal(s.season,2028);
 assert.equal(s.schedule[0][0].date,"2028-02-08");
 assert.equal(s.schedule[39][0].date,"2028-04-14");
 assert.equal(s.schedule[75][0].date,"2028-06-16");
 assert.ok(s.schedule.flat().every(game=>[2,3,4,5].includes(new Date(game.date+"T00:00:00Z").getUTCDay())),"todos los juegos deben quedar de martes a viernes");
 s.round=152;
 e.newSeason(s);
 assert.equal(s.season,2029);
 assert.equal(s.schedule[0][0].date,"2029-02-06");
 assert.equal(s.schedule[75][0].date,"2029-06-15");
 assert.ok(s.schedule.flat().every(game=>[2,3,4,5].includes(new Date(game.date+"T00:00:00Z").getUTCDay())),"la temporada 2029 también debe jugarse de martes a viernes");
});

test("saveStatus detecta equipos, jugadores y calendarios malformados antes de permitir reemplazar un guardado",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage);let s=e.newState();
 s.teams[4]=null;storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure");
 assert.equal(e.load(),null);
 s.teams[4]=s.teams[3];storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure");
 s.teams[4]=JSON.parse(JSON.stringify(s.teams[3]));
 s.teams[4].id="duplicate-team";
 s.teams[4].players[0]=null;
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","una plantilla con un jugador nulo debe proteger el guardado");
 assert.equal(e.load(),null);
 s=e.newState();
 s.teams[0].players=[];
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","una plantilla vacía no debe considerarse un guardado válido");
 s=e.newState();
 s.teams[0].players[0].id=s.teams[1].players[0].id;
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","no debe aceptar IDs de jugador duplicados entre plantillas");
 s=e.newState();
 s.userTeamId="club-inexistente";storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","no debe aceptar una franquicia seleccionada que no existe");
 assert.equal(e.load(),null);
 s=e.newState();
 delete s.userTeamId;storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","una partida sin franquicia seleccionada debe considerarse dañada");
 assert.equal(e.load(),null,"el cargador también debe rechazar una partida sin franquicia seleccionada");
 s=e.newState();
 s.schedule[0][0].home="club-inexistente";
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","no debe aceptar partidos que referencian equipos inexistentes");
 s=e.newState();
 s.schedule[0][1].home=s.schedule[0][0].home;
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"invalid-structure","cada equipo debe aparecer una sola vez por jornada");
});
test("saveStatus y load rechazan sesiones Gamecast malformadas y aceptan sesiones especiales",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage);let s=e.newState();
 s.roundSessions=[null];storage.value=JSON.stringify(s);
 assert.equal(e.validateGameSessions(s),false);
 assert.equal(e.saveStatus().status,"valid","una sesión nula debe descartarse sin invalidar la partida");
 assert.ok(e.load(),"el resto de la partida debe cargarse tras descartar la sesión nula");
 s=e.newState();s.roundSessions={};storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid","un contenedor de sesiones inválido debe sanearse");
 assert.ok(e.load(),"un contenedor inválido no debe impedir cargar la partida");
 s=e.newState();s.gameSession={homeId:"same-team",awayId:"same-team"};storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid","un enfrentamiento Gamecast inválido debe descartarse");
 assert.ok(e.load(),"la partida debe sobrevivir a un enfrentamiento Gamecast inválido");
 s=e.newState();s.gameSession={homeId:"home",awayId:"away",pitchingState:[]};storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid","un estado de pitcheo inválido debe descartar solo Gamecast");
 assert.ok(e.load(),"el guardado debe cargar sin el partido dañado");
 s=e.newState();const game=s.schedule[0][0];e.startGameSession(s,game);
 assert.equal(e.validateGameSessions(s),true,"las diez sesiones de una jornada normal deben ser válidas");
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid");
 assert.ok(e.load(),"una jornada Gamecast válida debe poder cargarse");
 s=e.newState();
 s.gameSession={homeId:"allstar-group-a",awayId:"allstar-group-b",pitchingState:{"allstar-group-a":{},"allstar-group-b":{}},result:null};
 assert.equal(e.validateGameSessions(s),true,"las sesiones especiales pueden usar IDs temporales ajenos a los 20 clubes");
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid");
 assert.ok(e.load(),"una sesión especial válida debe poder cargarse");
 s=e.newState();s.gameSession=null;s.roundSessions=[];storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid","los guardados sin partido activo deben seguir siendo válidos");
 s=e.newState();
 const scheduled=s.schedule[0][0],other=s.schedule[0][1];
 e.startGameSession(s,scheduled);
 s.gameSession={...s.gameSession,homeId:"orphan-home",awayId:"orphan-away"};
 assert.equal(e.validateGameSessions(s),false,"el partido principal debe pertenecer a roundSessions");
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid","una sesión principal huérfana debe descartarse");
 assert.ok(e.load(),"una sesión huérfana no debe invalidar la partida");
 s=e.newState();
 e.startGameSession(s,s.schedule[0][0]);
 s.gamecastEvent="all-star";
 s.midseasonBreak={allStar:{session:{...s.gameSession,pitchingState:null},teams:[]}};
 assert.equal(e.validateGameSessions(s),false,"la sesión anidada del Juego de Estrellas también debe validarse");
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid","la sesión All-Star dañada debe descartarse");
 assert.ok(e.load(),"la sesión All-Star dañada no debe impedir cargar la liga");
 s.midseasonBreak.allStar.session={...s.gameSession,homeId:"allstar-A",awayId:"allstar-B"};
 assert.equal(e.validateGameSessions(s),false,"la sesión anidada no puede discrepar de la sesión activa del All-Star");
});
test("el saneamiento conserva el guardado y descarta sesiones de All-Star y playoffs inválidas",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),makeActive=()=>{const state=e.newState();e.startGameSession(state,state.schedule[0][0]);return state;};
 const allStar=makeActive(),badAllStar={...allStar.gameSession,pitchingState:null};
 allStar.gamecastEvent="all-star";
 allStar.midseasonBreak={allStar:{session:badAllStar,teams:allStar.teams}};
 allStar.gameSession=badAllStar;allStar.roundSessions=[badAllStar];
 const allStarResult=e.sanitizeGameSessions(allStar);
 assert.ok(allStarResult.discarded.some(label=>label.includes("Estrellas")));
 assert.equal(allStar.gameSession,null);
 assert.equal(allStar.midseasonBreak.allStar.session,undefined);
 assert.equal(allStar.teams.length,20,"el saneamiento no debe tocar los clubes");
 storage.value=JSON.stringify(allStar);
 assert.equal(e.saveStatus().status,"valid");
 assert.ok(e.load(),"la partida debe cargar sin la sesión All-Star rota");
 const playoffs=makeActive(),badPlayoff={...playoffs.gameSession,homeId:"missing-playoff-team"};
 playoffs.gamecastEvent="postseason";playoffs.gamecastSeriesId="series-a";
 playoffs.gamecastWrapper={teams:playoffs.teams};playoffs.gamecastTeams=playoffs.teams;
 playoffs.gameSession=badPlayoff;playoffs.roundSessions=[badPlayoff];
 const playoffResult=e.sanitizeGameSessions(playoffs);
 assert.ok(playoffResult.discarded.includes("playoffs"));
 assert.equal(playoffs.gameSession,null);
 assert.equal(playoffs.gamecastWrapper,null);
 assert.equal(playoffs.gamecastEvent,null);
 assert.equal(playoffs.teams.length,20);
 storage.value=JSON.stringify(playoffs);
 assert.equal(e.saveStatus().status,"valid");
 assert.ok(e.load(),"la partida debe cargar sin el Gamecast de playoffs roto");
});
test("el estado de partido imposible descarta solo el Gamecast activo",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),save=e.newState();
 e.startGameSession(save,save.schedule[0][0]);
 save.gameSession.inning=0;
 storage.value=JSON.stringify(save);
 assert.equal(e.saveStatus().status,"valid");
 const loaded=e.load();
 assert.ok(loaded,"el guardado debe recuperarse");
 assert.equal(loaded.gameSession,null,"el partido con entrada cero debe descartarse");
 assert.equal(loaded.teams.length,20);
});
test("el saneamiento de importación elimina solo la sesión inválida",()=>{
 const e=engine(),save=e.newState();
 save.gameSession={homeId:"missing-home",awayId:"missing-away",pitchingState:{}};
 save.roundSessions=[];
 const originalTeams=save.teams.length,originalGames=save.schedule.length;
 const result=e.sanitizeGameSessions(save);
 assert.equal(result.discarded.length,1);
 assert.equal(save.gameSession,null);
 assert.equal(save.teams.length,originalTeams);
 assert.equal(save.schedule.length,originalGames);
 assert.equal(e.validateGameSessions(save),true);
});
test("saveStatus y load rechazan halfState malformado sin exigirlo en guardados antiguos",()=>{
  const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
  const e=engine(storage),makeState=()=>{
   const s=e.newState();
   e.startGameSession(s,s.schedule[0][0]);
   return s;
  };
  const corruptions=[
   session=>{session.halfState={outs:0,bases:"no-es-un-array",unearnedRunners:[]};},
   session=>{session.halfState={outs:0,bases:[null,null,null],unearnedRunners:{}};},
   session=>{session.halfState={outs:0,bases:[null,{id:""},null],unearnedRunners:[]};},
   session=>{session.halfState=[];},
   session=>{session.halfState={outs:0,unearnedRunners:[]};}
  ];
  for(const corrupt of corruptions){
   const s=makeState();
   corrupt(s.gameSession);
   storage.value=JSON.stringify(s);
   assert.equal(e.validateGameSessions(s),false,"halfState malformado debe rechazarse");
   assert.equal(e.saveStatus().status,"valid","halfState dañado debe descartarse sin perder la partida");
   assert.ok(e.load(),"load debe recuperar el save sin la sesión dañada");
  }
  const legacy=makeState();
  legacy.roundSessions.forEach(session=>{delete session.halfState;});
  delete legacy.gameSession.halfState;
  storage.value=JSON.stringify(legacy);
  assert.equal(e.validateGameSessions(legacy),true,"los guardados sin halfState deben seguir siendo válidos");
  assert.equal(e.saveStatus().status,"valid");
  assert.ok(e.load(),"los guardados legacy sin halfState deben cargar");
});

test("saveStatus y load validan snapshots de alineación sin romper guardados legacy",()=>{
  const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
  const e=engine(storage),makeSession=()=>{
   const s=e.newState();
   e.startGameSession(s,s.schedule[0][0]);
   return s;
  };
  const corruptions=[
   session=>{delete session.lineupSnapshots[session.homeId];},
   session=>{session.lineupSnapshots[session.homeId].lineup={};},
   session=>{const lineup=session.lineupSnapshots[session.homeId].lineup;lineup[1]=lineup[0];},
   session=>{session.lineupSnapshots[session.awayId].fielding=[];},
   session=>{const fielding=session.lineupSnapshots[session.homeId].fielding;fielding[Object.keys(fielding)[0]]="";}
  ];
  for(const corrupt of corruptions){
   const s=makeSession();
   corrupt(s.gameSession);
   storage.value=JSON.stringify(s);
   assert.equal(e.validateGameSessions(s),false,"un snapshot de alineación malformado debe rechazarse");
   assert.equal(e.saveStatus().status,"valid","snapshots dañados deben descartar solo la sesión");
   assert.ok(e.load(),"load debe conservar el progreso sin el Gamecast dañado");
  }
  const legacy=makeSession();
  legacy.roundSessions.forEach(session=>{delete session.lineupSnapshots;});
  delete legacy.gameSession.lineupSnapshots;
  storage.value=JSON.stringify(legacy);
  assert.equal(e.validateGameSessions(legacy),true,"los guardados antiguos sin snapshots deben seguir siendo válidos");
  assert.equal(e.saveStatus().status,"valid");
  assert.ok(e.load(),"las partidas legacy deben seguir cargando");
 });
 
test("las partidas guardadas antiguas reciben fechas sin perder su progreso",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState();
 s.round=12;s.schedule.forEach(games=>games.forEach(game=>{delete game.date;delete game.startTime;}));
 storage.value=JSON.stringify(s);
 const loaded=e.load();
 assert.equal(loaded.round,12);
 assert.equal(loaded.schedule[0][0].date,"2027-02-02");
 assert.equal(loaded.schedule[40][0].date,"2027-04-13");
 assert.equal(loaded.schedule[0][0].startTime,"18:00");
});
test("la migración de fechas conserva el primer martes en temporadas posteriores",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState();
 s.season=2028;
 // Se conservan los cruces del guardado antiguo y se eliminan sus fechas/horarios.
 s.schedule.forEach(games=>games.forEach(game=>{delete game.date;delete game.startTime;}));
 s.round=12;storage.value=JSON.stringify(s);
 const loaded=e.load();
 assert.equal(loaded.schedule[0][0].date,"2028-02-08");
 assert.equal(loaded.schedule[39][0].date,"2028-04-14");
 assert.equal(loaded.schedule[40][0].date,"2028-04-18");
 assert.equal(loaded.schedule[75][0].date,"2028-06-16");
 assert.ok(loaded.schedule.flat().every(game=>[2,3,4,5].includes(new Date(game.date+"T00:00:00Z").getUTCDay())));
});
test("migra guardados antiguos de 76 jornadas sin perder resultados ni eventos",()=>{
 const e=engine(),s=e.newState(),legacy=s.schedule.slice(0,76).map(round=>round.map(game=>({...game})));
 legacy.forEach((round,index)=>round.forEach(game=>{game.date="2027-04-20";game.startTime="18:00";}));
 s.schedule=legacy;s.round=40;s.played={39:[{homeRuns:3,awayRuns:2}]};
 s.midseasonBreak={season:s.season,afterGames:40,completed:true,phase:"complete"};
 assert.equal(e.migrateSchedule(s),s);
 assert.equal(s.schedule.length,152);
 assert.equal(s.round,40);
 assert.deepEqual(JSON.parse(JSON.stringify(s.played)),{39:[{homeRuns:3,awayRuns:2}]});
 assert.equal(s.schedule[39][0].date,"2027-04-20");
 assert.equal(s.schedule[76][0].date,"2027-06-22");
 assert.equal(s.midseasonBreak.afterGames,40);
 s.round=76;e.startMidseasonBreak(s);
 assert.equal(s.midseasonBreak.afterGames,76);
 assert.equal(s.midseasonBreakHistory.length,1);
 assert.equal(s.midseasonBreakHistory[0].afterGames,40);
});
test("al cargar una carrera antigua en la jornada 76 se abre la nueva pausa central",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState();
 s.schedule=s.schedule.slice(0,76);s.round=76;
 s.midseasonBreak={season:s.season,afterGames:40,completed:true,phase:"complete"};
 storage.value=JSON.stringify(s);
 assert.equal(e.saveStatus().status,"valid");
 const loaded=e.load();
 assert.ok(loaded);
 assert.equal(loaded.schedule.length,152);
 assert.equal(loaded.round,76);
 assert.equal(loaded.midseasonBreak.afterGames,76);
 assert.equal(loaded.midseasonBreakHistory.length,1);
 assert.equal(loaded.midseasonBreakHistory[0].afterGames,40);
});
test("una temporada antigua de 76 juegos ya en playoffs se archiva al iniciar el siguiente año",()=>{
 const e=engine(),s=e.newState(),previousSeason=s.season,champion=s.teams[0];
 s.schedule=s.schedule.slice(0,76);s.round=76;s.postseason={champion:champion.id,round:"Campeón"};
 e.migrateSchedule(s);
 assert.equal(s.legacySeasonLength,76);
 assert.equal(s.schedule.length,152);
 e.newSeason(s);
 assert.equal(s.season,previousSeason+1);
 assert.equal(s.round,0);
 assert.equal(s.legacySeasonLength,null);
 assert.equal(s.schedule.length,152);
 assert.equal(s.lastArchivedSeason,previousSeason);
});
test("managers: cada entrenador recibe atributos propios y persistentes",()=>{
 const e=engine(),s=e.newState(),manager=s.teams[0].currentManager;
 for(const key of ["bullpenManagement","offensiveStrategy","playerDevelopment"]){
  assert.ok(manager.skills[key]>=35&&manager.skills[key]<=95);
 }
 const original={...manager.skills};
 const loaded=e.managerCareerHistory(s).find(item=>item.id===manager.id);
 assert.deepEqual(JSON.parse(JSON.stringify(loaded.skills)),JSON.parse(JSON.stringify(original)));
});
test("managers: la selección del bullpen pondera calidad, fatiga, marcador y habilidad del manager",()=>{
 const e=engine(),manager={skills:{bullpenManagement:90}};
 const rested={id:"rested",role:"pitcher",position:"RP",overall:65,pitchingFatigue:5,attributes:{control:65,velocity:65,movement:65}};
 const tiredElite={id:"tired-elite",role:"pitcher",position:"RP",overall:90,pitchingFatigue:85,attributes:{control:90,velocity:90,movement:90}};
 const restedProfile=e.bullpenDecisionProfile(rested,manager,7,1,2);
 const tiredProfile=e.bullpenDecisionProfile(tiredElite,manager,7,1,2);
 assert.ok(restedProfile.score>0&&tiredProfile.score>0);
 assert.ok(restedProfile.fatiguePenalty<tiredProfile.fatiguePenalty);
 const closer={id:"closer",role:"pitcher",position:"CP",overall:70,pitchingFatigue:10,attributes:{control:70,velocity:70,movement:70}};
 const middle={id:"middle",role:"pitcher",position:"RP",overall:70,pitchingFatigue:10,attributes:{control:70,velocity:70,movement:70}};
 assert.ok(e.bullpenDecisionProfile(closer,manager,9,2,0).score>e.bullpenDecisionProfile(middle,manager,9,2,0).score);
 assert.equal(e.bullpenDecisionProfile(closer,manager,6,2,0).closerBonus,0);
 assert.equal(e.bullpenDecisionProfile(closer,manager,9,2,0).closerBonus,12);
 const elite=e.bullpenDecisionProfile(rested,{skills:{bullpenManagement:95}},7,0,0);
 const weak=e.bullpenDecisionProfile(rested,{skills:{bullpenManagement:35}},7,0,0);
 assert.ok(elite.fatiguePenalty<weak.fatiguePenalty);
});
test("IA de instalaciones: reconstrucción prioriza academia y training sin abandonar las otras ventanas",()=>{
 const e=engine();
 const rebuild=e.aiFacilityTargets("rebuild"),contend=e.aiFacilityTargets("contend"),medio=e.aiFacilityTargets("medio");
 assert.equal(rebuild.academy,6);assert.equal(rebuild.training,6);
 assert.equal(contend.academy,5);assert.equal(contend.training,5);
 assert.equal(medio.academy,4);assert.equal(medio.training,4);
});
test("mercado IA: un hueco claro activa intentos casi deterministas y prioriza el cerrador",()=>{
 const e=engine(),gaps={closerGap:true,priority:.38};
 assert.ok(e.aiMarketActivityChance(10,gaps)>=.8);
 assert.ok(e.aiMarketActivityChance(10,{priority:0})<.2);
 assert.ok(e.aiFreeAgentActivityChance(10,gaps)>=.18,"los clubes con carencias deben buscar agentes libres con mayor iniciativa");
 assert.ok(e.aiFreeAgentActivityChance(10,gaps)<=.5,"la iniciativa debe conservar un límite para evitar fichajes indiscriminados");
 assert.ok(e.aiFreeAgentActivityChance(10,{priority:0})<=.12,"los clubes completos deben mantener una actividad baja");
 const rp={id:"rp-hole",role:"pitcher",position:"RP",overall:70},club={players:[rp],bullpen:[rp.id],rotation:[]};
 assert.equal(e.aiClubPositionNeed(club,rp),36,"la ausencia de cerrador debe elevar la urgencia de cualquier refuerzo de bullpen");
 const cpCandidate={need:36,incoming:{position:"CP",overall:70,potential:72},old:{overall:65,potential:65},fit:70,price:500000};
 const rpCandidate={need:36,incoming:{position:"RP",overall:82,potential:82},old:{overall:65,potential:65},fit:82,price:400000};
 assert.ok(e.aiMarketCandidateCompare(cpCandidate,rpCandidate,"contend",gaps)<0,"el contendiente debe preferir cubrir el hueco de cerrador antes que una mejora general de RP");
});
test("IA CPU: identifica huecos claros de cerrador y eleva la prioridad del mercado",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id!==s.userTeamId);
 const closer=club.players.find(player=>player.role==="pitcher"&&player.position==="CP");
 assert.ok(closer);closer.overall=80;
 const complete=e.aiClubRosterGaps(club);assert.equal(complete.closerGap,false);
 const weakened={...club,bullpen:club.bullpen.filter(id=>id!==closer.id)};
 const gaps=e.aiClubRosterGaps(weakened);
 assert.equal(gaps.closerGap,true);
 assert.ok(gaps.priority>complete.priority);
});
test("IA de bullpen: guarda carga de lanzamientos y apariciones recientes por pitcher",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id!==s.userTeamId),rp=club.players.find(player=>player.role==="pitcher"&&player.position==="RP");
 e.applyPitchingWorkload([club],{[club.id]:{pitchesByPitcher:{[rp.id]:24}}});
 e.applyPitchingWorkload([club],{[club.id]:{pitchesByPitcher:{}}});
 const history=club.recentPitcherUsage[rp.id].games;
 assert.deepEqual(JSON.parse(JSON.stringify(history)),[{pitches:24,appearances:1},{pitches:0,appearances:0}]);
});
test("IA de alineación: la racha de los últimos cinco partidos mejora los puestos centrales",()=>{
 const e=engine(),positions=["C","1B","2B","3B","SS","OF","OF","OF","DH"];
 const players=positions.map((position,index)=>({id:"form-"+index,role:"position",position,overall:70,attributes:{contact:70,power:70,speed:65,defense:70}}));
 const hot=players[5],cold=players[6];
 [players[0],players[4]].forEach(player=>{player.attributes.contact=95;player.attributes.speed=95;});
 hot.recentFormGames=Array.from({length:5},()=>({season:2027,stats:{AB:5,H:4,HR:1,PA:6,BB:1}}));
 cold.recentFormGames=Array.from({length:5},()=>({season:2027,stats:{AB:5,H:0,HR:0,PA:5,BB:0}}));
 const hotForm=e.aiPlayerRecentForm(hot),coldForm=e.aiPlayerRecentForm(cold);
 assert.ok(hotForm.available&&hotForm.score>coldForm.score);
 const team={id:"cpu-form",players,lineup:[],fielding:{},bench:[]};
 const first=e.buildCpuLineup(team,null,"human").lineup.slice(),hotSlot=first.indexOf(hot.id),coldSlot=first.indexOf(cold.id);
 assert.ok(hotSlot>=2&&hotSlot<=4,"la racha ofensiva debe poder llevar al bateador a los puestos 3–5");
 assert.ok(hotSlot<coldSlot,"el bateador en caliente debe quedar por delante del equivalente en frío");
 e.buildCpuLineup(team,null,"human");
 assert.deepEqual(team.lineup,first,"la señal reciente debe ser estable y determinista");
});
test("forma reciente: registra el rendimiento por partido y conserva solo los últimos cinco",()=>{
 const e=engine(),state=e.newState(),club=state.teams.find(team=>team.id!==state.userTeamId);
 const player=club.players.find(item=>item.role==="position"&&club.lineup.includes(item.id));
 let played=0;
 for(const games of state.schedule){
  const game=games.find(item=>item.home===club.id||item.away===club.id);
  if(!game)continue;
  e.play(state,game);played++;
  if(played===6)break;
 }
 assert.equal(played,6);
 assert.equal(player.recentFormGames.length,5,"la ventana de forma no debe superar cinco partidos");
 assert.ok(player.recentFormGames.every(game=>game.season===state.season));
 assert.ok(player.recentFormGames.some(game=>Number(game.stats.AB)>0||Number(game.stats.PA)>0));
});
test("rotación CPU: omite un abridor cargado y elige el SP sano más fresco",()=>{
 const e=engine(),pitcher=(id,fatigue)=>({id,role:"pitcher",position:"SP",overall:75,pitchingFatigue:fatigue,attributes:{stamina:75,control:70,velocity:70,movement:70}});
 const tired=pitcher("sp-tired",82),fresh=pitcher("sp-fresh",8),middle=pitcher("sp-middle",24);
 const team={id:"cpu-rotation",players:[tired,fresh,middle],rotation:[tired.id,fresh.id,middle.id],nextStarter:0,recentPitcherUsage:{[tired.id]:{games:[{pitches:82,appearances:1},{pitches:24,appearances:1},{pitches:0,appearances:0}]}}};
 const decision=e.selectCpuStartingPitcher(team);
 assert.equal(decision.pitcher.id,fresh.id);
 assert.equal(decision.rotationIndex,1);
 assert.equal(decision.skipped,true);
 assert.match(decision.reason,/fatiga alta|uso reciente excesivo|carga acumulada/);
});
test("rotación CPU: no selecciona abridores lesionados y respeta la rotación si está fresca",()=>{
 const e=engine(),first={id:"sp-first",role:"pitcher",position:"SP",overall:75,pitchingFatigue:10},second={id:"sp-second",role:"pitcher",position:"SP",overall:74,pitchingFatigue:0},injured={id:"sp-injured",role:"pitcher",position:"SP",overall:90,pitchingFatigue:0,injury:{gamesRemaining:4}};
 const team={id:"cpu-rotation",players:[first,second,injured],rotation:[first.id,injured.id,second.id],nextStarter:0};
 assert.equal(e.selectCpuStartingPitcher(team).pitcher.id,first.id,"una rotación fresca conserva su turno");
 team.nextStarter=1;
 assert.equal(e.selectCpuStartingPitcher(team).pitcher.id,second.id,"un abridor lesionado debe saltarse y dar paso al brazo más fresco");
});
test("rotación CPU: playoffs omite antes a un abridor con carga reciente",()=>{
 const e=engine(),first={id:"sp-post",role:"pitcher",position:"SP",overall:80,pitchingFatigue:60},fresh={id:"sp-rest",role:"pitcher",position:"SP",overall:76,pitchingFatigue:5};
 const team={id:"cpu-post-rotation",players:[first,fresh],rotation:[first.id,fresh.id],nextStarter:0,recentPitcherUsage:{[first.id]:{games:[{pitches:40,appearances:1}]}}};
 assert.equal(e.selectCpuStartingPitcher(team,false).pitcher.id,first.id);
 const postseason=e.selectCpuStartingPitcher(team,true);
 assert.equal(postseason.pitcher.id,fresh.id);
 assert.equal(postseason.skipped,true);
});
test("IA de bullpen: acorta una salida del abridor en un playoff cerrado",()=>{
 const e=engine(),sp={id:"sp",role:"pitcher",position:"SP",overall:78,pitchingFatigue:10,attributes:{control:75,velocity:75,movement:75}},rp={id:"rp",role:"pitcher",position:"RP",overall:74,pitchingFatigue:0,attributes:{control:75,velocity:75,movement:75}};
 const team={id:"cpu",players:[sp,rp],rotation:[sp.id],bullpen:[rp.id],currentManager:{skills:{bullpenManagement:60}}};
 const regular={cpu:{pitcherId:sp.id,pitches:72,used:[],pitchesByPitcher:{}}};
 const postseason={cpu:{pitcherId:sp.id,pitches:72,used:[],pitchesByPitcher:{}},postseason:true,eliminationGame:false};
 assert.equal(e.selectPitcher(team,6,1,regular,0).id,sp.id);
 assert.equal(e.selectPitcher(team,6,1,postseason,0).id,rp.id);
});
test("mercado: protege cerrador y rotación de un contendiente con huecos críticos",()=>{
 const e=engine(),closer={id:"cp-gap",name:"CP",role:"pitcher",position:"CP",overall:60,potential:65,age:30},starter={id:"sp-gap",name:"SP",role:"pitcher",position:"SP",overall:60,potential:65,age:30};
 const club={id:"contender-gaps",players:[closer,starter],bullpen:[closer.id],rotation:[starter.id],lineup:[],bench:[]},gaps=e.aiClubRosterGaps(club);
 assert.equal(gaps.closerGap,true);assert.equal(gaps.rotationGap,true);
 assert.equal(e.aiPlayerSaleTerms(club,closer,"contend").protected,true);
 assert.equal(e.aiPlayerSaleTerms(club,starter,"contend").protected,true);
 assert.equal(e.aiPlayerSaleTerms(club,closer,"rebuild").protected,false,"un club en reconstrucción conserva libertad para vender veteranos");
});
test("mercado: prioriza catcher y shortstop cuando la defensa premium está rota",()=>{
 const e=engine(),players=[{id:"c",role:"position",position:"C",overall:50},{id:"ss",role:"position",position:"SS",overall:52},{id:"1b",role:"position",position:"1B",overall:70},{id:"2b",role:"position",position:"2B",overall:70},{id:"3b",role:"position",position:"3B",overall:70},{id:"lf",role:"position",position:"LF",overall:70},{id:"cf",role:"position",position:"CF",overall:70},{id:"rf",role:"position",position:"RF",overall:70},{id:"dh",role:"position",position:"DH",overall:70}];
 const club={id:"premium-gaps",players,lineup:players.map(player=>player.id),rotation:[],bullpen:[],bench:[]},gaps=e.aiClubRosterGaps(club);
 assert.equal(gaps.catcherGap,true);assert.equal(gaps.shortstopGap,true);assert.equal(gaps.premiumPositionGap,true);
 assert.ok(e.aiClubPositionNeed(club,{role:"position",position:"C",overall:65})>e.aiClubPositionNeed(club,{role:"position",position:"1B",overall:65}));
 const sp={need:10,incoming:{position:"SP",overall:70,potential:70},old:{overall:70,potential:70},price:100,fit:10},rp={need:10,incoming:{position:"RP",overall:80,potential:80},old:{overall:70,potential:70},price:100,fit:10};
 assert.ok(e.aiMarketCandidateCompare(sp,rp,"contend",{rotationGap:true})<0);
});
test("Gamecast: expone decisiones CPU en una línea y evita duplicados",()=>{
 const e=engine(),session={decisionEvents:[]},event={type:"pitcher",teamId:"cpu",playerId:"cp",inning:9,half:"T",reason:"situación de salvamento",message:"La CPU cambia al cerrador."};
 const recorded=e.recordGamecastDecision(session,event);
 assert.equal(recorded.message,event.message);
 assert.equal(session.lastDecisionEvent.id,recorded.id);
 assert.equal(session.decisionEvents.length,1);
 assert.equal(e.recordGamecastDecision(session,event),null,"la misma decisión no debe repetirse");
 assert.equal(session.decisionEvents.length,1);
});
test("Gamecast: muestra cuando la CPU salta un abridor por fatiga",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[state.round].find(item=>item.home!==state.userTeamId&&item.away!==state.userTeamId);
 assert.ok(game,"debe existir un partido entre equipos CPU");
 const home=state.teams.find(team=>team.id===game.home),starterId=home.rotation[home.nextStarter||0],starter=home.players.find(player=>player.id===starterId);
 starter.pitchingFatigue=95;
 home.recentPitcherUsage=home.recentPitcherUsage||{};
 home.recentPitcherUsage[starterId]={games:[{pitches:90,appearances:2},{pitches:30,appearances:1}]};
 const session=e.startGameSession(state,game),event=session.decisionEvents.find(item=>item.type==="starter");
 assert.ok(event,"el salto debe llegar a la sesión");
 assert.ok(event.message.includes(starter.name));
 assert.match(event.message,/fatiga|uso reciente|carga acumulada/);
});
test("IA de bullpen: descansa al cerrador utilizado recientemente si hay relevo fresco en salvamento normal",()=>{
 const e=engine(),cp={id:"cp-recent",role:"pitcher",position:"CP",overall:76,pitchingFatigue:5,throws:"D",attributes:{control:75,velocity:75,movement:75}},rp={id:"rp-fresh",role:"pitcher",position:"RP",overall:76,pitchingFatigue:5,throws:"Z",attributes:{control:75,velocity:75,movement:75}};
 const team={id:"cpu",players:[cp,rp],bullpen:[cp.id,rp.id],currentManager:{skills:{bullpenManagement:80}},recentPitcherUsage:{[cp.id]:{games:[{pitches:28,appearances:1},{pitches:0,appearances:0},{pitches:0,appearances:0}]}}};
 assert.equal(e.bestAvailableReliever(team,[],"ANY",{inning:9,lead:2}).id,rp.id);
 const extreme=e.bullpenDecisionProfile(cp,team.currentManager,10,1,2,{recentPitches:28,recentAppearances:1});
 const normal=e.bullpenDecisionProfile(cp,team.currentManager,9,2,0,{recentPitches:28,recentAppearances:1});
 assert.ok(extreme.recentPenalty<normal.recentPenalty,"el leverage extremo permite utilizar el brazo pese al desgaste reciente");
});
test("IA de bullpen: el matchup de mano se aplica al comparar relevistas",()=>{
 const e=engine(),left={id:"left",role:"pitcher",position:"RP",overall:70,pitchingFatigue:0,throws:"Z",attributes:{control:70,velocity:70,movement:70}},right={id:"right",role:"pitcher",position:"RP",overall:70,pitchingFatigue:0,throws:"D",attributes:{control:70,velocity:70,movement:70}},batter={id:"batter",role:"position",bats:"D"};
 const team={id:"cpu",players:[left,right],bullpen:[right.id,left.id],currentManager:{skills:{bullpenManagement:60}}};
 assert.equal(e.bestAvailableReliever(team,[],"RP",{inning:7,lead:0,opposingBatter:batter}).id,left.id);
});
test("IA de bullpen: protege cerrador y setup con carga reciente en playoffs no eliminatorios",()=>{
 const e=engine(),cp={id:"cp-post",role:"pitcher",position:"CP",overall:80,pitchingFatigue:15,attributes:{control:80,velocity:80,movement:80}};
 const regular=e.bullpenDecisionProfile(cp,null,9,2,0,{recentPitches:28,recentAppearances:1});
 const postseason=e.bullpenDecisionProfile(cp,null,9,2,0,{recentPitches:28,recentAppearances:1,postseason:true,eliminationGame:false});
 const elimination=e.bullpenDecisionProfile(cp,null,9,2,0,{recentPitches:28,recentAppearances:1,postseason:true,eliminationGame:true});
 assert.ok(postseason.postseasonRestPenalty>0);
 assert.ok(postseason.score<regular.score,"en playoffs no eliminatorios debe priorizarse el descanso del cerrador cargado");
 assert.equal(elimination.postseasonRestPenalty,0,"en eliminación se permite utilizar el mejor brazo disponible");
});
test("IA de pinch-hit: postseason reduce el umbral y la eliminación aumenta la agresividad",()=>{
 const e=engine(),current={overall:70,attributes:{contact:65,power:65,speed:55}},candidate={overall:72,attributes:{contact:70,power:70,speed:60}},pitcher={throws:"D"};
 const regular=e.pinchHitDecisionProfile(current,candidate,pitcher,{inning:8,outs:1,bases:[null,null,null],offenseRuns:2,defenseRuns:2});
 const postseason=e.pinchHitDecisionProfile(current,candidate,pitcher,{inning:8,outs:1,bases:[null,null,null],offenseRuns:2,defenseRuns:2,postseason:true});
 const elimination=e.pinchHitDecisionProfile(current,candidate,pitcher,{inning:8,outs:1,bases:[null,null,null],offenseRuns:2,defenseRuns:2,postseason:true,eliminationGame:true});
 assert.ok(postseason.threshold<regular.threshold);
 assert.ok(elimination.threshold<postseason.threshold);
});
test("managers: la gestión del bullpen cambia moderadamente el umbral de relevo",()=>{
 const e=engine();
 const elite=e.managerBullpenFatigueThreshold({skills:{bullpenManagement:95}});
 const weak=e.managerBullpenFatigueThreshold({skills:{bullpenManagement:35}});
 assert.ok(elite<weak);
 assert.ok(elite>=64&&weak<=76);
 assert.equal(e.managerBullpenFatigueThreshold({skills:{bullpenManagement:60}}),70);
});
test("la IA de corrido aumenta intentos cuando va perdiendo al final del partido",()=>{
 const e=engine(),tactics=e.strategyProfile("balanced",{skills:{offensiveStrategy:60}});
 const normal=e.stealDecisionProfile(tactics,3,0,5,1,78,60);
 const comeback=e.stealDecisionProfile(tactics,9,0,2,4,78,60);
 const protecting=e.stealDecisionProfile(tactics,9,0,4,1,78,60);
 assert.ok(comeback.attemptChance>normal.attemptChance);
 assert.ok(protecting.attemptChance<normal.attemptChance);
 assert.equal(comeback.urgency,.025);
 assert.equal(protecting.urgency,-.01);
});
test("la IA de corrido pondera outs, velocidad y defensa del receptor",()=>{
 const e=engine(),tactics=e.strategyProfile("balanced",{skills:{offensiveStrategy:60}});
 const standard=e.stealDecisionProfile(tactics,5,0,2,2,78,60);
 const twoOuts=e.stealDecisionProfile(tactics,5,2,2,2,78,60);
 const fast=e.stealDecisionProfile(tactics,5,0,2,2,90,60);
 const eliteCatcher=e.stealDecisionProfile(tactics,5,0,2,2,78,90);
 const weakCatcher=e.stealDecisionProfile(tactics,5,0,2,2,78,40);
 assert.ok(twoOuts.attemptChance<standard.attemptChance);
 assert.ok(fast.attemptChance>standard.attemptChance);
 assert.ok(fast.successChance>standard.successChance);
 assert.ok(eliteCatcher.successChance<standard.successChance);
 assert.ok(weakCatcher.successChance>standard.successChance);
});
test("IA ofensiva: el toque de sacrificio se adapta a outs, corredores y marcador",()=>{
 const e=engine(),tactics=e.strategyProfile("balanced",{skills:{offensiveStrategy:60}});
 const first=e.buntDecisionProfile(tactics,4,0,2,2,[{id:"r1"},null,null],{attributes:{power:45,contact:75}});
 const scoring=e.buntDecisionProfile(tactics,7,0,2,2,[null,{id:"r2"},null],{attributes:{power:45,contact:75}});
 const comeback=e.buntDecisionProfile(tactics,9,0,2,3,[{id:"r1"},{id:"r2"},null],{attributes:{power:45,contact:75}});
 const protecting=e.buntDecisionProfile(tactics,9,0,4,1,[{id:"r1"},null,null],{attributes:{power:45,contact:75}});
 const twoOuts=e.buntDecisionProfile(tactics,7,2,2,2,[{id:"r1"},null,null],{attributes:{power:45,contact:75}});
 const empty=e.buntDecisionProfile(tactics,7,0,2,2,[null,null,null],{attributes:{power:45,contact:75}});
 assert.ok(first.chance>tactics.buntChance);
 assert.ok(scoring.chance>first.chance);
 assert.ok(comeback.chance>first.chance);
 assert.ok(protecting.chance<first.chance);
 assert.equal(twoOuts.chance,0);
 assert.equal(twoOuts.eligible,false);
 assert.equal(empty.chance,0);
});
test("IA ofensiva: bateadores de poco poder y buen contacto son mejores candidatos al sacrificio",()=>{
 const e=engine(),tactics=e.strategyProfile("balanced",{skills:{offensiveStrategy:60}}),bases=[{id:"r1"},null,null];
 const contact=e.buntDecisionProfile(tactics,5,0,1,1,bases,{attributes:{power:40,contact:85}});
 const slugger=e.buntDecisionProfile(tactics,5,0,1,1,bases,{attributes:{power:90,contact:45}});
 assert.ok(contact.chance>slugger.chance);
});
test("IA ofensiva: el bateador emergente evalúa calidad, mano del pitcher y apalancamiento",()=>{
 const e=engine();
 const starter={id:"starter",name:"Titular",role:"position",position:"C",bats:"D",overall:55,attributes:{contact:45,power:45,speed:50,defense:75}};
 const pinch={id:"pinch",name:"Emergente",role:"position",position:"C",bats:"Z",overall:78,attributes:{contact:82,power:80,speed:65,defense:70}};
 const pitcher={id:"pitcher",throws:"D",attributes:{control:60,velocity:60,movement:60}};
 const high=e.pinchHitDecisionProfile(starter,pinch,pitcher,{inning:9,outs:1,bases:[null,{id:"runner"},null],offenseRuns:2,defenseRuns:2,manager:{skills:{offensiveStrategy:90}},fieldingPosition:"C"});
 const earlyCandidate={...starter,id:"early-bench",bats:"D",attributes:{contact:47,power:46,speed:50,defense:75}};
 const early=e.pinchHitDecisionProfile(starter,earlyCandidate,pitcher,{inning:2,outs:0,bases:[null,null,null],offenseRuns:0,defenseRuns:0,manager:{skills:{offensiveStrategy:60}},fieldingPosition:"C"});
 assert.equal(high.shouldUse,true);
 assert.ok(high.platoonUpgrade>0,"la ventaja zurdo contra lanzador derecho debe contar");
 assert.equal(early.shouldUse,false,"la IA debe conservar al suplente en una situación temprana y de poco valor");
});
test("IA ofensiva: la CPU utiliza un bateador emergente una sola vez por puesto y actualiza la defensa",()=>{
 const e=engine();
 const starter={id:"starter",name:"Titular",role:"position",position:"C",bats:"D",overall:50,attributes:{contact:42,power:42,speed:50,defense:75}};
 const other={id:"other",name:"Otro titular",role:"position",position:"1B",bats:"D",overall:60,attributes:{contact:60,power:60,speed:55,defense:60}};
 const pinch={id:"pinch",name:"Emergente",role:"position",position:"C",bats:"Z",overall:80,attributes:{contact:88,power:82,speed:65,defense:72}};
 const offense={id:"cpu",lineup:["starter","other"],battingCursor:0,players:[starter,other,pinch],fielding:{C:"starter"},bench:["pinch"],removedPlayers:[],currentManager:{skills:{offensiveStrategy:90}}};
 const pitcher={id:"pitcher",throws:"D",attributes:{control:60,velocity:60,movement:60}};
 const state={pinchHitSlots:[]},context={userTeamId:"human",inning:9,half:"T",outs:1,bases:[null,{id:"runner"},null],offenseRuns:2,defenseRuns:2,pinchHitState:state};
 const change=e.maybeUseCpuPinchHitter(offense,pitcher,context);
 assert.equal(change.incomingId,"pinch");
 assert.equal(offense.lineup[0],"pinch");
 assert.equal(offense.fielding.C,"pinch");
 assert.ok(offense.removedPlayers.includes("starter"));
 assert.ok(!e.availableGameBench(offense).includes("pinch"));
 assert.equal(e.maybeUseCpuPinchHitter(offense,pitcher,context),null,"no debe hacer dos cambios en el mismo puesto");
});
test("IA ofensiva: nunca realiza sustituciones automáticas en el equipo humano",()=>{
 const e=engine();
 const starter={id:"starter",role:"position",position:"C",bats:"D",overall:50,attributes:{contact:40,power:40,speed:50,defense:70}};
 const pinch={id:"pinch",role:"position",position:"C",bats:"Z",overall:85,attributes:{contact:90,power:85,speed:65,defense:70}};
 const offense={id:"human",lineup:["starter"],battingCursor:0,players:[starter,pinch],fielding:{C:"starter"},bench:["pinch"],removedPlayers:[],currentManager:{skills:{offensiveStrategy:100}}};
 const pitcher={id:"pitcher",throws:"D",attributes:{control:60,velocity:60,movement:60}};
 const change=e.maybeUseCpuPinchHitter(offense,pitcher,{userTeamId:"human",inning:9,outs:1,bases:[null,{id:"runner"},null],offenseRuns:2,defenseRuns:2,pinchHitState:{pinchHitSlots:[]}});
 assert.equal(change,null);
 assert.equal(offense.lineup[0],"starter");
});
test("managers: la estrategia ofensiva influye sin reemplazar la táctica elegida",()=>{
 const e=engine(),low=e.strategyProfile("balanced",{skills:{offensiveStrategy:35}}),high=e.strategyProfile("balanced",{skills:{offensiveStrategy:95}});
 assert.ok(high.stealSuccess>low.stealSuccess);
 assert.ok(high.doubleAdvance>low.doubleAdvance);
 assert.equal(low.stealAttempt,high.stealAttempt);
 assert.ok(e.strategyProfile("aggressive",{skills:{offensiveStrategy:60}}).stealAttempt>high.stealAttempt);
});
test("managers: la IA adapta la estrategia al perfil de su alineación",()=>{
 const e=engine();
 const makeTeam=(speed,power,contact,skill=60)=>({
  lineup:Array.from({length:9},(_,index)=>"p"+index),
  players:Array.from({length:9},(_,index)=>({id:"p"+index,role:"position",attributes:{speed,power,contact}})),
  currentManager:{skills:{offensiveStrategy:skill}}
 });
 assert.equal(e.aiChooseTeamStrategy(makeTeam(78,62,65)),"aggressive","una alineación veloz debe aprovechar el corrido de bases");
 assert.equal(e.aiChooseTeamStrategy(makeTeam(55,45,78,80)),"conservative","un equipo de contacto y poco poder debe priorizar pelota pequeña");
 assert.equal(e.aiChooseTeamStrategy(makeTeam(60,60,60)),"balanced","un perfil sin ventajas claras debe mantener el equilibrio");
});
test("managers: el desarrollo de jugadores recibe una bonificación pequeña según la capacidad",()=>{
 const e=engine(),low=e.managerDevelopmentBonus({skills:{playerDevelopment:35}}),high=e.managerDevelopmentBonus({skills:{playerDevelopment:95}});
 assert.equal(low,0);
 assert.ok(high>low);
 assert.ok(high-low<.06);
 assert.equal(e.managerDevelopmentBonus({skills:{playerDevelopment:60}}),0);
});
test("managers: las contrataciones de IA priorizan habilidades que necesita cada franquicia",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const position=club.players.filter(p=>p.role==="position");
 const pitchers=club.players.filter(p=>p.role==="pitcher");
 club.lineup=position.slice(0,8).map(p=>p.id);
 club.bench=position.slice(8).map(p=>p.id);
 club.rotation=pitchers.filter(p=>p.position==="SP").map(p=>p.id);
 club.bullpen=pitchers.filter(p=>p.position!=="SP").map(p=>p.id);
 club.lineup.forEach(id=>{const p=club.players.find(x=>x.id===id);p.overall=55;p.potential=60;p.age=24;});
 club.bench.forEach(id=>{const p=club.players.find(x=>x.id===id);p.overall=75;p.potential=80;p.age=22;});
 club.rotation.forEach(id=>{const p=club.players.find(x=>x.id===id);p.overall=80;});
 club.bullpen.forEach(id=>{const p=club.players.find(x=>x.id===id);p.overall=50;});
 const needs=e.managerNeeds(club);
 assert.ok(needs.offensive>50);
 assert.ok(needs.bullpen>50);
 const hired=e.selectManagerCandidate(club,s.season,2);
 assert.equal(hired.id,"manager-"+club.id+"-"+s.season+"-2");
 assert.deepEqual(JSON.parse(JSON.stringify(hired.skills)),JSON.parse(JSON.stringify(e.selectManagerCandidate(club,s.season,2).skills)));
 assert.ok(Object.values(hired.skills).every(value=>value>=35&&value<=95));
 assert.ok(e.managerCandidateFit(club,hired)>=e.managerCandidateFit(club,{skills:{bullpenManagement:35,offensiveStrategy:35,playerDevelopment:35}}));
});
test("managers: despidos y retiros eligen un reemplazo ajustado al club y conservan el archivo",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],old=club.currentManager;
 club.wins=5;club.losses=71;old.objective={targetRank:1,competition:"group",season:s.season};
 s.teams.filter(t=>t.group===club.group&&t.id!==club.id).forEach(t=>{t.wins=60;t.losses=16;});
 e.evaluateManagerChanges(s,"preseason");
 assert.notEqual(club.currentManager.id,old.id);
 assert.equal(s.managerArchive[0].id,old.id);
 assert.ok(club.currentManager.skills);
});
test("managers: los perfiles reflejan la especialidad y el nivel de sus habilidades",()=>{
 const e=engine();
 const bullpen=e.managerProfile({skills:{bullpenManagement:94,offensiveStrategy:70,playerDevelopment:55}});
 assert.equal(bullpen.type,"bullpenManagement");
 assert.equal(bullpen.label,"Especialista en bullpen");
 assert.equal(bullpen.level,"Élite");
 assert.equal(bullpen.rating,94);
 const offense=e.managerProfile({skills:{bullpenManagement:65,offensiveStrategy:86,playerDevelopment:60}});
 assert.equal(offense.type,"offensiveStrategy");
 assert.equal(offense.label,"Estratega ofensivo");
 assert.equal(offense.level,"Avanzado");
 const development=e.managerProfile({skills:{bullpenManagement:55,offensiveStrategy:62,playerDevelopment:82}});
 assert.equal(development.type,"playerDevelopment");
 assert.equal(development.label,"Formador de talento");
 const balanced=e.managerProfile({skills:{bullpenManagement:81,offensiveStrategy:84,playerDevelopment:82}});
 assert.equal(balanced.type,"balanced");
 assert.equal(balanced.label,"Manager equilibrado");
 assert.match(balanced.summary,/sin una especialidad dominante/);
});
test("managers: los nuevos perfiles quedan asociados al manager y sobreviven al archivo",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],manager=club.currentManager;
 assert.ok(manager.profile);
 assert.deepEqual(JSON.parse(JSON.stringify(manager.profile)),JSON.parse(JSON.stringify(e.managerProfile(manager))));
 club.wins=5;club.losses=71;manager.objective={targetRank:1,competition:"group",season:s.season};
 s.teams.filter(t=>t.group===club.group&&t.id!==club.id).forEach(t=>{t.wins=60;t.losses=16;});
 e.evaluateManagerChanges(s,"preseason");
 const archived=s.managerArchive.find(item=>item.id===manager.id);
 assert.ok(archived.profile);
 assert.equal(archived.profile.label,manager.profile.label);
 assert.ok(club.currentManager.profile);
});
test("managers: el Salón de la Fama exige méritos de campeonato o una carrera histórica",()=>{
 const e=engine(),s=e.newState(),a=s.teams[0].currentManager,b=s.teams[1].currentManager,c=s.teams[2].currentManager;
 const archiveA={...a,id:"hof-manager-a",status:"retired",career:{games:200,wins:100,losses:100,championships:3}};
 const archiveB={...b,id:"hof-manager-b",status:"retired",career:{games:700,wins:400,losses:300,championships:0}};
 const archiveC={...c,id:"hof-manager-c",status:"retired",career:{games:599,wins:350,losses:249,championships:2}};
 s.managerArchive=[archiveA,archiveB,archiveC];
 const inducted=e.managerHallOfFame(s);
 assert.ok(inducted.some(manager=>manager.id===archiveA.id));
 assert.ok(inducted.some(manager=>manager.id===archiveB.id));
 assert.ok(!inducted.some(manager=>manager.id===archiveC.id));
 assert.ok(!inducted.some(manager=>manager.id===a.id));
 assert.equal(e.managerCareerLeaders(s)[0].id,archiveB.id);
});
test("managers: el historial reúne managers activos y archivados sin duplicarlos",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],active=club.currentManager;
 const archived={...active,id:"manager-legacy-test",name:"Manager histórico",clubId:club.id,clubName:club.name,status:"retired",career:{games:650,wins:360,losses:290,championships:1}};
 s.managerArchive.push(archived);
 const history=e.managerCareerHistory(s);
 assert.equal(history.filter(manager=>manager.id===active.id).length,1);
 const former=history.find(manager=>manager.id===archived.id);
 assert.ok(former);
 assert.equal(former.current,false);
 assert.equal(former.clubName,club.name);
 assert.equal(e.managerHallOfFame(s).some(manager=>manager.id===archived.id),true);
});
test("managers: despide en pretemporada solo al incumplir claramente el objetivo",()=>{
 const e=engine(),s=e.newState(),group=s.teams.filter(t=>t.group==="A"),target=group[0],safe=group[9];
 target.currentManager.objective={targetRank:1,competition:"group",season:s.season};
 safe.currentManager.objective={targetRank:10,competition:"group",season:s.season};
 group.forEach((club,index)=>{club.wins=index===0?10:60-index;club.losses=152-club.wins;});
 const oldId=target.currentManager.id;
 const changes=e.evaluateManagerChanges(s,"preseason");
 assert.ok(changes.some(change=>change.clubId===target.id));
 assert.ok(!changes.some(change=>change.clubId===safe.id));
 assert.notEqual(target.currentManager.id,oldId);
 assert.equal(s.managerArchive.length,1);
 assert.equal(s.managerArchive[0].id,oldId);
 assert.equal(s.managerArchive[0].status,"dismissed");
 assert.equal(target.managerChangeSeason,s.season);
 assert.equal(e.evaluateManagerChanges(s,"preseason").length,0);
});
test("managers: despido durante la temporada requiere un récord verdaderamente desastroso",()=>{
 const e=engine(),s=e.newState(),group=s.teams.filter(t=>t.group==="B"),target=group[0];
 s.round=48;
 group.forEach((club,index)=>{club.wins=index===0?10:35-index;club.losses=48-club.wins;});
 const before=target.currentManager.id;
 const changes=e.evaluateManagerChanges(s,"midseason");
 assert.ok(changes.some(change=>change.clubId===target.id));
 assert.notEqual(target.currentManager.id,before);
 assert.equal(s.managerArchive[0].departureReason,"rendimiento desastroso durante la temporada");
 assert.equal(e.evaluateManagerChanges(s,"midseason").length,0);
});
test("managers: el retiro ocurre al alcanzar la edad individual y conserva su historial",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],old=club.currentManager;
 s.round=152;old.age=old.retirementAge-1;old.career.games=120;old.career.wins=70;old.career.losses=50;
 const oldId=old.id,retirementAge=old.retirementAge;
 e.newSeason(s);
 assert.notEqual(club.currentManager.id,oldId);
 assert.equal(club.currentManager.appointedSeason,s.season);
 assert.equal(club.currentManager.age<retirementAge,true);
 const archived=s.managerArchive.find(manager=>manager.id===oldId);
 assert.ok(archived);
 assert.equal(archived.status,"retired");
 assert.equal(archived.departureReason,"retiro por edad");
 assert.equal(archived.career.games,120);
 assert.equal(club.currentManager.objective.season,s.season);
});
test("managers: un récord razonable no provoca despidos a mitad de temporada",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 s.round=55;club.wins=25;club.losses=30;
 assert.equal(e.evaluateManagerChanges(s,"midseason").length,0);
 assert.equal(s.managerArchive.length,0);
});
test("managers: cada franquicia inicia con una identidad persistente y estadísticas en cero",()=>{
 const e=engine(),s=e.newState();
 assert.equal(s.teams.length,20);
 assert.equal(new Set(s.teams.map(t=>t.currentManager.id)).size,20);
 assert.equal(s.managerArchive.length,0);
 for(const club of s.teams){
  const manager=club.currentManager;
  assert.ok(manager.id);
  assert.ok(manager.name);
  assert.ok(manager.age>=18);
  assert.ok(manager.retirementAge>=65&&manager.retirementAge<=70);
  assert.equal(manager.career.games,0);assert.equal(manager.career.wins,0);assert.equal(manager.career.losses,0);assert.equal(manager.career.championships,0);assert.equal(manager.career.seasonsManaged.length,0);assert.equal(manager.career.championshipSeasons.length,0);
  assert.equal(manager.status,"active");
 }
});
test("managers: las partidas guardadas antiguas reciben managers sin perder datos",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),original=e.newState();
 original.teams[0].wins=17;
 original.teams[0].currentManager=undefined;
 original.managerArchive=undefined;
 e.save(original);
 const loaded=e.load();
 assert.ok(loaded);
 assert.equal(loaded.teams[0].wins,17);
 assert.ok(loaded.teams.every(t=>t.currentManager&&t.currentManager.id));
 assert.equal(new Set(loaded.teams.map(t=>t.currentManager.id)).size,20);
 assert.deepEqual(JSON.parse(JSON.stringify(loaded.managerArchive)),[]);
});
test("managers: guarda y recupera carreras activas y archivadas",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState(),club=s.teams[0];
 club.currentManager.career={games:720,wins:410,losses:310,championships:2};
 const archived={...club.currentManager,id:"manager-archive-roundtrip",name:"Manager archivado",status:"retired",clubId:club.id,clubName:club.name,career:{games:650,wins:360,losses:290,championships:3}};
 s.managerArchive.push(archived);
 e.save(s);
 const loaded=e.load(),restored=loaded.teams[0].currentManager,former=loaded.managerArchive.find(manager=>manager.id===archived.id);
 assert.equal(restored.career.games,720);
 assert.equal(restored.career.wins,410);
 assert.ok(former);
 assert.equal(former.career.championships,3);
 assert.equal(former.clubName,club.name);
 assert.ok(e.managerHallOfFame(loaded).some(manager=>manager.id===archived.id));
});
test("managers: registra victorias y derrotas de temporada regular y excluye exhibiciones",()=>{
 const e=engine(),s=e.newState(),home=s.teams[0],away=s.teams[1];
 const beforeHome={...home.currentManager.career},beforeAway={...away.currentManager.career};
 const result=e.play(s,{home:home.id,away:away.id});
 const winner=result.winner===home.name?home:away,loser=winner===home?away:home;
 assert.equal(home.currentManager.career.games,beforeHome.games+1);
 assert.equal(away.currentManager.career.games,beforeAway.games+1);
 assert.equal(winner.currentManager.career.wins,1);
 assert.equal(loser.currentManager.career.losses,1);
 const totals=s.teams.reduce((n,t)=>n+t.currentManager.career.games,0);
 s.trackStats=false;
 e.play(s,{home:home.id,away:away.id});
 assert.equal(s.teams.reduce((n,t)=>n+t.currentManager.career.games,0),totals);
});
test("managers: los partidos de playoffs cuentan en la trayectoria del manager",()=>{
 const e=engine(),s=e.newState();s.round=152;
 for(const group of ["A","B"])s.teams.filter(t=>t.group===group).forEach((t,i)=>{t.wins=60-i*5;t.losses=16+i*5;});
 e.startPlayoffs(s);
 const q=s.postseason.series[0],home=s.teams.find(t=>t.id===q.highSeed),away=s.teams.find(t=>t.id===q.lowSeed);
 const before=home.currentManager.career.games+away.currentManager.career.games;
 e.simulatePostseasonGame(s,q.id);
 assert.equal(home.currentManager.career.games+away.currentManager.career.games,before+2);
 assert.equal(home.currentManager.career.games,1);
 assert.equal(away.currentManager.career.games,1);
});
test("lesiones: selección automática evita abridores y relevistas lesionados",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const starter=club.players.find(p=>p.role==="pitcher"&&p.position==="SP");
 const reliever=club.players.find(p=>p.role==="pitcher"&&p.position==="RP");
 e.injurePlayer(club,starter.id,"moderate");
 const ps={[club.id]:{pitcherId:starter.id,pitches:0,used:[],pitchesByPitcher:{}}};
 const chosen=e.selectPitcher(club,1,0,ps);
 assert.ok(chosen);assert.notEqual(chosen.id,starter.id);
 e.injurePlayer(club,reliever.id,"minor");
 const chosenAgain=e.selectPitcher(club,7,0,ps);
 assert.notEqual(chosenAgain.id,starter.id);assert.notEqual(chosenAgain.id,reliever.id);
});
test("lesiones: el turno al bate salta a un jugador sano",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const first=club.players.find(p=>p.id===club.lineup[0]);
 e.injurePlayer(club,first.id,"minor");
 const game=e.startGameSession(s,s.schedule[0][0]);
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.notEqual(game.pendingAtBat?.batterId,first.id);
});
test("lesiones: una colisión puede generar lesión y noticia sin alterar atributos ni estadísticas",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1],runner=offense.players.find(p=>p.role==="position");
 const before={overall:runner.overall,stats:JSON.stringify(offense.playerStats[runner.id])};
 const session={pitchingState:{},lastInjuryEvent:null};
 const event={playEvent:{batterId:runner.id,outcome:"CS",outEvents:[{runnerId:runner.id,cause:"caught_stealing"}]}};
 const injury=e.maybeInjureDuringPlay(s,session,offense,defense,event,0,.2);
 assert.ok(injury);assert.equal(injury.severity,"minor");
 assert.equal(runner.injury.gamesRemaining,2);
 assert.equal(runner.overall,before.overall);
 assert.equal(JSON.stringify(offense.playerStats[runner.id]),before.stats);
 assert.equal(session.lastInjuryEvent.playerId,runner.id);
 assert.ok(s.news.some(item=>item.message.includes(runner.name)&&item.message.includes("lesión")));
});
test("lesiones: un corredor lesionado es sustituido automáticamente en las bases",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1],runner=offense.players.find(p=>p.id===offense.lineup[0]);
  const session={pitchingState:{}};
 const event={playEvent:{batterId:runner.id,outcome:"1B",outEvents:[]},bases:[runner,null,null]};
 const injury=e.maybeInjureDuringPlay(s,session,offense,defense,event,0,.2);
 assert.ok(injury);assert.ok(injury.replacementPlayerId);
 assert.notEqual(event.bases[0].id,runner.id);
 assert.equal(event.bases[0].id,injury.replacementPlayerId);
 assert.ok(!offense.bench.includes(event.bases[0].id));
});
test("IA defensiva: la CPU introduce un suplente superior para proteger una ventaja corta en entradas finales",()=>{
 const e=engine(),positions=["C","1B","2B","3B","SS","OF","OF","OF"];
 const players=positions.map((position,index)=>({id:"starter-"+index,name:"Titular "+index,role:"position",position,overall:55,attributes:{defense:42,contact:60,power:55,speed:55}}));
 const replacement={id:"reserve-c",name:"Receptor defensivo",role:"position",position:"C",overall:88,attributes:{defense:98,contact:65,power:60,speed:55}};
 const team={id:"cpu",lineup:players.map(player=>player.id),players:[...players,replacement],fielding:{C:"starter-0","1B":"starter-1","2B":"starter-2","3B":"starter-3",SS:"starter-4",LF:"starter-5",CF:"starter-6",RF:"starter-7"},bench:[replacement.id],removedPlayers:[]};
 const state={userTeamId:"human"},session={cpuDefensiveChanges:[]};
 const change=e.maybeUseCpuDefensiveReplacement(state,team,8,2,session);
 assert.equal(change.incomingId,replacement.id);
 assert.equal(change.reason,"mejora defensiva para proteger la ventaja");
 assert.equal(team.fielding.C,replacement.id);
 assert.equal(team.lineup[0],replacement.id);
 assert.ok(team.removedPlayers.includes("starter-0"));
 assert.equal(e.maybeUseCpuDefensiveReplacement(state,team,9,2,session),null,"no debe repetir cambios en el mismo puesto");
});
test("IA táctica: concede base intencional al bateador peligroso en final cerrado",()=>{
 const e=engine(),slugger={id:"slugger",role:"position",overall:88,attributes:{power:94}},next={id:"next",role:"position",overall:72,attributes:{power:65}},team={id:"cpu",lineup:["slugger","next"],players:[slugger,next]};
 assert.equal(e.shouldCpuIntentionalWalk(team,slugger,8,1,[null,{id:"runner2"},null],2,"human"),true);
 assert.equal(e.shouldCpuIntentionalWalk(team,slugger,8,1,[{id:"runner1"},{id:"runner2"},null],2,"human"),false);
 assert.equal(e.shouldCpuIntentionalWalk(team,slugger,6,1,[null,{id:"runner2"},null],2,"human"),false);
 assert.equal(e.shouldCpuIntentionalWalk(team,slugger,8,1,[null,{id:"runner2"},null],4,"human"),false);
 assert.equal(e.shouldCpuIntentionalWalk({...team,id:"human"},slugger,8,1,[null,{id:"runner2"},null],2,"human"),false);
});
test("IA de corrido: la CPU usa un corredor emergente más rápido en una situación cerrada",()=>{
 const e=engine(),starter={id:"slow",name:"Corredor lento",role:"position",position:"OF",overall:65,attributes:{speed:45,defense:60,contact:60,power:55}},reserve={id:"fast",name:"Corredor veloz",role:"position",position:"OF",overall:62,attributes:{speed:85,defense:58,contact:55,power:45}};
 const other=Array.from({length:8},(_,i)=>({id:"p"+i,name:"Jugador "+i,role:"position",position:["C","1B","2B","3B","SS","OF","OF","OF"][i],overall:60,attributes:{speed:55,defense:55,contact:55,power:55}}));
 const team={id:"cpu",players:[starter,...other,reserve],lineup:[starter.id,...other.map(p=>p.id)],bench:[reserve.id],fielding:{LF:starter.id}};
 const half={outs:1,bases:[starter,null,null]},session={};
 const change=e.maybeUseCpuPinchRunner({userTeamId:"human"},team,8,1,half,session);
 assert.equal(change.incomingId,reserve.id);
 assert.equal(change.reason,"ventaja de velocidad y valor de anotación en situación cerrada");
 assert.equal(half.bases[0].id,reserve.id);
 assert.equal(team.lineup[0],reserve.id);
 assert.equal(team.fielding.LF,reserve.id);
 assert.ok(team.removedPlayers.includes(starter.id));
 assert.equal(e.maybeUseCpuPinchRunner({userTeamId:"human"},team,8,1,half,session),null);
});
test("IA de corrido: no sustituye al equipo humano ni en entradas tempranas o ventajas amplias",()=>{
 const e=engine(),runner={id:"slow",role:"position",position:"OF",overall:60,attributes:{speed:40}},reserve={id:"fast",role:"position",position:"OF",overall:60,attributes:{speed:90}};
 const makeTeam=id=>({id,players:[runner,reserve],lineup:["slow"],bench:["fast"],fielding:{LF:"slow"}});
 const half=()=>({outs:0,bases:[{...runner},null,null]});
 assert.equal(e.maybeUseCpuPinchRunner({userTeamId:"human"},makeTeam("human"),8,1,half(),{}),null);
 assert.equal(e.maybeUseCpuPinchRunner({userTeamId:"human"},makeTeam("cpu"),6,1,half(),{}),null);
 assert.equal(e.maybeUseCpuPinchRunner({userTeamId:"human"},makeTeam("cpu"),8,4,half(),{}),null);
});
test("IA defensiva: respeta al equipo humano y no sustituye antes de tiempo ni con ventaja amplia",()=>{
 const e=engine(),positions=["C","1B","2B","3B","SS","OF","OF","OF"];
 const players=positions.map((position,index)=>({id:"starter-"+index,role:"position",position,overall:45,attributes:{defense:35,contact:55,power:50,speed:50}}));
 const reserve={id:"reserve-c",role:"position",position:"C",overall:95,attributes:{defense:99,contact:80,power:80,speed:70}};
 const makeTeam=id=>({id,lineup:players.map(player=>player.id),players:[...players.map(player=>({...player})),{...reserve}],fielding:{C:"starter-0","1B":"starter-1","2B":"starter-2","3B":"starter-3",SS:"starter-4",LF:"starter-5",CF:"starter-6",RF:"starter-7"},bench:[reserve.id],removedPlayers:[]});
 const human=makeTeam("human"),session={};
 assert.equal(e.maybeUseCpuDefensiveReplacement({userTeamId:"human"},human,9,1,session),null);
 const cpu=makeTeam("cpu");
 assert.equal(e.maybeUseCpuDefensiveReplacement({userTeamId:"human"},cpu,7,1,session),null);
 assert.equal(e.maybeUseCpuDefensiveReplacement({userTeamId:"human"},cpu,9,4,session),null);
});
test("lesiones: el reemplazo pondera defensa y aporte global, no solo guante",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1],position="C";
 const selected=defense.players.find(p=>p.id===defense.fielding?.[position]);
 const reserves=defense.bench.map(id=>defense.players.find(p=>p.id===id)).filter(p=>p&&p.role==="position"&&e.playerAvailable(p));
 assert.ok(selected&&reserves.length>=2,"Debe haber titular y dos suplentes de posición");
 const [gloveOnly,balanced]=reserves;
 // El test controla la elegibilidad del escenario en vez de depender de la composición aleatoria de la plantilla.
 gloveOnly.position=position;balanced.position=position;
 gloveOnly.overall=45;gloveOnly.attributes={...(gloveOnly.attributes||{}),defense:99,contact:35,power:30,speed:35};
 balanced.overall=88;balanced.attributes={...(balanced.attributes||{}),defense:82,contact:85,power:78,speed:82};
 defense.bench=[gloveOnly.id,balanced.id];
 const event={playEvent:{fieldingEvents:[{fielderId:selected.id,cause:"error"}]}};
 const injury=e.maybeInjureDuringPlay(s,{pitchingState:{}},offense,defense,event,0,.2);
 assert.ok(injury);
 assert.equal(injury.replacementPlayerId,balanced.id,"debe valorar el rendimiento global y no elegir automáticamente al mejor defensor");
});
test("lesiones: un defensor lesionado es sustituido por el mejor suplente compatible",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1];
 const candidates=Object.entries(defense.fielding||{}).map(([position,id])=>({position,id,player:defense.players.find(p=>p.id===id)}));
 const selected=candidates.find(({position})=>defense.bench.some(id=>{const p=defense.players.find(x=>x.id===id);return p&&p.role==="position"&&(position==="LF"||position==="CF"||position==="RF"?p.position==="OF":p.position===position)&&e.playerAvailable(p);}));
 assert.ok(selected,"Debe existir un suplente compatible para el puesto elegido");
 const slot=defense.lineup.indexOf(selected.id),session={pitchingState:{}};
 const before={overall:selected.player.overall,stats:JSON.stringify(defense.playerStats[selected.id]),roster: defense.players.some(p=>p.id===selected.id)};
 const event={playEvent:{fieldingEvents:[{fielderId:selected.id,cause:"error"}]}};
 const injury=e.maybeInjureDuringPlay(s,session,offense,defense,event,0,.2);
 assert.ok(injury);assert.equal(injury.playerId,selected.id);
 assert.equal(defense.fielding[selected.position],injury.replacementPlayerId);
 assert.equal(defense.lineup[slot],injury.replacementPlayerId);
 assert.ok(!defense.bench.includes(injury.replacementPlayerId));
 assert.match(s.news[0].message,/Fue sustituido por/);assert.equal(s.news[0].category,"injuries");assert.equal(s.news[0].round,1);
 assert.ok(defense.removedPlayers.includes(selected.id));
 assert.equal(selected.player.overall,before.overall);
 assert.equal(JSON.stringify(defense.playerStats[selected.id]),before.stats);
 assert.equal(defense.players.some(p=>p.id===selected.id),before.roster);
});


test("lesiones: usa un suplente de emergencia si no hay reserva de la posición exacta",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1];
 const selected=Object.entries(defense.fielding||{}).map(([position,id])=>({position,id})).find(({position})=>{const compatible=p=>p&&p.role==="position"&&e.playerAvailable(p)&&(position==="LF"||position==="CF"||position==="RF"?p.position==="OF":p.position===position);return !defense.bench.some(id=>compatible(defense.players.find(x=>x.id===id)))&&defense.bench.some(id=>{const p=defense.players.find(x=>x.id===id);return p&&p.role==="position"&&e.playerAvailable(p);});});
 assert.ok(selected,"Debe existir una posición con reserva solo de emergencia");
 const injured=defense.players.find(p=>p.id===selected.id);
 const event={playEvent:{fieldingEvents:[{fielderId:injured.id,cause:"error"}]}};
 const injury=e.maybeInjureDuringPlay(s,{pitchingState:{}},offense,defense,event,0,.2);
 assert.ok(injury);
 assert.equal(injury.emergencyReplacement,true);
 assert.match(s.news[0].message,/cubierto de emergencia por/);
 assert.notEqual(defense.fielding[selected.position],injured.id);
 assert.equal(defense.lineup[defense.lineup.indexOf(injury.replacementPlayerId)],injury.replacementPlayerId);
 assert.ok(!defense.bench.includes(injury.replacementPlayerId));
});
test("lesiones: conserva la posición defensiva si no existe suplente compatible",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1];
 const selected=Object.entries(defense.fielding||{}).map(([position,id])=>({position,id})).find(({position})=>defense.players.find(p=>p.id===defense.fielding[position])?.role==="position");
 assert.ok(selected);
 const injured=defense.players.find(p=>p.id===selected.id);
 defense.bench=[];
 const event={playEvent:{fieldingEvents:[{fielderId:injured.id,cause:"error"}]}};
 const injury=e.maybeInjureDuringPlay(s,{pitchingState:{}},offense,defense,event,0,.2);
 assert.ok(injury);
 assert.equal(injury.replacementUnavailable,true);
 assert.equal(defense.fielding[selected.position],injured.id);
 assert.ok(e.playerAvailable(injured)===false);
 assert.ok(!defense.removedPlayers?.includes(injured.id));
 assert.match(s.news[0].message,/puesto queda asignado provisionalmente/);
});

test("lesiones: nunca usa lanzadores como sustitutos defensivos de emergencia",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1];
 const selected=Object.entries(defense.fielding||{}).find(([,id])=>defense.players.find(p=>p.id===id)?.role==="position");
 assert.ok(selected);
 const [position,id]=selected,injured=defense.players.find(p=>p.id===id);
 defense.bench=defense.players.filter(p=>p.role==="pitcher").map(p=>p.id);
 const event={playEvent:{fieldingEvents:[{fielderId:id,cause:"error"}]}};
 const injury=e.maybeInjureDuringPlay(s,{pitchingState:{}},offense,defense,event,0,.2);
 assert.ok(injury);
 assert.equal(injury.replacementUnavailable,true);
 assert.equal(defense.fielding[position],id);
 assert.ok(defense.bench.every(pid=>defense.players.find(p=>p.id===pid)?.role==="pitcher"));
 assert.ok(Object.values(defense.fielding).every(pid=>!defense.players.find(p=>p.id===pid&&p.role==="pitcher")));
});

test("lesiones: dos bajas defensivas consecutivas reciben suplentes distintos",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1],session={pitchingState:{}};
 const initial=Object.entries(defense.fielding||{}).filter(([,id])=>defense.players.find(p=>p.id===id)?.role==="position");
 assert.ok(initial.length>=2,"Se necesitan al menos dos posiciones defensivas");
 const first=initial[0],second=initial[1];
 const firstInjury=e.maybeInjureDuringPlay(s,session,offense,defense,{playEvent:{fieldingEvents:[{fielderId:first[1],cause:"error"}]}},0,.2);
 assert.ok(firstInjury?.replacementPlayerId);
 const secondInjury=e.maybeInjureDuringPlay(s,session,offense,defense,{playEvent:{fieldingEvents:[{fielderId:second[1],cause:"error"}]}},0,.2);
 assert.ok(secondInjury?.replacementPlayerId);
 assert.notEqual(firstInjury.replacementPlayerId,secondInjury.replacementPlayerId);
 assert.notEqual(defense.fielding[first[0]],first[1]);
 assert.notEqual(defense.fielding[second[0]],second[1]);
 assert.ok(!defense.bench.includes(firstInjury.replacementPlayerId));
 assert.ok(!defense.bench.includes(secondInjury.replacementPlayerId));
 assert.equal(defense.players.find(p=>p.id===first[1]).injury.gamesRemaining,2);
 assert.equal(defense.players.find(p=>p.id===second[1]).injury.gamesRemaining,2);
 assert.equal(new Set(Object.values(defense.fielding)).size,Object.values(defense.fielding).length);
});

test("lesiones: al agotarse la banca mantiene las posiciones sin reutilizar sustitutos",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1],session={pitchingState:{}};
 const original=Object.entries(defense.fielding||{}).filter(([,id])=>defense.players.find(p=>p.id===id)?.role==="position");
 const replacements=new Set(),injuredIds=[];
 assert.ok(original.length>0);
 for(const [position,id] of original){
  const injury=e.maybeInjureDuringPlay(s,session,offense,defense,{playEvent:{fieldingEvents:[{fielderId:id,cause:"error"}]}},0,.2);
  assert.ok(injury,"Cada lesión defensiva debe quedar registrada");
  injuredIds.push(id);
  if(injury.replacementPlayerId){
   assert.ok(!replacements.has(injury.replacementPlayerId),"Un sustituto no puede cubrir dos bajas");
   replacements.add(injury.replacementPlayerId);
   assert.equal(defense.fielding[position],injury.replacementPlayerId);
   assert.ok(!defense.bench.includes(injury.replacementPlayerId));
  }else{
   assert.equal(injury.replacementUnavailable,true);
   assert.equal(defense.fielding[position],id);
  }
 }
 assert.equal(new Set(Object.values(defense.fielding)).size,Object.values(defense.fielding).length);
 for(const id of injuredIds)assert.equal(e.playerAvailable(defense.players.find(p=>p.id===id)),false);
 assert.ok([...replacements].every(id=>defense.players.find(p=>p.id===id)?.role==="position"));
});
test("lesiones: un lanzador lesionado durante un turno es reemplazado sin atribuirle nuevos lanzamientos",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[s.round][0];
 e.startGameSession(s,game);
 const session=s.gameSession,defense=s.teams.find(t=>t.id===session.homeId),ps=session.pitchingState[defense.id];
 const injured=defense.players.find(p=>p.id===ps.pitcherId),oldPitcherId=injured.id;
 e.injurePlayer(defense,oldPitcherId,"moderate","game");
 session.half="T";
 session.pendingAtBat={batterId:s.teams.find(t=>t.id===session.awayId).lineup[0],pitcherId:oldPitcherId,outcome:"BB",pitches:["BALL","BALL","BALL"],pitchIndex:0,balls:1,strikes:1,pitchCount:1};
 const originalRandom=Math.random;
 Math.random=()=>0;
 try{e.advanceGameSession(s,{pitchByPitch:true});}finally{Math.random=originalRandom;}
 assert.notEqual(session.pendingAtBat?.pitcherId,oldPitcherId);
 assert.ok(e.playerAvailable(defense.players.find(p=>p.id===session.pendingAtBat?.pitcherId)));
 assert.equal(ps.pitchesByPitcher[oldPitcherId]||0,0);
 assert.equal(ps.pitchesByPitcher[session.pendingAtBat.pitcherId],1);
 assert.equal(session.pendingAtBat.balls+session.pendingAtBat.strikes,3);
 assert.equal(session.lastPitchEvent.pitcherId,session.pendingAtBat.pitcherId);
});
test("lesiones: la lesión y el turno pendiente sobreviven guardar y reanudar",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState(),game=s.schedule[s.round][0];
 e.startGameSession(s,game);
 const session=s.gameSession,defense=s.teams.find(t=>t.id===session.homeId),ps=session.pitchingState[defense.id];
 session.dynamicPitching=false; // secuencia manual heredada
 const pitcher=defense.players.find(p=>p.id===ps.pitcherId);
 e.injurePlayer(defense,pitcher.id,"moderate","game");
 session.half="T";
 session.pendingAtBat={batterId:s.teams.find(t=>t.id===session.awayId).lineup[0],pitcherId:pitcher.id,outcome:"BB",pitches:["BALL","BALL","BALL"],pitchIndex:0,balls:1,strikes:1,pitchCount:1};
 e.save(s);
 const loaded=e.load(),resumed=loaded.gameSession,loadedDefense=loaded.teams.find(t=>t.id===defense.id);
 assert.ok(loadedDefense.players.find(p=>p.id===pitcher.id).injury);
 assert.equal(resumed,loaded.roundSessions.find(item=>item.homeId===game.home&&item.awayId===game.away));
 assert.equal(resumed.pendingAtBat.pitcherId,pitcher.id);
 const originalPitch=Math.random;Math.random=()=>0;
 try{e.advanceGameSession(loaded,{pitchByPitch:true});}finally{Math.random=originalPitch;}
 assert.notEqual(resumed.pendingAtBat?.pitcherId,pitcher.id);
 assert.equal(resumed.lastPitchEvent.pitcherId,resumed.pendingAtBat.pitcherId);
 assert.equal(resumed.pendingAtBat.balls+resumed.pendingAtBat.strikes,3);
});
test("lesiones: una baja en uno de los diez partidos no afecta las otras sesiones",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState(),userGame=s.schedule[0].find(g=>g.home===s.userTeamId||g.away===s.userTeamId);
 e.startGameSession(s,userGame);
 const target=s.roundSessions.find(item=>item.homeId!==userGame.home||item.awayId!==userGame.away);
 assert.ok(target);
 const defense=s.teams.find(t=>t.id===target.homeId),ps=target.pitchingState[defense.id];
 const injuredId=ps.pitcherId;
 e.injurePlayer(defense,injuredId,"moderate","game");
 target.half="T";
 target.pendingAtBat={batterId:s.teams.find(t=>t.id===target.awayId).lineup[0],pitcherId:injuredId,outcome:"BB",pitches:["BALL","BALL","BALL"],pitchIndex:0,balls:1,strikes:1,pitchCount:1};
 e.save(s);
 const loaded=e.load(),loadedTarget=loaded.roundSessions.find(item=>item.homeId===target.homeId&&item.awayId===target.awayId);
 assert.equal(loaded.roundSessions.length,10);
 assert.notEqual(loaded.gameSession.homeId,loadedTarget.homeId);
 assert.ok(loaded.teams.find(t=>t.id===defense.id).players.find(p=>p.id===injuredId).injury);
 const originalPitch=Math.random;Math.random=()=>0;
 try{e.advanceGameSession(loaded,{pitchByPitch:true});}finally{Math.random=originalPitch;}
 assert.notEqual(loadedTarget.pendingAtBat?.pitcherId,injuredId);
 assert.equal(loadedTarget.lastPitchEvent.pitcherId,loadedTarget.pendingAtBat.pitcherId);
 assert.equal(loaded.roundSessions.length,10);
 assert.equal(new Set(loaded.roundSessions.map(item=>item.homeId+"-"+item.awayId)).size,10);
 assert.ok(loaded.roundSessions.every(item=>item.result||item.playSequence>0));
});

test("lesiones: respeta los umbrales reducidos y la fatiga extrema del lanzador",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1];
 const runner=offense.players.find(p=>p.role==="position");
 const session={pitchingState:{}};
 const collision={playEvent:{batterId:runner.id,outcome:"CS",outEvents:[{runnerId:runner.id,cause:"caught_stealing"}]}};
 assert.equal(e.maybeInjureDuringPlay(s,session,offense,defense,collision,.002),null);
 assert.equal(runner.injury,undefined);
 assert.ok(e.maybeInjureDuringPlay(s,session,offense,defense,collision,.001));
 const pitcher=defense.players.find(p=>p.role==="pitcher");
 const fatigueSession={pitchingState:{[defense.id]:{pitcherId:pitcher.id}}};
 pitcher.pitchingFatigue=94.99;
 const ordinaryPlay={playEvent:{batterId:runner.id,outcome:"OUT",pitcherId:pitcher.id}};
 assert.equal(e.maybeInjureDuringPlay(s,fatigueSession,offense,defense,ordinaryPlay,0),null);
 assert.equal(pitcher.injury,undefined);
 pitcher.pitchingFatigue=95;
 assert.ok(e.maybeInjureDuringPlay(s,fatigueSession,offense,defense,ordinaryPlay,0));
});


test("lesiones: la gravedad conserva la distribución de 86% leve, 12% moderada y 2% grave",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1];
 const runners=offense.players.filter(p=>p.role==="position").slice(0,3);
 const rolls=[.859999,.86,.98],expected=["minor","moderate","severe"];
 runners.forEach((runner,index)=>{
  const event={playEvent:{batterId:runner.id,outcome:"CS",outEvents:[{runnerId:runner.id,cause:"caught_stealing"}]}};
  const injury=e.maybeInjureDuringPlay(s,{pitchingState:{}},offense,defense,event,.001,rolls[index]);
  assert.equal(injury.severity,expected[index]);
  assert.equal(injury.gamesRemaining,[2,6,14][index]);
 });
});
test("lesiones: la recuperación avanza una sola fecha aunque se preparen los diez partidos",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState(),club=s.teams[0],player=club.players.find(p=>p.role==="position");
 e.injurePlayer(club,player.id,"moderate");
 assert.equal(player.injury.gamesRemaining,6);
 assert.equal(e.prepareRound(s),true);
 assert.equal(player.injury.gamesRemaining,5);
 for(let i=0;i<10;i++)assert.equal(e.prepareRound(s),false);
 assert.equal(player.injury.gamesRemaining,5);
 e.save(s);
 const loaded=e.load(),loadedPlayer=loaded.teams.find(t=>t.id===club.id).players.find(p=>p.id===player.id);
 assert.equal(loadedPlayer.injury.gamesRemaining,5);
 assert.equal(e.prepareRound(loaded),false);
 assert.equal(loadedPlayer.injury.gamesRemaining,5);
 loaded.roundPrepared=false;
 assert.equal(e.prepareRound(loaded),true);
 assert.equal(loadedPlayer.injury.gamesRemaining,4);
});
test("lesiones: los eventos sin riesgo no lesionan jugadores",()=>{
 const e=engine(),s=e.newState(),offense=s.teams[0],defense=s.teams[1],runner=offense.players.find(p=>p.role==="position");
 const session={pitchingState:{}};
 const result=e.maybeInjureDuringPlay(s,session,offense,defense,{playEvent:{batterId:runner.id,outcome:"BB"}},0);
 assert.equal(result,null);assert.equal(runner.injury,undefined);
});
test("lesiones: el motor omite bateadores y lanzadores lesionados",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const starter=club.players.find(p=>p.role==="pitcher"&&p.position==="SP");
 const batter=club.players.find(p=>p.role==="position"&&club.lineup.includes(p.id));
 const nextBatterId=club.lineup[(club.lineup.indexOf(batter.id)+1)%club.lineup.length];
 e.injurePlayer(club,starter.id,"moderate");
 e.injurePlayer(club,batter.id,"minor");
 assert.notEqual(e.selectPitcher(club,1,0,{[club.id]:{pitcherId:starter.id,pitches:0,used:[],pitchesByPitcher:{}}})?.id,starter.id);
 const selected=e.play(s,{home:club.id,away:s.teams[1].id});
 assert.ok(selected);
 assert.equal(club.playerStats[batter.id]?.PA||0,0);
 assert.ok((club.playerStats[nextBatterId]?.PA||0)>0);
});
test("lesiones: impide alinear o seleccionar manualmente a un jugador lesionado",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players.find(p=>p.role==="position");
 e.injurePlayer(club,player.id,"minor");
 assert.throws(()=>e.setLineupSlot(club,0,player.id),/lesionado/);
 const pitcher=club.players.find(p=>p.role==="pitcher"&&p.position==="SP");
 e.injurePlayer(club,pitcher.id,"minor");
 assert.throws(()=>e.setStartingPitcher(club,pitcher.id),/lesionado/);
});
test("lesiones sufridas durante un partido cuentan todos los partidos completos de baja",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players.find(p=>p.role==="position");
 e.injurePlayer(club,player.id,"minor","test");player.injury.startedAt=s.season+":"+s.round;
 s.round=1;s.roundPrepared=false;e.prepareRound(s);
 assert.equal(player.injury.gamesRemaining,2,"no debe descontarse antes del primer partido que se pierde");
 assert.equal(e.playerAvailable(player),false);
 s.round=2;s.roundPrepared=false;e.prepareRound(s);
 assert.equal(player.injury.gamesRemaining,1);assert.equal(e.playerAvailable(player),false);
 s.round=3;s.roundPrepared=false;e.prepareRound(s);
 assert.equal(player.injury,undefined);assert.equal(e.playerAvailable(player),true);
});
test("lesiones: gravedad, duración y recuperación se conservan por jugador",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players.find(p=>p.role==="position");
 const originalOverall=player.overall,originalStats=club.playerStats[player.id];
 const injury=e.injurePlayer(club,player.id,"moderate","golpe durante el juego");
 assert.equal(injury.gamesRemaining,6);
 assert.equal(injury.severity,"moderate");
 assert.equal(e.playerAvailable(player),false);
 assert.equal(player.overall,originalOverall);
 assert.equal(club.playerStats[player.id],originalStats);
 assert.equal(e.injurePlayer(club,player.id,"minor").gamesRemaining,6);
 for(let i=0;i<5;i++)e.recoverPlayerInjuries([club]);
 assert.equal(player.injury.gamesRemaining,1);
 assert.equal(e.playerAvailable(player),false);
 assert.equal(e.recoverPlayerInjuries([club]),1);
 assert.equal(player.injury,undefined);
 assert.equal(e.playerAvailable(player),true);
});

test("lesiones: las bajas leves, moderadas y graves respetan sus fechas sin borrar jugadores del roster",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const players=club.players.filter(p=>p.role==="position").slice(0,3);
 assert.equal(players.length,3);
 const cases=[["minor",2],["moderate",6],["severe",14]];
 cases.forEach(([severity,games],index)=>{
  const player=players[index],overall=player.overall,stats=club.playerStats[player.id];
  assert.equal(e.injurePlayer(club,player.id,severity).gamesRemaining,games);
  for(let round=1;round<=games;round++){
   assert.equal(e.prepareRound(s),true);
   for(let game=0;game<10;game++)assert.equal(e.prepareRound(s),false);
   assert.ok(club.players.includes(player));
   assert.equal(player.overall,overall);
   assert.equal(club.playerStats[player.id],stats);
   if(round<games)assert.equal(e.playerAvailable(player),false);
   else assert.equal(e.playerAvailable(player),true);
   s.roundPrepared=false;
  }
  assert.equal(player.injury,undefined);
 });
});
test("lesiones: rechaza jugadores inexistentes y gravedades desconocidas",()=>{
 const e=engine(),club=e.newState().teams[0];
 assert.throws(()=>e.injurePlayer(club,"missing","minor"),/no válida/);
 assert.throws(()=>e.injurePlayer(club,club.players[0].id,"extreme"),/no válida/);
});
test("fatiga de lanzadores: la carga de pitcheos se acumula por jugador y se limita a 100",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],starter=club.players.find(p=>p.id===club.rotation[0]),reliever=club.players.find(p=>p.id===club.bullpen[0]);
 e.applyPitchingWorkload([club],{[club.id]:{pitchesByPitcher:{[starter.id]:100,[reliever.id]:30}}});
 assert.equal(starter.pitchingFatigue,42);
 assert.equal(reliever.pitchingFatigue,12.6);
 e.applyPitchingWorkload([club],{[club.id]:{pitchesByPitcher:{[starter.id]:1000}}});
 assert.equal(starter.pitchingFatigue,100);
});

test("fatiga de lanzadores: recupera 8 puntos una sola vez por fecha y conserva valores antiguos",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],pitcher=club.players.find(p=>p.role==="pitcher");
 pitcher.pitchingFatigue=50;
 assert.equal(e.prepareRound(s),true);
 assert.equal(pitcher.pitchingFatigue,42);
 assert.equal(e.prepareRound(s),false);
 assert.equal(pitcher.pitchingFatigue,42);
 s.roundPrepared=false;
 assert.equal(e.prepareRound(s),true);
 assert.equal(pitcher.pitchingFatigue,34);
});

test("estrategias: cada equipo inicia equilibrado y los tres perfiles cambian decisiones reales",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 assert.equal(club.strategy,"balanced");
 assert.deepEqual(JSON.parse(JSON.stringify(e.strategyProfile("aggressive"))),{stealAttempt:.07,stealSuccess:.02,doubleAdvance:.68,buntChance:.04});
 assert.deepEqual(JSON.parse(JSON.stringify(e.strategyProfile("balanced"))),{stealAttempt:.035,stealSuccess:0,doubleAdvance:.55,buntChance:.12});
 assert.deepEqual(JSON.parse(JSON.stringify(e.strategyProfile("conservative"))),{stealAttempt:.012,stealSuccess:-.015,doubleAdvance:.4,buntChance:.2});
 assert.equal(e.setTeamStrategy(club,"aggressive"),"aggressive");
 assert.equal(club.strategy,"aggressive");
 assert.throws(()=>e.setTeamStrategy(club,"ultra"),/Estrategia inválida/);
});

test("define 20 franquicias y dos grupos de diez",()=>{
  const s=engine().newState();
  assert.equal(s.teams.length,20);
  assert.equal(s.teams.filter(t=>t.group==="A").length,10);
  assert.equal(s.teams.filter(t=>t.group==="B").length,10);
});
test("separates las seis franquicias indicadas por el usuario",()=>{
  const s=engine().newState(),group=id=>s.teams.find(t=>t.id==="club-"+id).group;
  for(const [a,b] of [["boer","dantos"],["caribe-sur","caribe-norte"],["las-minas","zelaya-central"]])assert.notEqual(group(a),group(b));
  assert.equal(group("boer"),"A");assert.equal(group("caribe-sur"),"A");assert.equal(group("las-minas"),"A");
  assert.equal(group("dantos"),"B");assert.equal(group("caribe-norte"),"B");assert.equal(group("zelaya-central"),"B");
});
test("genera 152 fechas de diez juegos: 38 series de cuatro",()=>{
  const s=engine().newState();
  assert.equal(s.schedule.length,152);
  assert.ok(s.schedule.every(date=>date.length===10));
  for(let i=0;i<152;i+=4){
    const series=s.schedule.slice(i,i+4);
    assert.ok(series.every(date=>date[0].series===i/4+1));
    for(let j=1;j<4;j++)assert.equal(series[j].map(g=>[g.home,g.away].sort().join(">")).join("|"),series[0].map(g=>[g.home,g.away].sort().join(">")).join("|"));
  }
});
test("cada equipo juega un partido por fecha y 8 contra cada rival",()=>{
  const s=engine().newState(),counts=new Map();
  for(const date of s.schedule){
    const ids=date.flatMap(g=>[g.home,g.away]);assert.equal(new Set(ids).size,20);
    for(const g of date){const key=[g.home,g.away].sort().join(":");counts.set(key,(counts.get(key)||0)+1);}
  }
  assert.equal(counts.size,190);assert.ok([...counts.values()].every(n=>n===8));
});
test("cada serie alterna localía y visitante dos juegos por equipo",()=>{
  const s=engine().newState();
  for(let i=0;i<152;i+=4)for(let g=0;g<10;g++){
    const series=s.schedule.slice(i,i+4).map(d=>d[g]);assert.equal(series.filter(x=>x.home===series[0].home).length,2);
  }
});
test("simula 152 partidos por club y equilibra victorias y derrotas",()=>{
  const e=engine(),s=e.newState();
  for(let i=0;i<76;i++){const result=e.simulateRound(s);assert.equal(result.length,10);assert.equal(s.round,i+1);for(const game of result){assert.ok(game.innings>=9);assert.notEqual(game.homeRuns,game.awayRuns);}}
  assert.ok(s.midseasonBreak&&!s.midseasonBreak.completed);finishMidseason(e,s);
  for(let i=76;i<152;i++){const result=e.simulateRound(s);assert.equal(result.length,10);assert.equal(s.round,i+1);for(const game of result){assert.ok(game.innings>=9);assert.notEqual(game.homeRuns,game.awayRuns);}}
  assert.equal(e.simulateRound(s),null);
  for(const club of s.teams)assert.equal(club.wins+club.losses,152);
  assert.equal(s.teams.reduce((n,t)=>n+t.wins,0),1520);assert.equal(s.teams.reduce((n,t)=>n+t.losses,0),1520);
  const fieldingErrors=s.teams.reduce((n,t)=>n+t.players.reduce((m,p)=>m+(t.playerStats[p.id].E||0),0),0);
  assert.ok(fieldingErrors>0,"la temporada debe registrar errores defensivos");
});
test("el marcador coincide con las carreras y la clasificación conserva balance",()=>{
  const e=engine(),s=e.newState();simulateFullSeason(e,s);
  for(const game of Object.values(s.played).flat()){
    assert.equal(game.linescore.reduce((n,r)=>n+r.away,0),game.awayRuns);
    assert.equal(game.linescore.reduce((n,r)=>n+r.home,0),game.homeRuns);
  }
  assert.equal(s.teams.reduce((n,t)=>n+t.runsFor,0),s.teams.reduce((n,t)=>n+t.runsAgainst,0));
  assert.equal(e.standings(s).length,20);assert.equal(e.standings(s,"A").length,10);assert.equal(e.standings(s,"B").length,10);
});

test("el palmarés empieza vacío y archiva campeón, subcampeón y marcador final una sola vez",()=>{
 const e=engine(),s=e.newState();
 assert.deepEqual(Array.from(s.championsHistory),[]);
 s.round=152;
 for(const group of ["A","B"])s.teams.filter(t=>t.group===group).forEach((t,i)=>{t.wins=60-i*5;t.losses=16+i*5;});
 e.startPlayoffs(s);
 for(const q of [...s.postseason.series])e.simulatePostseasonSeries(s,q.id);
 e.advancePostseason(s);
 for(const q of [...s.postseason.series])e.simulatePostseasonSeries(s,q.id);
 e.advancePostseason(s);
 e.simulatePostseasonSeries(s,"final");
 e.advancePostseason(s);
 const record=s.championsHistory[0],final=s.postseason.series[0];
 assert.equal(s.championsHistory.length,1);
 assert.equal(record.championId,final.winner);
 const championClub=s.teams.find(t=>t.id===final.winner);assert.equal(championClub.currentManager.career.championships,1);
 assert.ok(record.championName);assert.ok(record.runnerUpName);
 assert.equal(record.championWins,4);assert.ok(record.runnerUpWins>=0&&record.runnerUpWins<=3);
 assert.equal(e.advancePostseason(s),false);
 assert.equal(s.championsHistory.length,1);
 e.newSeason(s);
 assert.equal(s.championsHistory.length,1);
 assert.equal(s.championsHistory[0].season,s.season-1);
});
test("la temporada registra enfrentamientos directos y los reinicia al cambiar de campaña",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0],home=s.teams.find(team=>team.id===game.home),away=s.teams.find(team=>team.id===game.away);
 const result=e.play(s,game),homeRecord=home.headToHead[away.id],awayRecord=away.headToHead[home.id];
 assert.ok(homeRecord&&awayRecord);
 assert.equal(homeRecord.wins+homeRecord.losses,1);assert.equal(awayRecord.wins+awayRecord.losses,1);
 assert.equal(homeRecord.wins,awayRecord.losses);assert.equal(homeRecord.losses,awayRecord.wins);
 e.newSeason(s);
 assert.equal(Object.keys(home.headToHead).length,0);
 assert.equal(Object.keys(away.headToHead).length,0);
 assert.ok(result.winner);
});

test("clasificación: usa enfrentamientos directos y criterios deterministas para desempatar",()=>{
 const e=engine(),s=e.newState(),[a,b,c]=s.teams;
 [a,b,c].forEach(team=>{team.wins=10;team.losses=5;team.runsFor=50;team.runsAgainst=50;team.headToHead={};});
 a.headToHead[b.id]={wins:2,losses:0};a.headToHead[c.id]={wins:1,losses:1};
 b.headToHead[a.id]={wins:0,losses:2};b.headToHead[c.id]={wins:2,losses:0};
 c.headToHead[a.id]={wins:1,losses:1};c.headToHead[b.id]={wins:0,losses:2};
 assert.equal(JSON.stringify(e.standings(s).slice(0,3).map(team=>team.id)),JSON.stringify([a.id,b.id,c.id]));
 [a,b,c].forEach(team=>team.headToHead={});
 a.runsFor=55;a.runsAgainst=55;b.runsFor=52;b.runsAgainst=52;c.runsFor=50;c.runsAgainst=50;
 assert.equal(JSON.stringify(e.standings(s).slice(0,3).map(team=>team.id)),JSON.stringify([a.id,b.id,c.id]));
});

test("playoffs: ocho clasificados, bracket por grupo y final A contra B (5/5/7)",()=>{
  const e=engine(),s=e.newState();s.round=152;
  for(const group of ["A","B"]){
    const clubs=s.teams.filter(t=>t.group===group);
    clubs.forEach((t,i)=>{t.wins=60-i*5;t.losses=16+i*5;});
  }
  const p=e.startPlayoffs(s);
  assert.equal(p.format,"eight-team-cross-group");
  assert.equal(p.round,"Cuartos de final");
  assert.equal(p.series.length,4);
  assert.ok(p.series.every(x=>x.bestOf===5));
  for(const group of ["A","B"]){
    const ranked=e.standings(s,group),upper=p.series.find(x=>x.id==="qf-"+group+"-1"),lower=p.series.find(x=>x.id==="qf-"+group+"-2");
    assert.equal(upper.highSeed,ranked[0].id);assert.equal(upper.lowSeed,ranked[3].id);
    assert.equal(lower.highSeed,ranked[1].id);assert.equal(lower.lowSeed,ranked[2].id);
    assert.ok(p.series.filter(x=>x.group===group).every(x=>s.teams.find(t=>t.id===x.highSeed).group===group&&s.teams.find(t=>t.id===x.lowSeed).group===group));
  }
  assert.throws(()=>e.startPlayoffs(s));
  for(const q of [...p.series])e.simulatePostseasonSeries(s,q.id);
  assert.equal(e.advancePostseason(s),true);
  assert.equal(s.postseason.round,"Semifinales");
  assert.equal(s.postseason.series.length,2);
  assert.ok(s.postseason.series.every(x=>x.bestOf===5));
  for(const q of [...s.postseason.series])e.simulatePostseasonSeries(s,q.id);
  assert.equal(e.advancePostseason(s),true);
  assert.equal(s.postseason.round,"Gran Final");
  assert.equal(s.postseason.series.length,1);
  assert.equal(s.postseason.series[0].bestOf,7);
  const final=s.postseason.series[0],finalA=s.teams.find(t=>t.id===final.highSeed),finalB=s.teams.find(t=>t.id===final.lowSeed);
  assert.equal(finalA.group,"A");assert.equal(finalB.group,"B");
  e.simulatePostseasonSeries(s,"final");
  assert.equal(e.advancePostseason(s),true);
  assert.equal(s.postseason.round,"Campeón");
  assert.ok(s.postseason.champion);
  assert.equal(e.advancePostseason(s),false);
});
test("no permite iniciar playoffs antes de completar temporada",()=>{
  const e=engine(),s=e.newState();assert.throws(()=>e.startPlayoffs(s));
});

test("una partida nueva comienza en 2027 con el historial vacío",()=>{
 const s=engine().newState();
 assert.equal(s.season,2027);
 assert.equal(s.round,0);
 assert.equal(s.championsHistory.length,0);
 assert.equal(Object.keys(s.records.players||{}).length,0);
 assert.equal(Object.keys(s.records.teams||{}).length,0);
 assert.ok(s.teams.every(t=>t.players.every(p=>!p.awards?.length)));
});
test("la interfaz ofrece reiniciar explícitamente una partida en 2027",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8");
 assert.ok(html.includes('id="new-game"'));
 assert.ok(ui.includes('$("new-game").addEventListener("click"'));
 assert.ok(ui.includes("state=PM_ENGINE.newState(selectedTeamId)"));
 assert.ok(ui.includes("Se borrará la partida actual de este navegador"));
});

test("cada franquicia recibe una plantilla completa y válida de 25 jugadores",()=>{
 const s=engine().newState(),all=[];
 for(const club of s.teams){
  assert.equal(club.players.length,25,club.name);
  assert.equal(club.players.filter(p=>p.role==="position").length,14,club.name);
  assert.equal(club.players.filter(p=>p.role==="pitcher").length,11,club.name);
  assert.equal(new Set(club.players.map(p=>p.id)).size,25);
  assert.equal(new Set(club.players.map(p=>p.name)).size,25);
  for(const p of club.players){
   assert.ok(p.age>=18&&p.age<=36);assert.ok(p.overall>=0&&p.overall<=100);
   assert.ok(p.potential>=p.overall&&p.potential<=100);
   assert.ok(["D","Z"].includes(p.bats)&&["D","Z"].includes(p.throws));
   for(const rating of Object.values(p.attributes))assert.ok(rating>=0&&rating<=100);
   if(p.role==="pitcher")assert.ok(["SP","RP","CP"].includes(p.position));
   else assert.ok(["C","1B","2B","3B","SS","OF"].includes(p.position));
  }
  all.push(...club.players);
 }
 assert.equal(all.length,500);assert.equal(new Set(all.map(p=>p.id)).size,500);
});
test("los cuatro clubes caribeños usan sus bancos regionales documentados sin etiquetas étnicas",()=>{
 const s=engine().newState();
 const ids=["club-caribe-norte","club-caribe-sur","club-las-minas","club-zelaya-central"];
 const bankContext={window:{}};
 vm.runInNewContext(fs.readFileSync("js/roster-surname-banks.js","utf8"),bankContext);
 const banks=bankContext.window.PM_ROSTER_NAMES.banks;
 const chinese=["Leyton","Chow","Quant","Chang","Lau","Wong","Woo","Kuan","Lee","Law","Fong","Siu","Sujo","Samcam","Cheng","How","Chau","Tom","Wang","Ow","Chin","Ching","Chiong","Lao","King","Samqui","Wing","Ho","Kan","Kin","Kwok"];
 const caribbeanSurnames=new Set(ids.flatMap(id=>banks[id]));
 const otherTeamSurnames=new Set(Object.entries(banks).filter(([id])=>!ids.includes(id)).flatMap(([,names])=>names));
 const exclusiveCaribbean=new Set([...caribbeanSurnames].filter(name=>!otherTeamSurnames.has(name)));
 for(const id of ids){
  const club=s.teams.find(t=>t.id===id);
  assert.equal(club.players.length,25,id);
  assert.ok(club.players.every(p=>!Object.hasOwn(p,"ethnicity")),id);
  assert.ok(club.players.every(p=>!["Wei","Ming","Jian","Jun","Hao","Yong","Lei","Tao","Xin","Qiang"].includes(p.name.split(" ")[0])),id);
  for(const player of club.players){
   const surname=player.name.split(" ").slice(1).join(" ");
   assert.ok(banks[id].includes(surname),id+" debe generar apellidos de su banco aprobado: "+surname);
  }
  assert.ok(banks[id].some(surname=>chinese.includes(surname)),id+" debe conservar apellidos de familias chinas en su banco");
 }
 const nonCaribbean=s.teams.filter(club=>!ids.includes(club.id));
 for(const club of nonCaribbean){
  assert.ok(club.players.every(player=>!exclusiveCaribbean.has(player.name.split(" ").slice(1).join(" "))),club.id+" no debe usar apellidos exclusivos de los clubes caribeños");
 }
});

test("ratings: distribución exacta, potenciales y equilibrio competitivo de los 20 equipos",()=>{
 const s=engine().newState(),players=s.teams.flatMap(club=>club.players),validator=ratingsModule().validateRatings(s.teams);
 assert.equal(players.length,500);
 const expected={"90-99":4,"85-89":13,"80-84":35,"75-79":80,"70-74":100,"65-69":100,"60-64":80,"50-59":70,"40-49":18};
 for(const row of validator.distribution)assert.equal(row.count,expected[row.range],"Distribución "+row.range);
 assert.equal(players.filter(p=>p.overall>=95).length,1,"como máximo una superestrella puede tener OVR 95+");
 assert.equal(players.filter(p=>p.overall>=85).length,17);
 assert.ok(players.every(p=>p.overall>=40&&p.overall<=99));
 assert.ok(players.every(p=>p.potential>=p.overall&&p.potential<=99));
 assert.equal(players.filter(p=>p.age>=18&&p.age<=23&&p.overall<=65&&p.potential>=90).length,3,"debe haber exactamente tres prospectos de potencial 90+");
 assert.ok(players.filter(p=>p.age>=18&&p.age<=23&&p.overall<=65&&p.potential>=75&&p.potential<90).length>=10,"debe existir una base de prospectos jóvenes con potencial 75–89");
 assert.ok(players.filter(p=>p.overall>=90).every(p=>p.potential-p.overall<=1),"las estrellas deben estar cerca de su techo");
 for(const club of s.teams)assert.ok(club.players.filter(p=>p.overall>=85).length<=1,club.name+" no puede tener más de un jugador 85+");
 assert.ok(validator.teamReports.every(x=>x.starters===15));
 assert.ok(validator.teamReports.every(x=>x.ace80<=1),"cada equipo puede tener como máximo un abridor de 80+");
 assert.ok(validator.teamReports.every(x=>x.benchAverage>0&&x.weightedAverage>0));
 assert.ok(validator.starterAverageRange<=4,"los promedios titulares deben quedar dentro de ±2 puntos");
 assert.equal(validator.valid,true,validator.errors.join("; "));
});

test("cada club inicia con alineación, banca, rotación y bullpen coherentes",()=>{
 const s=engine().newState();
 for(const club of s.teams){
  const ids=club.players.map(p=>p.id);
  assert.equal(club.lineup.length,9,club.name);
  assert.equal(new Set(club.lineup).size,9);
  assert.ok(club.lineup.every(id=>ids.includes(id)&&club.players.find(p=>p.id===id).role==="position"));
  assert.equal(club.bench.length,5);
  assert.ok(club.bench.every(id=>ids.includes(id)&&!club.lineup.includes(id)));
  assert.equal(club.rotation.length,5);
  assert.ok(club.rotation.every(id=>club.players.find(p=>p.id===id).position==="SP"));
  assert.equal(club.bullpen.length,6);
  assert.ok(club.bullpen.every(id=>["RP","CP"].includes(club.players.find(p=>p.id===id).position)));
  assert.equal(Object.keys(club.playerStats).length,25);
  assert.ok(club.players.every(p=>club.playerStats[p.id].G===0));
  assert.ok(club.players.every(p=>["PA","AB","H","2B","3B","HR","R","RBI","SB","BB","SO","E","IPouts","ER","UER","SO_pitch"].every(k=>club.playerStats[p.id][k]===0)));
 }
});

function statsModule(){
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync("js/stats.js","utf8"),context);
 return context.window.PM_STATS;
}
test("edición de alineación: cambia titular por suplente y reordena titulares sin duplicados",()=>{
 const e=engine(),club=e.newState().teams[0],original=club.lineup[0],bench=club.bench[0],second=club.lineup[1];
 e.setLineupSlot(club,0,bench);
 assert.equal(club.lineup[0],bench);
 assert.ok(club.bench.includes(original));
 assert.ok(!club.bench.includes(bench));
 e.setLineupSlot(club,0,second);
 assert.equal(club.lineup[0],second);
 assert.equal(club.lineup[1],bench);
 assert.equal(new Set(club.lineup).size,9);
 assert.equal(club.bench.length,5);
 assert.throws(()=>e.setLineupSlot(club,0,club.rotation[0]));
});
test("gestión: permite elegir cualquier abridor de la rotación para la próxima apertura",()=>{
 const e=engine(),club=e.newState().teams[0],first=club.rotation[0],chosen=club.rotation[3];
 assert.equal(e.setStartingPitcher(club,chosen),true);
 assert.equal(club.rotation[0],chosen);
 assert.equal(club.rotation[3],first);
 assert.equal(club.players.find(p=>p.id===chosen).role,"pitcher");
 assert.throws(()=>e.setStartingPitcher(club,club.bullpen[0]));
});
test("estadísticas: AVG, ERA e innings se calculan con precisión de tercios",()=>{
 const s=statsModule();
 assert.equal(s.battingAverage({H:42,AB:120}),0.35);
 assert.equal(s.battingAverage({H:0,AB:0}),0);
 assert.equal(s.earnedRunAverage({ER:7,UER:12,IPouts:63}),3);
 assert.equal(s.teamTotals({wins:0,losses:0,players:[{id:"p"}],playerStats:{p:{ER:7,UER:12,IPouts:63,E:2}}}).UER,12);
 assert.equal(s.innings({IPouts:29}),"9.2");
});
test("estadísticas: suma producción colectiva y ordena líderes",()=>{
 const s=statsModule(),teams=[
  {id:"a",name:"Club A",wins:4,losses:2,players:[{id:"a1",name:"Bateador A",role:"position"},{id:"a2",name:"Pitcher A",role:"pitcher"}],playerStats:{a1:{PA:20,AB:20,H:8,HR:2,"2B":1,"3B":0,SB:3,RBI:6,R:5,BB:2,SO:4},a2:{IPouts:18,ER:3,SO_pitch:8,W:2,HA:5}}},
  {id:"b",name:"Club B",wins:3,losses:3,players:[{id:"b1",name:"Bateador B",role:"position"},{id:"b2",name:"Pitcher B",role:"pitcher"}],playerStats:{b1:{PA:20,AB:20,H:10,HR:1,"2B":2,"3B":1,SB:4,RBI:7,R:6,BB:1,SO:3},b2:{IPouts:18,ER:1,SO_pitch:10,W:1,HA:4}}}
 ];
 assert.equal(s.teamTotals(teams[0]).HR,2);
 assert.equal(s.teamTotals(teams[1]).AVG,0.5);
 assert.equal(s.leaderboard(teams,"H")[0].name,"Bateador B");
 assert.equal(s.leaderboard(teams,"AVG")[0].name,"Bateador B");
 assert.equal(s.leaderboard(teams,"SO_pitch")[0].name,"Pitcher B");
 assert.equal(s.leaderboard(teams,"ERA")[0].name,"Pitcher B");
 assert.equal(s.teamLeaderboard(teams,"HR")[0].teamName,"Club A");
 assert.equal(s.teamTotals(teams[0]).E,0);
});
test("estadísticas colectivas: excluye clubes sin denominador válido al ordenar AVG y ERA",()=>{
 const s=statsModule(),teams=[
  {id:"empty",name:"Club sin estadísticas",wins:0,losses:0,players:[],playerStats:{}},
  {id:"valid",name:"Club con estadísticas",wins:5,losses:1,players:[],playerStats:{p:{AB:100,H:30,IPouts:90,ER:12}}}
 ];
 assert.equal(s.teamLeaderboard(teams,"AVG").length,1);
 assert.equal(s.teamLeaderboard(teams,"AVG")[0].teamId,"valid");
 assert.equal(s.teamLeaderboard(teams,"ERA").length,1);
 assert.equal(s.teamLeaderboard(teams,"ERA")[0].teamId,"valid");
 assert.equal(s.teamLeaderboard(teams,"ERA")[0].value,3.6);
});
test("récords: conserva marcas individuales y colectivas de temporada",()=>{
 const s=statsModule(),teams=[{id:"x",name:"X",wins:5,losses:1,players:[{id:"x1",name:"Jugador X",role:"position"},{id:"x2",name:"Lanzador X",role:"pitcher"}],playerStats:{x1:{AB:20,H:10,HR:4},x2:{IPouts:18,ER:2,SO_pitch:15,W:5}}}];
 teams[0].playerStats.x1.E=3;
 const book=s.updateRecords(null,teams,2027);
 assert.equal(book.players.HR.value,4);
 assert.equal(book.players.SO_pitch.value,15);
 assert.equal(book.teams.HR.value,4);
 assert.equal(book.teams.E.value,3);
 assert.equal(book.teams.W.value,5);
 assert.equal(book.teams.HR.teamId,"x");
 assert.equal(book.teams.HR.teamName,"X");
 assert.equal(book.teams.HR.season,2027);
 const updated=s.updateRecords(book,teams,2028);
 assert.equal(updated.players.HR.season,2027);
});

test("un partido acredita estadísticas reales de bateo y pitcheo sin duplicar juegos",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0][0];
 const result=e.play(s,g);
 assert.ok(result.innings>=9);
 for(const club of [s.teams.find(t=>t.id===g.home),s.teams.find(t=>t.id===g.away)]){
  const bat=club.players.filter(p=>p.role==="position").map(p=>club.playerStats[p.id]);
  const pit=club.players.filter(p=>p.role==="pitcher").map(p=>club.playerStats[p.id]);
  const total=(rows,key)=>rows.reduce((n,x)=>n+(x[key]||0),0);
  assert.ok(total(bat,"PA")>0);
  assert.ok(total(bat,"AB")>=total(bat,"H"));
  assert.equal(total(bat,"R"),club.runsFor);
  assert.ok(total(pit,"IPouts")>=24);
  assert.ok(bat.every(x=>x.G<=1));
  assert.ok(pit.every(x=>x.G<=1));
  assert.equal(total(pit,"W")+total(pit,"L"),1);
 }
});
test("los playoffs integran estadísticas individuales una sola vez y no alteran la clasificación regular",()=>{
 const e=engine(),s=e.newState();s.round=152;
 for(const group of ["A","B"])s.teams.filter(t=>t.group===group).forEach((team,index)=>{team.wins=60-index*5;team.losses=16+index*5;});
 e.startPlayoffs(s);
 const series=s.postseason.series[0],clubs=[s.teams.find(t=>t.id===series.highSeed),s.teams.find(t=>t.id===series.lowSeed)];
 const recordsBefore=clubs.map(team=>({wins:team.wins,losses:team.losses})),managerGames=clubs.map(team=>team.currentManager.career.games);
 const original=Math.random;let seed=123456789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 try{e.simulatePostseasonGame(s,series.id);}finally{Math.random=original;}
 const tracked=clubs.flatMap(team=>team.players.map(player=>({team,player}))).filter(({player})=>Object.values(player.postseasonStats||{}).some(value=>Number(value)>0));
 assert.ok(tracked.length>0,"debe haber jugadores con estadísticas de playoffs");
 tracked.forEach(({team,player})=>{
  assert.equal(player.postseasonStatsIntegrated,true);
  const line=team.playerStats[player.id]||{};
  for(const [key,value] of Object.entries(player.postseasonStats))assert.ok((Number(line[key])||0)>=Number(value),"la línea acumulada debe incluir la actuación de playoffs");
  assert.deepEqual(JSON.parse(JSON.stringify(e.playerCombinedSeasonStats(s,player.id))),JSON.parse(JSON.stringify(e.playerSeasonStats(s,player.id))),"no debe sumar dos veces el split de postemporada");
 });
 clubs.forEach((team,index)=>{
  assert.equal(team.wins,recordsBefore[index].wins);assert.equal(team.losses,recordsBefore[index].losses);
  assert.equal(team.currentManager.career.games,managerGames[index]+1,"cada manager debe recibir un solo juego");
  assert.ok(Object.values(team.recentPitcherUsage||{}).some(entry=>(entry.games||[]).some(game=>game.appearances>0)),"el uso del bullpen de playoffs debe persistir en el club para el siguiente juego de la serie");
 });
});
test("los playoffs archivan las líneas individuales al iniciar la siguiente temporada",()=>{
 const e=engine(),s=e.newState();s.round=152;
 for(const group of ["A","B"])s.teams.filter(t=>t.group===group).forEach((team,index)=>{team.wins=60-index*5;team.losses=16+index*5;});
 e.startPlayoffs(s);
 const series=s.postseason.series[0],clubs=[s.teams.find(t=>t.id===series.highSeed),s.teams.find(t=>t.id===series.lowSeed)];
 const original=Math.random;let seed=987654321;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 try{e.simulatePostseasonGame(s,series.id);}finally{Math.random=original;}
 const tracked=clubs.flatMap(team=>team.players).find(player=>Object.values(player.postseasonStats||{}).some(value=>Number(value)>0));
 assert.ok(tracked,"debe existir una línea de postemporada");
 const oldStats={...tracked.postseasonStats},combined={...e.playerSeasonStats(s,tracked.id)},regularStats={...combined},oldSeason=s.season;
 Object.entries(oldStats).forEach(([key,value])=>{regularStats[key]=Math.max(0,(Number(regularStats[key])||0)-Number(value));});
 assert.deepEqual(JSON.parse(JSON.stringify(e.playerCombinedSeasonStats(s,tracked.id))),JSON.parse(JSON.stringify(combined)),"las estadísticas combinadas no deben volver a sumar los playoffs");
 e.newSeason(s);
 const archived=s.retiredPlayers.find(player=>player.id===tracked.id)||s.teams.flatMap(team=>team.players).find(player=>player.id===tracked.id);
 assert.ok(archived,"el jugador debe seguir en el registro tras el cambio de temporada");
 assert.equal(archived.postseasonHistory.at(-1).season,oldSeason);
 assert.deepEqual(JSON.parse(JSON.stringify(archived.postseasonHistory.at(-1).stats)),oldStats);
 assert.deepEqual(JSON.parse(JSON.stringify(archived.seasonHistory.at(-1).regularStats)),regularStats);
 assert.deepEqual(JSON.parse(JSON.stringify(archived.seasonHistory.at(-1).postseasonStats)),oldStats);
 Object.keys(oldStats).forEach(key=>assert.equal(archived.seasonHistory.at(-1).stats[key],(Number(regularStats[key])||0)+(Number(oldStats[key])||0),"el historial debe guardar el total combinado"));
 Object.keys(oldStats).forEach(key=>assert.equal(archived.careerStats[key],(Number(regularStats[key])||0)+(Number(oldStats[key])||0),"la carrera debe acumular playoffs una sola vez"));
 assert.deepEqual(JSON.parse(JSON.stringify(archived.postseasonStats)),{});
});
test("los partidos de playoffs acumulan estadísticas de jugador sin alterar standings regulares",()=>{
 const e=engine(),s=e.newState();s.round=152;
 for(const group of ["A","B"]){s.teams.filter(t=>t.group===group).forEach((t,i)=>{t.wins=60-i*5;t.losses=16+i*5;});}
 e.startPlayoffs(s);
 const clubs=s.postseason.series[0],teams=[s.teams.find(t=>t.id===clubs.highSeed),s.teams.find(t=>t.id===clubs.lowSeed)];
 const records=teams.map(team=>({wins:team.wins,losses:team.losses})),before=teams.reduce((n,t)=>n+t.players.reduce((m,p)=>m+(Number(t.playerStats[p.id]?.PA)||0),0),0);
 e.simulatePostseasonGame(s,clubs.id);
 const after=teams.reduce((n,t)=>n+t.players.reduce((m,p)=>m+(Number(t.playerStats[p.id]?.PA)||0),0),0);
 assert.ok(after>before,"el partido de playoffs debe sumar PA a los acumuladores de temporada");
 teams.forEach((team,index)=>{assert.equal(team.wins,records[index].wins);assert.equal(team.losses,records[index].losses);});
});

test("el motor selecciona relevistas y cerrador según entrada y ventaja",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],state={
  [club.id]:{pitcherId:club.rotation[0],pitches:24,used:[],saveCandidate:null}
 };
 const rp=e.selectPitcher(club,7,0,state);
 assert.equal(rp.position,"RP");
 assert.equal(state[club.id].used.includes(rp.id),true);
 const cp=e.selectPitcher(club,9,2,state);
 assert.equal(cp.position,"CP");
 assert.equal(state[club.id].saveCandidate,cp.id);
 assert.equal(state[club.id].lastDecision.reason,"situación de salvamento");
 assert.equal(e.selectPitcher(club,9,2,state).id,cp.id,"el cerrador activo no debe ser sustituido por otro relevista en la misma situación");
});

test("salvamento automático: ventaja de cuatro carreras crea candidato si la carrera del empate está en base, al bate o en espera",()=>{
 const e=engine(),club=e.newState().teams[0],starter=club.rotation[0];
 const state={[club.id]:{pitcherId:starter,pitches:90,used:[],saveCandidate:null}};
 const rp=e.selectPitcher(club,8,4,state,2);
 assert.equal(rp.position,"RP");
 assert.equal(state[club.id].saveCandidate,rp.id);
});
test("salvamento automático: ventaja de cuatro carreras sin suficientes corredores no crea candidato",()=>{
 const e=engine(),club=e.newState().teams[0],starter=club.rotation[0];
 const state={[club.id]:{pitcherId:starter,pitches:90,used:[],saveCandidate:null}};
 const rp=e.selectPitcher(club,8,4,state,1);
 assert.equal(rp.position,"RP");
 assert.equal(state[club.id].saveCandidate,null);
});
test("fatiga acumulada: la IA prefiere el relevista más descansado",()=>{
 const e=engine(),club=e.newState().teams[0],starter=club.rotation[0];
 const relievers=club.bullpen.map(id=>club.players.find(p=>p.id===id)).filter(p=>p?.position==="RP");
 assert.ok(relievers.length>=2);
 relievers.forEach((p,i)=>p.pitchingFatigue=i===0?95:5+i);
 const expected=[...relievers].sort((a,b)=>a.pitchingFatigue-b.pitchingFatigue)[0];
 const state={[club.id]:{pitcherId:starter,pitches:85,used:[],saveCandidate:null}};
 assert.equal(e.selectPitcher(club,7,0,state).id,expected.id);
});
test("fatiga: el abridor se mantiene hasta el umbral de carga y luego entra un relevista",()=>{
 const e=engine(),club=e.newState().teams[0],starter=club.rotation[0];
 const state={[club.id]:{pitcherId:starter,pitches:84,used:[],saveCandidate:null}};
 assert.equal(e.selectPitcher(club,6,0,state).id,starter);
 state[club.id].pitches=85;
 assert.equal(e.selectPitcher(club,6,0,state).position,"RP");
});
test("premios: el campeón de bateo usa los partidos acumulados de todos los clubes tras un traspaso",()=>{
 const e=engine();
 const build=(pa)=>{
  const s=e.newState(),current=s.teams[0],former=s.teams[1],player=current.players.find(p=>p.role==="position");
  player.proDebutSeason=s.season-1;
  player.seasonTeamGames={[current.id]:40,[former.id]:36};
  current.wins=20;current.losses=20;former.wins=18;former.losses=18;
  current.playerStats[player.id]={PA:Math.ceil(pa/2),AB:Math.ceil(pa/2),H:Math.floor(pa*.4),HR:0,RBI:0,R:0,SB:0,BB:0,SO:0,PO:0,A:0,E:0};
  former.playerStats[player.id]={PA:Math.floor(pa/2),AB:Math.floor(pa/2),H:Math.floor(pa*.4),HR:0,RBI:0,R:0,SB:0,BB:0,SO:0,PO:0,A:0,E:0};
  return {s,player};
 };
 const below=build(230),belowAwards=e.calculateSeasonAwards(below.s);
 assert.equal(belowAwards.some(a=>a.category==="batting-champion"),false,"230 PA no alcanzan 3.1 PA por 152 partidos acumulados");
 const qualified=build(240),qualifiedAwards=e.calculateSeasonAwards(qualified.s);
 assert.equal(qualifiedAwards.find(a=>a.category==="batting-champion")?.playerId,qualified.player.id,"240 PA sí superan el mínimo de 236");
});
test("AVG: excluye jugadores sin turnos oficiales aunque alcancen PA por boletos",()=>{
 const s=statsModule(),teams=[{id:"x",name:"Club X",wins:10,losses:0,players:[{id:"x1",name:"Solo Boletos",role:"position"}],playerStats:{x1:{PA:40,AB:0,H:0,BB:40}}}];
 assert.equal(s.leaderboard(teams,"AVG").length,0);
});

test("partido interactivo: el visitante batea la alta de novena aunque el local vaya ganando",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId);
 const session=e.startGameSession(s,g);
 session.inning=9;session.half="T";session.homeRuns=1;session.awayRuns=0;
 const result=e.advanceGameSession(s);
 assert.equal(session.result,null);
 assert.equal(session.inning,9);
 assert.equal(session.half,"T");
 assert.equal(result.roundCompleted,false);
});

test("jornada simulada: conserva los diez marcadores finales en el panel",()=>{
 const e=engine(),s=e.newState();
 const results=e.simulateRound(s);
 assert.equal(results.length,10);
 assert.equal(s.round,1);
 assert.equal(s.played[0].length,10);
 assert.equal(s.roundSessions.length,10);
 assert.ok(s.roundSessions.every(item=>item.result));
 assert.deepEqual(s.roundSessions.map(item=>item.result),results);
});

test("jornada simultánea: no permite simular otra fecha mientras hay partidos activos",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId);
 e.startGameSession(s,g);
 assert.equal(s.roundSessions.length,10);
 assert.throws(()=>e.simulateRound(s),/Termina la jornada en curso/);
});

test("cambios en vivo: reconstruye la banca si un guardado activo la tiene vacía o desactualizada",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId);
 const session=e.startGameSession(s,game),club=s.teams.find(team=>team.id===s.userTeamId);
 const lineup=new Set(club.lineup),expected=club.players.filter(player=>player.role==="position"&&!lineup.has(player.id)).map(player=>player.id);
 club.bench=[];
 const available=e.availableGameBench(club);
 assert.deepEqual(e.availableGameBench(s,club.id),available,"la firma state + teamId también debe resolver el equipo correcto");
 assert.ok(available.length>0,"la banca debe reconstruirse desde los jugadores fuera de la alineación");
 assert.deepEqual(available,expected.filter(id=>e.playerAvailable(club.players.find(player=>player.id===id))));
 assert.deepEqual(club.bench,expected);
 const outgoing=club.lineup[0],incoming=available[0];
 session.half=club.id===session.awayId?"T":"B";
 session.pendingAtBat={batterId:outgoing,pitcherId:session.pitchingState[club.id===session.homeId?session.awayId:session.homeId].pitcherId,balls:0,strikes:0,pitchCount:0};
 const change=e.changeGameBatter(s,club.id,incoming);
 assert.equal(club.lineup[0],incoming);
 assert.ok(!club.bench.includes(incoming));
 assert.ok(club.removedPlayers.includes(outgoing));
 assert.throws(()=>e.changeGameBatter(s,club.id,outgoing),/banca/);
});
test("cambios en vivo: recupera roles y listas de banca y bullpen dañadas en una partida guardada",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),original=e.newState(),clubId=original.userTeamId;
 e.save(original);
 const saved=JSON.parse(storage.value),savedClub=saved.teams.find(team=>team.id===clubId);
 savedClub.players.forEach(player=>{delete player.role;});
 savedClub.bench=[];savedClub.bullpen=[];
 storage.value=JSON.stringify(saved);
 const s=e.load(),club=s.teams.find(team=>team.id===clubId);
 assert.ok(club.players.every(player=>player.role==="position"||player.role==="pitcher"),"load debe recuperar los roles de toda la plantilla");
 assert.equal(club.bench.length,5,"load debe reconstruir los cinco suplentes");
 assert.equal(club.bullpen.length,6,"load debe reconstruir los seis relevistas");
 const game=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId);
 const session=e.startGameSession(s,game);
 const batters=e.availableGameBench(club);
 const relievers=e.availableGameBullpen(club,session.pitchingState[club.id]);
 assert.equal(batters.length,5,"debe recuperar los cinco suplentes de posición");
 assert.equal(relievers.length,6,"debe recuperar los seis relevistas cuando ninguno ha entrado");
 const reliever=relievers[0];
 e.changeGamePitcher(s,club.id,reliever);
 assert.equal(session.pitchingState[club.id].pitcherId,reliever);
 session.half=club.id===session.awayId?"T":"B";
 const outgoing=club.lineup[0],incoming=batters[0];
 session.pendingAtBat={batterId:outgoing,pitcherId:session.pitchingState[club.id].pitcherId,balls:0,strikes:0,pitchCount:0};
 assert.ok(e.changeGameBatter(s,club.id,incoming).incoming);
 const defender=e.availableGameBench(club)[0];
 assert.ok(defender);
 assert.ok(e.changeGameDefender(s,club.id,"LF",defender).incoming);
});
test("cambios en vivo: corrige roles válidos pero incompatibles con la posición del jugador",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 const game=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId);
 const session=e.startGameSession(s,game);
 const positionPlayers=club.players.filter(player=>!["SP","RP","CP"].includes(String(player.position).toUpperCase()));
 const pitchers=club.players.filter(player=>["SP","RP","CP"].includes(String(player.position).toUpperCase()));
 positionPlayers.forEach(player=>{player.role="pitcher";});
 pitchers.forEach(player=>{player.role="position";});
 club.bench=[];club.bullpen=[];
 const bench=e.availableGameBench(club);
 const bullpen=e.availableGameBullpen(club,session.pitchingState[club.id]);
 assert.equal(bench.length,5,"debe recuperar suplentes aunque su role guardado diga pitcher");
 assert.equal(bullpen.length,6,"debe recuperar relevistas aunque su role guardado diga position");
 assert.ok(positionPlayers.every(player=>player.role==="position"));
 assert.ok(pitchers.every(player=>player.role==="pitcher"));
});
test("sustitución de bateador: reemplaza al próximo bateador y conserva su posición defensiva",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.away;e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.away),slot=(club.battingCursor||0)%club.lineup.length,outgoing=club.lineup[slot];
 const position=Object.entries(club.fielding).find(([,id])=>id===outgoing)[0];
 const compatible=position==="LF"||position==="CF"||position==="RF"?"OF":position;
 const incoming=club.bench.find(id=>club.players.find(p=>p.id===id).position===compatible);
 assert.ok(incoming);
 const change=e.changeGameBatter(s,club.id,incoming);
 assert.equal(change.outgoing,club.players.find(p=>p.id===outgoing).name);
 assert.equal(club.lineup[slot],incoming);
 assert.equal(club.fielding[position],incoming);
 assert.ok(club.removedPlayers.includes(outgoing));
 assert.ok(!club.bench.includes(incoming));
 assert.throws(()=>e.changeGameBatter(s,club.id,outgoing));
});
test("sustitución en turno pendiente: el bateador emergente hereda la aparición y no altera el siguiente puesto",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.away;
 const session=e.startGameSession(s,g),club=s.teams.find(t=>t.id===g.away);
 const originalFirstPitch=Math.random;Math.random=()=>0;
 try{e.advanceGameSession(s,{pitchByPitch:true});}finally{Math.random=originalFirstPitch;}
 assert.ok(session.pendingAtBat);
 const originalId=session.pendingAtBat.batterId,slot=club.lineup.indexOf(originalId),cursor=club.battingCursor;
 assert.equal(slot,0);
 const position=Object.entries(club.fielding).find(([,id])=>id===originalId)[0];
 const compatible=position==="LF"||position==="CF"||position==="RF"?"OF":position;
 const incoming=club.bench.find(id=>club.players.find(p=>p.id===id).position===compatible);
 assert.ok(incoming);
 const original=Math.random;Math.random=()=>.99;
 try{
  const change=e.changeGameBatter(s,club.id,incoming);
  assert.equal(change.slot,slot+1);
  assert.equal(session.pendingAtBat.batterId,incoming);
  assert.equal(club.lineup[slot],incoming);
  assert.equal(club.fielding[position],incoming);
  assert.equal(club.battingCursor,cursor);
  assert.ok(!club.bench.includes(incoming));
  let result,steps=0;
  do{result=e.advanceGameSession(s,{pitchByPitch:true});steps++;}while(!session.lastPlay&&steps<15);
  assert.ok(session.lastPlay);
  assert.equal(session.lastPlay.batterId,incoming);
  assert.equal(club.battingCursor,cursor);
 }finally{Math.random=original;}
});
test("sustitución defensiva antes del primer turno: conserva al primer bateador para la próxima media entrada",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;
 const session=e.startGameSession(s,g),club=s.teams.find(t=>t.id===g.home);
 assert.equal(session.half,"T");
 const outgoing=club.fielding.LF,slot=club.lineup.indexOf(outgoing);
 const incoming=club.bench.find(id=>club.players.find(p=>p.id===id).position!=="OF");
 assert.ok(incoming);assert.ok(slot>=0);
 e.changeGameDefender(s,club.id,"LF",incoming);
 assert.equal(club.lineup[slot],incoming);
 assert.equal(club.battingCursor,0);
 assert.equal(club.lineup[club.battingCursor],club.lineup[0]);
});
test("partido interactivo: avanza por medias entradas y permite relevo manual",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);s.userTeamId=g.away;
 const session=e.startGameSession(s,g),home=s.teams.find(t=>t.id===g.home),away=s.teams.find(t=>t.id===g.away);
 assert.equal(session.inning,1);assert.equal(session.half,"T");
 assert.equal(s.roundSessions.length,10);
 assert.equal(s.roundSessions.filter(item=>!item.result).length,10);
 assert.doesNotThrow(()=>JSON.stringify(s.gameSession));
 assert.equal(e.changeGamePitcher(s,away.id,away.bullpen[0]),true,"el relevo puede programarse mientras el visitante batea");
 let halfResult,halfSteps=0;do{halfResult=e.advanceGameSession(s);halfSteps++;}while(!halfResult.halfCompleted&&!halfResult.result&&halfSteps<30);
 assert.equal(s.gameSession.half,"B");
 const reliever=away.bullpen.find(id=>!session.pitchingState[away.id].used.includes(id));
 assert.equal(e.changeGamePitcher(s,away.id,reliever),true);
 assert.equal(s.gameSession.pitchingState[away.id].pitcherId,reliever);
 assert.throws(()=>e.changeGamePitcher(s,away.id,reliever));
 let result=null,roundResult=null,steps=0;
 while(!roundResult?.roundCompleted&&steps<300){const advanced=e.advanceGameSession(s);if(advanced.result&&!result)result=advanced.result;roundResult=advanced;steps++;}
 assert.ok(result,"el partido del usuario debe terminar en un número razonable de jugadas");
 assert.ok(roundResult?.roundCompleted,"los diez partidos deben terminar y cerrar la fecha");
 assert.equal(s.round,1);
 assert.equal(s.roundSessions.length,10);
 assert.notEqual(result.homeRuns,result.awayRuns);
 assert.equal(result.linescore.reduce((n,row)=>n+row.away,0),result.awayRuns);
 assert.equal(result.linescore.reduce((n,row)=>n+row.home,0),result.homeRuns);
 assert.equal(home.wins+home.losses,1);assert.equal(away.wins+away.losses,1);
 assert.equal(s.played[0].length,10);
 assert.ok(away.playerStats[reliever].G>=1);
});
test("partido interactivo: no permite avanzar sin sesión ni cambiar lanzador después del final",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0][0];s.userTeamId=g.home;
 assert.throws(()=>e.advanceGameSession(s));
 e.startGameSession(s,g);
 const home=s.teams.find(t=>t.id===g.home);
 assert.throws(()=>e.changeGamePitcher(s,home.id,"no-existe"));
});

test("la interfaz interactiva tiene sintaxis válida y sus controles existen en el HTML",()=>{
 const ui=fs.readFileSync("js/ui.js","utf8");
 new vm.Script(ui,{filename:"js/ui.js"});
 assert.match(ui,/Atributos \(0–100\)/);assert.match(ui,/Velocidad de lanzamiento/);assert.match(ui,/Contacto/);assert.match(ui,/Control/);
 const html=fs.readFileSync("index.html","utf8");
 for(const id of ["play-game","autoplay-status","game-commentary","game-session-status","game-pitcher-select","relieve-pitcher","game-batter-select","substitute-batter","game-defense-position","game-defense-player","substitute-defender"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(ui,/function applyLiveGameChange\(change\)\{[\s\S]*?stopAutoplay\(\)/,"los cambios en vivo deben pausar la simulación antes de modificar el partido");
 assert.match(ui,/function relieve\(\)\{applyLiveGameChange\(/,"el relevo debe usar el flujo común de cambios");
 assert.match(ui,/function substituteBatter\(\)\{applyLiveGameChange\(/,"el bateador emergente debe usar el flujo común de cambios");
 assert.match(ui,/function substituteDefender\(\)\{applyLiveGameChange\(/,"el cambio defensivo debe usar el flujo común de cambios");
 assert.match(ui,/\$\("changes-sheet"\)\?\.close\(\);[\s\S]*?setTimeout\(startAutoplay,0\)/,"el flujo debe cerrar el diálogo y diferir la reanudación para liberar el hilo del navegador");
 assert.match(ui,/carreras anotadas/,"la narración debe describir el resultado y las carreras");
});

test("sustitución defensiva: cambia posición y puesto al bate sin permitir reingreso",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;
 const session=e.startGameSession(s,g),club=s.teams.find(t=>t.id===g.home);
 assert.equal(session.half,"T");
 assert.equal(Object.keys(club.fielding).length,8);
 assert.equal(new Set(Object.values(club.fielding)).size,8);
 const incoming=club.bench.find(id=>club.players.find(p=>p.id===id).position!=="OF");
 const outgoing=club.fielding.LF,slot=club.lineup.indexOf(outgoing);
 assert.ok(incoming);assert.ok(slot>=0);
 assert.ok(club.players.find(p=>p.id===incoming).position!=="OF","El suplente de prueba debe tener una posición distinta");
 const change=e.changeGameDefender(s,club.id,"LF",incoming);
 assert.equal(change.incoming,club.players.find(p=>p.id===incoming).name);
 assert.equal(club.fielding.LF,incoming);
 assert.equal(club.lineup[slot],incoming);
 assert.ok(!club.bench.includes(incoming));
 assert.ok(club.removedPlayers.includes(outgoing));
 assert.throws(()=>e.changeGameDefender(s,club.id,"LF",outgoing));
 assert.throws(()=>e.setLineupSlot(club,slot,outgoing));
 let halfResult,halfSteps=0;do{halfResult=e.advanceGameSession(s);halfSteps++;}while(!halfResult.halfCompleted&&!halfResult.result&&halfSteps<30);
 assert.equal(s.gameSession.half,"B");
 assert.ok(club.removedPlayers.includes(outgoing),"el jugador saliente no puede reingresar durante el partido");
});
test("alineación defensiva: migra equipos de partidas guardadas sin mapa de posiciones",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 delete club.fielding;delete club.removedPlayers;
 const game=s.schedule[0].find(g=>g.home===club.id||g.away===club.id);
 e.startGameSession(s,game);
 assert.equal(Object.keys(club.fielding).length,8);
 assert.ok(Array.isArray(club.removedPlayers));
});

test("decisiones de pitcheo: la derrota se carga al pitcher responsable del corredor heredado que da la ventaja",()=>{
 const e=engine(),s=e.newState(),home=s.teams[0],away=s.teams[1];
 const currentPitcher=home.bullpen[0],responsiblePitcher=home.rotation[0],batterPitcher=away.rotation[0];
 const pitchingState={
  [home.id]:{pitcherId:currentPitcher,runnerPitcherIds:{"runner-1":responsiblePitcher},saveCandidate:null},
  [away.id]:{pitcherId:batterPitcher,saveCandidate:null}
 };
 const decision={homeRuns:0,awayRuns:0,leadTeamId:null,winningPitcherId:null,losingPitcherId:null};
 e.updatePitchingDecisionOnRun(away.id,home.id,home.id,pitchingState,decision,responsiblePitcher);
 assert.equal(decision.leadTeamId,away.id);
 assert.equal(decision.winningPitcherId,batterPitcher);
 assert.equal(decision.losingPitcherId,responsiblePitcher);
});
test("decisiones de pitcheo: asigna W al pitcher del último cambio de ventaja y L al que lo permitió",()=>{
 const e=engine(),s=e.newState(),winner=s.teams[0],loser=s.teams[1];
 const starter=winner.rotation[0],reliever=winner.bullpen[0],losingPitcher=loser.rotation[1];
 const pitchingState={
  [winner.id]:{pitcherId:reliever,used:[reliever],outsByPitcher:{[starter]:18,[reliever]:6},saveCandidate:null},
  [loser.id]:{pitcherId:loser.bullpen[0],used:[],outsByPitcher:{[losingPitcher]:9},saveCandidate:null}
 };
 const decision={leadTeamId:winner.id,winningPitcherId:starter,losingPitcherId:losingPitcher};
 const result=e.awardPitchingDecisions(winner,loser,pitchingState,decision,true);
 assert.equal(result.win,starter);assert.equal(result.loss,losingPitcher);
 assert.equal(winner.playerStats[starter].W,1);assert.equal(loser.playerStats[losingPitcher].L,1);
});
test("decisiones de pitcheo: abridor sin cinco entradas cede la victoria al primer relevista efectivo",()=>{
 const e=engine(),s=e.newState(),winner=s.teams[0],loser=s.teams[1];
 const starter=winner.rotation[0],firstReliever=winner.bullpen[0],secondReliever=winner.bullpen[1];
 const pitchingState={
  [winner.id]:{pitcherId:secondReliever,used:[firstReliever,secondReliever],outsByPitcher:{[starter]:12,[firstReliever]:6,[secondReliever]:3},saveCandidate:null},
  [loser.id]:{pitcherId:loser.rotation[0],used:[],outsByPitcher:{},saveCandidate:null}
 };
 const decision={leadTeamId:winner.id,winningPitcherId:starter,losingPitcherId:loser.rotation[0]};
 const result=e.awardPitchingDecisions(winner,loser,pitchingState,decision,true);
 assert.equal(result.win,firstReliever);
});

test("decisiones de pitcheo: varios cambios de ventaja asignan W y L al último cambio",()=>{
 const e=engine(),s=e.newState(),home=s.teams[0],away=s.teams[1];
 const homeStarter=home.rotation[0],awayStarter=away.rotation[0];
 const homeRelief=home.bullpen[0],awayRelief=away.bullpen[0];
 const pitchingState={
  [home.id]:{pitcherId:homeStarter,used:[homeStarter,homeRelief],outsByPitcher:{[homeStarter]:15,[homeRelief]:3},saveCandidate:homeRelief},
  [away.id]:{pitcherId:awayStarter,used:[awayStarter,awayRelief],outsByPitcher:{[awayStarter]:15,[awayRelief]:3},saveCandidate:awayRelief}
 };
 const decision={homeRuns:0,awayRuns:0,leadTeamId:null,winningPitcherId:null,losingPitcherId:null};
 e.updatePitchingDecisionOnRun(home.id,away.id,home.id,pitchingState,decision,awayStarter);
 assert.equal(decision.winningPitcherId,homeStarter);
 pitchingState[home.id].pitcherId=homeRelief;
 e.updatePitchingDecisionOnRun(away.id,home.id,home.id,pitchingState,decision,homeStarter);
 assert.equal(decision.leadTeamId,null);
 assert.equal(pitchingState[home.id].saveCandidate,null);
 e.updatePitchingDecisionOnRun(away.id,home.id,home.id,pitchingState,decision,homeRelief);
 assert.equal(decision.leadTeamId,away.id);
 assert.equal(decision.winningPitcherId,awayStarter);
 assert.equal(decision.losingPitcherId,homeRelief);
 pitchingState[away.id].pitcherId=awayRelief;
 e.updatePitchingDecisionOnRun(home.id,away.id,home.id,pitchingState,decision,awayStarter);
 assert.equal(decision.leadTeamId,null);
 assert.equal(pitchingState[away.id].saveCandidate,null);
 e.updatePitchingDecisionOnRun(home.id,away.id,home.id,pitchingState,decision,awayRelief);
 assert.equal(decision.leadTeamId,home.id);
 assert.equal(decision.winningPitcherId,homeRelief);
 assert.equal(decision.losingPitcherId,awayRelief);
 const result=e.awardPitchingDecisions(home,away,pitchingState,decision,true);
 assert.equal(result.win,homeRelief);
 assert.equal(result.loss,awayRelief);
 assert.equal(home.playerStats[homeRelief].W,1);
 assert.equal(away.playerStats[awayRelief].L,1);
});
test("salvamento: un empate invalida el candidato y el siguiente cambio de ventaja redefine W/L",()=>{
 const e=engine(),s=e.newState(),home=s.teams[0],away=s.teams[1];
 const pitchingState={
  [home.id]:{pitcherId:home.rotation[0],saveCandidate:home.bullpen[5]},
  [away.id]:{pitcherId:away.rotation[0],saveCandidate:away.bullpen[5]}
 };
 const decision={homeRuns:0,awayRuns:0,leadTeamId:null,winningPitcherId:null,losingPitcherId:null};
 e.updatePitchingDecisionOnRun(away.id,home.id,home.id,pitchingState,decision);
 assert.equal(decision.leadTeamId,away.id);
 assert.equal(decision.winningPitcherId,away.rotation[0]);
 assert.equal(decision.losingPitcherId,home.rotation[0]);
 assert.equal(pitchingState[home.id].saveCandidate,null);
 e.updatePitchingDecisionOnRun(home.id,away.id,home.id,pitchingState,decision);
 assert.equal(decision.homeRuns,1);assert.equal(decision.awayRuns,1);
 assert.equal(decision.leadTeamId,null);
 assert.equal(pitchingState[away.id].saveCandidate,null);
 e.updatePitchingDecisionOnRun(home.id,away.id,home.id,pitchingState,decision);
 assert.equal(decision.leadTeamId,home.id);
 assert.equal(decision.winningPitcherId,home.rotation[0]);
 assert.equal(decision.losingPitcherId,away.rotation[0]);
});

test("decisión W: si el abridor no completa cinco entradas, gana el relevista más efectivo",()=>{
 const e=engine(),s=e.newState(),winner=s.teams[0],loser=s.teams[1];
 const starter=winner.rotation[0],poor=winner.bullpen[0],effective=winner.bullpen[1];
 const pitchingState={
  [winner.id]:{pitcherId:effective,used:[starter,poor,effective],outsByPitcher:{[starter]:12,[poor]:3,[effective]:6},saveCandidate:null},
  [loser.id]:{pitcherId:loser.rotation[0],used:[],outsByPitcher:{},saveCandidate:null}
 };
 const decision={leadTeamId:winner.id,winningPitcherId:starter,losingPitcherId:loser.rotation[0]};
 const gamePitching={
  [poor]:{HA:3,ER:2,UER:0,BB:1,IPouts:3,inheritedRunsAllowed:0},
  [effective]:{HA:1,ER:0,UER:0,BB:0,IPouts:6,inheritedRunsAllowed:0}
 };
 const result=e.awardPitchingDecisions(winner,loser,pitchingState,decision,true,gamePitching);
 assert.equal(result.win,effective);
 assert.equal(winner.playerStats[effective].W,1);
 assert.equal(winner.playerStats[poor].W||0,0);
});
test("decisión W: las carreras de corredores heredados reducen la valoración del relevista",()=>{
 const e=engine(),s=e.newState(),winner=s.teams[0],loser=s.teams[1];
 const starter=winner.rotation[0],inherited=winner.bullpen[0],clean=winner.bullpen[1];
 const pitchingState={
  [winner.id]:{pitcherId:clean,used:[starter,inherited,clean],outsByPitcher:{[starter]:12,[inherited]:3,[clean]:3},saveCandidate:null},
  [loser.id]:{pitcherId:loser.rotation[0],used:[],outsByPitcher:{},saveCandidate:null}
 };
 const decision={leadTeamId:winner.id,winningPitcherId:starter,losingPitcherId:loser.rotation[0]};
 const gamePitching={
  [inherited]:{HA:0,ER:0,UER:0,BB:0,IPouts:3,inheritedRunsAllowed:2},
  [clean]:{HA:0,ER:0,UER:0,BB:0,IPouts:3,inheritedRunsAllowed:0}
 };
 const result=e.awardPitchingDecisions(winner,loser,pitchingState,decision,true,gamePitching);
 assert.equal(result.win,clean);
});
test("salvamento: cualquier relevista puede ser candidato al entrar con ventaja de tres carreras o menos",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.home),rp=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="RP");
 s.gameSession.inning=8;s.gameSession.half="T";s.gameSession.homeRuns=3;s.gameSession.awayRuns=0;
 s.gameSession.decisionState.homeRuns=3;s.gameSession.decisionState.awayRuns=0;
 e.changeGamePitcher(s,club.id,rp);
 assert.equal(s.gameSession.pitchingState[club.id].saveCandidate,rp);
});

test("salvamento: ventaja de cuatro carreras con la carrera del empate al bate o en espera",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.home),rp=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="RP");
 const runners=club.lineup.slice(0,2).map(id=>club.players.find(p=>p.id===id));
 s.gameSession.inning=8;s.gameSession.half="T";s.gameSession.homeRuns=4;s.gameSession.awayRuns=0;
 s.gameSession.halfState={outs:0,bases:[runners[0],runners[1],null],unearnedRunners:[]};
 e.changeGamePitcher(s,club.id,rp);
 assert.equal(s.gameSession.pitchingState[club.id].saveCandidate,rp);
});
test("salvamento: ventaja de cuatro carreras sin carrera del empate cerca no crea candidato",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.home),rp=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="RP");
 const runner=club.players.find(p=>p.role==="position");
 s.gameSession.inning=8;s.gameSession.half="T";s.gameSession.homeRuns=4;s.gameSession.awayRuns=0;
 s.gameSession.halfState={outs:0,bases:[runner,null,null],unearnedRunners:[]};
 e.changeGamePitcher(s,club.id,rp);
 assert.equal(s.gameSession.pitchingState[club.id].saveCandidate,null);
});
test("salvamento: tres entradas completas permiten salvar aunque no se entrara en situación tradicional",()=>{
 const e=engine(),s=e.newState(),winner=s.teams[0],loser=s.teams[1];
 const starter=winner.rotation[0],finalReliever=winner.bullpen.find(id=>winner.players.find(p=>p.id===id).position==="RP");
 const pitchingState={
  [winner.id]:{pitcherId:finalReliever,used:[starter,finalReliever],outsByPitcher:{[starter]:15,[finalReliever]:9},saveCandidate:null},
  [loser.id]:{pitcherId:loser.rotation[0],used:[],outsByPitcher:{},saveCandidate:null}
 };
 const decision={leadTeamId:winner.id,winningPitcherId:starter,losingPitcherId:loser.rotation[0]};
 const result=e.awardPitchingDecisions(winner,loser,pitchingState,decision,true);
 assert.equal(result.save,finalReliever);
 assert.equal(winner.playerStats[finalReliever].SV,1);
});

test("salvamento: un relevista sustituido no conserva el salvamento",()=>{
 const e=engine(),s=e.newState(),winner=s.teams[0],loser=s.teams[1];
 const replaced=winner.bullpen[0],finalReliever=winner.bullpen[1];
 const pitchingState={
  [winner.id]:{pitcherId:finalReliever,used:[replaced,finalReliever],outsByPitcher:{[replaced]:3,[finalReliever]:3},saveCandidate:replaced},
  [loser.id]:{pitcherId:loser.rotation[0],used:[],outsByPitcher:{},saveCandidate:null}
 };
 const decision={leadTeamId:winner.id,winningPitcherId:winner.rotation[0],losingPitcherId:loser.rotation[0]};
 const result=e.awardPitchingDecisions(winner,loser,pitchingState,decision,true);
 assert.equal(result.save,null);
 assert.equal(winner.playerStats[replaced].SV||0,0);
});

test("salvamento: el cerrador manual entra como candidato solo con ventaja de tres o menos",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;
 e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.home),cp=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="CP");
 s.gameSession.inning=9;s.gameSession.half="T";s.gameSession.homeRuns=2;s.gameSession.awayRuns=1;
 s.gameSession.decisionState.homeRuns=2;s.gameSession.decisionState.awayRuns=1;
 e.changeGamePitcher(s,club.id,cp);
 assert.equal(s.gameSession.pitchingState[club.id].saveCandidate,cp);
 e.updatePitchingDecisionOnRun(g.away,g.home,g.home,s.gameSession.pitchingState,s.gameSession.decisionState);
 assert.equal(s.gameSession.pitchingState[club.id].saveCandidate,null);
});

test("relevistas: la selección automática omite al primer relevista si ya fue utilizado",()=>{
 const e=engine(),club=e.newState().teams[0];
 const starter=club.rotation[0];
 const relievers=club.bullpen.filter(id=>club.players.find(p=>p.id===id)?.position==="RP");
 const [usedRP,availableRP]=relievers;
 assert.ok(starter&&usedRP&&availableRP);
 const pitchingState={[club.id]:{pitcherId:starter,pitches:0,used:[usedRP],saveCandidate:null,manual:false}};
 const selected=e.selectPitcher(club,7,0,pitchingState);
 assert.equal(selected.id,availableRP);
 assert.equal(pitchingState[club.id].pitcherId,availableRP);
 assert.deepEqual(pitchingState[club.id].used,[usedRP,availableRP]);
});

test("relevistas: si el cerrador ya fue usado, el abridor cede al primer RP disponible en situación de salvamento",()=>{
 const e=engine(),club=e.newState().teams[0],starter=club.rotation[0];
 const closer=club.bullpen.find(id=>club.players.find(p=>p.id===id)?.position==="CP");
 const relievers=club.bullpen.filter(id=>club.players.find(p=>p.id===id)?.position==="RP");
 const availableRP=relievers.find(id=>id!==starter);
 assert.ok(closer&&availableRP);
 const pitchingState={[club.id]:{pitcherId:starter,pitches:110,used:[closer],saveCandidate:null,manual:false}};
 const selected=e.selectPitcher(club,9,2,pitchingState);
 assert.equal(selected.id,availableRP);
 assert.equal(pitchingState[club.id].pitcherId,availableRP);
 assert.deepEqual(pitchingState[club.id].used,[closer,availableRP]);
 assert.equal(pitchingState[club.id].saveCandidate,availableRP);
});
test("relevistas: si el cerrador está lesionado, el motor elige un RP disponible",()=>{
 const e=engine(),club=e.newState().teams[0],starter=club.rotation[0];
 const closerId=club.bullpen.find(id=>club.players.find(p=>p.id===id)?.position==="CP");
 const closer=club.players.find(p=>p.id===closerId);
 const availableRP=club.bullpen.find(id=>club.players.find(p=>p.id===id)?.position==="RP");
 assert.ok(closer&&availableRP);
 closer.injury={gamesRemaining:3,type:"shoulder"};
 const pitchingState={[club.id]:{pitcherId:starter,pitches:110,used:[],saveCandidate:null,manual:false}};
 const selected=e.selectPitcher(club,9,2,pitchingState);
 assert.equal(selected.id,availableRP);
 assert.equal(pitchingState[club.id].pitcherId,availableRP);
});
test("relevistas: el cerrador no puede reingresar después de haber sido sustituido",()=>{
 const e=engine(),club=e.newState().teams[0];
 const closer=club.bullpen.find(id=>club.players.find(p=>p.id===id)?.position==="CP");
 const reliever=club.bullpen.find(id=>club.players.find(p=>p.id===id)?.position==="RP");
 assert.ok(closer&&reliever&&closer!==reliever);
 const pitchingState={[club.id]:{pitcherId:reliever,pitches:24,used:[closer,reliever],saveCandidate:null,manual:false}};
 const selected=e.selectPitcher(club,9,2,pitchingState);
 assert.equal(selected.id,reliever);
 assert.equal(pitchingState[club.id].pitcherId,reliever);
 assert.deepEqual(pitchingState[club.id].used,[closer,reliever]);
});

test("sustituciones en vivo: rechaza jugadores de posición como lanzadores y duplicados defensivos",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;
 e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.home),benchPosition=club.bench[0],pitcher=club.bullpen[0];
 club.bullpen.push(benchPosition);
 assert.throws(()=>e.changeGamePitcher(s,club.id,benchPosition),/bullpen/);
 club.fielding.C=benchPosition;
 assert.throws(()=>e.changeGameDefender(s,club.id,"LF",benchPosition),/otra posición/);
});

test("partido administrado: respeta el relevista elegido manualmente aunque la IA quiera usar al cerrador",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;
 e.startGameSession(s,g);
 const club=s.teams.find(t=>t.id===g.home);
 const manualRP=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="RP");
 const closer=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="CP");
 s.gameSession.inning=9;s.gameSession.half="T";
 s.gameSession.homeRuns=2;s.gameSession.awayRuns=1;
 s.gameSession.decisionState.homeRuns=2;s.gameSession.decisionState.awayRuns=1;
 e.changeGamePitcher(s,club.id,manualRP);
 e.advanceGameSession(s);
 assert.equal(s.gameSession.pitchingState[club.id].pitcherId,manualRP);
 assert.notEqual(s.gameSession.pitchingState[club.id].pitcherId,closer);
 assert.equal(s.gameSession.pitchingState[club.id].manual,true);
});


test("partido administrado: cada avance resuelve una aparición y conserva outs y corredores",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;e.startGameSession(s,g);
 const first=e.advanceGameSession(s);
 assert.equal(first.completed,false);
 assert.equal(first.half,"T");
 assert.ok(first.battersProcessed<=1);
 assert.ok(first.outs>=0&&first.outs<=2);
 assert.equal(s.gameSession.halfState.outs,first.outs);
 assert.equal(s.gameSession.halfState.bases.length,3);
 assert.ok(s.gameSession.lastPlay);
 assert.equal(s.gameSession.lastPlay.inning,1);
 assert.equal(s.gameSession.lastPlay.half,"T");
 assert.ok(s.gameSession.lastPlay.batterId);
 assert.equal(s.gameSession.lastPlay.basesBefore.length,3);
 assert.equal(s.gameSession.lastPlay.basesAfter.length,3);
 assert.ok(s.gameSession.lastPlay.outsAfter>=s.gameSession.lastPlay.outsBefore);
 assert.ok(s.gameSession.lastPlay.runsScored>=0);
 assert.ok(Array.isArray(s.gameSession.lastPlay.runnerEvents));
 assert.ok(Array.isArray(s.gameSession.lastPlay.runnerPathEvents));
 assert.ok(Array.isArray(s.gameSession.lastPlay.defensiveActionEvents));
 assert.ok(s.gameSession.lastPlay.defensiveActionEvents.every(event=>event&&typeof event.type==="string"&&event.fielderId&&Number.isInteger(event.sequence)));
 assert.ok(Array.isArray(s.gameSession.lastPlay.scoringEvents));
 assert.ok(Number.isInteger(s.gameSession.lastPlay.sequenceCount));
 for(const event of [...s.gameSession.lastPlay.scoringEvents,...s.gameSession.lastPlay.runnerPathEvents,...s.gameSession.lastPlay.defensiveActionEvents])assert.ok(Number.isInteger(event.sequence)&&event.sequence>0&&event.sequence<=s.gameSession.lastPlay.sequenceCount);
 assert.equal(new Set([...s.gameSession.lastPlay.scoringEvents,...s.gameSession.lastPlay.runnerPathEvents,...s.gameSession.lastPlay.defensiveActionEvents].map(event=>event.sequence)).size,[...s.gameSession.lastPlay.scoringEvents,...s.gameSession.lastPlay.runnerPathEvents,...s.gameSession.lastPlay.defensiveActionEvents].length);
 for(const path of s.gameSession.lastPlay.runnerPathEvents){
  assert.ok(path.runnerId);
  assert.ok(path.basesTouched.length>0||path.expectedBases.length===0||(path.fromBase===3&&path.scored),JSON.stringify(path));
  assert.ok(path.basesTouched.every(base=>[1,2,3,4].includes(base)));
  assert.ok(Array.isArray(path.expectedBases));
  assert.ok(path.expectedBases.every(base=>[1,2,3,4].includes(base)));
  assert.equal(JSON.stringify(path.missedBases),"[]");
  assert.ok(path.expectedBases.every(base=>path.basesTouched.includes(base)));
  assert.equal(typeof path.scored,"boolean");
  assert.equal(path.toBase,path.scored?null:path.basesTouched.at(-1));
 }
 assert.ok(Array.isArray(s.gameSession.lastPlay.scoredRunnerIds));
 assert.equal(s.gameSession.lastPlay.scoredRunnerIds.length,s.gameSession.lastPlay.runsScored);
 for(const runnerId of s.gameSession.lastPlay.scoredRunnerIds){
  const movement=s.gameSession.lastPlay.runnerEvents.find(x=>x.runnerId===runnerId);
  assert.ok(movement);
  assert.equal(movement.status,"scored");
  assert.equal(movement.scored,true);
 }
 for(const movement of s.gameSession.lastPlay.runnerEvents){
  assert.ok(["scored","removed","reached","advanced","retreated","held"].includes(movement.status));
  assert.ok(movement.fromBase===null||[1,2,3].includes(movement.fromBase));
  assert.ok(movement.toBase===null||[1,2,3].includes(movement.toBase));
 }
 assert.equal(s.gameSession.linescore.length,1);
 assert.equal(s.gameSession.linescore[0].away,s.gameSession.awayRuns);
});

test("partido administrado: completa la media entrada tras tres outs sin duplicar el marcador",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;e.startGameSession(s,g);
 let result,steps=0;
 do{result=e.advanceGameSession(s);steps++;}while(!result.halfCompleted&& !result.result&&steps<30);
 assert.ok(steps<30);
 assert.equal(result.halfCompleted,true);
 assert.equal(s.gameSession.half,"B");
 assert.equal(s.gameSession.halfState.outs,0);
 assert.equal(s.gameSession.linescore.length,1);
 assert.equal(s.gameSession.linescore[0].away,s.gameSession.awayRuns);
});

test("partido administrado: permite cambiar el lanzador entre apariciones al plato",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(x=>x.home===s.userTeamId||x.away===s.userTeamId);
 s.userTeamId=g.home;e.startGameSession(s,g);
 e.advanceGameSession(s);
 const club=s.teams.find(t=>t.id===g.home),rp=club.bullpen.find(id=>club.players.find(p=>p.id===id).position==="RP");
 e.changeGamePitcher(s,club.id,rp);
 e.advanceGameSession(s);
 assert.equal(s.gameSession.pitchingState[club.id].pitcherId,rp);
 assert.equal(s.gameSession.pitchingState[club.id].manual,true);
});


test("partido administrado: tercer out por caught stealing cierra la entrada sin consumir bateador",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,away=state.teams.find(t=>t.id===g.away),home=state.teams.find(t=>t.id===g.home);
 const runner=away.players.find(p=>p.role==="position");runner.attributes.speed=99;
 session.halfState={outs:2,bases:[runner,null,null],unearnedRunners:[]};
 const cursor=away.battingCursor||0,pitcherId=session.pitchingState[home.id].pitcherId;session.pendingAtBat={batterId:away.lineup[0],pitcherId,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const original=Math.random;let values=[0,.99];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=original;}
 assert.equal(result.halfCompleted,true);
 assert.equal(result.battersProcessed,0);
 assert.equal(away.battingCursor||0,cursor);
 assert.equal(session.half,"B");
 assert.equal(away.playerStats[runner.id].CS,1);
 assert.equal(session.pitchingState[home.id].outsByPitcher[pitcherId],1);
 assert.equal(session.lastPlay.outcome,"CS");
 assert.equal(session.lastPlay.batterId,null);
 assert.equal(session.lastPlay.outsBefore,2);
 assert.equal(session.lastPlay.outsAfter,3);
 assert.equal(session.lastPlay.outEvents[0].runnerId,runner.id);
 assert.equal(session.lastPlay.outEvents[0].cause,"caught_stealing");
 assert.equal(session.lastPlay.outEvents[0].outNumber,3);
 assert.equal(session.lastPlay.outEvents[0].pitcherId,pitcherId);
 assert.equal(session.lastPlay.runnerEvents[0].status,"removed");
});

test("partido administrado: robo exitoso conserva corredor y luego resuelve un solo bateador",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,away=state.teams.find(t=>t.id===g.away);
 const runner=away.players.find(p=>p.role==="position");runner.attributes.speed=99;
 session.halfState={outs:0,bases:[runner,null,null],unearnedRunners:[]};
 const cursor=away.battingCursor||0,original=Math.random;let values=[0,0,0,.99];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.battersProcessed,1);
 assert.equal(away.battingCursor,(cursor+1)%away.lineup.length);
 assert.equal(session.halfState.bases[1].id,runner.id);
 assert.equal(away.playerStats[runner.id].SB,1);
 const path=session.lastPlay.runnerPathEvents.find(x=>x.runnerId===runner.id);
 assert.equal(JSON.stringify({...path,sequence:undefined}),JSON.stringify({runnerId:runner.id,fromBase:1,expectedBases:[2],basesTouched:[2],missedBases:[],toBase:2,scored:false,sequence:undefined}));
  assert.ok(Number.isInteger(path.sequence));
});

test("partido administrado: sencillo conserva al corredor de segunda en tercera y mueve primera a segunda",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const first=offense.players.find(p=>p.id===offense.lineup[1]),second=offense.players.find(p=>p.id===offense.lineup[2]);
 const batterId=offense.lineup[(offense.battingCursor||0)%offense.lineup.length];
 first.attributes.speed=60;second.attributes.speed=60;
 session.halfState={outs:0,bases:[first,second,null],unearnedRunners:[]};
 const original=Math.random;let values=[0,.45,.99];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.battersProcessed,1);
 assert.equal(session.halfState.bases[0].id,batterId);
 assert.equal(session.halfState.bases[1].id,first.id);
 assert.equal(session.halfState.bases[2].id,second.id);
});
test("partido administrado: sencillo con corredor en primera conserva a ambos corredores",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const batter=offense.players.find(p=>p.id===offense.lineup[0]),runner=offense.players.find(p=>p.id===offense.lineup[1]);
 const pitcher=state.teams.find(t=>t.id===g.home).players.find(p=>p.id===session.pitchingState[g.home].pitcherId);
 assert.ok(pitcher,"el partido debe tener un lanzador inicial válido");
 batter.injury=null;runner.injury=null;pitcher.injury=null;
 session.halfState={outs:0,bases:[runner,null,null],unearnedRunners:[]};
 session.pendingAtBat={batterId:batter.id,pitcherId:session.pitchingState[g.home].pitcherId,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const result=e.advanceGameSession(state,{pitchByPitch:true});
 assert.equal(result.battersProcessed,1);
 assert.equal(session.halfState.bases[0].id,batter.id);
 assert.equal(session.halfState.bases[1].id,runner.id);
 assert.equal(session.halfState.bases[2],null);
});

test("partido administrado: base por bolas fuerza el avance de los corredores sin reemplazarlos",()=>{
 const runWalk=initial=>{
  const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
  state.userTeamId=g.home;e.startGameSession(state,g);
  const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
  const batter=offense.players.find(p=>p.id===offense.lineup[0]);
  const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(p=>p.id===id));
  session.halfState={outs:0,bases:initial.map(index=>index===null?null:runners[index]),unearnedRunners:[]};
  session.pendingAtBat={batterId:batter.id,pitcherId:session.pitchingState[g.home].pitcherId,outcome:"BB",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
  const original=Math.random;let result;try{Math.random=()=>.99;result=e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=original;}
  assert.equal(result.battersProcessed,1);
  return {bases:session.halfState.bases.map(player=>player?.id||null),batter:batter.id,runners:runners.map(player=>player.id),runs:result.runs};
 };
 const fromFirst=runWalk([0,null,null]);
 assert.deepEqual(Array.from(fromFirst.bases),[fromFirst.batter,fromFirst.runners[0],null],"el corredor de primera debe avanzar a segunda y el bateador ocupar primera");
 const fromFirstAndSecond=runWalk([0,1,null]);
 assert.deepEqual(Array.from(fromFirstAndSecond.bases),[fromFirstAndSecond.batter,fromFirstAndSecond.runners[0],fromFirstAndSecond.runners[1]],"los corredores deben avanzar una base cuando están forzados");
 const loaded=runWalk([0,1,2]);
 assert.deepEqual(Array.from(loaded.bases),[loaded.batter,loaded.runners[0],loaded.runners[1]],"con bases llenas, el corredor de tercera anota y los demás avanzan");
 assert.equal(loaded.runs,1);
});

test("partido administrado: doble play elimina al bateador y al corredor de primera",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runner=offense.players.find(p=>p.id===offense.lineup[1]);runner.attributes.speed=60;
 session.halfState={outs:0,bases:[runner,null,null],unearnedRunners:[]};
 session.forcedBattedBall="ground";
 const original=Math.random;let values=[0,.75,.5,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.battersProcessed,1);
 assert.equal(result.outs,2);
 assert.equal(session.halfState.bases[0],null);
 assert.ok(Array.isArray(session.lastPlay.outEvents));
 assert.ok(session.lastPlay.outEvents.some(event=>event.cause==="double_play"&&event.runnerId===runner.id&&!event.isBatter));
 assert.ok(session.lastPlay.outEvents.some(event=>event.cause==="batter_out"&&event.isBatter));
 assert.equal(session.lastPlay.outEvents[0].outNumber,1);
 assert.equal(session.lastPlay.outEvents[1].outNumber,2);
 assert.ok(session.lastPlay.outEvents.every(event=>event.pitcherId===session.pitchingState[g.home].pitcherId));
 const putouts=session.lastPlay.fieldingEvents.filter(event=>event.cause==="putout");
 const assists=session.lastPlay.fieldingEvents.filter(event=>event.cause==="assist");
 assert.equal(putouts.length,2);
 assert.equal(assists.length,2);
 assert.ok(putouts.every(event=>event.fielderId&&event.position));
 assert.ok(assists.every(event=>event.fielderId&&event.position));
 assert.ok(putouts.some(event=>["SS","2B"].includes(event.position)),"el pivote debe completar el out en segunda");
 assert.ok(putouts.some(event=>event.position==="1B"),"primera base debe completar el out en primera");
 const defense=state.teams.find(t=>t.id===g.home);
 assert.equal(putouts.reduce((total,event)=>total+(defense.playerStats[event.fielderId]?.PO||0),0),2);
 assert.equal(assists.reduce((total,event)=>total+(defense.playerStats[event.fielderId]?.A||0),0),2);
 const groundEvent=session.lastPlay.defensiveActionEvents.find(event=>event.type==="ground_ball_fielded");
 assert.ok(groundEvent);
 assert.deepEqual(JSON.parse(JSON.stringify(groundEvent.additionalOut)),{runnerId:runner.id,outNumber:2});
});
test("partido administrado: groundout acredita putout a primera y asistencia al fildeador",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[0].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 state.userTeamId=game.home;e.startGameSession(state,game);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===game.away),defense=state.teams.find(team=>team.id===game.home);
 session.pendingAtBat={batterId:offense.lineup[0],pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"OUT",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 session.forcedBattedBall="ground";
 const original=Math.random;Math.random=()=>.5;
 try{e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=original;}
 const putout=session.lastPlay.fieldingEvents.find(item=>item.cause==="putout"),assist=session.lastPlay.fieldingEvents.find(item=>item.cause==="assist");
 assert.ok(putout);assert.equal(putout.position,"1B");
 assert.ok(assist);assert.notEqual(assist.position,"1B");
 assert.equal(defense.playerStats[putout.fielderId].PO,1);
 assert.equal(defense.playerStats[assist.fielderId].A,1);
});

test("partido administrado: jonrón registra carreras y recorridos desde tercera hasta primera",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===g.away);
 const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(player=>player.id===id));
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 session.pendingAtBat={batterId:offense.lineup[0],pitcherId:session.pitchingState[g.home].pitcherId,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(state,{pitchByPitch:true});
 const batterId=session.lastPlay.batterId;
 assert.deepEqual(JSON.parse(JSON.stringify(session.lastPlay.scoringEvents.map(event=>event.runnerId))),[runners[2].id,runners[1].id,runners[0].id,batterId]);
 assert.deepEqual(JSON.parse(JSON.stringify(session.lastPlay.runnerPathEvents.map(event=>event.runnerId))),[runners[2].id,runners[1].id,runners[0].id,batterId]);
 assert.equal(session.lastPlay.runsScored,4);
});
test("partido administrado: triple registra corredores en el orden correcto de anotación",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===g.away);
 const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(player=>player.id===id));
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 session.pendingAtBat={batterId:offense.lineup[0],pitcherId:session.pitchingState[g.home].pitcherId,outcome:"3B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(state,{pitchByPitch:true});
 assert.deepEqual(JSON.parse(JSON.stringify(session.lastPlay.scoringEvents.map(event=>event.runnerId))),[runners[2].id,runners[1].id,runners[0].id]);
 assert.equal(session.lastPlay.runsScored,3);
});
test("partido administrado: doble limpia las bases y anota a los corredores de segunda y tercera",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runners=offense.lineup.slice(1,3).map(id=>offense.players.find(p=>p.id===id));
 session.halfState={outs:0,bases:[null,runners[0],runners[1]],unearnedRunners:[]};
 const original=Math.random;let values=[.99,.39];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.runs,2);
 assert.equal(session.halfState.bases[0],null);
 assert.equal(session.halfState.bases[1].id,offense.lineup[0]);
 assert.equal(session.halfState.bases[2],null);
 assert.equal(offense.playerStats[runners[0].id].R,1);
 assert.equal(offense.playerStats[runners[1].id].R,1);
});
test("partido administrado: tercer out al intentar anotar desde primera en un doble",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),runner=offense.players.find(p=>p.id===offense.lineup[1]),batter=offense.players.find(p=>p.id===offense.lineup[0]);
 batter.overall=99;batter.attributes.contact=99;batter.attributes.power=99;
 session.halfState={outs:2,bases:[runner,null,null],unearnedRunners:[]};runner.attributes.speed=60;
 state.roundSessions=[session];
 const pitcherId=session.pitchingState[g.home].pitcherId,pitcher=state.teams.find(t=>t.id===g.home).players.find(p=>p.id===pitcherId);
 if(pitcher)Object.assign(pitcher.attributes,{velocity:60,control:60,movement:60});
 offense.strategy="aggressive";const original=Math.random;session.pendingAtBat={batterId:offense.lineup[0],pitcherId,outcome:"2B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};Math.random=()=>.001;
 let result;try{result=e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=original;}
 assert.equal(result.halfCompleted,true);
 assert.equal(result.battersProcessed,1);
 assert.equal(result.runs,0);
 assert.equal(session.half,"B");
 assert.equal(session.halfState.bases[0],null);
 assert.equal(session.halfState.bases[1],null);
 assert.equal(offense.playerStats[runner.id].R,0);
 assert.equal(session.pitchingState[g.home].outsByPitcher[pitcherId],1);
 const homeOut=session.lastPlay.outEvents.find(event=>event.cause==="out_at_home"&&event.runnerId===runner.id&&!event.isBatter);
 assert.ok(homeOut);
 assert.equal(homeOut.outNumber,3);
 assert.equal(homeOut.pitcherId,pitcherId);
});

test("partido administrado: fly de sacrificio anota desde tercera y suma un solo out",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),runner=offense.players.find(p=>p.id===offense.lineup[2]);
 runner.attributes.speed=60;
 session.halfState={outs:0,bases:[null,null,runner],unearnedRunners:[]};
 session.forcedBattedBall="fly";
 const original=Math.random;let values=[.99,.99,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.outs,1);
 assert.equal(result.runs,1);
 assert.equal(session.halfState.bases[2],null);
 assert.equal(offense.playerStats[runner.id].R,1);
 const flyOut=session.lastPlay.outEvents.find(event=>event.cause==="sacrifice_fly"&&event.isBatter);
 assert.ok(flyOut);
 assert.equal(flyOut.outNumber,1);
 assert.equal(offense.playerStats[session.lastPlay.batterId].PA,1);
 assert.equal(offense.playerStats[session.lastPlay.batterId].AB,0);
 assert.equal(offense.playerStats[session.lastPlay.batterId].SF,1);
 assert.equal(session.gameBatting[session.lastPlay.batterId].AB,0);
 assert.equal(session.gameBatting[session.lastPlay.batterId].SF,1);
 assert.ok(flyOut.pitcherId);
});
test("partido administrado: toque de sacrificio mueve de primera a segunda y registra un out",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),runner=offense.players.find(p=>p.id===offense.lineup[1]);
 runner.attributes.speed=60;
 session.halfState={outs:0,bases:[runner,null,null],unearnedRunners:[]};
 session.forcedBattedBall="ground";
 const original=Math.random;let values=[.99,.75,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.outs,1);
 assert.equal(session.halfState.bases[0],null);
 assert.equal(session.halfState.bases[1].id,runner.id);
 const buntOut=session.lastPlay.outEvents.find(event=>event.cause==="sacrifice_bunt"&&event.isBatter);
 assert.ok(buntOut);
 assert.equal(buntOut.outNumber,1);
 assert.equal(offense.playerStats[session.lastPlay.batterId].PA,1);
 assert.equal(offense.playerStats[session.lastPlay.batterId].AB,0);
 assert.equal(offense.playerStats[session.lastPlay.batterId].SH,1);
 assert.equal(session.gameBatting[session.lastPlay.batterId].AB,0);
 assert.equal(session.gameBatting[session.lastPlay.batterId].SH,1);
 assert.ok(buntOut.pitcherId);
});
test("partido administrado: toque de sacrificio con bases llenas anota desde tercera y mueve los otros corredores",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(p=>p.id===id));
 runners.forEach(p=>p.attributes.speed=60);
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 session.forcedBattedBall="ground";
 const original=Math.random;let values=[.99,.75,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.outs,1);
 assert.equal(result.runs,1);
 assert.equal(session.halfState.bases[0],null);
 assert.equal(session.halfState.bases[1].id,runners[0].id);
 assert.equal(session.halfState.bases[2].id,runners[1].id);
 assert.equal(offense.playerStats[runners[2].id].R,1);
 assert.equal(offense.playerStats[offense.lineup[0]].RBI,1);
});

test("partido administrado: boleto con bases llenas fuerza una carrera y desplaza a los corredores",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(p=>p.id===id));
 runners.forEach(p=>p.attributes.speed=60);
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 const original=Math.random;let values=[0,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.runs,1);
 assert.equal(session.halfState.bases[0].id,offense.lineup[0]);
 assert.equal(session.halfState.bases[1].id,runners[0].id);
 assert.equal(session.halfState.bases[2].id,runners[1].id);
});
 
test("partido administrado: walk-off termina inmediatamente cuando una base por bolas fuerza la carrera decisiva",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,home=state.teams.find(t=>t.id===g.home),away=state.teams.find(t=>t.id===g.away);
 session.inning=9;session.half="B";session.homeRuns=0;session.awayRuns=0;
 const batter=home.players.find(p=>p.id===home.lineup[0]),pitcher=away.players.find(p=>p.id===session.pitchingState[away.id].pitcherId);
 const runners=home.lineup.slice(1,4).map(id=>home.players.find(p=>p.id===id));
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 pitcher.attributes.control=99;
 const original=Math.random;let values=[0,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.completed,true);
 assert.ok(result.result);
 assert.ok(result.result.homeRuns>result.result.awayRuns);
 assert.equal(state.gameSession.result.homeRuns,state.gameSession.homeRuns);
});

test("partido administrado: walk-off por triple solo acredita la carrera decisiva",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,home=state.teams.find(team=>team.id===g.home),away=state.teams.find(team=>team.id===g.away);
 const runners=home.lineup.slice(1,4).map(id=>home.players.find(player=>player.id===id));
 session.inning=9;session.half="B";session.homeRuns=0;session.awayRuns=0;
 session.decisionState.homeRuns=0;session.decisionState.awayRuns=0;
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 session.pendingAtBat={batterId:home.lineup[0],pitcherId:session.pitchingState[away.id].pitcherId,outcome:"3B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const result=e.advanceGameSession(state,{pitchByPitch:true});
 assert.equal(result.completed,true);
 assert.equal(session.result.homeRuns,1);
 assert.equal(session.result.awayRuns,0);
 assert.equal(session.lastPlay.runsScored,1);
 assert.deepEqual(JSON.parse(JSON.stringify(session.lastPlay.scoringEvents.map(event=>event.runnerId))),[runners[2].id]);
 assert.equal(home.playerStats[runners[2].id].R,1);
 assert.equal(home.playerStats[runners[1].id].R,0);
 assert.equal(home.playerStats[runners[0].id].R,0);
});
test("partido administrado: walk-off por jonrón acredita todas las carreras",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,home=state.teams.find(team=>team.id===g.home),away=state.teams.find(team=>team.id===g.away);
 const runners=home.lineup.slice(1,4).map(id=>home.players.find(player=>player.id===id));
 session.inning=9;session.half="B";session.homeRuns=0;session.awayRuns=1;
 session.decisionState.homeRuns=0;session.decisionState.awayRuns=1;
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 session.pendingAtBat={batterId:home.lineup[0],pitcherId:session.pitchingState[away.id].pitcherId,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const result=e.advanceGameSession(state,{pitchByPitch:true});
 assert.equal(result.completed,true);
 assert.equal(session.result.homeRuns,4);
 assert.equal(session.result.awayRuns,1);
 assert.equal(session.lastPlay.runsScored,4);
 assert.deepEqual(JSON.parse(JSON.stringify(session.lastPlay.scoringEvents.map(event=>event.runnerId))),[runners[2].id,runners[1].id,runners[0].id,home.lineup[0]]);
});
test("partido administrado: fly de sacrificio permite tag-up de segunda a tercera y conserva primera",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(p=>p.id===id));
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 const original=Math.random;let values=[.99,.99,0,0,0];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.outs,1);
 assert.equal(result.runs,1);
 assert.equal(session.halfState.bases[0].id,runners[0].id);
 assert.equal(session.halfState.bases[1],null);
 assert.equal(session.halfState.bases[2].id,runners[1].id);
 assert.equal(offense.playerStats[runners[2].id].R,1);
});

test("partido administrado: con dos outs, el fly sin apelación sí permite anotar",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runner=offense.players.find(p=>p.id===offense.lineup[1]);
 session.halfState={outs:1,bases:[null,null,runner],unearnedRunners:[]};
 session.forcedBattedBall="fly";
 const original=Math.random;let values=[.99,.99,0,.99];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.completed,false);
 assert.equal(result.outs,2);
 assert.equal(result.runs,1);
 assert.equal(offense.playerStats[runner.id].R,1);
 assert.equal(session.halfState.bases[2],null);
});

test("partido administrado: el fly registra el retocado sin inventar apelaciones",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away);
 const runner=offense.players.find(p=>p.id===offense.lineup[1]);
 session.halfState={outs:1,bases:[null,null,runner],unearnedRunners:[]};
 session.forcedBattedBall="fly";
 const original=Math.random;let values=[.99,.99,0,.99];Math.random=()=>values.shift()??.99;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.completed,false);
 assert.equal(result.outs,2);
 assert.equal(result.runs,1);
 assert.equal(offense.playerStats[runner.id].R,1);
 assert.equal(session.halfState.bases[2],null);
 assert.equal(JSON.stringify(session.lastPlay.tagUpEvents),JSON.stringify([{runnerId:runner.id,base:3,retouched:true,advancedTo:4}]));
 const scoringPath=session.lastPlay.runnerPathEvents.find(path=>path.runnerId===runner.id);
 assert.ok(scoringPath,"el recorrido del corredor debe quedar registrado");
 assert.equal(JSON.stringify(scoringPath.expectedBases),JSON.stringify([4]));
 assert.equal(JSON.stringify(scoringPath.basesTouched),JSON.stringify([4]));
 assert.equal(JSON.stringify(scoringPath.missedBases),JSON.stringify([]));
 assert.ok(!session.lastPlay.outEvents.some(event=>event.cause==="appeal_early_departure"));
});

test("carreras limpias: un error con dos outs hace no ganadas las carreras posteriores de la entrada",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),defense=state.teams.find(t=>t.id===g.home);
 session.dynamicPitching=false; // resultados impuestos por el test
 const runner=offense.players.find(p=>p.id===offense.lineup[0]);
 session.halfState={outs:2,bases:[null,null,runner],unearnedRunners:[]};
 session.pendingAtBat={batterId:offense.lineup[1],pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"ERR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 let step=e.advanceGameSession(state,{pitchByPitch:true});
 assert.equal(step.runs,1); // el corredor en tercera anota; el bateador llega a primera por error
 assert.equal(session.lastPlay.earnedRuns,0);
 assert.equal(session.halfState.unearnedAllRuns,true);
 const homerBatter=offense.players.find(p=>p.id===offense.lineup[2]);
 session.pendingAtBat={batterId:homerBatter.id,pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const originalRandom=Math.random;Math.random=()=>0;
 try{step=e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=originalRandom;}
 assert.equal(step.runs,2); // jonrón con el corredor que alcanzó base por error
 assert.equal(session.lastPlay.earnedRuns,0);
 assert.equal(session.lastPlay.pitcherRunCredits.reduce((n,x)=>n+x.UER,0),2);
 assert.equal(session.lastPlay.pitcherRunCredits.reduce((n,x)=>n+x.ER,0),0);
});
test("carreras limpias: un error antes del tercer out no convierte en no ganadas las carreras posteriores",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),defense=state.teams.find(t=>t.id===g.home);
 const runner=offense.players.find(p=>p.id===offense.lineup[0]);
 session.halfState={outs:1,bases:[null,null,runner],unearnedRunners:[]};
 session.pendingAtBat={batterId:offense.lineup[1],pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"ERR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 // Este caso prueba carreras limpias, no decisiones aleatorias de corrido de bases.
 // Fijar el RNG evita que la CPU intente robar segunda y altere el número de carreras.
 const originalRandom=Math.random;
 try{
  Math.random=()=>.999;
  let step=e.advanceGameSession(state,{pitchByPitch:true});
  assert.equal(step.runs,1);
  assert.equal(session.lastPlay.earnedRuns,0);
  assert.equal(session.halfState.earnedOuts,2);
  assert.equal(session.halfState.unearnedAllRuns,false);
  const homerBatter=offense.players.find(p=>p.id===offense.lineup[2]);
  session.pendingAtBat={batterId:homerBatter.id,pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
  step=e.advanceGameSession(state,{pitchByPitch:true});
  assert.equal(step.runs,2);
  assert.equal(session.lastPlay.earnedRuns,1);
  assert.equal(session.lastPlay.pitcherRunCredits.reduce((n,x)=>n+x.UER,0),1);
  assert.equal(session.lastPlay.pitcherRunCredits.reduce((n,x)=>n+x.ER,0),1);
 }finally{Math.random=originalRandom;}
});
test("partido administrado: error defensivo identifica al fildeador y su posición",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),defense=state.teams.find(t=>t.id===g.home);
 const batter=offense.players.find(p=>p.id===offense.lineup[0]),pitcher=defense.players.find(p=>p.id===session.pitchingState[g.home].pitcherId);
 const fielders=Object.values(defense.fielding||{}).map(id=>defense.players.find(p=>p.id===id)).filter(Boolean);
 const quality=[...fielders,pitcher].reduce((n,p)=>n+(p.attributes?.defense||60),0)/Math.max(1,[...fielders,pitcher].length);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const contact=batter.attributes.contact||60,power=batter.attributes.power||60,control=pitcher.attributes.control||60,velocity=pitcher.attributes.velocity||60,movement=pitcher.attributes.movement||60;
 const walk=clamp(.075+(65-control)*.0007,.035,.12),strike=clamp(.19+(velocity-65)*.001+(movement-65)*.0007-(contact-65)*.0008,.12,.31);
 const homer=clamp(.025+(power-65)*.0012-(movement-65)*.00025,.012,.065),triple=clamp(.012+((batter.attributes.speed||60)-65)*.00035,.004,.03),double=clamp(.065+(power-65)*.00065,.035,.11),single=clamp(.17+(contact-65)*.001,.12,.23);
 const edge=clamp((offense.strength-defense.strength)*.0004,-.012,.012),singleEnd=walk+strike+homer+triple+double+single+edge;
 const errorChance=clamp(.012+(65-quality)*.00035,.004,.035),x=singleEnd+errorChance/2;
 const chosenFielders=Object.values(defense.fielding||{}).map(id=>defense.players.find(p=>p.id===id)).filter(Boolean),fielderId=chosenFielders[Math.floor(x*chosenFielders.length)]?.id,original=Math.random;Math.random=()=>x;
 let result;try{result=e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(result.battersProcessed,1);
 const event=session.lastPlay.fieldingEvents.find(item=>item.cause==="error");
 assert.ok(event);
 assert.equal(event.fielderId,fielderId);
 assert.ok(event.position);
 const action=session.lastPlay.defensiveActionEvents.find(item=>item.type==="fielding_error");
 assert.ok(action);
 assert.equal(action.fielderId,fielderId);
 assert.equal(action.position,event.position);
 assert.equal(action.sequence,1);
 assert.equal(defense.playerStats[fielderId].E,1);
});

test("las carreras de los jugadores se acumulan y conservan historial temporada a temporada",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players[0],id=player.id;
 club.playerStats[id].H=1200;club.playerStats[id].AB=3800;club.playerStats[id].G=900;
 const originalAge=player.age;
 e.newSeason(s);
 const still=s.teams.flatMap(x=>x.players).find(p=>p.id===id);
 assert.ok(still);
 assert.equal(still.careerStats.H,1200);
 assert.equal(still.careerStats.AB,3800);
 assert.equal(still.seasonHistory.length,1);
 assert.equal(still.seasonHistory[0].season,2027);
 assert.equal(still.age,originalAge+1);
 assert.equal(s.season,2028);
 assert.equal(s.teams[0].playerStats[id].H,0);
 assert.throws(()=>e.newSeason({...s,lastArchivedSeason:2028}));
});
test("los lanzadores acumulan outs y carreras limpias para una ERA de por vida correcta",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],pitcher=club.players.find(p=>p.role==="pitcher");
 club.playerStats[pitcher.id].IPouts=900;club.playerStats[pitcher.id].ER=100;
 e.newSeason(s);
 const career=s.teams[0].players.find(p=>p.id===pitcher.id).careerStats;
 assert.equal(career.IPouts,900);assert.equal(career.ER,100);
 assert.equal((career.ER*27/career.IPouts).toFixed(2),"3.00");
});
test("jugador que supera su edad de retiro se archiva y su plaza recibe un regen joven",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],veteran=club.players[0],oldId=veteran.id;
 veteran.age=35;veteran.retirementAge=36;
 const before=club.players.length;
 e.newSeason(s);
 assert.equal(club.players.length,before);
 assert.equal(club.players.some(p=>p.id===oldId),false);
 const retired=s.retiredPlayers.find(p=>p.id===oldId);
 assert.ok(retired);assert.equal(retired.status,"retired");
 const regen=club.players.find(p=>p.bornAs==="regen");
 assert.ok(regen);assert.ok(regen.age>=18&&regen.age<=22);
 assert.equal(regen.role,veteran.role);assert.equal(regen.position,veteran.position);
 assert.equal(e.findPlayer(s,oldId).active,false);
});
test("los retiros de veteranos se cubren con prospectos de la academia cuando existen y el boletín cuenta toda la liga",()=>{
 const e=engine(),s=e.newState(),targets=[],retirementSeason=s.season;
 s.teams.forEach((club,clubIndex)=>{
  const veteran=club.players.find(player=>player.role==="position");
  if(!veteran)return;
  targets.push({club,veteran});
 });
 targets.slice(0,20).forEach(({club,veteran},index)=>{
  club.players.forEach(player=>{if(player.id!==veteran.id)player.retirementAge=99;});
  veteran.age=35;veteran.retirementAge=36;
  const prospect={...veteran,id:"academy-retire-test-"+index,name:"Prospecto de prueba "+index,age:20,bornAs:"academy",status:"academy",academyTeamId:club.id,academySeason:s.season,retirementAge:39,careerStats:{...veteran.careerStats},seasonHistory:[],promotedFromAcademy:false};
  s.freeAgents.push(prospect);
 });
 assert.equal(targets.slice(0,20).length,20);
 e.newSeason(s);
 const promoted=s.teams.reduce((total,club)=>total+club.players.filter(player=>player.promotedFromAcademy).length,0);
 const retired=s.retiredPlayers.filter(player=>player.retiredAfterSeason===retirementSeason).length;
 assert.equal(retired,20);
 assert.equal(promoted,20,"cada veterano debe dar paso a un prospecto de su propia academia");
 const seasonNews=s.news.find(item=>item.message.includes("jugador(es) se retiraron"));
 assert.ok(seasonNews);
 assert.match(seasonNews.message,/20 prospecto\(s\) de la academia ascendieron/);
});
test("un club con varios veteranos asciende prospectos distintos para cubrir todas las vacantes",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 const veterans=club.players.filter(player=>player.role==="position").slice(0,6);
 assert.equal(veterans.length,6);
 club.players.forEach(player=>{if(!veterans.includes(player))player.retirementAge=99;});
 veterans.forEach((veteran,index)=>{
  veteran.age=35;veteran.retirementAge=36;
  s.freeAgents.push({...veteran,id:"academy-multi-"+index,name:"Academia multi "+index,age:20,bornAs:"academy",status:"academy",academyTeamId:club.id,retirementAge:39,careerStats:{...veteran.careerStats},seasonHistory:[],promotedFromAcademy:false});
 });
 const before=club.players.length;
 e.newSeason(s);
 const promoted=club.players.filter(player=>player.promotedFromAcademy);
 assert.equal(club.players.length,before,"la plantilla no debe perder plazas");
 assert.equal(promoted.length,6,"deben ascender seis prospectos para seis retiros");
 assert.equal(new Set(promoted.map(player=>player.id)).size,6,"no se puede ascender dos veces al mismo prospecto");
 assert.ok(veterans.every(veteran=>!club.players.some(player=>player.id===veteran.id)));
});
test("si un club pierde varios veteranos sin prospectos compatibles, las plazas se cubren con regens jóvenes",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 const veterans=club.players.filter(player=>player.role==="position").slice(0,4);
 assert.equal(veterans.length,4);
 club.players.forEach(player=>{if(!veterans.includes(player))player.retirementAge=99;});
 veterans.forEach(player=>{player.age=35;player.retirementAge=36;});
 s.freeAgents=s.freeAgents.filter(prospect=>prospect.academyTeamId!==club.id);
 const before=club.players.length;
 e.newSeason(s);
 assert.equal(club.players.length,before,"los retiros no deben reducir el tamaño de plantilla");
 assert.ok(veterans.every(veteran=>!club.players.some(player=>player.id===veteran.id)));
 const youngReplacements=club.players.filter(player=>player.bornAs==="regen"&&player.age>=18&&player.age<=22);
 assert.ok(youngReplacements.length>=4,"cada vacante sin prospecto compatible debe recibir un regen joven");
});
test("los jugadores jóvenes mantienen identidad y sus temporadas anteriores tras el regen",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players[1],id=player.id;
 player.age=22;player.retirementAge=39;club.playerStats[id].H=12;e.newSeason(s);
 const next=e.findPlayer(s,id);
 assert.ok(next&&next.active);assert.equal(next.player.seasonHistory[0].stats.H,12);
 assert.equal(next.player.careerStats.H,12);
});

test("desarrollo: un joven con potencial alto mejora gradualmente y respeta su techo",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players[0];
 p.age=20;p.retirementAge=39;p.potential=99;p.developmentRate=1.3;p.overall=60;
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=60);
 const before=p.overall;e.newSeason(s);
 assert.ok(p.overall>before);
 assert.ok(p.overall<=100);
 assert.ok(Object.values(p.attributes).every(v=>v>=0&&v<=100));
});

test("desarrollo individual: cada rol ofrece solo atributos compatibles",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),batter=club.players.find(p=>p.role==="position"),pitcher=club.players.find(p=>p.role==="pitcher");
 assert.deepEqual(JSON.parse(JSON.stringify(e.playerDevelopmentFocusOptions(batter).map(x=>x.value))),["","contact","power","speed","defense"]);
 assert.deepEqual(JSON.parse(JSON.stringify(e.playerDevelopmentFocusOptions(pitcher).map(x=>x.value))),["","velocity","control","movement","stamina"]);
});
test("desarrollo individual: asigna y elimina el enfoque sin alterar el formato de guardado",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}},e=engine(storage),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),player=club.players.find(p=>p.role==="position");
 const assigned=e.setPlayerDevelopmentFocus(s,player.id,"power");
 assert.equal(assigned.changed,true);assert.equal(player.developmentFocus,"power");
 assert.equal(JSON.parse(storage.value).teams.find(t=>t.id===club.id).players.find(p=>p.id===player.id).developmentFocus,"power");
 assert.throws(()=>e.setPlayerDevelopmentFocus(s,player.id,"velocity"),/no es válido/);
 e.setPlayerDevelopmentFocus(s,player.id,"");
 assert.equal(player.developmentFocus,null);
});
test("desarrollo individual: el atributo elegido recibe progreso adicional sin superar el potencial",()=>{
 const e=engine(),s=e.newState(),source=s.teams.find(t=>t.id===s.userTeamId).players.find(p=>p.role==="position");
 const baseline=JSON.parse(JSON.stringify(source)),focused=JSON.parse(JSON.stringify(source));
 [baseline,focused].forEach(player=>{player.id="individual-focus-probe";player.age=20;player.overall=50;player.potential=90;player.developmentCeiling=80;player.developmentCeilingLevel=1;player.attributes={contact:50,power:50,speed:50,defense:50};});
 focused.developmentFocus="power";
 e.developPlayer(baseline,2028,1,0);e.developPlayer(focused,2028,1,0);
 assert.ok(focused.attributes.power>baseline.attributes.power);
 assert.equal(focused.attributes.contact,baseline.attributes.contact);
 assert.ok(focused.overall<=focused.potential);
});
test("desarrollo: los jóvenes progresan más que los jugadores en etapa de declive",()=>{
 const e=engine();
 const runCareer=startAge=>{
  const s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),p=club.players.find(player=>player.role==="position");
  p.id="age-curve-probe";p.age=startAge;p.retirementAge=50;p.overall=50;p.potential=100;p.developmentRate=1.3;
  p.attributes={contact:50,power:50,speed:50,defense:50};
  for(let season=0;season<5;season++)e.newSeason(s);
  assert.ok(p.overall<=p.potential);
  assert.ok(Object.values(p.attributes).every(value=>value>=0&&value<=p.potential));
  return p.overall;
 };
 const young=runCareer(18),prime=runCareer(25),veteran=runCareer(30);
 assert.ok(young>prime,"el jugador joven debe progresar más durante sus cinco temporadas");
 assert.ok(prime>veteran,"el jugador en plenitud debe terminar por encima del veterano en declive");
});

test("ratings: atributos, OVR y potencial respetan los extremos 0 y 100",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players[0];
 p.age=20;p.retirementAge=39;p.overall=0;p.potential=100;p.developmentRate=1.3;
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=0);
 e.newSeason(s);
 assert.ok(p.overall>=0&&p.overall<=100);
 assert.ok(p.potential>=p.overall&&p.potential<=100);
 assert.ok(Object.values(p.attributes).every(v=>v>=0&&v<=100));
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=100);
 p.overall=100;p.potential=100;
 e.newSeason(s);
 assert.ok(p.overall<=100);
 assert.ok(Object.values(p.attributes).every(v=>v>=0&&v<=100));
});

test("el entrenamiento máximo no garantiza que todos los atributos juveniles mejoren cada temporada",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players.find(player=>player.role==="position");
 p.id="growth-3";p.attributes={contact:60,power:60,speed:60,defense:60};p.age=20;p.retirementAge=39;p.overall=60;p.potential=100;p.developmentRate=1.3;
 s.economy.trainingLevel=5;
 e.newSeason(s);
 assert.ok(Object.values(p.attributes).some(value=>value===60),"debe existir variación: no todos los atributos pueden mejorar automáticamente");
 assert.ok(p.overall<=p.potential);
});

test("desarrollo: el potencial funciona como techo de crecimiento sin reducir atributos ya superiores",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players[0];
 p.age=20;p.retirementAge=39;p.overall=60;p.potential=60;p.developmentRate=1.3;
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=60);
 e.newSeason(s);
 assert.equal(p.overall,60);
 assert.ok(Object.values(p.attributes).every(v=>v<=60));
});
test("desarrollo: el entrenamiento acelera el progreso, pero no permite superar el potencial",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players[0];
 p.age=20;p.retirementAge=39;p.overall=60;p.potential=65;p.developmentRate=1.3;
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=60);
 s.economy.trainingLevel=5;
 e.newSeason(s);
 assert.ok(p.overall<=65);
 assert.ok(Object.values(p.attributes).every(v=>v<=65));
});


test("las partidas antiguas normalizan el potencial sin dejarlo por debajo del OVR",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 club.players.forEach(player=>{player.age=30;player.retirementAge=99;player.overall=60;player.attributes=Object.fromEntries(Object.keys(player.attributes).map(key=>[key,60]));});
 const missing=club.players[0],below=club.players[1],above=club.players[2],maximum=club.players[3];
 delete missing.potential;
 below.overall=65;Object.keys(below.attributes).forEach(key=>below.attributes[key]=65);below.potential=40;
 above.overall=80;Object.keys(above.attributes).forEach(key=>above.attributes[key]=80);above.potential=140;
 maximum.overall=100;Object.keys(maximum.attributes).forEach(key=>maximum.attributes[key]=100);maximum.potential=100;
 e.newSeason(s);
 assert.equal(missing.potential,60,"una partida antigua sin potencial usa su OVR actual");
 assert.equal(below.potential,65,"un potencial inferior al OVR se eleva hasta el OVR");
 assert.equal(above.potential,99,"un potencial fuera de escala se limita a 99");
 assert.equal(maximum.potential,99,"un jugador de OVR 100 se normaliza al techo máximo de 99");
});

test("un potencial legendario no garantiza alcanzar 99 de OVR en pocas temporadas",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 const p=club.players.find(player=>player.role==="position");
 p.id="legendary-ceiling-probe";p.age=18;p.retirementAge=39;p.overall=60;p.potential=99;p.developmentRate=1.3;
 p.attributes={contact:60,power:60,speed:60,defense:60};
 s.economy.trainingLevel=5;
 for(let season=0;season<10;season++){
  e.newSeason(s);
  assert.ok(p.overall<=99,"el OVR debe respetar el potencial legendario");
  assert.ok(Object.values(p.attributes).every(value=>value<=99),"ningún atributo debe superar el potencial");
 }
 assert.ok(p.overall<99,"tener potencial 99 no debe convertir al jugador automáticamente en una estrella de 99");
});

test("desarrollo: el potencial se respeta durante varias temporadas consecutivas",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players[0];
 p.age=18;p.retirementAge=39;p.overall=35;p.potential=70;p.developmentRate=1.3;
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=35);
 for(let season=0;season<10;season++){
  e.newSeason(s);
  assert.ok(p.overall<=70,"el OVR no debe superar el potencial");
  assert.ok(Object.values(p.attributes).every(v=>v<=70),"ningún atributo debe superar el potencial");
  assert.ok(Object.values(p.attributes).every(v=>v>=0&&v<=100));
 }
});
test("desarrollo: la velocidad del pitcher veterano no recibe doble penalización",()=>{
 const e=engine(),p={id:"veteran-test-0",role:"pitcher",age:35,overall:80,potential:80,developmentCeiling:80,attributes:{control:80,movement:80,velocity:80,stamina:80}};
 e.developPlayer(p,2027,1,0);
 assert.equal(p.attributes.velocity,79.2,"la velocidad solo debe recibir la caída específica de 0.8");
 assert.equal([p.attributes.control,p.attributes.movement,p.attributes.stamina].filter(value=>value===79).length,1,"el desgaste general debe afectar otro atributo una sola vez");
});
test("desarrollo: los veteranos declinan gradualmente y no bajan de la valoración mínima",()=>{
 const e=engine(),s=e.newState(),p=s.teams[0].players[0];
 p.age=35;p.retirementAge=39;p.overall=80;p.potential=90;
 Object.keys(p.attributes).forEach(k=>p.attributes[k]=80);
 e.newSeason(s);
 assert.ok(Object.values(p.attributes).some(v=>v<80));
 assert.ok(p.overall<=80);
 assert.ok(Object.values(p.attributes).every(v=>v>=0));
});
test("desarrollo: la tasa de progresión es individual, estable y compatible con partidas antiguas",()=>{
 const e=engine(),s=e.newState(),a=s.teams[0].players[0],b=s.teams[0].players[1];
 a.developmentRate=undefined;b.developmentRate=undefined;
 e.newSeason(s);
 assert.ok(a.developmentRate>=.7&&a.developmentRate<=1.3);
 assert.ok(b.developmentRate>=.7&&b.developmentRate<=1.3);
 assert.notEqual(a.developmentRate,b.developmentRate);
 const saved=a.developmentRate;e.newSeason(s);assert.equal(a.developmentRate,saved);
});

test("premios: los jugadores traspasados muestran todos sus clubes en el palmarés y en las noticias",()=>{
 const e=engine(),s=e.newState(),current=s.teams[0],former=s.teams[1],player=current.players.find(p=>p.role==="position");
 player.seasonTeamGames={[current.id]:40,[former.id]:36};
 current.playerStats[player.id]={G:40,PA:180,AB:160,H:70,HR:12,RBI:35,R:30,SB:2,BB:20,SO:15,PO:20,A:5,E:1};
 former.playerStats[player.id]={G:36,PA:150,AB:140,H:55,HR:10,RBI:30,R:25,SB:1,BB:10,SO:12,PO:18,A:4,E:1};
 const awards=e.calculateSeasonAwards(s),won=awards.find(award=>award.playerId===player.id);
 assert.ok(won);assert.equal(won.teamName,"Varios equipos");
 assert.equal(JSON.stringify(won.teamIds),JSON.stringify([current.id,former.id]));
 assert.equal(won.teamSplits.length,2);
 const news=s.news.find(item=>item.playerIds?.includes(player.id)&&item.message.includes(won.label));
 assert.equal(JSON.stringify(news.teamIds),JSON.stringify([current.id,former.id]));
});

test("premios de temporada: reconoce MVP, lanzador, novato, bateo, jonrones y Guantes de Oro",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const hitter=club.players.find(p=>p.role==="position"),pitcher=club.players.find(p=>p.role==="pitcher"),rookie=club.players.find(p=>p.role==="position"&&p.id!==hitter.id);
 const hs=club.playerStats[hitter.id],ps=club.playerStats[pitcher.id];
 rookie.proDebutSeason=s.season;
 const rs=club.playerStats[rookie.id];Object.assign(rs,{G:40,PA:120,AB:105,H:32,HR:4,RBI:18,R:20,BB:10,SO:25});
 Object.assign(hs,{G:70,DG:30,PA:300,AB:260,H:100,HR:25,RBI:80,R:75,SB:10,BB:30,SO:35,PO:90,A:25,E:1});
 Object.assign(ps,{G:30,IPouts:300,ER:25,W:15,SO_pitch:100,BB_allowed:20,SV:5});
 const awards=e.calculateSeasonAwards(s),labels=awards.map(a=>a.label);
 for(const label of ["Jugador Más Valioso","Mejor Lanzador","Novato del Año","Campeón de Bateo","Líder de Jonrones"])assert.ok(labels.includes(label),label);
 assert.ok(labels.some(x=>x.startsWith("Guante de Oro · ")));
 assert.ok(hitter.awards.length>0||pitcher.awards.length>0);
 assert.equal(s.awardsHistory.length,1);
});
test("Guantes de Oro: cuenta una sola aparición por partido para cada defensor activo",()=>{
 const e=engine(),s=e.newState(),g=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId),session=e.startGameSession(s,g);
 const defense=s.teams.find(team=>team.id===session.homeId),active=Object.values(defense.fielding||{}).filter(Boolean);
 e.advanceGameSession(s);active.forEach(id=>assert.equal(defense.playerStats[id].DG,1));
 e.advanceGameSession(s);active.forEach(id=>assert.equal(defense.playerStats[id].DG,1));
});



test("premios: MVP y Novato comparan el rendimiento relativo dentro de cada rol",()=>{
 const e=engine(),s=e.newState(),positionPlayers=s.teams.flatMap(team=>team.players.filter(p=>p.role==="position")),pitchers=s.teams.flatMap(team=>team.players.filter(p=>p.role==="pitcher"));
 const hitters=positionPlayers.slice(0,3),arms=pitchers.slice(0,3);
 const setStats=(player,stats)=>{const owner=s.teams.find(team=>team.players.some(p=>p.id===player.id));Object.assign(owner.playerStats[player.id],stats);};
 hitters.forEach((player,index)=>{player.proDebutSeason=s.season;setStats(player,{PA:300,AB:260,H:[100,98,20][index],HR:index===2?2:20,RBI:index===2?15:60,R:index===2?15:50,BB:20,SO:30});});
 arms.forEach((player,index)=>{player.proDebutSeason=s.season;setStats(player,{IPouts:300,ER:[25,27,60][index],W:[10,9,2][index],SO_pitch:[100,95,30][index],BB_allowed:20,SV:0});});
 const awards=e.calculateSeasonAwards(s),mvp=awards.find(item=>item.category==="mvp"),rookie=awards.find(item=>item.category==="rookie");
 assert.equal(mvp.playerId,arms[0].id,"el mejor lanzador relativo debe superar a bateadores cuyos puntajes absolutos no son comparables");
 assert.equal(rookie.playerId,arms[0].id,"Novato usa la misma normalización entre roles");
});
test("premios: los jugadores iniciales no se consideran novatos por carecer de historial guardado",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],hitter=club.players.find(p=>p.role==="position"),pitcher=club.players.find(p=>p.role==="pitcher");
 Object.assign(club.playerStats[hitter.id],{G:40,PA:120,AB:100,H:30});Object.assign(club.playerStats[pitcher.id],{G:20,IPouts:120,ER:10,SO_pitch:40});
 assert.equal(e.calculateSeasonAwards(s).filter(award=>award.category==="rookie").length,0);
});

test("prensa: los premios de temporada generan noticias vinculadas a la ficha del jugador",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],hitter=club.players.find(p=>p.role==="position");
 Object.assign(club.playerStats[hitter.id],{G:70,PA:300,AB:260,H:100,HR:25,RBI:80});
 const awards=e.calculateSeasonAwards(s),won=awards.find(item=>item.playerId===hitter.id);
 assert.ok(won);
 const event=s.news.find(item=>(item.playerIds||[]).includes(hitter.id)&&item.message.includes(won.label));
 assert.ok(event);
 assert.equal(event.season,s.season);
 assert.equal(event.teamIds.length,1);assert.equal(event.teamIds[0],club.id);
});

test("los premios se archivan al cerrar temporada y siguen en la ficha del jugador",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],hitter=club.players.find(p=>p.role==="position");
 Object.assign(club.playerStats[hitter.id],{G:70,PA:300,AB:260,H:100,HR:25,RBI:80});
 const id=hitter.id;e.newSeason(s);
 const profile=e.findPlayer(s,id);
 assert.ok(s.awardsHistory.length===1);
 assert.ok(Array.isArray(profile.player.awards));
 assert.equal(s.awardsHistory[0].season,2027);
});


test("el palmarés individual cuenta Guantes de Oro por separado y conserva los demás premios",()=>{
 const e=engine(),player={awards:[{category:"gold-glove-SS"},{category:"gold-glove-SS"},{category:"gold-glove-C"},{category:"mvp"},{category:"batting-champion"}],allStarSelections:2,allStarMvp:1,derbyTitles:1};
 const h=e.summarizePlayerAwards(player);
 assert.equal(h.goldGlove,3);assert.equal(h.mvp,1);assert.equal(h.battingChampion,1);assert.equal(h.allStarSelections,2);assert.equal(h.allStarMvp,1);assert.equal(h.derbyTitles,1);assert.equal(h.total,5);
});


test("la pausa de mitad de temporada aparece tras 76 fechas y convoca a los ocho líderes de HR",()=>{
 const e=engine(),s=e.newState();
 for(let i=0;i<76;i++)e.simulateRound(s);
 assert.equal(s.round,76);assert.equal(s.midseasonBreak.phase,"derby");
 assert.equal(s.midseasonBreak.derby.rounds[0].matchups.length,4);
 const ids=s.midseasonBreak.derby.rounds[0].matchups.flatMap(m=>m.players);
 assert.equal(new Set(ids).size,8);
 const expected=e.homeRunLeaders(s,8).map(x=>x.playerId).sort();
 assert.deepEqual(ids.slice().sort(),expected);
 assert.equal(e.simulateRound(s),null);
});
test("festival: dejar pasar no consume out y un swing sin HR suma uno",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
 const current=e.currentDerbyTurn(s),before=current.turn.outs;
 const take=e.derbyAction(s,"take");assert.equal(take.taken,true);assert.equal(e.currentDerbyTurn(s).turn.outs,before);
 const original=Math.random;Math.random=()=>0.999;
 try{const swing=e.derbyAction(s,"swing");assert.equal(swing.homerun,false);assert.equal(e.currentDerbyTurn(s).turn.outs,before+1);}finally{Math.random=original;}
});
test("festival: cada bateador dispone de diez outs y el turno pasa al rival",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
 const original=Math.random;Math.random=()=>0.999;
 try{for(let i=0;i<10;i++)e.derbyAction(s,"swing");assert.equal(e.currentDerbyTurn(s).match.active,1);assert.equal(e.currentDerbyTurn(s).turn.outs,0);}finally{Math.random=original;}
});


test("el Juego de Estrellas convoca 25 por grupo y archiva participaciones y MVP sin alterar estadísticas de liga",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
 const before=s.teams.reduce((n,t)=>n+t.players.reduce((m,p)=>m+(t.playerStats[p.id].HR||0),0),0);
 const original=Math.random;let roll=0;Math.random=()=> (++roll%2?.1:.9);
 try{const a=e.selectAllStarRoster(s,"A"),b=e.selectAllStarRoster(s,"B");assert.equal(a.length,25);assert.equal(b.length,25);finishDerby(e,s);const result=e.simulateAllStarGame(s);assert.ok(["A","B","T"].includes(result.winner));assert.ok(result.innings>=9);assert.equal(s.midseasonBreak.completed,true);assert.equal(s.allStarHistory.length,1);const after=s.teams.reduce((n,t)=>n+t.players.reduce((m,p)=>m+(t.playerStats[p.id].HR||0),0),0);assert.equal(after,before);const selected=s.teams.flatMap(t=>t.players).filter(p=>(p.allStarSelections||0)>0);assert.equal(selected.length,50);assert.equal(s.teams.flatMap(t=>t.players).reduce((n,p)=>n+(p.allStarMvp||0),0),1);}finally{Math.random=original;}
});


test("la economía inicial tiene presupuesto, aforo e historial financiero",()=>{
 const e=engine(),s=e.newState(),fin=e.economyReady(s);
 assert.equal(fin.cash,2500000);assert.equal(fin.capacity,5000);assert.equal(fin.stadiumLevel,0);
 assert.equal(fin.academyLevel,1);assert.equal(fin.trainingLevel,1);
});
test("las mejoras de estadio permiten crecer hasta 50,000 espectadores y respetan el límite",()=>{
 const e=engine(),s=e.newState(),fin=e.economyReady(s),club=s.teams.find(t=>t.id===s.userTeamId);
 fin.cash=Number.MAX_SAFE_INTEGER;
 while(club.stadium.capacity<50000)e.facilityUpgrade(s,"stadium");
 assert.equal(club.stadium.capacity,50000);assert.equal(fin.capacity,50000);
 assert.equal(club.stadium.upgradeLevel,45);
 assert.throws(()=>e.facilityUpgrade(s,"stadium"),/50,000/);
});
test("la mejora del estadio calcula el siguiente nivel desde el estadio real y sincroniza las finanzas",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),fin=e.economyReady(s);
 club.stadium.upgradeLevel=1;club.stadium.capacity=club.stadium.baseCapacity+1000;fin.stadiumLevel=0;fin.cash=2000000;
 const quote=e.facilityUpgradeQuote(s,"stadium");
 assert.equal(quote.level,1);assert.equal(quote.nextLevel,2);assert.equal(quote.cost,1800000);assert.equal(quote.canAfford,true);
 const result=e.facilityUpgrade(s,"stadium");
 assert.equal(result.level,2);assert.equal(club.stadium.upgradeLevel,2);assert.equal(club.stadium.capacity,club.stadium.baseCapacity+2000);
 assert.equal(fin.stadiumLevel,2);assert.equal(fin.capacity,club.stadium.capacity);assert.equal(fin.cash,200000);
});
test("con C$ 900,000 la interfaz calcula por separado las mejoras de academia y entrenamiento",()=>{
 const e=engine(),s=e.newState(),fin=e.economyReady(s);
 fin.academyLevel=2;fin.trainingLevel=2;fin.cash=900000;
 const academy=e.facilityUpgradeQuote(s,"academy"),training=e.facilityUpgradeQuote(s,"training");
 assert.equal(academy.cost,450000);assert.equal(academy.cash,900000);assert.equal(academy.canAfford,true);
 assert.equal(training.cost,500000);assert.equal(training.cash,900000);assert.equal(training.canAfford,true);
});
test("una mejora de estadio sin fondos informa el saldo y no descuenta dinero",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),fin=e.economyReady(s);
 club.stadium.upgradeLevel=1;club.stadium.capacity=club.stadium.baseCapacity+1000;fin.cash=900000;
 const beforeCapacity=club.stadium.capacity,beforeLevel=club.stadium.upgradeLevel;
 const quote=e.facilityUpgradeQuote(s,"stadium");
 assert.equal(quote.cost,1800000);assert.equal(quote.shortfall,900000);assert.equal(quote.canAfford,false);
 assert.throws(()=>e.facilityUpgrade(s,"stadium"),/Disponible: .+900,000.*Necesitas: .+1,800,000.*Te faltan: .+900,000/);
 assert.equal(fin.cash,900000);assert.equal(club.stadium.upgradeLevel,beforeLevel);assert.equal(club.stadium.capacity,beforeCapacity);
});
test("scouting: genera un informe con rango de potencial, fortalezas y encaje y cobra una sola vez",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),finance=e.economyReady(s);
 finance.cash=1000000;
 const target=e.marketListings(s,1000)[0],cashBefore=finance.cash,report=e.scoutPlayer(s,target.playerId);
 assert.equal(report.playerId,target.playerId);assert.ok(report.potentialLow>=report.overall);assert.ok(report.potentialHigh>=report.potentialLow&&report.potentialHigh<=100);
 assert.ok(report.confidence>=35&&report.confidence<=85);assert.equal(report.strengths.length,2);assert.equal(report.weaknesses.length,2);
 assert.ok(["Alta","Media","Baja"].includes(report.fit));assert.equal(finance.cash,cashBefore-report.cost);assert.equal(finance.currentSeason.scouting,report.cost);assert.equal(finance.currentSeason.profit,-report.cost);assert.equal(report.potential,undefined);
 const afterFirst=finance.cash,again=e.scoutPlayer(s,target.playerId);
 assert.equal(again.alreadyScouted,true);assert.equal(finance.cash,afterFirst);
 assert.ok(club.scoutingReports.some(item=>item.playerId===target.playerId));
});
test("scouting: registra los gastos de playoffs en el libro de postemporada",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),finance=e.economyReady(s);
 finance.cash=1000000;s.postseason={round:"final",champion:null};
 const target=e.marketListings(s,1000)[0],cashBefore=finance.cash,report=e.scoutPlayer(s,target.playerId);
 assert.equal(finance.cash,cashBefore-report.cost);
 assert.equal(finance.currentSeason,null);
 assert.equal(finance.currentPostseason.season,s.season);
 assert.equal(finance.currentPostseason.scouting,report.cost);
 assert.equal(finance.currentPostseason.profit,-report.cost);
 const afterFirst=finance.cash,again=e.scoutPlayer(s,target.playerId);
 assert.equal(again.alreadyScouted,true);
 assert.equal(finance.cash,afterFirst);
 assert.equal(finance.currentPostseason.scouting,report.cost);
 assert.equal(club.scoutingReports.length,1);
});
test("scouting: evalúa profundidad de pitchers por rol de posición y no por todo el cuerpo de lanzadores",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),rival=s.teams.find(team=>team.id!==club.id),target=rival.players.find(player=>player.role==="pitcher"&&player.position==="CP");
 assert.ok(target);
 e.economyReady(s).cash=1000000;
 const report=e.scoutPlayer(s,target.id);
 const depth=club.players.filter(player=>player.position==="CP").length;
 assert.equal(report.fit,depth<=2?"Alta":depth<=4?"Media":"Baja");
 assert.ok(depth<=2,"el club debe tener una necesidad clara de cerrador para esta prueba");
});

test("scouting: no permite explorar la propia plantilla ni gastar sin fondos",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),finance=e.economyReady(s);
 assert.throws(()=>e.scoutPlayer(s,club.players[0].id),/propia plantilla/);
 const target=e.marketListings(s,1000)[0];finance.cash=0;
 assert.throws(()=>e.scoutPlayer(s,target.playerId),/Fondos insuficientes/);
 assert.equal(club.scoutingReports.length,0);
});
test("rivalidades: acumula enfrentamientos, balance, carreras y playoffs sin duplicar un juego",()=>{
 const e=engine(),s=e.newState(),a=s.teams[0],b=s.teams[1],initialRivalries=s.rivalries.length,alreadyTracked=s.rivalries.some(item=>item.teamAId===a.id&&item.teamBId===b.id||item.teamAId===b.id&&item.teamBId===a.id);
 e.recordRivalryGame(s,a.id,b.id,5,3,"regular","game-1");
 e.recordRivalryGame(s,b.id,a.id,2,4,"playoffs","game-2");
 e.recordRivalryGame(s,a.id,b.id,2,5,"regular","game-3");
 e.recordRivalryGame(s,a.id,b.id,5,3,"regular","game-1");
 assert.equal(s.rivalries.length,initialRivalries+(alreadyTracked?0:1));
 const rivalry=e.clubRivalries(s,a.id).find(item=>item.rivalId===b.id);
 assert.equal(rivalry.games,3);assert.equal(rivalry.wins,2);assert.equal(rivalry.losses,1);
 assert.equal(rivalry.playoffGames,1);assert.equal(rivalry.runsFor,11);assert.equal(rivalry.runsAgainst,10);
 assert.ok(rivalry.intensity>=0&&rivalry.intensity<=100);
});
test("rivalidades: los partidos simulados de temporada regular se registran automáticamente",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0];
 e.play(s,game);
 const ids=[game.home,game.away].sort();
 const rivalry=s.rivalries.find(item=>item.teamAId===ids[0]&&item.teamBId===ids[1]);
 assert.ok(rivalry);assert.equal(rivalry.games,1);assert.equal(rivalry.regularGames,1);
});
test("rivalidades: los partidos de playoffs se guardan como postemporada",()=>{
 const e=engine(),s=e.newState();s.round=152;
 for(const group of ["A","B"])s.teams.filter(t=>t.group===group).forEach((team,index)=>{team.wins=60-index*5;team.losses=16+index*5;});
 e.startPlayoffs(s);const series=s.postseason.series[0];
 e.simulatePostseasonGame(s,series.id);
 const ids=[series.highSeed,series.lowSeed].sort();
 const rivalry=s.rivalries.find(item=>item.teamAId===ids[0]&&item.teamBId===ids[1]);
 assert.ok(rivalry);assert.equal(rivalry.playoffGames,1);
});
test("finanzas: los playoffs registran caja y balance separado hasta archivar el campeonato",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),group=club.group;
 s.round=152;
 const groupPeers=s.teams.filter(team=>team.group===group&&team.id!==club.id);
 groupPeers.forEach((team,index)=>{team.wins=index===0?60:49-index;team.losses=152-team.wins;});
 club.wins=55;club.losses=21;
 s.teams.filter(team=>team.group!==group).forEach((team,index)=>{team.wins=60-index*5;team.losses=152-team.wins;});
 const finance=e.economyReady(s),cashBefore=finance.cash;
 e.startPlayoffs(s);
 const series=s.postseason.series.find(item=>item.highSeed===club.id||item.lowSeed===club.id);
 assert.ok(series);assert.equal(series.highSeed,club.id,"el club usuario debe abrir la serie como local");
 const game=e.simulatePostseasonGame(s,series.id);
 assert.ok(finance.cash>cashBefore,"la taquilla y el balance del playoff deben afectar la caja real");
 assert.ok(finance.currentPostseason);assert.equal(finance.currentPostseason.season,s.season);
 assert.equal(finance.currentPostseason.games,1);assert.equal(finance.currentPostseason.homeGames,1);
 assert.ok(finance.currentPostseason.gate>0);assert.ok(game.attendance>0);
 assert.equal(finance.currentSeason,null,"los ingresos de playoffs no deben contaminar la temporada regular");
 finance.financialHistory.push({season:s.season,revenue:100,payroll:30,upkeep:20,profit:50});
 const runner=s.teams.find(team=>team.id!==club.id);
 s.postseason={round:"Gran Final",champion:null,series:[{id:"final-test",highSeed:club.id,lowSeed:runner.id,winner:club.id,highWins:4,lowWins:2}],history:[]};
 assert.equal(e.advancePostseason(s),true);
 assert.equal(finance.currentPostseason,null,"el ledger temporal debe cerrarse al coronar al campeón");
 assert.equal(finance.postseasonHistory.length,1);
 const report=finance.financialHistory.find(item=>item.season===s.season);
 assert.ok(report.postseason);assert.equal(report.postseason.games,1);
 assert.equal(report.totalRevenue,100+report.postseason.revenue);
 assert.equal(report.totalProfit,50+report.postseason.profit);
 assert.equal(report.totalExpenses,report.totalRevenue-report.totalProfit);
});
test("finanzas: el ledger activo y el historial de postemporada sobreviven al guardado y carga",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 const finance=e.economyReady(s);
 finance.currentPostseason={season:s.season,revenue:180000,gate:120000,merchandise:20000,sponsorship:40000,payroll:30000,upkeep:10000,profit:150000,games:2,homeGames:1,awayGames:1};
 finance.postseasonHistory=[{season:s.season-1,revenue:90000,gate:70000,merchandise:10000,sponsorship:10000,payroll:20000,upkeep:5000,profit:65000,games:1,homeGames:1,awayGames:0,totalRevenue:90000,totalProfit:65000,totalExpenses:25000}];
 assert.equal(e.save(s),true);
 const loaded=e.load(),restored=loaded.teams.find(team=>team.id===loaded.userTeamId).finance;
 assert.deepEqual(JSON.parse(JSON.stringify(restored.currentPostseason)),finance.currentPostseason);
 assert.deepEqual(JSON.parse(JSON.stringify(restored.postseasonHistory)),finance.postseasonHistory);
 assert.equal(loaded.economy,restored);
});
test("finanzas: una partida antigua migra campos de postemporada sin perder el balance",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 club.finance={cash:765432,lifetimeRevenue:1234567,lifetimeExpenses:456789,financialHistory:[{season:s.season-1,revenue:1000,profit:200}]};
 s.economy=club.finance;
 storage.value=JSON.stringify(s);
 const loaded=e.load(),restored=loaded.teams.find(team=>team.id===loaded.userTeamId).finance;
 assert.equal(restored.cash,765432);
 assert.equal(restored.lifetimeRevenue,1234567);
 assert.equal(restored.lifetimeExpenses,456789);
 assert.deepEqual(JSON.parse(JSON.stringify(restored.financialHistory)),[{season:s.season-1,revenue:1000,profit:200}]);
 assert.deepEqual(JSON.parse(JSON.stringify(restored.postseasonHistory)),[]);
 assert.equal(restored.currentPostseason,null);
 assert.equal(loaded.economy,restored);
});
test("directiva: cumplir el objetivo y ganar el campeonato eleva la confianza",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 club.boardConfidence=50;club.boardExpectation={season:s.season,targetRank:3};
 s.championsHistory=[{season:s.season,championId:club.id}];
 const result=e.evaluateBoardExpectation(club,1,s);
 assert.equal(result.finalRank,2);assert.equal(result.targetRank,3);
 assert.ok(result.confidenceAfter>50);assert.equal(club.boardHistory.length,1);
});
test("directiva: incumplir ampliamente el objetivo reduce la confianza y puede provocar cambio de manager",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 club.boardConfidence=25;club.boardExpectation={season:s.season,targetRank:2};
 const result=e.evaluateBoardExpectation(club,8,s);
 assert.ok(result.confidenceAfter<25);
 const peers=s.teams.filter(team=>team.group===club.group&&team.id!==club.id);peers.slice(0,3).forEach(team=>{team.wins=55;team.losses=21;});peers.slice(3).forEach(team=>{team.wins=30;team.losses=46;});
 club.wins=40;club.losses=36;club.boardConfidence=10;club.currentManager.objective={targetRank:2};
 const changes=e.evaluateManagerChanges(s,"preseason");
 assert.ok(changes.some(change=>change.clubId===club.id&&change.reason.includes("directiva")));
});
test("directiva: la ficha de expectativas muestra meta, posición, confianza e historial",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 club.boardConfidence=73;club.boardExpectation={season:s.season,targetRank:2};
 club.boardHistory=[{season:s.season-1,targetRank:3,finalRank:5,confidenceBefore:60,confidenceAfter:55,delta:-5,result:"Objetivo incumplido"}];
 const data=e.boardExpectationData(s,club.id);
 assert.equal(data.targetRank,2);assert.equal(data.confidence,73);
 assert.equal(data.currentRank,e.standings(s,club.group).findIndex(team=>team.id===club.id)+1);
 assert.equal(data.latest.season,s.season-1);
 assert.equal(e.boardExpectationData(s,"missing"),null);
});
test("museo del club: reúne títulos, subcampeonatos, leyendas, récords y managers del equipo",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],other=s.teams[1];
 s.championsHistory=[
  {season:2025,championId:club.id,championName:club.name,runnerUpId:other.id,runnerUpName:other.name},
  {season:2024,championId:other.id,championName:other.name,runnerUpId:club.id,runnerUpName:club.name}
 ];
 s.retiredPlayers=[{id:"museum-legend",name:"Leyenda del club",lastTeamId:club.id,awards:[{label:"MVP"}],careerStats:{G:400,H:500,HR:80}}];
 s.records.teams={H:{metric:"H",label:"Más hits de un equipo",value:900,teamId:club.id,teamName:club.name,season:2025},HR:{metric:"HR",label:"Más cuadrangulares",value:other.id===club.id?0:200,teamId:other.id,teamName:other.name,season:2025}};
 s.managerArchive=[{id:"museum-manager",name:"Manager histórico",clubId:club.id,clubName:club.name,status:"retired",career:{games:100,wins:60,losses:40,championships:1,seasonsManaged:[2025],championshipSeasons:[2025]}}];
 s.allStarHistory=[{result:{season:2025,mvp:{playerId:"museum-legend",playerName:"Leyenda del club",teamId:club.id}}}];
 const museum=e.clubMuseumData(s,club.id);
 assert.equal(museum.championships.length,1);assert.equal(museum.runnerUps.length,1);
 assert.equal(museum.legends[0].id,"museum-legend");
 assert.equal(museum.records.length,1);assert.equal(museum.managers.length,1);assert.equal(museum.allStarMVPs.length,1);
 assert.equal(e.clubMuseumData(s,"missing"),null);
});
test("numeración: cada plantilla recibe dorsales únicos dentro del rango permitido",()=>{
 const e=engine(),s=e.newState();
 s.teams.forEach(team=>{
  const numbers=team.players.map(player=>player.number);
  assert.equal(numbers.length,new Set(numbers).size);
  assert.ok(numbers.every(number=>Number.isInteger(number)&&number>=1&&number<=99));
 });
});
test("popularidad: afecta la demanda de asistencia y mantiene límites de 0 a 100",()=>{
 const e=engine();
 assert.equal(e.clubPopularityFactor(0),.65);
 assert.equal(e.clubPopularityFactor(50),1);
 assert.equal(e.clubPopularityFactor(100),1.35);
 const home={id:"popularity-home",wins:30,losses:10,strength:70,stadium:{capacity:50000},popularity:10},away={strength:60};
 const low=e.projectedAttendance(home,away,100,2027,0);
 home.popularity=90;
 const high=e.projectedAttendance(home,away,100,2027,0);
 assert.ok(high>low);
 home.popularity=150;assert.equal(e.clubPopularityScore(home),100);
 home.popularity=-20;assert.equal(e.clubPopularityScore(home),0);
});
test("asistencia: la capacidad amplía demanda de forma sublineal sin alterar aforos",()=>{
 const e=engine(),state=e.newState(),away={id:"capacity-away",strength:60,popularity:55};
 const home={id:"capacity-home",wins:35,strength:60,popularity:55,stadium:{capacity:15000}};
 const baseline=e.projectedAttendance(home,away,120,2027,30,state,0);
 const scaled=e.projectedAttendance(home,away,120,2027,30,state,.3);
 assert.ok(scaled>baseline,"un estadio mayor debe atraer una demanda proporcionalmente mayor");
 assert.ok(scaled<home.stadium.capacity,"el ajuste no debe llenar automáticamente el estadio");
 const small={...home,stadium:{capacity:5000}};
 assert.equal(e.projectedAttendance(small,away,120,2027,30,state,.3),e.projectedAttendance(small,away,120,2027,30,state,0),"el aforo base no necesita bonificación");
 assert.equal(home.stadium.capacity,15000,"la demanda no debe modificar el aforo");
});
test("rivalidades históricas: se inicializan las nueve en el orden de importancia indicado",()=>{
 const e=engine(),s=e.newState();
 const expected=[["club-boer","club-dantos"],["club-leon","club-chinandega"],["club-granada","club-masaya"],["club-esteli","club-jinotega"],["club-caribe-norte","club-caribe-sur"],["club-leon","club-granada"],["club-matagalpa","club-jinotega"],["club-esteli","club-matagalpa"],["club-boaco","club-chontales"]];
 const actual=s.rivalries.filter(item=>item.historic).sort((a,b)=>b.historicImportance-a.historicImportance).map(item=>[item.teamAId,item.teamBId]);
 assert.equal(JSON.stringify(actual),JSON.stringify(expected.map(pair=>pair.slice().sort())));
 assert.equal(actual.length,9);
 const top=s.rivalries.find(item=>item.historicImportance===9),bottom=s.rivalries.find(item=>item.historicImportance===1);
 assert.ok(top&&bottom);
 const home=s.teams.find(team=>team.id==="club-boer"),away=s.teams.find(team=>team.id==="club-dantos");
 const topAttendance=e.projectedAttendance(home,away,120,s.season,1,s);
 const nonRival={...away,id:"neutral-opponent"};
 const neutralAttendance=e.projectedAttendance(home,nonRival,120,s.season,1,s);
 assert.ok(topAttendance>neutralAttendance,"el clásico principal debe aumentar la asistencia desde el inicio");
});
test("asistencia: popularidad del visitante, equilibrio del duelo y rivalidad aumentan la demanda",()=>{
 const e=engine(),s=e.newState(),home={id:"attendance-home",wins:30,strength:70,popularity:60,stadium:{capacity:50000}},away={id:"attendance-away",strength:70,popularity:10};
 const baseline=e.projectedAttendance(home,away,100,2027,30,s);
 away.popularity=90;
 const popularOpponent=e.projectedAttendance(home,away,100,2027,30,s);
 assert.ok(popularOpponent>baseline,"un visitante más popular debe atraer más público");
 away.popularity=90;away.strength=69;
 const closeMatch=e.projectedAttendance(home,away,100,2027,30,s);
 assert.ok(closeMatch>=popularOpponent,"un duelo equilibrado no debe atraer menos público");
 const ids=[home.id,away.id].sort();
 s.rivalries=[{teamAId:ids[0],teamBId:ids[1],games:18,winsA:10,winsB:8,playoffGames:3,meetings:[],intensity:90}];
 const rivalry=e.projectedAttendance(home,away,100,2027,30,s);
 assert.ok(rivalry>closeMatch,"una rivalidad reconocida debe aumentar la demanda");
 assert.ok(rivalry<=home.stadium.capacity);
});
test("popularidad: los resultados y títulos mejoran la afición y las malas temporadas la reducen",()=>{
 const e=engine(),s=e.newState(),base=s.teams[0];
 const winner={...base,id:"pop-winner",wins:60,losses:16,popularity:50},loser={...base,id:"pop-loser",wins:16,losses:60,popularity:50};
 s.championsHistory=[{season:s.season,championId:winner.id,runnerUpId:loser.id}];
 const winning=e.updateClubPopularity(winner,0,s),losing=e.updateClubPopularity(loser,19,s);
 assert.ok(winning.after>50);
 assert.ok(losing.after<50);
 assert.ok(winning.after<=100&&losing.after>=0);
});
test("popularidad: partidas antiguas reciben un valor inicial estable desde la fuerza del club",()=>{
 const e=engine(),legacyClub={id:"legacy-popularity",strength:75};
 const first=e.clubPopularityScore(legacyClub),second=e.clubPopularityScore(legacyClub);
 assert.equal(first,second);
 assert.equal(legacyClub.popularity,first);
 assert.ok(first>=25&&first<=75);
});
test("el club recibe ingresos de taquilla en sus partidos como local",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),game=s.schedule[0].find(g=>g.home===club.id);
 const before=e.economyReady(s).cash,result=e.play(s,game);
 assert.ok(result.finance);assert.ok(result.finance.attendance>0);assert.ok(result.finance.gate>0);
 assert.equal(s.economy.cash,before+result.finance.net);
 assert.equal(s.economy.lifetimeRevenue,result.finance.gate+result.finance.merchandise+result.finance.sponsorship);
});
test("la academia mejora el potencial de los nuevos regens del club",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],veteran=club.players[0];
 s.economy.academyLevel=3;veteran.age=35;veteran.retirementAge=36;
 e.newSeason(s);
 const regen=club.players.find(p=>p.bornAs==="regen");
 assert.ok(regen);assert.ok(regen.potential>=regen.overall&&regen.potential<=99);
});
test("el campo de entrenamiento acelera el desarrollo sin exceder el potencial",()=>{
 const e=engine(),normal=e.newState(),upgraded=e.newState();
 for(const s of [normal,upgraded]){const p=s.teams[0].players[0];p.age=20;p.retirementAge=39;p.overall=60;p.potential=99;p.developmentRate=1.3;Object.keys(p.attributes).forEach(k=>p.attributes[k]=60);}
 upgraded.teams.find(club=>club.id===upgraded.userTeamId).finance.trainingLevel=5;upgraded.economy=upgraded.teams.find(club=>club.id===upgraded.userTeamId).finance;
 e.newSeason(normal);e.newSeason(upgraded);
 const a=normal.teams[0].players[0],b=upgraded.teams[0].players[0];
 assert.ok(b.overall>=a.overall);assert.ok(b.overall<=100);
});

test("el entrenamiento máximo produce una ventaja acumulada sin saltarse el potencial",()=>{
 const e=engine(),normal=e.newState(),upgraded=e.newState();
 const upgradedClub=upgraded.teams.find(club=>club.id===upgraded.userTeamId);upgradedClub.finance.trainingLevel=10;upgraded.economy=upgradedClub.finance;
 for(const s of [normal,upgraded]){
  const p=s.teams[0].players[0];
  p.age=20;p.retirementAge=39;p.overall=60;p.potential=99;p.developmentRate=1.3;
  Object.keys(p.attributes).forEach(k=>p.attributes[k]=60);
 }
 for(let season=0;season<6;season++){e.newSeason(normal);e.newSeason(upgraded);}
 const a=normal.teams[0].players[0],b=upgraded.teams[0].players[0];
 assert.ok(b.overall>a.overall,"seis temporadas de entrenamiento máximo deben producir una mejora acumulada");
 assert.ok(b.overall<=99);assert.ok(Object.values(b.attributes).every(v=>v<=99));
});
test("el entrenamiento del club no altera la progresión de las otras franquicias",()=>{
 const e=engine(),normal=e.newState(),upgraded=JSON.parse(JSON.stringify(normal));
 const upgradedClub=upgraded.teams.find(club=>club.id===upgraded.userTeamId);upgradedClub.finance.trainingLevel=5;upgraded.economy=upgradedClub.finance;
 for(const s of [normal,upgraded]){
  s.teams.forEach(club=>club.players.forEach(p=>{
   p.age=20;p.retirementAge=99;p.potential=100;p.developmentRate=1.3;
   Object.keys(p.attributes||{}).forEach(k=>p.attributes[k]=60);
   p.overall=60;
  }));
 }
 upgraded.economy.trainingLevel=5;
 for(let season=0;season<6;season++){e.newSeason(normal);e.newSeason(upgraded);}
 const userId=normal.userTeamId;
 const average=club=>club.players.reduce((sum,p)=>sum+p.overall,0)/club.players.length;
 const baseline=normal.teams.find(t=>t.id===userId),trained=upgraded.teams.find(t=>t.id===userId);
 assert.ok(average(trained)>average(baseline),"el club con entrenamiento máximo debe progresar más");
 for(const club of normal.teams.filter(t=>t.id!==userId)){
  const comparison=upgraded.teams.find(t=>t.id===club.id);
  assert.equal(average(comparison),average(club),"las demás franquicias no reciben el bonus del club controlado");
 }
});
test("los niveles del campo de entrenamiento ofrecen progresión gradual durante seis temporadas",()=>{
 const e=engine(),averages=[];
 for(let level=1;level<=10;level++){
  const s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
  club.players.forEach(p=>{
   p.age=20;p.retirementAge=39;p.overall=60;p.potential=100;p.developmentRate=1.3;
   Object.keys(p.attributes).forEach(k=>p.attributes[k]=60);
  });
  s.economy.trainingLevel=level;
  for(let season=0;season<6;season++)e.newSeason(s);
  averages.push(club.players.reduce((sum,p)=>sum+p.overall,0)/club.players.length);
  assert.ok(club.players.every(p=>p.overall<=p.potential),"el entrenamiento no debe superar el potencial");
 }
 for(let level=1;level<averages.length;level++){
  assert.ok(averages[level]>=averages[level-1],"un nivel superior no debe reducir el progreso promedio tras seis temporadas");
 }
 assert.ok(averages[9]>averages[0],"el nivel 10 debe superar al nivel 1 en el promedio del mismo roster");
});
test("el mercado permite fichar un suplente y conserva 25 jugadores y sus estadísticas",()=>{
 const e=engine(),s=e.newState(),buyer=s.teams[0],listing=e.marketListings(s,100)[0],seller=s.teams.find(t=>t.id===listing.teamId);
 assert.ok(listing);assert.ok(listing.price>0);
 const beforeBuyer=buyer.players.length,beforeSeller=seller.players.length;
 seller.playerStats[listing.playerId].H=17;
 s.economy.cash=100000000;
 const buyerCashBefore=buyer.finance.cash,sellerCashBefore=seller.finance.cash,sellerRevenueBefore=seller.finance.lifetimeRevenue;
 const result=e.buyPlayer(s,listing.playerId);
 assert.equal(result.player,listing.name);assert.equal(buyer.players.length,beforeBuyer);assert.equal(seller.players.length,beforeSeller);
 assert.ok(buyer.players.some(p=>p.id===listing.playerId));
 const replaced=seller.players.find(p=>p.name===result.replaced);
 assert.ok(replaced);assert.equal(replaced.position,listing.position);
 assert.equal(buyer.players.find(p=>p.id===listing.playerId).position,replaced.position);
 assert.equal(seller.playerStats[listing.playerId].H,17,"las estadísticas producidas antes del traspaso permanecen en el club vendedor");
 const transferred=statsModule().playerRows(s.teams).find(row=>row.player.id===listing.playerId);
 assert.equal(transferred.stats.H,17,"la ficha individual agrega las estadísticas de todos los clubes");
 assert.equal(transferred.team.id,buyer.id,"el jugador aparece vinculado a su club actual");
 assert.equal(s.economy.cash,100000000-listing.price);
 assert.equal(buyer.finance.cash,buyerCashBefore-listing.price);
 assert.equal(seller.finance.cash,sellerCashBefore+listing.price,"el club vendedor debe recibir el importe del traspaso");
 assert.equal(seller.finance.lifetimeRevenue,sellerRevenueBefore+listing.price);
 assert.equal(buyer.finance.transferHistory.at(-1).type,"purchase");
 assert.equal(buyer.finance.transferHistory.at(-1).price,listing.price);
 assert.equal(seller.finance.transferHistory.at(-1).type,"sale");
 assert.equal(seller.finance.transferHistory.at(-1).price,listing.price);
 assert.equal(e.marketListings(s,100).some(p=>p.playerId===listing.playerId),false);
});
test("el fichaje entre clubes conserva plantillas, balances e historiales tras guardar y cargar",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),buyer=s.teams.find(team=>team.id===s.userTeamId),listing=e.marketListings(s,100).find(item=>item.teamId),seller=s.teams.find(team=>team.id===listing.teamId);
 s.economy.cash=100000000;
 const buyerCash=buyer.finance.cash,sellerCash=seller.finance.cash;
 const result=e.buyPlayer(s,listing.playerId);
 assert.equal(storage.value!==null,true,"el fichaje debe guardarse automáticamente");
 const loaded=e.load(),loadedBuyer=loaded.teams.find(team=>team.id===buyer.id),loadedSeller=loaded.teams.find(team=>team.id===seller.id);
 assert.ok(loadedBuyer.players.some(player=>player.id===listing.playerId));
 assert.ok(loadedSeller.players.some(player=>player.name===result.replaced));
 assert.equal(loadedBuyer.players.length,buyer.players.length);
 assert.equal(loadedSeller.players.length,seller.players.length);
 assert.equal(loadedBuyer.finance.cash,buyerCash-listing.price);
 assert.equal(loadedSeller.finance.cash,sellerCash+listing.price);
 assert.equal(loadedBuyer.finance.transferHistory.at(-1).type,"purchase");
 assert.equal(loadedSeller.finance.transferHistory.at(-1).type,"sale");
 assert.equal(loadedBuyer.finance.transferHistory.at(-1).playerId,listing.playerId);
 assert.equal(loadedSeller.finance.transferHistory.at(-1).playerId,listing.playerId);
 assert.equal(loaded.economy.cash,loadedBuyer.finance.cash);
});
test("el fichaje de agente libre conserva el intercambio y el historial tras guardar y cargar",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),buyer=s.teams.find(team=>team.id===s.userTeamId);
 const sample=buyer.players.find(player=>player.role==="position"&&player.position==="SS");
 const freeAgent={...sample,id:"free-agent-save-load",name:"Agente Libre Test",bornAs:"free-agent",status:"free-agent",freeAgent:true,age:24,overall:sample.overall+5,potential:99,contractYears:0};
 s.freeAgents=[freeAgent];s.economy.cash=100000000;
 const outgoing=buyer.players.find(player=>player.role==="position"&&player.position==="SS"&&buyer.bench.includes(player.id));
 assert.ok(outgoing);
 const count=buyer.players.length,price=e.marketListings(s,1000).find(item=>item.playerId===freeAgent.id).price;
 const result=e.buyPlayer(s,freeAgent.id,outgoing.id);
 assert.equal(result.player,freeAgent.name);
 assert.equal(buyer.players.length,count);
 assert.ok(buyer.players.some(player=>player.id===freeAgent.id));
 assert.ok(s.freeAgents.some(player=>player.id===outgoing.id));
 assert.equal(s.freeAgents.some(player=>player.id===freeAgent.id),false);
 assert.equal(s.economy.cash,100000000-price);
 assert.equal(buyer.finance.transferHistory.at(-1).type,"purchase");
 assert.equal(buyer.finance.transferHistory.at(-1).playerId,freeAgent.id);
 const loaded=e.load(),loadedBuyer=loaded.teams.find(team=>team.id===buyer.id);
 assert.ok(loadedBuyer.players.some(player=>player.id===freeAgent.id));
 assert.ok(loaded.freeAgents.some(player=>player.id===outgoing.id));
 assert.equal(loaded.freeAgents.some(player=>player.id===freeAgent.id),false);
 assert.equal(loadedBuyer.players.length,count);
 assert.equal(loadedBuyer.finance.transferHistory.at(-1).playerId,freeAgent.id);
});
test("mercado manual: oculta prospectos de academia que no son agentes libres reales",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id!==s.userTeamId),prospect={...club.players[0],id:"academy-not-free-test",bornAs:"academy",academyTeamId:club.id,freeAgent:false,status:"academy"};
 const realFreeAgent={...prospect,id:"academy-real-free-test",freeAgent:true,status:"free-agent"};
 s.freeAgents=[prospect,realFreeAgent];
 const listings=e.marketListings(s,1000);
 assert.equal(listings.some(item=>item.playerId===prospect.id),false,"un prospecto reservado de otro club no debe aparecer en el mercado");
 assert.equal(listings.some(item=>item.playerId===realFreeAgent.id),true,"un prospecto liberado formalmente sí puede aparecer");
});
test("mercado manual: excluye IDs ya activos y elimina listados duplicados",()=>{
 const e=engine(),s=e.newState(),active=s.teams[0].players[0],stale={...active,bornAs:"free-agent",freeAgent:true,status:"free-agent"};
 const freeAgent={...active,id:"unique-free-agent-test",bornAs:"free-agent",freeAgent:true,status:"free-agent"};
 s.freeAgents=[stale,{...freeAgent},{...freeAgent}];
 const listings=e.marketListings(s,1000);
 assert.equal(listings.some(item=>item.playerId===active.id),false,"un jugador activo no debe reaparecer como agente libre por una copia obsoleta");
 assert.equal(listings.filter(item=>item.playerId===freeAgent.id).length,1,"un mismo agente libre solo debe generar un listado");
});
test("el mercado rechaza fichajes sin presupuesto y no altera los rosters",()=>{
 const e=engine(),s=e.newState(),listing=e.marketListings(s,1)[0],counts=s.teams.map(t=>t.players.length);
 s.economy.cash=0;assert.throws(()=>e.buyPlayer(s,listing.playerId),/Fondos insuficientes/);
 assert.deepEqual(s.teams.map(t=>t.players.length),counts);
});

test("la Academia genera 2–5 prospectos por franquicia y mejora el potencial medio",()=>{
 const e=engine(),s=e.newState(),user=s.teams.find(t=>t.id===s.userTeamId),original=Math.random;
 try{for(const level of [1,5,10]){s.economy.academyLevel=level;const all=()=>s.teams.flatMap(t=>t.players||[]).concat(s.freeAgents).filter(p=>p.bornAs==="academy"&&p.academyTeamId===user.id),before=new Set(all().map(p=>p.id));Math.random=()=>.99;e.newSeason(s);const fresh=all().filter(p=>!before.has(p.id));assert.equal(fresh.length,level===1?2:level===5?3:5);assert.ok(fresh.every(p=>p.age>=18&&p.age<=23));assert.ok(fresh.every(p=>p.overall>=40&&p.overall<=65&&p.potential>=p.overall&&p.potential<=99));}}
 finally{Math.random=original;}
});
test("la Academia respeta el máximo global de tres prospectos con potencial 90+",()=>{
 const e=engine(),s=e.newState(),original=Math.random; s.economy.academyLevel=10;Math.random=()=>.001;
 try{e.newSeason(s);}finally{Math.random=original;}
 const elite=s.teams.flatMap(t=>t.players).concat(s.freeAgents).filter(p=>p.age>=18&&p.age<=23&&p.potential>=90);
 assert.ok(elite.length<=3);
});
test("las instalaciones funcionan del nivel 1 al 10 y tienen costos configurables",()=>{
 const e=engine(),s=e.newState();s.economy.cash=1e9;assert.equal(s.economy.academyLevel,1);assert.equal(s.economy.trainingLevel,1);
 for(let level=2;level<=10;level++)assert.equal(e.facilityUpgrade(s,"academy").level,level);
 assert.throws(()=>e.facilityUpgrade(s,"academy"),/nivel máximo/);
 assert.ok(s.teams.filter(t=>t.id!==s.userTeamId).every(t=>t.finance.academyLevel>=4&&t.finance.academyLevel<=5&&t.finance.trainingLevel>=4&&t.finance.trainingLevel<=5));
});
test("la academia asciende al mejor prospecto compatible para cubrir un retiro",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 s.economy.academyLevel=2;
 const original=Math.random;Math.random=()=>.99;
 try{
  club.players.forEach(p=>{p.age=25;p.retirementAge=99;});
  e.newSeason(s);
  const candidates=s.freeAgents.filter(p=>p.bornAs==="academy"&&p.academyTeamId===s.userTeamId);
  assert.equal(candidates.length,2);
  const retiring=club.players.find(p=>p.role===candidates[0].role);
  assert.ok(retiring);
  candidates.forEach((p,index)=>{p.role=retiring.role;p.position=retiring.position;p.overall=index===0?25:39;p.potential=p.overall+10;});
  retiring.age=35;retiring.retirementAge=36;
  const best=candidates[1];
  e.newSeason(s);
  assert.ok(club.players.some(p=>p.id===best.id&&p.promotedFromAcademy===true));
  assert.equal(s.freeAgents.some(p=>p.id===best.id),false);
  assert.ok(s.freeAgents.some(p=>p.id===candidates[0].id));
  assert.equal(club.players.length,25);
 }finally{Math.random=original;}
});
test("la academia prioriza la misma posición al reemplazar un retiro",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 s.economy.academyLevel=2;
 const original=Math.random;Math.random=()=>.99;
 try{
  club.players.forEach(p=>{p.age=25;p.retirementAge=99;});
  e.newSeason(s);
  const prospects=s.freeAgents.filter(p=>p.bornAs==="academy"&&p.academyTeamId===s.userTeamId);
  assert.equal(prospects.length,2);
  const retiring=club.players.find(p=>p.role==="position"&&p.position!=="C");
  assert.ok(retiring);
  const exact=prospects[0],other=prospects[1];
  exact.role="position";exact.position=retiring.position;exact.overall=25;exact.potential=65;
  other.role="position";other.position=retiring.position==="1B"?"3B":"1B";other.overall=39;other.potential=99;
  retiring.age=35;retiring.retirementAge=36;
  e.newSeason(s);
  assert.ok(club.players.some(p=>p.id===exact.id&&p.promotedFromAcademy===true),"debe ascender el prospecto de la misma posición");
  assert.ok(s.freeAgents.some(p=>p.id===other.id),"el prospecto de otra posición debe permanecer disponible");
  assert.equal(club.players.length,25);
 }finally{Math.random=original;}
});

test("academia: no asciende prospectos de otra posición y genera reemplazo compatible",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);s.economy.academyLevel=2;
 const original=Math.random;Math.random=()=>.99;
 try{
  club.players.forEach(player=>{player.age=25;player.retirementAge=99;});e.newSeason(s);
  const prospects=s.freeAgents.filter(player=>player.bornAs==="academy"&&player.academyTeamId===club.id);
  const retiring=club.players.find(player=>player.role==="position"&&player.position!=="C");
  assert.ok(retiring);prospects.forEach((player,index)=>{player.role=retiring.role;player.position=retiring.position==="1B"?"3B":"1B";player.overall=35+index;player.potential=90+index;});
  retiring.age=35;retiring.retirementAge=36;e.newSeason(s);
  const replacement=club.players.find(player=>player.bornAs==="regen"&&player.position===retiring.position);
  assert.ok(replacement,"debe generar un reemplazo de la misma posición");
  assert.ok(prospects.every(player=>s.freeAgents.some(item=>item.id===player.id)),"los prospectos de otra posición permanecen en academia");
 }finally{Math.random=original;}
});

test("academia: limita a 12 prospectos por club y archiva los liberados sin afectar otros agentes libres",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),template=club.players.find(player=>player.role==="position");
 club.players.forEach(player=>{player.retirementAge=99;});
 const prospects=Array.from({length:15},(_,index)=>({...template,id:"academy-cap-"+index,name:"Prospecto "+index,bornAs:"academy",status:"academy",academyTeamId:club.id,academySeason:s.season,age:20,overall:45+index,potential:65+index,seasonHistory:[],careerStats:{}}));
 s.freeAgents=prospects.concat([{...template,id:"free-agent-veteran",name:"Agente veterano",bornAs:"veteran",status:"free-agent"}]);
 e.newSeason(s);
 assert.ok(s.freeAgents.filter(player=>player.bornAs==="academy"&&player.academyTeamId===club.id).length<=12);
 assert.ok(s.academyArchive.some(item=>item.reason==="academy-pool-cap"));
 assert.ok(s.freeAgents.some(player=>player.id==="free-agent-veteran"));
});

test("los prospectos que no ascienden envejecen y se desarrollan en la academia",()=>{
 const e=engine(),s=e.newState();s.economy.academyLevel=1;
 const original=Math.random;Math.random=()=>.99;
 try{
  e.newSeason(s);
  const prospect=s.freeAgents.find(p=>p.bornAs==="academy"&&p.academyTeamId===s.userTeamId),age=prospect.age,overall=prospect.overall;
  prospect.potential=100;prospect.developmentRate=1.3;
  e.newSeason(s);
  assert.equal(prospect.age,age+1);
  assert.ok(prospect.overall>=overall);
 }finally{Math.random=original;}
});
test("se puede fichar un prospecto de academia y enviar un suplente al mercado libre",()=>{
 const e=engine(),s=e.newState();s.economy.academyLevel=2;e.newSeason(s);
 const buyer=s.teams.find(t=>t.id===s.userTeamId),prospect=s.freeAgents.find(p=>p.bornAs==="academy"&&p.academyTeamId===buyer.id),before=buyer.players.length,freeBefore=s.freeAgents.length;
 const position=prospect.position;
 const outgoingCandidates=buyer.players.filter(p=>p.role===prospect.role&&p.position===position);
 assert.ok(outgoingCandidates.length,"debe existir un jugador de la misma posición para sustituir");
 s.economy.cash=100000000;
 const result=e.buyPlayer(s,prospect.id);
 assert.equal(buyer.players.length,before);assert.ok(buyer.players.some(p=>p.id===prospect.id));
 const freeReplacement=s.freeAgents.find(p=>p.name===result.replaced);
 assert.ok(freeReplacement);assert.equal(freeReplacement.position,position);
 assert.equal(s.freeAgents.length,freeBefore);
 assert.equal(s.freeAgents.some(p=>p.id===prospect.id),false);
});

test("el mantenimiento del estadio solo se cobra en local y academia/entrenamiento en ambos",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 const home=s.schedule[0].find(g=>g.home===club.id),away=s.schedule[1].find(g=>g.away===club.id);
 const local=e.play(s,home).finance,visitante=e.play(s,away).finance;
 const stadiumUpkeep=18000+(Number(club.stadium?.upgradeLevel)||0)*9000;
 const facilityUpkeep=Math.round((club.finance.academyLevel*7000+club.finance.trainingLevel*6000)*.9);
 assert.equal(local.venue,"local");assert.ok(local.attendance>0);assert.ok(local.gate>0);
 assert.equal(visitante.venue,"visitante");assert.equal(visitante.attendance,0);assert.equal(visitante.gate,0);
 assert.ok(local.sponsorship>0&&visitante.sponsorship>0);
 assert.ok(local.payroll>0&&visitante.payroll>0);
 assert.equal(local.upkeep,stadiumUpkeep+facilityUpkeep);
 assert.equal(visitante.upkeep,facilityUpkeep,"el club visitante no debe pagar el mantenimiento del estadio");
 assert.equal(local.upkeep-visitante.upkeep,stadiumUpkeep);
});
test("la sesión conserva asistencia local y estadísticas de bateo por partido",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.home===club.id);
 assert.ok(g);
 const session=e.startGameSession(s,g);
 assert.ok(Number.isInteger(session.attendance));assert.ok(session.attendance>0);
 assert.equal(Object.keys(session.gameBatting).length,0);
 for(let i=0;i<25&&!Object.keys(session.gameBatting).length;i++)e.advanceGameSession(s);
 const line=Object.values(session.gameBatting)[0];
 assert.ok(line);assert.ok(line.AB+line.BB>0);assert.ok(line.H>=0&&line.HR>=0);
});
test("los 20 equipos usan exactamente los 19 estadios y aforos de referencia",()=>{
 const e=engine(),s=e.newState();
 const expected={
 "club-boaco":["Estadio Ernesto Incer Álvarez",5000],
 "club-boer":["Estadio Nacional Soberanía",15000],
 "club-carazo":["Estadio Pedro Selva",12000],
 "club-caribe-norte":["Estadio Jimmy Webster Palmer",5000],
 "club-caribe-sur":["Estadio Glorias Costeñas",5000],
 "club-chinandega":["Estadio Efraín Tijerino Mazariego",8000],
 "club-chontales":["Estadio Carlos Guerra Colindres",5000],
 "club-dantos":["Estadio Nacional Soberanía",15000],
 "club-esteli":["Estadio Rufo Marín",5000],
 "club-granada":["Estadio Roque Tadeo Zavala",6000],
 "club-jinotega":["Estadio Moisés Palacios Escorcia",5000],
 "club-las-minas":["Estadio Oncelo Martín Jackson",5000],
 "club-leon":["Estadio Héroes y Mártires de Septiembre",8000],
 "club-madriz":["Estadio Santiago",5000],
 "club-masaya":["Estadio Roberto Clemente",6000],
 "club-matagalpa":["Estadio Chale Solís",5000],
 "club-nueva-segovia":["Estadio Glorias del Deporte",5000],
 "club-rio-san-juan":["Estadio Gabriel Aguirre Marín",5000],
 "club-rivas":["Estadio Yamil Ríos Ugarte",6000],
 "club-zelaya-central":["Estadio San Luis",5000]
 };
 assert.equal(s.teams.length,20);
 assert.equal(new Set(s.teams.map(c=>c.id)).size,20);
 assert.equal(new Set(s.teams.map(c=>c.stadiumId)).size,19);
 for(const [id,[name,capacity]] of Object.entries(expected)){
  const club=s.teams.find(c=>c.id===id);
  assert.ok(club,`Falta el equipo ${id}`);
  assert.equal(club.stadium.name,name);
  assert.equal(club.stadium.capacity,capacity);
  assert.ok(club.stadium.capacity>=5000);
 }
 const boer=s.teams.find(c=>c.id==="club-boer"),dantos=s.teams.find(c=>c.id==="club-dantos");
 assert.equal(boer.stadiumId,dantos.stadiumId);
 assert.strictEqual(boer.stadium,dantos.stadium);
 assert.equal(new Set(s.teams.map(c=>c.stadium.name)).size,19);
});
test("la ampliación conserva el aforo base y sincroniza las finanzas del estadio compartido",()=>{
 const e=engine(),s=e.newState(),boer=s.teams.find(c=>c.id==="club-boer"),dantos=s.teams.find(c=>c.id==="club-dantos");
 s.userTeamId=boer.id;
 const upgrade=e.facilityUpgrade(s,"stadium");
 assert.equal(upgrade.capacity,16000);
 assert.equal(boer.stadium.capacity,16000);
 assert.equal(dantos.stadium.capacity,16000);
 assert.strictEqual(boer.stadium,dantos.stadium);
 for(const club of [boer,dantos]){
  assert.equal(club.finance.stadiumLevel,1);
  assert.equal(club.finance.capacity,16000);
 }
 assert.equal(boer.finance.cash,1300000);
 assert.equal(dantos.finance.cash,2500000);
});
test("las partidas guardadas antiguas migran los estadios sin perder el nivel de ampliación",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState();
 s.userTeamId="club-boer";s.economy.stadiumLevel=2;
 s.teams.forEach(c=>{delete c.stadiumId;c.stadium={name:"Estadio antiguo",capacity:5000};});
 e.save(s);
 const loaded=e.load(),boer=loaded.teams.find(c=>c.id==="club-boer"),dantos=loaded.teams.find(c=>c.id==="club-dantos");
 assert.equal(boer.stadium.name,"Estadio Nacional Soberanía");
 assert.equal(boer.stadium.capacity,17000);
 assert.strictEqual(boer.stadium,dantos.stadium);
 assert.equal(loaded.teams.find(c=>c.id==="club-carazo").stadium.capacity,12000);
});
test("la sesión muestra la asistencia del estadio anfitrión aunque el usuario sea visitante",()=>{
 const e=engine(),s=e.newState();s.userTeamId=s.schedule[0][0].away;const club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.away===club.id);
 assert.ok(g);
 const session=e.startGameSession(s,g),home=s.teams.find(t=>t.id===g.home);
 assert.ok(Number.isInteger(session.attendance));assert.ok(session.attendance>0);
 assert.ok(session.attendance<=home.stadium.capacity);
});
test("el partido administrado avanza un lanzamiento y registra un boleto tras cuatro bolas",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.home===club.id);
 const session=e.startGameSession(s,g),away=s.teams.find(t=>t.id===session.awayId),home=s.teams.find(t=>t.id===session.homeId);
 const batterId=away.lineup[away.battingCursor||0],pitcherId=session.pitchingState[home.id].pitcherId;
 session.pendingAtBat={batterId,pitcherId,outcome:"BB",pitches:["BALL","BALL","BALL","BALL"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.lastPitchEvent.type,"BALL");
 assert.equal(session.lastPitchEvent.balls,1);
 assert.equal(session.lastPitchEvent.strikes,0);
 assert.equal(session.lastPitchEvent.batterId,batterId);
 assert.equal(session.lastPitchEvent.pitcherId,pitcherId);
 assert.equal(session.gameBatting[batterId],undefined);
 assert.equal(session.pitchingState[home.id].pitchesByPitcher[pitcherId],1);
 assert.equal(session.pitchingState[home.id].ballsByPitcher[pitcherId],1);
 e.advanceGameSession(s,{pitchByPitch:true});e.advanceGameSession(s,{pitchByPitch:true});e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.lastPlay.outcome,"BB");
 assert.equal(session.gameBatting[batterId].BB,1);
 assert.equal(session.gamePitching[pitcherId].BB,1);
 assert.equal(session.pitchingState[home.id].pitchesByPitcher[pitcherId],4);
 assert.equal(session.pitchingState[home.id].ballsByPitcher[pitcherId],4);
 assert.equal(session.pendingAtBat,null);
});
test("dos fouls con dos strikes no producen el tercer strike",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.home===club.id);
 const session=e.startGameSession(s,g),away=s.teams.find(t=>t.id===session.awayId),home=s.teams.find(t=>t.id===session.homeId);
 const batterId=away.lineup[away.battingCursor||0],pitcherId=session.pitchingState[home.id].pitcherId;
 session.pendingAtBat={batterId,pitcherId,outcome:"1B",pitches:["STRIKE","STRIKE","FOUL","IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(s,{pitchByPitch:true});e.advanceGameSession(s,{pitchByPitch:true});e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.lastPitchEvent.strikes,2);
 assert.equal(session.lastPlay,null);
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.lastPlay.outcome,"1B");
 assert.equal(session.gameBatting[batterId].H,1);
 assert.equal(session.gamePitching[pitcherId].HA,1);
});
test("Gamecast: registra ponches y outs del lanzador en la línea individual del partido",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.home===club.id);
 const session=e.startGameSession(s,g),away=s.teams.find(t=>t.id===session.awayId),home=s.teams.find(t=>t.id===session.homeId);
 const batterId=away.lineup[away.battingCursor||0],pitcherId=session.pitchingState[home.id].pitcherId;
 session.pendingAtBat={batterId,pitcherId,outcome:"SO",pitches:["STRIKE","STRIKE","STRIKE"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 for(let i=0;i<3;i++)e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.lastPlay.outcome,"SO");
 assert.equal(session.gameBatting[batterId].SO,1);
 assert.equal(session.gamePitching[pitcherId].K,1);
 assert.equal(session.gamePitching[pitcherId].IPouts,1);
});

test("Gamecast: una carrera de corredor heredado se carga al lanzador que permitió su llegada",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.home===club.id);
 const session=e.startGameSession(s,g),home=s.teams.find(t=>t.id===session.homeId),away=s.teams.find(t=>t.id===session.awayId);
 const previousPitcher=home.rotation[1],currentPitcher=home.rotation[0],runner=away.players.find(p=>p.id===away.lineup[0]),batterId=away.lineup[1];
 const ps=session.pitchingState[home.id];ps.pitcherId=currentPitcher;ps.runnerPitcherIds={[runner.id]:previousPitcher};
 session.half="T";session.halfState={outs:0,bases:[null,null,runner],unearnedRunners:[]};
 session.pendingAtBat={batterId,pitcherId:currentPitcher,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(home.playerStats[previousPitcher].ER,1);
 assert.equal(home.playerStats[currentPitcher].ER||0,0);
 assert.equal(session.gamePitching[previousPitcher].ER,1);
 assert.equal(session.gamePitching[currentPitcher].ER||0,0);
 assert.equal(session.lastPlay.pitcherRunCredits[0].pitcherId,previousPitcher);
 assert.equal(session.lastPlay.pitcherRunCredits[0].ER,1);
});

test("Gamecast: los relevos y sustituciones manuales sobreviven guardar y recargar",()=>{
 for(const kind of ["pitcher","batter","defender"]){
  let saved=null;
  const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
  const e=engine(storage),s=e.newState();
  const game=s.schedule[0][0];
  assert.ok(game,kind+" debe tener un partido disponible");
  s.userTeamId=kind==="batter"?game.away:game.home;
  let outgoingPlayerId=null;
  const session=e.startGameSession(s,game);
  const club=s.teams.find(team=>team.id===s.userTeamId);
  if(kind==="pitcher"){
   const incoming=club.bullpen.find(id=>e.playerAvailable(club.players.find(player=>player.id===id)));
   assert.ok(incoming);
   const batter=s.teams.find(team=>team.id===session.awayId).lineup[0];
   session.pendingAtBat={batterId:batter,pitcherId:session.pitchingState[club.id].pitcherId,outcome:null,pitches:["BALL"],pitchIndex:1,balls:1,strikes:0,pitchCount:1};
   e.changeGamePitcher(s,club.id,incoming);
   assert.equal(session.pendingAtBat.pitcherId,incoming);
  }else if(kind==="batter"){
   const outgoing=club.lineup[0],incoming=club.bench[0],defense=s.teams.find(team=>team.id===session.homeId);
   outgoingPlayerId=outgoing;
   const pitcherId=session.pitchingState[defense.id].pitcherId;
   session.pendingAtBat={batterId:outgoing,pitcherId,outcome:null,pitches:["BALL"],pitchIndex:1,balls:1,strikes:0,pitchCount:1};
   e.changeGameBatter(s,club.id,incoming);
   assert.equal(session.pendingAtBat.batterId,incoming);
  }else{
   const position="LF",outgoing=club.fielding[position],incoming=club.bench[0],slot=club.lineup.indexOf(outgoing);
   outgoingPlayerId=outgoing;
   assert.ok(incoming);assert.ok(slot>=0);
   e.changeGameDefender(s,club.id,position,incoming);
   assert.equal(club.fielding[position],incoming);
  }
  e.save(s);
  const loaded=e.load(),resumed=loaded.gameSession,loadedClub=loaded.teams.find(team=>team.id===club.id);
  assert.ok(resumed,kind+" debe restaurar la sesión activa");
  if(kind==="pitcher"){
   const pitcherId=resumed.pendingAtBat.pitcherId;
   assert.equal(resumed.pitchingState[loadedClub.id].pitcherId,pitcherId);
   assert.ok(resumed.pitchingState[loadedClub.id].used.includes(pitcherId));
   assert.ok(loadedClub.players.some(player=>player.id===pitcherId));
  }else if(kind==="batter"){
   const batterId=resumed.pendingAtBat.batterId;
   assert.equal(loadedClub.lineup[0],batterId);
   assert.ok(!loadedClub.bench.includes(batterId));
   assert.ok(loadedClub.removedPlayers.includes(outgoingPlayerId));
  }else{
   assert.equal(loadedClub.fielding.LF,club.fielding.LF);
   assert.equal(loadedClub.lineup[club.lineup.indexOf(club.fielding.LF)],club.fielding.LF);
   assert.ok(!loadedClub.bench.includes(club.fielding.LF));
   assert.ok(loadedClub.removedPlayers.includes(outgoingPlayerId));
  }
 }
});

test("Gamecast: las líneas de pitcheo y las carreras heredadas sobreviven guardar y reanudar",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),g=s.schedule[0].find(x=>x.home===club.id);
 const session=e.startGameSession(s,g),home=s.teams.find(t=>t.id===session.homeId),away=s.teams.find(t=>t.id===session.awayId);
 const previousPitcher=home.rotation[1],currentPitcher=home.rotation[0],runner=away.players.find(p=>p.id===away.lineup[0]),batterId=away.lineup[1];
 const ps=session.pitchingState[home.id];ps.pitcherId=currentPitcher;ps.runnerPitcherIds={[runner.id]:previousPitcher};
 session.half="T";session.halfState={outs:0,bases:[null,null,runner],unearnedRunners:[]};
 session.pendingAtBat={batterId,pitcherId:currentPitcher,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.gamePitching[previousPitcher].ER,1);
 assert.equal(session.gamePitching[currentPitcher].inheritedRunsAllowed,1);
 assert.equal(session.pitchingState[home.id].gamePitching[previousPitcher].ER,1);
 assert.equal(session.pitchingState[home.id].gamePitching[currentPitcher].inheritedRunsAllowed,1);
 e.save(s);
 const loaded=e.load(),resumed=loaded.gameSession,loadedHome=loaded.teams.find(t=>t.id===home.id);
 assert.ok(resumed);
 assert.equal(resumed.gamePitching[previousPitcher].ER,1);
 assert.equal(resumed.gamePitching[currentPitcher].inheritedRunsAllowed,1);
 assert.equal(resumed.gamePitching[currentPitcher].ER||0,0);
 assert.equal(resumed.pitchingState[loadedHome.id].gamePitching[previousPitcher].ER,1);
 assert.equal(resumed.pitchingState[loadedHome.id].gamePitching[currentPitcher].inheritedRunsAllowed,1);
});


test("la política de precios limita las entradas y afecta la asistencia",()=>{
 const e=engine(),base=e.newState(),club=base.teams.find(t=>t.id===base.userTeamId),game=base.schedule[0].find(g=>g.home===club.id);
 const cheap=JSON.parse(JSON.stringify(base)),expensive=JSON.parse(JSON.stringify(base));
 assert.equal(e.setTicketPrice(cheap,60),60);assert.equal(e.setTicketPrice(expensive,250),250);
 const low=e.play(cheap,game).finance,high=e.play(expensive,game).finance;
 assert.ok(low.attendance>high.attendance);assert.ok(low.gate>0&&high.gate>0);
 assert.throws(()=>e.setTicketPrice(base,20),/entre C\$ 60 y C\$ 250/);
});
test("los contratos controlan salario anual y duración y se renuevan al expirar",()=>{
 const e=engine(),s=e.newState(),player=s.teams.find(t=>t.id===s.userTeamId).players[0];
 const previousSalary=player.salary,previousYears=player.contractYears;
 const result=e.offerContract(s,player.id,120000,3);
 assert.equal(result.salary,120000);assert.equal(player.contractYears,3);
 const history=s.economy.contractHistory;
 assert.equal(history.length,1);assert.equal(history[0].type,"manual");assert.equal(history[0].playerId,player.id);
 assert.equal(history[0].newSalary,120000);assert.equal(history[0].years,3);assert.equal(history[0].previousSalary,previousSalary);assert.equal(history[0].previousYears,previousYears);
 assert.throws(()=>e.offerContract(s,player.id,1,3),/salario debe estar/);
 assert.equal(history.length,1,"una oferta rechazada no debe registrarse");
 assert.throws(()=>e.offerContract(s,player.id,120000,6),/debe durar/);
 player.age=20;player.retirementAge=39;
 player.contractYears=1;const salary=player.salary;e.newSeason(s);
 assert.equal(player.contractYears,2);assert.ok(player.salary>=salary);
 assert.equal(s.economy.contractHistory.at(-1).type,"automatic");assert.equal(s.economy.contractHistory.at(-1).playerId,player.id);assert.equal(s.economy.contractHistory.at(-1).previousSalary,salary);
});
test("el balance anual archiva 152 partidos, ingresos desglosados y gastos",()=>{
 const e=engine(),s=e.newState();simulateFullSeason(e,s);
 const report=s.economy.financialHistory.at(-1);
 assert.ok(report);assert.equal(report.season,s.season);assert.equal(report.homeGames,76);assert.equal(report.awayGames,76);
 assert.equal(report.revenue,report.gate+report.merchandise+report.sponsorship);
 assert.equal(report.profit,report.revenue-report.payroll-report.upkeep);
 assert.ok(report.sponsorship>0);assert.ok(report.merchandise>0);assert.ok(report.payroll>0);
 assert.equal(s.economy.currentSeason,null);
});
test("la economía y los contratos sobreviven tres temporadas completas en los veinte clubes",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId),player=club.players[0];
 e.offerContract(s,player.id,130000,4);
 const starting=s.economy.cash;
 simulateFullSeasonWithSeed(e,s,123456789);const first=s.economy.financialHistory.at(-1);
 e.newSeason(s);simulateFullSeasonWithSeed(e,s,223456789);const second=s.economy.financialHistory.at(-1);
 e.newSeason(s);simulateFullSeasonWithSeed(e,s,323456789);const third=s.economy.financialHistory.at(-1);
 assert.equal(s.economy.financialHistory.length,3);
 assert.equal(first.homeGames+first.awayGames,152);assert.equal(second.homeGames+second.awayGames,152);assert.equal(third.homeGames+third.awayGames,152);
 assert.ok(Number.isFinite(s.economy.cash));assert.ok(s.economy.cash>0);assert.ok(s.economy.cash!==starting);
 assert.ok(player.contractYears<=4&&player.contractYears>=1);
 assert.equal(s.teams.length,20);
 s.teams.forEach(team=>{
  const finance=team.finance,history=finance.financialHistory;
  assert.equal(history.length,3,team.name+" debe archivar las tres temporadas");
  history.forEach((report,index)=>{
   assert.equal(report.homeGames,76,team.name+" temporada "+(index+1)+" debe registrar 76 localías");
   assert.equal(report.awayGames,76,team.name+" temporada "+(index+1)+" debe registrar 76 visitas");
   assert.equal(report.revenue,report.gate+report.merchandise+report.sponsorship,team.name+" debe cuadrar ingresos");
   assert.equal(report.profit,report.revenue-report.payroll-report.upkeep,team.name+" debe cuadrar gastos");
   const averageAttendance=report.attendanceTotal/report.homeGames,capacity=Number(team.stadium?.capacity)||5000,occupancy=averageAttendance/capacity;
   assert.ok(averageAttendance>0,team.name+" debe atraer público en sus partidos locales");
   assert.ok(occupancy>=.15,team.name+" debe superar el 15% de ocupación media durante la temporada");
   assert.ok(averageAttendance<=capacity,team.name+" no puede superar el aforo medio del estadio");
  });
  assert.ok(Number.isFinite(finance.cash),team.name+" debe conservar saldo numérico");
  assert.ok(finance.cash>=0,team.name+" no debe terminar insolvente después de tres temporadas");
  assert.ok(Number.isFinite(finance.lifetimeRevenue)&&Number.isFinite(finance.lifetimeExpenses),team.name+" debe conservar acumulados válidos");
 });
});


test("matriz económica: precios, instalaciones al máximo y nómina exigente",()=>{
 const e=engine(),base=e.newState();
 const scenarios=[
  {name:"precio bajo",price:60,stadium:0,academy:0,training:0,salaryFactor:1},
  {name:"precio estándar",price:120,stadium:0,academy:0,training:0,salaryFactor:1},
  {name:"precio alto",price:250,stadium:0,academy:0,training:0,salaryFactor:1},
  {name:"organización desarrollada",price:120,stadium:5,academy:5,training:5,salaryFactor:1},
  {name:"nómina exigente",price:120,stadium:0,academy:0,training:0,salaryFactor:1.6}
 ];
 const reports={};
 scenarios.forEach(config=>{
  const s=JSON.parse(JSON.stringify(base)),club=s.teams.find(t=>t.id===s.userTeamId);
  e.setTicketPrice(s,config.price);
  Object.assign(s.economy,{stadiumLevel:config.stadium,academyLevel:config.academy,trainingLevel:config.training,capacity:3000+config.stadium*1200});
  club.players.forEach(p=>{p.salary=Math.round(p.salary*config.salaryFactor);});
  simulateFullSeasonWithSeed(e,s,123456789);
  const report=s.economy.financialHistory.at(-1);
  assert.equal(report.homeGames,76,config.name+" debe contabilizar 76 juegos locales");
  assert.equal(report.awayGames,76,config.name+" debe contabilizar 76 juegos visitantes");
  assert.equal(report.revenue,report.gate+report.merchandise+report.sponsorship,config.name+" debe cuadrar ingresos");
  assert.equal(report.profit,report.revenue-report.payroll-report.upkeep,config.name+" debe cuadrar gastos");
  assert.ok(Number.isFinite(s.economy.cash),config.name+" debe mantener saldo numérico");
  reports[config.name]={...report,capacity:s.economy.capacity};
 });
 assert.ok(reports["precio bajo"].gate>0);
 assert.ok(reports["precio estándar"].gate>0);
 assert.ok(reports["precio alto"].gate>0);
 assert.ok(reports["organización desarrollada"].upkeep>reports["precio estándar"].upkeep);
 assert.ok(reports["organización desarrollada"].payroll===reports["precio estándar"].payroll);
 assert.ok(reports["nómina exigente"].payroll>reports["precio estándar"].payroll);
 assert.ok(reports["nómina exigente"].profit<reports["precio estándar"].profit);
 assert.ok(reports["organización desarrollada"].sponsorship>reports["precio estándar"].sponsorship);
 assert.ok(reports["organización desarrollada"].capacity>reports["precio estándar"].capacity);
 assert.equal(reports["organización desarrollada"].homeGames,76);
});

test("formatea importes en córdobas nicaragüenses",()=>{
 assert.equal(engine().formatCordobas(2500000),"C$ 2,500,000");
 assert.equal(engine().formatCordobas(120),"C$ 120");
 assert.equal(engine().formatCordobas(85000),"C$ 85,000");
 assert.equal(engine().formatCordobas(-1500),"C$ -1,500");
});

test("apelación por base omitida: rechaza eventos sin omisión verificada",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"r1",expectedBases:[2,3],basesTouched:[],missedBases:[]}]};
 assert.equal(JSON.stringify(e.validateBaseAppeal(play,"r1",2,1)),JSON.stringify({valid:false,reason:"base_not_verified_missed",thirdOut:false}));
});
test("apelación por base omitida: solo valida una base requerida y realmente omitida",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"r1",expectedBases:[2,3],basesTouched:[3],missedBases:[2]}]};
 assert.equal(JSON.stringify(e.validateBaseAppeal(play,"r1",2,1)),JSON.stringify({valid:true,reason:null,thirdOut:false,runnerId:"r1",base:2}));
 assert.equal(JSON.stringify(e.validateBaseAppeal(play,"r1",2,2)),JSON.stringify({valid:true,reason:null,thirdOut:true,runnerId:"r1",base:2}));
 assert.equal(e.validateBaseAppeal(play,"r1",3,1).reason,"base_was_touched");
 assert.equal(e.validateBaseAppeal(play,"unknown",2,1).reason,"runner_not_in_play");
});
test("apelación por base omitida: valida entradas y outs sin modificar la jugada",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"r1",expectedBases:[2],basesTouched:[],missedBases:[2]}]};
 const before=JSON.stringify(play);
 assert.equal(e.validateBaseAppeal(play,"r1",0,0).reason,"invalid_base");
 assert.equal(e.validateBaseAppeal(play,"r1",2,3).reason,"invalid_out_count");
 assert.equal(JSON.stringify(play),before);
});


test("apelación defensiva: exige evidencia ordenada de control y toque por el mismo defensor",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"r1",expectedBases:[2,3],basesTouched:[3],missedBases:[2]}]};
 const action={type:"touch_missed_base",runnerId:"r1",ballControl:{fielderId:"f1",sequence:4},baseTouch:{fielderId:"f1",base:2,sequence:5}};
 assert.equal(JSON.stringify(e.validateBaseAppealAction(play,action,["f1","f2"],1)),JSON.stringify({valid:true,reason:null,thirdOut:false,runnerId:"r1",base:2,fielderId:"f1",controlSequence:4,touchSequence:5}));
 assert.equal(e.validateBaseAppealAction(play,action,["other"]).reason,"fielder_not_on_defense");
 assert.equal(e.validateBaseAppealAction(play,{...action,ballControl:{...action.ballControl,sequence:6}},["f1"],1).reason,"ball_controlled_after_base_touch");
 assert.equal(e.validateBaseAppealAction(play,{...action,baseTouch:{...action.baseTouch,fielderId:"f2"}},["f1","f2"],1).reason,"different_fielders");
 assert.equal(e.validateBaseAppealAction(play,{...action,baseTouch:{...action.baseTouch,sequence:-1}},["f1"],1).reason,"invalid_action_sequence");
 assert.equal(e.validateBaseAppealAction(play,{...action,baseTouch:null},["f1"],1).reason,"missing_action_evidence");
 assert.equal(e.validateBaseAppealAction(play,{...action,type:"ordinary_putout"},["f1"],1).reason,"invalid_appeal_action_type");
});
test("apelación defensiva: no acepta base tocada ni base que no fue omitida",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"r1",expectedBases:[2,3],basesTouched:[3],missedBases:[2]}]};
 const action={type:"touch_missed_base",runnerId:"r1",ballControl:{fielderId:"f1",sequence:4},baseTouch:{fielderId:"f1",base:3,sequence:5}};
 assert.equal(e.validateBaseAppealAction(play,action,["f1"],1).reason,"base_was_touched");
 assert.equal(e.validateBaseAppealAction(play,{...action,baseTouch:{...action.baseTouch,base:1}},["f1"],1).reason,"base_not_required");
 assert.equal(e.validateBaseAppealAction(null,action,["f1"],1).reason,"runner_not_in_play");
});
test("apelación defensiva: conserva la jugada y reconoce el tercer out sin aplicarlo",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"r1",expectedBases:[2],basesTouched:[],missedBases:[2]}]};
 const action={type:"touch_missed_base",runnerId:"r1",ballControl:{fielderId:"f1",sequence:4},baseTouch:{fielderId:"f1",base:2,sequence:5}};
 const before=JSON.stringify({play,action});
 const result=e.validateBaseAppealAction(play,action,["f1"],2);
 assert.equal(result.valid,true);
 assert.equal(result.thirdOut,true);
 assert.equal(JSON.stringify({play,action}),before);
});

test("apelaciones: lista solo las bases omitidas verificadas y elegibles",()=>{
 const e=engine(),play={runnerPathEvents:[
  {runnerId:"r1",expectedBases:[2,3],basesTouched:[3],missedBases:[2]},
  {runnerId:"r2",expectedBases:[2],basesTouched:[2],missedBases:[2]},
  {runnerId:"r3",expectedBases:[2],basesTouched:[],missedBases:[2]}
 ]};
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),JSON.stringify([
  {runnerId:"r1",base:2,thirdOut:false},
  {runnerId:"r3",base:2,thirdOut:false}
 ]));
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,2)),JSON.stringify([
  {runnerId:"r1",base:2,thirdOut:true},
  {runnerId:"r3",base:2,thirdOut:true}
 ]));
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,3)),"[]");
});
test("apelaciones: no expone candidatos con rutas incompletas o bases tocadas",()=>{
 const e=engine(),play={runnerPathEvents:[
  {runnerId:"r1",expectedBases:[2],basesTouched:[2],missedBases:[2]},
  {runnerId:"r2",expectedBases:[2],missedBases:[2]},
  {runnerId:"r3",expectedBases:[2],basesTouched:[],missedBases:[3]}
 ]};
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,0)),"[]");
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),"[]");
});

test("apelaciones: rechaza rutas con datos duplicados, bases ajenas o contradicciones",()=>{
 const e=engine();
 const malformed=[
  {runnerId:"r1",expectedBases:[2,2],basesTouched:[],missedBases:[2]},
  {runnerId:"r2",expectedBases:[2],basesTouched:[3],missedBases:[2]},
  {runnerId:"r3",expectedBases:[2],basesTouched:[2],missedBases:[2]},
  {runnerId:"r4",expectedBases:[2],basesTouched:[],missedBases:[5]}
 ];
 malformed.forEach(path=>{
  const play={runnerPathEvents:[path]};
  assert.equal(e.validateBaseAppeal(play,path.runnerId,2,1).valid,false);
  assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),"[]");
 });
});
test("apelaciones: rechaza IDs de corredor con más de una ruta ambigua",()=>{
 const e=engine(),play={runnerPathEvents:[
  {runnerId:"r1",expectedBases:[2],basesTouched:[],missedBases:[2]},
  {runnerId:"r1",expectedBases:[3],basesTouched:[],missedBases:[3]}
 ]};
 assert.equal(e.validateBaseAppeal(play,"r1",2,1).reason,"ambiguous_runner_path");
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),"[]");
});


test("las acciones defensivas se registran aunque las estadísticas estén desactivadas",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;state.trackStats=false;e.startGameSession(state,g);
 const session=state.gameSession,offense=state.teams.find(t=>t.id===g.away),defense=state.teams.find(t=>t.id===g.home);
 const batter=offense.players.find(p=>p.id===offense.lineup[0]),pitcher=defense.players.find(p=>p.id===session.pitchingState[g.home].pitcherId);
 const fielders=Object.values(defense.fielding||{}).map(id=>defense.players.find(p=>p.id===id)).filter(Boolean);
 const quality=[...fielders,pitcher].reduce((n,p)=>n+(p.attributes?.defense||60),0)/Math.max(1,[...fielders,pitcher].length);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const contact=batter.attributes.contact||60,power=batter.attributes.power||60,control=pitcher.attributes.control||60,velocity=pitcher.attributes.velocity||60,movement=pitcher.attributes.movement||60;
 const walk=clamp(.075+(65-control)*.0007,.035,.12),strike=clamp(.19+(velocity-65)*.001+(movement-65)*.0007-(contact-65)*.0008,.12,.31);
 const homer=clamp(.025+(power-65)*.0012-(movement-65)*.00025,.012,.065),triple=clamp(.012+((batter.attributes.speed||60)-65)*.00035,.004,.03),double=clamp(.065+(power-65)*.00065,.035,.11),single=clamp(.17+(contact-65)*.001,.12,.23);
 const edge=clamp((offense.strength-defense.strength)*.0004,-.012,.012),singleEnd=walk+strike+homer+triple+double+single+edge;
 const errorChance=clamp(.012+(65-quality)*.00035,.004,.035),x=singleEnd+errorChance/2;
 const expectedFielder=fielders[Math.floor(x*fielders.length)]?.id,original=Math.random;Math.random=()=>x;
 try{e.advanceGameSession(state);}finally{Math.random=original;}
 const action=session.lastPlay.defensiveActionEvents.find(item=>item.type==="fielding_error");
 assert.ok(action);
 assert.equal(action.fielderId,expectedFielder);
 assert.equal(action.sequence,1);
 assert.equal(session.lastPlay.fieldingEvents.length,0);
 assert.equal(defense.playerStats[expectedFielder].E,0);
});

test("el simulador clasifica las pelotas de los outs como elevadas o rodadas",()=>{
 const e=engine(),state=e.newState(),g=state.schedule[0].find(x=>x.home===state.userTeamId||x.away===state.userTeamId);
 state.userTeamId=g.home;e.startGameSession(state,g);
 const session=state.gameSession;let found=false;
 for(let i=0;i<180&&!session.result;i++){
  e.advanceGameSession(state);
  const play=session.lastPlay;
  if(!play)continue;
  if(play.outcome==="OUT"&&(play.battedBall==="fly"||play.battedBall==="ground")){
   assert.ok(play.battedBall==="fly"||play.battedBall==="ground");
   if(play.battedBall==="fly"){
    const caught=play.defensiveActionEvents.find(event=>event.type==="fly_ball_caught");
    assert.ok(caught&&caught.fielderId&&caught.position);
    assert.equal(Number.isInteger(caught.sequence),true);
    assert.ok(play.fieldingEvents.some(event=>event.fielderId===caught.fielderId&&event.position===caught.position&&event.cause==="putout"));
   }else{
    assert.equal(play.defensiveActionEvents.some(event=>event.type==="fly_ball_caught"),false);
    const fielded=play.defensiveActionEvents.find(event=>event.type==="ground_ball_fielded");
    assert.ok(fielded&&fielded.fielderId&&fielded.position);
    assert.equal(Number.isInteger(fielded.sequence),true);
    assert.equal(fielded.batterId,play.batterId);
    const batterOut=play.outEvents.find(event=>event.isBatter);
    assert.ok(batterOut);
    assert.equal(fielded.outNumber,batterOut.outNumber);
    assert.ok(play.outEvents.every(event=>Number.isInteger(event.outNumber)&&event.outNumber>=1&&event.outNumber<=3));
    assert.equal(new Set(play.outEvents.map(event=>event.outNumber)).size,play.outEvents.length);
    const doublePlayOut=play.outEvents.find(event=>event.cause==="double_play");
    if(doublePlayOut){
     assert.deepEqual(JSON.parse(JSON.stringify(fielded.additionalOut)),{runnerId:doublePlayOut.runnerId,outNumber:doublePlayOut.outNumber});
    }else{
     assert.equal(Object.hasOwn(fielded,"additionalOut"),false);
    }
    const expectedCredit=doublePlayOut||fielded.position!=="1B"?"assist":"putout";
    assert.ok(play.fieldingEvents.some(event=>event.fielderId===fielded.fielderId&&event.position===fielded.position&&event.cause===expectedCredit));
   }
   found=true;break;
  }
  assert.equal(play.battedBall,null);
 }
 assert.ok(found,"la simulación debe producir al menos un out bateado");
});

test("apelaciones: descarta colecciones de recorridos malformadas sin lanzar errores",()=>{
 const e=engine();
 for(const play of [null,{}, {runnerPathEvents:null}, {runnerPathEvents:{}}, {runnerPathEvents:"ruta"}, {runnerPathEvents:[null,undefined,4,"ruta"]}]){
  assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),"[]");
 }
});

test("apelaciones: créditos de fildeo y tag-up no prueban una base omitida",()=>{
 const e=engine();
 const play={
  runnerPathEvents:[{runnerId:"r1",fromBase:1,expectedBases:[2],basesTouched:[],missedBases:[]}],
  fieldingEvents:[{fielderId:"f1",cause:"putout",outNumber:1},{fielderId:"f2",cause:"assist",outNumber:1},{fielderId:"f3",cause:"error"}],
  tagUpEvents:[{runnerId:"r1",base:1,retouched:true,advancedTo:2}]
 };
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,0)),"[]");
 assert.equal(e.validateBaseAppeal(play,"r1",2,0).reason,"base_not_verified_missed");
});

test("calendario: Bóer y Dantos nunca juegan de local el mismo día y mantienen 76 juegos en casa",()=>{
 const s=engine().newState(),boer="club-boer",dantos="club-dantos";
 let boerHome=0,dantosHome=0;
 assert.equal(s.schedule.length,152);
 s.schedule.forEach((date,index)=>{
  const b=date.find(g=>g.home===boer||g.away===boer),d=date.find(g=>g.home===dantos||g.away===dantos);
  assert.ok(b&&d,"ambos clubes deben jugar en la fecha "+(index+1));
  if(b.home===boer)boerHome++;
  if(d.home===dantos)dantosHome++;
  assert.equal(b.home===boer&&d.home===dantos,false,"Bóer y Dantos coinciden como locales en fecha "+(index+1));
 });
 assert.equal(boerHome,76);assert.equal(dantosHome,76);
});
test("economía: los veinte clubes tienen presupuestos independientes y reciben premios deportivos una sola vez",()=>{
 const e=engine(),s=e.newState();
 assert.equal(s.teams.length,20);
 assert.ok(s.teams.every(t=>t.finance&&t.finance.cash===2500000));
 s.teams.forEach((t,i)=>{t.wins=20-i;t.losses=56+i;});
 s.championsHistory.push({season:s.season,championId:s.teams[0].id,runnerUpId:s.teams[1].id});
 const before=s.teams.map(t=>t.finance.cash);
 e.newSeason(s);
 assert.ok(s.teams[0].finance.cash>before[0]);
 assert.ok(s.teams[1].finance.cash>before[1]);
 assert.ok(s.teams.every(t=>t.finance.lastAwardedSeason===s.season-1));
 const after=s.teams.map(t=>t.finance.cash);
 assert.equal(s.teams[0].finance.lastAwardedSeason,s.season-1);
 assert.deepEqual(s.teams.map(t=>t.finance.cash),after);
});
test("economía: el estadio compartido Bóer/Dantos conserva una sola ampliación y nunca supera 50,000",()=>{
 const e=engine(),s=e.newState(),b=s.teams.find(t=>t.id==="club-boer"),d=s.teams.find(t=>t.id==="club-dantos");
 assert.equal(b.stadium,d.stadium);
 b.finance.cash=100000000;d.finance.cash=100000000;
 b.stadium.upgradeLevel=34;b.stadium.capacity=49000;
 b.finance.stadiumLevel=34;d.finance.stadiumLevel=34;
 b.stadium.lastUpgradeSeason=null;
 e.newSeason(s);
 assert.equal(b.stadium,d.stadium);
 assert.ok(b.stadium.capacity<=50000);
});

test("migración: conserva ampliaciones de estadios de todas las franquicias y el recinto compartido",()=>{
 let saved=null;const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState(),boer=s.teams.find(t=>t.id==="club-boer"),dantos=s.teams.find(t=>t.id==="club-dantos"),leon=s.teams.find(t=>t.id==="club-leon");
 boer.stadium.upgradeLevel=4;boer.stadium.capacity=19000;boer.stadium.lastUpgradeSeason=s.season;
 leon.stadium.upgradeLevel=2;leon.stadium.capacity=10000;leon.stadium.lastUpgradeSeason=s.season;
 boer.finance.stadiumLevel=4;dantos.finance.stadiumLevel=4;leon.finance.stadiumLevel=2;
 e.save(s);const loaded=e.load();
 const loadedBoer=loaded.teams.find(t=>t.id==="club-boer"),loadedDantos=loaded.teams.find(t=>t.id==="club-dantos"),loadedLeon=loaded.teams.find(t=>t.id==="club-leon");
 assert.equal(loadedBoer.stadium,loadedDantos.stadium);
 assert.equal(loadedBoer.stadium.capacity,19000);
 assert.equal(loadedLeon.stadium.capacity,10000);
 assert.equal(loaded.economy,loaded.teams.find(t=>t.id===loaded.userTeamId).finance);
});

test("la IA no invierte automáticamente en el estadio del club controlado por el usuario",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 club.finance.cash=100000000;const capacity=club.stadium.capacity,level=club.stadium.upgradeLevel;
 e.newSeason(s);
 assert.equal(club.stadium.capacity,capacity);assert.equal(club.stadium.upgradeLevel,level);
});

test("mercado IA: presupuesto de fichajes depende del rendimiento deportivo",()=>{
 const e=engine(),price=1000000;
 const contender=e.aiMarketBudgetTerms(0,price,1300000);
 const rebuilding=e.aiMarketBudgetTerms(19,price,1300000);
 assert.equal(contender.reserveMultiplier,1.25);
 assert.equal(contender.canAfford,true);
 assert.equal(rebuilding.reserveMultiplier,1.8);
 assert.equal(rebuilding.canAfford,false);
 assert.equal(e.aiMarketBudgetTerms(19,price,1800000).canAfford,true);
});

test("mercado IA: prioriza la posición donde el club tiene menor nivel titular",()=>{
 const e=engine(),club={players:[{id:"starter-ss",role:"position",position:"SS",overall:58},{id:"starter-c",role:"position",position:"C",overall:82},{id:"bench-ss",role:"position",position:"SS",overall:45},{id:"bench-c",role:"position",position:"C",overall:60}],lineup:["starter-ss","starter-c"],rotation:[],bullpen:[]};
 assert.equal(e.aiClubPositionNeed(club,club.players[2]),13);
 assert.equal(e.aiClubPositionNeed(club,club.players[3]),22);
 assert.equal(e.aiClubPositionNeed(club,{id:"bench-2b",role:"position",position:"2B",overall:50}),30);
});

test("mercado IA: detecta sucesión urgente cuando el titular es veterano y tiene poco potencial",()=>{
 const e=engine(),club={players:[{id:"old-ss",role:"position",position:"SS",overall:70,potential:72,age:34},{id:"reserve-ss",role:"position",position:"SS",overall:55,potential:70,age:22}],lineup:["old-ss"],rotation:[],bullpen:[]};
 const ordinary=e.aiClubPositionNeed({...club,players:club.players.map(p=>({...p,age:25}))},club.players[1]);
 const succession=e.aiClubPositionNeed(club,club.players[1]);
 assert.equal(ordinary,15);
 assert.equal(succession,28);
});

test("mercado IA: un club endeudado puede vender una reserva y recibir compensación",()=>{
 const e=engine(),s=e.newState(),roll=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;};
 const clubs=s.teams.filter(t=>t.id!==s.userTeamId),rankMap=Object.fromEntries(s.teams.map((club,index)=>[club.id,index])),buyer=clubs.find(club=>roll(s.season+":"+club.id+":ai-market")<.07+(19-rankMap[club.id])/19*.13&&[...(club.bench||[]),...(club.bullpen||[])].length);
 assert.ok(buyer,"debe existir un club con prioridad de mercado");
 const buyerReserve=[...(buyer.bench||[]),...(buyer.bullpen||[])],outgoing=buyer.players.find(p=>buyerReserve.includes(p.id));
 assert.ok(outgoing);
 const seller=clubs.find(club=>club.id!==buyer.id&&[...(club.bench||[]),...(club.bullpen||[])].some(id=>club.players.some(p=>p.id===id&&p.role===outgoing.role&&p.position===outgoing.position)));
 assert.ok(seller,"debe existir un club vendedor con reserva de la misma posición");
 const incoming=seller.players.find(p=>[...(seller.bench||[]),...(seller.bullpen||[])].includes(p.id)&&p.role===outgoing.role&&p.position===outgoing.position);
 outgoing.overall=60;outgoing.potential=65;incoming.age=28;incoming.overall=80;incoming.potential=100;incoming.contractYears=2;
 buyer.bench=[outgoing.id];buyer.bullpen=[];seller.bench=[incoming.id];seller.bullpen=[];
 clubs.filter(club=>club.id!==buyer.id&&club.id!==seller.id).forEach(club=>{club.bench=[];club.bullpen=[];});
 const expectedTerms=e.aiPlayerSaleTerms(seller,incoming),expectedOffer=e.aiPlayerOfferDecision(seller,incoming,expectedTerms.askingPrice);
 assert.ok(expectedOffer.minimumOffer>expectedTerms.askingPrice,"la prueba debe cubrir una oferta mínima superior al precio anunciado");
 s.teams.forEach(club=>{club.finance.cash=club.id===buyer.id?100000000:club.id===seller.id?-1000000:0;});
 const ranks=Object.fromEntries(s.teams.map((club,index)=>[club.id,index]));ranks[buyer.id]=0;
 const before=buyer.finance.cash,buyerIds=buyer.players.map(p=>p.id);
 const signed=e.aiPlayerMarket(s,ranks);
 assert.equal(signed.length,1);
 const actualIncoming=buyer.players.find(p=>!buyerIds.includes(p.id));
 const actualSeller=s.teams.find(club=>club.name===signed[0].from);
 assert.ok(actualIncoming);
 assert.ok(actualSeller);
 assert.ok(actualSeller.players.some(p=>buyerIds.includes(p.id)));
 assert.ok(buyer.finance.cash<before);
 assert.ok(actualSeller.finance.cash>0);
 assert.ok(buyer.finance.transferHistory.some(x=>x.playerId===actualIncoming.id));
 assert.ok(actualSeller.finance.transferHistory.some(x=>x.playerId===actualIncoming.id));
 const expectedCash=e.aiPlayerTradeCash(expectedOffer.minimumOffer,outgoing);
 assert.equal(buyer.finance.transferHistory.find(x=>x.playerId===actualIncoming.id)?.price,expectedCash,"el efectivo debe descontar el valor del jugador entregado");
 assert.equal(actualSeller.finance.transferHistory.find(x=>x.playerId===actualIncoming.id)?.price,expectedCash);
});
test("mercado IA: conserva estadísticas acumuladas de ambos jugadores y clubes al intercambiar",()=>{
 const e=engine(),s=e.newState(),roll=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;};
 const clubs=s.teams.filter(club=>club.id!==s.userTeamId),ranks=Object.fromEntries(s.teams.map((club,index)=>[club.id,index]));
 const buyer=clubs.find(club=>roll(s.season+":"+club.id+":ai-market")<.07+(19-ranks[club.id])/19*.13&&[...(club.bench||[]),...(club.bullpen||[])].length);
 assert.ok(buyer);
 const outgoing=buyer.players.find(player=>[...(buyer.bench||[]),...(buyer.bullpen||[])].includes(player.id));
 const seller=clubs.find(club=>club.id!==buyer.id&&[...(club.bench||[]),...(club.bullpen||[])].some(id=>club.players.some(player=>player.id===id&&player.role===outgoing.role&&player.position===outgoing.position)));
 assert.ok(outgoing&&seller);
 const incoming=seller.players.find(player=>[...(seller.bench||[]),...(seller.bullpen||[])].includes(player.id)&&player.role===outgoing.role&&player.position===outgoing.position);
 outgoing.overall=60;outgoing.potential=65;incoming.age=28;incoming.overall=80;incoming.potential=100;incoming.contractYears=2;
 buyer.bench=[outgoing.id];buyer.bullpen=[];seller.bench=[incoming.id];seller.bullpen=[];
 clubs.filter(club=>club.id!==buyer.id&&club.id!==seller.id).forEach(club=>{club.bench=[];club.bullpen=[];});
 const buyerStats={...buyer.playerStats[outgoing.id],H:41,HR:8,PA:120};
 const sellerStats={...seller.playerStats[incoming.id],H:77,HR:19,PA:210};
 buyer.playerStats[outgoing.id]=buyerStats;seller.playerStats[incoming.id]=sellerStats;
 s.teams.forEach(club=>{club.finance.cash=club.id===buyer.id?100000000:0;});
 ranks[buyer.id]=0;
 const beforeIds=buyer.players.map(player=>player.id),signed=e.aiPlayerMarket(s,ranks);
 assert.equal(signed.length,1);
 const movedIn=buyer.players.find(player=>!beforeIds.includes(player.id));
 const movedOut=seller.players.find(player=>beforeIds.includes(player.id));
 assert.ok(movedIn&&movedOut);
 assert.equal(buyer.playerStats[outgoing.id].H,41);
 assert.equal(buyer.playerStats[outgoing.id].HR,8);
 assert.equal(buyer.playerStats[outgoing.id].PA,120);
 assert.equal(seller.playerStats[incoming.id].H,77);
 assert.equal(seller.playerStats[incoming.id].HR,19);
 assert.equal(seller.playerStats[incoming.id].PA,210);
 assert.ok(buyer.playerStats[movedIn.id],"el nuevo jugador del comprador debe tener registro estadístico");
 assert.ok(seller.playerStats[movedOut.id],"el jugador recibido por el vendedor debe tener registro estadístico");
});
test("mercado IA: los clubes incorporan agentes libres con presupuesto y límite de plantilla",()=>{
 const e=engine(),s=e.newState(),roll=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;};
 const clubs=s.teams.filter(club=>club.id!==s.userTeamId),rankMap=Object.fromEntries(s.teams.map(club=>[club.id,0]));
 clubs.forEach(club=>{club.bench=[];club.bullpen=[];club.finance.cash=0;});
 const buyer=clubs.find(club=>roll(s.season+":"+club.id+":ai-free-agent-market")<.12);
 assert.ok(buyer,"debe existir un club con prioridad para agentes libres");
 buyer.finance.cash=100000000;
 const weakest=buyer.players.find(player=>player.role==="position"&&player.position==="SS");
 const freeAgent={id:"released-free-agent-test",name:"Agente Libre",bornAs:"free-agent",status:"free-agent",freeAgent:true,role:"position",position:"SS",age:23,overall:Math.min(99,(weakest?.overall||50)+12),potential:99,salary:90000,contractYears:0,attributes:{contact:80,power:80,speed:80,defense:80},careerStats:{},seasonHistory:[]};
 s.freeAgents=[freeAgent];
 const before=buyer.players.length,signed=e.aiPlayerMarket(s,rankMap);
 assert.equal(signed.length,1);
 assert.equal(signed[0].type,"free-agent");
 assert.equal(signed[0].price,0);
 assert.equal(buyer.players.length,before+1);
 assert.ok(buyer.players.some(player=>player.id===freeAgent.id));
 assert.equal(s.freeAgents.some(player=>player.id===freeAgent.id),false);
 assert.equal(buyer.finance.transferHistory.at(-1).type,"free-agent-signing");
 assert.equal(buyer.finance.transferHistory.at(-1).salary,freeAgent.salary);
 assert.ok(buyer.players.length<=35);
});

test("mercado IA: no duplica agentes libres repetidos ni jugadores ya inscritos en otro club",()=>{
 const e=engine(),s=e.newState(),roll=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;};
 const clubs=s.teams.filter(club=>club.id!==s.userTeamId);
 clubs.forEach(club=>{club.bench=[];club.bullpen=[];club.finance.cash=100000000;});
 const ranks=Object.fromEntries(s.teams.map(club=>[club.id,0]));
 const buyer=clubs.find(club=>roll(s.season+":"+club.id+":ai-free-agent-market")<.12);
 assert.ok(buyer,"debe existir un club con prioridad para agentes libres");
 const sample=buyer.players.find(player=>player.role==="position");
 const freeAgent={...sample,id:"duplicate-ai-free-agent",name:"Agente duplicado",bornAs:"free-agent",status:"free-agent",freeAgent:true,age:23,overall:Math.min(99,sample.overall+10),potential:99,salary:80000,contractYears:0};
 s.freeAgents=[{...freeAgent},{...freeAgent}];
 const signed=e.aiPlayerMarket(s,ranks);
 assert.equal(signed.filter(item=>item.player===freeAgent.name).length,1);
 assert.equal(s.freeAgents.some(player=>player.id===freeAgent.id),false,"debe retirar todas las copias del mercado");
 assert.equal(s.teams.filter(club=>club.players.some(player=>player.id===freeAgent.id)).length,1,"un jugador solo puede pertenecer a un club");
 const stale={...freeAgent,id:"already-rostered-free-agent"};
 const rosterClub=clubs.find(club=>club.id!==buyer.id);
 rosterClub.players.push(stale);
 s.freeAgents=[{...stale}];
 e.aiPlayerMarket(s,ranks);
 assert.equal(s.teams.filter(club=>club.players.some(player=>player.id===stale.id)).length,1,"no debe fichar como agente libre a alguien que ya pertenece a otro club");
});

test("mercado IA: no negocia con el equipo del usuario ni gasta sin presupuesto",()=>{
 const e=engine(),s=e.newState(),user=s.teams.find(t=>t.id===s.userTeamId);
 const clubs=s.teams.filter(t=>t.id!==user.id),buyer=clubs[0],seller=clubs[1];
 s.teams.forEach(club=>{if(club.id!==user.id)club.finance.cash=0;});
 const outgoing=buyer.players.find(p=>[...(buyer.bench||[]),...(buyer.bullpen||[])].includes(p.id));
 const incoming=seller.players.find(p=>[...(seller.bench||[]),...(seller.bullpen||[])].includes(p.id)&&p.role===outgoing.role&&p.position===outgoing.position);
 assert.ok(outgoing&&incoming);
 outgoing.age=35;outgoing.overall=20;outgoing.potential=20;
 incoming.age=35;incoming.overall=35;incoming.potential=35;
 buyer.bench=[outgoing.id];buyer.bullpen=[];seller.bench=[incoming.id];seller.bullpen=[];
 buyer.finance.cash=1;seller.finance.cash=0;user.finance.cash=100000000;
 const userIds=user.players.map(p=>p.id),sellerIds=seller.players.map(p=>p.id);
 e.aiPlayerMarket(s,Object.fromEntries(s.teams.map(t=>[t.id,0])));
 assert.deepEqual(user.players.map(p=>p.id),userIds);
 assert.deepEqual(seller.players.map(p=>p.id),sellerIds);
 assert.equal(buyer.players.some(p=>p.id===incoming.id),false);
});

test("renovación IA: rendimiento de temporada influye en la oferta salarial",()=>{
 const e=engine(),club={id:"club-performance"};
 const poor={id:"poor",role:"position",age:27,overall:65,potential:70,salary:100000,seasonHistory:[{stats:{PA:450,AB:400,H:80,HR:5,BB:20}}]};
 const strong={id:"strong",role:"position",age:27,overall:65,potential:70,salary:100000,seasonHistory:[{stats:{PA:450,AB:400,H:140,HR:25,BB:55}}]};
 const poorScore=e.aiPlayerSeasonPerformance(poor),strongScore=e.aiPlayerSeasonPerformance(strong);
 assert.equal(poorScore.available,true);
 assert.ok(strongScore.score>poorScore.score);
 const poorOffer=e.aiRenewContract(club,poor,2026),strongOffer=e.aiRenewContract(club,strong,2026);
 assert.ok(strongOffer.salary>poorOffer.salary);
 assert.equal(poorOffer.years,1);
 assert.equal(strongOffer.years,3);
 assert.equal(club.finance.contractHistory.at(-1).performanceScore,strongScore.score);
});

test("renovación IA: modera aumentos cuando la franquicia tiene poca liquidez",()=>{
 const e=engine();
 const makeClub=(id,cash)=>{const player={id:id+"-player",role:"position",age:28,overall:60,potential:60,salary:100000};return {id,finance:{cash},players:[player]};};
 const strained=makeClub("strained",0),wealthy=makeClub("wealthy",2000000);
 const strainedOffer=e.aiRenewContract(strained,strained.players[0],2026);
 const wealthyOffer=e.aiRenewContract(wealthy,wealthy.players[0],2026);
 assert.ok(wealthyOffer.salary>strainedOffer.salary);
 assert.equal(strained.finance.contractHistory[0].financialAdjustment,-.015);
 assert.equal(wealthy.finance.contractHistory[0].financialAdjustment,.005);
});

test("renovación IA: premia potencial joven con aumento y contrato largo",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id!==s.userTeamId),player=club.players[0];
 player.age=22;player.overall=55;player.potential=90;player.salary=80000;
 const renewed=e.aiRenewContract(club,player,s.season);
 assert.equal(renewed.years,3);
 assert.ok(renewed.salary>80000);
 assert.equal(player.contractYears,3);
 assert.equal(club.finance.contractHistory.at(-1).playerId,player.id);
});
test("renovación IA: contratos cortos para veteranos y registros separados por franquicia",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id!==s.userTeamId),user=s.teams.find(t=>t.id===s.userTeamId);
 const player=club.players[0];player.age=36;player.overall=70;player.potential=75;player.salary=100000;
 const userHistoryLength=(user.finance.contractHistory||[]).length;
 const renewed=e.aiRenewContract(club,player,s.season);
 assert.equal(renewed.years,1);
 assert.ok(renewed.salary>=100000);
 assert.equal((user.finance.contractHistory||[]).length,userHistoryLength);
 assert.equal(club.finance.contractHistory.length,1);
});

test("renovación IA: libera a un veterano rechazado por un club en reconstrucción",()=>{
 const e=engine(),s=e.newState(),user=s.teams.find(team=>team.id===s.userTeamId);
 const club=s.teams.filter(team=>team.id!==user.id).at(-1);
 club.players.forEach(player=>{player.age=32;player.overall=60;player.potential=65;});
 const player=club.players.find(item=>item.role==="position");
 player.age=32;player.retirementAge=45;player.overall=60;player.potential=65;player.salary=100000;player.contractYears=1;
 club.playerStats[player.id]={PA:450,AB:400,H:80,HR:5,BB:20};
 const peers=s.teams.filter(team=>team.group===club.group);
 peers.forEach((team,index)=>{team.wins=team.id===club.id?0:100-index;team.losses=152-team.wins;});
 s.round=152;
 e.newSeason(s);
 assert.equal(club.players.some(item=>item.id===player.id),false,"el veterano no debe seguir en la plantilla tras rechazar la renovación");
 const released=s.freeAgents.find(item=>item.id===player.id);
 assert.ok(released,"el jugador debe pasar al mercado de agentes libres");
 assert.equal(released.status,"free-agent");
 assert.equal(released.freeAgent,true);
 assert.equal(released.contractYears,0);
 assert.equal(released.seasonHistory.at(-1).season,2027,"debe conservar el historial de la temporada archivada");
});
test("mercado IA: protege prospectos excepcionales y jugadores franquicia",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id!==s.userTeamId);
 const elite={id:"elite-protected",age:21,overall:75,potential:96,contractYears:3};
 const star={id:"star-protected",age:29,overall:88,potential:90,contractYears:1};
 const ordinary={id:"ordinary-sale",age:27,overall:62,potential:68,contractYears:1};
 assert.equal(e.aiPlayerSaleTerms(club,elite).protected,true);
 assert.equal(e.aiPlayerSaleTerms(club,star).protected,true);
 assert.equal(e.aiPlayerSaleTerms(club,ordinary).protected,false);
 assert.ok(e.aiPlayerSaleTerms(club,ordinary).askingPrice>e.aiPlayerMarketValue(ordinary));
});
test("mercado IA: aumenta la exigencia por potencial, juventud y años de contrato",()=>{
 const e=engine(),club={id:"club-test"};
 const basic={age:27,overall:60,potential:60,contractYears:1};
 const prospect={age:22,overall:60,potential:90,contractYears:4};
 const veteran={age:27,overall:60,potential:90,contractYears:4};
 const prospectTerms=e.aiPlayerSaleTerms(club,prospect),veteranTerms=e.aiPlayerSaleTerms(club,veteran);
 assert.equal(prospectTerms.prospect,true);
 assert.ok(Math.abs(prospectTerms.prospectPremium-.15)<1e-9);
 assert.equal(veteranTerms.prospect,false);
 assert.equal(veteranTerms.prospectPremium,0);
 assert.ok(prospectTerms.askingPrice>veteranTerms.askingPrice);
 assert.ok(veteranTerms.askingPrice>e.aiPlayerSaleTerms(club,basic).askingPrice);
});

test("mercado IA: rechaza ofertas estándar por jugadores importantes no protegidos",()=>{
 const e=engine(),club={id:"club-test"};
 const important={age:28,overall:80,potential:84,contractYears:2};
 const ordinary={age:28,overall:65,potential:68,contractYears:2};
 const terms=e.aiPlayerSaleTerms(club,important),decision=e.aiPlayerOfferDecision(club,important,terms.askingPrice);
 assert.equal(terms.protected,false);
 assert.equal(decision.important,true);
 assert.equal(decision.accepted,false);
 assert.equal(e.aiPlayerOfferDecision(club,important,decision.minimumOffer).accepted,true);
 const ordinaryTerms=e.aiPlayerSaleTerms(club,ordinary);
 assert.equal(e.aiPlayerOfferDecision(club,ordinary,ordinaryTerms.askingPrice).accepted,true);
});

test("mercado IA: exige más por una posición con poca profundidad de plantilla",()=>{
 const e=engine(),player={id:"thin-depth",age:27,overall:65,potential:68,contractYears:2,role:"position",position:"SS"};
 const thin={id:"thin",players:[player],bench:[player.id],bullpen:[]};
 const deep={id:"deep",players:[player,{...player,id:"backup-2"}],bench:[player.id,"backup-2"],bullpen:[]};
 const asking=e.aiPlayerSaleTerms(thin,player).askingPrice;
 const thinDecision=e.aiPlayerOfferDecision(thin,player,asking);
 assert.equal(thinDecision.scarcity,true);
 assert.equal(thinDecision.accepted,false);
 assert.equal(thinDecision.minimumOffer,Math.round(asking*1.15));
 const deepDecision=e.aiPlayerOfferDecision(deep,player,asking);
 assert.equal(deepDecision.scarcity,false);
 assert.equal(deepDecision.accepted,true);
});

test("mercado visible: no ofrece figuras protegidas y usa el precio de salida",()=>{
 const e=engine(),s=e.newState(),seller=s.teams.find(t=>t.id!==s.userTeamId);
 const reserveId=seller.bench[0],reserve=seller.players.find(p=>p.id===reserveId);
 reserve.age=22;reserve.overall=74;reserve.potential=95;
 const protectedId=seller.bench[1],protectedPlayer=seller.players.find(p=>p.id===protectedId);
 protectedPlayer.age=29;protectedPlayer.overall=89;protectedPlayer.potential=93;
 const ordinaryId=seller.bench[2],ordinary=seller.players.find(p=>p.id===ordinaryId);
 ordinary.age=27;ordinary.overall=61;ordinary.potential=66;
 const listings=e.marketListings(s,1000);
 assert.equal(listings.some(item=>item.playerId===reserve.id),false);
 assert.equal(listings.some(item=>item.playerId===protectedPlayer.id),false);
 const listing=listings.find(item=>item.playerId===ordinary.id);
 assert.ok(listing);
 assert.equal(listing.price,e.aiPlayerSaleTerms(seller,ordinary).askingPrice);
});


test("managers: registra temporadas dirigidas una sola vez y deriva hitos de carrera",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],rival=s.teams[1],manager=club.currentManager;
 e.recordManagerGame(s,club,rival,club);
 e.recordManagerGame(s,club,rival,rival);
 assert.equal(JSON.stringify(manager.career.seasonsManaged),JSON.stringify([s.season]));
 manager.career.wins=250;manager.career.championships=1;manager.career.championshipSeasons=[s.season];
 const history=e.managerCareerHistory(s).find(item=>item.id===manager.id);
 assert.equal(history.seasonsManagedCount,1);
 assert.ok(history.achievements.includes("Primera victoria"));
 assert.ok(history.achievements.includes("250 victorias"));
 assert.ok(history.achievements.includes("Campeón nacional"));
});

test("managers: normaliza temporadas y títulos duplicados sin alterar las cifras",()=>{
 const e=engine(),s=e.newState(),manager=s.teams[0].currentManager;
 manager.career.seasonsManaged=[2025,2025,2026];
 manager.career.championshipSeasons=[2025,2025];
 const history=e.managerCareerHistory(s).find(item=>item.id===manager.id);
 assert.equal(JSON.stringify(history.career.seasonsManaged),JSON.stringify([2025,2026]));
 assert.equal(JSON.stringify(history.career.championshipSeasons),JSON.stringify([2025]));
 assert.equal(history.seasonsManagedCount,2);
});

test("inicio limpio: jugadores y managers activos no tienen antecedentes ni premios previos",()=>{
 const e=engine(),s=e.newState(),players=s.teams.flatMap(team=>team.players);
 assert.equal(players.length,500);
 for(const player of players){
  assert.equal(player.priorCareer,undefined);assert.equal(player.priorAchievements,undefined);
  assert.equal(player.careerStats.G,0);assert.equal(player.careerStats.H,0);assert.equal(player.careerStats.HR,0);
  assert.deepEqual(player.awards||[],[]);assert.equal(player.allStarSelections||0,0);assert.equal(player.allStarMvp||0,0);assert.equal(player.derbyTitles||0,0);
 }
 for(const club of s.teams){const manager=club.currentManager;assert.equal(manager.priorCareer,undefined);assert.equal(manager.career.games,0);assert.equal(manager.career.wins,0);assert.equal(manager.career.losses,0);assert.equal(manager.career.championships,0);}
 assert.deepEqual(JSON.parse(JSON.stringify(s.records)),{players:{},teams:{}});assert.deepEqual(JSON.parse(JSON.stringify(s.championsHistory)),[]);assert.equal(e.managerHallOfFame(s).length,0);
});
test("migración: partidas guardadas eliminan antecedentes ficticios de activos",()=>{
 let saved=null;const storage={getItem(){return saved;},setItem(key,value){saved=value;}};const e=engine(storage),s=e.newState();s.teams[0].players[0].priorCareer={seasons:8,games:200};s.teams[0].players[0].priorAchievements=["Guante de Oro"];s.teams[0].currentManager.priorCareer={seasons:10,titles:3};
 e.save(s);const loaded=e.load();assert.ok(loaded);assert.equal(loaded.teams[0].players[0].priorCareer,undefined);assert.equal(loaded.teams[0].players[0].priorAchievements,undefined);assert.equal(loaded.teams[0].currentManager.priorCareer,undefined);
});

test("historia: solo jugadores retirados y managers retirados pueden figurar en los salones de la fama",()=>{
 const e=engine(),s=e.newState();
 const active=s.teams[0].currentManager;active.career.games=900;active.career.wins=700;active.career.championships=4;
 const retired={...active,id:"manager-retired-hof",name:"Manager Retirado",status:"retired",clubName:"Club histórico",career:{games:900,wins:700,losses:200,championships:4,seasonsManaged:[1,2,3,4],championshipSeasons:[1,2,3,4]}};
 s.managerArchive.push(retired);
 assert.equal(e.managerHallOfFame(s).length,1);
 assert.equal(e.managerHallOfFame(s)[0].id,"manager-retired-hof");
 assert.equal(e.managerHallOfFame(s).some(manager=>manager.id===active.id),false);
});


test("prensa: migra noticias antiguas sin inventar temporada y conserva su orden",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}},e=engine(storage),s=e.newState();
 s.news=["Noticia más reciente","Noticia anterior"];e.save(s);const loaded=e.load();
 assert.deepEqual(JSON.parse(JSON.stringify(loaded.news.map(item=>item.message))),["Noticia más reciente","Noticia anterior"]);
 assert.ok(loaded.news.every(item=>item.legacy&&item.season===null&&item.round===null));
 assert.ok(loaded.news[0].createdOrder>loaded.news[1].createdOrder);assert.notEqual(loaded.news[0].id,loaded.news[1].id);
});
test("prensa: la inferencia exige nombres completos y no ambiguos",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],other=s.teams[1];
 const short={...club.players[0],id:"news-short",name:"Juan Perez"};
 const long={...club.players[0],id:"news-long",name:"Juan Perez Jr."};
 const duplicate={...club.players[0],id:"news-duplicate",name:"Nombre Compartido"};
 const duplicate2={...other.players[0],id:"news-duplicate-2",name:"Nombre Compartido"};
 club.players.push(short,long,duplicate);other.players.push(duplicate2);
 const suffix=e.addNews(s,"Juan Perez Jr. aparece en el reporte.",{category:"club"});
 assert.ok(!suffix.playerIds.includes("news-short"));
 assert.ok(suffix.playerIds.includes("news-long"));
 const ambiguous=e.addNews(s,"Reporte de Nombre Compartido.",{category:"club"});
 assert.deepEqual(JSON.parse(JSON.stringify(ambiguous.playerIds)),[]);
});
test("prensa: IDs explícitos prevalecen incluso cuando están vacíos",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],other=s.teams[1],player=club.players[0];
 const event=e.addNews(s,club.name+" "+player.name,{teamIds:[other.id],playerIds:[]});
 assert.deepEqual(JSON.parse(JSON.stringify(event.teamIds)),[other.id]);
 assert.deepEqual(JSON.parse(JSON.stringify(event.playerIds)),[]);
});
test("prensa: los nuevos eventos registran categoría, temporada, jornada y participantes",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players[0];
 const event=e.addNews(s,"Jornada completada: "+club.name+" ganó el encuentro con "+player.name+".",{teamIds:[club.id],playerIds:[player.id],round:7});
 assert.equal(event.category,"results");assert.equal(event.type,"result");assert.equal(event.season,s.season);assert.equal(event.round,7);
 assert.deepEqual(JSON.parse(JSON.stringify(event.teamIds)),[club.id]);assert.deepEqual(JSON.parse(JSON.stringify(event.playerIds)),[player.id]);
 assert.ok(event.id);assert.ok(Number.isInteger(event.createdOrder));
});
test("prensa: el archivo conserva solo las 40 noticias más recientes",()=>{
 const e=engine(),s=e.newState();for(let i=1;i<=45;i++)e.addNews(s,"Evento de prueba "+i,{category:"club",round:null});
 assert.equal(s.news.length,40);assert.equal(s.news[0].message,"Evento de prueba 45");assert.equal(s.news[39].message,"Evento de prueba 6");
 assert.ok(s.news.every(item=>typeof item==="object"&&item.id&&item.message));assert.equal(new Set(s.news.map(item=>item.id)).size,40);
});
test("prensa: conserva noticias anteriores al iniciar una nueva temporada",()=>{
 const e=engine(),s=e.newState();s.news=["Noticia archivada de la temporada anterior"];e.newSeason(s);
 const archived=s.news.find(item=>item.message==="Noticia archivada de la temporada anterior"),start=s.news.find(item=>item.message.includes("Comienza la temporada"));
 assert.ok(archived);assert.equal(archived.season,null);assert.equal(archived.legacy,true);
 assert.ok(start);assert.equal(start.season,s.season);assert.equal(start.category,"league");
 assert.ok(s.news.every(item=>typeof item==="object"&&typeof item.message==="string"));
});

test("prensa: conserva en el archivo histórico los acontecimientos importantes al superar 40 noticias",()=>{
 const e=engine(),s=e.newState();
 e.addNews(s,"¡"+s.teams[0].name+" gana el campeonato nacional!",{category:"league",season:s.season,teamIds:[s.teams[0].id],round:null,stage:"gran final"});
 const historicId=s.news[0].id;
 for(let index=0;index<40;index++)e.addNews(s,"Actividad cotidiana de la franquicia "+index,{category:"club",season:s.season,round:index+1});
 assert.equal(s.news.length,40);
 assert.ok(s.newsArchive.some(item=>item.id===historicId));
 assert.equal(s.newsArchive.find(item=>item.id===historicId).season,s.season);
 assert.equal(s.newsArchive.find(item=>item.id===historicId).teamIds[0],s.teams[0].id);
});
test("prensa: no archiva noticias ordinarias ni duplica eventos al normalizar",()=>{
 const e=engine(),s=e.newState();
 e.addNews(s,"Movimiento rutinario de la plantilla",{category:"club",season:s.season});
 for(let index=0;index<40;index++)e.addNews(s,"Actualización rutinaria "+index,{category:"club",season:s.season});
 assert.equal(s.newsArchive.length,0);
 e.normalizeNews(s);
 assert.equal(s.newsArchive.length,0);
 assert.equal(s.news.length,40);
});
test("prensa: la normalización conserva el archivo histórico y su secuencia",()=>{
 const e=engine(),s=e.newState();
 s.newsArchive=[{id:"news-archive-legacy",category:"league",message:"Campeonato histórico",season:2,createdOrder:900,teamIds:["team-a"],playerIds:[]}];
 s.news=[{id:"news-current",category:"club",message:"Noticia reciente",season:3,createdOrder:901}];
 e.normalizeNews(s);
 assert.equal(s.newsArchive.length,1);
 assert.equal(s.newsArchive[0].season,2);
 assert.equal(s.newsSequence,901);
 assert.equal(s.news[0].teamIds.length,0);
});

test("rachas: calcula la secuencia consecutiva desde resultados de jornadas completas",()=>{
 const e=engine(),s=e.newState(),team=s.teams[0];
 const outcomes=["W","W","L"];
 outcomes.forEach((outcome,round)=>{
  s.played[round]=s.schedule[round].map(game=>{
   const home=game.home===team.id,away=game.away===team.id;
   if(!home&&!away)return {homeRuns:2,awayRuns:1};
   const won=outcome==="W";
   const homeWon=home?won:!won;
   return {homeRuns:homeWon?4:1,awayRuns:homeWon?1:4};
  });
 });
 const streak=e.teamCurrentStreak(s,team.id);
 assert.equal(streak.type,"L");
 assert.equal(streak.count,1);
 assert.deepEqual(JSON.parse(JSON.stringify(streak.lastResults)),["W","W","L"]);
 assert.equal(streak.played,3);
});
test("rachas: no une resultados separados por una jornada ausente o inválida",()=>{
 const e=engine(),s=e.newState(),team=s.teams[0];
 const makeRound=(won)=>s.schedule[0].map(game=>{
  const home=game.home===team.id,away=game.away===team.id;
  if(!home&&!away)return {homeRuns:2,awayRuns:1};
  const homeWon=home?won:!won;
  return {homeRuns:homeWon?4:1,awayRuns:homeWon?1:4};
 });
 s.played[0]=makeRound(true);
 s.played[2]=makeRound(false);
 let streak=e.teamCurrentStreak(s,team.id);
 assert.equal(streak.count,1);
 assert.equal(streak.type,"W");
 s.played[1]=s.schedule[1].slice(0,9).map(()=>({homeRuns:5,awayRuns:1}));
 streak=e.teamCurrentStreak(s,team.id);
 assert.equal(streak.count,1);
 assert.equal(streak.type,"W");
 assert.equal(streak.played,1);
});

test("rachas: no cuenta una jornada parcial ni inventa rachas sin resultados",()=>{
 const e=engine(),s=e.newState(),team=s.teams[0];
 s.played[0]=s.schedule[0].slice(0,9).map(()=>({homeRuns:5,awayRuns:1}));
 const empty=e.teamCurrentStreak(s,team.id);
 assert.equal(empty.count,0);
 assert.equal(empty.type,null);
 s.played[0]=s.schedule[0].map(game=>{
  const teamIsHome=game.home===team.id,teamIsAway=game.away===team.id;
  return {homeRuns:teamIsAway?1:5,awayRuns:teamIsAway?5:1};
 });
 const streak=e.teamCurrentStreak(s,team.id);
 assert.equal(streak.count,1);
 assert.equal(streak.type,"W");
});


test("récords históricos: conserva marcas individuales y colectivas al cerrar temporada y guardar la partida",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),club=s.teams[0],player=club.players[0];
 s.records.players.H={playerId:player.id,playerName:player.name,teamId:club.id,teamName:club.name,value:212,season:s.season};
 s.records.teams.HR={teamId:club.id,teamName:club.name,value:188,season:s.season};
 const individual=e.addNews(s,"¡Nuevo récord histórico individual de hits! "+player.name+" ("+club.name+"): 212, temporada "+s.season+".",{category:"league",season:s.season,stage:"récord histórico",teamIds:[club.id],playerIds:[player.id],round:null});
 const collective=e.addNews(s,"¡Nuevo récord histórico colectivo de la liga! "+club.name+": 188 jonrones, temporada "+s.season+".",{category:"league",season:s.season,stage:"récord histórico colectivo",teamIds:[club.id],playerIds:[],round:null});
 for(let i=0;i<41;i++)e.addNews(s,"Actividad rutinaria "+i,{category:"club",season:s.season,round:i+1});
 assert.ok(s.newsArchive.some(item=>item.id===individual.id));
 assert.ok(s.newsArchive.some(item=>item.id===collective.id));
 const expectedRecords=JSON.stringify(s.records);
 const previousSeason=s.season;
 e.newSeason(s);
 assert.equal(s.season,previousSeason+1);
 assert.equal(JSON.stringify(s.records),expectedRecords);
 assert.ok(s.newsArchive.some(item=>item.id===individual.id&&item.season===previousSeason&&item.playerIds.includes(player.id)));
 assert.ok(s.newsArchive.some(item=>item.id===collective.id&&item.season===previousSeason&&item.teamIds.includes(club.id)&&item.playerIds.length===0));
 e.save(s);
 const loaded=e.load();
 assert.ok(loaded);
 assert.equal(JSON.stringify(loaded.records),expectedRecords);
 assert.ok(loaded.newsArchive.some(item=>item.id===individual.id&&item.season===previousSeason));
 assert.ok(loaded.newsArchive.some(item=>item.id===collective.id&&item.season===previousSeason));
});


test("récords históricos: no vuelve a anunciar una marca sin cambios y sí detecta una nueva",()=>{
 const context={window:{},console,Math};
 vm.runInNewContext(fs.readFileSync("js/stats.js","utf8"),context);
 const changed=context.window.PM_STATS.recordChanged;
 const player={playerId:"p1",season:2027,value:212};
 assert.equal(changed(player,{...player},"player"),false);
 assert.equal(changed(player,{...player,value:213},"player"),true);
 assert.equal(changed(player,{...player,season:2028},"player"),true);
 assert.equal(changed(player,{...player,playerId:"p2"},"player"),true);
 const team={teamId:"t1",season:2027,value:188};
 assert.equal(changed(team,{...team},"team"),false);
 assert.equal(changed(team,{...team,teamId:"t2"},"team"),true);
 assert.equal(changed(team,{...team,value:189},"team"),true);
});

test("guardado: detecta JSON corrupto sin sobrescribirlo",()=>{
 let writes=0;const raw="{partida rota";
 const e=engine({getItem:()=>raw,setItem:()=>{writes++;}});
 assert.equal(e.saveStatus().status,"corrupt-json");
 assert.equal(e.load(),null);
 assert.equal(writes,0);
});
test("guardado: distingue una estructura inválida de una ausencia de partida",()=>{
 const missing=engine({getItem:()=>null,setItem:()=>{}});
 assert.equal(missing.saveStatus().status,"empty");
 const invalid=engine({getItem:()=>JSON.stringify({version:1,teams:[],schedule:[]}),setItem:()=>{}});
 assert.equal(invalid.saveStatus().status,"invalid-structure");
});
test("UI: bloquea guardados automáticos cuando la partida local está dañada",()=>{
 const source=fs.readFileSync("js/ui.js","utf8");
 assert.match(source,/const initialSaveStatus=PM_ENGINE\.saveStatus\(\)/);
 assert.match(source,/let saveBlocked=!loadedState&&initialSaveStatus\.status!=="empty"/);
 assert.match(source,/const persistState=\(\)=>saveBlocked\?false:PM_ENGINE\.save\(state\)/);
 assert.match(source,/if\(saveBlocked\)\{const warning=\$\("save-warning"\)/);
 assert.match(source,/Se detectó una partida guardada dañada o ilegible/);
 assert.match(source,/saveBlocked=false;if\(!persistState\(\)\)/);
});
test("UI: valida estructura de importación y respalda la partida antes de reemplazarla",()=>{
 const source=fs.readFileSync("js/ui.js","utf8");
 assert.match(source,/function validateImportedSave\(save\)/);
 assert.match(source,/club\.players\.length<1/);
 assert.match(source,/playerIds\.has\(player\.id\)/);
 assert.match(source,/games\.length!==10/);
 assert.match(source,/pomares-manager-import-backup-v1/);
 assert.match(source,/localStorage\.setItem\(backupKey,JSON\.stringify\(\{savedAt:new Date\(\)\.toISOString\(\),state:previousState\}\)\)/);
 assert.match(source,/state=previousState;saveBlocked=previousSaveBlocked;throw new Error/);
});
test("UI: rechaza funcionalmente importaciones con Bóer y Dantos como locales el mismo día",()=>{
 const e=engine(),save=e.newState("club-boer"),source=fs.readFileSync("js/ui.js","utf8");
 const start=source.indexOf("function validateImportedSave("),end=source.indexOf('\n$("import-save-file")',start);
 assert.notEqual(start,-1);assert.notEqual(end,-1);
 const validate=vm.runInNewContext("("+source.slice(start,end)+"\n)",{window:{PM_CONFIG:{TOTAL_TEAMS:20,GAMES_PER_SEASON:152}},PM_ENGINE:e,Date,Set,Map,JSON});
 assert.equal(validate(save).length,0);
 const conflict=JSON.parse(JSON.stringify(save));
 const round=conflict.schedule.find(games=>games.some(game=>game.home==="club-boer")&&games.some(game=>game.away==="club-dantos"&&game.home!=="club-boer"));
 assert.ok(round,"Debe existir una jornada con Bóer local y Dantos visitante");
 const dantosGame=round.find(game=>game.away==="club-dantos"),previousHome=dantosGame.home;
 const returnGame=conflict.schedule.flat().find(game=>game.home==="club-dantos"&&game.away===previousHome);
 assert.ok(returnGame,"Debe existir el partido de vuelta entre ambos equipos");
 dantosGame.home=dantosGame.away;dantosGame.away=previousHome;
 returnGame.home=returnGame.away;returnGame.away="club-dantos";
 assert.throws(()=>validate(conflict),/Bóer y Dantos no pueden jugar como locales el mismo día/);
});

test("UI: la barra principal ofrece Nueva partida y elimina Nueva temporada",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8");
 assert.match(html,/<button id="new-game"[^>]*>Nueva partida<\/button>/);
 assert.doesNotMatch(html,/<button id="new-season"/);
 assert.match(ui,/PM_ENGINE\.newState\(selectedTeamId\)/);
 assert.match(ui,/¿Empezar una nueva carrera con /);
 assert.match(ui,/data-postseason-action="new-season"/);assert.doesNotMatch(html,/id="new-season"/);
});
test("Navegación: conserva Nueva partida en la barra lateral después de retirar la barra principal",()=>{
 const source=fs.readFileSync("js/manager-navigation.js","utf8");
 assert.match(source,/const newGame = \$\("#new-game"\)/);
 assert.match(source,/if\(newGame\)sidebarBottom\.append\(newGame\)/);
 assert.doesNotMatch(source,/new-season/);
});

test("UI: las noticias se renderizan solo en la sala de prensa y mantienen formato estructurado",()=>{
 const source=fs.readFileSync("js/ui.js","utf8");
 assert.doesNotMatch(source,/\$\(["']news["']\)\.innerHTML/);
 assert.doesNotMatch(source,/state\.news\.unshift\s*\(/);
 assert.match(source,/const addNews=\(message,options=\{\}\)=>PM_ENGINE\.addNews\(state,message,options\)/);
 assert.match(source,/renderLegends\(\);\s*renderPress\(\);/);
 assert.match(source,/PM_ENGINE\.normalizeNews\(state\)/);
});
test("UI: los nodos opcionales no provocan errores al actualizar récords",()=>{
 const source=fs.readFileSync("js/ui.js","utf8");
 assert.match(source,/const emptyRecords=\$\("pre-league-records"\);if\(emptyRecords\)emptyRecords\.innerHTML=/);
 assert.doesNotMatch(source,/\$\("pre-league-records"\)\.innerHTML=/);
});

test("Gamecast: reinicia la cuenta cuando termina la aparición al plato y narra el lanzamiento con su media entrada original",()=>{
 const source=fs.readFileSync("js/ui.js","utf8");
 assert.match(source,/const pitch=pending\?\(s\.lastPitchEvent\|\|pending\):\{\}/);
 assert.match(source,/pitch\.half\|\|before\?\.half\|\|primary\.half/);
});

test("Gamecast: renderiza la vista clásica y se integra al ciclo render sin alterar el motor",()=>{
 const source=fs.readFileSync("js/ui.js","utf8"),html=fs.readFileSync("index.html","utf8");
 assert.match(html,/id="gamecast-view"/);
 assert.match(html,/id="gc-score-head"/);
 assert.match(html,/id="gc-runner-1"/);
 assert.match(html,/id="gc-play-flash"/);
 assert.doesNotMatch(html,/gc-plays-panel|gc-play-list/);
 assert.match(source,/function renderGamecast\(\)/);
 assert.match(source,/renderGamecast\(\);/);
 assert.match(source,/half\.bases/);
 assert.match(source,/gameBatting/);
 assert.match(source,/lastPlay\?\.batterId/);
 assert.match(source,/ballsThrown/);
});

test("Gamecast: usa un jugador de posición como lanzador de emergencia si todo el bullpen está lesionado",()=>{
 const e=engine(),s=e.newState(),session=e.startGameSession(s,s.schedule[0][0]);
 const defense=s.teams.find(team=>team.id===session.homeId);
 const emergency=defense.players.find(player=>player.role==="position");
 assert.ok(emergency);
 defense.players.filter(player=>player.role==="pitcher").forEach(player=>e.injurePlayer(defense,player.id,"severe"));
 const original=Math.random;Math.random=()=>.99;
 try{
  const step=e.advanceGameSession(s,{pitchByPitch:true});
  assert.equal(step.completed,false);
 }finally{Math.random=original;}
 assert.equal(session.lastPitchEvent.pitcherId,emergency.id);
 assert.equal(e.playerAvailable(emergency),true);
 assert.equal(session.pitchingState[defense.id].pitcherId,emergency.id);
});

test("Gamecast: un suplente de emergencia ocupa el puesto del bateador lesionado y sale de la banca",()=>{
 const e=engine(),s=e.newState(),session=e.startGameSession(s,s.schedule[0][0]);
 const offense=s.teams.find(team=>team.id===session.awayId);
 const unavailable=[...offense.lineup],replacementId=offense.bench.find(id=>offense.players.find(player=>player.id===id)?.role==="position");
 assert.ok(replacementId);
 for(const playerId of unavailable)e.injurePlayer(offense,playerId,"severe");
 const original=Math.random;Math.random=()=>0;
 try{e.advanceGameSession(s,{pitchByPitch:true});}finally{Math.random=original;}
 assert.equal(session.pendingAtBat?.batterId,replacementId);
 assert.ok(offense.lineup.includes(replacementId));
 assert.ok(!offense.bench.includes(replacementId));
 assert.equal(offense.battingCursor,1);
});

test("Gamecast: recorre los nueve bateadores, vuelve al primero y conserva el orden al cambiar de entrada",()=>{
 const e=engine(),s=e.newState(),game=e.startGameSession(s,s.schedule[0][0]);
 const away=s.teams.find(team=>team.id===game.awayId),home=s.teams.find(team=>team.id===game.homeId);
 const step=(team,outcome)=>{
  const slot=team.battingCursor||0,batterId=team.lineup[slot];
  const defense=team===away?home:away;
  team.battingCursor=(slot+1)%team.lineup.length;
  game.pendingAtBat={batterId,pitcherId:game.pitchingState[defense.id].pitcherId,outcome,pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
  e.advanceGameSession(s,{pitchByPitch:true});
  assert.equal(game.lastPlay.batterId,batterId);
  return batterId;
 };
 const original=Math.random;Math.random=()=>.99;
 try{
  for(let slot=0;slot<9;slot++)assert.equal(step(away,"HR"),away.lineup[slot]);
  assert.equal(away.battingCursor,0,"después del noveno debe volver al primero");
  for(let out=0;out<3;out++)step(away,"SO");
  assert.equal(game.half,"B");
  assert.equal(away.battingCursor,3,"los cambios de entrada no deben reiniciar el orden");
  assert.equal(home.battingCursor,0,"el equipo local comienza con su primer bateador");
  for(let out=0;out<3;out++)step(home,"SO");
  assert.equal(game.inning,2);
  assert.equal(game.half,"T");
  assert.equal(home.battingCursor,3);
  assert.equal(away.battingCursor,3);
  assert.equal(step(away,"HR"),away.lineup[3],"la segunda entrada debe continuar con el cuarto bateador");
 }finally{Math.random=original;}
});

test("Gamecast: un partido nuevo reinicia ambos órdenes de bateo al primer puesto",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0];
 const home=s.teams.find(team=>team.id===game.home),away=s.teams.find(team=>team.id===game.away);
 home.battingCursor=7;away.battingCursor=5;
 e.startGameSession(s,game);
 assert.equal(home.battingCursor,0);
 assert.equal(away.battingCursor,0);
});

test("Gamecast: el hit conserva como corredor al mismo bateador reservado al iniciar el turno",()=>{
 const e=engine(),s=e.newState(),game=e.startGameSession(s,s.schedule[0][0]);
 const offense=s.teams.find(team=>team.id===game.awayId),expected=offense.players.find(player=>player.id===offense.lineup[offense.battingCursor||0]);offense.battingCursor=1;
 game.pendingAtBat={batterId:expected.id,pitcherId:game.pitchingState[game.homeId].pitcherId,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(game.lastPlay.batterId,expected.id);
 assert.equal(game.halfState.bases[0]?.id,expected.id);
 assert.equal(game.halfState.bases[0]?.name,expected.name);
 assert.equal(offense.battingCursor,1);
});
test("Gamecast: el boleto conserva como corredor al mismo bateador reservado al iniciar el turno",()=>{
 const e=engine(),s=e.newState(),game=e.startGameSession(s,s.schedule[0][0]);
 const offense=s.teams.find(team=>team.id===game.awayId),expected=offense.players.find(player=>player.id===offense.lineup[offense.battingCursor||0]);offense.battingCursor=1;
 game.pendingAtBat={batterId:expected.id,pitcherId:game.pitchingState[game.homeId].pitcherId,outcome:"BB",pitches:["BALL","BALL","BALL","BALL"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 for(let i=0;i<4;i++)e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(game.lastPlay.batterId,expected.id);
 assert.equal(game.halfState.bases[0]?.id,expected.id);
 assert.equal(game.halfState.bases[0]?.name,expected.name);
 assert.equal(offense.battingCursor,1);
});

test("Gamecast: el lanzamiento conserva la entrada y media entrada de su bateador aunque la jugada cambie de lado",()=>{
 const e=engine(),s=e.newState(),session=e.startGameSession(s,s.schedule[0][0]);
 const away=s.teams.find(team=>team.id===session.awayId),batterId=away.lineup[away.battingCursor||0],half=session.half,inning=session.inning;
 e.advanceGameSession(s,{pitchByPitch:true});
 assert.equal(session.lastPitchEvent.half,half);
 assert.equal(session.lastPitchEvent.inning,inning);
 assert.equal(session.lastPitchEvent.batterId,batterId);
});

test("Gamecast: el motor acumula errores defensivos por equipo durante el partido",()=>{
 const source=fs.readFileSync("js/engine.js","utf8");
 assert.match(source,/gameFielding:\{\[home\.id\]:\{E:0\},\[away\.id\]:\{E:0\}\}/);
 assert.match(source,/s\.gameFielding\[defense\.id\]\.E\+=/);
});

test("Gamecast: acumula la línea individual de pitcheo del partido",()=>{
 const source=fs.readFileSync("js/engine.js","utf8"),ui=fs.readFileSync("js/ui.js","utf8");
 assert.match(source,/s\.gamePitching/);
 assert.match(source,/day\.HA\+=/);
 assert.match(source,/day\.ER\+=/);
 assert.match(source,/day\.BB\+=/);
 assert.match(source,/day\.K\+=/);
 assert.match(ui,/pGame\.IPouts/);
 assert.match(ui,/pGame\.HA/);
});

test("Gamecast: modo inmersivo, controles integrados y retorno al club",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8"),css=fs.readFileSync("css/manager-ui.css","utf8");
 assert.match(html,/id="gamecast-screen"/);assert.match(html,/id="gc-exit"/);assert.match(html,/id="gc-manager-controls"/);assert.match(html,/id="gc-final-panel"/);
 assert.match(ui,/function setGamecastMode\(active\)/);assert.match(ui,/setGamecastMode\(true\)/);assert.match(ui,/mountGamecastScreen\(\)/);
 assert.match(css,/body\.gamecast-mode>header,body\.gamecast-mode>main/);
});

test("Compact Gamecast removes play-by-play and provides animated play flash",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8"),css=fs.readFileSync("css/manager-ui.css","utf8");
 assert.doesNotMatch(html,/gc-plays-panel|gc-play-list/);assert.match(html,/id="gc-play-flash"/);
 assert.match(ui,/function gamecastPlayLabel\(p\)/);assert.match(ui,/updateGamecastPlayFlash\(s\)/);
 assert.match(css,/gc-play-pop 3\.1s/);assert.match(css,/position:fixed;z-index:10002/);
});

test("Gamecast: elimina los resultados de otros partidos de la transmisión compacta",()=>{
 const ui=fs.readFileSync("js/ui.js","utf8"),html=fs.readFileSync("index.html","utf8");
 new vm.Script(ui,{filename:"js/ui.js"});
 assert.ok(ui.includes("function gamecastRunnerFullName(occupant,offense)"));
 assert.ok(ui.includes("function gamecastRunnerLabel(fullName)"));
 assert.ok(ui.includes("text.textContent=label"));
 assert.ok(ui.includes("tag.setAttribute(\"aria-label\",\"Corredor en \""));
 assert.ok(ui.includes("const bases=Array.isArray(half.bases)?half.bases:[]"));
 assert.ok(ui.includes("[1,2,3].forEach(base=>setGamecastRunner(base,gamecastRunnerFullName(occupantAt(base),batting)))"));
 assert.ok(html.includes("id=\"gc-runner-1\"")&&html.includes("id=\"gc-runner-2\"")&&html.includes("id=\"gc-runner-3\""));
 assert.ok(html.includes("id=\"simulate-to-final\""));
 assert.doesNotMatch(html,/gc-other-games|gc-other-scores|gc-round-progress/);
 assert.doesNotMatch(ui,/gc-other-scores|gc-round-progress|gc-other-game/);
 assert.match(ui,/\$\("simulate-to-final"\)\?\.addEventListener\("click"/);
});


test("liga: organiza clasificación compacta en dos grupos y elimina secciones de eventos",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8"),css=fs.readFileSync("css/manager-ui.css","utf8");
 for(const tab of ["classification","leaders","awards","history"])assert.ok(html.includes('data-league-tab="'+tab+'"'));
 for(const panel of ["league-panel-classification","league-panel-leaders","league-panel-awards","league-panel-history"])assert.ok(html.includes('id="'+panel+'"'));
 assert.ok(html.includes('id="standings-a"'));assert.ok(html.includes('id="standings-b"'));
 assert.ok(html.includes('id="league-leaders"'));assert.ok(html.includes('id="season-awards-current"'));assert.ok(html.includes('id="league-palmares"'));
 assert.ok(html.includes('id="postseason-panel"'));
 assert.ok(html.includes('id="hall-of-fame"'));assert.ok(html.includes('id="retired-players"'));assert.ok(html.includes('id="retired-search"'));assert.doesNotMatch(html,/id="event-history"/);
 assert.ok(ui.includes('data-leader-group'));assert.ok(ui.includes('data-leader-metric'));assert.ok(ui.includes('slice(0,10)'));
 assert.ok(ui.includes('renderLeaguePalmares();renderAwards();'));assert.ok(ui.includes("is-user-team"));assert.ok(ui.includes('standings-"+group.toLowerCase()'));
 assert.ok(css.includes(".league-groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))"));assert.ok(css.includes('.league-tab-panel[hidden]'));
});


test("liga: los manejadores toleran paneles retirados del HTML",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8");
 new vm.Script(ui,{filename:"js/ui.js"});
 for(const id of ["retired-search","retired-count","retired-players","hall-of-fame"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(html,/id="event-history"/);
 assert.ok(ui.includes('if(!$("retired-search")||!$("retired-count")||!$("retired-players")||!$("hall-of-fame"))return;'));
 assert.ok(ui.includes('const root=$("midseason-event");if(!root)return;'));
 for(const id of ["retired-search","retired-players","hall-of-fame","event-history","midseason-event"])assert.ok(ui.includes('$("'+id+'")?.addEventListener'));
});


test("Gamecast ofrece pausas más largas para seguir cada jugada y consultar estadísticas",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8");
 assert.ok(html.includes("Lenta · 1,8 s"));
 assert.ok(html.includes("Normal · 0,9 s"));
 assert.ok(html.includes("Rápida · 0,35 s"));
 assert.ok(html.includes("Ultra-rápida · 0,05 s"));
 assert.ok(html.includes('data-speed="ultra"'));
 assert.ok(html.includes('id="key-pause-toggle"'));
 assert.ok(ui.includes('slow:1800,normal:900,fast:350,ultra:50'));
 assert.ok(html.includes('id="gc-next-round"'));
 assert.ok(ui.includes('async function completeRemainingRoundAsync('));
 assert.ok(ui.includes('document.addEventListener("visibilitychange"'));
 assert.ok(ui.includes('window.addEventListener("pagehide"'));
 assert.ok(ui.includes("renderGamecast();renderLiveScoreboard();"));
});

test("festival: aumenta la probabilidad de jonrón y conserva ventaja para los bateadores de poder",()=>{
 const e=engine(); 
 const expected=[[40,.315],[50,.34],[60,.365],[70,.39],[80,.415],[90,.44],[0,.25],[100,.465]];
 expected.forEach(([power,chance])=>assert.ok(Math.abs(e.derbyHomeRunChance(power)-chance)<1e-12,`probabilidad incorrecta para poder ${power}`));
 let seed=20261215;
 const originalRandom=Math.random;
 try{
  Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const swings=20000,power=70,chance=e.derbyHomeRunChance(power);
  let homeRuns=0;
  for(let i=0;i<swings;i++)if(Math.random()<chance)homeRuns++;
  const observed=homeRuns/swings;
  assert.ok(observed>chance-.015&&observed<chance+.015,"La frecuencia simulada debe aproximarse a la probabilidad configurada");
 }finally{Math.random=originalRandom;}
});

test("festival: permite simular automáticamente todas las rondas y archiva un único campeón",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
 const result=e.simulateDerby(s);
 assert.ok(result.champion);
 assert.equal(s.midseasonBreak.phase,"all-star");
 assert.equal(s.midseasonBreak.derby.history.length,7);
 assert.equal(s.derbyHistory.length,1);
 assert.equal(s.teams.flatMap(t=>t.players).filter(p=>(p.derbyTitles||0)>0).length,1);
});

test("Juego de Estrellas: se puede jugar lanzamiento a lanzamiento, guardar y reanudar sin tocar estadísticas oficiales",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
 finishDerby(e,s);
 const recordsBefore=JSON.stringify(s.teams.map(t=>({id:t.id,wins:t.wins,losses:t.losses,stats:t.playerStats})));
 const session=e.startAllStarGame(s);
 assert.equal(session.exhibition,true);
 assert.equal(session.track,false);
 const original=Math.random;Math.random=()=>0;
 let step;try{step=e.advanceAllStarGame(s,{pitchByPitch:true});}finally{Math.random=original;}
 assert.ok(step.session.lastPitchEvent);
 const pitcherId=session.pendingAtBat.pitcherId,batterId=session.pendingAtBat.batterId;
 session.pendingAtBat.outcome="SO";session.pendingAtBat.pitches=["STRIKE","STRIKE","IN_PLAY"];session.pendingAtBat.pitchIndex=0;session.pendingAtBat.balls=0;session.pendingAtBat.strikes=0;session.pendingAtBat.dynamicPitching=false;
 for(let i=0;i<3;i++)e.advanceAllStarGame(s,{pitchByPitch:true});
 assert.equal(session.gamePitching[pitcherId].K,1);
 assert.equal(session.gamePitching[pitcherId].IPouts,1);
 assert.ok(batterId);
 assert.equal(s.round,76);
 assert.equal(JSON.stringify(s.teams.map(t=>({id:t.id,wins:t.wins,losses:t.losses,stats:t.playerStats}))),recordsBefore);
 e.save(s);
 const resumed=e.load();
 assert.ok(resumed.midseasonBreak.allStar.session);
 const result=e.simulateAllStarGame(resumed);
 assert.ok(["A","B","T"].includes(result.winner));
 assert.ok(result.innings>=9);
 assert.equal(resumed.midseasonBreak.completed,true);
 assert.equal(resumed.allStarHistory.length,1);
 assert.equal(resumed.round,76);
 assert.equal(JSON.stringify(resumed.teams.map(t=>({id:t.id,wins:t.wins,losses:t.losses,stats:t.playerStats}))),recordsBefore);
 assert.equal(resumed.teams.flatMap(t=>t.players).filter(p=>(p.allStarSelections||0)>0).length,50);
 assert.equal(resumed.teams.flatMap(t=>t.players).reduce((n,p)=>n+(p.allStarMvp||0),0),1);
});

test("Juego de Estrellas: coloca corredor fantasma en segunda desde la décima entrada",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);finishDerby(e,s);
 const session=e.startAllStarGame(s);session.inning=10;session.half="T";session.halfState={outs:0,bases:[null,null,null],unearnedRunners:[]};
 const step=e.advanceAllStarGame(s,{pitchByPitch:true});
 const runnerId=step.session.extraRunnerId;
 assert.ok(runnerId);
 assert.equal(step.session.extraRunnerHalfKey,"10:T");
});

test("Juego de Estrellas: un empate tras 12 entradas se archiva sin ganador artificial",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);finishDerby(e,s);
 const session=e.startAllStarGame(s);session.inning=13;session.half="T";session.homeRuns=1;session.awayRuns=1;session.halfState={outs:0,bases:[null,null,null],unearnedRunners:[]};session.pendingAtBat=null;
 const result=e.advanceAllStarGame(s,{pitchByPitch:false});
 assert.equal(result.session.result.winner,"T");assert.equal(result.eventResult.winner,"T");assert.equal(result.eventResult.innings,12);
});

test("Juego de Estrellas: la simulación automática y la interactiva comparten resultado y no duplican premios",()=>{
 const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
 finishDerby(e,s);
 e.startAllStarGame(s);
 const result=e.simulateAllStarGame(s);
 assert.ok(result.mvp.playerId);
 assert.equal(s.midseasonBreak.allStar.awardsApplied,true);
 assert.equal(s.allStarHistory.length,1);
 assert.throws(()=>e.simulateAllStarGame(s),/ya se disputó/i);
 assert.equal(s.allStarHistory.length,1);
});

test("Juego de Estrellas: Grupo A es local y Grupo B visitante en el Gamecast",()=>{
 const e=engine(),s=e.newState();s.round=76;e.startMidseasonBreak(s);e.simulateDerby(s);e.startAllStarGame(s);
 assert.equal(s.gameSession.homeId,"allstar-A");assert.equal(s.gameSession.awayId,"allstar-B");
 const ui=fs.readFileSync("js/ui.js","utf8");assert.ok(ui.includes("id=allstar-start"));assert.ok(ui.includes("Jugar Juego de Estrellas en Gamecast"));
});

test("economía: el estado financiero del club es la fuente de verdad",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 club.finance.cash=123456;s.economy={cash:999999};
 const finance=e.economyReady(s);
 assert.equal(finance.cash,123456);
 assert.equal(s.economy,club.finance);
});
test("Festival: abrir Gamecast activa el modo inmersivo como el Juego de Estrellas",()=>{
 const ui=fs.readFileSync("js/ui.js","utf8");
 const handler=ui.slice(ui.indexOf('if(id==="derby-watch-gamecast")'),ui.indexOf('if(id==="allstar-start")'));
 assert.ok(handler.includes("renderGamecast();setGamecastMode(true);startAutoplay();"),"el botón del Festival debe abrir la pantalla inmersiva");
});

test("Festival de Cuadrangulares: el Gamecast dibuja el diamante y el marcador del bateador",()=>{
 const ui=fs.readFileSync("js/ui.js","utf8");
 assert.ok(ui.includes("derby-field-panel"));
 assert.ok(ui.includes("gc-diamond derby-diamond"));
 assert.ok(ui.includes("CUADRANGULARES"));
 assert.ok(ui.includes("OUTS"));
 const navigation=fs.readFileSync("js/manager-navigation.js","utf8");
 assert.ok(ui.includes("window.PM_RENDER_CLUB_FINANCE=renderClubFinance"));
 assert.ok(navigation.includes("window.PM_RENDER_CLUB_FINANCE?.()"));
});
test("finanzas: consolida los 152 partidos de la última jornada en un solo balance",()=>{
 const e=engine(),s=e.newState(),season=s.season,club=s.teams.find(team=>team.id===s.userTeamId),startingCash=club.finance.cash;
 s.round=s.schedule.length-1;
 s.teams.forEach(team=>{
  team.finance.currentSeason={season,revenue:100000,gate:40000,merchandise:3000,sponsorship:57000,payroll:65000,upkeep:12000,scouting:0,profit:23000,homeGames:75,awayGames:76,attendanceTotal:120000};
 });
 e.simulateRound(s);
 for(const team of s.teams){
  const reports=team.finance.financialHistory.filter(item=>item.season===season);
  assert.equal(reports.length,1,"cada club debe tener un único balance de la temporada");
  assert.equal(reports[0].homeGames+reports[0].awayGames,152,"el balance debe incluir los 152 partidos");
  assert.equal(team.finance.currentSeason,null,"el balance activo debe archivarse al cerrar la temporada regular");
 }
 assert.notEqual(club.finance.cash,startingCash,"el presupuesto debe reflejar los ingresos y gastos de la última jornada");
});
test("demanda de entradas: el precio óptimo queda por debajo de C$ 250",()=>{
 const e=engine();
 assert.ok(e.ticketDemandFactor(140)*140>e.ticketDemandFactor(250)*250);
});
test("Gamecast: recurre a un abridor de reserva cuando se agotan los relevistas",()=>{
 const e=engine(),s=e.newState(),session=e.startGameSession(s,s.schedule[0][0]);
 const defense=s.teams.find(team=>team.id===session.homeId),ps=session.pitchingState[defense.id];
 const current=defense.players.find(player=>player.role==="pitcher"&&player.position==="RP");
 const emergencyStarter=defense.players.find(player=>player.role==="pitcher"&&player.position==="SP"&&player.id!==current?.id&&(!player.injury||Number(player.injury.gamesRemaining)<=0));
 assert.ok(current&&emergencyStarter);
 ps.pitcherId=current.id;ps.manual=false;ps.pitches=35;ps.pitchesByPitcher={[current.id]:35};
 ps.used=defense.players.filter(player=>player.role==="pitcher"&&player.position!=="SP").map(player=>player.id);
 session.inning=8;session.half="T";session.pendingAtBat=null;
 const original=Math.random;Math.random=()=>.99;
 try{e.advanceGameSession(s,{pitchByPitch:true});}finally{Math.random=original;}
 const entered=defense.players.find(player=>player.id===session.lastPitchEvent.pitcherId);
 assert.ok(entered&&entered.position==="SP"&&entered.role==="pitcher","debe entrar un abridor de reserva");
 assert.notEqual(entered.id,current.id,"no debe reingresar el relevista sustituido");
 assert.ok(!entered.injury||Number(entered.injury.gamesRemaining)<=0,"el abridor de reserva debe estar sano");
 assert.ok(ps.used.includes(entered.id),"el abridor de reserva debe quedar registrado como utilizado al entrar");
 assert.equal(ps.pitchesByPitcher[entered.id],1,"el contador del abridor de reserva debe incluir únicamente el lanzamiento realizado tras entrar");
 assert.equal(e.selectPitcher(defense,8,0,session.pitchingState).id,entered.id,"el abridor de emergencia debe permanecer en el montículo mientras siga descansado");
});
test("Gamecast: vuelve a evaluar la fatiga de un cerrador de emergencia",()=>{
 const e=engine(),s=e.newState(),team=s.teams.find(item=>item.id===s.userTeamId);
 const current=team.players.find(player=>player.role==="pitcher"&&player.position==="RP");
 const emergencyCloser=team.players.find(player=>player.role==="pitcher"&&player.position==="CP");
 const reserveStarter=team.players.find(player=>player.role==="pitcher"&&player.position==="SP");
 assert.ok(current&&emergencyCloser&&reserveStarter);
 team.players.filter(player=>player.role==="pitcher"&&player.position==="SP").forEach(player=>{player.injury={gamesRemaining:2,label:"Leve"};});
 const pitchers=team.players.filter(player=>player.role==="pitcher");
 const ps={pitcherId:current.id,manual:false,pitches:35,pitchesByPitcher:{[current.id]:35},used:pitchers.filter(player=>player.id!==emergencyCloser.id&&player.id!==reserveStarter.id).map(player=>player.id)};
 const pitchingState={[team.id]:ps};
 const entered=e.selectPitcher(team,8,0,pitchingState);
 assert.equal(entered.id,emergencyCloser.id,"debe entrar el cerrador cuando todos los abridores están lesionados y el resto del bullpen está agotado");
 assert.equal(ps.emergencyArmId,emergencyCloser.id,"el cerrador debe quedar marcado como brazo de emergencia");
 delete reserveStarter.injury;
 emergencyCloser.pitchingFatigue=80;
 const next=e.selectPitcher(team,8,0,pitchingState);
 assert.equal(next.id,reserveStarter.id,"al fatigarse el cerrador de emergencia, debe reevaluarse y entrar un abridor disponible");
});
test("cambios en vivo: el motor rechaza relevistas, bateadores y defensores lesionados",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 const game=s.schedule[0].find(item=>item.home===club.id||item.away===club.id);
 e.startGameSession(s,game);
 const reliever=club.bullpen[0];club.players.find(p=>p.id===reliever).injury={gamesRemaining:2,label:"Leve"};
 s.gameSession.half=game.home===club.id?"T":"B";
 assert.throws(()=>e.changeGamePitcher(s,club.id,reliever),/lesionado/i);
 const bench=club.bench[0];club.players.find(p=>p.id===bench).injury={gamesRemaining:2,label:"Leve"};
 s.gameSession.half=game.home===club.id?"B":"T";
 assert.throws(()=>e.changeGameBatter(s,club.id,bench),/lesionado/i);
 s.gameSession.half=game.home===club.id?"T":"B";
 assert.throws(()=>e.changeGameDefender(s,club.id,"LF",bench),/lesionado/i);
});
test("Gamecast: cuenta los partidos de cada plantilla para la elegibilidad tras un traspaso",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0][0],session=e.startGameSession(s,game);
 const home=s.teams.find(team=>team.id===game.home),away=s.teams.find(team=>team.id===game.away);
 const homeGames=home.players.map(player=>player.seasonTeamGames[home.id]||0),awayGames=away.players.map(player=>player.seasonTeamGames[away.id]||0);
 session.inning=9;session.half="B";session.homeRuns=1;session.awayRuns=0;
 session.halfState={outs:2,bases:[null,null,null],unearnedRunners:[]};
 session.pendingAtBat={batterId:home.lineup[0],pitcherId:session.pitchingState[away.id].pitcherId,balls:0,strikes:0,pitchCount:0};
 s.roundSessions.forEach(item=>{if(item!==session)item.result={homeRuns:0,awayRuns:0,winner:"test"};});
 e.advanceGameSession(s,{pitchByPitch:false});
 assert.ok(session.result,"El Gamecast debe cerrar el partido");
 assert.ok(home.players.every((player,index)=>(player.seasonTeamGames[home.id]||0)===homeGames[index]+1));
 assert.ok(away.players.every((player,index)=>(player.seasonTeamGames[away.id]||0)===awayGames[index]+1));
});

test("traspasos: partidas antiguas conservan el cómputo aproximado de juegos de cada club",()=>{
 const e=engine(),s=e.newState(),buyer=s.teams.find(team=>team.id===s.userTeamId),seller=s.teams.find(team=>team.id!==buyer.id),incoming=seller.players.find(player=>seller.bench.includes(player.id)&&buyer.players.some(other=>other.role===player.role&&other.position===player.position)),outgoing=buyer.players.find(player=>buyer.bench.includes(player.id)&&player.role===incoming.role&&player.position===incoming.position);
 assert.ok(incoming&&outgoing);
 seller.wins=8;seller.losses=4;buyer.wins=2;buyer.losses=3;
 seller.playerStats[incoming.id]={G:10,PA:40,AB:35,H:12,HR:2,RBI:8};
 delete incoming.seasonTeamGames;
 e.economyReady(s).cash=100000000;
 e.buyPlayer(s,incoming.id,outgoing.id);
 const game=s.schedule[0].find(item=>item.home===buyer.id||item.away===buyer.id);
 e.play(s,game);
 const row=statsModule().playerRows(s.teams).find(item=>item.player.id===incoming.id);
 assert.equal(row.teamGames,13,"suma los 12 juegos históricos estimados del vendedor y el nuevo juego del comprador");
 e.newSeason(s);
 assert.equal(incoming.seasonHistory.at(-1).teamGames[seller.id],12);
 assert.equal(incoming.seasonHistory.at(-1).teamGames[buyer.id],1);
});

test("traspasos: las estadísticas quedan en el club que las produjo y el jugador conserva el total agregado",()=>{
 const e=engine(),s=e.newState(),buyer=s.teams.find(team=>team.id===s.userTeamId),seller=s.teams.find(team=>team.id!==buyer.id),incoming=seller.players.find(player=>seller.bench.includes(player.id)&&buyer.players.some(other=>other.role===player.role&&other.position===player.position)),outgoing=buyer.players.find(player=>buyer.bench.includes(player.id)&&player.role===incoming.role&&player.position===incoming.position);
 assert.ok(incoming&&outgoing);
 seller.playerStats[incoming.id]={G:10,PA:40,AB:35,H:12,HR:2,RBI:8};
 buyer.playerStats[outgoing.id]={G:20,PA:70,AB:60,H:15,HR:1,RBI:7};
 incoming.seasonTeamGames={[seller.id]:20};
 e.economyReady(s).cash=100000000;
 e.buyPlayer(s,incoming.id,outgoing.id);
 assert.equal(seller.playerStats[incoming.id].H,12);
 assert.equal(buyer.playerStats[outgoing.id].H,15);
 assert.equal(Number(buyer.playerStats[incoming.id].H)||0,0);
 const PM_STATS=statsModule(),rows=PM_STATS.playerRows(s.teams);
 assert.equal(PM_STATS.teamTotals(seller).H,12);assert.equal(PM_STATS.teamTotals(buyer).H,15);
 assert.equal(rows.find(row=>row.player.id===incoming.id).stats.H,12);
 assert.equal(rows.find(row=>row.player.id===outgoing.id).stats.H,15);
 assert.equal(rows.find(row=>row.player.id===incoming.id).team.id,buyer.id);
 const buyerGame=s.schedule[0].find(game=>game.home===buyer.id||game.away===buyer.id);
 e.play(s,buyerGame);
 assert.equal(incoming.seasonTeamGames[buyer.id],1);
 buyer.playerStats[incoming.id]={G:5,PA:20,AB:18,H:7,HR:1,RBI:4};
 e.newSeason(s);
 assert.equal(incoming.seasonHistory.at(-1).stats.H,19);
 assert.equal(incoming.seasonHistory.at(-1).teamSplits.length,2);
 assert.equal(incoming.seasonHistory.at(-1).teamGames[seller.id],20);assert.equal(incoming.seasonHistory.at(-1).teamGames[buyer.id],1);
});

test("mercado: permite elegir quién sale y conserva alineación y rotación",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(t=>t.id===s.userTeamId);
 const outgoing=club.players.find(p=>p.role==="position"&&club.bench.includes(p.id));
 const incoming={...outgoing,id:"test-free-agent",name:"Agente de prueba",bornAs:"free-agent",freeAgent:true};
 s.freeAgents.push(incoming);
 const lineup=JSON.stringify(club.lineup),rotation=JSON.stringify(club.rotation);
 const result=e.buyPlayer(s,incoming.id,outgoing.id);
 assert.equal(result.replaced,outgoing.name);
 assert.ok(club.players.some(p=>p.id===incoming.id));
 assert.ok(club.bench.includes(incoming.id));
 assert.ok(!club.bench.includes(outgoing.id));
 assert.equal(JSON.stringify(club.lineup),lineup);
 assert.equal(JSON.stringify(club.rotation),rotation);
});
test("playoffs: avanzan la rotación y conservan victorias de temporada regular para la asistencia",()=>{
 const e=engine(),s=e.newState();
 for(const group of ["A","B"])s.teams.filter(t=>t.group===group).forEach((t,i)=>{t.wins=60-i*5;t.losses=16+i*5;});
 s.round=152;e.startPlayoffs(s);
 const q=s.postseason.series[0],high=s.teams.find(t=>t.id===q.highSeed),low=s.teams.find(t=>t.id===q.lowSeed);
 const highWins=high.wins,lowWins=low.wins,highStarter=high.nextStarter,lowStarter=low.nextStarter;
 const fatigueBefore=[high,low].map(t=>t.players.filter(p=>p.role==="pitcher").reduce((n,p)=>n+(p.pitchingFatigue||0),0));
 const original=Math.random;let seed=123456789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 try{e.simulatePostseasonGame(s,q.id);}finally{Math.random=original;}
 assert.equal(high.wins,highWins);assert.equal(low.wins,lowWins);
 assert.equal(high.nextStarter,(highStarter+1)%high.rotation.length);
 assert.equal(low.nextStarter,(lowStarter+1)%low.rotation.length);
 const fatigueAfter=[high,low].map(t=>t.players.filter(p=>p.role==="pitcher").reduce((n,p)=>n+(p.pitchingFatigue||0),0));
 assert.ok(fatigueAfter.some((value,index)=>value>fatigueBefore[index]));
});
test("UI: la postemporada, guardado y actualizaciones en vivo no requieren render completo por lanzamiento",()=>{
 const html=fs.readFileSync("index.html","utf8"),ui=fs.readFileSync("js/ui.js","utf8"),nav=fs.readFileSync("js/manager-navigation.js","utf8"),engineSource=fs.readFileSync("js/engine.js","utf8");
 assert.ok(html.includes('id="postseason-panel"'));
 assert.ok(html.includes('id="export-save"'));assert.ok(html.includes('id="import-save"'));
 assert.ok(ui.includes('data-postseason-action="start"'));assert.ok(ui.includes('data-postseason-action="series"'));
 assert.ok(ui.includes('setSelectOptions('));assert.ok(ui.includes('if(primary?.result||result.roundCompleted)persistState();'));
 assert.ok(!ui.includes('PM_ENGINE.save(state);render();}catch(err){stopAutoplay();'));
 assert.match(engineSource,/function save\(s\)\{[\s\S]*?const isQuotaError=error=>[\s\S]*?newsArchive\.splice\(0,removeCount\)[\s\S]*?return true;/);
 assert.ok(nav.includes('document.body.style.visibility="";'));
});

test("récords: se actualizan al cerrar la temporada y solo se anuncian nuevas marcas superiores",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],player=club.players[0];
 s.records.players.H={metric:"H",label:"Hits",playerId:"old-player",playerName:"Récord anterior",teamId:club.id,teamName:club.name,value:150,season:s.season-1};
 s.records.players.HR={metric:"HR",label:"Jonrones",playerId:"old-player",playerName:"Récord anterior",teamId:club.id,teamName:club.name,value:50,season:s.season-1};
 s.records.teams.HR={metric:"HR",label:"Jonrones",teamId:club.id,teamName:club.name,value:50,season:s.season-1};
 club.playerStats[player.id]={G:76,PA:400,AB:300,H:200,HR:50,BB:80,SO:60,TB:350};
 s.round=152;
 const previousSeason=s.season;e.newSeason(s);
 assert.equal(s.records.players.H.playerId,player.id);
 assert.equal(s.records.players.H.value,200);
 assert.equal(s.records.players.H.season,previousSeason);
 assert.equal(s.records.players.HR.season,previousSeason-1);
 const allNews=[...(s.news||[]),...(s.newsArchive||[])];
 assert.ok(allNews.some(item=>item.message.includes("récord histórico")&&item.playerIds.includes(player.id)));
 assert.ok(!allNews.some(item=>item.playerIds?.includes(player.id)&&item.message.toLocaleLowerCase("es").includes("cuadrangulares")));
});


test("Gamecast: las etiquetas distinguen jonrones, dobles y triples con carreras",()=>{
 const ui=fs.readFileSync("js/ui.js","utf8"),start=ui.indexOf("function gamecastPlayLabel(p){"),end=ui.indexOf("\n}\nwindow.PM_GAMECAST_PLAY_LABEL",start);
 assert.ok(start>=0&&end>start,"La función pura gamecastPlayLabel debe estar disponible en ui.js");
 const label=vm.runInNewContext(ui.slice(start,end+2)+";gamecastPlayLabel",{});
 assert.equal(label({outcome:"HR",runsScored:1}),"¡JONRÓN!");
 assert.equal(label({outcome:"HR",runsScored:2}),"¡JONRÓN DE 2 CARRERAS!");
 assert.equal(label({outcome:"HR",runsScored:3}),"¡JONRÓN DE 3 CARRERAS!");
 assert.equal(label({outcome:"HR",runsScored:4}),"¡GRAND SLAM!");
 assert.equal(label({outcome:"3B",runsScored:1}),"¡TRIPLE! · 1 carrera");
 assert.equal(label({outcome:"2B",runsScored:2}),"¡DOBLE! · 2 carreras");
 assert.equal(label({outcome:"1B",runsScored:1}),"¡CARRERA ANOTADA!");
});

test("Gamecast: conserva el número de jornada y limita noticias individuales a partidos del usuario",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[s.round][0],session=e.startGameSession(s,game);
 assert.equal(session.roundNumber,s.round+1);
 const source=fs.readFileSync("js/engine.js","utf8");
 assert.ok(source.includes("if(h.id===state.userTeamId||a.id===state.userTeamId)addNews"));
 assert.ok(source.includes("function standings(s,group=null)"));
 assert.ok(source.includes("function teamCurrentStreak(state,teamId)"));
});


test("cambios en vivo: el emergente puede venir de la banca aunque tenga otra posición",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId),session=e.startGameSession(s,game),club=s.teams.find(team=>team.id===s.userTeamId),battingHalf=club.id===session.awayId?"T":"B";
 session.half=battingHalf;
 const slot=0,outgoingId=club.lineup[slot],outgoing=club.players.find(player=>player.id===outgoingId),incoming=club.players.find(player=>club.bench.includes(player.id)&&player.position!==outgoing.position);
 assert.ok(incoming,"Debe existir un suplente de posición distinta");
 const opponent=s.teams.find(team=>team.id===(club.id===session.homeId?session.awayId:session.homeId)),pitcherId=session.pitchingState[opponent.id].pitcherId;
 session.pendingAtBat={batterId:outgoingId,pitcherId,balls:0,strikes:0,pitchCount:0};
 const result=e.changeGameBatter(s,club.id,incoming.id);
 assert.equal(result.outgoing,outgoing.name);
 assert.equal(club.lineup[slot],incoming.id);
 assert.equal(session.pendingAtBat.batterId,incoming.id);
});

test("cambios en vivo: reemplazar al designado no exige una posición defensiva",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId),session=e.startGameSession(s,game),club=s.teams.find(team=>team.id===s.userTeamId);
 session.half=club.id===session.awayId?"T":"B";
 const slot=club.lineup.findIndex(id=>!Object.values(club.fielding||{}).includes(id));
 assert.ok(slot>=0,"La alineación debe contener un designado sin puesto defensivo");
 const outgoingId=club.lineup[slot],incoming=club.players.find(player=>club.bench.includes(player.id));
 assert.ok(incoming);
 const opponent=s.teams.find(team=>team.id===(club.id===session.homeId?session.awayId:session.homeId));
 session.pendingAtBat={batterId:outgoingId,pitcherId:session.pitchingState[opponent.id].pitcherId,balls:0,strikes:0,pitchCount:0};
 const result=e.changeGameBatter(s,club.id,incoming.id);
 assert.equal(result.position,"DH");
 assert.equal(club.lineup[slot],incoming.id);
 assert.ok(!Object.values(club.fielding).includes(incoming.id),"El emergente del DH no debe ocupar un puesto defensivo");
});

test("cambios en vivo: cambiar lanzador mientras mi equipo batea no altera el turno rival",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0].find(item=>item.home===s.userTeamId||item.away===s.userTeamId),session=e.startGameSession(s,game),club=s.teams.find(team=>team.id===s.userTeamId);
 session.half=club.id===session.awayId?"T":"B";
 const opponent=s.teams.find(team=>team.id===(club.id===session.homeId?session.awayId:session.homeId)),pending={batterId:opponent.lineup[0],pitcherId:session.pitchingState[opponent.id].pitcherId,balls:2,strikes:1,pitchCount:3,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0};
 session.pendingAtBat=pending;
 const reliever=club.bullpen.find(id=>!session.pitchingState[club.id].used.includes(id)&&id!==session.pitchingState[club.id].pitcherId);
 assert.ok(reliever);
 const before=JSON.stringify(session.pendingAtBat);
 assert.equal(e.changeGamePitcher(s,club.id,reliever),true);
 assert.equal(session.pitchingState[club.id].pitcherId,reliever);
 assert.equal(JSON.stringify(session.pendingAtBat),before);
});

test("Gamecast: restaura la alineación y la defensa al finalizar el partido",()=>{
 const e=engine(),s=e.newState(),game=s.schedule[0].find(item=>item.home===s.userTeamId),session=e.startGameSession(s,game),club=s.teams.find(team=>team.id===s.userTeamId);
 const lineupBefore=club.lineup.slice(),fieldingBefore={...club.fielding},incoming=club.players.find(player=>club.bench.includes(player.id));
 session.half="B";session.inning=9;session.homeRuns=1;session.awayRuns=0;session.halfState={outs:2,bases:[null,null,null],unearnedRunners:[]};
 session.pendingAtBat={batterId:club.lineup[0],pitcherId:session.pitchingState[game.away].pitcherId,balls:0,strikes:0,pitchCount:0};
 e.changeGameBatter(s,club.id,incoming.id);
 assert.notDeepEqual(club.lineup,lineupBefore);
 s.roundSessions.forEach(item=>{if(item!==session)item.result={homeRuns:0,awayRuns:0,winner:"test"};});
 e.advanceGameSession(s,{pitchByPitch:false});
 assert.ok(session.result,"El partido debe finalizar mediante el motor");
 assert.deepEqual(club.lineup,lineupBefore);
 assert.deepEqual({...club.fielding},fieldingBefore);
 assert.deepEqual([...club.removedPlayers],[]);
 assert.deepEqual([...club.bench],[...club.players.filter(player=>player.role==="position"&&!lineupBefore.includes(player.id)).map(player=>player.id)]);
});


function liveSubstitutionHarness(){
 const ui=fs.readFileSync("js/ui.js","utf8");
 const start=ui.indexOf("function applyLiveGameChange(change){");
 const end=ui.indexOf("\nfunction relieve()",start);
 assert.ok(start>=0&&end>start,"applyLiveGameChange debe existir en la interfaz");
 const source=ui.slice(start,end).trim();
 const events=[],timeouts=[],elements={"game-result":{textContent:""},"changes-sheet":{close(){events.push("close");}}};
 const context={
  state:{roundSessions:[{result:null}]},changesWasRunning:true,
  $(id){return elements[id]||null;},
  stopAutoplay(){events.push("stop");},
  persistState(){events.push("save");return true;},
  render(){events.push("render");},
  setGamecastMode(value){events.push("mode:"+value);},
  startAutoplay(){events.push("resume");},
  setTimeout(fn,delay){timeouts.push({fn,delay});events.push("defer");},
  updateAutoplayButton(){events.push("update-controls");}
 };
 const apply=vm.runInNewContext("("+source+")",context);
 return {apply,context,events,timeouts,elements};
}

test("Gamecast: cada tipo de sustitución completa el flujo y programa la reanudación",()=>{
 for(const label of ["relevo","bateador emergente","defensor"]){
  const h=liveSubstitutionHarness();
  h.apply(()=>{h.events.push("change:"+label);return "Cambio "+label+" realizado.";});
  assert.deepEqual(h.events,["stop","change:"+label,"save","close","render","mode:true","defer"],label);
  assert.equal(h.elements["game-result"].textContent,"Cambio "+label+" realizado.");
  assert.equal(h.context.changesWasRunning,false);
  assert.equal(h.timeouts.length,1);
  assert.equal(h.timeouts[0].delay,0);
  assert.ok(!h.events.includes("resume"),"la reanudación debe esperar al siguiente ciclo del navegador");
  h.timeouts[0].fn();
  assert.equal(h.events.at(-1),"resume");
 }
});

test("Gamecast: un error al validar la sustitución no deja la interfaz sin respuesta",()=>{
 const h=liveSubstitutionHarness();
 h.apply(()=>{throw new Error("Jugador no disponible");});
 assert.deepEqual(h.events,["stop","update-controls"]);
 assert.equal(h.elements["game-result"].textContent,"Jugador no disponible");
 assert.equal(h.context.changesWasRunning,false);
 assert.equal(h.timeouts.length,0);
});

test("Gamecast: el flujo de sustitución solo reanuda si queda un partido pendiente",()=>{
 const h=liveSubstitutionHarness();
 h.context.state.roundSessions[0].result={homeRuns:2,awayRuns:1};
 h.apply(()=>{h.events.push("change");return "Cambio realizado.";});
 assert.deepEqual(h.events,["stop","change","save","close","render","mode:true"]);
 assert.equal(h.timeouts.length,0);
});


test("carreras limpias: earnedOuts y UER sobreviven guardar y reanudar Gamecast",()=>{
 let saved=null;
 const storage={getItem(){return saved;},setItem(key,value){saved=value;}};
 const e=engine(storage),state=e.newState(),game=state.schedule[0].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 state.userTeamId=game.home;
 e.startGameSession(state,game);
 const session=state.gameSession;
 session.dynamicPitching=false;
 const offense=state.teams.find(team=>team.id===game.away),defense=state.teams.find(team=>team.id===game.home);
 const runner=offense.players.find(player=>player.id===offense.lineup[0]);
 session.halfState={outs:1,bases:[null,null,runner],unearnedRunners:[]};
 session.pendingAtBat={batterId:offense.lineup[1],pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"ERR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const originalRandom=Math.random;
 try{
  // El escenario valida earned runs; se desactiva el robo aleatorio de bases.
  Math.random=()=>.999;
  let step=e.advanceGameSession(state,{pitchByPitch:true});
  assert.equal(step.runs,1);
  assert.equal(session.halfState.earnedOuts,2);
  assert.equal(session.halfState.unearnedAllRuns,false);
  e.save(state);
  const loaded=e.load(),resumed=loaded.gameSession,loadedDefense=loaded.teams.find(team=>team.id===defense.id),loadedOffense=loaded.teams.find(team=>team.id===offense.id);
  assert.equal(resumed.halfState.earnedOuts,2);
  assert.equal(resumed.halfState.unearnedAllRuns,false);
  const onBaseIds=new Set(resumed.halfState.bases.filter(Boolean).map(player=>player.id));
  const homer=loadedOffense.players.find(player=>player.role==="position"&&!onBaseIds.has(player.id));
  resumed.pendingAtBat={batterId:homer.id,pitcherId:resumed.pitchingState[loadedDefense.id].pitcherId,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
  step=e.advanceGameSession(loaded,{pitchByPitch:true});
  assert.equal(step.runs,2);
  assert.equal(resumed.lastPlay.earnedRuns,1);
  assert.equal(resumed.lastPlay.pitcherRunCredits.reduce((total,item)=>total+item.UER,0),1);
  assert.equal(resumed.lastPlay.pitcherRunCredits.reduce((total,item)=>total+item.ER,0),1);
 }finally{Math.random=originalRandom;}
});


test("carreras limpias: el corredor automático de entradas extras es UER sin sumar outs hipotéticos",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[0].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 state.userTeamId=game.home;e.startGameSession(state,game);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===game.away),defense=state.teams.find(team=>team.id===game.home);
 const automaticRunner=offense.players.find(player=>player.id===offense.lineup[0]);
 const batter=offense.players.find(player=>player.id===offense.lineup[1]);
 session.inning=10;session.half="T";
 session.halfState={outs:0,bases:[null,automaticRunner,null],unearnedRunners:[automaticRunner.id],earnedOuts:0,unearnedAllRuns:false};
 const activePitcher=e.selectPitcher(defense,10,0,session.pitchingState,1);
 session.pendingAtBat={batterId:batter.id,pitcherId:activePitcher.id,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0,dynamicPitching:false};
 const originalRandom=Math.random;let randomCalls=0;
 Math.random=()=>randomCalls++===0?0.999999:0;
 let step;
 try{step=e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=originalRandom;}
 assert.equal(step.runs,2);
 assert.equal(session.lastPlay.earnedRuns,1);
 assert.equal(session.lastPlay.pitcherRunCredits.reduce((total,item)=>total+item.UER,0),1);
 assert.equal(session.lastPlay.pitcherRunCredits.reduce((total,item)=>total+item.ER,0),1);
 assert.equal(session.halfState.earnedOuts,0,"el corredor automático no representa un out hipotético");
 assert.equal(session.halfState.unearnedAllRuns,false);
});


test("carreras limpias: un corredor marcado UER deja de arrastrar esa marca cuando es eliminado",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[0].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 state.userTeamId=game.home;e.startGameSession(state,game);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===game.away);
 const runner=offense.players.find(player=>player.id===offense.lineup[1]);runner.attributes.speed=60;
 session.halfState={outs:0,bases:[runner,null,null],unearnedRunners:[runner.id],earnedOuts:0,unearnedAllRuns:false};
 session.forcedBattedBall="ground";
 const original=Math.random,rolls=[0,.75,.5,0];Math.random=()=>rolls.shift()??.99;
 try{e.advanceGameSession(state);}finally{Math.random=original;}
 assert.equal(session.halfState.outs,2);
 assert.equal(session.halfState.bases[0],null);
 assert.equal(session.halfState.unearnedRunners.includes(runner.id),false);
});


test("apelaciones: un tercer out por fuerza anula todas las carreras",()=>{
 const e=engine();
 const result=e.evaluateAppealThirdOut({type:"base_appeal",forceOut:true,sequence:9},2,[{sequence:2},{sequence:7}]);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{valid:true,reason:null,thirdOut:true,thirdOutType:"force",runsAllowed:0});
});

test("apelaciones: un tercer out de tiempo conserva solo carreras anteriores a la apelación",()=>{
 const e=engine();
 const result=e.evaluateAppealThirdOut({type:"base_appeal",forceOut:false,sequence:5},2,[{sequence:2},{sequence:4},{sequence:8}]);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{valid:true,reason:null,thirdOut:true,thirdOutType:"timing",runsAllowed:2});
});

test("apelaciones: sin evidencia de fuerza o secuencia no resuelve el tercer out",()=>{
 const e=engine();
 assert.equal(e.evaluateAppealThirdOut({type:"base_appeal"},2,[{sequence:1}]).reason,"incomplete_third_out_evidence");
 assert.equal(e.evaluateAppealThirdOut({type:"base_appeal",forceOut:false,sequence:3},2,[{sequence:"1"}]).reason,"invalid_scoring_events");
});

test("apelaciones: una apelación que no es el tercer out no anula carreras",()=>{
 const e=engine();
 const result=e.evaluateAppealThirdOut({type:"base_appeal",forceOut:false,sequence:5},1,[{sequence:2},{sequence:7}]);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{valid:true,reason:null,thirdOut:false,thirdOutType:null,runsAllowed:2});
});


test("apelaciones: el plato cuenta como cuarta base en recorridos de anotación",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"runner-home",fromBase:3,expectedBases:[4],basesTouched:[],missedBases:[4],toBase:null,scored:true}]};
 assert.equal(e.validateBaseAppeal(play,"runner-home",4,1).valid,true);
 assert.equal(e.validateBaseAppeal(play,"runner-home",4,1).reason,null);
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),JSON.stringify([{runnerId:"runner-home",base:4,thirdOut:false}]));
});

test("apelaciones: rechaza el plato si el corredor sí lo tocó",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"runner-home",fromBase:3,expectedBases:[4],basesTouched:[4],missedBases:[],scored:true}]};
 assert.equal(e.validateBaseAppeal(play,"runner-home",4,1).reason,"base_was_touched");
 assert.equal(JSON.stringify(e.getBaseAppealCandidates(play,1)),"[]");
});

test("apelaciones: una acción defensiva puede apelar el plato con evidencia válida",()=>{
 const e=engine(),play={runnerPathEvents:[{runnerId:"runner-home",fromBase:3,expectedBases:[4],basesTouched:[],missedBases:[4],scored:true}]};
 const action={type:"touch_missed_base",runnerId:"runner-home",ballControl:{fielderId:"catcher",sequence:7},baseTouch:{fielderId:"catcher",base:4,sequence:8}};
 const result=e.validateBaseAppealAction(play,action,["catcher"],2);
 assert.equal(result.valid,true);
 assert.equal(result.base,4);
 assert.equal(result.thirdOut,true);
});


test("apelaciones: el constructor de recorridos detecta bases requeridas sin evidencia de toque",()=>{
 const e=engine();
 const path=e.buildRunnerPathEvent("runner-1",1,[2,4],true);
 assert.deepEqual(JSON.parse(JSON.stringify(path)),{runnerId:"runner-1",fromBase:1,expectedBases:[2,3,4],basesTouched:[2,4],missedBases:[3],toBase:null,scored:true});
});

test("apelaciones: el constructor conserva recorridos completos y rechaza evidencia fuera de ruta",()=>{
 const e=engine();
 const complete=e.buildRunnerPathEvent("runner-2",2,[3,4],true);
 assert.deepEqual(JSON.parse(JSON.stringify(complete)),{runnerId:"runner-2",fromBase:2,expectedBases:[3,4],basesTouched:[3,4],missedBases:[],toBase:null,scored:true});
 assert.equal(e.buildRunnerPathEvent("runner-3",2,[1,3],true),null);
 assert.equal(e.buildRunnerPathEvent("runner-4",4,[4],true),null);
});



test("apelaciones: una omisión simulada de primera base puede ser apelada y registrada como out",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[0].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 state.userTeamId=game.home;e.startGameSession(state,game);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===game.away),defense=state.teams.find(team=>team.id===game.home);
 const batter=offense.players.find(player=>player.id===offense.lineup[0]),pitcherId=session.pitchingState[defense.id].pitcherId;
 session.halfState={outs:0,bases:[null,null,null],unearnedRunners:[]};
 session.forceMissedBaseAppeal=true;
 session.pendingAtBat={batterId:batter.id,pitcherId,outcome:"1B",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const original=Math.random;Math.random=()=>.99;
 try{e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=original;}
 const play=session.lastPlay;
 assert.equal(play.outcome,"OUT");
 assert.equal(play.appealEvent.type,"base_appeal");
 assert.equal(play.appealEvent.runnerId,batter.id);
 assert.equal(play.appealEvent.base,1);
 assert.equal(play.appealEvent.thirdOut,false);
 assert.equal(play.outsAfter,1);
 assert.deepEqual(JSON.parse(JSON.stringify(play.runnerPathEvents[0].missedBases)),[1]);
 assert.equal(play.basesAfter[0],null);
 assert.equal(play.outEvents.some(item=>item.cause==="base_appeal"&&item.isBatter),true);
 assert.equal(offense.playerStats[batter.id].H,0);
 assert.equal(offense.playerStats[batter.id].AB,1);
 assert.equal(defense.playerStats[pitcherId].HA,0);
 const actionEvents=play.defensiveActionEvents.filter(item=>item.type.startsWith("appeal_"));
 assert.equal(actionEvents.length,2);
 assert.ok(actionEvents[0].sequence<actionEvents[1].sequence&&actionEvents[1].sequence<play.appealEvent.sequence);
 assert.equal(new Set([...play.runnerPathEvents,...play.defensiveActionEvents].map(item=>item.sequence)).size,play.runnerPathEvents.length+play.defensiveActionEvents.length);
});

test("Gamecast: las carreras y recorridos tienen secuencias únicas y ordenables",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[0].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 state.userTeamId=game.home;e.startGameSession(state,game);
 const session=state.gameSession,offense=state.teams.find(team=>team.id===game.away);
 const runners=offense.lineup.slice(1,4).map(id=>offense.players.find(player=>player.id===id));
 session.halfState={outs:0,bases:runners,unearnedRunners:[]};
 const defense=state.teams.find(team=>team.id===game.home);
 session.pendingAtBat={batterId:offense.lineup[0],pitcherId:session.pitchingState[defense.id].pitcherId,outcome:"HR",pitches:["IN_PLAY"],pitchIndex:0,balls:0,strikes:0,pitchCount:0};
 const original=Math.random;Math.random=()=>.99;
 try{e.advanceGameSession(state,{pitchByPitch:true});}finally{Math.random=original;}
 const play=session.lastPlay,events=[...play.scoringEvents,...play.runnerPathEvents,...play.defensiveActionEvents];
 assert.equal(play.scoringEvents.length,4);
 assert.equal(play.runnerPathEvents.length,4);
 assert.equal(new Set(events.map(event=>event.sequence)).size,events.length);
 for(const score of play.scoringEvents){
  const path=play.runnerPathEvents.find(event=>event.runnerId===score.runnerId);
  assert.ok(path);
  assert.ok(score.sequence<path.sequence);
 }
 assert.equal(play.sequenceCount,Math.max(...events.map(event=>event.sequence)));
});


test("gamecast: las pausas naturales se calculan al cambiar de entrada, con jonrón y bases llenas",()=>{
 const e=engine(),session={inning:4,half:"T",homeRuns:2,awayRuns:1,playSequence:8,lastPlay:{outcome:"HR"},halfState:{outs:0,bases:["r1","r2","r3"]},pitchingState:{home:{pitcherId:"p1",pitchesByPitcher:{p1:65}}},homeId:"home",awayId:"away"};
 const previous={inning:3,half:"B",playSequence:7,outs:2,bases:[false,false,false],pitcherId:"p1",pitches:64,homeRuns:1,awayRuns:1};
 const timing=e.gamecastTiming(session,previous);
 assert.equal(timing.delay,8000);
 assert.equal(timing.reasons.length,4);
 assert.ok(timing.reasons.some(reason=>reason.includes("Cambio de entrada")));
 assert.ok(timing.reasons.some(reason=>reason.includes("montículo")));
 assert.ok(timing.reasons.some(reason=>reason.includes("Cuadrangular")));
 assert.ok(timing.reasons.some(reason=>reason.includes("Bases llenas")));
});
test("gamecast: la novena cerrada añade 1,5 segundos",()=>{
 const e=engine(),session={inning:9,half:"T",homeRuns:4,awayRuns:3,halfState:{outs:0,bases:[null,null,null]},pitchingState:{home:{pitcherId:"p1",pitchesByPitcher:{p1:40}}},homeId:"home",awayId:"away"};
 const timing=e.gamecastTiming(session,{inning:8,half:"B",playSequence:12,outs:2,bases:[false,false,false],pitcherId:"p1",pitches:39,homeRuns:4,awayRuns:3});
 assert.equal(timing.delay,4500);
 assert.ok(timing.reasons.some(reason=>reason.includes("Novena entrada")));
});
test("gamecast: las pausas clave detectan entradas decisivas, pitcher de 80 lanzamientos y bases llenas",()=>{
 const e=engine(),session={inning:7,half:"T",homeRuns:5,awayRuns:4,playSequence:21,halfState:{outs:1,bases:["r1","r2","r3"]},pitchingState:{home:{pitcherId:"p1",pitchesByPitcher:{p1:81}}},homeId:"home",awayId:"away"};
 const previous={inning:6,half:"B",playSequence:20,outs:2,bases:[false,false,false],pitcherId:"p1",pitches:80,homeRuns:5,awayRuns:4};
 const pauses=e.gamecastKeyPause(session,previous);
 assert.ok(pauses.some(item=>item.key==="inning:7:T"));
 assert.ok(pauses.some(item=>item.key.startsWith("close:7:T:")));
 assert.ok(pauses.some(item=>item.key==="pitcher:p1:80"));
 assert.ok(pauses.some(item=>item.key.startsWith("bases:7:T:")));
 assert.equal(e.gamecastKeyPause(session,e.gamecastSnapshot(session)).length,0);
});

 
test("Juego de Estrellas: se abre en Gamecast y asigna el control al grupo del club del usuario",()=>{
 const e=engine(),initial=e.newState(),groupB=initial.teams.find(team=>team.group==="B"),s=e.newState(groupB.id);
 s.round=76;e.startMidseasonBreak(s);e.simulateDerby(s);
 assert.equal(s.midseasonBreak.phase,"all-star");
 e.startAllStarGame(s);
 assert.equal(s.gamecastEvent,"all-star");
 assert.equal(s.gamecastUserTeamId,"allstar-B");
 assert.equal(s.gameSession,s.midseasonBreak.allStar.session);
 const controlled=s.gamecastTeams.find(team=>team.id==="allstar-B"),pitching=s.gameSession.pitchingState["allstar-B"],reliever=controlled.bullpen.find(id=>id!==pitching.pitcherId&&!(pitching.used||[]).includes(id)&&!(controlled.players.find(player=>player.id===id)?.injury?.gamesRemaining));
 if(reliever)assert.equal(e.changeGamePitcher(s,"allstar-B",reliever),true);
 let guard=0;
 while(s.midseasonBreak.phase==="all-star"&&guard++<1000)e.advanceGameSession(s,{pitchByPitch:false});
 assert.equal(s.midseasonBreak.completed,true);
 assert.equal(s.gamecastEvent,"all-star-finished");
 assert.ok(s.gameSession.result);
});

test("Festival de cuadrangulares: avanza automáticamente desde Gamecast sin controles manuales",()=>{
 const e=engine(),s=e.newState();s.round=76;e.startMidseasonBreak(s);
 e.startDerbyGamecast(s);
 let guard=0;
 while(s.midseasonBreak.phase==="derby"&&guard++<10000)e.advanceDerbyGamecast(s);
 assert.ok(guard<10000);
 assert.equal(s.gamecastEvent,"derby-finished");
 assert.equal(s.midseasonBreak.phase,"all-star");
 assert.ok(s.gamecastEventResult?.champion);
});

test("calendario: fecha y hora del schedule llegan a la sesión Gamecast",()=>{
 const e=engine(),state=e.newState(),game=state.schedule[state.round].find(item=>item.home===state.userTeamId||item.away===state.userTeamId);
 assert.ok(game.date);assert.ok(game.startTime);
 const session=e.startGameSession(state,game);
 assert.equal(session.date,game.date);assert.equal(session.startTime,game.startTime);
 const ui=fs.readFileSync("js/ui.js","utf8");
 assert.ok(ui.includes("formatGameDate(session)"));assert.ok(ui.includes("formatGameTime(session.startTime)"));
});
test("playoffs: el partido del club usuario se juega en Gamecast y registra resultado y finanzas",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 s.round=152;
 const userPeers=s.teams.filter(team=>team.group===club.group&&team.id!==club.id);club.wins=55;club.losses=97;userPeers.forEach((team,index)=>{team.wins=index===0?60:50-index*3;team.losses=152-team.wins;});
 s.teams.filter(team=>team.group!==club.group).forEach((team,index)=>{team.wins=60-index*5;team.losses=152-team.wins;});
 const finance=e.economyReady(s),cashBefore=finance.cash;
 e.startPlayoffs(s);
 const series=s.postseason.series.find(item=>item.highSeed===club.id||item.lowSeed===club.id);
 assert.ok(series);
 e.startPostseasonGameSession(s,series.id);
 assert.equal(s.gamecastEvent,"postseason");
 assert.equal(s.gameSession.homeId===club.id||s.gameSession.awayId===club.id,true);
 let guard=0;
 while(!s.gameSession.result&&guard++<5000)e.advanceGameSession(s,{pitchByPitch:false});
 assert.ok(s.gameSession.result);
 assert.equal(series.games.length,1);
 assert.ok(finance.cash>cashBefore);
 const playoffPlayers=club.players.filter(player=>Object.values(player.postseasonStats||{}).some(value=>Number(value)>0));
 assert.ok(playoffPlayers.length>0);
 assert.ok(Object.values(club.recentPitcherUsage||{}).some(entry=>(entry.games||[]).some(game=>game.appearances>0)),"el Gamecast de playoffs debe conservar la carga de bullpen en el club");
 playoffPlayers.forEach(player=>{
  assert.equal(player.postseasonStatsIntegrated,true);
  const line=club.playerStats[player.id]||{};
  Object.entries(player.postseasonStats).forEach(([key,value])=>assert.ok((Number(line[key])||0)>=Number(value)));
 });
});

test("simular una fecha actualiza finanzas y la interfaz persiste el resultado",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),finance=e.economyReady(s),before=finance.cash;
 storage.value=null;e.simulateRound(s);
 assert.notEqual(finance.cash,before,"la fecha debe mover la caja del club");
 assert.equal(s.round,1);
 assert.equal(storage.value,null,"el motor no debe saltarse la protección de guardado de la interfaz");
 const ui=fs.readFileSync("js/ui.js","utf8"),start=ui.indexOf('$("simulate-day").addEventListener("click"'),end=ui.indexOf('\n$("club-finances")',start);
 assert.ok(start>=0&&end>start&&ui.slice(start,end).includes("persistState()"));
});

test("iniciar la siguiente temporada suma el premio y la interfaz persiste el balance",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState(),finance=e.economyReady(s);
 s.round=152;s.teams.forEach((team,index)=>{team.wins=152-index;team.losses=index;});
 const before=finance.cash;storage.value=null;e.newSeason(s);
 assert.equal(s.season,2028);
 assert.ok(finance.cash>before,"el premio deportivo debe sumarse al efectivo");
 assert.equal(storage.value,null,"newSeason no debe escribir fuera de la protección de la interfaz");
 const ui=fs.readFileSync("js/ui.js","utf8"),start=ui.indexOf('$("postseason-panel")?.addEventListener("click"'),end=ui.indexOf('\n$("autoplay-toggle")',start);
 const handler=ui.slice(start,end);assert.ok(handler.includes("PM_ENGINE.newSeason(state)"));assert.ok(handler.includes("persistState();render();"));
});

 
test("el mercado incluye todas las posiciones y permite filtrar cada una",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 const samples={C:club.players.find(player=>player.position==="C"),"1B":club.players.find(player=>player.position==="1B"),"2B":club.players.find(player=>player.position==="2B"),"3B":club.players.find(player=>player.position==="3B"),SS:club.players.find(player=>player.position==="SS"),OF:club.players.find(player=>player.position==="OF"),SP:club.players.find(player=>player.position==="SP"),RP:club.players.find(player=>player.position==="RP")};
 Object.entries(samples).forEach(([position,player],index)=>{if(!player)return;s.freeAgents.push({...player,id:"market-test-"+position,bornAs:"academy",freeAgent:true,status:"free-agent",academyTeamId:null});});
 const positions=["C","1B","2B","3B","SS","OF","SP","RP"];
 positions.forEach(position=>{
  const matches=e.marketListings(s,1000,position);
  assert.ok(matches.every(player=>player.position===position), "el filtro "+position+" no debe mezclar posiciones");
 });
});

test("academia: si solo hay dos prospectos compatibles para cuatro retiros, completa las otras plazas con regens",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId),original=Math.random;
 try{
  Math.random=()=>.99;
  club.players.forEach(player=>{player.age=25;player.retirementAge=99;});
  e.newSeason(s);
  const prospects=s.freeAgents.filter(player=>player.bornAs==="academy"&&player.academyTeamId===club.id);
  assert.ok(prospects.length>=2);
  const veterans=club.players.filter(player=>player.role==="position").slice(0,4);
  assert.equal(veterans.length,4);
  const role=veterans[0].role,position=veterans[0].position;
  veterans.forEach(player=>{player.role=role;player.position=position;player.age=35;player.retirementAge=36;});
  prospects.forEach((player,index)=>{player.role=role;player.position=position;player.overall=70-index;player.potential=80-index;});
  const selected=prospects.slice(0,2),selectedIds=new Set(selected.map(player=>player.id));
  s.freeAgents=s.freeAgents.filter(player=>player.bornAs!=="academy"||player.academyTeamId!==club.id||selectedIds.has(player.id));
  const before=club.players.length;
  e.newSeason(s);
  const promoted=club.players.filter(player=>player.promotedFromAcademy);
  const regens=club.players.filter(player=>player.bornAs==="regen"&&player.age>=18&&player.age<=22);
  assert.equal(club.players.length,before,"la plantilla debe conservar sus plazas");
  assert.equal(promoted.length,2,"solo deben ascender los dos prospectos disponibles");
  assert.ok(selected.every(player=>promoted.some(item=>item.id===player.id)));
  assert.ok(regens.length>=2,"las dos vacantes restantes deben cubrirse con regens");
  assert.equal(new Set(club.players.map(player=>player.id)).size,club.players.length,"no debe haber IDs duplicados");
 }finally{Math.random=original;}
});

test("estadios IA: un contendiente con demanda y presupuesto invierte y respeta los recintos compartidos",()=>{
 const e=engine(),s=e.newState(),roll=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;};
 let candidate=null;
 for(const club of s.teams){
  if(club.id===s.userTeamId||s.teams.some(team=>team.id===s.userTeamId&&team.stadiumId===club.stadiumId)||s.teams.filter(team=>team.stadiumId===club.stadiumId).length!==1)continue;
  s.teams.filter(team=>team.group===club.group).forEach(team=>{
   team.wins=team.id===club.id?100:0;team.losses=team.id===club.id?0:100;team.popularity=80;
   team.players.forEach(player=>{player.age=25;player.overall=80;player.potential=Math.max(80,Number(player.potential)||80);player.retirementAge=99;});
  });
  const window=e.aiClubWindowProfile(club,s),capacity=Number(club.stadium.capacity)||5000,capacityNeed=1-capacity/50000;
  const priority=Math.max(0,Math.min(.28,.04+(window.groupRank<=2?.14:.04)+.08+capacityNeed*.04));
  if(window.window==="contend"&&roll(s.season+":"+club.id+":stadium-priority")<priority){candidate=club;break;}
 }
 assert.ok(candidate,"debe existir un contendiente de IA seleccionado para invertir");
 s.teams.forEach(club=>{club.finance.cash=100000000;club.players.forEach(player=>{player.retirementAge=99;});});
 const stadium=candidate.stadium,shared=s.teams.filter(club=>club.stadiumId===candidate.stadiumId),beforeLevel=stadium.upgradeLevel||0,beforeCash=candidate.finance.cash;
 e.newSeason(s);
 assert.equal(stadium.upgradeLevel,beforeLevel+1);
 assert.equal(stadium.capacity,Math.min(50000,(stadium.baseCapacity||5000)+(beforeLevel+1)*1000));
 assert.ok(candidate.finance.cash<beforeCash);
 assert.ok(shared.every(club=>club.stadium.capacity===stadium.capacity),"todos los clubes que comparten recinto deben ver el mismo aforo");
 assert.equal(stadium.lastUpgradeSeason,s.season-1,"la inversión debe quedar registrada en la temporada que acaba de cerrarse");
});

test("rivalidades históricas: aparecen en la interfaz del club antes de jugarse",()=>{
 const e=engine(),s=e.newState();
 const boer=e.clubRivalries(s,"club-boer");
 assert.equal(boer.length,1);
 assert.equal(boer[0].rivalName,"Dantos");
 assert.equal(boer[0].games,0);
 assert.equal(boer[0].label,"Rivalidad histórica");
 assert.equal(boer[0].historicImportance,9);
 const leon=e.clubRivalries(s,"club-leon");
 assert.equal(leon.length,2);
 assert.ok(leon.every(item=>item.historic&&item.games===0));
});
test("rivalidades históricas: migra partidas guardadas sin perder el historial previo",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),s=e.newState();
 const rivalry=s.rivalries.find(item=>item.historicImportance===9);
 delete rivalry.historic;delete rivalry.historicImportance;
 rivalry.games=4;rivalry.regularGames=4;rivalry.winsA=3;rivalry.winsB=1;
 rivalry.runsA=18;rivalry.runsB=11;
 rivalry.meetings=[{key:"legacy-game",season:2026,round:12,stage:"regular",homeId:rivalry.teamAId,awayId:rivalry.teamBId,homeRuns:5,awayRuns:2,winnerId:rivalry.teamAId}];
 storage.value=JSON.stringify(s);
 const loaded=e.load(),migrated=loaded.rivalries.find(item=>item.teamAId===rivalry.teamAId&&item.teamBId===rivalry.teamBId);
 assert.ok(migrated.historic);
 assert.equal(migrated.historicImportance,9);
 assert.equal(migrated.games,4);
 assert.equal(migrated.winsA,3);
 assert.equal(migrated.winsB,1);
 assert.equal(migrated.runsA,18);
 assert.equal(migrated.runsB,11);
 assert.equal(migrated.meetings.length,1);
 assert.equal(e.clubRivalries(loaded,rivalry.teamAId).find(item=>item.rivalId===rivalry.teamBId).historicImportance,9);
});

test("rosters: las plantillas regeneradas conservan ratings válidos fuera del índice inicial",()=>{
 const rosters=ratingsModule(),team={id:"club-regression",name:"Club de prueba"},seasonIndex=3+2028*17;
 const base=rosters.build(team,seasonIndex%20),later=rosters.build(team,seasonIndex);
 assert.equal(later.length,25);
 later.forEach((player,index)=>{
  assert.ok(Number.isFinite(player.overall)&&player.overall>=40&&player.overall<=99,"OVR válido en jugador "+index);
  assert.ok(Number.isFinite(player.potential)&&player.potential>=player.overall&&player.potential<=99,"potencial válido en jugador "+index);
  Object.entries(player.attributes).forEach(([key,value])=>assert.ok(Number.isFinite(value)&&value>=0&&value<=99,key+" válido en jugador "+index));
  assert.equal(player.overall,base[index].overall,"la banda de ratings debe reutilizar el índice estable del equipo");
 });
});

test("retiro masivo: un club lleno de veteranos reemplaza toda la plantilla sin perder posiciones ni duplicar IDs",()=>{
 const e=engine(),s=e.newState(),club=s.teams.find(team=>team.id===s.userTeamId);
 s.teams.forEach(team=>team.players.forEach(player=>{player.age=25;player.retirementAge=99;}));
 const previous=club.players.map(player=>({id:player.id,role:player.role,position:player.position}));
 const previousIds=new Set(previous.map(player=>player.id));
 s.freeAgents=(s.freeAgents||[]).filter(player=>!(player.bornAs==="academy"&&(player.academyTeamId===club.id||(!player.academyTeamId&&club.id===s.userTeamId))));
 club.players.forEach(player=>{player.age=35;player.retirementAge=36;});
 const original=Math.random;Math.random=()=>.5;
 try{e.newSeason(s);}finally{Math.random=original;}
 const retired=s.retiredPlayers.filter(player=>previousIds.has(player.id));
 assert.equal(retired.length,previous.length,"los 25 veteranos deben quedar archivados");
 assert.equal(club.players.length,previous.length,"el club debe conservar sus 25 plazas");
 assert.ok(club.players.every(player=>player.bornAs==="regen"),"sin prospectos compatibles, las vacantes deben cubrirse con jóvenes generados");
 assert.ok(club.players.every(player=>player.age>=18&&player.age<=22),"los reemplazos deben ser jóvenes");
 assert.equal(new Set(club.players.map(player=>player.id)).size,club.players.length,"no debe haber IDs duplicados en la plantilla");
 assert.ok(club.players.every(player=>!previousIds.has(player.id)),"ningún veterano retirado debe seguir activo");
 const counts=items=>items.reduce((map,item)=>{const key=item.role+":"+item.position;map[key]=(map[key]||0)+1;return map;},{});
 assert.deepEqual(counts(club.players),counts(previous),"debe conservarse la distribución de roles y posiciones");
 const allIds=s.teams.flatMap(team=>team.players.map(player=>player.id));
 assert.equal(new Set(allIds).size,allIds.length,"no debe haber IDs duplicados entre clubes");
});


test("retiro simultáneo: todos los clubes reemplazan a sus veteranos sin compartir IDs",()=>{
 const e=engine(),s=e.newState(),original=Math.random;
 const before=s.teams.map(club=>({id:club.id,count:club.players.length,players:club.players.map(player=>({id:player.id,role:player.role,position:player.position}))}));
 const retiredIds=new Set(before.flatMap(club=>club.players.map(player=>player.id)));
 s.freeAgents=(s.freeAgents||[]).filter(player=>player.bornAs!=="academy");
 s.teams.forEach(club=>club.players.forEach(player=>{player.age=35;player.retirementAge=36;}));
 Math.random=()=>.5;
 try{e.newSeason(s);}finally{Math.random=original;}
 const retired=s.retiredPlayers.filter(player=>retiredIds.has(player.id));
 assert.equal(retired.length,before.reduce((total,club)=>total+club.count,0),"todos los veteranos deben quedar archivados");
 const active=s.teams.flatMap(club=>club.players);
 assert.equal(active.length,before.reduce((total,club)=>total+club.count,0),"la liga debe conservar todas las plazas");
 assert.equal(new Set(active.map(player=>player.id)).size,active.length,"no debe haber IDs duplicados entre equipos");
 before.forEach(previous=>{
  const club=s.teams.find(team=>team.id===previous.id);
  assert.equal(club.players.length,previous.count,"cada club debe conservar su plantilla");
  assert.ok(club.players.every(player=>player.bornAs==="regen"&&player.age>=18&&player.age<=22),"sin prospectos, cada vacante debe recibir un regen joven");
  const counts=items=>items.reduce((map,item)=>{const key=item.role+":"+item.position;map[key]=(map[key]||0)+1;return map;},{});
  assert.deepEqual(counts(club.players),counts(previous.players),"cada club debe conservar sus roles y posiciones");
 });
});

test("managers: los candidatos llegan con trayectoria previa determinista y coherente",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0],first=e.selectManagerCandidate(club,s.season,77),again=e.selectManagerCandidate(club,s.season,77);
 assert.ok(first.career.games>=152);
 assert.equal(first.career.games,first.career.wins+first.career.losses);
 assert.ok(first.career.seasonsManaged.length>=1);
 assert.ok(first.career.seasonsManaged.every((year,index,years)=>index===0||year>years[index-1]));
 assert.ok(first.career.championships>=0&&first.career.championships<=3);assert.equal(first.career.championshipSeasons.length,first.career.championships);
 assert.deepEqual(JSON.parse(JSON.stringify(first.career)),JSON.parse(JSON.stringify(again.career)));
});
test("managers: la contratación pondera ajuste táctico y trayectoria profesional",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const experienced={skills:{bullpenManagement:70,offensiveStrategy:70,playerDevelopment:70},career:{games:1200,wins:780,losses:420,championships:3,seasonsManaged:[1,2,3,4,5,6,7,8]}};
 const novice={skills:{bullpenManagement:70,offensiveStrategy:70,playerDevelopment:70},career:{games:152,wins:76,losses:76,championships:0,seasonsManaged:[8]}};
 assert.ok(e.managerCandidateScore(club,experienced)>e.managerCandidateScore(club,novice));
 assert.ok(e.managerCandidateScore(club,novice)>=e.managerCandidateFit(club,novice)*.72+20*.2+50*.08);
});

test("managers: los objetivos de directiva influyen en la reputación de candidatos",()=>{
 const e=engine(),s=e.newState(),club=s.teams[0];
 const base={skills:{bullpenManagement:70,offensiveStrategy:70,playerDevelopment:70},career:{games:760,wins:418,losses:342,championships:1,seasonsManaged:[1,2,3,4,5]}};
 const achiever={...base,career:{...base.career,boardObjectives:[1,2,3,4,5].map(season=>({season,met:true}))}};
 const underperformer={...base,career:{...base.career,boardObjectives:[1,2,3,4,5].map(season=>({season,met:false}))}};
 assert.ok(e.managerCandidateScore(club,achiever)>e.managerCandidateScore(club,underperformer));
 const noHistory={...base,career:{...base.career,boardObjectives:[]}};
 assert.ok(e.managerCandidateScore(club,noHistory)>e.managerCandidateScore(club,underperformer));
});


test("Gamecast: el control y el conteo modifican la distribución de cada lanzamiento",()=>{
 const e=engine(),batter={attributes:{contact:70,eye:70}},accurate={attributes:{control:90,velocity:70,movement:75}},wild={attributes:{control:35,velocity:70,movement:75}};
 const neutral=e.pitchDecisionProfile(accurate,batter,0,0),behind=e.pitchDecisionProfile(accurate,batter,3,0),wildProfile=e.pitchDecisionProfile(wild,batter,0,0),twoStrikes=e.pitchDecisionProfile(accurate,batter,0,2);
 assert.ok(wildProfile.ball>neutral.ball,"un control bajo debe aumentar la proporción de bolas");
 assert.ok(behind.strike>neutral.strike,"con tres bolas el lanzador debe atacar más la zona");
 assert.ok(twoStrikes.strike>neutral.strike,"con dos strikes debe aumentar la presión de strike");
});
test("Gamecast: cada lanzamiento puede terminar el turno por conteo o poner la pelota en juego",()=>{
 const e=engine(),pitcher={attributes:{control:65,velocity:65,movement:65}},batter={attributes:{contact:65,power:65}};
 assert.equal(e.nextRealPitch(pitcher,batter,3,0,0),"BALL");
 assert.equal(e.nextRealPitch(pitcher,batter,0,2,.999),"IN_PLAY");
 assert.equal(e.chooseBattedBallOutcome({homer:.2,triple:.05,double:.15,single:.3,errorChance:.05,singleEnd:.7},.01),"HR");
});


test("pitchers: el repertorio es individual, persistente y mantiene velocidades distintas por lanzamiento",()=>{
 const e=engine(),club=e.newState().teams[0],pitchers=club.players.filter(player=>player.role==="pitcher");
 assert.ok(pitchers.every(player=>Array.isArray(player.pitchRepertoire)&&player.pitchRepertoire.length>=3));
 const pitcher=pitchers[0],repertoire=JSON.parse(JSON.stringify(pitcher.pitchRepertoire));
 const again=e.ensurePitchRepertoire(pitcher);
 assert.equal(JSON.stringify(again),JSON.stringify(repertoire),"el repertorio no debe regenerarse al consultar al jugador");
 assert.ok(again.some(pitch=>pitch.id==="fastball"));
 assert.ok(again.every(pitch=>pitch.mastery>=0&&pitch.mastery<=99));
 const speeds=again.map(pitch=>e.pitchVelocityMph(pitcher,pitch.id));
 assert.ok(speeds.every(speed=>speed>=55&&speed<=105));
 assert.ok(new Set(speeds).size>1,"cada tipo debe reflejar su velocidad propia");
});
test("pitchers: los lanzadores antiguos reciben un repertorio estable y las rectas pierden velocidad con la edad",()=>{
 const e=engine(),legacy={id:"legacy-pitcher-01",role:"pitcher",attributes:{velocity:85,control:70,movement:70}};
 const first=e.ensurePitchRepertoire(legacy),second=e.ensurePitchRepertoire(legacy);
 assert.equal(JSON.stringify(first),JSON.stringify(second));
 const young={id:"aging-pitcher",role:"pitcher",age:31,overall:80,potential:90,attributes:{velocity:90,control:80,movement:80,stamina:80},developmentCeiling:80};
 const veteran=JSON.parse(JSON.stringify(young));veteran.age=35;
 e.developPlayer(young,2027,1);e.developPlayer(veteran,2027,1);
 assert.ok(veteran.attributes.velocity<young.attributes.velocity,"el pitcher veterano debe sufrir un desgaste físico mayor");
});
test("Gamecast: el evento registra tipo y velocidad del lanzamiento real",()=>{
 const e=engine(),s=e.newState(),session=e.startGameSession(s,s.schedule[0][0]);
 e.advanceGameSession(s,{pitchByPitch:true});
 const pitch=session.lastPitchEvent;
 assert.ok(pitch);
 assert.ok(pitch.pitchType);
 assert.ok(pitch.pitchLabel);
 assert.ok(pitch.pitchSpeed>=55&&pitch.pitchSpeed<=105);
});


test("Gamecast: el control y movimiento propios del lanzamiento modifican su perfil",()=>{
 const e=engine(),pitcher={role:"pitcher",attributes:{velocity:85,control:60,movement:60},pitchRepertoire:[
  {id:"fastball",label:"Recta",velocityOffset:0,control:92,movement:88,mastery:90},
  {id:"curveball",label:"Curva",velocityOffset:-8,control:38,movement:35,mastery:55}
 ]},batter={attributes:{contact:65,eye:65}};
 const fastball=e.pitchDecisionProfile(pitcher,batter,0,0,"fastball"),curve=e.pitchDecisionProfile(pitcher,batter,0,0,"curveball");
 assert.notDeepEqual(fastball,curve,"los lanzamientos del mismo pitcher no deben compartir un perfil idéntico");
 assert.ok(e.pitchVelocityMph(pitcher,"fastball")>e.pitchVelocityMph(pitcher,"curveball"));
});


test("Gamecast receives engine-generated batted-ball flight coordinates",()=>{
 const e=engine();
 const right=e.createBattedBallFlight({bats:"D"},"HR",null,.1);
 const left=e.createBattedBallFlight({bats:"Z"},"HR",null,.1);
 const single=e.createBattedBallFlight({bats:"D"},"1B",null,.1);
 assert.equal(right.direction,"left","un bateador derecho debe poder halar hacia el jardín izquierdo");
 assert.equal(left.direction,"right","un bateador zurdo debe poder halar hacia el jardín derecho");
 assert.ok(right.y<90,"un jonrón debe terminar en la zona profunda");
 assert.ok(single.y>=119&&single.y<=145,"un sencillo debe terminar en zona menos profunda");
 assert.ok(right.x>=42&&right.x<=338&&right.y>=42&&right.y<=190);
 assert.equal(e.createBattedBallFlight({bats:"D"},"BB",null,.1),null);
});


test("batted-ball visualization does not consume simulation randomness",()=>{
 const e=engine(),original=Math.random;
 try{
  Math.random=()=>{throw new Error("visualization must not consume Math.random");};
  const first=e.createBattedBallFlight({id:"batter-1",bats:"D"},"HR","fly");
  const second=e.createBattedBallFlight({id:"batter-1",bats:"D"},"HR","fly");
  assert.deepEqual(first,second,"the same play must always produce the same visual flight");
 }finally{Math.random=original;}
});

test("IA de alineación: construye nueve titulares y prioriza velocidad y contacto en los dos primeros puestos",()=>{
 const e=engine(),positions=["C","1B","2B","3B","SS","OF","OF","OF","DH"];
 const players=positions.map((position,index)=>({id:"h"+index,role:"position",position,overall:65,attributes:{contact:55,power:55,speed:52,defense:60}}));
 players[5].attributes={contact:94,power:55,speed:96,defense:72};players[5].overall=82;
 players[6].attributes={contact:90,power:58,speed:91,defense:70};players[6].overall=80;
 const team={id:"cpu",players,lineup:[],fielding:{},bench:[]};
 const built=e.buildCpuLineup(team,{throws:"D"},"human");
 assert.equal(built.lineup.length,9);assert.equal(new Set(team.lineup).size,9);
 const firstTwo=team.lineup.slice(0,2).map(id=>players.find(p=>p.id===id));
 const avg=key=>players.reduce((sum,p)=>sum+p.attributes[key],0)/players.length;
 assert.ok(firstTwo.reduce((sum,p)=>sum+p.attributes.speed,0)/2>avg("speed"));
 assert.ok(firstTwo.reduce((sum,p)=>sum+p.attributes.contact,0)/2>avg("contact"));
 assert.equal(Object.keys(team.fielding).length,8);
});
test("IA de alineación: aplica ventaja de platoon sin sacrificar más de siete puntos de overall",()=>{
 const e=engine(),base=["1B","2B","3B","SS","OF","OF","OF","DH"].map((position,i)=>({id:"base"+i,role:"position",position,bats:"D",overall:65,attributes:{contact:60,power:60,speed:60,defense:65}}));
 const right={id:"catcher-r",role:"position",position:"C",bats:"D",overall:78,attributes:{contact:70,power:65,speed:50,defense:78}};
 const left={id:"catcher-l",role:"position",position:"C",bats:"Z",overall:73,attributes:{contact:70,power:65,speed:50,defense:78}};
 right.recentFormGames=Array.from({length:5},()=>({season:2027,stats:{AB:5,H:3,HR:0,PA:5,BB:0}}));
 left.recentFormGames=Array.from({length:5},()=>({season:2027,stats:{AB:5,H:2,HR:0,PA:5,BB:0}}));
 const team={id:"cpu",players:[right,left,...base],lineup:[],fielding:{},bench:[]};
 e.buildCpuLineup(team,{throws:"D"},"human");
 assert.equal(team.fielding.C,left.id);
 const leftSlot=team.lineup.indexOf(left.id),rightSlot=team.lineup.indexOf(right.id);
 assert.ok(leftSlot>=0&&(rightSlot<0||leftSlot<rightSlot),`una racha moderada no debe anular la ventaja de platoon (left=${leftSlot}, right=${rightSlot})`);
 const other={id:"cpu2",players:[right,left,...base].map(p=>({...p,attributes:{...p.attributes}})),lineup:[],fielding:{},bench:[]};
 e.buildCpuLineup(other,{throws:"Z"},"human");
 assert.equal(other.fielding.C,right.id);
});
test("IA de bullpen: usa un closer fresco en salvamento y reserva el cerrador si va perdiendo temprano",()=>{
 const e=engine(),sp={id:"sp",role:"pitcher",position:"SP",overall:75,pitchingFatigue:80,attributes:{control:70,velocity:70,movement:70,stamina:70}};
 const cp={id:"cp",role:"pitcher",position:"CP",overall:70,pitchingFatigue:5,attributes:{control:70,velocity:70,movement:70,stamina:55}};
 const rp={id:"rp",role:"pitcher",position:"RP",overall:72,pitchingFatigue:8,attributes:{control:72,velocity:72,movement:72,stamina:90}};
 const team={id:"cpu",players:[sp,cp,rp],bullpen:["cp","rp"],rotation:["sp"],currentManager:{skills:{bullpenManagement:85}}};
 const saveState={cpu:{pitcherId:"sp",pitches:20,used:[],pitchesByPitcher:{},outsByPitcher:{}}};
 assert.equal(e.selectPitcher(team,9,2,saveState,0).id,"cp");
 const eighthState={cpu:{pitcherId:"sp",pitches:20,used:[],pitchesByPitcher:{},outsByPitcher:{}}};
 assert.equal(e.selectPitcher(team,8,2,eighthState,0).id,"cp");
 const earlyState={cpu:{pitcherId:"sp",pitches:20,used:[],pitchesByPitcher:{},outsByPitcher:{}}};
 assert.equal(e.selectPitcher(team,3,-4,earlyState,0).id,"rp");
 const recent=e.bullpenDecisionProfile(rp,team.currentManager,7,0,0,{recentPitches:55,recentAppearances:2});
 const rested=e.bullpenDecisionProfile(rp,team.currentManager,7,0,0,{recentPitches:0,recentAppearances:0});
 assert.ok(recent.score<rested.score);
});
test("IA de mercado: el efectivo de un intercambio compensa solo la diferencia de valor entre jugadores",()=>{
 const e=engine();
 const incoming={id:"incoming",age:27,overall:80,potential:84};
 const outgoing={id:"outgoing",age:28,overall:70,potential:72};
 const minimum=e.aiPlayerSaleTerms({players:[incoming],bench:[],bullpen:[]},incoming,"medio").askingPrice;
 const valueOut=e.aiPlayerMarketValue(outgoing);
 assert.equal(e.aiPlayerTradeCash(minimum,outgoing),Math.max(0,minimum-valueOut));
 assert.ok(e.aiPlayerTradeCash(minimum,outgoing)<minimum,"el jugador entregado debe reducir el efectivo necesario");
 const equalValue={id:"equal-value",age:20,overall:95,potential:99};
 assert.equal(e.aiPlayerTradeCash(minimum,equalValue),0,"un jugador de valor suficiente debe evitar un pago adicional");
 assert.equal(e.aiPlayerTradeCash(0,outgoing),0,"nunca debe existir una compensación negativa");
});
test("IA de mercado: clasifica contendientes y reconstrucciones según posición, edad y fuerza",()=>{
 const e=engine(),teams=Array.from({length:10},(_,i)=>({id:"club"+i,group:"A",wins:10-i,losses:i, runsFor:100,runsAgainst:80,players:Array.from({length:25},(_,j)=>({id:"p"+i+"-"+j,age:i===9?32:25,overall:i===9?58:75,potential:i===9?65:82,role:"position"}))}));
 const state={teams};
 const contender=e.aiClubWindowProfile(teams[0],state),rebuild=e.aiClubWindowProfile(teams[9],state);
 assert.equal(contender.window,"contend");assert.equal(rebuild.window,"rebuild");
 assert.ok(rebuild.groupRank>contender.groupRank);
});

test("IA de mercado: una reconstrucción puede negociar veteranos costosos y protege prospectos jóvenes",()=>{
 const e=engine(),club={id:"rebuild",players:[],bench:[],bullpen:[]};
 const veteran={id:"veteran",age:33,overall:86,potential:87,salary:240000,contractYears:1};
 const prospect={id:"prospect",age:21,overall:72,potential:94,salary:45000,contractYears:2};
 assert.equal(e.aiPlayerSaleTerms(club,veteran,"medio").protected,true);
 assert.equal(e.aiPlayerSaleTerms(club,veteran,"rebuild").protected,false);
 assert.equal(e.aiPlayerSaleTerms(club,prospect,"rebuild").protected,true);
});
test("IA competitiva: normaliza la posición de cada club dentro de su propio grupo",()=>{
 const e=engine(),s=e.newState();
 ["A","B"].forEach(group=>{
  const clubs=s.teams.filter(team=>team.group===group);
  clubs.forEach((club,index)=>{club.wins=20-index;club.losses=index;club.runsFor=100;club.runsAgainst=80;});
 });
 const ranks=e.aiCompetitiveRankIndices(s);
 for(const group of ["A","B"]){
  const rows=e.standings(s,group);
  assert.equal(ranks[rows[0].id],0,"el líder de cada grupo debe recibir el mismo rango normalizado");
  assert.equal(ranks[rows.at(-1).id],19,"el último de cada grupo debe recibir el mismo rango normalizado");
  rows.forEach((club,index)=>assert.equal(ranks[club.id],Math.round(index*19/9),club.name));
 }
});
test("IA diaria: prepara alineaciones CPU al crear la jornada y conserva la alineación del usuario",()=>{
 const e=engine(),s=e.newState(),user=s.teams.find(team=>team.id===s.userTeamId),game=s.schedule[0].find(item=>item.home===user.id||item.away===user.id);
 const cpu=s.teams.find(team=>team.id===(game.home===user.id?game.away:game.home)),userLineup=user.lineup.slice();
 const session=e.startGameSession(s,game);
 assert.ok(session);
 assert.deepEqual(user.lineup,userLineup);
 assert.equal(cpu.lineup.length,9);
 assert.equal(new Set(cpu.lineup).size,9);
 assert.equal(Object.keys(cpu.fielding).length,8);
});

test("IA de corrido: el corredor emergente conserva una posición defensiva compatible",()=>{
 const e=engine(),slow={id:"slow",role:"position",position:"OF",overall:65,attributes:{speed:40,defense:55}},fastWrong={id:"fast-2b",role:"position",position:"2B",overall:70,attributes:{speed:99,defense:65}},fastRight={id:"fast-of",role:"position",position:"OF",overall:62,attributes:{speed:82,defense:58}};
 const team={id:"cpu",players:[slow,fastWrong,fastRight],lineup:[slow.id],bench:[fastWrong.id,fastRight.id],fielding:{LF:slow.id}};
 const half={outs:1,bases:[slow,null,null]},session={};
 const change=e.maybeUseCpuPinchRunner({userTeamId:"human"},team,8,1,half,session);
 assert.equal(change.incomingId,fastRight.id,"no debe convertir a un segunda base en jardinero izquierdo");
 assert.equal(team.fielding.LF,fastRight.id);
 const incompatibleOnly={id:"cpu-2",players:[slow,fastWrong],lineup:[slow.id],bench:[fastWrong.id],fielding:{LF:slow.id}};
 const noFitHalf={outs:1,bases:[slow,null,null]};
 assert.equal(e.maybeUseCpuPinchRunner({userTeamId:"human"},incompatibleOnly,8,1,noFitHalf,{}),null,"debe conservar al corredor si no hay suplente compatible");
 assert.equal(incompatibleOnly.fielding.LF,slow.id);
});

test("IA de corrido: prioriza al corredor con mayor valor de anotación",()=>{
 const e=engine();
 const first={id:"first-slow",name:"Corredor primera",role:"position",position:"1B",overall:60,attributes:{speed:35}},third={id:"third-slow",name:"Corredor tercera",role:"position",position:"OF",overall:60,attributes:{speed:60}};
 const reserve={id:"fast",name:"Velocista",role:"position",position:"OF",overall:65,attributes:{speed:80}};
 const team={id:"cpu",players:[first,third,reserve],lineup:[first.id,third.id],bench:[reserve.id],fielding:{"1B":first.id,CF:third.id}};
 const half={outs:2,bases:[first,null,third]},session={};
 const change=e.maybeUseCpuPinchRunner({userTeamId:"human"},team,9,-1,half,session);
 assert.equal(change.outgoingId,third.id,"con dos outs y partido cerrado, prioriza al corredor en tercera");
 assert.equal(change.incomingId,reserve.id);
 assert.ok(change.leverageScore>change.speedGain);
});


test("IA de corrido: exige más ventaja para intentar robar tercera base",()=>{
 const e=engine(),tactics=e.strategyProfile("aggressive",{skills:{offensiveStrategy:75}});
 const second=e.stealDecisionProfile(tactics,6,0,2,2,88,60,2);
 const third=e.stealDecisionProfile(tactics,6,0,2,2,88,60,3);
 const lateComeback=e.stealDecisionProfile(tactics,9,0,2,3,88,60,3);
 assert.ok(third.attemptChance<second.attemptChance,"robar tercera debe ser menos frecuente que robar segunda");
 assert.ok(third.successChance<second.successChance,"la distancia más corta y la jugada más arriesgada deben reducir el éxito");
 assert.ok(lateComeback.attemptChance>third.attemptChance,"la urgencia de remontada debe moderar el freno");
 assert.ok(lateComeback.successChance>third.successChance);
 assert.equal(second.thirdBaseAttemptPenalty,0);
});


test("IA ofensiva: el bateador emergente debe poder cubrir la posición defensiva",()=>{
 const e=engine();
 const starter={id:"starter-ss",name:"Titular SS",role:"position",position:"SS",bats:"D",overall:48,attributes:{contact:38,power:38,speed:50,defense:72}};
 const wrong={id:"wrong-1b",name:"Slugger 1B",role:"position",position:"1B",bats:"Z",overall:96,attributes:{contact:99,power:99,speed:55,defense:50}};
 const right={id:"right-ss",name:"Emergente SS",role:"position",position:"SS",bats:"Z",overall:76,attributes:{contact:84,power:78,speed:62,defense:70}};
 const offense={id:"cpu",lineup:[starter.id],battingCursor:0,players:[starter,wrong,right],fielding:{SS:starter.id},bench:[wrong.id,right.id],removedPlayers:[],currentManager:{skills:{offensiveStrategy:95}}};
 const pitcher={id:"pitcher",throws:"D",attributes:{control:60,velocity:60,movement:60}};
 const context={userTeamId:"human",inning:9,half:"T",outs:1,bases:[null,{id:"runner"},null],offenseRuns:2,defenseRuns:2,pinchHitState:{pinchHitSlots:[]}};
 const change=e.maybeUseCpuPinchHitter(offense,pitcher,context);
 assert.equal(change.incomingId,right.id,"no debe sacrificar la defensa colocando un primera base en el shortstop");
 assert.equal(offense.fielding.SS,right.id);
 assert.ok(!offense.bench.includes(right.id));
 assert.ok(offense.bench.includes(wrong.id),"el suplente incompatible debe seguir disponible");
 const noFit={id:"cpu-no-fit",lineup:[starter.id],battingCursor:0,players:[starter,wrong],fielding:{SS:starter.id},bench:[wrong.id],removedPlayers:[],currentManager:{skills:{offensiveStrategy:100}}};
 assert.equal(e.maybeUseCpuPinchHitter(noFit,pitcher,{...context,pinchHitState:{pinchHitSlots:[]}}),null,"si no hay bateador compatible debe conservar al titular");
});

test("engine lifecycle: ejecuta hooks antes y después de simular una jornada y antes de iniciar Gamecast",()=>{
 const e=engine(),calls=[];
 e.registerLifecycleHook("beforeRound",(state,mode)=>calls.push("before:"+mode+":"+state.round));
 e.registerLifecycleHook("afterRound",(state,results,mode)=>calls.push("after:"+mode+":"+state.round+":"+results.length));
 const automatic=e.newState();
 e.simulateRound(automatic);
 assert.deepEqual(calls,["before:simulation:0","after:simulation:1:10"]);
 const gamecast=e.newState();
 e.startGameSession(gamecast,gamecast.schedule[0][0]);
 assert.equal(calls[2],"before:gamecast:0");
});

test("engine lifecycle: Gamecast evalúa cambios de manager una sola vez al cerrar la jornada",()=>{
 const e=engine(),s=e.newState(),calls=[];
 e.registerLifecycleHook("beforeManagerChanges",()=>calls.push("before"));
 e.registerLifecycleHook("afterManagerChanges",()=>calls.push("after"));
 const game=s.schedule[0][0],session=e.startGameSession(s,game);
 session.inning=9;session.half="B";session.homeRuns=1;session.awayRuns=0;
 session.halfState={outs:2,bases:[null,null,null],unearnedRunners:[]};
 session.pendingAtBat={batterId:s.teams.find(team=>team.id===game.home).lineup[0],pitcherId:session.pitchingState[game.away].pitcherId,balls:0,strikes:0,pitchCount:0};
 s.roundSessions.forEach(item=>{if(item!==session)item.result={homeRuns:0,awayRuns:0,winner:"test"};});
 const result=e.advanceGameSession(s,{pitchByPitch:false});
 assert.equal(result.roundCompleted,true);
 assert.deepEqual(calls,["before","after"],"los hooks de manager deben ejecutarse una sola vez por jornada");
});
test("engine lifecycle: un hook secundario defectuoso no interrumpe la simulación",()=>{
 const e=engine(),s=e.newState();
 e.registerLifecycleHook("beforeRound",()=>{throw new Error("fallo de integración");});
 assert.doesNotThrow(()=>e.simulateRound(s));
 assert.equal(s.round,1);
 assert.ok(s.engineHookErrors.some(item=>item.hook==="beforeRound"&&item.message==="fallo de integración"));
});

test("historial: conserva todos los retirados y managers más allá de 100 entradas",()=>{
 const e=engine(),s=e.newState();
 s.retiredPlayers=Array.from({length:125},(_,i)=>({id:"retired-"+i,name:"Retirado "+i,careerStats:{H:i},seasonHistory:[]}));
 s.managerArchive=Array.from({length:130},(_,i)=>({id:"manager-"+i,name:"Manager "+i,career:{wins:i}}));
 e.normalizeNews(s);
 assert.equal(s.retiredPlayers.length,125);
 assert.equal(s.retiredPlayers[0].id,"retired-0");
 assert.equal(s.retiredPlayers[124].id,"retired-124");
 assert.equal(s.managerArchive.length,130);
 assert.equal(s.managerArchive[0].id,"manager-0");
});

test("historial: compacta solo los splits pesados de retirados y preserva estadísticas y premios",()=>{
 const e=engine(),s=e.newState();
 const player={id:"retired-legend",name:"Leyenda",careerStats:{H:1200,HR:180},awards:[{season:4,label:"MVP"}],seasonHistory:[{season:4,teamId:"team-a",teamName:"Club A",age:31,stats:{H:150,HR:20},regularStats:{H:130},postseasonStats:{H:20},teamSplits:[{teamId:"team-a",teamName:"Club A",H:150}],teamGames:{a:70}}],postseasonHistory:[{season:4,stats:{H:20}}]};
 s.retiredPlayers=[player];
 e.normalizeNews(s);
 const archived=s.retiredPlayers[0],season=archived.seasonHistory[0];
 assert.equal(archived.careerStats.H,1200);
 assert.equal(archived.awards[0].label,"MVP");
 assert.deepEqual(season.stats,{H:150,HR:20});
 assert.deepEqual(season.regularStats,{H:130});
 assert.deepEqual(season.postseasonStats,{H:20});
 assert.deepEqual(JSON.parse(JSON.stringify(season.teamSplits)),[{teamId:"team-a",teamName:"Club A"}]);
 assert.equal(season.teamGames,undefined);
 assert.deepEqual(archived.postseasonHistory[0].stats,{H:20});
});


test("benchmark: tamaño JSON de una partida nueva",()=>{
 const e=engine(),state=e.newState(),serialized=JSON.stringify(state),bytes=Buffer.byteLength(serialized,"utf8");
 assert.ok(bytes>0,"la partida debe producir un guardado serializable");
 console.log("[save-size] partida nueva: "+bytes+" bytes ("+(bytes/1024).toFixed(1)+" KiB), "+state.teams.length+" equipos, "+state.teams.reduce((sum,club)=>sum+club.players.length,0)+" jugadores, "+state.schedule.length+" jornadas");
});

test("guardado: recupera espacio si localStorage alcanza su cuota sin perder la temporada",()=>{
 const storage={value:null,maxBytes:Infinity,getItem(){return this.value;},setItem(key,value){
  if(Buffer.byteLength(value,"utf8")>this.maxBytes){const error=new Error("cuota excedida");error.name="QuotaExceededError";throw error;}
  this.value=value;
 }};
 const e=engine(storage),s=e.newState();
 s.season=2029;s.round=0;s.newsArchive=Array.from({length:240},(_,i)=>({id:"archive-"+i,season:2028,round:i,message:"Noticia histórica "+i+" con contenido repetido para ocupar almacenamiento ".repeat(4)}));
 const originalSize=Buffer.byteLength(JSON.stringify(s),"utf8");
 storage.maxBytes=originalSize-500;
 const result=e.save(s);
 assert.equal(result,true,"debe compactar noticias antiguas hasta que el guardado quepa en la cuota");
 const saved=JSON.parse(storage.value);
 assert.ok(Buffer.byteLength(storage.value,"utf8")<=storage.maxBytes,"el guardado final debe respetar el límite simulado");
 assert.equal(saved.season,2029);
 assert.equal(saved.round,0);
 assert.equal(saved.userTeamId,s.userTeamId);
 assert.equal(saved.teams.length,20);
 assert.equal(saved.schedule.length,152);
 assert.ok(saved.newsArchive.length<240,"solo se reduce el archivo de noticias antiguas");
 assert.equal(saved.teams[0].players.length,s.teams[0].players.length);
});


test("guardado: conserva la compatibilidad con partidas antiguas de 76 jornadas y campos opcionales",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){assert.equal(key,"pomares-manager-v1");this.value=value;}};
 const e=engine(storage),legacy=e.newState("club-boer");
 legacy.schedule=legacy.schedule.slice(0,76);
 delete legacy.roundSessions;
 delete legacy.gameSession;
 delete legacy.records;
 delete legacy.economy;
 delete legacy.teams[0].players;
 storage.value=JSON.stringify(legacy);
 assert.equal(e.saveStatus().status,"valid");
 const loaded=e.load();
 assert.ok(loaded,"la partida antigua debe poder cargarse");
 assert.equal(loaded.legacySeasonLength,76);
 assert.equal(loaded.schedule.length,152,"la migración debe completar el calendario actual");
 assert.ok(Array.isArray(loaded.teams[0].players),"la plantilla ausente debe reconstruirse");
 assert.equal(loaded.userTeamId,"club-boer");
});

test("guardado: descarta una sesión Gamecast dañada sin invalidar el resto de la partida",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}};
 const e=engine(storage),state=e.newState("club-boer");
 state.gameSession={homeId:state.teams[0].id,awayId:state.teams[1].id,halfState:{bases:[]}};
 storage.value=JSON.stringify(state);
 const status=e.saveStatus();
 assert.equal(status.status,"valid");
 assert.ok(status.gamecastDiscarded.includes("liga"),"debe informar que descartó la sesión dañada");
 const loaded=e.load();
 assert.ok(loaded,"la liga debe seguir siendo recuperable");
 assert.equal(loaded.gameSession,null);
});

test("guardado: clasifica un almacenamiento ilegible sin borrar ni sobrescribir datos",()=>{
 let writes=0;
 const e=engine({getItem(){throw new Error("permiso denegado");},setItem(){writes++;}});
 assert.equal(e.saveStatus().status,"unavailable");
 assert.equal(e.load(),null);
 assert.equal(writes,0);
});

test("importación: acepta calendario legado válido y rechaza plantillas parciales",()=>{
 const e=engine(),save=e.newState("club-boer"),source=fs.readFileSync("js/ui.js","utf8");
 const start=source.indexOf("function validateImportedSave("),end=source.indexOf('\n$("import-save-file")',start);
 assert.notEqual(start,-1);assert.notEqual(end,-1);
 const validate=vm.runInNewContext("("+source.slice(start,end)+"\n)",{
  window:{PM_CONFIG:{TOTAL_TEAMS:20,GAMES_PER_SEASON:152}},
  PM_ENGINE:e,Date,Set,Map,JSON
 });
 const legacy=JSON.parse(JSON.stringify(save));
 legacy.schedule=legacy.schedule.slice(0,76);
 assert.equal(validate(legacy).length,0,"el importador debe admitir partidas con 76 jornadas");
 const partial=JSON.parse(JSON.stringify(save));
 delete partial.teams[0].players;
 assert.throws(()=>validate(partial),/plantilla/);
});

test("importación: el respaldo se escribe antes de reemplazar el estado y el fallo restaura el estado previo",()=>{
 const source=fs.readFileSync("js/ui.js","utf8");
 const backup=source.indexOf('localStorage.setItem(backupKey,JSON.stringify({savedAt:new Date().toISOString(),state:previousState}))');
 const replacement=source.indexOf("state=imported;saveBlocked=false");
 const rollback=source.indexOf("state=previousState;saveBlocked=previousSaveBlocked;throw new Error");
 assert.ok(backup>=0&&replacement>backup,"el respaldo debe escribirse antes de reemplazar la partida");
 assert.ok(rollback>replacement,"si falla el guardado importado, debe restaurarse el estado anterior");
});


test("guardado: escribe la clave estable y conserva el formato version 2 en un ciclo completo",()=>{
 const storage={value:null,getItem(){return this.value;},setItem(key,value){assert.equal(key,"pomares-manager-v1");this.value=value;}};
 const e=engine(storage),state=e.newState("club-boer");
 assert.equal(e.save(state),true);
 const persisted=JSON.parse(storage.value);
 assert.equal(persisted.version,2);
 assert.equal(e.saveStatus().status,"valid");
 const loaded=e.load();
 assert.ok(loaded);
 assert.equal(loaded.season,state.season);
 assert.equal(loaded.userTeamId,"club-boer");
});

test("guardado: un fallo de escritura no informa éxito ni sobrescribe el dato existente",()=>{
 const original="{dato anterior intacto}";
 const storage={getItem(){return original;},setItem(){const error=new Error("cuota agotada");error.name="QuotaExceededError";throw error;}};
 const e=engine(storage),state=e.newState("club-boer"),warn=console.warn;
 try{
  console.warn=()=>{};
  assert.equal(e.save(state),false);
  assert.equal(storage.getItem("pomares-manager-v1"),original);
 }finally{console.warn=warn;}
});
