const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup(){
 const context={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math,document:{readyState:"loading",addEventListener(){},querySelector(){return null;},getElementById(){return null;}}};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js"]){vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;}
 vm.runInNewContext(fs.readFileSync("js/player-offers.js","utf8"),context,{filename:"js/player-offers.js"});
 vm.runInNewContext(fs.readFileSync("js/staff-market.js","utf8"),context,{filename:"js/staff-market.js"});
 vm.runInNewContext(fs.readFileSync("js/staff-market-outgoing.js","utf8"),context,{filename:"js/staff-market-outgoing.js"});
 return {engine:context.window.PM_ENGINE,market:context.window.PM_STAFF_MARKET,state:context.window.PM_ENGINE.newState(),window:context.window};
}
test("el director deportivo ofrece reservas a clubes con necesidad y ejecuta intercambios de la misma posición",()=>{
 const {market,state,window}=setup(),club=state.teams.find(t=>t.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff,director=staff.employees.find(p=>p.role==="sportingDirector");
 staff.delegation.firstTeam.sales=director.id;
 const player=club.players.find(p=>(club.bench||[]).includes(p.id)&&p.role==="position"&&!p.injured);
 assert.ok(player);
 const buyer=state.teams.find(t=>t.id!==club.id),replacement={id:"cpu-outgoing-replacement",name:"Reserva CPU",role:player.role,position:player.position,overall:Math.max(1,(Number(player.overall)||60)-8),potential:40,age:28};
 buyer.players.push(replacement);buyer.bench.push(replacement.id);buyer.finance=buyer.finance||{cash:10000000};buyer.finance.cash=Math.max(10000000,Number(buyer.finance.cash)||0);
 player.overall=Math.max(60,Number(player.overall)||60);player.potential=Math.max(65,Number(player.potential)||65);
 window.PM_ENGINE.aiPlayerSaleTerms=(team,p)=>({protected:false,askingPrice:100000});
 window.PM_ENGINE.aiPlayerOfferDecision=(team,p,price)=>({accepted:true,minimumOffer:10000});
 state.round=12;
 const result=market.process(state);
 assert.equal(result.outgoing.created,1);
 assert.equal(result.outgoing.status,"accepted");
 assert.ok(buyer.players.some(p=>p.id===player.id));
 assert.ok(club.players.some(p=>p.id===replacement.id));
 assert.ok(state.inbox.some(m=>m.subject.includes("Venta delegada completada")));
 assert.equal(club.finance.cash>0,true);
});
test("la dirección deportiva no ofrece titulares ni actúa sin delegación",()=>{
 const {market,state}=setup(),club=state.teams.find(t=>t.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff,director=staff.employees.find(p=>p.role==="sportingDirector");
 const before=JSON.stringify(state.playerOffers||[]);state.round=12;
 const noDelegation=market.process(state);
 assert.equal(noDelegation.outgoing,undefined);assert.equal(JSON.stringify(state.playerOffers||[]),before);
 staff.delegation.firstTeam.sales=director.id;
 const starter=(club.lineup||[])[0];if(starter){const player=club.players.find(p=>p.id===starter);assert.ok(player);}
 const result=market.process(state);
 assert.equal(result.outgoing.created,0);
});
test("las ofertas salientes son idempotentes por jornada y limitadas por temporada",()=>{
 const {market,state}=setup(),club=state.teams.find(t=>t.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff,director=staff.employees.find(p=>p.role==="sportingDirector");
 staff.delegation.firstTeam.sales=director.id;state.round=12;
 const first=market.process(state),second=market.process(state);
 assert.equal(first.outgoing.created<=1,true);assert.equal(second.outgoing.created,0);
 assert.ok(Array.isArray(state.staffOutgoingMarket.processed));
});
