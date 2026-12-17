const test=require("node:test");
const assert=require("node:assert/strict");
const offers=require("../js/manager-offers.js");
function setup(){
 const teams=Array.from({length:4},(_,i)=>({id:"team-"+i,name:"Club "+i,group:i<2?"A":"B",wins:i===2?4:20-i,losses:i===2?26:10+i,managerSequence:1,currentManager:{id:"manager-"+i,name:"Mánager "+i,status:"active",skills:{bullpenManagement:60,offensiveStrategy:65,playerDevelopment:70},career:{games:80,wins:45,losses:35,championships:1}},players:[],finance:{cash:1000000}}));
 teams[0].currentManager.id="user-manager";teams[0].currentManager.name="Mánager Usuario";
 const state={season:2026,round:12,userTeamId:"team-0",teams,inbox:[],managerArchive:[]};
 const window={PM_ENGINE:{managerCandidateFit:(club)=>club.id==="team-2"?85:50,selectManagerCandidate:(club,season,sequence)=>({id:"replacement-"+club.id+"-"+sequence,name:"Nuevo Mánager",status:"active",skills:{},career:{games:0,wins:0,losses:0}}),managerProfile:()=>({}),managerCareerHistory:()=>[],addNews(){},save(){}}};
 global.window=window;
 return {state,window};
}
test("crea una oferta de otro club una sola vez por jornada de evaluación y la envía al buzón",()=>{
 const {state}=setup();
 assert.equal(offers.sync(state),1);
 assert.equal(state.managerOffers.length,1);
 assert.equal(state.inbox.length,1);
 assert.equal(state.inbox[0].decisionType,"manager-offer");
 assert.equal(state.inbox[0].decisionPending,true);
 assert.equal(offers.sync(state),0);
});
test("rechazar una oferta resuelve el mensaje sin cambiar de club",()=>{
 const {state}=setup();offers.sync(state);
 const offer=state.managerOffers[0],result=offers.decide(state,offer.id,"reject");
 assert.equal(result.ok,true);assert.equal(offer.status,"rejected");
 assert.equal(state.userTeamId,"team-0");assert.equal(state.inbox[0].decisionPending,false);
});
test("contraoferta aceptable modifica condiciones y conserva la decisión pendiente",()=>{
 const {state}=setup();offers.sync(state);const offer=state.managerOffers[0];
 const result=offers.decide(state,offer.id,"counter",offer.salary+1000);
 assert.equal(result.ok,true);assert.equal(offer.salary,offer.counterSalary);
 assert.equal(offer.status,"pending");assert.equal(state.inbox[0].decisionPending,true);
});
test("aceptar cambia de club, archiva la salida y conserva la carrera del mánager",()=>{
 const {state}=setup();offers.sync(state);const offer=state.managerOffers[0],old=state.teams[0].currentManager;
 const result=offers.decide(state,offer.id,"accept");
 assert.equal(result.ok,true);assert.equal(state.userTeamId,offer.targetTeamId);
 assert.equal(state.teams[0].currentManager.id,"replacement-team-0-2");
 assert.equal(state.teams[2].currentManager.id,old.id);
 assert.equal(state.teams[2].currentManager.status,"active");
 assert.ok(state.managerArchive.some(manager=>manager.id===old.id&&manager.status==="departed"));
 assert.deepEqual(state.teams[2].currentManager.clubHistory.map(item=>item.clubId),["team-0","team-2"]);
 assert.equal(state.inbox[0].decisionPending,false);
 assert.equal(state.managerOffers[0].status,"accepted");
 assert.equal(state.economy,state.teams[2].finance);
 assert.equal(state.teams[0].finance.cash,1000000);
 assert.equal(state.teams[2].finance.cash,1000000);
});
test("una oferta caducada deja de requerir decisión",()=>{
 const {state}=setup();offers.sync(state);const offer=state.managerOffers[0];
 state.round=offer.deadlineRound+1;offers.sync(state);
 assert.equal(offer.status,"expired");assert.equal(state.inbox[0].decisionPending,false);
});
