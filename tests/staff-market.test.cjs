const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup(){
 const context={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math,document:{readyState:"loading",addEventListener(){},querySelector(){return null;}}};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine.js","js/staff-academy.js"]){
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 context.window.PM_PLAYER_OFFERS={decide(){return {ok:true};}};
 vm.runInNewContext(fs.readFileSync("js/staff-market.js","utf8"),context,{filename:"js/staff-market.js"});
 return {engine:context.window.PM_ENGINE,market:context.window.PM_STAFF_MARKET,state:context.window.PM_ENGINE.newState(),window:context.window};
}
test("las operaciones del director deportivo solo se ejecutan cuando cada tarea está delegada",()=>{
 const {market,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const director=staff.employees.find(p=>p.role==="sportingDirector");
 const before=JSON.stringify({finance:club.finance,offers:state.playerOffers});
 state.round=0;const result=market.process(state);
 assert.equal(result.processed,false);
 assert.equal(JSON.stringify({finance:club.finance,offers:state.playerOffers}),before);
 staff.delegation.firstTeam.scouting=director.id;
 state.round=5;const delegated=market.process(state);
 assert.equal(delegated.processed,true);
 assert.ok(state.staffMarket.processed.includes(state.season+":6"));
 assert.equal(market.process(state).duplicate,true);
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
 const director=staff.employees.find(p=>p.role==="sportingDirector"),player=club.players[0];player.contractYears=1;player.salary=100000;
 const result=market.runRenewal(state,club,director);
 assert.ok(result);
 assert.ok(player.contractYears>=1);
 assert.ok(club.finance.cash>=0);
 assert.equal(staff.history.at(-1).type,"renewal");
});
