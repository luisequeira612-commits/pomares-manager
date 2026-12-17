const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function hash(value){let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function fixture(){
 const user={id:"user",name:"Mi equipo",lineup:["starter"],rotation:[],bullpen:[],bench:["target"],players:[{id:"starter",name:"Titular",role:"position",position:"SS",overall:80,potential:85},{id:"target",name:"Jugador transferible",role:"position",position:"SS",overall:70,potential:75,age:28}],finance:{cash:1000000,lifetimeRevenue:0,lifetimeExpenses:0,transferHistory:[]}};
 let buyerId="cpu-0";for(let i=0;i<1000;i++){const candidate="cpu-"+i;if(hash("2027:6:"+candidate+":offer")/4294967296<=.12){buyerId=candidate;break;}}
 const buyer={id:buyerId,name:"Club interesado",lineup:["cpu-starter"],rotation:[],bullpen:[],bench:["replacement"],players:[{id:"cpu-starter",name:"Titular CPU",role:"position",position:"SS",overall:82,potential:85},{id:"replacement",name:"Reserva CPU",role:"position",position:"SS",overall:65,potential:70}],finance:{cash:5000000,lifetimeRevenue:0,lifetimeExpenses:0,transferHistory:[]}};
 const context={window:{PM_ENGINE:{aiPlayerSaleTerms:()=>({protected:false,askingPrice:100000,marketValue:90000}),aiPlayerOfferDecision:()=>({minimumOffer:120000,accepted:true}),aiMarketBudgetTerms:(_rank,price,cash)=>({canAfford:cash>=price}),addNews:(s,message,meta)=>{s.news=s.news||[];s.news.unshift({id:"n-"+s.news.length,message,...meta});}}}};
 vm.runInNewContext(fs.readFileSync("js/player-offers.js","utf8"),context);
 const state={season:2027,round:4,userTeamId:user.id,teams:[user,buyer],inbox:[],inboxSequence:0,news:[]};
 return {api:context.window.PM_PLAYER_OFFERS,state,user,buyer};
}
test("generates one persistent inbox offer for a reserve player and does not duplicate it",()=>{
 const {api,state}=fixture();
 let created=0;
 for(let round=1;round<=152&&!created;round++){state.round=round;created=api.sync(state);}
 assert.equal(created,1);
 assert.equal(state.playerOffers.length,1);
 assert.equal(state.inbox.length,1);
 assert.equal(state.inbox[0].decisionPending,true);
 assert.equal(state.inbox[0].offerId,state.playerOffers[0].id);
 assert.equal(api.sync(state),0);
});
test("acceptance swaps same-position reserves and transfers money exactly once",()=>{
 const {api,state,user,buyer}=fixture();
 let created=0;for(let round=1;round<=152&&!created;round++){state.round=round;created=api.sync(state);}
 const offer=state.playerOffers[0],cashBeforeBuyer=buyer.finance.cash,cashBeforeUser=user.finance.cash;
 const result=api.decide(state,offer.id,"accept");
 assert.equal(result.ok,true);
 assert.equal(offer.status,"accepted");
 assert.equal(user.players.find(p=>p.id==="replacement").name,"Reserva CPU");
 assert.equal(buyer.players.find(p=>p.id==="target").name,"Jugador transferible");
 assert.equal(user.bench[0],"replacement");
 assert.equal(buyer.bench[0],"target");
 assert.equal(buyer.finance.cash,cashBeforeBuyer-offer.price);
 assert.equal(user.finance.cash,cashBeforeUser+offer.price);
 assert.equal(state.inbox[0].decisionPending,false);
 assert.equal(api.decide(state,offer.id,"accept").ok,false,"no debe procesarse dos veces");
});
test("rejection leaves both rosters and finances untouched",()=>{
 const {api,state,user,buyer}=fixture();
 let created=0;for(let round=1;round<=152&&!created;round++){state.round=round;created=api.sync(state);}
 const offer=state.playerOffers[0],buyerCash=buyer.finance.cash,userCash=user.finance.cash;
 assert.equal(api.decide(state,offer.id,"reject").ok,true);
 assert.equal(offer.status,"rejected");
 assert.equal(user.players.some(p=>p.id==="target"),true);
 assert.equal(buyer.players.some(p=>p.id==="replacement"),true);
 assert.equal(buyer.finance.cash,buyerCash);assert.equal(user.finance.cash,userCash);
 assert.equal(state.inbox[0].decisionPending,false);
});
test("counteroffer is accepted or rejected by the CPU without applying a partial transfer",()=>{
 const {api,state,buyer,user}=fixture();
 let created=0;for(let round=1;round<=152&&!created;round++){state.round=round;created=api.sync(state);}
 const offer=state.playerOffers[0],buyerCash=buyer.finance.cash,userCash=user.finance.cash;
 const result=api.decide(state,offer.id,"counter",offer.price+10000);
 assert.equal(result.ok,true);
 if(result.counterAccepted){assert.equal(offer.status,"accepted");assert.equal(user.finance.cash,userCash+offer.price);}
 else{assert.equal(offer.status,"rejected");assert.equal(user.finance.cash,userCash);assert.equal(buyer.finance.cash,buyerCash);}
});
