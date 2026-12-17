/* Simulación deportiva autónoma de Pomares U23. No contabiliza finanzas del primer equipo. */
(() => {
"use strict";
const engine=window.PM_ENGINE,staff=window.PM_STAFF_ACADEMY,rosters=window.PM_ROSTERS;
if(!engine||!staff||!rosters)throw new Error("El motor, la academia y las plantillas deben cargarse antes de U23");
const clone=value=>JSON.parse(JSON.stringify(value));
const STAT_KEYS=["G","PA","AB","H","2B","3B","HR","R","RBI","SB","CS","BB","SO","TB","E","PO","A","IPouts","ER","UER","HA","HR_allowed","BB_allowed","SO_pitch","W","L","SV","GS"];
const emptyStats=()=>Object.fromEntries(STAT_KEYS.map(key=>[key,0]));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function buildGameTeam(state,club){
 const data=state.staffSystem.clubs[club.id],academy=data.academy;
 const eligible=academy.roster.filter(player=>Number(player.age)<=23&&player.status!=="released-age-limit");
 if(eligible.length<9)throw new Error("La academia de "+club.name+" no tiene nueve jugadores elegibles");
 const players=eligible.map(player=>({...clone(player),role:["SP","RP","CP"].includes(player.position)?"pitcher":"position",pitchingFatigue:Number(player.pitchingFatigue)||0,injury:player.injury||null}));
 let pitchers=players.filter(player=>player.role==="pitcher");
 if(!pitchers.length){const emergency=players.slice().sort((a,b)=>Number(b.overall)-Number(a.overall))[0];emergency.role="pitcher";emergency.position="RP";emergency.attributes={...(emergency.attributes||{}),velocity:Number(emergency.overall)||45,control:Number(emergency.overall)||45,movement:Number(emergency.overall)||45,stamina:Number(emergency.overall)||45};pitchers=[emergency];}
 const positionPlayers=players.filter(player=>player.role==="position").sort((a,b)=>Number(b.overall)-Number(a.overall)||Number(b.potential)-Number(a.potential));
 const battingOrder=[...positionPlayers,...pitchers].slice(0,9);
 const lineup=battingOrder.map(player=>player.id);
 const fielding={C:lineup[0],"1B":lineup[1],"2B":lineup[2],"3B":lineup[3],SS:lineup[4],LF:lineup[5],CF:lineup[6],RF:lineup[7]};
 const rotation=pitchers.filter(player=>player.position==="SP").map(player=>player.id);
 if(!rotation.length)rotation.push(...pitchers.slice(0,Math.min(5,pitchers.length)).map(player=>player.id));
 const bullpen=pitchers.filter(player=>player.position!=="SP").map(player=>player.id);
 const assigned=data.staff.assignments.u23.u23Manager;
 const manager=data.staff.employees.find(person=>person.id===assigned)||null;
 return {id:club.id,name:club.name,players,lineup,fielding,removedPlayers:[],bench:positionPlayers.slice(9).map(player=>player.id),rotation,bullpen,nextStarter:0,playerStats:Object.fromEntries(players.map(player=>[player.id,emptyStats()])),wins:0,losses:0,runsFor:0,runsAgainst:0,headToHead:{},strategy:"balanced",currentManager:manager?clone(manager):null};
}
function updateAcademyStats(state,gameTeams){
 gameTeams.forEach(team=>{
  const academy=state.staffSystem.clubs[team.id].academy;
  team.players.forEach(player=>{
   const original=academy.roster.find(item=>item.id===player.id);if(!original)return;
   original.stats=original.stats||{};
   const line=team.playerStats[player.id]||{};
   Object.keys(line).forEach(key=>{original.stats[key]=(Number(original.stats[key])||0)+(Number(line[key])||0);original.seasonStats=original.seasonStats||{};original.seasonStats[key]=(Number(original.seasonStats[key])||0)+(Number(line[key])||0);});
   original.pitchingFatigue=Number(player.pitchingFatigue)||0;
  });
 });
}
function standingsFor(competition){
 const rows=competition.standings||[],leader=Math.max(0,...rows.map(row=>row.W));
 rows.forEach(row=>{row.GB=((leader-row.W)+(row.L-(rows.length?Math.min(...rows.map(item=>item.L)):0)))/2;});
 return rows.slice().sort((a,b)=>b.W-a.W||a.L-b.L||((a.RS-a.RA)-(b.RS-b.RA))||a.clubName.localeCompare(b.clubName,"es"));
}
function updateLeaders(state,competition){
 const batters=[],pitchers=[];
 state.teams.forEach(club=>{
  const academy=state.staffSystem.clubs[club.id].academy;
  academy.roster.forEach(player=>{
   const s=player.seasonStats||player.stats||{},ab=Number(s.AB)||0,h=Number(s.H)||0,outs=Number(s.IPouts)||0;
   if(ab)batters.push({playerId:player.id,playerName:player.name,clubId:club.id,clubName:club.name,AB:ab,AVG:h/ab,H:h,HR:Number(s.HR)||0,"2B":Number(s["2B"])||0,"3B":Number(s["3B"])||0,RBI:Number(s.RBI)||0,R:Number(s.R)||0,SB:Number(s.SB)||0,BB:Number(s.BB)||0,SO:Number(s.SO)||0,OBP:(h+(Number(s.BB)||0))/(ab+(Number(s.BB)||0)+(Number(s.SF)||0))});
   if(outs)pitchers.push({playerId:player.id,playerName:player.name,clubId:club.id,clubName:club.name,IP:outs/3,ERA:(Number(s.ER)||0)*27/outs,WHIP:((Number(s.HA)||0)+(Number(s.BB_allowed)||0))/(outs/3),K:Number(s.SO_pitch)||0,SO_pitch:Number(s.SO_pitch)||0,W:Number(s.W)||0,L:Number(s.L)||0,SV:Number(s.SV)||0});
  });
 });
 competition.leaders={batting:batters.sort((a,b)=>b.AVG-a.AVG||b.H-a.H),pitching:pitchers.sort((a,b)=>a.ERA-b.ERA||b.K-a.K)};
}
function archiveSeason(state,competition=state?.staffSystem?.competition){
 if(!state||!competition)return null;
 competition.history=Array.isArray(competition.history)?competition.history:[];
 const season=Number(competition.season??state.season),existingIndex=competition.history.findIndex(item=>Number(item.season)===season);
 const existing=existingIndex>=0?competition.history[existingIndex]:null;
 const completed=Number(competition.round)>=Number(competition.schedule?.length||0)&&Number(competition.schedule?.length)>0;
 if(existing?.completed&&completed)return existing;
 const playerStats=[];
 (state.teams||[]).forEach(club=>{
  const academy=state.staffSystem?.clubs?.[club.id]?.academy;
  (academy?.roster||[]).forEach(player=>{
   const stats=clone(player.seasonStats||{});
   if(Number(stats.G)||Number(stats.PA)||Number(stats.IPouts)||Number(stats.AB)){
    playerStats.push({playerId:player.id,playerName:player.name,clubId:club.id,clubName:club.name,age:player.age,position:player.position,role:player.role,overall:player.overall,potential:player.potential,stats});
   }
  });
 });
 const record={
  season,completed,championId:competition.championId||null,championName:competition.championName||null,
  roundsPlayed:Number(competition.round)||0,totalRounds:Number(competition.schedule?.length)||0,
  gamesPlayed:(competition.results||[]).length,standings:clone(competition.standings||[]),
  leaders:clone(competition.leaders||{batting:[],pitching:[]}),results:clone(competition.results||[]),playerStats
 };
 if(existingIndex>=0)competition.history[existingIndex]=record;else competition.history.push(record);
 competition.history.sort((a,b)=>Number(a.season)-Number(b.season));
 competition.history=competition.history.slice(-20);
 return record;
}
function simulateRound(state){
 staff.initialize(state);
 const competition=state.staffSystem.competition;
 if(competition.round>=competition.schedule.length)return null;
 const fixtures=competition.schedule[competition.round],gameTeams=state.teams.map(club=>buildGameTeam(state,club));
 const simulation={season:state.season,round:competition.round,teams:gameTeams,trackStats:true,trackRivalries:false};
 const results=fixtures.map(fixture=>{
  const result=engine.playSportingOnly(simulation,fixture);
  return {...result,homeId:fixture.home,awayId:fixture.away,round:fixture.round,game:fixture.game,date:fixture.date||null};
 });
 competition.results=Array.isArray(competition.results)?competition.results:[];
 competition.results.push(...clone(results));
 results.forEach(result=>{
  const home=competition.standings.find(row=>row.clubId===result.homeId),away=competition.standings.find(row=>row.clubId===result.awayId);
  if(!home||!away)return;
  home.GP++;away.GP++;home.RS+=result.homeRuns;home.RA+=result.awayRuns;away.RS+=result.awayRuns;away.RA+=result.homeRuns;
  if(result.homeRuns>result.awayRuns){home.W++;away.L++;home.streak=home.streak.startsWith("W")?"W"+(Number(home.streak.slice(1))+1):"W1";away.streak=away.streak.startsWith("L")?"L"+(Number(away.streak.slice(1))+1):"L1";}
  else{away.W++;home.L++;away.streak=away.streak.startsWith("W")?"W"+(Number(away.streak.slice(1))+1):"W1";home.streak=home.streak.startsWith("L")?"L"+(Number(home.streak.slice(1))+1):"L1";}
 });
 updateAcademyStats(state,gameTeams);
 competition.round++;
 competition.standings=standingsFor(competition);
 updateLeaders(state,competition);
 if(competition.round===competition.schedule.length){
  const champion=competition.standings[0]||null;
  competition.championId=champion?.clubId||null;competition.championName=champion?.clubName||null;
  archiveSeason(state,competition);
 }
 return {round:competition.round,results,standings:clone(competition.standings),championId:competition.championId};
}
function publishOffDayDigest(state,roundResults,date,dayIndex){
 const competition=state.staffSystem.competition,teams=new Map(state.teams.map(team=>[team.id,team.name]));
 const results=roundResults.flatMap(item=>item?.results||[]);
 const scoreLines=results.map(result=>(teams.get(result.awayId)||result.awayId)+" "+result.awayRuns+"–"+result.homeRuns+" "+(teams.get(result.homeId)||result.homeId));
 const batting=competition.leaders?.batting?.[0],pitching=competition.leaders?.pitching?.[0];
 const highlights=[];
 if(batting)highlights.push("bateador destacado: "+batting.playerName+" ("+batting.clubName+", AVG "+batting.AVG.toFixed(3)+")");
 if(pitching)highlights.push("lanzador destacado: "+pitching.playerName+" ("+pitching.clubName+", ERA "+pitching.ERA.toFixed(2)+")");
 const message="Pomares U23 · "+date+" · jornada doble "+dayIndex+": "+scoreLines.join("; ")+". "+(highlights.length?highlights.join("; ")+".":"");
 engine.addNews(state,message,{category:"league",type:"u23-result",round:state.round,stage:"Pomares U23 · día de descanso",teamIds:state.teams.map(team=>team.id),playerIds:[batting?.playerId,pitching?.playerId].filter(Boolean)});
 return {date,rounds:roundResults.map(item=>item.round),results:results.length,message};
}
function simulateOffDays(state){
 staff.initialize(state);
 const competition=state.staffSystem.competition,completed=[];
 if(competition.round>=competition.schedule.length)return completed;
 for(let index=0;index<4&&competition.round<competition.schedule.length;index++){
  const result=simulateRound(state);
  if(!result)break;
  completed.push(result);
  if(index===1||index===3){
   const first=completed.length-2,fixtures=competition.schedule[result.round-1]||[];
   publishOffDayDigest(state,completed.slice(first),fixtures[0]?.date||null,index===1?1:2);
  }
 }
 return completed;
}
function competitionOverview(state){
 staff.initialize(state);const competition=state.staffSystem.competition;
 return {name:competition.name,season:competition.season,round:competition.round,totalRounds:competition.schedule.length,championId:competition.championId,championName:competition.championName,standings:clone(competition.standings),leaders:clone(competition.leaders),nextGames:clone(competition.schedule[competition.round]||[]),recentResults:clone(competition.results||[]),history:clone(competition.history||[])};
}
const baseSimulateMainRound=engine.simulateRound;
engine.simulateRound=function(state,...args){
 const previousRound=Number(state?.round)||0;
 const result=baseSimulateMainRound.apply(this,[state,...args]);
 const currentRound=Number(state?.round)||0;
 if(result&&currentRound>previousRound&&currentRound%4===0&&state.staffSystem?.competition?.round<state.staffSystem.competition.schedule.length)simulateOffDays(state);
 return result;
};
window.PM_U23={simulateRound,simulateOffDays,publishOffDayDigest,competitionOverview,buildGameTeam,updateLeaders,archiveSeason};
})();