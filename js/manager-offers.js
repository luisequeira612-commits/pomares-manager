/* Ofertas de trabajo para el mánager del club usuario. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.PM_MANAGER_OFFERS=api;
})(typeof window!=="undefined"?window:globalThis,function(){
 "use strict";
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const roundMoney=n=>Math.round(Number(n)||0);
 function ensure(state){
  state.managerOffers=Array.isArray(state.managerOffers)?state.managerOffers:[];
  state.managerOfferSequence=Math.max(0,Number(state.managerOfferSequence)||0);
  state.managerOfferRounds=Array.isArray(state.managerOfferRounds)?state.managerOfferRounds:[];
  state.managerArchive=Array.isArray(state.managerArchive)?state.managerArchive:[];
  state.inbox=Array.isArray(state.inbox)?state.inbox:[];
  state.inboxSequence=Math.max(0,Number(state.inboxSequence)||0);
  return state.managerOffers;
 }
 function reputation(manager){
  const career=manager?.career||{},games=Math.max(0,Number(career.games)||0),wins=Math.max(0,Number(career.wins)||0);
  const pct=games?wins/games:.5,championships=Math.max(0,Number(career.championships)||0);
  return clamp(Math.round(35+pct*35+Math.min(12,wins/30)+Math.min(18,championships*6)),25,95);
 }
 function groupRank(state,club){
  const group=(state.teams||[]).filter(team=>team.group===club.group);
  group.sort((a,b)=>(Number(b.wins)||0)-(Number(a.wins)||0)||(Number(a.losses)||0)-(Number(b.losses)||0)||String(a.id).localeCompare(String(b.id)));
  return group.findIndex(team=>team.id===club.id)+1;
 }
 function updateMail(state,offer,body,pending=true){
  const mail=state.inbox.find(item=>item.offerId===offer.id);
  if(!mail)return null;
  if(body)mail.body=body;
  mail.decisionPending=pending;
  mail.updatedAt=new Date().toISOString();
  return mail;
 }
 function createMail(state,offer){
  const order=++state.inboxSequence;
  state.inbox.unshift({
   id:"mail-"+order,category:"management",subject:"Oferta para dirigir a "+offer.targetTeamName,
   body:offer.targetTeamName+" quiere contratarte como mánager. Objetivo: "+offer.objective.label+". Salario anual: "+offer.salary.toLocaleString("es-NI")+" C$. Duración: "+offer.years+" temporadas. Responde antes de la jornada "+offer.deadlineRound+".",
   season:offer.season,round:offer.round,createdOrder:order,readAt:null,archivedAt:null,
   decisionPending:true,decisionType:"manager-offer",offerId:offer.id,teamIds:[offer.fromTeamId,offer.targetTeamId],playerIds:[]
  });
 }
 function sync(state){
  const offers=ensure(state),engine=typeof window!=="undefined"?window.PM_ENGINE:null;
  if(!engine||!Array.isArray(state.teams)||!Number.isInteger(state.round))return 0;
  const user=state.teams.find(team=>team.id===state.userTeamId),manager=user?.currentManager;
  if(!user||!manager||state.round<1)return 0;
  let changed=0;
  offers.forEach(offer=>{
   if(offer.status==="pending"&&state.round>offer.deadlineRound){
    offer.status="expired";offer.resolvedRound=state.round;
    updateMail(state,offer,"La oferta de "+offer.targetTeamName+" ha caducado.",false);changed++;
   }
  });
  const key=String(state.season)+":"+String(state.round);
  if(state.managerOfferRounds.includes(key))return changed;
  state.managerOfferRounds.push(key);state.managerOfferRounds=state.managerOfferRounds.slice(-400);
  if(state.round%12!==0||offers.some(offer=>offer.status==="pending")||state.inbox.some(message=>message.decisionPending))return changed;
  const managerRep=reputation(manager),managerFit=club=>Number(engine.managerCandidateFit?.(club,manager))||0;
  const candidates=state.teams.filter(club=>club.id!==user.id&&club.currentManager?.id!==manager.id).map(club=>{
   const rank=groupRank(state,club),targetRank=clamp(Number(club.currentManager?.objective?.targetRank)||5,1,10);
   const games=(Number(club.wins)||0)+(Number(club.losses)||0),winPct=games?(Number(club.wins)||0)/games:.5;
   const underperformance=Math.max(0,rank-targetRank),poorForm=games>=20&&winPct<.42;
   const fit=managerFit(club),recentChange=Number(club.managerChangeSeason)===Number(state.season)?1:0;
   const pressure=underperformance*7+(poorForm?22:0)+recentChange*12;
   return {club,rank,targetRank,underperformance,poorForm,fit,score:fit+pressure+managerRep*.08};
  }).filter(item=>item.fit>=48&&(item.underperformance>0||item.poorForm||item.score>=75));
  candidates.sort((a,b)=>b.score-a.score||a.club.id.localeCompare(b.club.id));
  const choice=candidates[0];if(!choice)return changed;
  const target=choice.club,fit=choice.fit;
  const salary=roundMoney(115000+managerRep*3200+fit*1400),years=managerRep>=75&&fit>=72?3:2;
  const objective=choice.rank>choice.targetRank?{targetRank:Math.max(1,choice.targetRank),label:"Clasificar a playoffs y cumplir las metas de la directiva"}:{targetRank:Math.max(1,choice.targetRank),label:"Mantener al equipo entre los mejores de su grupo"};
  const offer={
   id:"manager-offer-"+(++state.managerOfferSequence),status:"pending",season:state.season,round:state.round,
   deadlineRound:Math.min(152,state.round+6),managerId:manager.id,managerName:manager.name,
   fromTeamId:user.id,fromTeamName:user.name,targetTeamId:target.id,targetTeamName:target.name,
   targetManagerId:target.currentManager?.id||null,managerReputation:managerRep,fit:Math.round(fit),
   objective,salary,years,maxSalary:roundMoney(salary*1.3),createdOrder:state.managerOfferSequence
  };
  offers.push(offer);offers.splice(0,Math.max(0,offers.length-50));createMail(state,offer);
  engine.addNews?.(state,"La directiva de "+target.name+" presentó una oferta para contratar a "+manager.name+".",{category:"club",type:"manager-offer",season:state.season,round:state.round,teamIds:[user.id,target.id],playerIds:[]});
  return changed+1;
 }
 function find(state,id){return ensure(state).find(offer=>offer.id===id)||null;}
 function resolveMail(state,offer,body){
  const mail=updateMail(state,offer,body,false);
  if(mail)mail.resolvedAt=new Date().toISOString();
 }
 function decide(state,id,action,counterSalary){
  const offer=find(state,id),engine=typeof window!=="undefined"?window.PM_ENGINE:null;
  if(!offer||offer.status!=="pending")return {ok:false,error:"La oferta ya no está disponible."};
  if(state.round>offer.deadlineRound){offer.status="expired";offer.resolvedRound=state.round;resolveMail(state,offer,"La oferta ha caducado.");return {ok:false,error:"El plazo de la oferta ha vencido."};}
  const user=state.teams.find(team=>team.id===state.userTeamId),target=state.teams.find(team=>team.id===offer.targetTeamId);
  if(!user||!target||user.currentManager?.id!==offer.managerId||target.currentManager?.id!==offer.targetManagerId)return {ok:false,error:"La situación de los clubes cambió y esta oferta ya no es válida."};
  if(action==="reject"){
   offer.status="rejected";offer.resolvedRound=state.round;resolveMail(state,offer,"Has rechazado la oferta de "+offer.targetTeamName+".");engine?.save?.(state);return {ok:true,status:offer.status};
  }
  if(action==="counter"){
   const amount=roundMoney(counterSalary);
   if(amount<=offer.salary)return {ok:false,error:"La contraoferta debe superar el salario propuesto."};
   if(amount>offer.maxSalary)return {ok:false,error:"La directiva no puede superar "+offer.maxSalary.toLocaleString("es-NI")+" C$ anuales."};
   offer.salary=amount;offer.counterSalary=amount;offer.negotiated=true;
   updateMail(state,offer,"La directiva de "+offer.targetTeamName+" aceptó negociar. Nueva oferta: "+amount.toLocaleString("es-NI")+" C$ anuales durante "+offer.years+" temporadas. La decisión sigue pendiente.",true);
   engine?.save?.(state);return {ok:true,status:"pending",counterAccepted:true,salary:amount};
  }
  if(action!=="accept")return {ok:false,error:"Acción no válida."};
  const oldManager=user.currentManager,oldTargetManager=target.currentManager;
  oldManager.status="departed";oldManager.clubId=user.id;oldManager.clubName=user.name;oldManager.departedSeason=state.season;oldManager.departureReason="Aceptó una oferta de otro club";
  state.managerArchive.push({...oldManager,career:{...(oldManager.career||{})},objective:{...(oldManager.objective||{})}});
  const sequence=(Number(user.managerSequence)||1)+1;user.managerSequence=sequence;
  user.currentManager=engine.selectManagerCandidate(user,state.season,sequence);
  user.managerChangeSeason=state.season;
  if(oldTargetManager){
   oldTargetManager.status="dismissed";oldTargetManager.clubId=target.id;oldTargetManager.clubName=target.name;oldTargetManager.departedSeason=state.season;oldTargetManager.departureReason="Reemplazado tras aceptar una oferta de trabajo";
   state.managerArchive.push({...oldTargetManager,career:{...(oldTargetManager.career||{})},objective:{...(oldTargetManager.objective||{})}});
  }
  target.managerSequence=Math.max(1,Number(target.managerSequence)||1)+1;
  const clubHistory=Array.isArray(oldManager.clubHistory)?oldManager.clubHistory.slice():[];clubHistory.push({clubId:user.id,clubName:user.name,appointedSeason:Number(oldManager.appointedSeason)||state.season,departedSeason:state.season,departureReason:"Aceptó una oferta de otro club"});clubHistory.push({clubId:target.id,clubName:target.name,appointedSeason:state.season,departedSeason:null,departureReason:null});const hired={...oldManager,status:"active",clubId:target.id,clubName:target.name,clubHistory,appointedSeason:state.season,objective:{targetRank:offer.objective.targetRank,competition:"group",season:state.season},annualSalary:offer.salary,contractYears:offer.years};
  target.currentManager=hired;target.managerChangeSeason=state.season;
  state.userTeamId=target.id;
  if(target.finance)state.economy=target.finance;
  offer.status="accepted";offer.resolvedRound=state.round;offer.acceptedTeamId=target.id;
  resolveMail(state,offer,"Has aceptado dirigir a "+target.name+". Tu antiguo club ha nombrado a "+user.currentManager.name+".");
  engine?.addNews?.(state,oldManager.name+" deja "+user.name+" y asume la dirección de "+target.name+".",{category:"club",type:"manager-change",season:state.season,round:state.round,teamIds:[user.id,target.id],playerIds:[]});
  engine?.save?.(state);
  return {ok:true,status:offer.status,newTeamId:target.id,previousTeamId:user.id,newManager:user.currentManager.name};
 }
 return {ensure,sync,find,decide,reputation,groupRank};
});
