(function(root){
"use strict";
const hash=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const roll=value=>hash(value)/4294967296;
function ensure(state){state.inbox=Array.isArray(state.inbox)?state.inbox:[];state.inboxSequence=Math.max(0,Number(state.inboxSequence)||0);state.playerOffers=Array.isArray(state.playerOffers)?state.playerOffers:[];state.playerOfferSequence=Math.max(0,Number(state.playerOfferSequence)||0);state.playerOfferRounds=Array.isArray(state.playerOfferRounds)?state.playerOfferRounds:[];return state.playerOffers;}
function sync(state){
 const offers=ensure(state),engine=root.PM_ENGINE,user=(state.teams||[]).find(t=>t.id===state.userTeamId);
 if(!user||!engine||!Number.isInteger(state.round)||state.round<1)return 0;
 const key=String(state.season)+":"+String(state.round);
 if(state.playerOfferRounds.includes(key))return 0;
 state.playerOfferRounds.push(key);state.playerOfferRounds=state.playerOfferRounds.slice(-400);
 let expired=0;offers.forEach(o=>{if(o.status==="pending"&&o.deadlineRound<state.round){o.status="expired";const mail=(state.inbox||[]).find(m=>m.offerId===o.id);if(mail){mail.decisionPending=false;mail.body+=" La oferta ha caducado.";}expired++;}});
 if(state.round%6!==0||offers.filter(o=>o.status==="pending").length>=3)return expired;
 const pendingPlayers=new Set(offers.filter(o=>o.status==="pending").map(o=>o.playerId));
 const lineup=new Set([...(user.lineup||[]),...(user.rotation||[]),...(user.bullpen||[])]);
 const candidates=(user.bench||[]).map(id=>user.players.find(p=>p.id===id)).filter(p=>p&&p.role==="position"&&!pendingPlayers.has(p.id)&&!lineup.has(p.id)&&!p.injured&&p.status!=="injured"&&(Number(p.overall)||0)<85);
 if(!candidates.length)return expired;
 let created=0;
 for(const buyer of state.teams.filter(t=>t.id!==state.userTeamId)){
  if(roll(key+":"+buyer.id+":offer")>.12)continue;
  const finance=buyer.finance;if(!finance||Number(finance.cash)<100000)continue;
  const options=[];
  for(const player of candidates){
   const outgoing=(buyer.bench||[]).map(id=>buyer.players.find(p=>p.id===id)).find(p=>p&&p.role==="position"&&p.role===player.role&&p.position===player.position&&!p.injured&&(Number(p.overall)||0)<85);
   if(!outgoing)continue;
   const terms=engine.aiPlayerSaleTerms(user,player),decision=engine.aiPlayerOfferDecision(user,player,terms.askingPrice);
   if(terms.protected)continue;
   const minimum=Math.max(1,Number(decision.minimumOffer)||Number(terms.askingPrice)||0);
   const price=Math.round(minimum*(1.05+roll(key+buyer.id+player.id+":price")*.15));
   const budget=engine.aiMarketBudgetTerms?engine.aiMarketBudgetTerms(19,price,finance.cash):{canAfford:Number(finance.cash)>=price};
   if(!budget.canAfford||Number(outgoing.overall)>Number(player.overall)+12)continue;
   options.push({player,outgoing,price,need:Math.max(0,(Number(player.overall)||0)-(Number(outgoing.overall)||0))});
  }
  options.sort((a,b)=>b.need-a.need||b.price-a.price||String(a.player.id).localeCompare(String(b.player.id)));
  const choice=options[0];if(!choice)continue;
  const player=choice.player,outgoing=choice.outgoing,id="player-offer-"+(++state.playerOfferSequence);
  const offer={id,status:"pending",season:state.season,round:state.round,deadlineRound:Math.min(state.round+2,152),buyerTeamId:buyer.id,buyerTeamName:buyer.name,sellerTeamId:user.id,sellerTeamName:user.name,playerId:player.id,playerName:player.name,playerPosition:player.position,playerRole:player.role,playerOverall:Number(player.overall)||0,playerPotential:Number(player.potential)||0,outgoingPlayerId:outgoing.id,outgoingPlayerName:outgoing.name,outgoingOverall:Number(outgoing.overall)||0,price:choice.price,createdAtOrder:state.playerOfferSequence};
  offers.push(offer);offers.splice(0,Math.max(0,offers.length-100));
  const order=++state.inboxSequence;
  state.inbox=Array.isArray(state.inbox)?state.inbox:[];
  state.inbox.unshift({id:"mail-"+order,category:"transfers",subject:"Oferta recibida por "+player.name,body:buyer.name+" ofrece a "+outgoing.name+" y "+choice.price.toLocaleString("es-NI")+" C$ por "+player.name+".",season:state.season,round:state.round,createdOrder:order,readAt:null,archivedAt:null,decisionPending:true,decisionType:"player-offer",offerId:id,teamIds:[buyer.id,user.id],playerIds:[player.id,outgoing.id]});
  created++;break;
 }
 return created+expired;
}
function find(state,id){return ensure(state).find(o=>o.id===id)||null;}
function decide(state,id,action,counterPrice){
 const offer=find(state,id),engine=root.PM_ENGINE;if(!offer||offer.status!=="pending")return {ok:false,error:"La oferta ya no está disponible."};
 if(action==="reject"){offer.status="rejected";offer.resolvedRound=state.round;const mail=(state.inbox||[]).find(m=>m.offerId===offer.id);if(mail){mail.decisionPending=false;mail.body+=" Oferta rechazada."; }return {ok:true,status:offer.status};}
 if(action==="counter"){
  const amount=Math.round(Number(counterPrice)||0);if(amount<=offer.price)return {ok:false,error:"La contraoferta debe superar la cantidad ofrecida."};
  const seller=state.teams.find(t=>t.id===offer.sellerTeamId),player=seller?.players.find(p=>p.id===offer.playerId),response=player?engine.aiPlayerOfferDecision(seller,player,amount):{accepted:false};
  if(!response.accepted){offer.status="rejected";offer.counterPrice=amount;offer.resolvedRound=state.round;const mail=(state.inbox||[]).find(m=>m.offerId===offer.id);if(mail){mail.decisionPending=false;mail.body+=" El club rechazó la contraoferta de "+amount.toLocaleString("es-NI")+" C$.";}return {ok:true,status:offer.status,counterAccepted:false};}
  offer.price=amount;offer.counterPrice=amount;
 }
 if(action!=="accept"&&action!=="counter")return {ok:false,error:"Acción no válida."};
 const buyer=state.teams.find(t=>t.id===offer.buyerTeamId),seller=state.teams.find(t=>t.id===offer.sellerTeamId),player=seller?.players.find(p=>p.id===offer.playerId),replacement=buyer?.players.find(p=>p.id===offer.outgoingPlayerId);
 if(!buyer||!seller||!player||!replacement||!(seller.bench||[]).includes(player.id)||!(buyer.bench||[]).includes(replacement.id)||player.role!==replacement.role||player.position!==replacement.position)return {ok:false,error:"La plantilla cambió y el intercambio ya no es válido."};
 const buyerFinance=buyer.finance,sellerFinance=seller.finance;
 if(!buyerFinance||!sellerFinance||Number(buyerFinance.cash)<offer.price)return {ok:false,error:"El club comprador ya no dispone de fondos suficientes."};
 const protectedNow=engine.aiPlayerSaleTerms(seller,player).protected;
 if(protectedNow)return {ok:false,error:"Este jugador está protegido por la política de plantilla."};
 const buyerIndex=buyer.players.indexOf(replacement),sellerIndex=seller.players.indexOf(player);
 buyer.players[buyerIndex]=player;seller.players[sellerIndex]=replacement;
 for(const club of [buyer,seller]){
  club.bench=Array.isArray(club.bench)?club.bench:[];
  const outgoingId=club===buyer?replacement.id:player.id,incomingId=club===buyer?player.id:replacement.id;
  club.bench=club.bench.map(id=>id===outgoingId?incomingId:id);
  club.playerStats=club.playerStats||{};club.playerStats[incomingId]=club.playerStats[incomingId]||{};
 }
 buyerFinance.cash-=offer.price;buyerFinance.lifetimeExpenses=(Number(buyerFinance.lifetimeExpenses)||0)+offer.price;
 sellerFinance.cash+=offer.price;sellerFinance.lifetimeRevenue=(Number(sellerFinance.lifetimeRevenue)||0)+offer.price;
 [buyerFinance,sellerFinance].forEach(f=>{f.transferHistory=Array.isArray(f.transferHistory)?f.transferHistory:[];});
 buyerFinance.transferHistory.push({season:state.season,type:"purchase",playerId:player.id,playerName:player.name,price:offer.price,fromClubId:seller.id,fromClub:seller.name,outgoingPlayerId:replacement.id,outgoingPlayerName:replacement.name});
 sellerFinance.transferHistory.push({season:state.season,type:"sale",playerId:player.id,playerName:player.name,price:offer.price,toClubId:buyer.id,toClub:buyer.name,replacementPlayerId:replacement.id,replacementPlayerName:replacement.name});
 offer.status="accepted";offer.resolvedRound=state.round;offer.acceptedPlayerId=player.id;offer.replacementPlayerId=replacement.id;const mail=(state.inbox||[]).find(m=>m.offerId===offer.id);if(mail){mail.decisionPending=false;mail.body+=" Oferta aceptada: intercambio completado."; }
 engine.addNews(state,seller.name+" aceptó la oferta de "+buyer.name+" por "+player.name+". El intercambio incluye a "+replacement.name+" y "+offer.price.toLocaleString("es-NI")+" C$.",{category:"transfers",type:"transfer",season:state.season,round:state.round,teamIds:[buyer.id,seller.id],playerIds:[player.id,replacement.id]});
 return {ok:true,status:offer.status,counterAccepted:action==="counter"};
}
root.PM_PLAYER_OFFERS={ensure,sync,find,decide};
})(typeof window!=="undefined"?window:globalThis);
