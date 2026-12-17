/* Operaciones delegadas de dirección deportiva: scouting, fichajes, renovaciones y ventas. */
(() => {
"use strict";
const engine=window.PM_ENGINE,staffApi=window.PM_STAFF_ACADEMY;
if(!engine||!staffApi)throw new Error("El motor y el cuerpo técnico deben cargarse antes de staff-market.js");
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const hash=value=>{let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
function ensure(state){state.staffMarket=state.staffMarket&&typeof state.staffMarket==="object"?state.staffMarket:{processed:[],history:[]};state.staffMarket.processed=Array.isArray(state.staffMarket.processed)?state.staffMarket.processed:[];state.staffMarket.history=Array.isArray(state.staffMarket.history)?state.staffMarket.history:[];return state.staffMarket;}
function staffData(state,club){return staffApi.staffFor(state,club.id);}
function delegated(state,club,task){const data=staffData(state,club),id=data?.delegation?.firstTeam?.[task];return id?(data.employees||[]).find(person=>person.id===id&&person.role==="sportingDirector")||null:null;}
function inbox(state,subject,body,category="transfers",playerIds=[]){
 state.inbox=Array.isArray(state.inbox)?state.inbox:[];state.inboxSequence=Math.max(0,Number(state.inboxSequence)||0);const order=++state.inboxSequence;
 state.inbox.unshift({id:"mail-staff-market-"+order,category,subject,body,season:state.season,round:state.round,createdOrder:order,readAt:null,archivedAt:null,decisionPending:false,teamIds:[state.userTeamId],playerIds});
 state.inbox=state.inbox.slice(0,500);
}
function record(state,person,type,details){
 const data=staffData(state,state.teams.find(team=>team.id===state.userTeamId)),staff=data;
 const entry={season:state.season,round:state.round,employeeId:person.id,employeeName:person.name,type,...details};
 staff.history=Array.isArray(staff.history)?staff.history:[];staff.history.push(entry);staff.history=staff.history.slice(-100);
 person.career=person.career||{seasons:0,decisions:0,successfulDecisions:0};person.career.decisions=(Number(person.career.decisions)||0)+1;
 if(details.success)person.career.successfulDecisions=(Number(person.career.successfulDecisions)||0)+1;
 const market=ensure(state);market.history.push(entry);market.history=market.history.slice(-100);
 return entry;
}
function positionNeed(club,player){
 const roster=(club.players||[]).filter(p=>p.position===player.position&&p.role===player.role);
 const activeIds=player.role==="pitcher"?(player.position==="SP"?(club.rotation||[]):(club.bullpen||[])):(club.lineup||[]);
 const starters=roster.filter(p=>activeIds.includes(p.id));
 const depth=roster.length,starter=starters.length?Math.max(...starters.map(p=>Number(p.overall)||0)):0;
 return Math.max(0,75-depth*9)+Math.max(0,starter-(Number(player.overall)||0))*.6;
}
function runScouting(state,club,person,round){
 const finance=engine.clubFinanceReady?engine.clubFinanceReady(club):club.finance;
 const reports=Array.isArray(club.scoutingReports)?club.scoutingReports:[];
 const existing=new Set(reports.filter(r=>r.season===state.season).map(r=>r.playerId));
 const listings=engine.marketListings(state,300).filter(item=>!existing.has(item.playerId)&&!item.protected);
 const candidates=listings.map(item=>({item,need:positionNeed(club,item),score:(Number(item.potential)||item.overall)*.58+(Number(item.overall)||0)*.42+positionNeed(club,item)*.25})).sort((a,b)=>b.score-a.score||String(a.item.playerId).localeCompare(String(b.item.playerId)));
 const target=candidates[0]?.item;if(!target)return null;
 const cost=25000+Math.round((Number(target.overall)||50)*250);
 if(!finance||Number(finance.cash)<cost+3000000)return null;
 let report;
 try{report=engine.scoutPlayer(state,target.playerId);}catch(error){return null;}
 const skill=clamp(Number(person.skills?.talentEvaluation)||50,1,100),quality=clamp(45+skill*.48,50,94),error=Math.max(3,Math.round(26-quality*.22));
 report.quality=quality;report.confidence=clamp(100-error*3,35,91);
 report.potentialLow=clamp(Math.max(Number(report.overall)||0,(Number(target.potential)||Number(target.overall)||0)-error),Number(report.overall)||0,100);
 report.potentialHigh=clamp((Number(target.potential)||Number(target.overall)||0)+error,report.potentialLow,100);
 const saved=club.scoutingReports?.find(item=>item.playerId===target.playerId&&item.season===state.season);if(saved)Object.assign(saved,report);
 inbox(state,"Informe de scouting: "+target.name,"El director deportivo "+person.name+" exploró a "+target.name+" ("+target.position+"). Evaluación: "+quality+"/100; potencial estimado "+report.potentialLow+"–"+report.potentialHigh+". Coste: "+cost.toLocaleString("es-NI")+" C$.","scouting",[target.playerId]);
 record(state,person,"scouting",{playerId:target.playerId,playerName:target.name,cost,quality,success:true});
 return report;
}
function runSigning(state,club,person){
 const finance=engine.clubFinanceReady?engine.clubFinanceReady(club):club.finance,cash=Number(finance?.cash)||0;
 if(cash<=3000000)return null;
 const maxSpend=Math.min(Math.floor(cash*.12),cash-3000000);
 const listings=engine.marketListings(state,500).filter(item=>item.price>0&&item.price<=maxSpend);
 const options=[];
 listings.forEach(item=>{
  const reserveIds=item.role==="position"?(club.bench||[]):(club.bullpen||[]);
  const outgoing=reserveIds.map(id=>club.players.find(p=>p.id===id)).filter(p=>p&&p.role===item.role&&p.position===item.position).sort((a,b)=>(Number(a.overall)||0)-(Number(b.overall)||0))[0];
  if(!outgoing)return;
  const incomingOverall=Number(item.overall)||0,outgoingOverall=Number(outgoing.overall)||0,incomingPotential=Number(item.potential)||incomingOverall,outgoingPotential=Number(outgoing.potential)||outgoingOverall;
  const immediateUpgrade=incomingOverall>=outgoingOverall+4,prospectUpgrade=Number(item.age)<=24&&incomingPotential>=outgoingPotential+12&&incomingOverall>=outgoingOverall-2;
  if(!immediateUpgrade&&!prospectUpgrade)return;
  const need=positionNeed(club,item),score=(incomingOverall-outgoingOverall)*1.8+(incomingPotential-outgoingPotential)*.45+need*.35-(Number(item.price)/Math.max(1,maxSpend))*8;
  options.push({item,outgoing,score});
 });
 options.sort((a,b)=>b.score-a.score||a.item.price-b.item.price||String(a.item.playerId).localeCompare(String(b.item.playerId)));
 const choice=options[0];if(!choice)return null;
 try{
  const result=engine.buyPlayer(state,choice.item.playerId,choice.outgoing.id);
  inbox(state,"Fichaje delegado: "+choice.item.name,"El director deportivo "+person.name+" completó el fichaje de "+choice.item.name+" ("+choice.item.position+") por "+Number(choice.item.price).toLocaleString("es-NI")+" C$. El jugador sustituye a "+choice.outgoing.name+" en la misma posición.","transfers",[choice.item.playerId,choice.outgoing.id]);
  record(state,person,"signing",{playerId:choice.item.playerId,playerName:choice.item.name,outgoingPlayerId:choice.outgoing.id,price:choice.item.price,success:true});
  return result;
 }catch(error){return null;}
}
function runRenewal(state,club,person,mode="renewals"){
 const maximumRemaining=mode==="contracts"?0:1;
 const players=(club.players||[]).filter(player=>Number(player.contractYears)<=maximumRemaining&&Number(player.age||25)<38).sort((a,b)=>((Number(b.overall)||0)+(Number(b.potential)||0)*.15)-((Number(a.overall)||0)+(Number(a.potential)||0)*.15));
 const player=players[0];if(!player)return null;
 const skill=clamp(Number(person.skills?.negotiation)||50,1,100),current=Math.max(0,Number(player.salary)||0),raise=.01+skill*.00045,minimum=Math.round((Number(player.overall)||50)*700),maximum=Math.round((Number(player.overall)||50)*6000+100000),salary=clamp(Math.round(current*(1+raise)),minimum,maximum),years=Number(player.age)>=34?1:Number(player.age)<=27?3:2;
 try{
  const result=engine.offerContract(state,player.id,salary,years);
  inbox(state,"Renovación negociada: "+player.name,"El director deportivo "+person.name+" renovó a "+player.name+" por "+years+" temporada(s), con salario anual de "+salary.toLocaleString("es-NI")+" C$.","contracts",[player.id]);
  record(state,person,mode==="contracts"?"contract":"renewal",{playerId:player.id,playerName:player.name,salary,years,negotiationSkill:skill,success:true});
  return result;
 }catch(error){return null;}
}
function runSales(state,club,person){
 const offers=state.playerOffers||[],pending=offers.filter(offer=>offer.status==="pending"&&offer.sellerTeamId===club.id).sort((a,b)=>a.createdAtOrder-b.createdAtOrder);
 let resolved=0;
 for(const offer of pending){
  const player=club.players.find(p=>p.id===offer.playerId),buyer=state.teams.find(t=>t.id===offer.buyerTeamId),replacement=buyer?.players.find(p=>p.id===offer.outgoingPlayerId);
  if(!player||!replacement)continue;
  const terms=engine.aiPlayerOfferDecision(club,player,offer.price),protectedPlayer=engine.aiPlayerSaleTerms(club,player).protected;
  const acceptable=!protectedPlayer&&terms.accepted&&(Number(replacement.overall)||0)>=(Number(player.overall)||0)-4&&Number(offer.price)>=Number(terms.minimumOffer);
  const action=acceptable?"accept":"reject";
  const result=window.PM_PLAYER_OFFERS?.decide(state,offer.id,action);
  if(result?.ok){resolved++;record(state,person,"sale-offer",{playerId:player.id,playerName:player.name,buyerTeamId:buyer.id,price:offer.price,action,success:acceptable});}
 }
 if(resolved)inbox(state,"Dirección deportiva: ofertas evaluadas",person.name+" evaluó "+resolved+" oferta(s) recibida(s). Solo aceptó operaciones por reservas, con sustituto de la misma posición y condiciones económicas favorables.","transfers",[]);
 return resolved;
}
function process(state){
 if(!state||!state.userTeamId||!Number.isInteger(state.round))return {processed:false};
 const club=state.teams?.find(team=>team.id===state.userTeamId);if(!club)return {processed:false};
 const nextRound=state.round+1;
 const scout=delegated(state,club,"scouting"),sign=delegated(state,club,"signings"),contract=delegated(state,club,"contracts"),renew=delegated(state,club,"renewals"),sell=delegated(state,club,"sales");
 if(nextRound%6!==0&&!sell)return {processed:false};
 const market=ensure(state),key=String(state.season)+":"+String(nextRound);
 if(market.processed.includes(key))return {processed:false,duplicate:true};
 market.processed.push(key);market.processed=market.processed.slice(-400);
 const count=type=>market.history.filter(item=>item.season===state.season&&item.type===type).length;
 const result={scouting:null,signing:null,contract:null,renewal:null,sales:0};
 if(scout&&nextRound%12===0&&count("scouting")<8)result.scouting=runScouting(state,club,scout,nextRound);
 if(sign&&nextRound%24===0&&count("signing")<3)result.signing=runSigning(state,club,sign);
 if(contract&&nextRound%12===0&&count("contract")<3)result.contract=runRenewal(state,club,contract,"contracts");
 if(renew&&nextRound%12===0&&count("renewal")<6)result.renewal=runRenewal(state,club,renew,"renewals");
 if(sell)result.sales=runSales(state,club,sell);
 if(Object.values(result).some(value=>value!==null&&value!==0&&value!==false))engine.save(state);
 return {processed:true,result};
}
const original=engine.simulateRound;
if(typeof original==="function"&&!original.__staffMarketWrapped){
 const wrapped=function(state,...args){process(state);return original.call(this,state,...args);};
 wrapped.__staffMarketWrapped=true;engine.simulateRound=wrapped;
}
window.PM_STAFF_MARKET={process,runScouting,runSigning,runRenewal,runSales};
})();