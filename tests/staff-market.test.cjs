const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup(){
 const context={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math,document:{readyState:"loading",addEventListener(){},querySelector(){return null;},getElementById(){return null;}}};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js"]){
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 context.window.offerDecisions=[];context.window.PM_PLAYER_OFFERS={decide(state,id,action){context.window.offerDecisions.push({id,action});return {ok:true};}};
 vm.runInNewContext(fs.readFileSync("js/staff-market.js","utf8"),context,{filename:"js/staff-market.js"});
 return {engine:context.window.PM_ENGINE,market:context.window.PM_STAFF_MARKET,state:context.window.PM_ENGINE.newState(),window:context.window};
}
test("las operaciones del director deportivo solo se ejecutan cuando cada tarea está delegada",()=>{
 const {market,state,window}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const director=staff.employees.find(p=>p.role==="sportingDirector");
 const before=JSON.stringify({finance:club.finance,offers:state.playerOffers});
 state.round=0;const result=market.process(state);
 assert.equal(result.processed,false);
 assert.equal(JSON.stringify({finance:club.finance,offers:state.playerOffers}),before);
 staff.delegation.firstTeam.scouting=director.id;
 club.finance.cash=10000000;
 let scouted=null;
 const originalListings=window.PM_ENGINE.marketListings,originalScout=window.PM_ENGINE.scoutPlayer;
 window.PM_ENGINE.marketListings=()=>[{playerId:"candidate-scout",name:"Prospect Scout",role:"position",position:"SS",age:21,overall:60,potential:78,price:100000}];
 window.PM_ENGINE.scoutPlayer=(current,id)=>{scouted=id;return {playerId:id,playerName:"Prospect Scout",overall:60,potentialLow:65,potentialHigh:80,confidence:60};};
 state.round=11;const delegated=market.process(state);
 assert.equal(delegated.processed,true);
 assert.equal(scouted,"candidate-scout");
 assert.equal(delegated.result.scouting.quality,Math.max(50,Math.min(94,45+(Number(director.skills.talentEvaluation)||50)*.48)));
 assert.ok(state.staffMarket.processed.includes(state.season+":12"));
 assert.equal(market.process(state).duplicate,true);
 window.PM_ENGINE.marketListings=originalListings;window.PM_ENGINE.scoutPlayer=originalScout;
});
test("la dirección deportiva nunca vende titulares ni jugadores protegidos",()=>{
 const {market,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const director=staff.employees.find(p=>p.role==="sportingDirector");staff.delegation.firstTeam.sales=director.id;
 const player=club.players.find(p=>club.lineup.includes(p.id))||club.players[0];
 state.playerOffers=[{id:"offer-protected",status:"pending",sellerTeamId:club.id,buyerTeamId:"other",playerId:player.id,outgoingPlayerId:"replace",price:99999999}];
 const count=market.runSales(state,club,director);
 assert.equal(count,0);
});
test("las renovaciones solo afectan contratos próximos a expirar y registran la decisión del director",()=>{
 const {market,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const director=staff.employees.find(p=>p.role==="sportingDirector"),player=club.players.find(p=>Number(p.age||25)<38);player.contractYears=1;player.salary=100000;
 const result=market.runRenewal(state,club,director);
 assert.ok(result);
 assert.ok(player.contractYears>=1);
 assert.ok(club.finance.cash>=0);
 assert.equal(staff.history.at(-1).type,"renewal");
});

test("las ventas delegadas evalúan ofertas antes de su vencimiento y solo aceptan condiciones favorables",()=>{
 const {market,state,window}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff,director=staff.employees.find(p=>p.role==="sportingDirector");
 const player={id:"sale-reserve-test",name:"Reserva vendedor",role:"position",position:"SS",overall:60,potential:65,age:25,contractYears:2};
 const buyer=state.teams.find(team=>team.id!==club.id),replacement={id:"buyer-reserve-test",name:"Reserva comprador",role:"position",position:"SS",overall:58,potential:62,age:25};
 club.players.push(player);club.bench.push(player.id);buyer.players.push(replacement);buyer.bench.push(replacement.id);
 state.playerOffers=[{id:"sale-test",status:"pending",sellerTeamId:club.id,buyerTeamId:buyer.id,playerId:player.id,outgoingPlayerId:replacement.id,price:99999999}];
 staff.delegation.firstTeam.sales=director.id;state.round=0;
 const result=market.process(state);
 assert.equal(result.processed,true);
 assert.deepEqual(window.offerDecisions,[{id:"sale-test",action:"accept"}]);
});
test("el director deportivo puede negociar contratos sin confundirlos con renovaciones",()=>{
 const {market,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff,director=staff.employees.find(p=>p.role==="sportingDirector");
 const player=club.players.find(p=>Number(p.age||25)<38);player.contractYears=0;player.salary=100000;
 const result=market.runRenewal(state,club,director,"contracts");
 assert.ok(result);
 assert.equal(staff.history.at(-1).type,"contract");
 assert.ok(player.contractYears>=1);
});
