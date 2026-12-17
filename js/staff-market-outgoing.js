/* Ofertas salientes de la dirección deportiva: propone reservas al mercado CPU. */
(() => {
"use strict";
const engine=window.PM_ENGINE,offers=window.PM_PLAYER_OFFERS,staffApi=window.PM_STAFF_ACADEMY,market=window.PM_STAFF_MARKET;
if(!engine||!offers||!staffApi||!market)throw new Error("Los módulos de mercado y empleados deben cargarse antes de staff-market-outgoing.js");
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function ensure(state){state.staffOutgoingMarket=state.staffOutgoingMarket&&typeof state.staffOutgoingMarket==="object"?state.staffOutgoingMarket:{processed:[],history:[]};const data=state.staffOutgoingMarket;data.processed=Array.isArray(data.processed)?data.processed:[];data.history=Array.isArray(data.history)?data.history:[];return data;}
function delegated(state,club){const data=staffApi.staffFor(state,club.id),id=data?.delegation?.firstTeam?.sales;return id?(data.employees||[]).find(person=>person.id===id&&person.role==="sportingDirector")||null:null;}
function mail(state,subject,body,playerIds){state.inbox=Array.isArray(state.inbox)?state.inbox:[];state.inboxSequence=Math.max(0,Number(state.inboxSequence)||0);const order=++state.inboxSequence;state.inbox.unshift({id:"mail-staff-outgoing-"+order,category:"transfers",subject,body,season:state.season,round:state.round,createdOrder:order,readAt:null,archivedAt:null,decisionPending:false,teamIds:[state.userTeamId],playerIds});state.inbox=state.inbox.slice(0,500);}
function run(state,club,person){
 const data=ensure(state),round=state.round,key=String(state.season)+":"+String(round);
 if(!Number.isInteger(round)||round<1||round%12!==0||data.processed.includes(key))return {created:0};
 data.processed.push(key);data.processed=data.processed.slice(-400);
 if(data.history.filter(x=>x.season===state.season).length>=2)return {created:0,limited:true};
 const active=new Set([...(club.lineup||[]),...(club.rotation||[]),...(club.bullpen||[])]);
 const reserved=new Set((state.playerOffers||[]).filter(o=>o.status==="pending").map(o=>o.playerId));
 const players=(club.bench||[]).map(id=>club.players.find(p=>p.id===id)).filter(p=>p&&p.role==="position"&&!active.has(p.id)&&!reserved.has(p.id)&&!p.injured&&p.status!=="injured"&&(Number(p.overall)||0)<85);
 const options=[];
 for(const buyer of (state.teams||[]).filter(t=>t.id!==club.id)){
  const finance=buyer.finance;if(!finance||Number(finance.cash)<100000)continue;
  for(const player of players){
   const replacement=(buyer.bench||[]).map(id=>buyer.players.find(p=>p.id===id)).filter(p=>p&&p.role===player.role&&p.position===player.position&&!p.injured&&p.status!=="injured").sort((a,b)=>(Number(a.overall)||0)-(Number(b.overall)||0))[0];
   if(!replacement)continue;
   const terms=engine.aiPlayerSaleTerms(buyer,replacement);if(terms.protected)continue;
   const improvement=(Number(player.overall)||0)-(Number(replacement.overall)||0);
   if(improvement<3)continue;
   const fairValue=Math.max(1,Number(terms.askingPrice)||0),price=Math.min(Math.floor(Number(finance.cash)*.08),Math.round(fairValue*(.55+clamp(improvement,3,18)*.025)));
   if(price<Math.max(10000,Math.round(fairValue*.5)))continue;
   const score=improvement*2+(Number(player.potential)||0)*.15-(price/Math.max(1,Number(finance.cash)))*10;
   options.push({buyer,player,replacement,price,score});
  }
 }
 options.sort((a,b)=>b.score-a.score||a.price-b.price||String(a.player.id).localeCompare(String(b.player.id)));
 const choice=options[0];if(!choice)return {created:0};
 const id="staff-outgoing-"+state.season+"-"+round+"-"+choice.player.id;
 const offer={id,status:"pending",direction:"staff-outgoing",season:state.season,round,deadlineRound:round,buyerTeamId:choice.buyer.id,buyerTeamName:choice.buyer.name,sellerTeamId:club.id,sellerTeamName:club.name,playerId:choice.player.id,playerName:choice.player.name,playerPosition:choice.player.position,playerRole:choice.player.role,playerOverall:Number(choice.player.overall)||0,playerPotential:Number(choice.player.potential)||0,outgoingPlayerId:choice.replacement.id,outgoingPlayerName:choice.replacement.name,outgoingOverall:Number(choice.replacement.overall)||0,price:choice.price,createdAtOrder:(Number(state.playerOfferSequence)||0)+1};
 state.playerOffers=Array.isArray(state.playerOffers)?state.playerOffers:[];state.playerOffers.push(offer);state.playerOfferSequence=offer.createdAtOrder;
 const buyerTerms=engine.aiPlayerSaleTerms(choice.buyer,choice.replacement),buyerDecision=engine.aiPlayerOfferDecision(choice.buyer,choice.replacement,choice.price);
 const accepts=!buyerTerms.protected&&buyerDecision.accepted&&(Number(choice.player.overall)||0)>=(Number(choice.replacement.overall)||0)+3&&Number(choice.buyer.finance.cash)>=choice.price;
 const result=offers.decide(state,id,accepts?"accept":"reject");
 const entry={season:state.season,round,employeeId:person.id,employeeName:person.name,buyerTeamId:choice.buyer.id,buyerTeamName:choice.buyer.name,playerId:choice.player.id,playerName:choice.player.name,replacementPlayerId:choice.replacement.id,replacementPlayerName:choice.replacement.name,price:choice.price,status:result.ok?(accepts?"accepted":"rejected"):"failed"};
 data.history.push(entry);data.history=data.history.slice(-100);
 person.career=person.career||{seasons:0,decisions:0,successfulDecisions:0};person.career.decisions=(Number(person.career.decisions)||0)+1;
 if(entry.status==="accepted")person.career.successfulDecisions=(Number(person.career.successfulDecisions)||0)+1;
 mail(state,entry.status==="accepted"?"Venta delegada completada: "+choice.player.name:"Oferta de venta rechazada: "+choice.player.name,entry.status==="accepted"?person.name+" consiguió traspasar a "+choice.player.name+" a "+choice.buyer.name+". El club recibió "+choice.price.toLocaleString("es-NI")+" C$ y a "+choice.replacement.name+" en la misma posición.":person.name+" ofreció a "+choice.player.name+" a "+choice.buyer.name+" por "+choice.price.toLocaleString("es-NI")+" C$, pero el club rechazó la propuesta. No hubo cambios en la plantilla ni en las finanzas.",[choice.player.id,choice.replacement.id]);
 return {created:1,status:entry.status,entry};
}
const original=market.process;
market.process=function(state,...args){const result=original.call(this,state,...args);if(!state||!state.userTeamId)return result;const club=state.teams?.find(t=>t.id===state.userTeamId),person=club&&delegated(state,club);if(!person)return result;const outgoing=run(state,club,person);if(outgoing.created)engine.save(state);return {...(result||{}),outgoing};};
window.PM_STAFF_MARKET_OUTGOING={run};
})();