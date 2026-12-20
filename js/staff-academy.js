/* Cuerpo técnico, academia y competición Pomares U23.
   Este módulo amplía el estado existente sin reemplazar el motor principal. */
(() => {
"use strict";
const engine=window.PM_ENGINE;
if(!engine)throw new Error("PM_ENGINE debe cargarse antes de staff-academy.js");
const FIRST_NAMES=["Adrián","Ángel","Brandon","Carlos","Cristian","Daniel","David","Eduardo","Emmanuel","Erick","Esteban","Fernando","Francisco","Gabriel","Gerald","Henry","Isaac","Javier","Johan","Jonathan","José","Juan","Kevin","Luis","Manuel","Marcos","Mario","Miguel","Noel","Óscar","Pablo","Pedro","Rafael","Ramón","Ricardo","Roberto","Samuel","Sergio","Wilber","William"];
const LAST_NAMES=["Acuña","Aguilar","Alvarado","Blandón","Brenes","Calero","Castillo","Cruz","Dávila","Delgado","Díaz","Espinoza","Flores","García","Gómez","González","Gutiérrez","Hernández","López","Luna","Martínez","Medina","Mendoza","Méndez","Morales","Moreno","Navarro","Obando","Ortega","Pérez","Ramírez","Reyes","Rivera","Rodríguez","Ruiz","Sánchez","Santos","Suárez","Torres","Vargas","Vásquez","Zamora","Barrera","Cáceres","Chavarría","Escobar","Galeano","Jarquín","Mairena","Pineda","Ramos","Ríos","Salazar","Téllez","Urbina","Valle","Zelaya","Castro"];
const POSITIONS=["C","1B","2B","3B","SS","OF","OF","OF","SP","SP","RP","RP"];
const FIRST_ROLES=["fieldManager","pitchingCoach","developmentDirector","sportingDirector"];
const U23_ROLES=["u23Manager","u23PitchingCoach","u23HittingCoach","u23DefenseCoach","academyDirector"];
const ROLE_LABELS={fieldManager:"Mánager de campo",pitchingCoach:"Entrenador de pitcheo",developmentDirector:"Director de desarrollo",sportingDirector:"Director deportivo",u23Manager:"Mánager U23",u23PitchingCoach:"Entrenador de pitcheo U23",u23HittingCoach:"Entrenador de bateo U23",u23DefenseCoach:"Entrenador defensivo U23",academyDirector:"Director de academia"};
const RESPONSIBILITIES=["lineup","bullpen","training","scouting","contracts","renewals","sales","signings"];
const hash=value=>{let h=2166136261;for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const roll=seed=>(hash(seed)%1000000)/1000000;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const STAFF_ROLE_BASE={fieldManager:75000,pitchingCoach:62000,developmentDirector:68000,sportingDirector:75000,u23Manager:52000,u23PitchingCoach:48000,u23HittingCoach:48000,u23DefenseCoach:45000,academyDirector:58000};
function staffAnnualSalary(person){
 const reputation=clamp(Number(person?.reputation)||25,25,95),skill=clamp(Number(person?.skills?.[person?.specialty])||50,35,95);
 const base=STAFF_ROLE_BASE[person?.role]||60000;
 return Math.min(250000,Math.round((base+reputation*1000+skill*600)/1000)*1000);
}
const pick=(items,seed)=>items[Math.floor(roll(seed)*items.length)];
const uniqueName=(seed,clubId=null)=>{const banked=window.PM_ROSTER_NAMES?.isBanked(clubId),caribbean=window.PM_ROSTER_NAMES?.isCaribbean(clubId);return (caribbean?window.PM_ROSTER_NAMES.first(seed):pick(FIRST_NAMES,seed+":first"))+" "+(banked?window.PM_ROSTER_NAMES.surname(clubId,seed):pick(LAST_NAMES,seed+":last"));};
function employee(club,season,role,index){
 const seed=club.id+":"+season+":"+role+":"+index,skills={};
 ["leadership","negotiation","talentEvaluation","playerDevelopment","offensiveStrategy","bullpenManagement","defensiveCoaching","recruitment"].forEach(key=>skills[key]=35+Math.floor(roll(seed+":"+key)*61));
 const focus=role==="sportingDirector"?"negotiation":role==="academyDirector"?"talentEvaluation":role==="u23HittingCoach"?"offensiveStrategy":role==="u23PitchingCoach"||role==="pitchingCoach"?"bullpenManagement":role==="u23DefenseCoach"?"defensiveCoaching":role==="developmentDirector"?"playerDevelopment":"leadership";
 const reputation=25+Math.floor(roll(seed+":rep")*71),age=30+Math.floor(roll(seed+":age")*26);
 return {id:"staff-"+club.id+"-"+role+"-"+season+"-"+index,name:uniqueName(seed),age,role,roleLabel:ROLE_LABELS[role],reputation,skills,specialty:focus,philosophy:pick(["Desarrollo paciente","Resultados inmediatos","Equilibrio y profundidad","Apuesta por el talento joven"],seed+":philosophy"),annualSalary:staffAnnualSalary({role,reputation,skills,specialty:focus}),contractYears:1+Math.floor(roll(seed+":contract")*3),appointedSeason:season,experience:Math.max(0,age-28),career:{seasons:0,decisions:0,successfulDecisions:0}};
}
function createStaff(club,season){
 const employees=[...FIRST_ROLES,...U23_ROLES].map((role,index)=>employee(club,season,role,index));
 const firstTeam=Object.fromEntries(FIRST_ROLES.map(role=>[role,employees.find(person=>person.role===role).id]));
 const u23=Object.fromEntries(U23_ROLES.map(role=>[role,employees.find(person=>person.role===role).id]));
 return {employees,delegation:{firstTeam:{lineup:null,bullpen:null,training:null,scouting:null,contracts:null,renewals:null,sales:null,signings:null},u23:Object.fromEntries(["lineup","bullpen","training","recruitment","development"].map(key=>[key,u23[key==="lineup"?"u23Manager":key==="bullpen"?"u23PitchingCoach":key==="training"?"u23HittingCoach":key==="recruitment"?"academyDirector":"academyDirector"]]))},assignments:{firstTeam,u23},history:[]};
}
function makeProspect(club,season,index,age,kind="intake"){
 const seed=club.id+":"+season+":"+kind+":"+index,position=pick(POSITIONS,seed+":position"),pitcher=["SP","RP"].includes(position),overall=25+Math.floor(roll(seed+":overall")*39),ceiling=Math.min(99,overall+12+Math.floor(roll(seed+":ceiling")*42)),elite=roll(seed+":elite")<.025;
 const potential=elite?Math.max(ceiling,88+Math.floor(roll(seed+":elite-potential")*10)):ceiling;
 const attributes=pitcher?{velocity:clamp(overall+Math.floor(roll(seed+":v")*19)-9,15,99),control:clamp(overall+Math.floor(roll(seed+":c")*19)-9,15,99),movement:clamp(overall+Math.floor(roll(seed+":m")*19)-9,15,99),stamina:clamp(overall+Math.floor(roll(seed+":s")*19)-9,15,99)}:{contact:clamp(overall+Math.floor(roll(seed+":contact")*19)-9,15,99),power:clamp(overall+Math.floor(roll(seed+":power")*19)-9,15,99),speed:clamp(overall+Math.floor(roll(seed+":speed")*19)-9,15,99),defense:clamp(overall+Math.floor(roll(seed+":defense")*19)-9,15,99)};
 return {id:"u23-"+club.id+"-"+season+"-"+kind+"-"+index,name:uniqueName(seed,club.id),age,position,role:pitcher?"pitcher":"position",overall,potential,attributes,bats:roll(seed+":bats")>.5?"D":"Z",throws:pitcher&&roll(seed+":throws")>.86?"Z":"D",status:"academy",signedSeason:kind==="intake"?null:season,joinedSeason:season,development:{focus:null,lastOverall:overall,history:[]},stats:{G:0,PA:0,AB:0,H:0,HR:0,RBI:0,BB:0,SO:0,SB:0,IPouts:0,ER:0,HA:0,SO_pitch:0,W:0,L:0,SV:0},seasonStats:{G:0,PA:0,AB:0,H:0,HR:0,RBI:0,BB:0,SO:0,SB:0,IPouts:0,ER:0,HA:0,SO_pitch:0,W:0,L:0,SV:0},isElite:elite};
}
function initialAcademy(club,season){
 const roster=Array.from({length:18},(_,i)=>makeProspect(club,season,i,15+Math.floor(roll(club.id+":initial-age:"+i)*9),"initial"));
 return {roster,annualIntakes:[],reports:[],released:[],promoted:[],lastIntakeSeason:null};
}
function buildSchedule(teamIds,season,mainSchedule=[]){
 const ids=teamIds.slice(),series=[];
 if(ids.length<2||ids.length%2!==0) return [];
 for(let round=0;round<ids.length-1;round++){
  const games=[];
  for(let i=0;i<ids.length/2;i++)games.push({home:ids[i],away:ids[ids.length-1-i]});
  series.push(games);ids.splice(1,0,ids.pop());
 }
 const schedule=[];
 const appendLeg=(matchups,leg)=>{
  matchups.forEach((games,seriesIndex)=>{
   const professionalSeriesIndex=leg*(teamIds.length-1)+seriesIndex,professionalFinalDate=mainSchedule?.[professionalSeriesIndex*4+3]?.[0]?.date||null;
   const offDate=(offset)=>{if(!professionalFinalDate)return null;const date=new Date(professionalFinalDate+"T00:00:00Z");date.setUTCDate(date.getUTCDate()+offset);return date.toISOString().slice(0,10);};
   for(let game=1;game<=4;game++){
    const date=offDate(game<=2?1:2);
    schedule.push(games.map(pair=>{
     const reverseHome=game%2===0;
     const home=reverseHome?pair.away:pair.home,away=reverseHome?pair.home:pair.away;
     return {home,away,round:schedule.length+1,series:leg*(teamIds.length-1)+seriesIndex+1,game,season,date,offDay:game<=2?1:2,doubleheaderGame:game%2===1?1:2};
    }));
   }
  });
 };
 appendLeg(series,0);
 appendLeg(series.slice().reverse(),1);
 return schedule;
}
function emptyStandings(clubs){
 return clubs.map(club=>({clubId:club.id,clubName:club.name,GP:0,W:0,L:0,RS:0,RA:0,GB:0,streak:"-"}));
}
function initialize(state){
 if(!state||!Array.isArray(state.teams))return state;
 state.staffSystem=state.staffSystem&&typeof state.staffSystem==="object"?state.staffSystem:{clubs:{}};
 state.staffSystem.clubs=state.staffSystem.clubs&&typeof state.staffSystem.clubs==="object"?state.staffSystem.clubs:{};
 state.teams.forEach(club=>{
  let data=state.staffSystem.clubs[club.id];
  if(!data||!Array.isArray(data.staff?.employees)||!data.academy){
   const staff=createStaff(club,state.season),academy=initialAcademy(club,state.season);
   data={staff,academy};state.staffSystem.clubs[club.id]=data;
  }else{
   data.academy.roster=Array.isArray(data.academy.roster)?data.academy.roster:[];
   data.academy.annualIntakes=Array.isArray(data.academy.annualIntakes)?data.academy.annualIntakes:[];
   data.academy.reports=Array.isArray(data.academy.reports)?data.academy.reports:[];
   data.academy.released=Array.isArray(data.academy.released)?data.academy.released:[];
   data.academy.promoted=Array.isArray(data.academy.promoted)?data.academy.promoted:[];
  }
  data.staff.employees.forEach(person=>{person.annualSalary=staffAnnualSalary(person);});
 });
 const ids=state.teams.map(team=>team.id);
 const competition=state.staffSystem.competition;
 if(!competition||competition.season!==state.season){
  state.staffSystem.competition={name:"Pomares U23",season:state.season,schedule:buildSchedule(ids,state.season,state.schedule),round:0,results:[],standings:emptyStandings(state.teams),history:Array.isArray(competition?.history)?competition.history:[],championId:null,championName:null,leaders:{batting:[],pitching:[]}};
 }else if(!Array.isArray(competition.schedule)||competition.schedule.length!==152||competition.schedule.some(round=>!Array.isArray(round)||round.some(game=>!game?.date))){
  const completedRounds=Math.max(0,Number(competition.round)||0);
  competition.schedule=buildSchedule(ids,state.season,state.schedule);
  competition.round=Math.min(completedRounds,competition.schedule.length);
 }
 state.staffSystem.competition.results=Array.isArray(state.staffSystem.competition.results)?state.staffSystem.competition.results:[];
 return state;
}
function staffFor(state,clubId){initialize(state);return state.staffSystem.clubs[clubId]?.staff||null;}
function setDelegation(state,clubId,scope,responsibility,employeeId){
 const staff=staffFor(state,clubId);if(!staff)throw new Error("Club no encontrado");
 if(!["firstTeam","u23"].includes(scope))throw new Error("Área de delegación inválida");
 if(!RESPONSIBILITIES.includes(responsibility)&&!(scope==="u23"&&["recruitment","development"].includes(responsibility)))throw new Error("Responsabilidad desconocida");
 const person=employeeId?staff.employees.find(item=>item.id===employeeId):null;
 if(employeeId&&!person)throw new Error("Empleado no encontrado");
 if(person&&scope==="u23"&&!person.role.startsWith("u23")&&person.role!=="academyDirector")throw new Error("El empleado no pertenece al cuerpo técnico U23");
 staff.delegation[scope][responsibility]=employeeId||null;
 return staff.delegation[scope][responsibility];
}
function staffOverview(state,clubId){
 const staff=staffFor(state,clubId);if(!staff)return null;
 return {employees:staff.employees.map(person=>({...person})),delegation:JSON.parse(JSON.stringify(staff.delegation)),assignments:{...staff.assignments}};
}
function startIntake(state,clubId){
 initialize(state);const data=state.staffSystem.clubs[clubId];if(!data)throw new Error("Club no encontrado");
 const academy=data.academy;
 if(academy.lastIntakeSeason===state.season)return academy.annualIntakes.find(item=>item.season===state.season)||null;
 const candidates=Array.from({length:20},(_,i)=>makeProspect(state.teams.find(team=>team.id===clubId),state.season,i,15+Math.floor(roll(clubId+":"+state.season+":tryout-age:"+i)*3),"intake"));
 const director=data.staff.employees.find(person=>person.role==="academyDirector"),skill=Number(director?.skills?.talentEvaluation)||50,recruitment=Number(director?.skills?.recruitment)||50;
 const target=clamp(3+Math.floor((skill+recruitment)/32),3,8);
 const signed=candidates.slice().sort((a,b)=>(b.potential*.55+b.overall*.25+roll(a.id)*skill*.2)-(a.potential*.55+a.overall*.25+roll(b.id)*skill*.2)).slice(0,target);
 signed.forEach(player=>{player.status="academy";player.signedSeason=state.season;academy.roster.push(player);});
 const intake={season:state.season,candidates,signedIds:signed.map(player=>player.id),signedCount:signed.length,report:{director:director?.name||"Sin director",evaluationSkill:skill,recruitmentSkill:recruitment}};
 academy.annualIntakes.push(intake);academy.lastIntakeSeason=state.season;
 return intake;
}
function processEligibility(state,clubId){
 initialize(state);const club=state.teams.find(team=>team.id===clubId),data=state.staffSystem.clubs[clubId];if(!club||!data)return {promoted:[],released:[],recommendations:[]};
 const promoted=[],released=[],recommendations=[];
 data.academy.roster=data.academy.roster.filter(player=>{
  if(player.age>=24){player.status="released-age-limit";released.push(player);data.academy.released.push({...player,releaseSeason:state.season,reason:"Superó la edad máxima de Pomares U23"});return false;}
  if(player.age>=18&&player.age<=19&&player.isElite&&player.overall>=55){
   const report={playerId:player.id,name:player.name,age:player.age,position:player.position,overall:player.overall,potential:player.potential,reason:"Talento excepcional preparado para iniciar una carrera profesional temprana",season:state.season};
   recommendations.push(report);data.academy.reports.push(report);
  }
  return true;
 });
 data.academy.released=data.academy.released.slice(-150);
 return {promoted,released,recommendations};
}
function recommendations(state,clubId){
 initialize(state);const club=state.teams.find(team=>team.id===clubId),data=state.staffSystem.clubs[clubId];if(!club||!data)return [];
 const needs=engine.managerNeeds?.(club)||{offensive:50,bullpen:50,development:50};
 const reports=[];
 data.academy.roster.forEach(player=>{
  const isReady=player.age>=18&&player.age<=19&&player.isElite&&player.overall>=55;
  if(isReady)reports.push({type:"promotion",priority:"high",playerId:player.id,playerName:player.name,age:player.age,position:player.position,overall:player.overall,potential:player.potential,message:player.name+" está preparado para ser evaluado por el primer equipo."});
  if(player.potential>=85&&player.overall<player.potential-18)reports.push({type:"development",priority:"medium",playerId:player.id,playerName:player.name,message:player.name+" tiene potencial alto y necesita un plan de desarrollo individual."});
 });
 const firstTeam=club.players||[];
 const positionalCounts={};firstTeam.forEach(player=>{positionalCounts[player.position]=(positionalCounts[player.position]||0)+1;});
 reports.sort((a,b)=>(a.priority==="high"?0:1)-(b.priority==="high"?0:1)||b.potential-a.potential);
 return reports.slice(0,20);
}
function developmentFocus(player){
 const keys=Object.keys(player.attributes||{});
 if(!keys.length)return null;
 const pitcher=player.role==="pitcher"||["SP","RP","CP"].includes(player.position);
 const preferred=pitcher?["velocity","control","movement","stamina"]:["contact","power","speed","defense"];
 return preferred.filter(key=>keys.includes(key)).sort((a,b)=>(Number(player.attributes[a])||0)-(Number(player.attributes[b])||0))[0]||keys[0];
}
function developmentStaffQuality(data,player){
 const employees=data.staff.employees||[],assigned=data.staff.assignments?.u23||{};
 const get=(role,skill)=>Number(employees.find(person=>person.id===assigned[role])?.skills?.[skill])||50;
 const pitcher=player.role==="pitcher"||["SP","RP","CP"].includes(player.position);
 const specialist=pitcher?get("u23PitchingCoach","bullpenManagement"):(player.position==="OF"?get("u23DefenseCoach","defensiveCoaching"):get("u23HittingCoach","offensiveStrategy"));
 const director=get("academyDirector","playerDevelopment"),manager=get("u23Manager","leadership");
 return clamp(Math.round(specialist*.4+director*.4+manager*.2),20,100);
}
function developPlayer(player,data,season){
 player.development=player.development||{focus:null,lastOverall:Number(player.overall)||0,history:[]};
 const age=Number(player.age)||0,overall=Number(player.overall)||0,potential=Number(player.potential)||overall;
 const attributes=player.attributes||{},focus=developmentFocus(player);
 if(!focus||age>23||overall>=potential){player.development.lastOverall=overall;player.seasonStats={};return {playerId:player.id,focus:null,gain:0,overall};}
 const quality=developmentStaffQuality(data,player),ageFactor=age<=17?1.35:age<=20?1.15:age<=22?.8:.45;
 const seasonStats=player.seasonStats||player.stats||{},games=Number(seasonStats.G)||0;
 const appearances=player.role==="pitcher"?Number(seasonStats.IPouts)||0:Number(seasonStats.PA)||0;
 const performance=appearances?clamp(player.role==="pitcher"?(Number(seasonStats.ER)||0)/(appearances/3)<4.5?1.08:.94:(Number(seasonStats.H)||0)/Math.max(1,Number(seasonStats.AB)||0)>.25?1.08:.94,0.9,1.1):.92;
 const gap=Math.max(0,potential-overall),base=(.25+quality/100*.85)*ageFactor*performance;
 const gain=Math.min(gap,Math.max(0,Math.round(base*10)/10));
 const attributeGain=Math.min(3,Math.max(0,Math.round(base)));
 const before=Number(attributes[focus])||0;
 attributes[focus]=clamp(before+attributeGain,15,99);
 const secondary=Object.keys(attributes).filter(key=>key!==focus).sort((a,b)=>(Number(attributes[a])||0)-(Number(attributes[b])||0))[0];
 if(secondary&&gain>=.8&&roll(player.id+":"+season+":secondary")<.55)attributes[secondary]=clamp((Number(attributes[secondary])||0)+1,15,99);
 player.attributes=attributes;
 const oldOverall=overall,newOverall=Math.min(potential,overall+gain);
 player.overall=Math.round(newOverall*10)/10;
 player.development.focus=focus;player.development.lastOverall=player.overall;
 player.development.history=Array.isArray(player.development.history)?player.development.history:[];
 player.development.history.push({season,age,focus,coachQuality:quality,performanceFactor:performance,overallBefore:oldOverall,overallAfter:player.overall,gain:player.overall-oldOverall});
 player.development.history=player.development.history.slice(-10);
 player.seasonStats={};
 return {playerId:player.id,focus,gain:player.overall-oldOverall,overall:player.overall,coachQuality:quality};
}
function developAcademy(state,clubId,season=Number(state.season)-1){
 initialize(state);const data=state.staffSystem.clubs[clubId];if(!data)return [];
 const reports=data.academy.roster.map(player=>developPlayer(player,data,season));
 data.academy.developmentHistory=Array.isArray(data.academy.developmentHistory)?data.academy.developmentHistory:[];
 data.academy.developmentHistory.push({season,players:reports.filter(item=>item.gain>0).length,averageGain:reports.length?reports.reduce((sum,item)=>sum+item.gain,0)/reports.length:0});
 data.academy.developmentHistory=data.academy.developmentHistory.slice(-10);
 return reports;
}
function promoteRetirementReplacements(state,retiredPlayers=[]){
 const promoted=[],unfilled=[];
 (retiredPlayers||[]).forEach(retired=>{
  const club=state.teams.find(team=>team.id===retired.lastTeamId);
  const data=state.staffSystem?.clubs?.[retired.lastTeamId];
  if(!club||!data?.academy)return;
  const candidates=data.academy.roster.filter(player=>Number(player.age)<=23&&player.role===retired.role&&player.position===retired.position);
  candidates.sort((a,b)=>{
   const score=player=>Number(player.overall||0)*.7+Number(player.potential||player.overall||0)*.2+Number(player.age||0)*.1;
   return score(b)-score(a)||String(a.id).localeCompare(String(b.id));
  });
  const prospect=candidates[0];
  if(!prospect){
   const report={type:"retirement-vacancy",priority:"high",retiredPlayerId:retired.id,retiredPlayerName:retired.name,position:retired.position,season:state.season,message:"No hay un prospecto U23 elegible para cubrir la posición de "+retired.position+"."};
   data.academy.reports.push(report);unfilled.push(report);return;
  }
  const replacementIndex=club.players.findIndex(player=>player.retirementReplacementFor===retired.id);
  const replacement={
   ...prospect,bornAs:"academy",academyTeamId:club.id,status:"active",promotedFromAcademy:true,
   proDebutSeason:state.season,age:Number(prospect.age)||18,careerStats:prospect.careerStats||Object.fromEntries(["G","PA","AB","H","2B","3B","HR","R","RBI","SB","CS","BB","SO","TB","SF","SH","E","PO","A","IPouts","ER","UER","HA","HR_allowed","BB_allowed","SO_pitch","W","L","SV","GS"].map(key=>[key,0])),
   seasonHistory:Array.isArray(prospect.seasonHistory)?prospect.seasonHistory:[],seasonTeamGames:{},
   retirementAge:36+(hash(prospect.id+":retirement")%4),
   salary:Math.round(18000+(Number(prospect.overall)||30)*1250+(prospect.role==="pitcher"?4000:0)),
   contractYears:2
  };
  delete replacement.retirementReplacementFor;
  if(replacementIndex>=0)club.players.splice(replacementIndex,1,replacement);
  else club.players.push(replacement);
  data.academy.roster=data.academy.roster.filter(player=>player.id!==prospect.id);
  data.academy.promoted=Array.isArray(data.academy.promoted)?data.academy.promoted:[];
  const record={playerId:prospect.id,playerName:prospect.name,age:prospect.age,position:prospect.position,overall:prospect.overall,potential:prospect.potential,season:state.season,reason:"Ascenso automático para cubrir el retiro de "+retired.name};
  data.academy.promoted.push(record);data.academy.promoted=data.academy.promoted.slice(-100);
  data.academy.reports.push({...record,type:"retirement-replacement",priority:"high",retiredPlayerId:retired.id});
  promoted.push(record);
 });
 state.teams.forEach(club=>{
  if(promoted.some(item=>state.staffSystem.clubs[club.id]?.academy.promoted?.some(entry=>entry.playerId===item.playerId))){
   Object.assign(club,engine.management(club.players));engine.ensureJerseyNumbers(club);
  }
 });
 return {promoted,unfilled};
}
function rollover(state){
 initialize(state);
 state.teams.forEach(club=>{
  const data=state.staffSystem.clubs[club.id];
  developAcademy(state,club.id,Number(state.season)-1);
  data.academy.roster.forEach(player=>{player.age=Number(player.age||0)+1;});
  processEligibility(state,club.id);
  startIntake(state,club.id);
  data.academy.roster.forEach(player=>{
   if(player.age>=18&&player.age<=19&&player.isElite&&player.overall>=55&&!data.academy.promoted.some(item=>item.playerId===player.id)){
    const report={playerId:player.id,playerName:player.name,age:player.age,position:player.position,overall:player.overall,potential:player.potential,season:state.season,status:"promotion-recommended"};
    data.academy.reports.push(report);
   }
  });
 });
 state.staffSystem.competition={name:"Pomares U23",season:state.season,schedule:buildSchedule(state.teams.map(team=>team.id),state.season,state.schedule),round:0,standings:emptyStandings(state.teams),history:state.staffSystem.competition?.history||[],championId:null,championName:null,leaders:{batting:[],pitching:[]}};
 return state;
}
function ensureSaved(state){initialize(state);return state;}
const baseNewState=engine.newState,baseLoad=engine.load,baseSave=engine.save,baseNewSeason=engine.newSeason;
engine.newState=function(...args){const state=initialize(baseNewState.apply(this,args));state.teams.forEach(club=>startIntake(state,club.id));return state;};
engine.load=function(...args){const state=baseLoad.apply(this,args);if(!state)return state;initialize(state);state.teams.forEach(club=>{const academy=state.staffSystem.clubs[club.id]?.academy;if(academy&&academy.lastIntakeSeason!==state.season)startIntake(state,club.id);});return state;};
engine.save=function(state,...args){ensureSaved(state);return baseSave.call(this,state,...args);};
engine.newSeason=function(state,...args){const previous=Number(state?.season);if(state?.staffSystem?.competition&&window.PM_U23?.archiveSeason)window.PM_U23.archiveSeason(state,state.staffSystem.competition);const result=baseNewSeason.call(this,state,...args);if(state&&Number(state.season)!==previous){const retired=(state.retiredPlayers||[]).filter(player=>Number(player.retiredAfterSeason)===previous);promoteRetirementReplacements(state,retired);rollover(state);baseSave.call(this,state);}return result;};
window.PM_STAFF_ACADEMY={initialize,createStaff,staffAnnualSalary,makeProspect,buildSchedule,startIntake,processEligibility,recommendations,setDelegation,staffOverview,developPlayer,developAcademy,promoteRetirementReplacements,rollover,staffFor,ROLE_LABELS};
})();
