/* Conecta las delegaciones del staff con las decisiones reales antes de cada partido. */
(() => {
"use strict";
const engine=window.PM_ENGINE,staffApi=window.PM_STAFF_ACADEMY;
if(!engine||!staffApi)throw new Error("El motor y el cuerpo técnico deben cargarse antes de staff-delegation.js");
const $=selector=>document.querySelector(selector),clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const hash=value=>{let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const quality=(person,key)=>clamp(Number(person?.skills?.[key])||50,1,100);
function staffFor(state,club){return staffApi.staffFor(state,club.id);}
function delegatedPerson(data,scope,task){const id=data?.staff?.delegation?.[scope]?.[task];return id?(data.staff.employees||[]).find(person=>person.id===id)||null:null;}
function available(player){return typeof engine.playerAvailable==="function"?engine.playerAvailable(player):!(player?.injury&&player.injury.gamesRemaining>0);}
function buildLineup(club,seed){
 const proposed=engine.management(club.players||[]),players=club.players||[],byId=new Map(players.map(player=>[player.id,player]));
 let lineup=(proposed.lineup||[]).filter(id=>byId.has(id)&&available(byId.get(id))).slice(0,9);
 const remaining=players.filter(player=>player.role==="position"&&available(player)&&!lineup.includes(player.id)).sort((a,b)=>(Number(b.overall)||0)-(Number(a.overall)||0));
 while(lineup.length<9&&remaining.length)lineup.push(remaining.shift().id);
 if(lineup.length!==9)return null;
 const fieldingPlayers=lineup.map(id=>byId.get(id)),find=position=>fieldingPlayers.find(player=>player.position===position)?.id,outfield=fieldingPlayers.filter(player=>player.position==="OF");
 return {lineup,bench:players.filter(player=>player.role==="position"&&!lineup.includes(player.id)).map(player=>player.id),fielding:{C:find("C"),"1B":find("1B"),"2B":find("2B"),"3B":find("3B"),SS:find("SS"),LF:outfield[0]?.id,CF:outfield[1]?.id,RF:outfield[2]?.id}};
}
function applyLineup(club,proposal,manager,seed){
 if(!proposal)return false;
 const skill=quality(manager,"offensiveStrategy"),lineup=proposal.lineup.slice(),players=club.players||[];
 // Un staff menos competente puede equivocarse en un matchup cerrado.
 for(let slot=0;slot<lineup.length;slot++){
  const roll=hash(seed+":lineup:"+slot)%1000/1000;
  if(roll<(100-skill)*.002){
   const starter=players.find(player=>player.id===lineup[slot]);
   const alternative=proposal.bench.map(id=>players.find(player=>player.id===id)).filter(player=>player&&available(player)&&player.position===starter?.position).sort((a,b)=>(Number(b.overall)||0)-(Number(a.overall)||0))[0];
   if(alternative&&Math.abs((Number(starter?.overall)||0)-(Number(alternative.overall)||0))<=8){proposal.bench=proposal.bench.filter(id=>id!==alternative.id);proposal.bench.push(lineup[slot]);lineup[slot]=alternative.id;}
  }
 }
 const selected=lineup.map(id=>players.find(player=>player.id===id)).filter(Boolean),find=position=>selected.find(player=>player.position===position)?.id,outfield=selected.filter(player=>player.position==="OF");
 club.lineup=lineup;club.bench=proposal.bench;club.fielding={C:find("C"),"1B":find("1B"),"2B":find("2B"),"3B":find("3B"),SS:find("SS"),LF:outfield[0]?.id,CF:outfield[1]?.id,RF:outfield[2]?.id};
 return true;
}
function applyPitching(club,coach,seed){
 const pitchers=(club.players||[]).filter(player=>(player.role==="pitcher"||["SP","RP","CP"].includes(player.position))&&available(player)),skill=quality(coach,"bullpenManagement");
 const score=(player,kind)=>{const attrs=player.attributes||{},overall=Number(player.overall)||0,fatigue=Number(player.pitchingFatigue)||0,control=Number(attrs.control)||50,velocity=Number(attrs.velocity)||50,movement=Number(attrs.movement)||50,noise=((hash(seed+":"+kind+":"+player.id)%1000)/1000-.5)*(100-skill)*.10;return overall*.55+control*.15+velocity*.12+movement*.18-fatigue*(.12+(100-skill)*.001)+noise;};
 const rotation=pitchers.filter(player=>player.position==="SP").sort((a,b)=>score(b,"rotation")-score(a,"rotation")||String(a.id).localeCompare(String(b.id))).slice(0,5).map(player=>player.id);
 const bullpen=pitchers.filter(player=>player.position!=="SP").sort((a,b)=>score(b,"bullpen")-score(a,"bullpen")||String(a.id).localeCompare(String(b.id))).map(player=>player.id);
 club.rotation=rotation;
 club.bullpen=bullpen;
 if(club.nextStarter>=rotation.length)club.nextStarter=0;
 delete club.manualStarterId;
 return true;
}
function applyTrainingPlan(club,director,season,state){
 const skill=quality(director,"playerDevelopment"),decisions=[];
 (club.players||[]).forEach(player=>{
  if(!player.attributes||Number(player.age)>=35||Number(player.potential)<=Number(player.overall))return;
  const pitcher=player.role==="pitcher"||["SP","RP","CP"].includes(player.position);
  const preferred=pitcher?["velocity","control","movement","stamina"]:["contact","power","speed","defense"];
  const keys=preferred.filter(key=>Object.prototype.hasOwnProperty.call(player.attributes,key));
  if(!keys.length)return;
  const ranked=keys.slice().sort((a,b)=>(Number(player.attributes[a])||0)-(Number(player.attributes[b])||0)||a.localeCompare(b));
  const roll=(hash(club.id+":"+season+":training:"+player.id)%1000)/1000;
  const madeError=roll>(skill/100);
  const focus=madeError?ranked[Math.min(ranked.length-1,1+(hash(player.id+":"+season+":staff-error")%(ranked.length-1||1)))]:ranked[0];
  const previous=player.developmentFocus||null;
  player.developmentFocus=focus;
  decisions.push({playerId:player.id,playerName:player.name,position:player.position,focus,previous,skill,madeError,weakestAttribute:ranked[0]});
  director.career=director.career||{seasons:0,decisions:0,successfulDecisions:0};
  director.career.decisions=(Number(director.career.decisions)||0)+1;
  if(!madeError&&focus===ranked[0])director.career.successfulDecisions=(Number(director.career.successfulDecisions)||0)+1;
 });
 const data=state?.staffSystem?.clubs?.[club.id];
 if(data?.staff){data.staff.history=Array.isArray(data.staff.history)?data.staff.history:[];data.staff.history.push({season,employeeId:director.id,employeeName:director.name,type:"training-plan",decisions:decisions.length,successful:decisions.filter(item=>!item.madeError).length,players:decisions});data.staff.history=data.staff.history.slice(-30);}
 return decisions;
}
function applyDelegations(state){
 if(!state||!state.userTeamId)return;
 const club=state.teams?.find(team=>team.id===state.userTeamId);if(!club)return;
 const data=staffFor(state,club);if(!data)return;
 const seed=club.id+":"+state.season+":"+state.round;
 const lineupManager=delegatedPerson(data,"firstTeam","lineup");
 if(lineupManager?.role==="fieldManager")applyLineup(club,buildLineup(club,seed),lineupManager,seed);
 const pitchingCoach=delegatedPerson(data,"firstTeam","bullpen");
 if(pitchingCoach?.role==="pitchingCoach")applyPitching(club,pitchingCoach,seed);
}
function bindEngineMethod(name){
 const original=engine[name];if(typeof original!=="function"||original.__staffDelegationWrapped)return;
 const wrapped=function(state,...args){applyDelegations(state);return original.call(this,state,...args);};
 wrapped.__staffDelegationWrapped=true;engine[name]=wrapped;
}
["simulateRound","startGameSession","startPostseasonGameSession"].forEach(bindEngineMethod);
if(typeof engine.newSeason==="function"&&!engine.newSeason.__staffTrainingWrapped){
 const originalNewSeason=engine.newSeason;
 const wrappedNewSeason=function(state,...args){
  const club=state?.teams?.find(team=>team.id===state.userTeamId),data=club?staffFor(state,club):null,director=data?delegatedPerson(data,"firstTeam","training"):null;
  if(club&&director?.role==="developmentDirector"&&Number(state.round)===Number(state.schedule?.length))applyTrainingPlan(club,director,Number(state.season)+1,state);
  return originalNewSeason.call(this,state,...args);
 };
 wrappedNewSeason.__staffTrainingWrapped=true;engine.newSeason=wrappedNewSeason;
}
function previewLineup(){
 const state=window.PM_CURRENT_STATE,club=state?.teams?.find(team=>team.id===state.userTeamId);if(!club)return;
 const proposal=buildLineup(club,club.id+":"+state.season+":"+state.round);if(!proposal){alert("No hay nueve jugadores de posición disponibles para formar una alineación completa.");return;}
 const byId=new Map(club.players.map(player=>[player.id,player])),body=$("#auto-lineup-preview");if(!body)return;
 body.innerHTML=proposal.lineup.map((id,index)=>{const player=byId.get(id);return '<li><b>'+(index+1)+'.</b> '+String(player?.name||"Jugador")+' <span>'+(index===8?"DH":String(player?.position||"—"))+' · '+(Number(player?.overall)||0)+' OVR</span></li>';}).join("");
 const dialog=$("#auto-lineup-dialog");dialog._proposal=proposal;if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
}
function installButton(){
 const tbody=$("#lineup");if(!tbody)return false;
 const heading=tbody.closest("section,.panel")?.querySelector("h2");if(!heading||$("#auto-lineup-button"))return false;
 const button=document.createElement("button");button.id="auto-lineup-button";button.type="button";button.className="secondary auto-lineup-button";button.textContent="Alineación automática";
 button.addEventListener("click",previewLineup);heading.insertAdjacentElement("afterend",button);
 if(!$("#auto-lineup-dialog")){const dialog=document.createElement("dialog");dialog.id="auto-lineup-dialog";dialog.className="profile-dialog auto-lineup-dialog";dialog.innerHTML='<button type="button" class="secondary profile-close" data-auto-cancel>Cerrar</button><p class="eyebrow">PROPUESTA DEL CUERPO TÉCNICO</p><h2>Vista previa de alineación</h2><p>Revisa el orden al bate. La plantilla no cambiará hasta que confirmes.</p><ol id="auto-lineup-preview"></ol><div class="auto-lineup-actions"><button type="button" class="secondary" data-auto-cancel>Cancelar</button><button type="button" class="primary" data-auto-confirm>Confirmar alineación</button></div>';document.body.append(dialog);
  dialog.addEventListener("click",event=>{if(event.target===dialog||event.target.closest("[data-auto-cancel]"))dialog.close();if(event.target.closest("[data-auto-confirm]")){const state=window.PM_CURRENT_STATE,club=state?.teams?.find(team=>team.id===state.userTeamId),proposal=dialog._proposal;if(!club||!proposal)return;if(state.gameSession&&!state.gameSession.result||state.roundSessions?.some(session=>!session.result)){alert("No puedes cambiar la alineación durante una jornada en curso.");return;}club.lineup=proposal.lineup.slice();club.bench=proposal.bench.slice();club.fielding={...proposal.fielding};engine.save(state);dialog.close();const rows=$("#lineup");rows?.querySelectorAll("select.lineup-choice").forEach((select,index)=>{if(club.lineup[index])select.value=club.lineup[index];});const byId=new Map(club.players.map(player=>[player.id,player]));const bench=$("#bench");if(bench)bench.textContent=club.bench.map(id=>byId.get(id)?.name).filter(Boolean).join(", ");const message=$("#game-result");if(message)message.textContent="Alineación automática confirmada. Puedes seguir ajustándola manualmente.";}});
 }
 return true;
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",installButton);else installButton();
document.addEventListener("click",event=>{if(event.target.closest('[data-view-target="plantilla"]'))installButton();});
const observer=typeof MutationObserver!=="undefined"?new MutationObserver(installButton):null;
if(observer&&document.body)observer.observe(document.body,{childList:true,subtree:true});
window.PM_STAFF_DELEGATION={applyDelegations,buildLineup,applyPitching,applyTrainingPlan,previewLineup};
})();