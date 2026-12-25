(() => {
const APP_CONFIG=window.PM_CONFIG||{LOCAL_STORAGE_KEY:"pomares-manager-v1",TOTAL_TEAMS:20,GAMES_PER_SEASON:152,GAMES_PER_SERIES:4,SERIES_PER_SEASON:38,SERIES_BEFORE_BREAK:19,BASE_STADIUM_CAPACITY:5000,MAX_ARCHIVE_ENTRIES:100};
const KEY=APP_CONFIG.LOCAL_STORAGE_KEY;
const PM_ENGINE_LIFECYCLE={beforeRound:[],afterRound:[],beforeManagerChanges:[],afterManagerChanges:[],afterBoardEvaluation:[]};
function registerLifecycleHook(name,callback){
 if(!Object.prototype.hasOwnProperty.call(PM_ENGINE_LIFECYCLE,name)||typeof callback!=="function")throw new Error("Hook de ciclo de vida inválido: "+name);
 const hooks=PM_ENGINE_LIFECYCLE[name];if(!hooks.includes(callback))hooks.push(callback);
 return ()=>{const index=hooks.indexOf(callback);if(index>=0)hooks.splice(index,1);};
}
function runLifecycleHooks(name,state,...args){
 const hooks=PM_ENGINE_LIFECYCLE[name]||[];
 hooks.slice().forEach(callback=>{try{callback(state,...args);}catch(error){
  if(state&&typeof state==="object"){state.engineHookErrors=Array.isArray(state.engineHookErrors)?state.engineHookErrors:[];state.engineHookErrors.push({hook:name,message:String(error?.message||error),season:Number(state.season)||0,round:Number(state.round)||0});state.engineHookErrors=state.engineHookErrors.slice(-20);}
 }});
}
function evaluateManagerChangesWithHooks(state,stage){return evaluateManagerChanges(state,stage);}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const PM_FACILITY_CONFIG=window.PM_FACILITY_CONFIG||APP_CONFIG.FACILITIES||{
 maxLevel:10,
 academyCosts:[0,0,300000,450000,700000,1050000,1550000,2300000,3400000,5000000,7500000],
 trainingCosts:[0,0,350000,500000,750000,1100000,1650000,2450000,3650000,5400000,8100000],
 academyMean:n=>65+(clamp(Number(n)||1,1,10)-1)*10/9,
 academyEliteChance:n=>.005+(clamp(Number(n)||1,1,10)-1)*.025/9,
 prospectCount:n=>Math.round(2+(clamp(Number(n)||1,1,10)-1)/3),
 fieldBonus:n=>.5*Math.pow((clamp(Number(n)||1,1,10)-1)/9,.72),
 attainmentMean:n=>.85+(clamp(Number(n)||1,1,10)-1)*.12/9,
 baseDevelopmentRate:.18,randomDevelopmentMin:.7,randomDevelopmentMax:1.3,aiLevelMin:5,aiLevelMax:7
};
 const formatCordobas=value=>"C$ "+Math.round(Number(value)||0).toLocaleString("es-NI");
function seasonStartDate(season=PM_DATA.season){
 const date=new Date(Date.UTC(Number(season)||PM_DATA.season,1,2));
 while(date.getUTCDay()!==2)date.setUTCDate(date.getUTCDate()+1);
 return date;
}
function schedule(teams,season=PM_DATA.season){
  const ids=teams.map(t=>t.id),matchupRounds=[],n=ids.length;
  if(n!==APP_CONFIG.TOTAL_TEAMS)throw new Error("El campeonato requiere exactamente "+APP_CONFIG.TOTAL_TEAMS+" equipos");
  const boer="club-boer",dantos="club-dantos";
  for(let r=0;r<n-1;r++){
    const games=[];
    for(let i=0;i<n/2;i++){
      const x=ids[i],y=ids[n-1-i];
      games.push({a:x,b:y});
    }
    matchupRounds.push(games);
    ids.splice(1,0,ids.pop());
  }
  const dates=[],seasonStart=seasonStartDate(season),doubleRound=matchupRounds.concat(matchupRounds.slice().reverse());
  doubleRound.forEach((series,seriesIndex)=>{
    for(let gameNo=0;gameNo<4;gameNo++){
      const weekOffset=seriesIndex+(seriesIndex>=APP_CONFIG.SERIES_BEFORE_BREAK?1:0),gameDate=new Date(seasonStart.getTime()+(weekOffset*7+gameNo)*86400000),dateLabel=gameDate.toISOString().slice(0,10);
      const date=series.map((pair,i)=>{
        const flip=gameNo%2===1;
        const firstHome=(seriesIndex+i)%2===0;
        let home=(firstHome!==flip)?pair.a:pair.b;
        let away=home===pair.a?pair.b:pair.a;
        const hasBoer=pair.a===boer||pair.b===boer;
        const hasDantos=pair.a===dantos||pair.b===dantos;
        if(hasBoer&&hasDantos)home=gameNo%2===0?boer:dantos;
        else if(hasBoer)home=gameNo%2===0?boer:(pair.a===boer?pair.b:pair.a);
        else if(hasDantos)home=gameNo%2===1?dantos:(pair.a===dantos?pair.b:pair.a);
        away=home===pair.a?pair.b:pair.a;
        return {home,away,series:seriesIndex+1,game:gameNo+1,date:dateLabel,startTime:"18:00"};
      });
      dates.push(date);
    }
  });
  return dates;
}
function management(players){
 const quality=(a,b)=>(Number(b.overall)||0)-(Number(a.overall)||0)||(Number(b.potential)||0)-(Number(a.potential)||0)||(Number(a.age)||0)-(Number(b.age)||0)||String(a.id).localeCompare(String(b.id));
 const positionPlayers=players.filter(p=>p.role==="position");
 const fitScore=(player,position)=>{
  const attrs=player.attributes||{},rating=key=>clamp(Number(attrs[key])||0,0,100);
  const premium=["C","SS","CF"].includes(position),outfield=["LF","CF","RF","OF"].includes(position);
  const defenseWeight=premium?.28:outfield?.18:.20,speedWeight=outfield?.16:.08;
  const offenseWeight=1-defenseWeight-speedWeight-.18;
  return (Number(player.overall)||0)*.18+rating("contact")*offenseWeight*.62+rating("power")*offenseWeight*.38+rating("defense")*defenseWeight+rating("speed")*speedWeight;
 };
 const byFit=(position)=>(a,b)=>fitScore(b,position)-fitScore(a,position)||quality(a,b);
 const starters=[];
 for(const pos of ["C","1B","2B","3B","SS"]){
  const p=positionPlayers.filter(x=>x.position===pos).sort(byFit(pos))[0];
  if(p)starters.push(p);
 }
 positionPlayers.filter(x=>x.position==="OF").sort(byFit("OF")).slice(0,3).forEach(p=>starters.push(p));
 const dh=positionPlayers.filter(p=>!starters.includes(p)&&!["OF","C"].includes(p.position)).sort(byFit("DH"))[0]||positionPlayers.filter(p=>!starters.includes(p)&&p.position!=="OF").sort(byFit("DH"))[0]||positionPlayers.filter(p=>!starters.includes(p)).sort(byFit("DH"))[0];
 if(dh)starters.push(dh);
 const pitchers=players.filter(p=>p.role==="pitcher");
 const rotation=pitchers.filter(p=>p.position==="SP").sort(quality).slice(0,5);
 const bullpen=pitchers.filter(p=>p.position!=="SP").sort(quality);
 return {
  lineup:starters.map(p=>p.id),
  bench:positionPlayers.filter(p=>!starters.includes(p)).sort(quality).map(p=>p.id),
  fielding:{C:starters[0]?.id,"1B":starters[1]?.id,"2B":starters[2]?.id,"3B":starters[3]?.id,SS:starters[4]?.id,LF:starters[5]?.id,CF:starters[6]?.id,RF:starters[7]?.id},
  removedPlayers:[],
  rotation:rotation.map(p=>p.id),
  bullpen:bullpen.map(p=>p.id),
  nextStarter:0,
  playerStats:Object.fromEntries(players.map(p=>[p.id,{G:0,PA:0,AB:0,H:0,"2B":0,"3B":0,HR:0,R:0,RBI:0,SB:0,CS:0,BB:0,SO:0,TB:0,E:0,PO:0,A:0,DG:0,IPouts:0,ER:0,UER:0,HA:0,HR_allowed:0,BB_allowed:0,SO_pitch:0,W:0,L:0,SV:0,GS:0}]))
 };
}
// Capacidades de referencia definidas por el usuario para el universo del juego; no son aforos certificados.
const STADIUM_CATALOG={
 "stadium-ernesto-incer-alvarez":{id:"stadium-ernesto-incer-alvarez",name:"Estadio Ernesto Incer Álvarez",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-nacional-soberania":{id:"stadium-nacional-soberania",name:"Estadio Nacional Soberanía",baseCapacity:15000},
 "stadium-pedro-selva":{id:"stadium-pedro-selva",name:"Estadio Pedro Selva",baseCapacity:12000},
 "stadium-jimmy-webster-palmer":{id:"stadium-jimmy-webster-palmer",name:"Estadio Jimmy Webster Palmer",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-glorias-costenas":{id:"stadium-glorias-costenas",name:"Estadio Glorias Costeñas",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-efrain-tijerino":{id:"stadium-efrain-tijerino",name:"Estadio Efraín Tijerino Mazariego",baseCapacity:8000},
 "stadium-carlos-guerra":{id:"stadium-carlos-guerra",name:"Estadio Carlos Guerra Colindres",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-rufo-marin":{id:"stadium-rufo-marin",name:"Estadio Rufo Marín",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-roque-tadeo-zavala":{id:"stadium-roque-tadeo-zavala",name:"Estadio Roque Tadeo Zavala",baseCapacity:6000},
 "stadium-moises-palacios":{id:"stadium-moises-palacios",name:"Estadio Moisés Palacios Escorcia",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-oncelo-martin":{id:"stadium-oncelo-martin",name:"Estadio Oncelo Martín Jackson",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-heroes-martires":{id:"stadium-heroes-martires",name:"Estadio Héroes y Mártires de Septiembre",baseCapacity:8000},
 "stadium-santiago":{id:"stadium-santiago",name:"Estadio Santiago",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-roberto-clemente":{id:"stadium-roberto-clemente",name:"Estadio Roberto Clemente",baseCapacity:6000},
 "stadium-chale-solis":{id:"stadium-chale-solis",name:"Estadio Chale Solís",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-glorias-del-deporte":{id:"stadium-glorias-del-deporte",name:"Estadio Glorias del Deporte",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-gabriel-aguirre":{id:"stadium-gabriel-aguirre",name:"Estadio Gabriel Aguirre Marín",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY},
 "stadium-yamil-rios":{id:"stadium-yamil-rios",name:"Estadio Yamil Ríos Ugarte",baseCapacity:6000},
 "stadium-san-luis":{id:"stadium-san-luis",name:"Estadio San Luis",baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY}
};
const TEAM_STADIUM_IDS={
 "club-boaco":"stadium-ernesto-incer-alvarez","club-boer":"stadium-nacional-soberania",
 "club-carazo":"stadium-pedro-selva","club-caribe-norte":"stadium-jimmy-webster-palmer",
 "club-caribe-sur":"stadium-glorias-costenas","club-chinandega":"stadium-efrain-tijerino",
 "club-chontales":"stadium-carlos-guerra","club-dantos":"stadium-nacional-soberania",
 "club-esteli":"stadium-rufo-marin","club-granada":"stadium-roque-tadeo-zavala",
 "club-jinotega":"stadium-moises-palacios","club-las-minas":"stadium-oncelo-martin",
 "club-leon":"stadium-heroes-martires","club-madriz":"stadium-santiago",
 "club-masaya":"stadium-roberto-clemente","club-matagalpa":"stadium-chale-solis",
 "club-nueva-segovia":"stadium-glorias-del-deporte","club-rio-san-juan":"stadium-gabriel-aguirre",
 "club-rivas":"stadium-yamil-rios","club-zelaya-central":"stadium-san-luis"
};
function stadiumForTeam(teamId,stadiumLevel=0,shared={}){
 const stadiumId=TEAM_STADIUM_IDS[teamId],base=STADIUM_CATALOG[stadiumId];
 if(!base)return null;
 if(!shared[stadiumId])shared[stadiumId]={...base,upgradeLevel:0,capacity:base.baseCapacity,lastUpgradeSeason:null};
 const stadium=shared[stadiumId];
 if(stadiumLevel>0){stadium.upgradeLevel=Math.max(Number(stadium.upgradeLevel)||0,stadiumLevel);stadium.capacity=Math.min(50000,base.baseCapacity+stadium.upgradeLevel*1000);}
 return stadium;
}
function freshClubFinance(stadium){
 return {cash:2500000,stadiumLevel:Number(stadium?.upgradeLevel)||0,academyLevel:1,trainingLevel:1,capacity:Number(stadium?.capacity)||Number(stadium?.baseCapacity)||APP_CONFIG.BASE_STADIUM_CAPACITY,ticketPrice:120,lifetimeRevenue:0,lifetimeExpenses:0,financialHistory:[],currentSeason:null,postseasonHistory:[],currentPostseason:null,lastAwardedSeason:null};
}
function clubFinanceReady(club){
 club.finance=club.finance&&typeof club.finance==="object"?club.finance:freshClubFinance(club.stadium);
 const f=club.finance;f.cash=Number(f.cash)||0;f.stadiumLevel=Number(f.stadiumLevel)||Number(club.stadium?.upgradeLevel)||0;
 f.academyLevel=clamp(Math.round(Number(f.academyLevel)||1),1,10);f.trainingLevel=clamp(Math.round(Number(f.trainingLevel)||1),1,10);
 f.ticketPrice=Number(f.ticketPrice)||120;f.lifetimeRevenue=Number(f.lifetimeRevenue)||0;f.lifetimeExpenses=Number(f.lifetimeExpenses)||0;
 f.financialHistory=Array.isArray(f.financialHistory)?f.financialHistory:[];f.postseasonHistory=Array.isArray(f.postseasonHistory)?f.postseasonHistory:[];f.contractHistory=Array.isArray(f.contractHistory)?f.contractHistory:[];f.currentPostseason=f.currentPostseason&&typeof f.currentPostseason==="object"?f.currentPostseason:null;return f;
}
function stadiumUpgradeCost(level){return Math.round(1200000*Math.pow(1.5,Math.max(0,Number(level)||0)));}
function syncStadiumFinance(club){
 const f=clubFinanceReady(club),stadium=club.stadium;if(!stadium)return f;
 f.stadiumLevel=Number(stadium.upgradeLevel)||0;f.capacity=Math.min(50000,Number(stadium.baseCapacity||APP_CONFIG.BASE_STADIUM_CAPACITY)+f.stadiumLevel*1000);stadium.capacity=f.capacity;return f;
}
function managerTargetRank(team){
 const peers=PM_DATA.teams.filter(item=>item.group===team.group).slice().sort((a,b)=>b.strength-a.strength||a.id.localeCompare(b.id));
 return Math.max(1,peers.findIndex(item=>item.id===team.id)+1);
}
function ensureBoardExpectation(club,season){
 if(!club)return null;
 club.boardConfidence=Number.isFinite(Number(club.boardConfidence))?clamp(Number(club.boardConfidence),0,100):60;
 club.boardHistory=Array.isArray(club.boardHistory)?club.boardHistory:[];
 const fallbackTarget=clamp(Math.round(Number(club.currentManager?.objective?.targetRank)||managerTargetRank(club)),1,10);
 const current=club.boardExpectation&&typeof club.boardExpectation==="object"?club.boardExpectation:{};
 club.boardExpectation={season:Number(current.season)||Number(season)||PM_DATA.season,targetRank:clamp(Math.round(Number(current.targetRank)||fallbackTarget),1,10)};
 return club.boardExpectation;
}
function evaluateBoardExpectation(club,rankIndex,state){
 const expectation=ensureBoardExpectation(club,state?.season),before=club.boardConfidence,target=expectation.targetRank;
 const finalRank=Number.isFinite(Number(rankIndex))?Math.max(1,Number(rankIndex)+1):10,gap=finalRank-target;
 let delta=gap<=0?10:gap===1?3:gap<=3?-6:-12;
 const title=(state?.championsHistory||[]).find(item=>item.season===state.season);
 if(title?.championId===club.id)delta+=8;else if(title?.runnerUpId===club.id)delta+=3;
 const after=clamp(before+delta,0,100),evaluation={season:state.season,targetRank:target,finalRank,confidenceBefore:before,confidenceAfter:after,delta:after-before,result:title?.championId===club.id?"Campeón":title?.runnerUpId===club.id?"Subcampeón":gap<=0?"Objetivo cumplido":gap===1?"Cerca del objetivo":"Objetivo incumplido"};
 club.boardConfidence=after;club.boardHistory.push(evaluation);club.boardHistory=club.boardHistory.slice(-10);
 runLifecycleHooks("afterBoardEvaluation",state,club,evaluation);
 return evaluation;
}
function boardExpectationData(state,teamId){
 const club=(state?.teams||[]).find(team=>team.id===teamId);if(!club)return null;
 const expectation=ensureBoardExpectation(club,state.season),group=standings(state,club.group),currentRank=group.findIndex(team=>team.id===club.id)+1,targetRank=expectation.targetRank,confidence=club.boardConfidence;
 return {teamId:club.id,teamName:club.name,group:club.group,targetRank,currentRank,confidence,status:confidence>=80?"Muy satisfecha":confidence>=60?"Satisfecha":confidence>=40?"Preocupada":"En riesgo",outlook:currentRank>0&&currentRank<=targetRank?"Superando la expectativa":currentRank===targetRank+1?"Cerca del objetivo":"Por debajo de la expectativa",latest:club.boardHistory.at(-1)||null,history:club.boardHistory.slice().reverse().slice(0,5)};
}
function managerNeeds(club){
 const players=Array.isArray(club?.players)?club.players:[];
 const average=items=>items.length?items.reduce((sum,p)=>sum+(Number(p.overall)||0),0)/items.length:50;
 const byIds=ids=>players.filter(p=>Array.isArray(ids)&&ids.includes(p.id));
 const lineup=byIds(club?.lineup),bench=byIds(club?.bench),rotation=byIds(club?.rotation),bullpen=byIds(club?.bullpen);
 const young=players.filter(p=>Number(p.age)<=25);
 const growth=young.length?young.reduce((sum,p)=>sum+Math.max(0,(Number(p.potential)||Number(p.overall)||0)-(Number(p.overall)||0)),0)/young.length:0;
 return {
  offensive:clamp(Math.round(50+(average(bench)-average(lineup))*2),0,100),
  bullpen:clamp(Math.round(50+(average(rotation)-average(bullpen))*2),0,100),
  development:clamp(Math.round(young.length*4+growth*2),0,100)
 };
}
function managerProfile(manager){
 const skills=manager?.skills||{};
 const ranked=[["bullpenManagement",Number(skills.bullpenManagement)||0],["offensiveStrategy",Number(skills.offensiveStrategy)||0],["playerDevelopment",Number(skills.playerDevelopment)||0]].sort((a,b)=>b[1]-a[1]);
 const [primary,value]=ranked[0],gap=value-ranked[1][1];
 const balanced=gap<5;
 const labels={bullpenManagement:"Especialista en bullpen",offensiveStrategy:"Estratega ofensivo",playerDevelopment:"Formador de talento"};
 const summaries={bullpenManagement:"Destaca en la gestión del relevo y el desgaste del pitcheo.",offensiveStrategy:"Prioriza la estrategia ofensiva y la presión sobre la defensa rival.",playerDevelopment:"Sobresale en el crecimiento y aprovechamiento del talento joven."};
 const level=value>=88?"Élite":value>=78?"Avanzado":value>=65?"Competente":"En desarrollo";
 return {type:balanced?"balanced":primary,label:balanced?"Manager equilibrado":labels[primary],level,summary:balanced?"Combina sus tres áreas sin una especialidad dominante.":summaries[primary],rating:value};
}
const MANAGER_FIRST_NAMES=["Arturo","Bernardo","Camilo","Damián","Esteban","Federico","Gustavo","Héctor","Ismael","Joaquín","Leonardo","Mauricio","Nicolás","Octavio","Patricio","Ramiro","Salvador","Tomás","Valentín","Wilfredo"];
const MANAGER_LAST_NAMES=["Aguilera","Báez","Cabrera","Córdoba","Espinal","Figueroa","Gaitán","Huerta","Larios","Montalván","Narváez","Orellana","Pastrán","Quintana","Rosales","Salinas","Toruño","Urbina","Valdivia","Zúñiga"];
function createManager(team,season,sequence=1,candidateIndex=0,withCareerHistory=false){
 const seed=team.id+":"+season+":manager:"+sequence+":candidate:"+candidateIndex;
 const age=38+Math.floor(stableRoll(seed+":age")*20),experience=1+Math.floor(stableRoll(seed+":experience")*10),games=experience*152,winPct=.38+stableRoll(seed+":record")*.25,wins=Math.round(games*winPct),losses=games-wins,titles=stableRoll(seed+":titles")>.78?Math.min(3,experience,1+Math.floor(stableRoll(seed+":title-count")*3)):0,seasonsManaged=Array.from({length:experience},(_,i)=>season-experience+i),championshipSeasons=titles?seasonsManaged.map((year,index)=>({year,score:stableRoll(seed+":championship:"+index)})).sort((a,b)=>b.score-a.score).slice(0,titles).map(item=>item.year).sort((a,b)=>a-b):[];
 const boardObjectives=seasonsManaged.slice(-Math.min(5,experience)).map((year,index)=>{const targetRank=managerTargetRank(team),met=stableRoll(seed+":objective-met:"+index)<winPct,finalRank=met?Math.max(1,targetRank-Math.floor(stableRoll(seed+":objective-rank:"+index)*2)):Math.min(10,targetRank+1+Math.floor(stableRoll(seed+":objective-gap:"+index)*3));return {season:year,targetRank,finalRank,confidenceDelta:0,met,result:"Antecedente profesional"};});
 const manager={id:"manager-"+team.id+"-"+season+"-"+sequence+(withCareerHistory?"-candidate-"+candidateIndex:""),name:MANAGER_FIRST_NAMES[Math.floor(stableRoll(seed+":first")*MANAGER_FIRST_NAMES.length)]+" "+MANAGER_LAST_NAMES[Math.floor(stableRoll(seed+":last")*MANAGER_LAST_NAMES.length)],age,retirementAge:65+Math.floor(stableRoll(seed+":retirement")*6),appointedSeason:season,status:"active",skills:{bullpenManagement:35+Math.floor(stableRoll(seed+":bullpen")*61),offensiveStrategy:35+Math.floor(stableRoll(seed+":offense")*61),playerDevelopment:35+Math.floor(stableRoll(seed+":development")*61)},objective:{targetRank:managerTargetRank(team),competition:"group",season},career:withCareerHistory?{games,wins,losses,championships:titles,seasonsManaged,championshipSeasons,boardObjectives}:{games:0,wins:0,losses:0,championships:0,seasonsManaged:[],championshipSeasons:[],boardObjectives:[]}};
 manager.profile=managerProfile(manager);
 return manager;
}
function managerCandidateFit(club,candidate){
 const needs=managerNeeds(club),skills=candidate?.skills||{};
 const total=needs.offensive+needs.bullpen+needs.development||1;
 return (needs.offensive*(Number(skills.offensiveStrategy)||0)+needs.bullpen*(Number(skills.bullpenManagement)||0)+needs.development*(Number(skills.playerDevelopment)||0))/total;
}
function managerCandidateScore(club,candidate){
 const career=candidate?.career||{},games=Math.max(0,Number(career.games)||0),wins=Math.max(0,Number(career.wins)||0),titles=Math.max(0,Number(career.championships)||0),seasons=Array.isArray(career.seasonsManaged)?career.seasonsManaged.length:0,winPct=games?wins/games:.5;
 const trackRecord=Math.max(20,Math.min(100,45+(winPct-.5)*100+Math.min(titles,3)*5+Math.min(seasons,10)*.7));
 const objectives=Array.isArray(career.boardObjectives)?career.boardObjectives.slice(-5):[],objectiveScore=objectives.length?objectives.reduce((sum,item,index)=>sum+(item?.met?100:0)*(index+1),0)/objectives.reduce((sum,_,index)=>sum+index+1,0):50;
 const strength=clamp(Number(club?.strength)||50,0,100),needs=managerNeeds(club),developmentNeed=needs.development>=needs.offensive&&needs.development>=needs.bullpen,contender=strength>=75,rebuild=strength<=48;
 const age=clamp(Number(candidate?.age)||45,30,75),experience=games?Math.min(1,games/600):0;
 const strategicFit=contender?(trackRecord*.55+titles*7+experience*18):(rebuild?(Number(candidate?.skills?.playerDevelopment)||0)*.58+(100-age)*.42:(managerCandidateFit(club,candidate)*.65+trackRecord*.35));
 const objectiveWeight=objectives.length?objectiveScore:50;
 const developmentBonus=developmentNeed?(Number(candidate?.skills?.playerDevelopment)||0)*.08:0;
 const strategyScore=clamp(strategicFit+developmentBonus,0,110);
 return managerCandidateFit(club,candidate)*.48+trackRecord*.17+objectiveWeight*.08+strategyScore*.27;
}
function selectManagerCandidate(club,season,sequence=1){
 const candidates=Array.from({length:9},(_,index)=>createManager(club,season,sequence,index,true));
 const selected=candidates.sort((a,b)=>managerCandidateScore(club,b)-managerCandidateScore(club,a)||a.id.localeCompare(b.id))[0];
 // Los candidatos son temporales: al contratar, el manager adopta el ID estable del puesto/temporada.
 selected.id="manager-"+club.id+"-"+season+"-"+sequence;
 return selected;
}
function newsCategory(message){
 const s=String(message||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es");
 if(/lesion|lesionado|sufrio una lesion|recupero/.test(s))return "injuries";
 if(/fichaje|ficho|traspaso|mercado|contrato|renovo/.test(s))return "transfers";
 if(/manager|directiva|objetivo|despido|deja el cargo/.test(s))return "management";
 if(/playoff|serie final|gran final|semifinal|clasifica|eliminatoria/.test(s))return "league";
 if(/gano|resultado|jornada|\u2013|\u2014/.test(s))return "results";
 if(/juego de estrellas|festival|cuadrangulares|premio|record|temporada|estadio|academia|patrocinio|asistencia|campeon|subcampeon/.test(s))return "league";
 return "club";
}
function newsType(category){return ({injuries:"injury",transfers:"transfer",management:"manager",results:"result",league:"league",club:"club"})[category]||"club";}
function normalizeNews(state){
 if(!state||typeof state!=="object")return [];
 if(Array.isArray(state.retiredPlayers))state.retiredPlayers.forEach(player=>{
  if(!player||typeof player!=="object"||!Array.isArray(player.seasonHistory))return;
  player.seasonHistory=player.seasonHistory.map(season=>{
   if(!season||typeof season!=="object")return season;
   const compact={...season};
   if(Array.isArray(compact.teamSplits))compact.teamSplits=compact.teamSplits.map(split=>({teamId:split?.teamId||null,teamName:split?.teamName||null}));
   delete compact.teamGames;
   return compact;
  });
 });
 const normalizeEntry=(entry,index,prefix="news",fallbackOrder=index+1)=>{
  if(typeof entry==="string"){const category=newsCategory(entry);return {id:prefix+"-legacy-"+fallbackOrder,type:newsType(category),category,season:null,round:null,stage:null,teamIds:[],playerIds:[],message:entry,createdOrder:fallbackOrder,legacy:true};}
  const message=String(entry?.message??entry?.headline??""),category=entry?.category||newsCategory(message),createdOrder=Number.isInteger(entry?.createdOrder)?entry.createdOrder:fallbackOrder;
  return {...entry,id:entry?.id||prefix+"-"+(Number.isInteger(entry?.season)?entry.season:"archive")+"-"+createdOrder,type:entry?.type||newsType(category),category,season:Number.isInteger(entry?.season)?entry.season:null,round:Number.isInteger(entry?.round)?entry.round:null,stage:entry?.stage||null,teamIds:Array.isArray(entry?.teamIds)?entry.teamIds:[],playerIds:Array.isArray(entry?.playerIds)?entry.playerIds:[],message,createdOrder,legacy:!!entry?.legacy};
 };
 const recentSource=Array.isArray(state.news)?state.news:[],archiveSource=Array.isArray(state.newsArchive)?state.newsArchive:[];
 let maxOrder=Math.max(0,Number(state.newsSequence)||0);
 const recent=recentSource.slice(0,40).map((entry,index)=>normalizeEntry(entry,index,"news",recentSource.length-index));
 const archive=archiveSource.map((entry,index)=>normalizeEntry(entry,index,"archive"));
 [...recent,...archive].forEach(entry=>{maxOrder=Math.max(maxOrder,Number(entry.createdOrder)||0);});
 const ids=new Set(recent.map(entry=>entry.id));
 state.news=recent;state.newsArchive=archive.filter(entry=>!ids.has(entry.id)).slice(-500);state.newsSequence=maxOrder;
 return recent;
}
function isHistoricNews(event){
 if(!event||event.legacy||!Number.isInteger(event.season))return false;
 const message=String(event.message||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es");
 return /campeon|subcampeon|gran final|serie final|playoffs|wild card|semifinal|premio|mvp|guante de oro|record historico|nuevo record|salon de la fama|se retira|retiro de|deja el cargo|manager.*cambia|juego de estrellas|festival de cuadrangulares|campeon de bateo|lider de|pomares u23/.test(message);
}
function normalizeNewsEntityName(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
function inferUniqueNewsEntityIds(items,message){
 const normalizedMessage=" "+normalizeNewsEntityName(message)+" ";
 if(normalizedMessage==="  ")return [];
 const byName=new Map();
 (Array.isArray(items)?items:[]).forEach(item=>{
  const id=item?.id,name=normalizeNewsEntityName(item?.name);
  if(!id||!name)return;
  if(!byName.has(name))byName.set(name,new Set());
  byName.get(name).add(id);
 });
 const names=[...byName.keys()],ids=[];
 for(const name of names){
  if(byName.get(name).size!==1||!normalizedMessage.includes(" "+name+" "))continue;
  const longerMatch=names.some(other=>other.length>name.length&&other.startsWith(name+" ")&&byName.get(other).size===1&&normalizedMessage.includes(" "+other+" "));
  if(!longerMatch)ids.push([...byName.get(name)][0]);
 }
 return [...new Set(ids)];
}
function addNews(state,message,metadata={}){
 if(!state)return null;if(!Array.isArray(state.news))state.news=[];if(!Array.isArray(state.newsArchive))state.newsArchive=[];
 if(state.news.some(entry=>typeof entry==="string")||state.newsArchive.some(entry=>typeof entry==="string"))normalizeNews(state);
 const text=String(message??""),category=metadata.category||newsCategory(text),createdOrder=Math.max(Number(state.newsSequence)||0,...state.news.map(entry=>Number(entry?.createdOrder)||0),...state.newsArchive.map(entry=>Number(entry?.createdOrder)||0))+1;
 const allTeams=Array.isArray(state.teams)?state.teams:[],teamIds=Array.isArray(metadata.teamIds)?metadata.teamIds.slice():inferUniqueNewsEntityIds(allTeams,text);
 const allPlayers=[...allTeams.flatMap(team=>Array.isArray(team.players)?team.players:[]),...(Array.isArray(state.retiredPlayers)?state.retiredPlayers:[])],playerIds=Array.isArray(metadata.playerIds)?metadata.playerIds.slice():inferUniqueNewsEntityIds(allPlayers,text);
 const round=Object.prototype.hasOwnProperty.call(metadata,"round")?metadata.round:(Number.isInteger(state.round)&&state.round>0?state.round:null);
 const event={id:"news-"+(Number.isInteger(metadata.season)?metadata.season:(Number.isInteger(state.season)?state.season:"archive"))+"-"+createdOrder,type:metadata.type||newsType(category),category,season:Number.isInteger(metadata.season)?metadata.season:(Number.isInteger(state.season)?state.season:null),round:Number.isInteger(round)?round:null,stage:metadata.stage||null,teamIds,playerIds,message:text,createdOrder,legacy:false};
 state.news.unshift(event);
 if(state.news.length>40){const removed=state.news.pop();if(isHistoricNews(removed)&&!state.newsArchive.some(item=>item.id===removed.id)){state.newsArchive.push(removed);state.newsArchive=state.newsArchive.slice(-500);}}
 state.newsSequence=createdOrder;return event;
}
function replaceManager(state,club,reason,appointedSeason=state.season){
 const outgoing=managerReady(club,state.season),sequence=(Number(club.managerSequence)||1)+1;
 outgoing.status="dismissed";outgoing.clubId=club.id;outgoing.clubName=club.name;outgoing.departedSeason=state.season;outgoing.departureReason=reason;
 outgoing.finalSeasonRecord={wins:Number(club.wins)||0,losses:Number(club.losses)||0,groupRank:standings(state,club.group).findIndex(team=>team.id===club.id)+1};
 state.managerArchive=Array.isArray(state.managerArchive)?state.managerArchive:[];
 state.managerArchive.push({...outgoing,career:{...outgoing.career},objective:{...outgoing.objective}});
 club.managerSequence=sequence;club.currentManager=selectManagerCandidate(club,appointedSeason,sequence);
 club.managerChangeSeason=state.season;
 addNews(state,club.name+" cambia de manager: "+outgoing.name+" deja el cargo. Motivo: "+reason+".",{teamIds:[club.id],round:state.round>0&&state.round<APP_CONFIG.GAMES_PER_SEASON?state.round:null,stage:state.round>=APP_CONFIG.GAMES_PER_SEASON?"pretemporada":"temporada regular"});
 return club.currentManager;
}
function evaluateManagerChanges(state,stage="midseason"){
 if(!state||!Array.isArray(state.teams))return [];
 runLifecycleHooks("beforeManagerChanges",state,stage);
 const changes=[];
 state.teams.forEach(club=>{
  const manager=managerReady(club,state.season);
  if(club.managerChangeSeason===state.season)return;
  const games=(Number(club.wins)||0)+(Number(club.losses)||0),winRate=games?(Number(club.wins)||0)/games:0;
  const rank=standings(state,club.group).findIndex(team=>team.id===club.id)+1;
  const target=Math.max(1,Number(manager.objective?.targetRank)||managerTargetRank(club));
  let reason=null;
  if(stage==="midseason"&&state.round>=48&&games>=45&&winRate<=.25&&rank>=9){
   reason="rendimiento desastroso durante la temporada";
  }else if(stage==="preseason"&&(Number.isFinite(Number(club.boardConfidence))?Number(club.boardConfidence):60)<=20&&rank>=target+2){
   reason="la directiva perdió la confianza tras varios objetivos incumplidos";
  }else if(stage==="preseason"&&games>=60&&rank>=Math.max(7,target+4)&&winRate<=.43){
   reason="objetivo de temporada incumplido";
  }
  if(reason){replaceManager(state,club,reason,stage==="preseason"?state.season+1:state.season);changes.push({clubId:club.id,reason,rank,target});}
 });
 runLifecycleHooks("afterManagerChanges",state,stage,changes);
 return changes;
}
function managerCareerHistory(state){
 const archived=Array.isArray(state?.managerArchive)?state.managerArchive:[];
 const active=(Array.isArray(state?.teams)?state.teams:[]).map(team=>({...managerReady(team,state.season),clubId:team.id,clubName:team.name,current:true}));
 const all=[...archived.map(manager=>({...manager,current:false})),...active];
 const unique=new Map();
 all.forEach(manager=>{if(manager?.id)unique.set(manager.id,manager);});
 return [...unique.values()].map(manager=>{
  const career=manager.career||{},games=Math.max(0,Number(career.games)||0),wins=Math.max(0,Number(career.wins)||0),losses=Math.max(0,Number(career.losses)||0),championships=Math.max(0,Number(career.championships)||0),seasonsManaged=Array.isArray(career.seasonsManaged)?[...new Set(career.seasonsManaged.map(Number).filter(Number.isFinite))].sort((a,b)=>a-b):[],championshipSeasons=Array.isArray(career.championshipSeasons)?[...new Set(career.championshipSeasons.map(Number).filter(Number.isFinite))].sort((a,b)=>a-b):[];
  const achievements=[];
  if(wins>=1)achievements.push("Primera victoria");
  [100,250,500].filter(mark=>wins>=mark).forEach(mark=>achievements.push(mark+" victorias"));
  if(championships>=1)achievements.push("Campeón nacional");
  if(championships>=3)achievements.push("Tres veces campeón");
  if(seasonsManaged.length>=10)achievements.push("Diez temporadas dirigidas");
  return {...manager,career:{...career,games,wins,losses,championships,seasonsManaged,championshipSeasons},seasonsManagedCount:seasonsManaged.length,achievements,winPct:games?wins/games:0,hallOfFameEligible:championships>=3||(games>=600&&wins>=350&&wins/games>=.55)};
 });
}
function clubMuseumData(state,teamId){
 const club=(state?.teams||[]).find(team=>team.id===teamId);
 if(!club)return null;
 const championships=(state.championsHistory||[]).filter(item=>item.championId===club.id).slice().sort((a,b)=>b.season-a.season);
 const runnerUps=(state.championsHistory||[]).filter(item=>item.runnerUpId===club.id).slice().sort((a,b)=>b.season-a.season);
 const legends=(state.retiredPlayers||[]).filter(player=>player.lastTeamId===club.id).map(player=>({...player,awardCount:Array.isArray(player.awards)?player.awards.length:0,games:Number(player.careerStats?.G)||0,hits:Number(player.careerStats?.H)||0,homeRuns:Number(player.careerStats?.HR)||0})).sort((a,b)=>b.awardCount-a.awardCount||b.games-a.games||b.homeRuns-a.homeRuns);
 const records=Object.values(state.records?.teams||{}).filter(record=>record?.teamId===club.id).sort((a,b)=>String(a.label||a.metric).localeCompare(String(b.label||b.metric),"es"));
 const managers=managerCareerHistory(state).filter(manager=>(manager.clubId===club.id||manager.clubName===club.name)&&((Number(manager.career?.games)||0)>0||(Number(manager.career?.championships)||0)>0)).sort((a,b)=>(Number(b.career?.championships)||0)-(Number(a.career?.championships)||0)||b.winPct-a.winPct);
 const allStarMVPs=(state.allStarHistory||[]).filter(item=>item.result?.mvp?.teamId===club.id).map(item=>({season:item.result?.season||item.groups?.season||state.season,playerId:item.result.mvp.playerId,playerName:item.result.mvp.playerName,teamId:club.id}));
 return {teamId:club.id,teamName:club.name,championships,runnerUps,legends,records,managers,allStarMVPs};
}
function managerHallOfFame(state){
 return managerCareerHistory(state).filter(manager=>manager.status==="retired"&&manager.hallOfFameEligible).sort((a,b)=>b.career.championships-a.career.championships||b.career.wins-a.career.wins||b.winPct-a.winPct||a.name.localeCompare(b.name,"es"));
}
function managerCareerLeaders(state){
 return managerCareerHistory(state).sort((a,b)=>b.career.wins-a.career.wins||b.winPct-a.winPct||b.career.games-a.career.games).slice(0,10);
}
function recordManagerGame(state,home,away,winner){
 if(!state||state.trackStats===false)return false;
 [home,away].forEach(club=>{
  const manager=managerReady(club,state.season),career=manager.career;
  career.games++;
  if(club.id===winner.id)career.wins++;else career.losses++;
  if(!career.seasonsManaged.includes(state.season))career.seasonsManaged.push(state.season);
 });
 return true;
}
function managerReady(team,season){
 const manager=team.currentManager;
 if(!manager||typeof manager!=="object")team.currentManager=createManager(team,season);
 const current=team.currentManager;
 current.id=current.id||("manager-"+team.id+"-"+season+"-legacy");
 current.name=current.name||("Manager de "+team.name);
 delete current.priorCareer;
 current.age=Number.isFinite(Number(current.age))?Math.max(18,Number(current.age)):45;
 current.retirementAge=Number.isFinite(Number(current.retirementAge))?clamp(Number(current.retirementAge),65,70):67;
 current.appointedSeason=Number(current.appointedSeason)||season;
 current.objective=current.objective&&typeof current.objective==="object"?current.objective:{targetRank:managerTargetRank(team),competition:"group",season};
 current.objective.targetRank=Math.max(1,Math.min(10,Number(current.objective.targetRank)||managerTargetRank(team)));
 current.status="active";
 current.skills=current.skills&&typeof current.skills==="object"?current.skills:{};
 const skillSeed=current.id||team.id;
 ["bullpenManagement","offensiveStrategy","playerDevelopment"].forEach(key=>{const fallback=35+Math.floor(stableRoll(skillSeed+":"+key)*61);current.skills[key]=clamp(Number.isFinite(Number(current.skills[key]))?Number(current.skills[key]):fallback,1,100);});
 current.career=current.career&&typeof current.career==="object"?current.career:{};
 ["games","wins","losses","championships"].forEach(key=>current.career[key]=Math.max(0,Number(current.career[key])||0));
 ["seasonsManaged","championshipSeasons"].forEach(key=>{current.career[key]=Array.isArray(current.career[key])?[...new Set(current.career[key].map(Number).filter(Number.isFinite))].sort((a,b)=>a-b):[];});
 return current;
}
function newState(userTeamId=null){
  const sharedStadiums={};const teams=PM_DATA.teams.map((t,i)=>{const players=PM_ROSTERS.build(t,i).map(player=>{careerReady(player);player.proDebutSeason=PM_DATA.season-1;player.seasonTeamGames={};player.recentFormGames=[];return player;}),stadiumId=TEAM_STADIUM_IDS[t.id],stadium=stadiumForTeam(t.id,0,sharedStadiums),club={...t,stadiumId,stadium,wins:0,losses:0,runsFor:0,runsAgainst:0,headToHead:{},strategy:"balanced",popularity:clamp(Math.round(50+(Number(t.strength||60)-60)*.4+(stableRoll(t.id+":popularity")-.5)*10),25,75),retiredNumbers:[],reservedNumbers:[],scoutingReports:[],players,...management(players)};ensureJerseyNumbers(club);club.finance=freshClubFinance(stadium);club.currentManager=createManager(club,PM_DATA.season);ensureBoardExpectation(club,PM_DATA.season);club.managerSequence=1;return club;});
  const userClub=teams.find(t=>t.id===userTeamId)||teams[0];
  teams.filter(club=>club.id!==userClub.id).forEach(club=>setTeamStrategy(club,aiChooseTeamStrategy(club)));
  teams.forEach(club=>{const f=clubFinanceReady(club);if(club.id===userClub.id){f.academyLevel=1;f.trainingLevel=1;}else{const window=aiClubWindowProfile(club,{teams}),developmentSkill=Number(club.currentManager?.skills?.playerDevelopment)||60;f.academyLevel=window.window==="rebuild"?5:developmentSkill>=85?5:4;f.trainingLevel=window.window==="rebuild"?5:4;}});
  const state={version:2,season:PM_DATA.season,teams,schedule:schedule(teams),round:0,played:{},roundSessions:[],records:{players:{},teams:{}},managerArchive:[],userTeamId:userClub.id,economy:userClub.finance,midseasonBreak:null,derbyHistory:[],allStarHistory:[],championsHistory:[],retiredPlayers:[],rivalries:[],freeAgents:[],academyArchive:[],news:[],newsSequence:0};ensureHistoricalRivalries(state);addNews(state,"¡Comienza la temporada!",{round:null});return state;
}

const STAT_KEYS=["G","PA","AB","H","2B","3B","HR","R","RBI","SB","CS","BB","SO","TB","SF","SH","E","PO","A","DG","IPouts","ER","UER","HA","HR_allowed","BB_allowed","SO_pitch","W","L","SV","GS"];
function emptyCareerStats(){return Object.fromEntries(STAT_KEYS.map(k=>[k,0]));}
function stableRoll(text){let h=2166136261;for(const c of String(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;}
function nextAvailableJerseyNumber(team){
 const used=new Set((team?.players||[]).map(player=>Number(player.number)).filter(number=>Number.isInteger(number)&&number>=1&&number<=99));
 for(let number=1;number<=99;number++)if(!used.has(number))return number;
 return null;
}
function ensureJerseyNumbers(team){
 if(!team||!Array.isArray(team.players))return [];
 const used=new Set();
 team.players.forEach(player=>{
  let number=Number(player.number);
  if(!Number.isInteger(number)||number<1||number>99||used.has(number)){
   number=null;
   for(let candidate=1;candidate<=99;candidate++)if(!used.has(candidate)){number=candidate;break;}
  }
  if(number!==null){player.number=number;used.add(number);}else delete player.number;
 });
 return team.players.map(player=>player.number);
}
function careerReady(player){player.careerStats=player.careerStats||emptyCareerStats();player.seasonHistory=Array.isArray(player.seasonHistory)?player.seasonHistory:[];player.retirementAge=player.retirementAge||36+(String(player.id).split("").reduce((n,c)=>n+c.charCodeAt(0),0)%4);const currentOverall=Number.isFinite(Number(player.overall))?clamp(Number(player.overall),0,99):60;player.overall=currentOverall;player.potential=clamp(Number.isFinite(Number(player.potential))?Number(player.potential):currentOverall,currentOverall,99);player.developmentRate=Number.isFinite(player.developmentRate)?clamp(player.developmentRate,.7,1.3):.8+stableRoll(player.id+":development")*.5;player.salary=Number(player.salary)||Math.round(18000+(Number(player.overall)||50)*1250+(player.role==="pitcher"?4000:0));player.contractYears=Number.isInteger(player.contractYears)?clamp(player.contractYears,0,5):2;return player;}
function playerDevelopmentFocusOptions(player){
 const pitcher=player?.role==="pitcher";
 const attributes=pitcher?["velocity","control","movement","stamina"]:["contact","power","speed","defense"];
 const labels={contact:"Contacto",power:"Poder",speed:"Velocidad",defense:"Defensa",velocity:"Velocidad de lanzamiento",control:"Control",movement:"Movimiento",stamina:"Resistencia"};
 return [{value:"",label:"Sin enfoque"},...attributes.filter(key=>Object.prototype.hasOwnProperty.call(player?.attributes||{},key)).map(key=>({value:key,label:labels[key]}))];
}
function setPlayerDevelopmentFocus(state,playerId,focus){
 if(state.gameSession&&!state.gameSession.result||state.roundSessions?.some(session=>!session.result))throw new Error("No puedes cambiar el entrenamiento durante una jornada en curso");
 const club=state.teams.find(team=>team.id===state.userTeamId);
 if(!club)throw new Error("No hay un club seleccionado");
 const player=club.players.find(item=>item.id===playerId);
 if(!player)throw new Error("Solo puedes asignar entrenamiento a jugadores de tu plantilla");
 const selected=String(focus||"");
 if(!playerDevelopmentFocusOptions(player).some(option=>option.value===selected))throw new Error("El enfoque no es válido para la posición del jugador");
 if((player.developmentFocus||"")===selected)return {player:player.name,focus:selected,changed:false};
 player.developmentFocus=selected||null;
 const label=playerDevelopmentFocusOptions(player).find(option=>option.value===selected)?.label||"Sin enfoque";
 addNews(state,selected?player.name+" priorizará "+label.toLocaleLowerCase("es")+" en su desarrollo individual.":player.name+" ya no tiene un enfoque de desarrollo individual.",{category:"club",teamIds:[club.id],playerIds:[player.id]});
 save(state);
 return {player:player.name,focus:selected,changed:true};
}
function developPlayer(player,season,trainingLevel=1,managerBonus=0){
 const age=Number(player.age)||18,attrs=player.attributes||{},keys=Object.keys(attrs);if(!keys.length)return;
 const before=clamp(Number(player.overall)||Math.round(keys.reduce((n,k)=>n+(Number(attrs[k])||0),0)/keys.length),0,99),potential=clamp(Number(player.potential)||before,before,99),level=clamp(Math.round(Number(trainingLevel)||1),1,10),bonus=PM_FACILITY_CONFIG.fieldBonus(level);
 const workEthic=Number.isFinite(Number(player.workEthic))?clamp(Number(player.workEthic),.75,1.25):Number.isFinite(Number(player.developmentRate))?clamp(Number(player.developmentRate),.75,1.25):.85+stableRoll(player.id+":makeup")*.3;player.workEthic=workEthic;
 if(!Number.isFinite(Number(player.developmentCeiling))||level>(Number(player.developmentCeilingLevel)||0)){const variation=(stableRoll(player.id+":attainment")-.5)*.04,target=Math.min(potential-1,Math.max(before,Math.round(potential*clamp(PM_FACILITY_CONFIG.attainmentMean(level)+variation,.72,.995))));player.developmentCeiling=Math.max(Number(player.developmentCeiling)||before,target);player.developmentCeilingLevel=level;}
 const ceiling=Math.max(before,Math.min(potential-1,Number(player.developmentCeiling)||potential-1)),gap=Math.max(0,ceiling-before),ageFactor=age<=22?1.5:age<=25?1.4:age<=28?1.25:age<=31?1.1:age<=34?.9:0;
 const random=.7+stableRoll(player.id+":"+season+":growth")*.6,managerFactor=1+clamp(Number(managerBonus)||0,0,.15);
 let progress=gap*PM_FACILITY_CONFIG.baseDevelopmentRate*(1+bonus)*ageFactor*random*workEthic*managerFactor;
 if(age>=35){const agingKeys=player.role==="pitcher"&&age>=32&&Number.isFinite(Number(attrs.velocity))?keys.filter(key=>key!=="velocity"):keys;const key=agingKeys[Math.floor(stableRoll(player.id+":"+season+":aging-key")*agingKeys.length)];if(key)attrs[key]=Math.max(0,(Number(attrs[key])||0)-(age>=37?2:1));}
 if(player.role==="pitcher"&&Number.isFinite(Number(attrs.velocity))&&age>=32){const decline=age>=36?1.15:age>=34?.8:.45;attrs.velocity=clamp(Number(attrs.velocity)-decline,0,99);}
 if(gap>0){
  const increment=Math.min(gap,progress),stagnantKey=keys[Math.floor(stableRoll(player.id+":"+season+":stagnant")*keys.length)],focus=keys.includes(player.developmentFocus)?player.developmentFocus:null;
  keys.forEach(key=>{if(key!==stagnantKey){const variation=1.2+stableRoll(player.id+":"+season+":"+key+":skill")*.25;attrs[key]=clamp((Number(attrs[key])||20)+increment*variation,0,99);}});
  if(focus)attrs[focus]=clamp((Number(attrs[focus])||20)+increment*.4,0,99);
 }
 if(player.role==="pitcher"){
  ensurePitchRepertoire(player).forEach(pitch=>{
   const growth=age<=30?.25+stableRoll(player.id+":"+season+":pitch-mastery:"+pitch.id)*.65:age>=36?-.15:0;
   pitch.mastery=clamp((Number(pitch.mastery)||50)+growth,25,99);
  });
 }
 player.overall=Math.min(potential,Math.round(keys.reduce((n,k)=>n+(Number(attrs[k])||0),0)/keys.length));
}
function calculateSeasonAwards(state){
 const players=state.teams.flatMap(club=>club.players.map(player=>({player,club,stats:playerSeasonStats(state,player.id)})));
 const awards=[];
 const add=(category,label,candidate)=>{if(!candidate)return;const teamSplits=Object.entries(playerSeasonTeamGames(state,candidate.player.id,candidate.player)).map(([teamId,games])=>({teamId,teamName:state.teams.find(club=>club.id===teamId)?.name||teamId,games}));const teamIds=teamSplits.length?teamSplits.map(split=>split.teamId):[candidate.club.id];awards.push({category,label,playerId:candidate.player.id,playerName:candidate.player.name,teamId:candidate.club.id,teamName:teamIds.length>1?"Varios equipos":candidate.club.name,teamIds,teamSplits,season:state.season});};
 const batters=players.filter(x=>x.player.role==="position"&&(x.stats.PA||0)>=200);
 const pitchers=players.filter(x=>x.player.role==="pitcher"&&(x.stats.IPouts||0)>=180);
 const battingScore=x=>(x.stats.H||0)*1.1+(x.stats.HR||0)*2.5+(x.stats.RBI||0)*.65+(x.stats.R||0)*.35+(x.stats.SB||0)*.5+(x.stats.BB||0)*.25-(x.stats.SO||0)*.08;
 const pitchingScore=x=>(x.stats.IPouts||0)*.08+(x.stats.W||0)*2+(x.stats.SO_pitch||0)*.12+(x.stats.SV||0)*1.5-(x.stats.ER||0)*.8-(x.stats.BB_allowed||0)*.12;
 const ranked=(list,score)=>list.slice().sort((a,b)=>score(b)-score(a)||a.player.name.localeCompare(b.player.name,"es"));
 const normalizeWithinRole=(list,score)=>{
  if(!list.length)return [];
  const values=list.map(score),mean=values.reduce((sum,value)=>sum+value,0)/values.length;
  const variance=values.reduce((sum,value)=>sum+Math.pow(value-mean,2),0)/values.length;
  const deviation=Math.sqrt(variance);
  return list.map((item,index)=>({...item,score:deviation>0?(values[index]-mean)/deviation:0}));
 };
 const normalizedBatters=normalizeWithinRole(batters,battingScore),normalizedPitchers=normalizeWithinRole(pitchers,pitchingScore);
 add("mvp","Jugador Más Valioso",ranked([...normalizedBatters,...normalizedPitchers],x=>x.score)[0]);
 add("best-pitcher","Mejor Lanzador",ranked(pitchers,pitchingScore)[0]);
 const rookies=players.filter(x=>Number(x.player.proDebutSeason)===Number(state.season));
 const rookieBatters=rookies.filter(x=>x.player.role==="position"&&(x.stats.PA||0)>=100);
 const rookiePitchers=rookies.filter(x=>x.player.role==="pitcher"&&(x.stats.IPouts||0)>=90);
 const normalizedRookies=[...normalizeWithinRole(rookieBatters,battingScore),...normalizeWithinRole(rookiePitchers,pitchingScore)];
 add("rookie","Novato del Año",ranked(normalizedRookies,x=>x.score)[0]);
 const battingQualified=players.filter(x=>{const teamGames=Object.values(playerSeasonTeamGames(state,x.player.id,x.player)).reduce((total,games)=>total+games,0);return x.player.role==="position"&&(x.stats.PA||0)>=Math.ceil(teamGames*3.1)&&(x.stats.AB||0)>0;});
 add("batting-champion","Campeón de Bateo",ranked(battingQualified,x=>(x.stats.H||0)/x.stats.AB)[0]);
 const homerCandidates=players.filter(x=>x.player.role==="position"&&(x.stats.HR||0)>0);
 add("home-run-leader","Líder de Jonrones",ranked(homerCandidates,x=>x.stats.HR||0)[0]);
 for(const position of ["C","1B","2B","3B","SS","OF"]){
  const defenders=players.filter(x=>x.player.role==="position"&&x.player.position===position&&(x.stats.DG||0)>=25&&((x.stats.PO||0)+(x.stats.A||0)+(x.stats.E||0))>=30);
  const glove=ranked(defenders,x=>{const chances=(x.stats.PO||0)+(x.stats.A||0)+(x.stats.E||0);return chances>0?((x.stats.PO||0)+(x.stats.A||0))/chances:0;})[0];
  add("gold-glove-"+position,"Guante de Oro · "+position,glove);
 }
 const byPlayer=new Map();
 awards.forEach(award=>{const list=byPlayer.get(award.playerId)||[];list.push({category:award.category,label:award.label,season:award.season});byPlayer.set(award.playerId,list);});
 byPlayer.forEach((won,id)=>{const p=players.find(x=>x.player.id===id)?.player;if(p){p.awards=Array.isArray(p.awards)?p.awards:[];p.awards.push(...won);}});
 state.awardsHistory=Array.isArray(state.awardsHistory)?state.awardsHistory:[];
 state.awardsHistory.push({season:state.season,awards});
 awards.forEach(award=>addNews(state,award.playerName+" gana el premio "+award.label+" de la temporada "+award.season+".",{category:"league",season:award.season,round:null,stage:"premios de temporada",teamIds:Array.isArray(award.teamIds)&&award.teamIds.length?award.teamIds:[award.teamId],playerIds:[award.playerId]}));
 return awards;
}
function awardSeasonEconomy(state){
 const ranked=standings(state),champion=state.championsHistory?.find(x=>x.season===state.season)?.championId,runner=state.championsHistory?.find(x=>x.season===state.season)?.runnerUpId;
 const rankPrize=[1500000,1250000,1100000,950000,850000,750000,650000,575000,500000,450000,400000,350000,325000,300000,275000,250000,225000,200000,175000,150000];
 ranked.forEach((club,index)=>{
  const f=clubFinanceReady(club);if(f.lastAwardedSeason===state.season)return;
  let prize=rankPrize[index]||150000;
  if(club.id===champion)prize+=1800000;
  else if(club.id===runner)prize+=900000;
  f.cash+=prize;f.lifetimeRevenue+=prize;f.lastAwardedSeason=state.season;
  f.awardHistory=Array.isArray(f.awardHistory)?f.awardHistory:[];
  f.awardHistory.push({season:state.season,leaguePosition:index+1,performancePrize:prize,champion:club.id===champion,runnerUp:club.id===runner});
  f.awardHistory=f.awardHistory.slice(-20);
  if(club.id===state.userTeamId)addNews(state,"Premio deportivo: "+formatCordobas(prize)+" por la posición "+(index+1)+" de la liga"+(club.id===champion?" y el campeonato nacional.":club.id===runner?" y el subcampeonato nacional.":"."),{teamIds:[club.id],round:null});
 });
}
function aiFacilityTargets(window){
 return window==="rebuild"?{academy:6,training:6}:window==="contend"?{academy:5,training:5}:{academy:4,training:4};
}
function aiStadiumInvestment(state){
 state.teams.forEach(club=>{
  const f=clubFinanceReady(club),stadium=club.stadium;
  if(club.id===state.userTeamId||state.teams.some(t=>t.id===state.userTeamId&&t.stadiumId===club.stadiumId))return;
  if(!stadium||(Number(stadium.capacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)>=50000||stadium.lastUpgradeSeason===state.season)return;
  const window=aiClubWindowProfile(club,state),cost=stadiumUpgradeCost(stadium.upgradeLevel||0);
  if(window.window!=="contend"||f.cash<cost*1.8)return;
  const capacity=Number(stadium.capacity)||APP_CONFIG.BASE_STADIUM_CAPACITY,popularity=clubPopularityScore(club),capacityNeed=1-capacity/50000;
  const demandSignal=popularity>=70?.08:popularity>=55?.03:0;
  const priority=clamp(.04+(window.groupRank<=2?.14:.04)+demandSignal+capacityNeed*.04,0,.28);
  if(stableRoll(state.season+":"+club.id+":stadium-priority")>=priority)return;
  f.cash-=cost;f.lifetimeExpenses=(Number(f.lifetimeExpenses)||0)+cost;stadium.upgradeLevel=(Number(stadium.upgradeLevel)||0)+1;
  stadium.capacity=Math.min(50000,(Number(stadium.baseCapacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)+stadium.upgradeLevel*1000);stadium.lastUpgradeSeason=state.season;
  state.teams.filter(t=>t.stadiumId===club.stadiumId).forEach(t=>{const tf=clubFinanceReady(t);tf.stadiumLevel=stadium.upgradeLevel;tf.capacity=stadium.capacity;});
 });
}

function aiPlayerSeasonPerformance(player){
 const history=Array.isArray(player?.seasonHistory)?player.seasonHistory:[],last=history.at(-1),stats=last?.stats;
 if(!stats||typeof stats!=="object")return {available:false,score:50};
 const n=key=>Math.max(0,Number(stats[key])||0);
 let score=50,volume=0;
 if(player.role==="pitcher"){
  const outs=n("IPouts"),era=outs>0?n("ER")*27/outs:null,soRate=outs>0?n("SO_pitch")/(outs/3):null;
  volume=Math.min(1,outs/450);
  if(era!==null)score+=(4.2-era)*8;
  if(soRate!==null)score+=(soRate-.7)*10;
 }else{
  const ab=n("AB"),pa=n("PA"),avg=ab>0?n("H")/ab:null,hrRate=pa>0?n("HR")/pa:null,walkRate=pa>0?n("BB")/pa:null;
  volume=Math.min(1,pa/450);
  if(avg!==null)score+=(avg-.250)*180;
  if(hrRate!==null)score+=(hrRate-.035)*180;
  if(walkRate!==null)score+=(walkRate-.08)*100;
 }
 score=50+(score-50)*volume;
 return {available:volume>0,score:Math.max(0,Math.min(100,Math.round(score)))};
}
function aiRenewContract(club,player,season,state=null){
 const finance=clubFinanceReady(club),overall=Number(player.overall)||40,potential=Math.max(overall,Number(player.potential)||overall),age=Number(player.age)||25;
 const window=aiClubWindowProfile(club,state),growthGap=potential-overall,performance=aiPlayerSeasonPerformance(player),veteranRebuild=window.window==="rebuild"&&age>=30&&overall<75&&growthGap<10;
 const baseRaise=age>=34?.015:Math.min(.10,.035+growthGap*.0015+(player.role==="pitcher"?.01:0));
 const performanceAdjustment=performance.available?Math.max(-.02,Math.min(.025,(performance.score-50)*.0007)):0;
 const annualPayroll=(club.players||[]).reduce((sum,p)=>sum+Math.max(0,Number(p.salary)||0),0),cashRatio=annualPayroll>0?finance.cash/annualPayroll:1;
 const financialAdjustment=cashRatio<.15?-.015:cashRatio<.35?-.0075:cashRatio>1.5?.005:0;
 const current=Math.max(18000,Number(player.salary)||80000);
 if(veteranRebuild&&performance.available&&performance.score<55)return {player:player.name,salary:current,years:0,declined:true};
 const salary=Math.round(current*(1+Math.max(0,Math.min(.12,baseRaise+performanceAdjustment+financialAdjustment))));
 const years=veteranRebuild?1:age>=34?1:age<=24&&growthGap>=15?3:age<=30&&performance.available&&performance.score>=75?3:age>=26&&performance.available&&performance.score<35?1:window.window==="contend"&&overall>=78&&age<=32?3:2;
 player.salary=salary;player.contractYears=years;finance.contractHistory=Array.isArray(finance.contractHistory)?finance.contractHistory:[];
 finance.contractHistory.push({season,playerId:player.id,playerName:player.name,previousSalary:current,newSalary:salary,years,overall,potential,performanceScore:performance.available?performance.score:null,cashRatio:Number(cashRatio.toFixed(3)),financialAdjustment,window:window.window});
 finance.contractHistory=finance.contractHistory.slice(-50);return {player:player.name,salary,years};
}

function aiPlayerMarketValue(player){
 const overall=Number(player.overall)||50,potential=Number(player.potential)||overall,age=Number(player.age)||25;
 return Math.round((overall*18000+potential*7000+Math.max(0,27-age)*12000)*Math.max(.65,1-age*.006));
}
function aiPlayerTradeCash(minimumCompensation,outgoingPlayer){
 return Math.max(0,Math.round((Number(minimumCompensation)||0)-aiPlayerMarketValue(outgoingPlayer)));
}
function aiClubWindowProfile(club,state=null,rankIndex=null){
 const peers=state?.teams?.filter(item=>item.group===club?.group)||[],ordered=peers.length?standings(state,club.group):[];
 const groupRank=rankIndex!==null&&rankIndex!==undefined&&Number.isFinite(Number(rankIndex))?Number(rankIndex)+1:ordered.length?ordered.findIndex(item=>item.id===club.id)+1:0;
 const players=Array.isArray(club?.players)?club.players:[],averageAge=players.length?players.reduce((sum,p)=>sum+(Number(p.age)||25),0)/players.length:25;
 const averageOverall=players.length?players.reduce((sum,p)=>sum+(Number(p.overall)||50),0)/players.length:50;
 const youngCore=players.filter(p=>(Number(p.age)||25)<=25&&(Number(p.potential)||Number(p.overall)||0)>=75).length,holes=Math.max(0,25-players.length);
 const window=groupRank>0&&groupRank<=2&&averageOverall>=68&&averageAge<30?"contend":groupRank>=8&&(averageAge>=28||averageOverall<65||holes>=3)?"rebuild":"medio";
 return {window,groupRank,averageAge:Number(averageAge.toFixed(1)),averageOverall:Number(averageOverall.toFixed(1)),youngCore,holes};
}
function aiPlayerSaleTerms(club,player,window="medio"){
 const age=Number(player.age)||25,overall=Number(player.overall)||0,potential=Number(player.potential)||overall,prospect=age<=24&&potential>=80;
 const gaps=aiClubRosterGaps(club),contenderCoreGap=window==="contend"&&((gaps.closerGap&&player.position==="CP")||(gaps.rotationGap&&player.position==="SP"));
 const protectedPlayer=(window==="rebuild"?(age<=24&&potential>=84):overall>=85||(age<=23&&overall>=70&&potential>=88))||contenderCoreGap;
 const value=aiPlayerMarketValue(player),contract=Math.max(0,Number(player.contractYears)||0),prospectPremium=age<=24&&potential>=80?Math.min(.20,.05+(potential-80)*.01):0;
 const premium=1.08+Math.min(.18,Math.max(0,potential-overall)*.004)+Math.min(.12,contract*.04)+prospectPremium+(window==="rebuild"&&age>=30?.08:0);
 return {protected:protectedPlayer,prospect,prospectPremium,askingPrice:Math.round(value*premium),marketValue:value};
}
function aiPlayerOfferDecision(club,player,offer,window="medio"){
 const terms=aiPlayerSaleTerms(club,player,window),overall=Number(player.overall)||0,potential=Number(player.potential)||overall,age=Number(player.age)||25,contract=Math.max(0,Number(player.contractYears)||0);
 const important=overall>=78||(age<=25&&potential>=82&&overall>=65)||(contract>=4&&overall>=70);
 const hasDepthData=Array.isArray(club.bench)||Array.isArray(club.bullpen),reserveIds=[...(club.bench||[]),...(club.bullpen||[])];
 const sameRoleDepth=hasDepthData?reserveIds.filter(id=>club.players?.some(p=>p.id===id&&p.role===player.role&&p.position===player.position)).length:0;
 const scarcity=hasDepthData&&sameRoleDepth<=1,rebuildDiscount=window==="rebuild"&&age>=30&&overall<78?.12:0;
 const minimumOffer=Math.round(terms.askingPrice*(1+(important?.22:0)+(scarcity?.15:0)-rebuildDiscount));
 return {accepted:!terms.protected&&Number(offer)>=minimumOffer,important,scarcity,minimumOffer,askingPrice:terms.askingPrice,window};
}

function aiMarketBudgetTerms(rank,askingPrice,cash){
 const normalizedRank=Math.max(0,Math.min(19,Number(rank)||0)),success=(19-normalizedRank)/19;
 const reserveMultiplier=Number((1.8-success*.55).toFixed(3));
 const minimumCash=Math.ceil(Math.max(0,Number(askingPrice)||0)*reserveMultiplier);
 return {reserveMultiplier,minimumCash,canAfford:Number(cash)>=minimumCash};
}
function aiMarketActivityChance(rank,gaps={}){
 const success=(19-Math.max(0,Math.min(19,Number(rank)||0)))/19;
 return Number(gaps.priority)>0?clamp(.78+Number(gaps.priority)*.16+success*.05,.78,.95):clamp(.07+success*.13,.07,.2);
}
function aiFreeAgentActivityChance(rank,gaps={}){
 const success=(19-Math.max(0,Math.min(19,Number(rank)||0)))/19;
 return Number(gaps.priority)>0?clamp(.18+Number(gaps.priority)*.42+success*.08,.18,.5):clamp(.04+success*.08,.04,.12);
}
function aiClubPositionNeed(club,reservePlayer){
 if(!club||!reservePlayer)return 0;
 const gaps=aiClubRosterGaps(club);
 if(reservePlayer.role==="position"&&reservePlayer.position==="C"&&gaps.catcherGap)return 34;
 if(reservePlayer.role==="position"&&reservePlayer.position==="SS"&&gaps.shortstopGap)return 34;
 const bullpenRole=reservePlayer.role==="pitcher"&&reservePlayer.position!=="SP";
 const usableCloser=bullpenRole&&(club.players||[]).some(player=>(club.bullpen||[]).includes(player.id)&&player.role==="pitcher"&&player.position==="CP"&&playerAvailable(player)&&(Number(player.overall)||0)>=64);
 if(bullpenRole&&!usableCloser)return 36;
 const ids=reservePlayer.role==="pitcher"?(reservePlayer.position==="SP"?(club.rotation||[]):(club.bullpen||[])):(club.lineup||[]);
 const starters=(club.players||[]).filter(p=>ids.includes(p.id)&&p.role===reservePlayer.role&&p.position===reservePlayer.position);
 const depth=(club.players||[]).filter(p=>p.role===reservePlayer.role&&p.position===reservePlayer.position),depthRisk=starters.length&&depth.length<=1?6:0;
 if(!starters.length)return 30;
 const average=starters.reduce((sum,p)=>sum+(Number(p.overall)||0),0)/starters.length,immediateGap=Math.max(0,Math.round(average-(Number(reservePlayer.overall)||0)));
 const successionRisk=starters.reduce((risk,p)=>{
  const age=Number(p.age)||0,overall=Number(p.overall)||0,potential=Math.max(overall,Number(p.potential)||overall);
  if(age<31)return risk;
  return Math.max(risk,Math.min(18,Math.round(Math.max(0,age-30)*2+Math.max(0,12-(potential-overall))*.5)));
 },0);
 return immediateGap+successionRisk+depthRisk;
}

function aiClubRosterGaps(club){
 const players=Array.isArray(club?.players)?club.players:[],bullpenIds=Array.isArray(club?.bullpen)?club.bullpen:[],rotationIds=Array.isArray(club?.rotation)?club.rotation:[],lineupIds=Array.isArray(club?.lineup)?club.lineup:[];
 const closer=players.find(player=>bullpenIds.includes(player.id)&&player.role==="pitcher"&&player.position==="CP"&&playerAvailable(player));
 const rotation=players.filter(player=>rotationIds.includes(player.id)&&player.role==="pitcher"),lineup=players.filter(player=>lineupIds.includes(player.id)&&player.role==="position");
 const average=items=>items.length?items.reduce((sum,player)=>sum+(Number(player.overall)||0),0)/items.length:0;
 const catcher=lineup.find(player=>player.position==="C"&&playerAvailable(player)),shortstop=lineup.find(player=>player.position==="SS"&&playerAvailable(player));
 const closerGap=!closer||(Number(closer.overall)||0)<64,rotationGap=rotation.length<4||average(rotation)<63||rotation.some(player=>(Number(player.overall)||0)<55),lineupGap=lineup.length<8||average(lineup)<61||lineup.some(player=>(Number(player.overall)||0)<56);
 const catcherGap=!catcher||(Number(catcher.overall)||0)<56,shortstopGap=!shortstop||(Number(shortstop.overall)||0)<56;
 return {closerGap,rotationGap,lineupGap,catcherGap,shortstopGap,premiumPositionGap:catcherGap||shortstopGap,priority:(closerGap?.38:0)+(rotationGap?.24:0)+(lineupGap?.16:0)+(catcherGap?.07:0)+(shortstopGap?.07:0),closerOverall:Number(closer?.overall)||0,rotationAverage:Number(average(rotation).toFixed(1)),lineupAverage:Number(average(lineup).toFixed(1)),catcherOverall:Number(catcher?.overall)||0,shortstopOverall:Number(shortstop?.overall)||0};
}
function aiMarketCandidateCompare(x,y,window,gaps={}){
 return y.need-x.need
  ||(window==="contend"&&gaps.closerGap?Number(y.incoming.position==="CP")-Number(x.incoming.position==="CP"):0)
  ||(window==="contend"&&gaps.rotationGap?Number(y.incoming.position==="SP")-Number(x.incoming.position==="SP"):0)
  ||(window==="contend"&&gaps.catcherGap?Number(y.incoming.position==="C")-Number(x.incoming.position==="C"):0)
  ||(window==="contend"&&gaps.shortstopGap?Number(y.incoming.position==="SS")-Number(x.incoming.position==="SS"):0)
  ||(window==="rebuild"?y.fit-x.fit:(y.incoming.overall-y.old.overall)-(x.incoming.overall-x.old.overall))
  ||y.incoming.potential-x.incoming.potential||x.price-y.price;
}
function aiPlayerMarket(state,rankByClub={}){
 const signed=[],usedClubs=new Set(),clubs=state.teams.filter(club=>club.id!==state.userTeamId);
 // Cache profiles lazily: clubs with no market activity need no standings scan.
 // A club can participate in at most one transaction, so its cached profile is
 // never reused after its roster changes.
 const windowProfiles=new Map(),windowProfile=club=>{
  if(!windowProfiles.has(club.id))windowProfiles.set(club.id,aiClubWindowProfile(club,state));
  return windowProfiles.get(club.id);
 };
 clubs.forEach(buyer=>{
  if(usedClubs.has(buyer.id))return;
  const finance=clubFinanceReady(buyer),window=windowProfile(buyer),rank=Number(rankByClub[buyer.id]??19),gaps=aiClubRosterGaps(buyer),activity=aiMarketActivityChance(rank,gaps);
  if(stableRoll(state.season+":"+buyer.id+":ai-market")>=activity)return;
  const reserve=[...(buyer.bench||[]),...(buyer.bullpen||[])],outgoing=buyer.players.filter(p=>reserve.includes(p.id)&&!(window.window==="contend"&&((gaps.closerGap&&p.position==="CP")||(gaps.rotationGap&&p.position==="SP")))).sort((x,y)=>x.overall-y.overall||x.potential-y.potential),options=[];
  outgoing.forEach(old=>{
   clubs.filter(seller=>seller.id!==buyer.id&&!usedClubs.has(seller.id)).forEach(seller=>{
    const sellerWindow=windowProfile(seller),sellerReserve=[...(seller.bench||[]),...(seller.bullpen||[])];
    seller.players.filter(p=>{
     const depth=seller.players.filter(other=>other.id!==p.id&&other.role===p.role&&other.position===p.position);
     const movable=sellerReserve.includes(p.id)||(sellerWindow.window==="rebuild"&&(Number(p.age)||0)>=30&&(Number(p.salary)||0)>=120000&&depth.some(other=>(Number(other.overall)||0)>=(Number(p.overall)||0)-8));
     return movable&&p.role===old.role&&(p.position===old.position||old.role==="pitcher"&&old.position!=="SP"&&p.position!=="SP")&&(Number(p.overall)>=Number(old.overall)+2||Number(p.potential)>=Number(old.potential)+8);
    }).forEach(incoming=>{
     const terms=aiPlayerSaleTerms(seller,incoming,sellerWindow.window),decision=aiPlayerOfferDecision(seller,incoming,terms.askingPrice,sellerWindow.window);
     const price=aiPlayerTradeCash(decision.minimumOffer,old),need=aiClubPositionNeed(buyer,old),budget=aiMarketBudgetTerms(rank,price,finance.cash);
     if(!terms.protected&&budget.canAfford&&need>0)options.push({seller,old,incoming,price,need,fit:window.window==="rebuild"?(Number(incoming.potential)||0)-(Number(incoming.overall)||0):Number(incoming.overall)||0});
    });
   });
  });
  options.sort((x,y)=>aiMarketCandidateCompare(x,y,window.window,gaps));
  const choice=options[0];if(choice){
   const {seller,old,incoming,price}=choice,sellerFinance=clubFinanceReady(seller),buyerIndex=buyer.players.findIndex(p=>p.id===old.id),sellerIndex=seller.players.findIndex(p=>p.id===incoming.id);
   if(buyerIndex>=0&&sellerIndex>=0){
    buyer.players[buyerIndex]=incoming;seller.players[sellerIndex]=old;buyer.playerStats=buyer.playerStats||{};seller.playerStats=seller.playerStats||{};
    buyer.playerStats[old.id]=buyer.playerStats[old.id]||{};seller.playerStats[incoming.id]=seller.playerStats[incoming.id]||{};
    const buyerStats=buyer.playerStats,sellerStats=seller.playerStats;Object.assign(buyer,management(buyer.players));Object.assign(seller,management(seller.players));
    buyer.playerStats={...buyerStats,[incoming.id]:buyerStats[incoming.id]||management([incoming]).playerStats[incoming.id]};
    seller.playerStats={...sellerStats,[old.id]:sellerStats[old.id]||management([old]).playerStats[old.id]};
    finance.cash-=price;finance.lifetimeExpenses+=price;sellerFinance.cash+=price;sellerFinance.lifetimeRevenue+=price;
    [finance,sellerFinance].forEach(f=>{f.transferHistory=Array.isArray(f.transferHistory)?f.transferHistory:[];});
    finance.transferHistory.push({season:state.season,type:"purchase",playerId:incoming.id,playerName:incoming.name,price,fromClubId:seller.id,fromClub:seller.name,outgoingPlayerId:old.id,outgoingPlayerName:old.name});
    sellerFinance.transferHistory.push({season:state.season,type:"sale",playerId:incoming.id,playerName:incoming.name,price,toClubId:buyer.id,toClub:buyer.name,replacementPlayerId:old.id,replacementPlayerName:old.name});
    finance.transferHistory=finance.transferHistory.slice(-30);sellerFinance.transferHistory=sellerFinance.transferHistory.slice(-30);
    usedClubs.add(buyer.id);usedClubs.add(seller.id);signed.push({club:buyer.name,player:incoming.name,from:seller.name,price});
   }
  }
 });
 const freeAgents=Array.isArray(state.freeAgents)?state.freeAgents:[];
 clubs.forEach(buyer=>{
  if(usedClubs.has(buyer.id)||(buyer.players||[]).length>=35)return;
  const window=windowProfile(buyer),rank=Number(rankByClub[buyer.id]??19),gaps=aiClubRosterGaps(buyer),activity=aiFreeAgentActivityChance(rank,gaps);
  if(stableRoll(state.season+":"+buyer.id+":ai-free-agent-market")>=activity)return;
  const finance=clubFinanceReady(buyer),options=[];
  freeAgents.filter(p=>p?.freeAgent===true&&p.status==="free-agent"&&(Number(p.age)||18)<=(window.window==="rebuild"?27:32)&&(Number(p.overall)||0)>=45&&!state.teams.some(c=>(c.players||[]).some(existing=>existing.id===p.id))).forEach(player=>{
   const same=buyer.players.filter(p=>p.role===player.role&&p.position===player.position).sort((x,y)=>(Number(x.overall)||0)-(Number(y.overall)||0)),weakest=same[0],overall=Number(player.overall)||0,potential=Number(player.potential)||overall;
   if(weakest&&overall<(Number(weakest.overall)||0)-2&&potential<(Number(weakest.potential)||Number(weakest.overall)||0)+8)return;
   const age=Number(player.age)||25,gap=potential-overall,salary=Math.max(18000,Number(player.salary)||Math.round(18000+overall*1250+(player.role==="pitcher"?4000:0))),years=age>=33?1:age<=23&&gap>=15?3:2;
   if(!aiMarketBudgetTerms(rank,salary*years,finance.cash).canAfford)return;
   options.push({player,weakest,need:aiClubPositionNeed(buyer,player),salary,years,fit:window.window==="rebuild"?potential-overall:overall});
  });
  options.sort((x,y)=>y.need-x.need||y.fit-x.fit||x.salary-y.salary);
  const choice=options[0];if(!choice)return;
  const {player,weakest,salary,years}=choice,insertAt=weakest?buyer.players.indexOf(weakest):buyer.players.length;
  player.bornAs="free-agent";player.status="active";player.freeAgent=false;player.salary=salary;player.contractYears=years;player.proDebutSeason=Number.isInteger(player.proDebutSeason)?player.proDebutSeason:state.season;
  careerReady(player);buyer.players.splice(Math.max(0,insertAt),0,player);buyer.playerStats=buyer.playerStats||{};buyer.playerStats[player.id]=buyer.playerStats[player.id]||{};
  Object.assign(buyer,management(buyer.players));ensureJerseyNumbers(buyer);finance.transferHistory=Array.isArray(finance.transferHistory)?finance.transferHistory:[];
  finance.transferHistory.push({season:state.season,type:"free-agent-signing",playerId:player.id,playerName:player.name,price:0,salary,years,fromClub:"Agencia libre"});finance.transferHistory=finance.transferHistory.slice(-30);
  for(let i=freeAgents.length-1;i>=0;i--)if(freeAgents[i]?.id===player.id)freeAgents.splice(i,1);
  usedClubs.add(buyer.id);signed.push({club:buyer.name,player:player.name,from:"Agencia libre",price:0,type:"free-agent",salary,years});
 });
 return signed;
}

function aiCompetitiveRankIndices(state){
 const ranks={};
 ["A","B"].forEach(group=>{
  const rows=standings(state,group),lastIndex=Math.max(1,rows.length-1);
  rows.forEach((club,index)=>{ranks[club.id]=Math.round(index*19/lastIndex);});
 });
 return ranks;
}
function newSeason(state){
 if(!state||!Array.isArray(state.teams)||state.teams.length!==APP_CONFIG.TOTAL_TEAMS)throw new Error("Partida inválida");
 if(state.gameSession&&!state.gameSession.result||state.roundSessions?.some(session=>!session.result))throw new Error("Termina todos los partidos de la jornada antes de iniciar otra temporada");
 if(state.lastArchivedSeason===state.season)throw new Error("Esta temporada ya fue archivada");
 if(state.round===APP_CONFIG.GAMES_PER_SEASON||(state.legacySeasonLength===76&&state.round===76&&state.postseason?.champion)){
 finalizeRegularSeasonFinance(state);
  const previousRecords=JSON.parse(JSON.stringify(state.records||{players:{},teams:{}}));
 state.records=PM_STATS.updateRecords(state.records||{players:{},teams:{}},state.teams,state.season);
 Object.entries(state.records.players||{}).forEach(([metric,record])=>{
  const old=previousRecords.players?.[metric];
  if(record&&PM_STATS.recordChanged(old,record,"player")&&record.season===state.season){
   const value=metric==="AVG"?Number(record.value).toFixed(3):metric==="ERA"?Number(record.value).toFixed(2):record.value;
   addNews(state,"¡Nuevo récord histórico de la liga! "+record.playerName+" ("+record.teamName+") establece "+String(record.label||metric).toLocaleLowerCase("es")+" con "+value+" en la temporada "+record.season+".",{category:"league",season:record.season,round:null,stage:"récord histórico",teamIds:record.teamId?[record.teamId]:[],playerIds:[record.playerId]});
  }
 });
 Object.entries(state.records.teams||{}).forEach(([metric,record])=>{
  const old=previousRecords.teams?.[metric];
  if(record&&PM_STATS.recordChanged(old,record,"team")&&record.season===state.season){
   const value=metric==="AVG"?Number(record.value).toFixed(3):metric==="ERA"?Number(record.value).toFixed(2):record.value;
   addNews(state,"¡Nuevo récord histórico colectivo de la liga! "+record.teamName+" establece "+String(record.label||metric).toLocaleLowerCase("es")+" con "+value+" en la temporada "+record.season+".",{category:"league",season:record.season,round:null,stage:"récord colectivo",teamIds:record.teamId?[record.teamId]:[],playerIds:[]});
  }
 });
 }
 state.teams.forEach(club=>{ensureJerseyNumbers(club);club.scoutingReports=(Array.isArray(club.scoutingReports)?club.scoutingReports:[]).filter(report=>state.season-Number(report.season)<=2).slice(-30);club.recentPitcherUsage={};});
 const awards=calculateSeasonAwards(state);
 const rankByClub=aiCompetitiveRankIndices(state);
 state.teams.forEach(club=>evaluateBoardExpectation(club,standings(state,club.group).findIndex(item=>item.id===club.id),state));
 evaluateManagerChangesWithHooks(state,"preseason");
 state.teams.forEach(club=>updateClubPopularity(club,rankByClub[club.id],state));
 state.teams.forEach(club=>{
  if(club.id===state.userTeamId)return;
  const f=clubFinanceReady(club),window=aiClubWindowProfile(club,state),cash=Math.max(0,Number(f.cash)||0),academyCosts=PM_FACILITY_CONFIG.academyCosts||[],trainingCosts=PM_FACILITY_CONFIG.trainingCosts||[];
  const reserve=5000000,facilityTargets=aiFacilityTargets(window.window),academyTarget=facilityTargets.academy,trainingTarget=facilityTargets.training;
  if(window.window==="rebuild"&&f.academyLevel<academyTarget){
   const cost=Number(academyCosts[f.academyLevel+1])||0;
   if(cost>0&&cash-cost>=reserve){f.cash-=cost;f.lifetimeExpenses=(Number(f.lifetimeExpenses)||0)+cost;f.academyLevel++;}
  }
  if(f.trainingLevel<trainingTarget){
   const cost=Number(trainingCosts[f.trainingLevel+1])||0;
   if(cost>0&&f.cash-cost>=reserve){f.cash-=cost;f.lifetimeExpenses=(Number(f.lifetimeExpenses)||0)+cost;f.trainingLevel++;}
  }
 });
 const economy=economyReady(state);
 awardSeasonEconomy(state);
 aiStadiumInvestment(state);
 normalizeNews(state);
 const seasonStatsByPlayer=new Map(),seasonSplitsByPlayer=new Map(),seasonGamesByPlayer=new Map();
 state.teams.forEach(club=>club.players.forEach(player=>{
  seasonStatsByPlayer.set(player.id,playerCombinedSeasonStats(state,player.id));
  seasonSplitsByPlayer.set(player.id,state.teams.filter(team=>team.playerStats?.[player.id]&&Object.values(team.playerStats[player.id]).some(value=>Number(value)>0)).map(team=>({teamId:team.id,teamName:team.name,stats:{...team.playerStats[player.id]}})));
  seasonGamesByPlayer.set(player.id,playerSeasonTeamGames(state,player.id,player));
 }));
 const nextSeason=Number(state.season)+1,retired=[],managerRetirements=[];
 state.freeAgents=Array.isArray(state.freeAgents)?state.freeAgents:[];
 state.teams.forEach((club,clubIndex)=>{
  const generated=PM_ROSTERS.build(club,clubIndex+nextSeason*17),players=[];
  club.players.forEach((player,index)=>{
   if(!Number.isInteger(player.proDebutSeason))player.proDebutSeason=player.promotedFromAcademy?state.season:((player.seasonHistory||[])[0]?.season??state.season-1);
   player.promotedFromAcademy=false;
   careerReady(player);
   const seasonStats=seasonStatsByPlayer.get(player.id)||{},postseasonStats=player.postseasonStats&&typeof player.postseasonStats==="object"?{...player.postseasonStats}:{},regularStats={...seasonStats},teamSplits=seasonSplitsByPlayer.get(player.id)||[];
   Object.entries(postseasonStats).forEach(([key,value])=>{regularStats[key]=Math.max(0,(Number(regularStats[key])||0)-(Number(value)||0));});
   player.seasonHistory.push({season:state.season,teamId:club.id,teamName:club.name,age:player.age,stats:seasonStats,regularStats,postseasonStats,teamSplits,teamGames:{...(seasonGamesByPlayer.get(player.id)||{})}});
   player.seasonTeamGames={};player.recentFormGames=[];
   player.postseasonHistory=Array.isArray(player.postseasonHistory)?player.postseasonHistory:[];
   const postseasonLine=player.postseasonStats&&typeof player.postseasonStats==="object"?{...player.postseasonStats}:{};
   if(Object.values(postseasonLine).some(value=>Number(value)>0))player.postseasonHistory.push({season:state.season,teamId:club.id,teamName:club.name,stats:postseasonLine});
   player.postseasonStats={};player.postseasonStatsIntegrated=false;
   STAT_KEYS.forEach(key=>{player.careerStats[key]=(Number(player.careerStats[key])||0)+(Number(seasonStats[key])||0);});
   player.age=(Number(player.age)||18)+1;
   player.contractYears=Math.max(0,(Number(player.contractYears)||0)-1);
   if(player.age>=player.retirementAge){
    player.status="retired";player.retiredAfterSeason=state.season;player.lastTeamId=club.id;player.lastTeamName=club.name;
    retired.push(player);
    
    const academyCandidates=state.freeAgents.filter(candidate=>candidate.bornAs==="academy"&&(candidate.academyTeamId===club.id||(!candidate.academyTeamId&&club.id===state.userTeamId))&&candidate.role===player.role).sort((a,b)=>b.overall-a.overall||b.potential-a.potential);
    let replacement=academyCandidates.find(candidate=>candidate.position===player.position);
    if(replacement){
     state.freeAgents=state.freeAgents.filter(candidate=>candidate.id!==replacement.id);
     replacement.status="active";replacement.promotedFromAcademy=true;replacement.proDebutSeason=nextSeason;
     replacement.salary=Math.round(18000+(Number(replacement.overall)||30)*1250+(replacement.role==="pitcher"?4000:0));
     replacement.contractYears=2;
    }else{
     replacement=generated.find((candidate,i)=>i===index&&candidate.role===player.role&&candidate.position===player.position);
     if(!replacement)replacement=generated.find(candidate=>candidate.role===player.role&&candidate.position===player.position);
     if(!replacement)replacement=player;
     replacement={...replacement,id:club.id+"-regen-"+nextSeason+"-"+String(index+1).padStart(2,"0"),age:18+Math.floor(window.PM_RANDOM.next()*5),careerStats:emptyCareerStats(),seasonHistory:[],retirementAge:36+Math.floor(window.PM_RANDOM.next()*4),status:"active",bornAs:"regen",potential:clamp(Number(replacement.potential)||replacement.overall,Number(replacement.overall)||0,99),developmentRate:clamp(Number(replacement.developmentRate)||1,.7,1.3)};
    }
    careerReady(replacement);replacement.proDebutSeason=nextSeason;replacement.retirementReplacementFor=player.id;players.push(replacement);
   }else{
    if(player.contractYears===0){if(club.id===state.userTeamId){const previousSalary=Math.max(0,Number(player.salary)||0);player.salary=Math.round((Number(player.salary)||80000)*(player.age>=33?1.01:1.05));player.contractYears=2;const history=clubFinanceReady(club).contractHistory;history.push({season:state.season,type:"automatic",playerId:player.id,playerName:player.name,previousSalary,newSalary:player.salary,previousYears:0,years:2,overall:Number(player.overall)||0,potential:Number(player.potential)||Number(player.overall)||0,performanceScore:null});clubFinanceReady(club).contractHistory=history.slice(-50);}else{const renewal=aiRenewContract(club,player,state.season,state);if(renewal.declined){player.status="free-agent";player.freeAgent=true;player.contractYears=0;state.freeAgents.push(player);return;}}}
    player.status="active";
    const managerDevelopment=managerDevelopmentBonus(club.currentManager),trainingLevel=clubFinanceReady(club).trainingLevel||1;
    developPlayer(player,nextSeason,trainingLevel,managerDevelopment);
    players.push(player);
   }
  });
  club.players=players;ensureJerseyNumbers(club);
  const manager=managerReady(club,state.season);
  if(manager.appointedSeason<nextSeason)manager.age++;
  if(manager.age>=manager.retirementAge){
   manager.status="retired";manager.clubId=club.id;manager.clubName=club.name;manager.departedSeason=state.season;manager.departureReason="retiro por edad";
   state.managerArchive.push({...manager,career:{...manager.career},objective:{...manager.objective}});
   club.managerSequence=(Number(club.managerSequence)||1)+1;
   club.currentManager=selectManagerCandidate(club,nextSeason,club.managerSequence);
   managerRetirements.push(club.name+" anuncia el retiro de su manager "+manager.name+".");
  }
  const nextTarget=managerTargetRank(club);club.currentManager.objective={targetRank:nextTarget,competition:"group",season:nextSeason};club.boardExpectation={season:nextSeason,targetRank:nextTarget};
  club.wins=0;club.losses=0;club.runsFor=0;club.runsAgainst=0;club.headToHead={};
  Object.assign(club,management(players));
 });
 state.retiredPlayers=state.retiredPlayers||[];
 state.retiredPlayers.push(...retired);
 state.freeAgents=Array.isArray(state.freeAgents)?state.freeAgents:[];
 state.freeAgents.forEach(prospect=>{if(prospect.bornAs==="academy"){prospect.age=(Number(prospect.age)||18)+1;const owner=state.teams.find(t=>t.id===prospect.academyTeamId);developPlayer(prospect,nextSeason,owner?.finance?.trainingLevel||6);}else if(prospect.status==="free-agent"){prospect.age=(Number(prospect.age)||18)+1;developPlayer(prospect,nextSeason,4);}});
 state.teams.forEach((academyClub,clubIndex)=>{
  const finance=clubFinanceReady(academyClub),academyLevel=finance.academyLevel||1,templates=PM_ROSTERS.build(academyClub,9000+nextSeason*31+clubIndex*101),count=PM_FACILITY_CONFIG.prospectCount(academyLevel),eliteChance=PM_FACILITY_CONFIG.academyEliteChance(academyLevel);
  for(let index=0;index<count;index++){
   const template=templates[(index*5+clubIndex)%templates.length],prospect={...template,id:"academy-"+nextSeason+"-"+academyClub.id+"-"+(index+1),age:18+Math.floor(window.PM_RANDOM.next()*6),bornAs:"academy",status:"academy",academyTeamId:academyClub.id,academySeason:nextSeason,careerStats:emptyCareerStats(),seasonHistory:[],retirementAge:36+Math.floor(window.PM_RANDOM.next()*4)};
   const keys=Object.keys(prospect.attributes),targetOverall=40+Math.floor(window.PM_RANDOM.next()*26),offsets=[-2,-1,1,2],rotation=index%keys.length;
   prospect.attributes=Object.fromEntries(keys.map((key,keyIndex)=>[key,clamp(targetOverall+offsets[(keyIndex+rotation)%keys.length],0,65)]));
   prospect.overall=Math.round(Object.values(prospect.attributes).reduce((sum,value)=>sum+value,0)/keys.length);
   const activeElite=state.teams.flatMap(t=>t.players||[]).concat(state.freeAgents).filter(p=>p.age>=18&&p.age<=23&&p.potential>=90).length,roll=window.PM_RANDOM.next(),mean=PM_FACILITY_CONFIG.academyMean(academyLevel);
   let generatedPotential;if(roll<eliteChance&&activeElite<3)generatedPotential=90+Math.floor(window.PM_RANDOM.next()*10);else generatedPotential=Math.round(mean+(window.PM_RANDOM.next()+window.PM_RANDOM.next()-1)*14);
   prospect.potential=clamp(Math.max(prospect.overall,generatedPotential),prospect.overall,99);prospect.workEthic=.8+window.PM_RANDOM.next()*.4;prospect.developmentRate=.9+window.PM_RANDOM.next()*.2;
   careerReady(prospect);state.freeAgents.push(prospect);
  }
 });
 state.academyArchive=Array.isArray(state.academyArchive)?state.academyArchive:[];
 const academyGroups=new Map();
 state.freeAgents.forEach(prospect=>{if(prospect.bornAs!=="academy"||prospect.freeAgent===true)return;const key=prospect.academyTeamId||"unassigned";if(!academyGroups.has(key))academyGroups.set(key,[]);academyGroups.get(key).push(prospect);});
 const retainedAcademyIds=new Set(),releasedProspects=[];
 for(const [academyTeamId,prospects] of academyGroups){
  const eligible=prospects.filter(prospect=>(Number(prospect.age)||18)<26).sort((a,b)=>(Number(b.potential)||0)-(Number(a.potential)||0)||(Number(b.overall)||0)-(Number(a.overall)||0)||(Number(a.age)||18)-(Number(b.age)||18));
  eligible.slice(0,12).forEach(prospect=>retainedAcademyIds.add(prospect.id));
  prospects.filter(prospect=>!retainedAcademyIds.has(prospect.id)).forEach(prospect=>{
   const age=Number(prospect.age)||18;
   state.academyArchive.push({playerId:prospect.id,name:prospect.name,academyTeamId,age,overall:Number(prospect.overall)||0,potential:Number(prospect.potential)||0,releasedSeason:nextSeason,reason:age>=26?"age-limit":"academy-pool-cap"});
   if(age<=32&&state.freeAgents.filter(item=>item.bornAs!=="academy").length+releasedProspects.length<100){
    const freeAgent={...prospect,bornAs:"free-agent",status:"free-agent",freeAgent:true,academyOriginTeamId:academyTeamId,contractYears:0};
    delete freeAgent.academyTeamId;
    freeAgent.salary=Math.round(18000+(Number(freeAgent.overall)||30)*1250+(freeAgent.role==="pitcher"?4000:0));
    releasedProspects.push(freeAgent);
   }
  });
 }
 const retainedAcademy=state.freeAgents.filter(prospect=>prospect.bornAs==="academy"&&retainedAcademyIds.has(prospect.id)),openFreeAgents=state.freeAgents.filter(prospect=>prospect.bornAs!=="academy").concat(releasedProspects).slice(-100);state.freeAgents=[...retainedAcademy,...openFreeAgents];
 state.academyArchive=state.academyArchive.slice(-200);
 const aiSignings=aiPlayerMarket(state,rankByClub);
 // La IA reajusta su estilo al talento disponible cada pretemporada.
 state.teams.filter(club=>club.id!==state.userTeamId).forEach(club=>setTeamStrategy(club,aiChooseTeamStrategy(club)));
 state.season=nextSeason;state.schedule=schedule(state.teams,nextSeason);state.round=0;state.roundPrepared=false;state.played={};state.gameSession=null;state.roundSessions=[];state.postseason=null;state.midseasonBreak=null;state.legacySeasonLength=null;
 state.lastArchivedSeason=nextSeason-1;
 const promoted=state.teams.reduce((total,team)=>total+(team.players||[]).filter(player=>player.promotedFromAcademy).length,0);
 addNews(state,"Comienza la temporada "+nextSeason+". "+retired.length+" jugador(es) se retiraron; "+promoted+" prospecto(s) de la academia ascendieron al primer equipo.",{season:nextSeason,round:null});
 for(let i=managerRetirements.length-1;i>=0;i--)addNews(state,managerRetirements[i],{season:nextSeason,round:null});
 if(aiSignings.length)addNews(state,"Mercado de temporada: "+aiSignings.map(x=>x.type==="free-agent"?x.club+" incorporó como agente libre a "+x.player+" (salario anual "+formatCordobas(x.salary)+")":x.club+" fichó a "+x.player+" ("+formatCordobas(x.price)+")").join("; ")+".",{season:nextSeason,round:null});
 return state;
}
function findPlayer(state,playerId){
 for(const club of state.teams||[]){const player=club.players?.find(p=>p.id===playerId);if(player)return {player,team:club,active:true};}
 const player=(state.retiredPlayers||[]).find(p=>p.id===playerId);
 return player?{player,team:{id:player.lastTeamId,name:player.lastTeamName},active:false}:null;
}
function playerSeasonStats(state,playerId){
 const totals={};
 (state.teams||[]).forEach(club=>{const line=club.playerStats?.[playerId];if(!line)return;Object.entries(line).forEach(([key,value])=>totals[key]=(Number(totals[key])||0)+(Number(value)||0));});
 return totals;
}
function playerCombinedSeasonStats(state,playerId){
 const totals=playerSeasonStats(state,playerId),player=(state.teams||[]).flatMap(club=>club.players||[]).find(item=>item.id===playerId);
 // Los guardados nuevos ya integran playoffs en playerStats; los antiguos conservan el split.
 if(!player?.postseasonStatsIntegrated)Object.entries(player?.postseasonStats||{}).forEach(([key,value])=>totals[key]=(Number(totals[key])||0)+(Number(value)||0));
 return totals;
}
function playerSeasonTeamGames(state,playerId,player=null){
 const current=player||(state.teams||[]).flatMap(club=>club.players||[]).find(item=>item.id===playerId),tracked=current?.seasonTeamGames||{},games={};
 (state.teams||[]).forEach(club=>{
  if(Object.prototype.hasOwnProperty.call(tracked,club.id)){const count=Math.max(0,Number(tracked[club.id])||0);if(count>0)games[club.id]=count;return;}
  const line=club.playerStats?.[playerId];
  if(line&&Object.values(line).some(value=>Number(value)>0)){const count=Math.max(0,(Number(club.wins)||0)+(Number(club.losses)||0));if(count>0)games[club.id]=count;}
 });
 return games;
}
function stat(team,id,key,amount=1){
 const s=team.playerStats?.[id];if(s)s[key]=(Number(s[key])||0)+amount;
}
function snapshotPlayerStats(clubs){
 const snapshot={};
 (clubs||[]).forEach(club=>{
  snapshot[club.id]={};
  (club.players||[]).forEach(player=>{snapshot[club.id][player.id]={...(club.playerStats?.[player.id]||{})};});
 });
 return snapshot;
}
function recordRecentPlayerGameStats(clubs,snapshot,season){
 if(!snapshot||typeof snapshot!=="object")return;
 (clubs||[]).forEach(club=>(club.players||[]).forEach(player=>{
  const before=snapshot[club.id]?.[player.id]||{},after=club.playerStats?.[player.id]||{},stats={};
  Object.entries(after).forEach(([key,value])=>{
   const delta=(Number(value)||0)-(Number(before[key])||0);
   if(Number.isFinite(delta)&&delta>0)stats[key]=delta;
  });
  if(!Object.values(stats).some(value=>value>0))return;
  const history=Array.isArray(player.recentFormGames)?player.recentFormGames:[];
  const currentSeason=Number(season)||0;
  const recent=history.filter(game=>Number(game?.season)===currentSeason).slice(-4);
  recent.push({season:currentSeason,stats});
  player.recentFormGames=recent.slice(-5);
 }));
}
function aiPlayerRecentForm(player){
 const games=(Array.isArray(player?.recentFormGames)?player.recentFormGames:[]).slice(-5);
 if(!games.length)return {available:false,score:50,games:0,volume:0};
 const total=key=>games.reduce((sum,game)=>sum+Math.max(0,Number(game?.stats?.[key])||0),0);
 let raw=50,volume=0;
 if(player.role==="pitcher"){
  const outs=total("IPouts"),earnedRuns=total("ER"),strikeouts=total("SO_pitch");
  if(outs<=0)return {available:false,score:50,games:games.length,volume:0};
  const era=earnedRuns*27/outs, k9=strikeouts*27/outs;
  raw=50+(4.2-era)*6+(k9-7)*.65;
  volume=Math.min(1,games.length/3)*Math.min(1,outs/18);
 }else{
  const atBats=total("AB"),plateAppearances=total("PA"),hits=total("H"),homeRuns=total("HR"),walks=total("BB");
  if(atBats<=0||plateAppearances<=0)return {available:false,score:50,games:games.length,volume:0};
  const average=hits/atBats,homeRunRate=homeRuns/plateAppearances,walkRate=walks/plateAppearances;
  raw=50+(average-.250)*150+(homeRunRate-.035)*140+(walkRate-.08)*60;
  volume=Math.min(1,games.length/3)*Math.min(1,plateAppearances/18);
 }
 const score=clamp(50+(raw-50)*volume,0,100);
 return {available:volume>=.2,score:Math.round(score),games:games.length,volume:Number(volume.toFixed(2))};
}
function selectCpuStartingPitcher(team,postseason=false){
 const rotation=Array.isArray(team?.rotation)?team.rotation:[],startIndex=rotation.length?((Number(team.nextStarter)||0)%rotation.length):0;
 const recentLoad=player=>{
  const games=team.recentPitcherUsage?.[player.id]?.games||[],recent=games.slice(0,3);
  const pitches=recent.reduce((sum,game)=>sum+Math.max(0,Number(game.pitches)||0),0),appearances=recent.reduce((sum,game)=>sum+Math.max(0,Number(game.appearances)||0),0),fatigue=clamp(Number(player.pitchingFatigue)||0,0,100);
  return {fatigue,pitches,appearances,score:fatigue*.55+pitches*.28+appearances*7};
 };
 const candidates=rotation.map((id,index)=>({player:team.players?.find(player=>player.id===id),index})).filter(item=>item.player?.role==="pitcher"&&item.player.position==="SP"&&playerAvailable(item.player)).map(item=>({...item,load:recentLoad(item.player)}));
 const current=candidates.find(item=>item.index===startIndex),threshold=postseason?{fatigue:58,pitches:65,appearances:3,score:48}:{fatigue:70,pitches:80,appearances:4,score:62};
 let reason=null,selected=current;
 if(!current&&rotation.length)reason="el abridor previsto no está disponible";
 else if(current&&(current.load.fatigue>=threshold.fatigue||current.load.pitches>=threshold.pitches||current.load.appearances>=threshold.appearances||current.load.score>=threshold.score)){
  reason=current.load.fatigue>=threshold.fatigue?"fatiga alta":current.load.pitches>=threshold.pitches?"uso reciente excesivo":current.load.appearances>=threshold.appearances?"demasiadas apariciones recientes":"carga acumulada";
 }
 if(reason){
  const alternatives=candidates.filter(item=>item.index!==startIndex).sort((a,b)=>a.load.score-b.load.score||a.index-b.index);
  if(alternatives.length)selected=alternatives[0];
  else if(!current)selected=candidates.slice().sort((a,b)=>a.load.score-b.load.score||a.index-b.index)[0]||null;
 }
 if(!selected){
  const fallback=(team.players||[]).find(player=>player?.role==="pitcher"&&player.position==="SP"&&playerAvailable(player))
   ||(team.players||[]).find(player=>player?.role==="pitcher"&&playerAvailable(player));
  return {pitcher:fallback||null,rotationIndex:rotationIndexForPitcher(team,fallback?.id),skipped:!!reason,skippedPitcherId:rotation[startIndex]||null,skippedPitcherName:team.players?.find(player=>player.id===rotation[startIndex])?.name||null,reason};
 }
 return {pitcher:selected.player,rotationIndex:selected.index,skipped:!!reason&&selected.index!==startIndex,skippedPitcherId:reason?rotation[startIndex]||null:null,skippedPitcherName:reason?team.players?.find(player=>player.id===rotation[startIndex])?.name||null:null,reason:reason&&selected.index!==startIndex?reason:null,load:selected.load};
}
function selectStartingPitcher(team,userTeamId=null,postseason=false){
 if(team?.id!==userTeamId)return selectCpuStartingPitcher(team,postseason);
 const rotation=Array.isArray(team.rotation)?team.rotation:[],index=rotation.length?((Number(team.nextStarter)||0)%rotation.length):0,preferred=rotation[index];
 const pitcher=team.players?.find(player=>player.id===preferred&&playerAvailable(player))
  ||team.players?.find(player=>player.role==="pitcher"&&player.position==="SP"&&playerAvailable(player))
  ||team.players?.find(player=>player.role==="pitcher"&&playerAvailable(player))||null;
 return {pitcher,rotationIndex:rotationIndexForPitcher(team,pitcher?.id),skipped:false,reason:null};
}
function activePitcher(team,userTeamId=null,postseason=false){
 return selectStartingPitcher(team,userTeamId,postseason).pitcher;
}
 function rotationIndexForPitcher(team,pitcherId){return Array.isArray(team.rotation)?team.rotation.indexOf(pitcherId):-1;}
 function advanceStarterRotation(team,pitchingState){
  const rotation=team.rotation||[];if(!rotation.length)return;
  const actualIndex=pitchingState?.[team.id]?.rotationIndex;
  const current=Number.isInteger(actualIndex)&&actualIndex>=0?actualIndex:((team.nextStarter||0)%rotation.length);
  team.nextStarter=(current+1)%rotation.length;
 }
function managerBullpenFatigueThreshold(manager){const skill=clamp(Number(manager?.skills?.bullpenManagement)||60,1,100);return clamp(70+(60-skill)*.22,64,76);}
function managerDevelopmentBonus(manager){return Math.max(0,clamp((Number(manager?.skills?.playerDevelopment)||60)-60,0,40)*.0002);}
function bullpenDecisionProfile(pitcher,manager,inning,lead,runnersOnBase=0,context={}){
 const a=pitcher?.attributes||{},skill=clamp(Number(manager?.skills?.bullpenManagement)||60,1,100),overall=clamp(Number(pitcher?.overall)||60,0,100);
 const quality=overall*.4+clamp(Number(a.control)||60,0,100)*.2+clamp(Number(a.velocity)||60,0,100)*.2+clamp(Number(a.movement)||60,0,100)*.2;
 const fatigue=clamp(Number(pitcher?.pitchingFatigue)||0,0,100),recentPitches=Math.max(0,Number(context.recentPitches)||0),recentAppearances=Math.max(0,Number(context.recentAppearances)||0);
 const margin=Number(lead)||0,runners=Math.max(0,Number(runnersOnBase)||0),frame=Math.max(1,Number(inning)||1),save=margin>0&&frame>=8&&(margin<=3||runners+2>=margin),closeGame=Math.abs(margin)<=3;
 const leverage=clamp((frame-5)*.65+(closeGame?2.5:0)+Math.min(3,runners)*.8+(save?2:0),0,9),extremeLeverage=save&&frame>=9&&(margin<=1||runners>=2);
 const rawRecentPenalty=Math.min(34,recentPitches*(.095+(100-skill)*.00065)+recentAppearances*8),recentPenalty=extremeLeverage?rawRecentPenalty*.55:rawRecentPenalty;
 const postseasonRestPenalty=context.postseason&&!context.eliminationGame&&recentAppearances>0?(pitcher?.position==="CP"?7:pitcher?.position==="RP"?3:0)+(recentPitches>=25?3:0):0,fatiguePenalty=fatigue*(.2+(100-skill)*.0015);
 const closerBonus=pitcher?.position==="CP"&&save?(recentAppearances>0&&!extremeLeverage?0:12):0,setupBonus=pitcher?.position==="RP"&&frame>=7&&frame<=8&&closeGame?8+leverage*.45:0;
 const longReliefBonus=context.longRelief?((Number(a.stamina)||60)-60)*.18+(pitcher?.position==="SP"?5:0):0,leverageBonus=leverage*1.15,matchupBonus=clamp(Number(context.matchupBonus)||0,-5,5),roleFit=pitcher?.position==="CP"?(save&&recentAppearances>0&&!extremeLeverage?-3:save?0:-8):0;
 return {score:quality-fatiguePenalty-recentPenalty-postseasonRestPenalty+closerBonus+setupBonus+longReliefBonus+leverageBonus+matchupBonus+roleFit,quality,fatiguePenalty,recentPenalty,postseasonRestPenalty,closerBonus,setupBonus,longReliefBonus,leverageBonus,matchupBonus,extremeLeverage,leverage,save};
}
function bestAvailableReliever(team,used=[],position="RP",context={}){
 const ids=Array.isArray(team.bullpen)?team.bullpen:[];
 return ids.map((id,index)=>({player:team.players.find(p=>p.id===id),index}))
  .filter(x=>x.player?.role==="pitcher"&&(position==="ANY"||x.player.position===position)&&!used.includes(x.player.id)&&playerAvailable(x.player))
  .filter(x=>!(position==="CP"&&Number(context.lead)<=-3))
  .sort((a,b)=>{
   const profile=p=>{
    const history=team.recentPitcherUsage?.[p.id]?.games||[],recentPitches=history.reduce((sum,item)=>sum+(Number(item.pitches)||0),0),recentAppearances=history.reduce((sum,item)=>sum+(Number(item.appearances)||0),0);
    const matchup=context.opposingBatter?platoonHandAdvantage(context.opposingBatter,p)*3.5:0;
    return bullpenDecisionProfile(p,team.currentManager,context.inning,context.lead,context.runnersOnBase,{...context,recentPitches:recentPitches+(Number(context.pitchesByPitcher?.[p.id])||0),recentAppearances,matchupBonus:context.matchupBonusByPitcher?.[p.id]??matchup});
   };
   const score=p=>profile(p).score;
   return score(b.player)-score(a.player)||(Number(a.player.pitchingFatigue)||0)-(Number(b.player.pitchingFatigue)||0)||a.index-b.index;
  })[0]?.player||null;
}

function selectPitcher(team,inning,lead,pitchingState,runnersOnBase=0,matchup={}){
 const ps=pitchingState[team.id]||(pitchingState[team.id]={pitcherId:activePitcher(team,pitchingState.userTeamId,!!pitchingState.postseason)?.id,pitches:0,used:[],saveCandidate:null,pitchesByPitcher:{}});
 let current=team.players.find(p=>p.id===ps.pitcherId);
 if(!current||!playerAvailable(current)){const replacement=team.players.find(p=>p.role==="pitcher"&&playerAvailable(p)&&!ps.used.includes(p.id))||team.players.find(p=>p.role==="position"&&playerAvailable(p)&&!ps.used.includes(p.id));if(replacement){ps.pitcherId=replacement.id;ps.pitches=0;ps.used.push(replacement.id);current=replacement;}else current=null;}
 const starter=current?.position==="SP",postseason=!!pitchingState.postseason,eliminationGame=!!pitchingState.eliminationGame,frame=Math.max(1,Number(inning)||1),margin=Number(lead)||0,runners=Math.max(0,Number(runnersOnBase)||0);
 const fatigueThreshold=managerBullpenFatigueThreshold(team.currentManager)-(postseason?5:0),closeGame=Math.abs(margin)<=3,saveSituation=margin>0&&frame>=8&&margin<=3,saveEligible=isSaveSituationAtEntry(margin,runners);
 const postseasonEarlyExit=postseason&&starter&&frame>=(eliminationGame?5:6)&&(Math.abs(margin)<=4||ps.pitches>=70);
 const bullpenContext={inning:frame,lead:margin,runnersOnBase:runners,pitchesByPitcher:ps.pitchesByPitcher,longRelief:starter&&frame<=5&&margin<=-2,opposingBatter:matchup.batter||null,postseason,eliminationGame};
 const arms=(team.bullpen||[]).map(id=>team.players.find(p=>p.id===id)).filter(p=>p?.role==="pitcher"&&playerAvailable(p)&&!ps.used.includes(p.id));
 const bestArm=arms.length?bestAvailableReliever(team,ps.used,"ANY",bullpenContext):null;
 const bestCloser=bestAvailableReliever(team,ps.used,"CP",bullpenContext);
 const bestSetup=arms.filter(p=>p.position==="RP").sort((a,b)=>bullpenDecisionProfile(b,team.currentManager,frame,margin,runners,bullpenContext).score-bullpenDecisionProfile(a,team.currentManager,frame,margin,runners,bullpenContext).score)[0]||null;
 const currentFatigue=Number(current?.pitchingFatigue)||0,currentQuality=(Number(current?.overall)||50)*.4+(Number(current?.attributes?.control)||60)*.2+(Number(current?.attributes?.velocity)||60)*.2+(Number(current?.attributes?.movement)||60)*.2,bullpenQuality=arms.length?arms.reduce((sum,p)=>sum+(Number(p.overall)||50),0)/arms.length:0;
 const starterInTrouble=starter&&runners>=2&&frame>=6&&ps.pitches>=55,starterAtLimit=starter&&(ps.pitches>=85&&frame>=6||ps.pitches>=105||frame>=8&&ps.pitches>=75||frame>=7&&closeGame),bullpenClearlyBetter=arms.length>=2&&bullpenQuality>=currentQuality+7;
 let next=null,reason=null;
 if(!ps.manual){
  if(saveSituation&&current?.position!=="CP"&&bestCloser){next=bestCloser;reason="situación de salvamento";}else if(frame>=9&&saveEligible&&current?.position!=="CP"&&bestSetup&&(starter||currentFatigue>=78||ps.pitches>=45)){next=bestSetup;reason="relevista de preparación para proteger la ventaja";}
  if(!next&&starter&&(currentFatigue>=fatigueThreshold||postseasonEarlyExit||starterInTrouble||starterAtLimit||(frame>=7&&closeGame&&bullpenClearlyBetter&&ps.pitches>=60))){next=bestSetup||bestAvailableReliever(team,ps.used,"RP",bullpenContext)||bestArm;reason=starterInTrouble?"amenaza en bases y alta presión":currentFatigue>=fatigueThreshold?"fatiga del abridor":postseasonEarlyExit?"gestión de postemporada":starterAtLimit?"límite de trabajo":"ventaja del bullpen en juego cerrado";}
  if(!next&&current?.position==="RP"&&frame>=8&&ps.pitches>=30&&(currentFatigue>=78||saveSituation&&bestCloser||frame>=9&&closeGame&&ps.pitches>=42)){next=saveSituation?(bestCloser||bestSetup):bestSetup;if(next===current)next=null;reason=saveSituation?"uso del cerrador":"relevo de alta presión";}
 }
 const emergencyArmIsFresh=ps.emergencyArmId===current?.id&&ps.pitches<85&&currentFatigue<fatigueThreshold,currentIsEmergency=ps.emergencyArmId===current?.id;
 const needsEmergencyArm=!ps.manual&&!next&&!emergencyArmIsFresh&&current?.role==="pitcher"&&(starter&&(currentFatigue>=fatigueThreshold||postseasonEarlyExit||starterAtLimit||starterInTrouble)||current.position==="RP"&&frame>=8&&ps.pitches>=30||currentIsEmergency&&(frame>=7||ps.pitches>=85||currentFatigue>=fatigueThreshold));
 if(needsEmergencyArm){const eligible=p=>p.role==="pitcher"&&p.id!==current.id&&!ps.used.includes(p.id)&&!(Number(ps.pitchesByPitcher?.[p.id])>0)&&playerAvailable(p);next=team.players.find(p=>eligible(p)&&p.position==="SP")||team.players.find(p=>eligible(p)&&p.position==="CP");if(next){ps.emergencyArmId=next.id;reason="bullpen agotado";}}
 if(next&&next.id!==ps.pitcherId){if(ps.saveCandidate===ps.pitcherId)ps.saveCandidate=null;ps.pitcherId=next.id;ps.pitches=0;ps.used.push(next.id);ps.lastDecision={pitcherId:next.id,pitcherName:next.name,inning:frame,role:next.position,reason:reason||"gestión de matchup y leverage"};if(next.role==="pitcher"&&next.position!=="SP"&&saveEligible)ps.saveCandidate=next.id;}
 return team.players.find(p=>p.id===ps.pitcherId&&playerAvailable(p))||current||activePitcher(team,pitchingState.userTeamId,!!pitchingState.postseason);
}
function batterAt(team){
 const lineup=team.lineup?.length?team.lineup:team.players.filter(p=>p.role==="position").slice(0,9).map(p=>p.id);
 if(!lineup.length)return null;
 const start=((team.battingCursor||0)%lineup.length+lineup.length)%lineup.length;
 for(let offset=0;offset<lineup.length;offset++){
  const slot=(start+offset)%lineup.length,player=team.players.find(p=>p.id===lineup[slot]);
  if(player&&playerAvailable(player)){team.battingCursor=(slot+1)%lineup.length;return player;}
 }
 const bench=(team.bench||[]).map(id=>team.players.find(p=>p.id===id)).find(p=>p?.role==="position"&&playerAvailable(p));
 if(!bench)return team.players.find(p=>p.role==="position"&&playerAvailable(p))||null;
 // Emergency replacement occupies the unavailable batting slot so it is not
 // selected repeatedly as an untracked bench fallback on every plate appearance.
 lineup[start]=bench.id;
 team.lineup=lineup;
 team.bench=(team.bench||[]).filter(id=>id!==bench.id);
 team.battingCursor=(start+1)%lineup.length;
 return bench;
}
function updatePitchingDecisionOnRun(offenseId,defenseId,homeTeamId,pitchingState,decisionState,responsiblePitcherId=null){
 const previousLead=decisionState.homeRuns-decisionState.awayRuns;
 if(offenseId===homeTeamId)decisionState.homeRuns++;else decisionState.awayRuns++;
 const currentLead=decisionState.homeRuns-decisionState.awayRuns;
 const leaderId=currentLead>0?homeTeamId:currentLead<0?(homeTeamId===offenseId?defenseId:offenseId):null;
 if(!leaderId){
  decisionState.leadTeamId=null;decisionState.winningPitcherId=null;decisionState.losingPitcherId=null;
  if(pitchingState?.[defenseId])pitchingState[defenseId].saveCandidate=null;
 }else if(leaderId===offenseId&&(previousLead===0||Math.sign(previousLead)!==Math.sign(currentLead))){
  decisionState.leadTeamId=leaderId;
  decisionState.winningPitcherId=pitchingState?.[leaderId]?.pitcherId||null;
  decisionState.losingPitcherId=responsiblePitcherId||pitchingState?.[defenseId]?.pitcherId||null;
  if(pitchingState?.[defenseId])pitchingState[defenseId].saveCandidate=null;
 }
 return decisionState;
}
function strategyProfile(strategy,manager){
 const profiles={aggressive:{stealAttempt:.07,stealSuccess:.02,doubleAdvance:.68,buntChance:.04},balanced:{stealAttempt:.035,stealSuccess:0,doubleAdvance:.55,buntChance:.12},conservative:{stealAttempt:.012,stealSuccess:-.015,doubleAdvance:.4,buntChance:.2}};
 const profile={...(profiles[strategy]||profiles.balanced)},skill=clamp(Number(manager?.skills?.offensiveStrategy)||60,1,100),difference=skill-60;
 profile.stealSuccess+=difference*.00045;profile.doubleAdvance=clamp(profile.doubleAdvance+difference*.0012,0,1);profile.buntChance=clamp(profile.buntChance+difference*.00045,0,1);
 Object.defineProperty(profile,"aggressionMultiplier",{value:clamp(1+difference*.006,.75,1.25),enumerable:false});return profile;
}
function stealDecisionProfile(tactics,inning,outs,offenseRuns,defenseRuns,speed,catcherDefense=60,targetBase=2){
 const margin=Number(offenseRuns||0)-Number(defenseRuns||0),late=Number(inning)>=7;let urgency=0;
 if(late){if(margin<0)urgency=margin>=-2?.025:margin>=-4?.018:.008;else if(margin===0)urgency=.018;else urgency=margin<=3?-.01:-.02;}
 const stealingThird=Number(targetBase)===3,highLeverage=late&&margin<=0&&Number(outs)<2;
 const thirdBaseAttemptPenalty=stealingThird?(highLeverage?.02:.04):0,thirdBaseSuccessPenalty=stealingThird?(highLeverage?.03:.08):0;
 const speedBonus=clamp((Number(speed||60)-72)*.001,0,.012),attemptChance=clamp(((Number(tactics?.stealAttempt)||0)+urgency)*(Number(tactics?.aggressionMultiplier)||1)+speedBonus-(outs>=2?.01:0)-thirdBaseAttemptPenalty,0,.18);
 const catcherPenalty=(clamp(Number(catcherDefense)||60,0,100)-60)*.002,successChance=clamp(.68+(Number(speed||60)-72)*.006+(Number(tactics?.stealSuccess)||0)-catcherPenalty-thirdBaseSuccessPenalty,.55,.95);
 return {attemptChance,successChance,urgency,catcherPenalty,thirdBaseAttemptPenalty,thirdBaseSuccessPenalty};
}
function buntDecisionProfile(tactics,inning,outs,offenseRuns,defenseRuns,bases,batter){
 const occupied=Array.isArray(bases)?bases:[],runners=occupied.filter(Boolean).length,hasFirst=!!occupied[0],hasSecond=!!occupied[1],hasThird=!!occupied[2],margin=Number(offenseRuns||0)-Number(defenseRuns||0),late=Number(inning)>=7;
 let chance=Number(tactics?.buntChance)||0;if(outs>=2||runners===0)return {chance:0,eligible:false,urgency:0,reason:outs>=2?"two-outs":"empty-bases"};
 if(hasFirst)chance+=.025;if(hasSecond)chance+=.035;if(hasFirst&&hasSecond)chance+=.015;if(hasThird)chance+=.01;
 let urgency=0;if(late&&margin<=0){urgency=margin<0?(margin>=-2?.045:.025):.02;chance+=urgency;}else if(late&&margin>=3){urgency=-.035;chance+=urgency;}else if(late&&margin===2){urgency=-.02;chance+=urgency;}
 const a=batter?.attributes||{},power=clamp(Number(a.power)||60,0,100),contact=clamp(Number(a.contact)||60,0,100);
 chance+=(60-power)*.0005+(contact-60)*.00025;chance=clamp(chance*(Number(tactics?.aggressionMultiplier)||1),0,.42);
 return {chance,eligible:chance>0,urgency,reason:hasSecond?"runner-in-scoring-position":hasFirst?"runner-on-first":"runner-on-third"};
}

function pinchHitDecisionProfile(current,candidate,pitcher,context={}){
 const attrs=p=>p?.attributes||{},quality=p=>{const a=attrs(p);return clamp((Number(a.contact)||60)*.38+(Number(a.power)||60)*.38+(Number(a.speed)||60)*.1+(Number(p?.overall)||60)*.14,0,100);};
 const inning=Math.max(1,Number(context.inning)||1),outs=clamp(Number(context.outs)||0,0,2),bases=Array.isArray(context.bases)?context.bases:[],margin=(Number(context.offenseRuns)||0)-(Number(context.defenseRuns)||0),late=inning>=7;
 const qualityUpgrade=quality(candidate)-quality(current),platoonUpgrade=(platoonHandAdvantage(candidate,pitcher)-platoonHandAdvantage(current,pitcher))*4.5,runnersOn=bases.filter(Boolean).length,scoringPosition=!!(bases[1]||bases[2]),risp=scoringPosition&&runnersOn>0;
 const leverage=(inning>=8?2.4:inning>=7?1.8:inning>=6?.8:-2)+(late?(margin<=0?3.2:margin<=2?1.8:margin>=5?-2:0):0)+(risp?2.6:runnersOn?1:0)+(outs===2?.8:0)+(context.postseason?2:0)+(context.eliminationGame?1.5:0);
 const position=String(context.fieldingPosition||"DH").toUpperCase(),expected=["LF","CF","RF"].includes(position)?"OF":position;
 const defense=p=>position==="DH"?0:(Number(attrs(p).defense)||60)-(p?.position&&p.position!==expected?15:0);
 const premium=["C","SS","CF"].includes(position),defensiveCost=clamp(defense(current)-defense(candidate),0,25)*.12*(premium&&inning<7&&Math.abs(margin)<=4?1.65:1);
 const managerBonus=(clamp(Number(context.manager?.skills?.offensiveStrategy)||60,1,100)-60)*.03,score=qualityUpgrade*.62+platoonUpgrade+leverage+managerBonus-defensiveCost;
 const threshold=(inning>=8?2.5:inning>=7?3.5:inning>=6?6.5:11)-(context.postseason?2:0)-(context.eliminationGame?1:0);
 const shouldUse=score>=threshold&&(qualityUpgrade>=-5||platoonUpgrade>=4.5)&&(inning>=6||qualityUpgrade>=10||platoonUpgrade>=7);
 const reason=platoonUpgrade>=5?"ventaja de mano":qualityUpgrade>=8?"mejora ofensiva":late&&(risp||margin<=0)?"situación de alta presión":"ventaja situacional";
 return {score,threshold,shouldUse,qualityUpgrade,platoonUpgrade,leverage,defensiveCost,managerBonus,reason,runnersInScoringPosition:risp};
}
function maybeUseCpuPinchHitter(offense,pitcher,context={}){
 if(!offense||!pitcher||!context.pinchHitState||offense.id===context.userTeamId)return null;
 const lineup=Array.isArray(offense.lineup)?offense.lineup:[];
 if(!lineup.length)return null;
 const slot=((Number(offense.battingCursor)||0)%lineup.length+lineup.length)%lineup.length;
 const slotKey=offense.id+":"+slot;
 const usedSlots=Array.isArray(context.pinchHitState.pinchHitSlots)?context.pinchHitState.pinchHitSlots:(context.pinchHitState.pinchHitSlots=[]);
 if(usedSlots.includes(slotKey))return null;
 const outgoingId=lineup[slot],outgoing=offense.players.find(player=>player.id===outgoingId);
 if(!outgoing||outgoing.role!=="position"||!playerAvailable(outgoing))return null;
 const fieldingPosition=Object.entries(offense.fielding||{}).find(([,id])=>id===outgoingId)?.[0]||"DH";
 const compatibleForPosition=player=>fieldingPosition==="DH"||(["LF","CF","RF"].includes(fieldingPosition)?player.position==="OF":player.position===fieldingPosition);
 const candidates=availableGameBench(offense).map(id=>offense.players.find(player=>player.id===id)).filter(player=>player&&player.role==="position"&&player.id!==outgoingId&&playerAvailable(player)&&compatibleForPosition(player));
 if(!candidates.length)return null;
 const profiles=candidates.map(incoming=>({incoming,profile:pinchHitDecisionProfile(outgoing,incoming,pitcher,{...context,manager:offense.currentManager,fieldingPosition})}))
  .sort((a,b)=>b.profile.score-a.profile.score||String(a.incoming.id).localeCompare(String(b.incoming.id)));
 const selected=profiles[0];
 if(!selected?.profile.shouldUse)return null;
 const incoming=selected.incoming;
 lineup[slot]=incoming.id;
 if(fieldingPosition!=="DH")offense.fielding[fieldingPosition]=incoming.id;
 offense.bench=(offense.bench||[]).filter(id=>id!==incoming.id);
 offense.removedPlayers=Array.isArray(offense.removedPlayers)?offense.removedPlayers:[];
 if(!offense.removedPlayers.includes(outgoingId))offense.removedPlayers.push(outgoingId);
 usedSlots.push(slotKey);
 const change={teamId:offense.id,slot:slot+1,position:fieldingPosition,incomingId:incoming.id,incomingName:incoming.name,outgoingId,outgoingName:outgoing.name,inning:Number(context.inning)||1,half:context.half||null,reason:selected.profile.reason,score:selected.profile.score};
 const log=context.pinchHitState.pinchHitLog||(context.pinchHitState.pinchHitLog=[]);
 log.push(change);
 recordGamecastDecision(context.pinchHitState,{type:"pinch-hitter",teamId:offense.id,playerId:incoming.id,outgoingId:outgoing.id,inning:change.inning,half:change.half,reason:change.reason,message:"La CPU utiliza a "+incoming.name+" como bateador emergente: "+change.reason+"."});
 return change;
}
function setTeamStrategy(team,strategy){
 if(!team||!["aggressive","balanced","conservative"].includes(strategy))throw new Error("Estrategia inválida");
 team.strategy=strategy;return team.strategy;
}
function aiChooseTeamStrategy(team,state=null){
 const players=(Array.isArray(team?.lineup)?team.lineup:[]).map(id=>team.players?.find(p=>p.id===id)).filter(p=>p?.role==="position"),hitters=players.length>=5?players:(team?.players||[]).filter(p=>p.role==="position");
 if(!hitters.length)return "balanced";
 const avg=key=>hitters.reduce((sum,p)=>sum+clamp(Number(p.attributes?.[key])||60,0,100),0)/hitters.length,speed=avg("speed"),power=avg("power"),contact=avg("contact"),skill=clamp(Number(team.currentManager?.skills?.offensiveStrategy)||60,1,100);
 const aggression=(speed-60)*.72+(contact-60)*.12+(skill-60)*.16,smallBall=(contact-60)*.4+(60-power)*.42+(skill-60)*.16;
 let choice=speed>=67&&aggression>=3?"aggressive":smallBall>=4?"conservative":aggression>=5?"aggressive":"balanced";
 if(state?.teams?.length){const peers=standings(state,team.group),rank=peers.findIndex(item=>item.id===team.id)+1,total=peers.length,record=peers.find(item=>item.id===team.id)||team,played=(Number(record.wins)||0)+(Number(record.losses)||0),window=aiClubWindowProfile(team,state,rank>0?rank-1:null).window;
  const behind=rank>1?Math.max(0,((Number(peers[0]?.wins)||0)-(Number(record.wins)||0)+((Number(record.losses)||0)-(Number(peers[0]?.losses)||0)))/2):0;
  if(window==="rebuild"&&rank>=Math.max(5,total-2))choice=power<contact+8?"conservative":"balanced";
  else if(rank<=4&&played>=16&&behind<=5&&power>=contact-5&&speed>=60)choice="aggressive";
  else if(rank>=7&&played>=24&&behind>=8&&window!=="contend")choice="balanced";
 }
 return choice;
}
function platoonHandAdvantage(batter,pitcher){
 const bats=String(batter?.bats||"").toUpperCase(),throws=String(pitcher?.throws||"").toUpperCase();
 if(bats==="A"||bats==="S")return .5;
 if(bats==="D"&&throws==="Z"||bats==="Z"&&throws==="D")return 1;
 if(bats==="D"&&throws==="D"||bats==="Z"&&throws==="Z")return -1;
 return 0;
}
function calculateOutcomeProbabilities(offense,defense,pitcher,batter){
 const bs=batter?.attributes||{},ps=pitcher?.attributes||{},platoonAdjustment=platoonHandAdvantage(batter,pitcher)*3.5;
 const contact=clamp((Number(bs.contact)||60)+platoonAdjustment,0,100),power=clamp((Number(bs.power)||60)+platoonAdjustment*.5,0,100);
 const fatigue=clamp(Number(pitcher?.pitchingFatigue)||0,0,100),ratio=fatigue/100;
 const control=clamp((ps.control||60)-ratio*12,0,100),velocity=clamp((ps.velocity||60)-ratio*8,0,100),movement=clamp((ps.movement||60)-ratio*10,0,100);
 const walk=clamp(.075+(65-control)*.0007,.035,.12),strike=clamp(.19+(velocity-65)*.001+(movement-65)*.0007-(contact-65)*.0008,.12,.31);
 const homer=clamp(.025+(power-65)*.0012-(movement-65)*.00025,.012,.065),triple=clamp(.012+((bs.speed||60)-65)*.00035,.004,.03),double=clamp(.065+(power-65)*.00065,.035,.11),single=clamp(.17+(contact-65)*.001,.12,.23);
 const fieldingSlots=Object.entries(defense.fielding||{}).map(([position,id])=>{const player=defense.players.find(p=>p.id===id);if(!player)return null;const expected=["LF","CF","RF"].includes(position)?"OF":position;return {player,penalty:player.position!==expected?15:0};}).filter(Boolean),fielders=fieldingSlots.map(item=>item.player),activeDefenders=[...fielders,pitcher].filter(Boolean);
 const defenseQuality=activeDefenders.length?activeDefenders.reduce((n,p)=>n+(p.attributes?.defense||60)-(fieldingSlots.find(item=>item.player===p)?.penalty||0),0)/activeDefenders.length:60;
 const mismatchCount=fieldingSlots.filter(item=>item.penalty>0).length,errorChance=clamp(.012+(65-defenseQuality)*.00035+mismatchCount*.003,.004,.05),edge=clamp((offense.strength-defense.strength)*.0004,-.012,.012);
 return {walk,strike,homer,triple,double,single,errorChance,edge,singleEnd:walk+strike+homer+triple+double+single+edge,fielders,activeDefenders};
}
function shouldCpuIntentionalWalk(offense,batter,inning,outs,bases,defenseLead,userTeamId){
 if(!offense||!batter||offense.id===userTeamId||Number(inning)<7||Number(outs)>1||Number(defenseLead)<=0||Number(defenseLead)>3)return false;
 if(!Array.isArray(bases)||bases[0]||(!bases[1]&&!bases[2]))return false;
 const power=clamp(Number(batter.attributes?.power)||0,0,100),overall=Number(batter.overall)||0;if(power<82||overall<76)return false;
 const lineup=Array.isArray(offense.lineup)?offense.lineup:[],slot=lineup.indexOf(batter.id);if(slot<0||lineup.length<2)return false;
 const onDeck=offense.players.find(player=>player.id===lineup[(slot+1)%lineup.length]);if(!onDeck||onDeck.role!=="position"||!playerAvailable(onDeck))return false;
 const threat=player=>{const a=player.attributes||{};return (Number(a.power)||60)*.42+(Number(a.contact)||60)*.2+(Number(a.discipline)||Number(a.walk)||60)*.08+(Number(player.overall)||60)*.3;};
 return threat(batter)-threat(onDeck)>=7.5&&power>=(Number(onDeck.attributes?.power)||60)+6;
}

function halfInning(offense,defense,inning,half,walkOffAllowed,target){
 const tactics=strategyProfile(target.strategy||offense.strategy,offense.currentManager);
 let outs=target.halfState?.outs||0,runs=0,earnedRuns=0;const bases=target.halfState?[...target.halfState.bases]:[null,null,null],unearnedRunners=new Set(target.halfState?.unearnedRunners||[]);let earnedOuts=Number.isInteger(target.halfState?.earnedOuts)?target.halfState.earnedOuts:outs,unearnedAllRuns=!!target.halfState?.unearnedAllRuns;const pitchingForDefense=target.pitchingState?.[defense.id],runnerPitcherIds=pitchingForDefense?(pitchingForDefense.runnerPitcherIds||(pitchingForDefense.runnerPitcherIds={})):{},pitcherRunCredits=[];let battersProcessed=0,walkOff=false,currentOutcome=null,appealEvent=null,playEvent=null,scoredRunnerIds=[],outEvents=[],fieldingEvents=[],runnerPathEvents=[],tagUpEvents=[],defensiveActionEvents=[],scoringEvents=[],playSequence=0;
 const lead=defense.id===target.homeTeamId?target.homeRuns-target.awayRuns:target.awayRuns-target.homeRuns;
 if(target.postseason&&inning>=7&&lead>=0&&lead<=1){tactics.stealAttempt=clamp((Number(tactics.stealAttempt)||0)+.012,0,.18);tactics.aggressionMultiplier=clamp((Number(tactics.aggressionMultiplier)||1)*1.04,.75,1.3);}
 const forced=target.forcedPitcherId?defense.players.find(p=>p.id===target.forcedPitcherId&&playerAvailable(p)):null;
 const nextSlot=((Number(offense.battingCursor)||0)%Math.max(1,(offense.lineup||[]).length)+(offense.lineup||[]).length)%Math.max(1,(offense.lineup||[]).length),nextBatter=offense.players.find(p=>p.id===offense.lineup?.[nextSlot]);
 const pitcher=forced||selectPitcher(defense,inning,lead,target.pitchingState,(target.halfState?.bases||[]).filter(Boolean).length,{batter:nextBatter});
 const pitcherId=pitcher?.id;
 const gamePitching=target.pitchingState?(target.pitchingState[defense.id].gamePitching||(target.pitchingState[defense.id].gamePitching={})):{};
 const pitcherLine=id=>{if(!id)return null;return gamePitching[id]||(gamePitching[id]={HA:0,ER:0,UER:0,BB:0,K:0,IPouts:0,inheritedRunsAllowed:0});};
 if(pitcherId&&target.track&&!target.appeared.has(pitcherId)){target.appeared.add(pitcherId);stat(defense,pitcherId,"G");if(pitcher?.position==="SP")stat(defense,pitcherId,"GS");}
 const tracePath=(runner,fromBase,basesTouched,scored)=>{if(runner?.id){const event=buildRunnerPathEvent(runner.id,fromBase,basesTouched,scored);if(event){event.sequence=++playSequence;runnerPathEvents.push(event);}}};
 const score=(runner,batter,rbi=true,earned=true)=>{
  if(walkOff)return false;
  runs++;
  if(runner?.id){scoredRunnerIds.push(runner.id);scoringEvents.push({runnerId:runner.id,sequence:++playSequence});}
  const responsiblePitcherId=runner?.id?(runnerPitcherIds[runner.id]||pitcherId):pitcherId;
  if(target.decisionState)updatePitchingDecisionOnRun(offense.id,defense.id,target.homeTeamId,target.pitchingState,target.decisionState,responsiblePitcherId);
  if(target.track&&runner)stat(offense,runner.id,"R");
  if(target.track&&batter&&rbi)stat(offense,batter.id,"RBI");
  const isEarned=earned&&!unearnedAllRuns&&!unearnedRunners.has(runner?.id);
  if(isEarned)earnedRuns++;
  if(target.track&&responsiblePitcherId)stat(defense,responsiblePitcherId,isEarned?"ER":"UER");
  if(responsiblePitcherId){let credit=pitcherRunCredits.find(item=>item.pitcherId===responsiblePitcherId);if(!credit){credit={pitcherId:responsiblePitcherId,ER:0,UER:0};pitcherRunCredits.push(credit);}credit[isEarned?"ER":"UER"]++;const line=pitcherLine(responsiblePitcherId);if(line)line[isEarned?"ER":"UER"]++;}
  if(pitcherId&&responsiblePitcherId&&responsiblePitcherId!==pitcherId){let activeCredit=pitcherRunCredits.find(item=>item.pitcherId===pitcherId);if(!activeCredit){activeCredit={pitcherId,ER:0,UER:0,inheritedRunsAllowed:0};pitcherRunCredits.push(activeCredit);}activeCredit.inheritedRunsAllowed++;const line=pitcherLine(pitcherId);if(line)line.inheritedRunsAllowed++;}
  if(runner?.id){delete runnerPitcherIds[runner.id];unearnedRunners.delete(runner.id);}
  if(walkOffAllowed&&half==="B"&&target.homeRuns+runs>target.awayRuns&&(currentOutcome!=="HR"||runner?.id===batter?.id))walkOff=true;
  return true;
 };
 const recordOut=(isStrikeout=false,detail=null)=>{
  outs++;earnedOuts++;if(earnedOuts>=3)unearnedAllRuns=true;if(detail?.runner?.id){delete runnerPitcherIds[detail.runner.id];unearnedRunners.delete(detail.runner.id);}if(target.pitchingState?.[defense.id]&&pitcherId){const ps=target.pitchingState[defense.id];ps.outsByPitcher=ps.outsByPitcher||{};ps.outsByPitcher[pitcherId]=(ps.outsByPitcher[pitcherId]||0)+1;}if(target.track&&pitcherId)stat(defense,pitcherId,"IPouts");const line=pitcherLine(pitcherId);if(line)line.IPouts++;
  if(isStrikeout&&target.track&&pitcherId)stat(defense,pitcherId,"SO_pitch");
  if(detail){
   outEvents.push({runnerId:detail.runner?.id||null,cause:detail.cause||"batter_out",isBatter:!detail.runner,outNumber:outs,pitcherId:pitcherId||null});
   if(target.track){
    const position=detail.position||(detail.cause==="strikeout"||detail.cause==="caught_stealing"||detail.cause==="out_at_home"?"C":detail.cause==="double_play"?"1B":null);
    const fielderId=detail.fielderId||(position?defense.fielding?.[position]:null);
    const firstBaseId=defense.fielding?.["1B"];
    const fallback=firstBaseId||Object.values(defense.fielding||{})[0];
    const groundOut=detail.cause==="batter_out"&&["C","1B","2B","3B","SS","P"].includes(detail.position);
    const credited=groundOut?(firstBaseId||fielderId||fallback):(fielderId||fallback);
    const positionOf=id=>Object.entries(defense.fielding||{}).find(([,value])=>value===id)?.[0]||null;
    if(credited){stat(defense,credited,"PO");fieldingEvents.push({fielderId:credited,position:positionOf(credited),cause:"putout",outNumber:outs});}
    if(groundOut&&fielderId&&fielderId!==credited){stat(defense,fielderId,"A");fieldingEvents.push({fielderId,position:positionOf(fielderId),cause:"assist",outNumber:outs});}
    if(detail.cause==="double_play"){
     const previousPutout=fieldingEvents.find(item=>item.cause==="putout"&&item.outNumber===outs-1);
     const previousAssist=fieldingEvents.find(item=>item.cause==="assist"&&item.outNumber===outs-1);
     const originId=previousAssist?.fielderId||previousPutout?.fielderId;
     const originPosition=previousAssist?.position||previousPutout?.position;
     const pivotPosition=originPosition==="SS"?"2B":originPosition==="2B"?"SS":(defense.fielding?.SS?"SS":"2B");
     const pivotId=defense.fielding?.[pivotPosition];
     if(previousPutout&&pivotId){
      stat(defense,previousPutout.fielderId,"PO",-1);stat(defense,pivotId,"PO");
      previousPutout.fielderId=pivotId;previousPutout.position=pivotPosition;
      if(!previousAssist&&originId&&originId!==pivotId){stat(defense,originId,"A");fieldingEvents.push({fielderId:originId,position:originPosition,cause:"assist",outNumber:outs-1});}
      if(pivotId!==originId){stat(defense,pivotId,"A");fieldingEvents.push({fielderId:pivotId,position:pivotPosition,cause:"assist",outNumber:outs});}
     }else{
      const middle=defense.fielding?.SS||defense.fielding?.["2B"];
      if(middle&&middle!==credited){stat(defense,middle,"A");fieldingEvents.push({fielderId:middle,position:positionOf(middle),cause:"assist",outNumber:outs});}
     }
    }
   }
  }
 };
 while(outs<3&&(!target.stepMode||battersProcessed<1)){
  const stealFrom=bases[1]&&bases[2]===null?1:(bases[0]&&bases[1]===null?0:-1);
  if(stealFrom>=0){
   const runner=bases[stealFrom],speed=runner.attributes?.speed||60;
   const offenseRuns=offense.id===target.homeTeamId?target.homeRuns:target.awayRuns;
   const defenseRuns=defense.id===target.homeTeamId?target.homeRuns:target.awayRuns;
   const catcher=defense.players.find(player=>player.id===defense.fielding?.C);
   const stealDecision=stealDecisionProfile(tactics,inning,outs,offenseRuns,defenseRuns,speed,catcher?.attributes?.defense||60,stealFrom+2);
   if(speed>=72&&window.PM_RANDOM.next()<stealDecision.attemptChance){
    const stealBasesBefore=bases.map(p=>p?.id||null),stealOutsBefore=outs;
    const success=window.PM_RANDOM.next()<stealDecision.successChance;
    if(success){bases[stealFrom]=null;bases[stealFrom+1]=runner;if(target.track)stat(offense,runner.id,"SB");const path=buildRunnerPathEvent(runner.id,stealFrom+1,[stealFrom+2],false);if(path){path.sequence=++playSequence;runnerPathEvents.push(path);}}
    else{bases[stealFrom]=null;recordOut(false,{runner,cause:"caught_stealing"});if(target.track)stat(offense,runner.id,"CS");}
    if(outs>=3){
     const stealBasesAfter=bases.map(p=>p?.id||null);
     playEvent={batterId:null,outcome:success?"SB":"CS",basesBefore:stealBasesBefore,basesAfter:stealBasesAfter,outsBefore:stealOutsBefore,outsAfter:outs,runsScored:0,scoredRunnerIds:[],scoringEvents:scoringEvents.splice(0),runnerPathEvents:runnerPathEvents.splice(0),runnerEvents:[{runnerId:runner.id,fromBase:stealFrom+1,toBase:stealBasesAfter.indexOf(runner.id)<0?null:stealBasesAfter.indexOf(runner.id)+1,scored:false,status:success?"advanced":"removed"}],outEvents:outEvents.splice(0),defensiveActionEvents:defensiveActionEvents.splice(0),sequenceCount:playSequence};
     break;
    }
   }
  }
  if(!target.forcedBatterId&&target.pinchHitState&&offense.id!==target.userTeamId){
   maybeUseCpuPinchHitter(offense,pitcher,{userTeamId:target.userTeamId,inning,half,outs,bases,offenseRuns:offense.id===target.homeTeamId?target.homeRuns:target.awayRuns,defenseRuns:defense.id===target.homeTeamId?target.homeRuns:target.awayRuns,postseason:!!target.postseason,eliminationGame:!!target.eliminationGame,pinchHitState:target.pinchHitState});
  }
  const batter=(target.forcedBatterId&&offense.players.find(player=>player.id===target.forcedBatterId))||batterAt(offense),bs=batter?.attributes||{},ps=pitcher?.attributes||{};battersProcessed++;
  const basesBefore=bases.map(runner=>runner?.id||null),outsBefore=outs,runsBefore=runs;
  if(target.pitchingState?.[defense.id]&&!target.pitchCountRecorded){const pitching=target.pitchingState[defense.id],thrown=3+Math.floor(window.PM_RANDOM.next()*4);pitching.pitches=(pitching.pitches||0)+thrown;pitching.pitchesByPitcher=pitching.pitchesByPitcher||{};pitching.pitchesByPitcher[pitcherId]=(pitching.pitchesByPitcher[pitcherId]||0)+thrown;}
  if(target.track&&batter){stat(offense,batter.id,"PA");if(!target.appeared.has(batter.id)){target.appeared.add(batter.id);stat(offense,batter.id,"G");}}
  const probabilities=calculateOutcomeProbabilities(offense,defense,pitcher,batter);
  const {walk,strike,homer,triple,double,single,errorChance,edge,singleEnd,fielders,activeDefenders}=probabilities;
  const x=window.PM_RANDOM.next();
  let outcome;
  if(x<walk)outcome="BB";
  else if(x<walk+strike)outcome="SO";
  else if(x<walk+strike+homer)outcome="HR";
  else if(x<walk+strike+homer+triple)outcome="3B";
  else if(x<walk+strike+homer+triple+double)outcome="2B";
  else if(x<singleEnd)outcome="1B";
  else if(x<singleEnd+errorChance)outcome="ERR";
  else outcome="OUT";
  if(target.forcedOutcome)outcome=target.forcedOutcome;
  else if(shouldCpuIntentionalWalk(offense,batter,inning,outs,bases,lead,target.userTeamId))outcome="BB";
  currentOutcome=outcome;
  const battedBall=outcome==="OUT"?(target.forcedBattedBall||(window.PM_RANDOM.next()<.45?"fly":"ground")):null;
  const battedBallFlight=createBattedBallFlight(batter,outcome,battedBall);
  if(target.track){
   if(outcome!=="BB")stat(offense,batter.id,"AB");
   if(outcome==="BB")stat(offense,batter.id,"BB");
   if(outcome==="SO")stat(offense,batter.id,"SO");
  }
  if(outcome==="BB"){
   if(target.track&&pitcherId)stat(defense,pitcherId,"BB_allowed");
   if(bases[0]){
    if(bases[1]){
     if(bases[2])score(bases[2],batter);
     bases[2]=bases[1];
    }
    bases[1]=bases[0];
   }
   bases[0]=batter;
   }else if(outcome==="SO"||outcome==="OUT"){
   let flyFielder=null,flyPosition=null,groundFielder=null,groundPosition=null,groundFieldingEvent=null;
   if(outcome==="OUT"&&battedBall==="fly"){
    const outfielders=Object.entries(defense.fielding||{}).filter(([pos,id])=>["LF","CF","RF"].includes(pos)&&fielders.some(f=>f.id===id));
    const candidates=outfielders.length?outfielders:fielders.map(f=>[Object.entries(defense.fielding||{}).find(([,id])=>id===f.id)?.[0]||null,f.id]);
    if(candidates.length){const fielderRoll=target.stepMode?x:window.PM_RANDOM.next();[flyPosition,flyFielder]=candidates[Math.floor(fielderRoll*candidates.length)%candidates.length];}
    if(flyFielder)defensiveActionEvents.push({type:"fly_ball_caught",fielderId:flyFielder,position:flyPosition,sequence:++playSequence});
   }else if(outcome==="OUT"&&battedBall==="ground"){
    const infielders=Object.entries(defense.fielding||{}).filter(([pos,id])=>["C","1B","2B","3B","SS","P"].includes(pos)&&fielders.some(f=>f.id===id));
    const candidates=infielders.length?infielders:fielders.map(f=>[Object.entries(defense.fielding||{}).find(([,id])=>id===f.id)?.[0]||null,f.id]);
    if(candidates.length){const fielderRoll=target.stepMode?x:window.PM_RANDOM.next();[groundPosition,groundFielder]=candidates[Math.floor(fielderRoll*candidates.length)%candidates.length];}
    if(groundFielder){groundFieldingEvent={type:"ground_ball_fielded",fielderId:groundFielder,position:groundPosition,batterId:batter.id,outNumber:outs+1,sequence:++playSequence};defensiveActionEvents.push(groundFieldingEvent);}
   }
   recordOut(outcome==="SO",{cause:outcome==="SO"?"strikeout":battedBall==="fly"?"flyout":"batter_out",fielderId:battedBall==="fly"?flyFielder:groundFielder,position:battedBall==="fly"?flyPosition:groundPosition});
   if(outcome==="OUT"&&battedBall==="fly"&&outs<3&&bases[2]&&window.PM_RANDOM.next()<.22){
    if(outEvents.length)outEvents[outEvents.length-1].cause="sacrifice_fly";
    if(target.track){stat(offense,batter.id,"AB",-1);stat(offense,batter.id,"SF");}
    // Fly de sacrificio: tercera anota; segunda puede avanzar tras el tag-up.
    const [runnerFirst,runnerSecond,runnerThird]=bases;
    bases[0]=runnerFirst;bases[1]=null;bases[2]=null;
    // El corredor de tercera espera a que la pelota sea atrapada y retoca
    // la almohadilla antes de avanzar; no se inventa una apelación aleatoria.
    tagUpEvents.push({runnerId:runnerThird.id,base:3,retouched:true,advancedTo:4});
    score(runnerThird,batter,true);tracePath(runnerThird,3,[4],true);
    if(runnerSecond&&window.PM_RANDOM.next()<.35){bases[2]=runnerSecond;tracePath(runnerSecond,2,[3],false);tagUpEvents.push({runnerId:runnerSecond.id,base:2,retouched:true,advancedTo:3});}
   }else if(outcome==="OUT"&&battedBall==="ground"&&outs<3&&bases.some(Boolean)&&window.PM_RANDOM.next()<buntDecisionProfile(tactics,inning,outs,offense.id===target.homeTeamId?target.homeRuns:target.awayRuns,defense.id===target.homeTeamId?target.homeRuns:target.awayRuns,bases,batter).chance){
    if(outEvents.length)outEvents[outEvents.length-1].cause="sacrifice_bunt";
    if(target.track){stat(offense,batter.id,"AB",-1);stat(offense,batter.id,"SH");}
    // Toque de sacrificio: el bateador es out; los corredores avanzan una base.
    const [runnerFirst,runnerSecond,runnerThird]=bases;
    bases[0]=null;bases[1]=null;bases[2]=null;
    if(runnerThird){score(runnerThird,batter,true);tracePath(runnerThird,3,[4],true);}
    if(runnerSecond){bases[2]=runnerSecond;tracePath(runnerSecond,2,[3],false);}
    if(runnerFirst){bases[1]=runnerFirst;tracePath(runnerFirst,1,[2],false);}
   }else if(outcome==="OUT"&&battedBall==="ground"&&bases[0]&&outs<3&&window.PM_RANDOM.next()<.32){
    // Doble play: se retira al corredor de primera además del bateador.
    const doubledRunner=bases[0];bases[0]=null;
    recordOut(false,{runner:doubledRunner,cause:"double_play"});
    if(groundFieldingEvent)groundFieldingEvent.additionalOut={runnerId:doubledRunner.id,outNumber:outs};
   }
  }else if(outcome==="ERR"){
   const fielder=fielders.length?fielders[Math.floor(window.PM_RANDOM.next()*fielders.length)]:null;
   if(fielder){
    const position=Object.entries(defense.fielding||{}).find(([,id])=>id===fielder.id)?.[0]||null;
    defensiveActionEvents.push({type:"fielding_error",fielderId:fielder.id,position,sequence:++playSequence});
    if(target.track){stat(defense,fielder.id,"E");fieldingEvents.push({fielderId:fielder.id,position,cause:"error"});}
   }
   earnedOuts++;if(earnedOuts>=3)unearnedAllRuns=true;
   if(bases[2])score(bases[2],batter,false,false);
   bases[2]=bases[1];bases[1]=bases[0];bases[0]=batter;
   unearnedRunners.add(batter.id);
  }else{
   if(target.track){stat(offense,batter.id,"H");stat(defense,pitcherId,"HA");}
   if(["1B","2B","3B","HR"].includes(outcome)){const line=pitcherLine(pitcherId);if(line)line.HA++;}
   if(outcome==="BB"){const line=pitcherLine(pitcherId);if(line)line.BB++;}
   if(outcome==="SO"){const line=pitcherLine(pitcherId);if(line)line.K++;}
   if(outcome==="HR"&&target.track){stat(offense,batter.id,"HR");stat(defense,pitcherId,"HR_allowed");}
   if(outcome==="2B"&&target.track)stat(offense,batter.id,"2B");
   if(outcome==="3B"&&target.track)stat(offense,batter.id,"3B");
   if(outcome==="HR"){
    for(let i=2;i>=0;i--){const runner=bases[i];if(runner&&score(runner,batter))tracePath(runner,i+1,Array.from({length:3-i},(_,j)=>i+2+j),true);}
    if(score(batter,batter,true))tracePath(batter,0,[1,2,3,4],true);bases[0]=bases[1]=bases[2]=null;
   }else if(outcome==="3B"){
    for(let i=2;i>=0;i--){const runner=bases[i];if(runner&&score(runner,batter))tracePath(runner,i+1,Array.from({length:3-i},(_,j)=>i+2+j),true);}
    tracePath(batter,0,[1,2,3],false);bases[0]=null;bases[1]=null;bases[2]=batter;
   }else if(outcome==="2B"){
    const runnerFirst=bases[0],runnerSecond=bases[1],runnerThird=bases[2];
    bases[0]=null;bases[1]=null;bases[2]=null;
    if(runnerThird&&score(runnerThird,batter))tracePath(runnerThird,3,[4],true);
    if(runnerSecond&&score(runnerSecond,batter))tracePath(runnerSecond,2,[3,4],true);
    if(runnerFirst){
     if(window.PM_RANDOM.next()<tactics.doubleAdvance){
      if(window.PM_RANDOM.next()<.08)recordOut(false,{runner:runnerFirst,cause:"out_at_home"});
      else if(score(runnerFirst,batter))tracePath(runnerFirst,1,[2,3,4],true);
     }else{bases[2]=runnerFirst;tracePath(runnerFirst,1,[2,3],false);}
    }
    tracePath(batter,0,[1,2],false);bases[1]=batter;
   }else{
    const runnerFirst=bases[0],runnerSecond=bases[1],runnerThird=bases[2];
    bases[0]=null;bases[1]=null;bases[2]=null;
    if(runnerThird&&score(runnerThird,batter))tracePath(runnerThird,3,[4],true);
    if(runnerSecond){if(window.PM_RANDOM.next()<.55){if(score(runnerSecond,batter))tracePath(runnerSecond,2,[3,4],true);}else{bases[2]=runnerSecond;tracePath(runnerSecond,2,[3],false);}}
    if(runnerFirst){bases[1]=runnerFirst;tracePath(runnerFirst,1,[2],false);}
    tracePath(batter,0,[1],false);bases[0]=batter;
   }
  }
  if(batter&&pitcherId&&bases.some(runner=>runner?.id===batter.id))runnerPitcherIds[batter.id]=pitcherId;
  if(outcome!=="BB"&&outcome!=="SO"&&outcome!=="OUT"&&outcome!=="ERR"&&target.track){
   const total=outcome==="HR"?4:outcome==="3B"?3:outcome==="2B"?2:1;
   stat(offense,batter.id,"TB",total);
  }
  if(outcome!=="BB"&&outcome!=="SO"&&outcome!=="OUT"&&target.track&&outcome==="HR")stat(offense,batter.id,"RBI",0);
  if(target.track&&outcome==="BB"&&batter)stat(offense,batter.id,"TB",0);
  const basesAfter=bases.map(runner=>runner?.id||null),scoredIds=scoredRunnerIds.splice(0);
  const runnerIds=[...new Set([...basesBefore,...basesAfter,...scoredIds].filter(Boolean))];
  const runnerEvents=runnerIds.map(runnerId=>{const from=basesBefore.indexOf(runnerId),to=basesAfter.indexOf(runnerId);return {runnerId,fromBase:from<0?null:from+1,toBase:to<0?null:to+1,scored:scoredIds.includes(runnerId),status:scoredIds.includes(runnerId)?"scored":to<0?"removed":from<0?"reached":to>from?"advanced":to<from?"retreated":"held"};});
  playEvent={batterId:batter?.id||null,pitcherId:pitcherId||null,outcome,battedBall:battedBall||null,battedBallFlight,basesBefore,basesAfter,outsBefore,outsAfter:outs,runsScored:runs-runsBefore,earnedRuns,earnedOuts,unearnedAllRuns,pitcherRunCredits,scoredRunnerIds:scoredIds,scoringEvents:scoringEvents.splice(0),runnerEvents,runnerPathEvents:runnerPathEvents.splice(0),tagUpEvents:tagUpEvents.splice(0),outEvents:outEvents.splice(0),fieldingEvents:fieldingEvents.splice(0),defensiveActionEvents:defensiveActionEvents.splice(0),sequenceCount:playSequence};
  // Rare, isolated batter-runner miss: keep physical advancement separate from
  // the recorded base path so the defense can make a legal appeal.
  if(outcome==="1B"&&basesBefore.every(base=>base===null)&&playEvent.runnerPathEvents.length===1&&playEvent.runnerPathEvents[0].runnerId===batter?.id&&(target.forceMissedBaseAppeal||window.PM_RANDOM.next()<.0025)){
   const path=playEvent.runnerPathEvents[0];
   path.basesTouched=path.basesTouched.filter(base=>base!==1);
   path.missedBases=[1];
   if(target.forceMissedBaseAppeal||window.PM_RANDOM.next()<.65){
    const fielderId=defense.fielding?.["1B"],defenders=Object.values(defense.fielding||{}).filter(Boolean);
    const controlSequence=playSequence+1,touchSequence=playSequence+2,appealSequence=playSequence+3;
    const action={type:"touch_missed_base",runnerId:batter.id,ballControl:{fielderId,sequence:controlSequence},baseTouch:{fielderId,base:1,sequence:touchSequence}};
    const validation=validateBaseAppealAction(playEvent,action,defenders,outs);
    if(validation.valid){
     const outsBeforeAppeal=outs;
     bases[0]=null;
     recordOut(false,{cause:"base_appeal",fielderId,position:"1B"});
     if(target.track){stat(offense,batter.id,"H",-1);stat(offense,batter.id,"TB",-1);stat(defense,pitcherId,"HA",-1);}
     const decision=evaluateAppealThirdOut({type:"base_appeal",forceOut:true,sequence:appealSequence},outsBeforeAppeal,playEvent.scoringEvents);
     appealEvent={type:"base_appeal",runnerId:batter.id,base:1,fielderId,sequence:appealSequence,thirdOut:decision.thirdOut,thirdOutType:decision.thirdOutType||null,runsAllowed:decision.runsAllowed};
     playEvent.outcome="OUT";playEvent.battedBall=null;playEvent.basesAfter=bases.map(runner=>runner?.id||null);
     playEvent.outsAfter=outs;playEvent.earnedOuts=earnedOuts;playEvent.unearnedAllRuns=unearnedAllRuns;
     playEvent.runnerEvents=playEvent.runnerEvents.map(item=>item.runnerId===batter.id?{...item,toBase:null,scored:false,status:"removed"}:item);
     playEvent.outEvents.push(...outEvents.splice(0));
     playEvent.fieldingEvents.push(...fieldingEvents.splice(0));
     playEvent.defensiveActionEvents.push(
      {type:"appeal_ball_controlled",fielderId,position:"1B",sequence:controlSequence},
      {type:"appeal_base_touched",fielderId,position:"1B",base:1,runnerId:batter.id,sequence:touchSequence}
     );
     playEvent.sequenceCount=appealSequence;playEvent.appealEvent=appealEvent;
    }
   }
  }
  if(walkOffAllowed&&half==="B"&&target.homeRuns+runs>target.awayRuns){walkOff=true;break;}
 }
 if(target.stepMode)return {runs,outs,bases,unearnedRunners:Array.from(unearnedRunners),battersProcessed,walkOff,appealEvent,playEvent,completed:outs>=3||walkOff};
 return runs;
}
function mostEffectiveReliever(wp,gamePitching,starterId){
 const candidates=(wp.used||[]).filter(id=>id!==starterId&&(Number(wp.outsByPitcher?.[id])||0)>0);
 if(!candidates.length)return null;
 if(!gamePitching)return candidates[0];
 const hasUsefulLine=candidates.some(id=>gamePitching[id]&&Object.keys(gamePitching[id]).length);
 if(!hasUsefulLine)return candidates[0];
 const viable=candidates.filter(id=>{
  const line=gamePitching[id]||{},outs=Number(wp.outsByPitcher?.[id])||0;
  const briefIneffective=outs<=2&&(Number(line.ER)||0)+(Number(line.UER)||0)>=1;
  return !briefIneffective||!candidates.some(other=>other!==id&&(Number(wp.outsByPitcher?.[other])||0)>=3);
 });
 const score=id=>{const line=gamePitching[id]||{};return (Number(wp.outsByPitcher?.[id])||0)-3*(Number(line.ER)||0)-1.5*(Number(line.UER)||0)-.35*(Number(line.HA)||0)-.5*(Number(line.BB)||0)-1.25*(Number(line.inheritedRunsAllowed)||0);};
 return viable.reduce((best,id)=>score(id)>score(best)?id:best,viable[0]);
}
function awardPitchingDecisions(winner,loser,pitchingState,decisionState,track=true,gamePitching=null){
 if(!track)return {win:null,loss:null,save:null};
 const wp=pitchingState[winner.id],lp=pitchingState[loser.id];
 let winId=decisionState?.leadTeamId===winner.id?decisionState.winningPitcherId:wp.pitcherId;
 const lossId=decisionState?.leadTeamId===winner.id?decisionState.losingPitcherId:lp.pitcherId;
 if(!winId)winId=wp.pitcherId;
 const winningPlayer=winner.players.find(p=>p.id===winId);
 if(winningPlayer?.position==="SP"&&(wp.outsByPitcher?.[winId]||0)<15){
  const relief=mostEffectiveReliever(wp,gamePitching,winId);
  if(relief)winId=relief;
 }
 if(winId)stat(winner,winId,"W");
 if(lossId)stat(loser,lossId,"L");
 // A reliever who finishes with at least three innings also qualifies,
 // even when he did not enter in a traditional save situation.
 let saveId=wp.saveCandidate;
 const finalPitcherId=wp.pitcherId;
 if(!saveId&&(wp.outsByPitcher?.[finalPitcherId]||0)>=9)saveId=finalPitcherId;
 // A save belongs only to the pitcher who finished the game, and never to
 // the winning pitcher. This prevents crediting a reliever who was replaced.
 if(saveId!==finalPitcherId||saveId===winId)saveId=null;
 if(saveId)stat(winner,saveId,"SV");
 return {win:winId,loss:lossId,save:saveId||null};
}
function economyReady(state){
 const userClub=state.teams?.find(t=>t.id===state.userTeamId);
 if(!userClub)return state.economy||(state.economy={cash:2500000,stadiumLevel:0,academyLevel:0,trainingLevel:0,capacity:APP_CONFIG.BASE_STADIUM_CAPACITY,ticketPrice:120,lifetimeRevenue:0,lifetimeExpenses:0});
 if(!userClub.finance)userClub.finance=state.economy||freshClubFinance(userClub.stadium);
 const e=clubFinanceReady(userClub);state.economy=userClub.finance;
 if(userClub.stadium){syncStadiumFinance(userClub);}else e.capacity=Math.max(APP_CONFIG.BASE_STADIUM_CAPACITY,Number(e.capacity)||APP_CONFIG.BASE_STADIUM_CAPACITY);
 return e;
}
function facilityUpgradeQuote(state,facility){
 const e=economyReady(state),club=state.teams.find(t=>t.id===state.userTeamId);
 if(!club)throw new Error("Selecciona un club antes de invertir");
 const config={stadium:{level:"stadiumLevel",label:"Estadio"},academy:{level:"academyLevel",label:"Academia"},training:{level:"trainingLevel",label:"Campo de entrenamiento"}}[facility];
 if(!config)throw new Error("Mejora no válida");
 if(facility==="stadium"&&!club.stadium)throw new Error("El club no tiene un estadio asignado");
 const level=facility==="stadium"?Math.max(0,Number(club.stadium.upgradeLevel)||0):Math.max(0,Number(e[config.level])||0);
 const capacity=facility==="stadium"?Math.min(50000,Number(club.stadium.capacity)||Number(club.stadium.baseCapacity)||APP_CONFIG.BASE_STADIUM_CAPACITY):e.capacity;
 const maxed=facility==="stadium"?capacity>=50000:level>=PM_FACILITY_CONFIG.maxLevel;
 const nextLevel=level+1;
 const cost=maxed?0:facility==="stadium"?stadiumUpgradeCost(level):PM_FACILITY_CONFIG[facility==="academy"?"academyCosts":"trainingCosts"][nextLevel];
 const cash=Number(e.cash)||0;
 return {facility,label:config.label,level,nextLevel,cost,cash,available:cash,shortfall:Math.max(0,cost-cash),canAfford:!maxed&&cash>=cost,maxed,capacity};
}
function facilityUpgrade(state,facility){
 const quote=facilityUpgradeQuote(state,facility),e=economyReady(state),club=state.teams.find(t=>t.id===state.userTeamId);
 if(quote.maxed)throw new Error(quote.label+(facility==="stadium"?" ya alcanzó su capacidad máxima de 50,000 espectadores":" ya alcanzó el nivel máximo de 10"));
 if(!quote.canAfford)throw new Error("Fondos insuficientes. Disponible: "+formatCordobas(quote.cash)+". Necesitas: "+formatCordobas(quote.cost)+". Te faltan: "+formatCordobas(quote.shortfall)+".");
 const cost=quote.cost;e.cash-=cost;e.lifetimeExpenses+=cost;
 if(facility==="stadium"){
  const stadium=club.stadium;
  stadium.upgradeLevel=quote.nextLevel;stadium.capacity=Math.min(50000,(Number(stadium.baseCapacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)+stadium.upgradeLevel*1000);stadium.lastUpgradeSeason=state.season;
  state.teams.filter(t=>t.stadiumId===club.stadiumId||t.stadium?.id===stadium.id).forEach(t=>{const f=clubFinanceReady(t);f.stadiumLevel=stadium.upgradeLevel;f.capacity=stadium.capacity;});
  e.stadiumLevel=stadium.upgradeLevel;e.capacity=stadium.capacity;
 }else e[facility==="academy"?"academyLevel":"trainingLevel"]=quote.nextLevel;
 addNews(state,quote.label+" mejorado al nivel "+quote.nextLevel+". Inversión: "+formatCordobas(cost),{teamIds:[club.id],round:null});
 save(state);return {facility,level:quote.nextLevel,cost,cash:e.cash,capacity:e.capacity};
}
function marketListings(state,limit=1000,position="all"){
 const user=state.teams.find(t=>t.id===state.userTeamId);if(!user)return [];
 const listings=[];
 const rosteredIds=new Set(state.teams.flatMap(club=>(club.players||[]).map(player=>player.id))),listedFreeAgentIds=new Set();
 (state.freeAgents||[]).filter(p=>{if((p.bornAs==="academy"&&p.freeAgent!==true&&p.status!=="free-agent"&&p.academyTeamId!==user.id)||rosteredIds.has(p.id)||listedFreeAgentIds.has(p.id))return false;listedFreeAgentIds.add(p.id);return true;}).forEach(p=>{const price=Math.round(((Number(p.overall)||50)*18000+(Number(p.potential)||p.overall)*7000+Math.max(0,27-(Number(p.age)||25))*12000)*Math.max(.65,1-(Number(p.age)||25)*.006));listings.push({playerId:p.id,name:p.name,role:p.role,position:p.position,age:p.age,overall:p.overall,potential:p.potential,teamId:null,teamName:"Agente libre",price,source:"academy"});});
 state.teams.filter(t=>t.id!==user.id).forEach(club=>{
  const reserve=club.players.filter(player=>!(club.lineup||[]).includes(player.id)&&!(club.rotation||[]).includes(player.id)).map(player=>player.id);
  [...new Set(reserve)].forEach(id=>{const p=club.players.find(x=>x.id===id);if(!p)return;
   const terms=aiPlayerSaleTerms(club,p);if(terms.protected)return;
   listings.push({playerId:p.id,name:p.name,role:p.role,position:p.position,age:p.age,overall:p.overall,potential:p.potential,teamId:club.id,teamName:club.name,price:terms.askingPrice});
  });
 });
 return listings.filter(item=>!position||position==="all"||item.position===position).sort((a,b)=>b.overall-a.overall||b.potential-a.potential||a.price-b.price).slice(0,limit);
}
function scoutPlayer(state,playerId){
 const club=state.teams.find(team=>team.id===state.userTeamId);
 if(!club)throw new Error("Selecciona un club antes de solicitar scouting");
 club.scoutingReports=Array.isArray(club.scoutingReports)?club.scoutingReports:[];
 if(club.players.some(player=>player.id===playerId))throw new Error("No necesitas explorar a un jugador de tu propia plantilla");
 const existing=club.scoutingReports.find(report=>report.playerId===playerId&&report.season===state.season);
 if(existing)return {...existing,alreadyScouted:true,cost:0};
 const freeAgent=(state.freeAgents||[]).find(player=>player.id===playerId),found=findPlayer(state,playerId);
 const player=freeAgent||found?.player;
 if(!player||(!freeAgent&&(!found||!found.active)))throw new Error("No se encontró un jugador disponible para explorar");
 if(found?.active&&found.team.id===club.id)throw new Error("No necesitas explorar a un jugador de tu propia plantilla");
 const finance=clubFinanceReady(club),overall=clamp(Number(player.overall)||50,0,100),potential=clamp(Number(player.potential)||overall,overall,100);
 const cost=25000+Math.round(overall*250);
 if(finance.cash<cost)throw new Error("Fondos insuficientes para scouting. Disponible: "+formatCordobas(finance.cash)+". Necesitas: "+formatCordobas(cost)+".");
 const managerSkill=Number(club.currentManager?.skills?.playerDevelopment)||60,quality=clamp(45+managerSkill*.35+(Number(finance.academyLevel)||0)*2,50,90);
 const error=Math.max(6,Math.round(24-quality*.18)),potentialLow=clamp(Math.max(overall,potential-error),overall,100),potentialHigh=clamp(potential+error,potentialLow,100),confidence=clamp(100-error*3,35,85);
 const labels={velocity:"Velocidad de lanzamiento",control:"Control",movement:"Movimiento",stamina:"Resistencia",contact:"Contacto",power:"Poder",speed:"Velocidad",defense:"Defensa"};
 const attributes=Object.entries(player.attributes||{}).map(([key,value])=>({key,label:labels[key]||key,value:clamp(Number(value)||0,0,100)})).sort((a,b)=>b.value-a.value);
 const strengths=attributes.slice(0,2),weaknesses=attributes.slice(-2).reverse();
 const samePosition=club.players.filter(item=>item.position===player.position).length;
 const depth=samePosition,fit=depth<=2?"Alta":depth<=4?"Media":"Baja";
 const sourceTeamName=freeAgent?"Agente libre":found?.team?.name||"Rival";
 const report={playerId:player.id,playerName:player.name,sourceTeamName,role:player.role,position:player.position,age:player.age,overall,potentialLow,potentialHigh,confidence,quality,strengths,weaknesses,fit,cost,season:state.season,round:state.round};
 club.scoutingReports.push(report);club.scoutingReports=club.scoutingReports.slice(-30);
 finance.cash-=cost;finance.lifetimeExpenses+=cost;
 if(state.postseason){
  if(!finance.currentPostseason||finance.currentPostseason.season!==state.season)finance.currentPostseason={season:state.season,revenue:0,gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,scouting:0,profit:0,games:0,homeGames:0,awayGames:0};
  finance.currentPostseason.scouting=(Number(finance.currentPostseason.scouting)||0)+cost;
  finance.currentPostseason.profit=(Number(finance.currentPostseason.profit)||0)-cost;
 }else{
  if(!finance.currentSeason||finance.currentSeason.season!==state.season)finance.currentSeason={season:state.season,revenue:0,gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,scouting:0,profit:0,homeGames:0,awayGames:0};
  finance.currentSeason.scouting=(Number(finance.currentSeason.scouting)||0)+cost;
  finance.currentSeason.profit=(Number(finance.currentSeason.profit)||0)-cost;
 }
 addNews(state,"Informe de scouting: "+player.name+" · POT estimado "+potentialLow+"–"+potentialHigh+" · Confianza "+confidence+"%.",{category:"scouting",teamIds:[club.id],playerIds:[player.id],round:null});
 save(state);return report;
}
function buyPlayer(state,playerId,outgoingPlayerId=null){
 const e=economyReady(state),listing=marketListings(state,1000).find(x=>x.playerId===playerId);
 if(!listing)throw new Error("Ese jugador ya no está disponible en el mercado");
 if(e.cash<listing.price)throw new Error("Fondos insuficientes. El traspaso cuesta "+formatCordobas(listing.price)+".");
 const buyer=state.teams.find(t=>t.id===state.userTeamId),seller=listing.teamId?state.teams.find(t=>t.id===listing.teamId):null;
 const incoming=seller?seller.players.find(p=>p.id===playerId):(state.freeAgents||[]).find(p=>p.id===playerId);
 if(incoming?.bornAs==="academy"&&!Number.isInteger(incoming.proDebutSeason))incoming.proDebutSeason=state.season;
 const reserveIds=listing.role==="position"?buyer.bench:buyer.bullpen;
 const reserveMatch=(reserveIds||[]).map(id=>buyer.players.find(p=>p.id===id)).filter(p=>p&&p.role===listing.role&&p.position===listing.position).sort((a,b)=>a.overall-b.overall)[0];
 const outgoingMatch=outgoingPlayerId?buyer.players.find(p=>p.id===outgoingPlayerId&&p.role===listing.role&&p.position===listing.position):(reserveMatch||buyer.players.filter(p=>p.role===listing.role&&p.position===listing.position).sort((a,b)=>a.overall-b.overall)[0]);
 const outgoingId=outgoingMatch?.id;
 if(!outgoingId)throw new Error("Elige un jugador de la misma posición para completar el fichaje");
 const outgoing=buyer.players.find(p=>p.id===outgoingId),buyerIndex=buyer.players.findIndex(p=>p.id===outgoingId);
 buyer.players[buyerIndex]=incoming;
 const buyerStats={...buyer.playerStats};buyerStats[playerId]=buyerStats[playerId]||{};
 if(seller){
  const sellerIndex=seller.players.findIndex(p=>p.id===playerId),sellerStats={...seller.playerStats};seller.players[sellerIndex]=outgoing;sellerStats[outgoingId]=sellerStats[outgoingId]||{};
  ["lineup","bench","rotation","bullpen"].forEach(key=>{seller[key]=(seller[key]||[]).map(id=>id===playerId?outgoingId:id);});Object.keys(seller.fielding||{}).forEach(pos=>{if(seller.fielding[pos]===playerId)seller.fielding[pos]=outgoingId;});seller.playerStats=sellerStats;
 }else{
  state.freeAgents=(state.freeAgents||[]).filter(p=>p.id!==playerId);state.freeAgents.push(outgoing);
 }
 ["lineup","bench","rotation","bullpen"].forEach(key=>{buyer[key]=(buyer[key]||[]).map(id=>id===outgoingId?playerId:id);});Object.keys(buyer.fielding||{}).forEach(pos=>{if(buyer.fielding[pos]===outgoingId)buyer.fielding[pos]=playerId;});buyer.playerStats=buyerStats;
 ensureJerseyNumbers(buyer);if(seller)ensureJerseyNumbers(seller);
 e.cash-=listing.price;e.lifetimeExpenses+=listing.price;
 const from=seller?seller.name:"la academia / agencia libre";
 e.transferHistory=Array.isArray(e.transferHistory)?e.transferHistory:[];
 e.transferHistory.push({season:state.season,type:"purchase",playerId:incoming.id,playerName:incoming.name,price:listing.price,fromClubId:seller?.id||null,fromClub:from,outgoingPlayerId:outgoing.id,outgoingPlayerName:outgoing.name});
 e.transferHistory=e.transferHistory.slice(-30);
 if(seller){
  const sellerFinance=clubFinanceReady(seller);
  sellerFinance.cash+=listing.price;sellerFinance.lifetimeRevenue+=listing.price;
  sellerFinance.transferHistory=Array.isArray(sellerFinance.transferHistory)?sellerFinance.transferHistory:[];
  sellerFinance.transferHistory.push({season:state.season,type:"sale",playerId:incoming.id,playerName:incoming.name,price:listing.price,toClubId:buyer.id,toClub:buyer.name,replacementPlayerId:outgoing.id,replacementPlayerName:outgoing.name});
  sellerFinance.transferHistory=sellerFinance.transferHistory.slice(-30);
 }
 addNews(state,"Fichaje: "+incoming.name+" llega desde "+from+" por "+formatCordobas(listing.price)+". "+outgoing.name+" deja el roster.",{teamIds:[buyer.id,...(seller?[seller.id]:[])],playerIds:[incoming.id,outgoing.id],round:null});
 save(state);return {player:incoming.name,from,price:listing.price,replaced:outgoing.name,cash:e.cash};
}
function setTicketPrice(state,price){
 const e=economyReady(state),value=Math.round(Number(price));
 if(!Number.isFinite(value)||value<60||value>250)throw new Error("El precio de entrada debe estar entre C$ 60 y C$ 250");
 e.ticketPrice=value;save(state);return value;
}
function offerContract(state,playerId,annualSalary,years){
 const e=economyReady(state),club=state.teams.find(t=>t.id===state.userTeamId),player=club?.players.find(p=>p.id===playerId);
 if(!player)throw new Error("Jugador no encontrado en tu plantilla");
 const salary=Math.round(Number(annualSalary)),duration=Math.round(Number(years));
 const minimum=Math.round((Number(player.overall)||50)*700),maximum=Math.round((Number(player.overall)||50)*6000+100000);
 if(!Number.isFinite(salary)||salary<minimum||salary>maximum)throw new Error("El salario debe estar entre "+formatCordobas(minimum)+" y "+formatCordobas(maximum)+" por temporada");
 if(!Number.isInteger(duration)||duration<1||duration>5)throw new Error("El contrato debe durar entre 1 y 5 temporadas");
 const previousSalary=Math.max(0,Number(player.salary)||0),previousYears=Math.max(0,Number(player.contractYears)||0);
 player.salary=salary;player.contractYears=duration;
 e.contractHistory.push({season:state.season,type:"manual",playerId:player.id,playerName:player.name,previousSalary,newSalary:salary,previousYears,years:duration,overall:Number(player.overall)||0,potential:Number(player.potential)||Number(player.overall)||0,performanceScore:null});
 e.contractHistory=e.contractHistory.slice(-50);
 addNews(state,"Nuevo contrato: "+player.name+" · "+formatCordobas(salary)+" por temporada durante "+duration+" temporadas.",{teamIds:[club.id],playerIds:[player.id],round:null});
 save(state);return {player:player.name,salary,years:duration};
}
function archivePostseasonFinance(state){
 if(!state?.postseason?.champion)return false;
 state.teams.forEach(club=>{
  const finance=clubFinanceReady(club),current=finance.currentPostseason;
  if(!current||current.season!==state.season)return;
  if(finance.postseasonHistory.some(item=>item.season===state.season)){finance.currentPostseason=null;return;}
  const report={...current};
  finance.postseasonHistory.push(report);finance.postseasonHistory=finance.postseasonHistory.slice(-20);
  const regular=finance.financialHistory.find(item=>item.season===state.season);
  if(regular){
   regular.postseason={...report};
   regular.totalRevenue=(Number(regular.revenue)||0)+report.revenue;
   regular.totalProfit=(Number(regular.profit)||0)+report.profit;
   regular.totalExpenses=regular.totalRevenue-regular.totalProfit;
  }
  finance.currentPostseason=null;
 });
 return true;
}
function applyHomeGameFinance(state,home,away,result){
 let userFinance=null;
 [home,away].forEach(club=>{
  const e=clubFinanceReady(club),isHome=home.id===club.id;
  const attendance=isHome?(Number.isFinite(result.attendance)&&club.id===state.userTeamId?result.attendance:projectedAttendance(home,away,e.ticketPrice,state.season,state.round,state)):0;
  const gate=attendance*e.ticketPrice,merchandise=Math.round(attendance*e.ticketPrice*.08);
  const payroll=Math.round(club.players.reduce((sum,p)=>sum+(Number(p.salary)||((Number(p.overall)||50)*1250+18000)),0)/APP_CONFIG.GAMES_PER_SEASON);
  const stadiumUpkeep=isHome?18000+(Number(club.stadium?.upgradeLevel)||0)*9000:0;
  const facilityUpkeep=Math.round((e.academyLevel*7000+e.trainingLevel*6000)*.9);
  const upkeep=stadiumUpkeep+facilityUpkeep;
  const sponsorship=Math.round((600000+(Number(club.stadium?.upgradeLevel)||0)*150000+e.academyLevel*80000+e.trainingLevel*80000+club.wins*1200)/APP_CONFIG.GAMES_PER_SEASON);
  const revenue=gate+merchandise+sponsorship,net=revenue-payroll-upkeep;
  e.cash+=net;e.lifetimeRevenue+=revenue;e.lifetimeExpenses+=payroll+upkeep;
  const postseason=!!state.postseason;
  if(postseason){
   if(!e.currentPostseason||e.currentPostseason.season!==state.season)e.currentPostseason={season:state.season,revenue:0,gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,profit:0,games:0,homeGames:0,awayGames:0};
   const current=e.currentPostseason;current.revenue+=revenue;current.gate+=gate;current.merchandise+=merchandise;current.sponsorship+=sponsorship;current.payroll+=payroll;current.upkeep+=upkeep;current.profit+=net;current.games++;current[isHome?"homeGames":"awayGames"]++;
   if(isHome&&result){result.attendance=attendance;result.stadium=club.stadium;}
  }else{
   e.currentSeason=e.currentSeason||{season:state.season,revenue:0,gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,profit:0,homeGames:0,awayGames:0,attendanceTotal:0};
   if(e.currentSeason.season!==state.season)e.currentSeason={season:state.season,revenue:0,gate:0,merchandise:0,sponsorship:0,payroll:0,upkeep:0,profit:0,homeGames:0,awayGames:0,attendanceTotal:0};
   const current=e.currentSeason;current.attendanceTotal=(Number(current.attendanceTotal)||0)+(isHome?attendance:0);current.revenue+=revenue;current.gate+=gate;current.merchandise+=merchandise;current.sponsorship+=sponsorship;current.payroll+=payroll;current.upkeep+=upkeep;current.profit+=net;current[isHome?"homeGames":"awayGames"]++;

  }
  if(club.id===state.userTeamId)userFinance={venue:isHome?"local":"visitante",postseason,attendance,gate,merchandise,sponsorship,payroll,upkeep,net,cash:e.cash};
 });
 if(userFinance)result.finance=userFinance;return userFinance;
}

function finalizeRegularSeasonFinance(state){
 if(!state||!Array.isArray(state.teams))return false;
 state.teams.forEach(club=>{
  const finance=clubFinanceReady(club),season=Number(state.season);
  const archived=(finance.financialHistory||[]).filter(item=>Number(item?.season)===season);
  const current=finance.currentSeason&&Number(finance.currentSeason.season)===season?finance.currentSeason:null;
  if(!archived.length&&!current)return;
  const entries=[...archived,...(current?[current]:[])],keys=new Set(entries.flatMap(item=>Object.keys(item||{})));
  const report={season};
  keys.forEach(key=>{if(key==="season")return;const values=entries.map(item=>Number(item?.[key])).filter(Number.isFinite);if(values.length)report[key]=values.reduce((sum,value)=>sum+value,0);});
  finance.financialHistory=(finance.financialHistory||[]).filter(item=>Number(item?.season)!==season);
  finance.financialHistory.push(report);finance.financialHistory.sort((a,b)=>(Number(a.season)||0)-(Number(b.season)||0));finance.financialHistory=finance.financialHistory.slice(-20);
  if(current)finance.currentSeason=null;
 });
 return true;
}
const INJURY_LEVELS={minor:{games:2,label:"Leve"},moderate:{games:6,label:"Moderada"},severe:{games:14,label:"Grave"}};
function playerAvailable(player){return !player?.injury||Number(player.injury.gamesRemaining)<=0;}
function normalizeRosterRoles(team){
 if(!team||!Array.isArray(team.players))return team;
 team.players.forEach(player=>{
  if(!player)return;
  // La posición real es la fuente de verdad. Los guardados antiguos pueden
  // conservar un role válido pero incorrecto y dejar vacías las listas.
  const position=String(player.position||"").trim().toUpperCase();
  if(["SP","RP","CP"].includes(position))player.role="pitcher";
  else if(position)player.role="position";
  else if(!["position","pitcher"].includes(player.role))player.role="position";
 });
 return team;
}
function availableGameBench(teamOrState,teamId){
 const team=teamId?teamOrState?.teams?.find(item=>item.id===teamId):teamOrState;
 if(!team||!Array.isArray(team.players))return [];
 normalizeRosterRoles(team);
 const lineup=new Set(Array.isArray(team.lineup)?team.lineup:[]),removed=new Set(Array.isArray(team.removedPlayers)?team.removedPlayers:[]);
 const ids=team.players.filter(player=>player?.role==="position"&&!lineup.has(player.id)&&!removed.has(player.id)).map(player=>player.id);
 team.bench=ids;
 return ids.filter(id=>playerAvailable(team.players.find(player=>player.id===id)));
}
function availableGameBullpen(team,pitchingState){
 if(!team||!Array.isArray(team.players))return [];
 normalizeRosterRoles(team);
 const ids=team.players.filter(player=>player?.role==="pitcher"&&player.position!=="SP").map(player=>player.id);
 team.bullpen=ids;
 const used=new Set(Array.isArray(pitchingState?.used)?pitchingState.used:[]);
 return ids.filter(id=>id!==pitchingState?.pitcherId&&!used.has(id)&&playerAvailable(team.players.find(player=>player.id===id)));
}
function injurePlayer(team,playerId,severity="minor",reason="game"){
 const player=team?.players?.find(item=>item.id===playerId),profile=INJURY_LEVELS[severity];
 if(!player||!profile)throw new Error("Jugador o gravedad de lesión no válida");
 const previous=player.injury;
 const rank={minor:1,moderate:2,severe:3};
 const selected=previous&&rank[previous.severity]>rank[severity]?previous.severity:severity;
 const duration=Math.max(previous?.gamesRemaining||0,INJURY_LEVELS[selected].games);
 player.injury={severity:selected,label:INJURY_LEVELS[selected].label,gamesRemaining:duration,reason:String(reason||"game"),startedAt:previous?.startedAt||null};
 return {...player.injury,playerId:player.id,playerName:player.name};
}
function defensiveReplacementScore(player,position){
 const attrs=player?.attributes||{},rating=key=>clamp(Number(attrs[key])||0,0,100);
 const defenseWeight=["C","SS","CF"].includes(position)?.62:.54;
 const speedWeight=["LF","CF","RF"].includes(position)?.12:.06;
 const offenseWeight=1-defenseWeight-speedWeight-.18;
 return rating("defense")*defenseWeight+(Number(player?.overall)||0)*.18+rating("contact")*offenseWeight*.65+rating("power")*offenseWeight*.35+rating("speed")*speedWeight;
}
function maybeUseCpuPinchRunner(state,team,inning,lead,halfState,session){
 if(!state||!team||team.id===gamecastManagerTeamId(state)||Number(inning)<7||Math.abs(Number(lead)||0)>3||!halfState||!Array.isArray(halfState.bases)||!session)return null;
 const used=Array.isArray(session.cpuPinchRunnerTeams)?session.cpuPinchRunnerTeams:(session.cpuPinchRunnerTeams=[]);
 if(used.includes(team.id))return null;
 const bases=halfState.bases;
 const runners=bases.map((player,index)=>({player,index})).filter(item=>item.player&&playerAvailable(item.player));
 if(!runners.length)return null;
 const bench=availableGameBench(team).map(id=>team.players.find(player=>player.id===id)).filter(player=>player&&player.role==="position"&&playerAvailable(player));
 if(!bench.length)return null;
 const candidates=[];
 const outs=clamp(Number(halfState.outs)||0,0,2),trailing=Number(lead)<0,tied=Number(lead)===0;
 runners.forEach(({player,index})=>{
  const position=Object.entries(team.fielding||{}).find(([,id])=>id===player.id)?.[0]||null;
  const outgoingSpeed=clamp(Number(player.attributes?.speed)||0,0,100);
  bench.forEach(incoming=>{
   const compatible=!position||(["LF","CF","RF"].includes(position)?incoming.position==="OF":incoming.position===position);
   if(!compatible)return;
   const speed=clamp(Number(incoming.attributes?.speed)||0,0,100);
   const gain=speed-outgoingSpeed;
   const baseValue=index===2?24:index===1?12:0;
   const twoOutValue=outs===2&&index>=1?8:0;
   const comebackValue=(trailing||tied)?4:0;
   const leverageScore=gain+baseValue+twoOutValue+comebackValue;
   if(gain>=15)candidates.push({player,index,incoming,gain,leverageScore});
  });
 });
 candidates.sort((a,b)=>b.leverageScore-a.leverageScore||b.gain-a.gain||(Number(b.incoming.overall)||0)-(Number(a.incoming.overall)||0)||String(a.incoming.id).localeCompare(String(b.incoming.id)));
 const selected=candidates[0];
 if(!selected)return null;
 const {player,index,incoming,gain}=selected;
 const slot=Array.isArray(team.lineup)?team.lineup.indexOf(player.id):-1;
 if(slot<0)return null;
 const position=Object.entries(team.fielding||{}).find(([,id])=>id===player.id)?.[0]||null;
 bases[index]=incoming;
 team.lineup[slot]=incoming.id;
 if(position)team.fielding[position]=incoming.id;
 team.bench=(team.bench||[]).filter(id=>id!==incoming.id);
 team.removedPlayers=Array.isArray(team.removedPlayers)?team.removedPlayers:[];
 if(!team.removedPlayers.includes(player.id))team.removedPlayers.push(player.id);
 used.push(team.id);
 const change={teamId:team.id,inning:Number(inning),lead:Number(lead)||0,base:index+1,position,incomingId:incoming.id,incomingName:incoming.name,outgoingId:player.id,outgoingName:player.name,speedGain:gain,leverageScore:selected.leverageScore,reason:"ventaja de velocidad y valor de anotación en situación cerrada"};
 const log=Array.isArray(session.cpuPinchRunnerLog)?session.cpuPinchRunnerLog:(session.cpuPinchRunnerLog=[]);
 log.push(change);
 recordGamecastDecision(session,{type:"pinch-runner",teamId:team.id,playerId:incoming.id,outgoingId:player.id,inning:Number(inning),half:session.half,reason:change.reason,message:"La CPU envía a "+incoming.name+" como corredor emergente: "+change.reason+"."});
 return change;
}
function maybeUseCpuDefensiveReplacement(state,team,inning,lead,session){
 if(!state||!team||team.id===gamecastManagerTeamId(state)||Number(inning)<8||Number(lead)<=0||Number(lead)>3||!session)return null;
 const changes=Array.isArray(session.cpuDefensiveChanges)?session.cpuDefensiveChanges:(session.cpuDefensiveChanges=[]);
 if(changes.filter(item=>item.teamId===team.id).length>=2)return null;
 ensureFielding(team);
 const used=new Set(changes.filter(item=>item.teamId===team.id).map(item=>item.position));
 const positions=Object.entries(team.fielding||{});
 for(const [position,outgoingId] of positions){
  if(!outgoingId||used.has(position))continue;
  const outgoing=team.players.find(player=>player.id===outgoingId);
  if(!outgoing||outgoing.role!=="position"||!playerAvailable(outgoing))continue;
  const slot=team.lineup?.indexOf(outgoingId)??-1;
  if(slot<0)continue;
  const compatible=player=>player&&player.role==="position"&&player.id!==outgoingId&&playerAvailable(player)
   &&(["LF","CF","RF"].includes(position)?player.position==="OF":player.position===position);
  const replacement=availableGameBench(team).map(id=>team.players.find(player=>player.id===id)).filter(compatible)
   .sort((a,b)=>defensiveReplacementScore(b,position)-defensiveReplacementScore(a,position)||(Number(b.overall)||0)-(Number(a.overall)||0)||String(a.id).localeCompare(String(b.id)))[0];
  if(!replacement||defensiveReplacementScore(replacement,position)-defensiveReplacementScore(outgoing,position)<4)continue;
  team.fielding[position]=replacement.id;
  team.lineup[slot]=replacement.id;
  team.removedPlayers=Array.isArray(team.removedPlayers)?team.removedPlayers:[];
  if(!team.removedPlayers.includes(outgoingId))team.removedPlayers.push(outgoingId);
  team.bench=(team.bench||[]).filter(id=>id!==replacement.id);
  const change={teamId:team.id,position,outgoingId,outgoingName:outgoing.name,incomingId:replacement.id,incomingName:replacement.name,inning:Number(inning),lead:Number(lead),reason:"mejora defensiva para proteger la ventaja"};
  changes.push(change);
  recordGamecastDecision(session,{type:"defensive-replacement",teamId:team.id,playerId:replacement.id,outgoingId:outgoing.id,inning:Number(inning),half:session.half,reason:change.reason,message:"La CPU refuerza "+position+" con "+replacement.name+": "+change.reason+"."});
  return change;
 }
 return null;
}
function maybeInjureDuringPlay(state,session,offense,defense,event,roll=window.PM_RANDOM.next(),severityRoll=window.PM_RANDOM.next()){
 const play=event?.playEvent;if(!play)return null;
 let candidate=null,reason="",chance=0;
 const collision=(play.outEvents||[]).find(item=>item.runnerId&&["caught_stealing","out_at_home"].includes(item.cause));
 if(collision){candidate=offense.players.find(p=>p.id===collision.runnerId);reason="colisión en las bases";chance=.002;}
 if(!candidate&&play.batterId&&["1B","2B","3B"].includes(play.outcome)){
  candidate=offense.players.find(p=>p.id===play.batterId);reason="molestia al correr las bases";chance=.0005;
 }
 if(!candidate){
  const error=(play.fieldingEvents||[]).find(item=>item.fielderId&&item.cause==="error");
  if(error){candidate=defense.players.find(p=>p.id===error.fielderId);reason="lesión durante una jugada defensiva";chance=.0005;}
 }
 if(!candidate){
  const pitcherId=play.pitcherId||session.pendingAtBat?.pitcherId||session.pitchingState?.[defense.id]?.pitcherId;
  const pitcher=defense.players.find(p=>p.id===pitcherId);
  if(pitcher&&Number(pitcher.pitchingFatigue)>=95){candidate=pitcher;reason="sobrecarga física del lanzador";chance=.0005;}
 }
 if(!candidate||!playerAvailable(candidate)||roll>=chance)return null;
 const severity=severityRoll<.86?"minor":severityRoll<.98?"moderate":"severe";
 const owner=[offense,defense].find(club=>club.players.some(p=>p.id===candidate.id));
 if(!owner)return null;
 const injury=injurePlayer(owner,candidate.id,severity,reason);
 const record={...injury,teamId:owner.id,teamName:owner.name,reason};
 if(reason==="lesión durante una jugada defensiva"){
  const fieldingEntry=Object.entries(owner.fielding||{}).find(([,id])=>id===candidate.id);
  if(fieldingEntry){
   const [position]=fieldingEntry;
   const compatible=p=>p&&p.role==="position"&&playerAvailable(p)&&(position==="LF"||position==="CF"||position==="RF"?p.position==="OF":p.position===position);
   const reserves=(owner.bench||[]).map(id=>owner.players.find(p=>p.id===id)).filter(p=>p&&p.role==="position"&&playerAvailable(p));
   const byReplacementFit=(a,b)=>defensiveReplacementScore(b,position)-defensiveReplacementScore(a,position)||(Number(b.overall)||0)-(Number(a.overall)||0)||String(a.id).localeCompare(String(b.id));
   const replacement=reserves.filter(compatible).sort(byReplacementFit)[0]||reserves.sort(byReplacementFit)[0];
   if(replacement){
    owner.fielding[position]=replacement.id;
    const slot=owner.lineup.indexOf(candidate.id);
    if(slot>=0)owner.lineup[slot]=replacement.id;
    owner.bench=owner.bench.filter(id=>id!==replacement.id);
    owner.removedPlayers=owner.removedPlayers||[];owner.removedPlayers.push(candidate.id);
    record.replacementPlayerId=replacement.id;record.replacementPlayerName=replacement.name;record.replacedPosition=position;
    if(!compatible(replacement))record.emergencyReplacement=true;
   }else{
    // Sin un suplente compatible, conserva la asignación defensiva para no dejar un hueco.
    // El jugador sigue marcado como lesionado y no podrá volver a ser elegido al bate.
    record.replacementUnavailable=true;
    record.replacedPosition=position;
   }
  }
 }
 if(reason==="molestia al correr las bases"&&Array.isArray(event.bases)){
  const baseIndex=event.bases.findIndex(runner=>runner?.id===candidate.id);
  if(baseIndex>=0){
   const substitute=(owner.bench||[]).map(id=>owner.players.find(p=>p.id===id)).filter(p=>p&&p.role==="position"&&playerAvailable(p)).sort((a,b)=>(b.attributes?.speed||0)-(a.attributes?.speed||0))[0];
   if(substitute){event.bases[baseIndex]=substitute;owner.bench=owner.bench.filter(id=>id!==substitute.id);record.replacementPlayerId=substitute.id;record.replacementPlayerName=substitute.name;}
   else event.bases[baseIndex]=null;
  }
 }
 candidate.injury.startedAt=state.season+":"+state.round;
 session.lastInjuryEvent=record;
 let injuryNews=candidate.name+" ("+owner.name+") sufrió una lesión "+injury.label.toLowerCase()+": "+reason+".";
 if(record.replacementPlayerName)injuryNews+=record.emergencyReplacement?" Fue cubierto de emergencia por "+record.replacementPlayerName+".":" Fue sustituido por "+record.replacementPlayerName+".";
 else if(record.replacementUnavailable)injuryNews+=" No había un reemplazo defensivo disponible; el puesto queda asignado provisionalmente.";
 addNews(state,injuryNews,{teamIds:[owner.id],playerIds:[candidate.id,...(record.replacementPlayerId?[record.replacementPlayerId]:[])],round:state.round+1,stage:"temporada regular"});
 return record;
}
function recoverPlayerInjuries(teams,skipStartedAt=null){
 let recovered=0;
 (teams||[]).forEach(team=>(team.players||[]).forEach(player=>{
  if(!player.injury||skipStartedAt&&player.injury.startedAt===skipStartedAt)return;
  player.injury.gamesRemaining=Math.max(0,(Number(player.injury.gamesRemaining)||0)-1);
  if(player.injury.gamesRemaining===0){delete player.injury;recovered++;}
 }));
 return recovered;
}
function prepareRound(state){
 if(state.roundPrepared)return false;
 state.teams.forEach(team=>team.players.filter(p=>p.role==="pitcher").forEach(p=>{p.pitchingFatigue=clamp((Number(p.pitchingFatigue)||0)-8,0,100);}));
 recoverPlayerInjuries(state.teams,state.round>0?state.season+":"+(state.round-1):null);
 // Lineups are optimized for every matchup; strategy is refreshed every eight games.
 if(state.round%8===0)state.teams.filter(team=>team.id!==state.userTeamId).forEach(team=>{const next=aiChooseTeamStrategy(team,state);if(next!==team.strategy){team.strategy=next;team.aiStrategyUpdatedRound=state.round;}});
 state.roundPrepared=true;return true;
}
function applyPitchingWorkload(teams,pitchingState){
 teams.forEach(team=>{
  const workload=pitchingState?.[team.id]?.pitchesByPitcher||{};
  team.recentPitcherUsage=team.recentPitcherUsage&&typeof team.recentPitcherUsage==="object"?team.recentPitcherUsage:{};
  team.players.filter(player=>player.role==="pitcher").forEach(player=>{
   const pitches=Math.max(0,Number(workload[player.id])||0),entry=team.recentPitcherUsage[player.id]||(team.recentPitcherUsage[player.id]={games:[]});
   entry.games=Array.isArray(entry.games)?entry.games:[];
   entry.games.push({pitches,appearances:pitches>0?1:0});
   entry.games=entry.games.slice(-3);
   if(pitches>0)player.pitchingFatigue=clamp((Number(player.pitchingFatigue)||0)+pitches*.42,0,100);
  });
 });
}
function play(state,g,options={}){
 const h=state.teams.find(t=>t.id===g.home),a=state.teams.find(t=>t.id===g.away);
 if(!h||!a||h.id===a.id)throw new Error("Enfrentamiento inválido");
 h.battingCursor=0;a.battingCursor=0;
 if(Array.isArray(state.schedule))prepareRound(state);
 [h,a].filter(team=>team.id!==state.userTeamId).forEach(team=>{normalizeRosterRoles(team);ensureFielding(team);});
 const homeStarter=selectStartingPitcher(h,state.userTeamId,!!state.postseason),awayStarter=selectStartingPitcher(a,state.userTeamId,!!state.postseason);
 buildCpuLineup(h,awayStarter.pitcher,state.userTeamId);buildCpuLineup(a,homeStarter.pitcher,state.userTeamId);
 const lineupSnapshots=new Map([h,a].map(team=>[team.id,{lineup:(team.lineup||[]).slice(),fielding:{...(team.fielding||{})},removedPlayers:(team.removedPlayers||[]).slice(),bench:(team.bench||[]).slice()}]));
 const track=state.trackStats!==false,appeared=new Set(),playerStatsSnapshot=snapshotPlayerStats([h,a]),decisionState={homeRuns:0,awayRuns:0,leadTeamId:null,winningPitcherId:null,losingPitcherId:null};
 const pitchingState={
  [h.id]:{pitcherId:homeStarter.pitcher?.id,rotationIndex:homeStarter.rotationIndex,starterDecision:homeStarter.skipped?homeStarter:null,pitches:0,pitchesByPitcher:{},used:[],saveCandidate:null,outsByPitcher:{}},
  [a.id]:{pitcherId:awayStarter.pitcher?.id,rotationIndex:awayStarter.rotationIndex,starterDecision:awayStarter.skipped?awayStarter:null,pitches:0,pitchesByPitcher:{},used:[],saveCandidate:null,outsByPitcher:{}}
 };
 pitchingState.postseason=!!state.postseason;pitchingState.eliminationGame=!!state.eliminationGame;pitchingState.userTeamId=state.userTeamId;
 
 let hr=0,ar=0,inning=1;const linescore=[],pinchHitState={pinchHitSlots:[]};
 while(true){
  const awayInning=halfInning(a,h,inning,"T",false,{track,appeared,homeRuns:hr,awayRuns:ar,homeTeamId:h.id,pitchingState,decisionState,strategy:a.strategy,userTeamId:state.userTeamId,pinchHitState,postseason:!!state.postseason,eliminationGame:!!state.eliminationGame});ar+=awayInning;
  let homeInning=0;
  if(!(inning>=9&&hr>ar))homeInning=halfInning(h,a,inning,"B",inning>=9,{track,appeared,homeRuns:hr,awayRuns:ar,homeTeamId:h.id,pitchingState,decisionState,strategy:h.strategy,userTeamId:state.userTeamId,pinchHitState,postseason:!!state.postseason,eliminationGame:!!state.eliminationGame});
  hr+=homeInning;linescore.push({inning,away:awayInning,home:homeInning});
  if(inning>=9&&hr!==ar)break;
  inning++;
 }
 applyPitchingWorkload([h,a],pitchingState);
 h.runsFor+=hr;h.runsAgainst+=ar;a.runsFor+=ar;a.runsAgainst+=hr;
 if(hr>ar){h.wins++;a.losses++;awardPitchingDecisions(h,a,pitchingState,decisionState,track,pitchingState[h.id].gamePitching);}
 else{a.wins++;h.losses++;awardPitchingDecisions(a,h,pitchingState,decisionState,track,pitchingState[a.id].gamePitching);}
 if(track&&!state.postseason&&Number.isInteger(state.round)&&state.round<APP_CONFIG.GAMES_PER_SEASON){h.headToHead=h.headToHead||{};a.headToHead=a.headToHead||{};h.headToHead[a.id]=h.headToHead[a.id]||{wins:0,losses:0};a.headToHead[h.id]=a.headToHead[h.id]||{wins:0,losses:0};if(hr>ar){h.headToHead[a.id].wins++;a.headToHead[h.id].losses++;}else{a.headToHead[h.id].wins++;h.headToHead[a.id].losses++;}[h,a].forEach(club=>club.players.forEach(player=>{player.seasonTeamGames=player.seasonTeamGames||{};player.seasonTeamGames[club.id]=(Number(player.seasonTeamGames[club.id])||0)+1;}));}
 if(track)recordManagerGame(state,h,a,hr>ar?h:a);
 if(track){advanceStarterRotation(h,pitchingState);advanceStarterRotation(a,pitchingState);}
 if(track)recordRecentPlayerGameStats([h,a],playerStatsSnapshot,state.season);
 const result={home:h.name,away:a.name,homeRuns:hr,awayRuns:ar,innings:inning,winner:hr>ar?h.name:a.name,linescore,series:g.series,game:g.game};
 if(track)recordRivalryGame(state,h.id,a.id,hr,ar,"regular",`regular:${state.season}:${state.round}:${g.series??0}:${g.game??0}`);
 if(track){
  const starterEvent=[h,a].map(team=>({team,decision:pitchingState[team.id]?.starterDecision})).find(item=>item.team.id!==state.userTeamId&&item.decision?.skipped);
  const bullpenEvent=[h,a].map(team=>({team,decision:pitchingState[team.id]?.lastDecision})).find(item=>item.team.id!==state.userTeamId&&item.decision?.pitcherId);
  const pinchEvent=pinchHitState.pinchHitLog?.[0];
  if(starterEvent){
   const decision=starterEvent.decision;
   addNews(state,starterEvent.team.name+" modifica su rotación: "+(decision.skippedPitcherName||"el abridor previsto")+" descansa por "+decision.reason+"; abre "+(decision.pitcher?.name||"un abridor disponible")+".",{category:"results",teamIds:[starterEvent.team.id],round:state.round+1});
  }else if(bullpenEvent){
   const decision=bullpenEvent.decision,role=decision.role==="CP"?"cerrador":decision.reason==="relevo largo"?"relevo largo":"relevista";
   addNews(state,bullpenEvent.team.name+" recurre a "+decision.pitcherName+" ("+role+"): "+decision.reason+".",{category:"results",teamIds:[bullpenEvent.team.id],round:state.round+1});
  }else if(pinchEvent)addNews(state,"Cambio ofensivo de "+(h.id===pinchEvent.teamId?h.name:a.name)+": "+pinchEvent.reason+".",{category:"results",teamIds:[pinchEvent.teamId],round:state.round+1});
 }
 [h,a].forEach(team=>{const snapshot=lineupSnapshots.get(team.id);if(snapshot){team.lineup=snapshot.lineup;team.fielding=snapshot.fielding;team.removedPlayers=snapshot.removedPlayers;team.bench=snapshot.bench;}});
 if(options.finance!==false)applyHomeGameFinance(state,h,a,result);return result;
}
function playSportingOnly(state,g){return play(state,g,{finance:false});}
function ensureFielding(team){
 if(team.fielding&&Object.keys(team.fielding).length===8){team.removedPlayers=team.removedPlayers||[];return;}
 const lineup=(team.lineup||[]).map(id=>team.players.find(p=>p.id===id)).filter(Boolean);
 const find=pos=>lineup.find(p=>p.position===pos)?.id;
 const outfield=lineup.filter(p=>p.position==="OF");
 team.fielding={C:find("C"),"1B":find("1B"),"2B":find("2B"),"3B":find("3B"),SS:find("SS"),LF:outfield[0]?.id,CF:outfield[1]?.id,RF:outfield[2]?.id};
 team.removedPlayers=team.removedPlayers||[];
}
const HISTORICAL_RIVALRIES=[["club-boer","club-dantos"],["club-leon","club-chinandega"],["club-granada","club-masaya"],["club-esteli","club-jinotega"],["club-caribe-norte","club-caribe-sur"],["club-leon","club-granada"],["club-matagalpa","club-jinotega"],["club-esteli","club-matagalpa"],["club-boaco","club-chontales"]];
function ensureHistoricalRivalries(state){
 if(!state||!Array.isArray(state.teams))return;
 state.rivalries=Array.isArray(state.rivalries)?state.rivalries:[];
 HISTORICAL_RIVALRIES.forEach(([first,second],index)=>{
  const ids=[first,second].sort(),id=ids.join("::");
  const teamA=state.teams.find(team=>team.id===ids[0]),teamB=state.teams.find(team=>team.id===ids[1]);
  if(!teamA||!teamB)return;
  const existing=state.rivalries.find(item=>item.id===id||item.teamAId===ids[0]&&item.teamBId===ids[1]||item.teamAId===ids[1]&&item.teamBId===ids[0]);
  if(existing){
   existing.historic=true;
   existing.historicImportance=HISTORICAL_RIVALRIES.length-index;
   existing.meetings=Array.isArray(existing.meetings)?existing.meetings:[];
   existing.recentKeys=Array.isArray(existing.recentKeys)?existing.recentKeys:[];
   existing.teamAName=existing.teamAName||state.teams.find(team=>team.id===existing.teamAId)?.name||teamA.name;
   existing.teamBName=existing.teamBName||state.teams.find(team=>team.id===existing.teamBId)?.name||teamB.name;
   return;
  }
  state.rivalries.push({id,teamAId:ids[0],teamBId:ids[1],teamAName:teamA.name,teamBName:teamB.name,games:0,regularGames:0,playoffGames:0,winsA:0,winsB:0,runsA:0,runsB:0,meetings:[],recentKeys:[],historic:true,historicImportance:HISTORICAL_RIVALRIES.length-index});
 });
}
function rivalryIntensity(record){
 const games=Math.max(0,Number(record.games)||0),balance=games?1-Math.abs((Number(record.winsA)||0)-(Number(record.winsB)||0))/games:0;
 const playoffFactor=Math.min(20,(Number(record.playoffGames)||0)*4),recentClose=(record.meetings||[]).slice(-6).filter(game=>Math.abs((Number(game.homeRuns)||0)-(Number(game.awayRuns)||0))<=2).length;
 return clamp(Math.round(Math.min(30,games*2)+balance*40+playoffFactor+recentClose*2),0,100);
}
function recordRivalryGame(state,homeId,awayId,homeRuns,awayRuns,stage="regular",gameKey=null){
 if(!state||state.trackRivalries===false||!homeId||!awayId||homeId===awayId)return null;
 const home=state.teams.find(team=>team.id===homeId),away=state.teams.find(team=>team.id===awayId);
 if(!home||!away)return null;
 state.rivalries=Array.isArray(state.rivalries)?state.rivalries:[];
 const ids=[homeId,awayId].sort(),id=ids.join("::");
 let rivalry=state.rivalries.find(item=>item.id===id);
 if(!rivalry){
  const teamA=state.teams.find(team=>team.id===ids[0]),teamB=state.teams.find(team=>team.id===ids[1]);
  rivalry={id,teamAId:ids[0],teamBId:ids[1],teamAName:teamA.name,teamBName:teamB.name,games:0,regularGames:0,playoffGames:0,winsA:0,winsB:0,runsA:0,runsB:0,meetings:[],recentKeys:[]};
  state.rivalries.push(rivalry);
 }
 rivalry.meetings=Array.isArray(rivalry.meetings)?rivalry.meetings:[];
 rivalry.recentKeys=Array.isArray(rivalry.recentKeys)?rivalry.recentKeys:[];
 if(gameKey&&rivalry.recentKeys.includes(gameKey))return rivalry;
 const hr=Math.max(0,Number(homeRuns)||0),ar=Math.max(0,Number(awayRuns)||0),homeIsA=homeId===rivalry.teamAId,homeWon=hr>ar,winnerId=homeWon?homeId:awayId;
 rivalry.games++;
 if(stage==="playoffs"){rivalry.playoffGames++;}else rivalry.regularGames++;
 if((homeWon&&homeIsA)||(!homeWon&&!homeIsA))rivalry.winsA++;else rivalry.winsB++;
 if(homeIsA){rivalry.runsA+=hr;rivalry.runsB+=ar;}else{rivalry.runsA+=ar;rivalry.runsB+=hr;}
 const meeting={key:gameKey,season:Number(state.season)||0,round:Number(state.round)||0,stage,homeId,awayId,homeRuns:hr,awayRuns:ar,winnerId};
 rivalry.meetings.push(meeting);rivalry.meetings=rivalry.meetings.slice(-12);
 if(gameKey){rivalry.recentKeys.push(gameKey);rivalry.recentKeys=rivalry.recentKeys.slice(-50);}
 rivalry.intensity=rivalryIntensity(rivalry);
 return rivalry;
}
function clubRivalries(state,teamId){
 return (state?.rivalries||[]).filter(record=>record.teamAId===teamId||record.teamBId===teamId).map(record=>{
  const isA=record.teamAId===teamId,rivalId=isA?record.teamBId:record.teamAId;
  const latest=(record.meetings||[]).slice(-1)[0]||null,meetings=(record.meetings||[]).slice().reverse().slice(0,5).map(game=>({...game,ourRuns:game.homeId===teamId?game.homeRuns:game.awayRuns,rivalRuns:game.homeId===teamId?game.awayRuns:game.homeRuns}));
  const wins=isA?record.winsA:record.winsB,losses=isA?record.winsB:record.winsA,intensity=rivalryIntensity(record),games=Number(record.games)||0;
  const label=record.historic?"Rivalidad histórica":games>=12&&intensity>=70?"Clásico histórico":games>=8&&intensity>=55?"Rivalidad fuerte":games>=5&&intensity>=45?"Rivalidad en desarrollo":"Duelo frecuente";
  return {id:record.id,rivalId,rivalName:isA?record.teamBName:record.teamAName,games,wins,losses,historic:!!record.historic,historicImportance:Number(record.historicImportance)||0,runsFor:isA?record.runsA:record.runsB,runsAgainst:isA?record.runsB:record.runsA,regularGames:record.regularGames||0,playoffGames:record.playoffGames||0,intensity,label,lastMeeting:latest?{...latest,ourRuns:latest.homeId===teamId?latest.homeRuns:latest.awayRuns,rivalRuns:latest.homeId===teamId?latest.awayRuns:latest.homeRuns}:null,meetings};
 }).filter(record=>record.games>=3||record.historic).sort((a,b)=>b.historicImportance-a.historicImportance||b.intensity-a.intensity||b.games-a.games||a.rivalName.localeCompare(b.rivalName,"es"));
}
function clubPopularityScore(club){
 const raw=club?.popularity;
 if(raw!==undefined&&raw!==null&&raw!==""&&Number.isFinite(Number(raw)))return clamp(Math.round(Number(raw)),0,100);
 const strength=Number.isFinite(Number(club?.strength))?Number(club.strength):60;
 const score=clamp(Math.round(50+(strength-60)*.4),25,75);
 if(club&&typeof club==="object")club.popularity=score;
 return score;
}
function ticketDemandFactor(ticketPrice){return PM_ATTENDANCE.ticketDemandFactor(ticketPrice);}
function clubPopularityFactor(popularity){return PM_ATTENDANCE.clubPopularityFactor(popularity);}
function rivalryDemandFactor(state,home,away){
 if(!state||!Array.isArray(state.rivalries))return 1;
 const ids=[home?.id,away?.id].sort(),record=state.rivalries.find(item=>item.teamAId===ids[0]&&item.teamBId===ids[1]||item.teamAId===ids[1]&&item.teamBId===ids[0]);
 return record?1+clamp(Number(record.intensity)||rivalryIntensity(record),0,100)*.0015+clamp(Number(record.historicImportance)||0,0,9)*.015:1;
}
function projectedAttendance(home,away,ticketPrice,season,round,state=null,capacityDemandExponent){
 const capacity=Math.max(0,Number(home?.stadium?.capacity)||APP_CONFIG.BASE_STADIUM_CAPACITY),wins=Math.max(0,Number(home?.wins)||0),strength=Number.isFinite(Number(home?.strength))?Number(home.strength):60,opponentStrength=Number.isFinite(Number(away?.strength))?Number(away.strength):60;
 const base=900+wins*35+Math.max(0,strength-opponentStrength)*18,variance=.85+stableRoll(String(season)+":"+round+":"+home.id)*.3,capacityExponent=Number.isFinite(Number(capacityDemandExponent))?clamp(Number(capacityDemandExponent),0,.5):Number.isFinite(Number(state?.stadiumDemandExponent))?clamp(Number(state.stadiumDemandExponent),0,.5):.3,capacityDemandFactor=PM_ATTENDANCE.capacityDemandFactor(capacity,APP_CONFIG.BASE_STADIUM_CAPACITY,capacityExponent);
 const opponentAppeal=.82+clubPopularityScore(away)*.0036;
 const matchupAppeal=1+Math.max(0,12-Math.abs(strength-opponentStrength))*.004;
 const lateSeasonAppeal=Number(round)>=65?1.04:Number(round)>=50?1.02:1;
 const rivalryAppeal=rivalryDemandFactor(state,home,away);
 return Math.min(capacity,Math.max(0,Math.round(base*variance*ticketDemandFactor(ticketPrice)*clubPopularityFactor(clubPopularityScore(home))*opponentAppeal*matchupAppeal*lateSeasonAppeal*rivalryAppeal*capacityDemandFactor*1.5)));
}
function updateClubPopularity(club,rankIndex,state){
 const before=clubPopularityScore(club),games=Math.max(0,(Number(club.wins)||0)+(Number(club.losses)||0)),winRate=games?(Number(club.wins)||0)/games:.5;
 const recordDelta=Math.round((winRate-.5)*14),rank=Number.isFinite(Number(rankIndex))?Number(rankIndex):9,rankDelta=rank===0?2:rank<=3?1:rank>=16?-2:rank>=10?-1:0;
 const title=(state?.championsHistory||[]).find(item=>item.season===state.season),titleDelta=title?.championId===club.id?8:title?.runnerUpId===club.id?4:0;
 const delta=clamp(recordDelta+rankDelta+titleDelta,-8,10);
 club.popularity=clamp(Math.round(before+delta),0,100);
 return {before,after:club.popularity,delta:club.popularity-before};
}
function buildCpuLineup(team,opposingStarter=null,userTeamId=null){
 if(!team||team.id===userTeamId||!Array.isArray(team.players))return false;
 const roster=team.players.filter(p=>p.role==="position"),healthy=roster.filter(playerAvailable),pool=healthy.length>=9?healthy:roster;
 if(pool.length<9)return false;
 const used=new Set(),fielding={},assignments=[];
 const fit=(p,pos)=>{
  const a=p.attributes||{},overall=Number(p.overall)||50,def=Number(a.defense)||50,speed=Number(a.speed)||50,exact=p.position===pos,of=p.position==="OF"&&["LF","CF","RF"].includes(pos),penalty=exact||of?0:13;
  const dw=["C","SS","CF"].includes(pos)?.34:["LF","RF"].includes(pos)?.25:.2,sw=["CF","LF","RF"].includes(pos)?.18:.06,ow=1-dw-sw;
  return overall*.18+(Number(a.contact)||50)*ow*.52+(Number(a.power)||50)*ow*.48+def*dw+speed*sw-penalty+(opposingStarter?platoonHandAdvantage(p,opposingStarter)*3.5:0);
 };
 ["C","SS","CF","2B","3B","1B","LF","RF","DH"].forEach(pos=>{
  const candidates=pool.filter(p=>!used.has(p.id)).sort((a,b)=>fit(b,pos)-fit(a,pos)||(Number(b.overall)||0)-(Number(a.overall)||0));
  let selected=candidates[0];if(selected&&opposingStarter){
   const alt=candidates.filter(p=>p!==selected&&Number(selected.overall)-Number(p.overall)<=7&&platoonHandAdvantage(p,opposingStarter)>platoonHandAdvantage(selected,opposingStarter)).sort((a,b)=>fit(b,pos)-fit(a,pos))[0];
   if(alt&&fit(alt,pos)>=fit(selected,pos)-4)selected=alt;
  }
  if(!selected)return;used.add(selected.id);assignments.push({position:pos,player:selected});if(pos!=="DH")fielding[pos]=selected.id;
 });
 if(assignments.length<9)return false;
 const batScore=(p,slot)=>{
  const a=p.attributes||{},c=Number(a.contact)||50,pow=Number(a.power)||50,sp=Number(a.speed)||50,bb=Number(a.discipline)||Number(a.walk)||50,o=Number(p.overall)||50,d=Number(a.defense)||50;
  let score;
  if(slot===0)score=sp*.34+c*.32+bb*.12+o*.22;
  else if(slot===1)score=c*.38+sp*.25+bb*.12+pow*.08+o*.17;
  else if(slot===2)score=c*.3+pow*.3+o*.28+bb*.08+sp*.04;
  else if(slot===3||slot===4)score=pow*.44+c*.25+o*.25+bb*.06;
  else if(slot===5||slot===6)score=c*.32+pow*.28+o*.25+sp*.08+bb*.07;
  else score=d*.34+o*.16+sp*.1+(100-c)*.2+(100-pow)*.2;
  const seasonForm=aiPlayerSeasonPerformance(p),seasonSignal=seasonForm.available?clamp((seasonForm.score-50)*(slot>=2&&slot<=4?.065:slot>=5&&slot<=6?.035:.015),-3.2,3.2):0;
  const recent=aiPlayerRecentForm(p),recentSignal=recent.available?clamp((recent.score-50)*(slot>=2&&slot<=4?.045:slot>=5&&slot<=6?.025:.005),-2,2):0;
  return score+seasonSignal+recentSignal+(opposingStarter?platoonHandAdvantage(p,opposingStarter)*3.5:0);
 }
 const available=assignments.map(x=>x.player),ordered=[];for(let slot=0;slot<9;slot++){available.sort((a,b)=>batScore(b,slot)-batScore(a,slot));ordered.push(available.shift());}
 team.lineup=ordered.map(p=>p.id);team.fielding=fielding;team.bench=roster.filter(p=>!used.has(p.id)).map(p=>p.id);team.removedPlayers=[];
 return {lineup:team.lineup.slice(),fielding:{...fielding},bench:team.bench.slice()};
}
function orderCpuLineupForPitcher(team,pitcher,userTeamId){return buildCpuLineup(team,pitcher,userTeamId);}

function createGameSession(state,g){
 const home=state.teams.find(t=>t.id===g.home),away=state.teams.find(t=>t.id===g.away);
 if(!home||!away||home.id===away.id)throw new Error("Enfrentamiento inválido");
 [home,away].forEach(team=>{normalizeRosterRoles(team);ensureFielding(team);team.removedPlayers=[];availableGameBench(team);availableGameBullpen(team);});
 const homeStarter=selectStartingPitcher(home,state.userTeamId,!!state.postseason),awayStarter=selectStartingPitcher(away,state.userTeamId,!!state.postseason);
 orderCpuLineupForPitcher(home,awayStarter.pitcher,state.userTeamId);
 orderCpuLineupForPitcher(away,homeStarter.pitcher,state.userTeamId);
 home.battingCursor=0;away.battingCursor=0;
 return {homeId:home.id,awayId:away.id,lineupSnapshots:{[home.id]:{lineup:home.lineup.slice(),fielding:{...home.fielding}},[away.id]:{lineup:away.lineup.slice(),fielding:{...away.fielding}}},roundNumber:state.round+1,date:g.date||null,startTime:g.startTime||"18:00",homeRuns:0,awayRuns:0,inning:1,half:"T",linescore:[],appeared:[],pitchingState:{
  [home.id]:{pitcherId:homeStarter.pitcher?.id,rotationIndex:homeStarter.rotationIndex,starterDecision:homeStarter.skipped?homeStarter:null,pitches:0,pitchesByPitcher:{},used:[],saveCandidate:null,outsByPitcher:{},runnerPitcherIds:{}},
  [away.id]:{pitcherId:awayStarter.pitcher?.id,rotationIndex:awayStarter.rotationIndex,starterDecision:awayStarter.skipped?awayStarter:null,pitches:0,pitchesByPitcher:{},used:[],saveCandidate:null,outsByPitcher:{},runnerPitcherIds:{}}
 },userTeamId:state.userTeamId,postseason:!!state.postseason,eliminationGame:!!state.eliminationGame,decisionState:{homeRuns:0,awayRuns:0,leadTeamId:null,winningPitcherId:null,losingPitcherId:null},gameBatting:{},gamePitching:{},gameFielding:{[home.id]:{E:0},[away.id]:{E:0}},defensiveAppearances:{[home.id]:[],[away.id]:[]},playerStatsSnapshot:snapshotPlayerStats([home,away]),decisionEvents:[],_decisionKeys:[],attendance:projectedAttendance(home,away,home.id===state.userTeamId?economyReady(state).ticketPrice:120,state.season,state.round,state),track:state.trackStats!==false,game:{series:g.series,game:g.game},result:null};
}
function startGameSession(state,g){
 if(state.midseasonBreak&&!state.midseasonBreak.completed)throw new Error("Completa el Festival de Cuadrangulares y el Juego de Estrellas antes de reanudar la liga");
 state.gamecastEvent=null;state.gamecastTeams=null;state.gamecastUserTeamId=null;state.gamecastWrapper=null;state.gamecastSeriesId=null;
 if(state.roundSessions?.some(session=>!session.result)||state.gameSession&&!state.gameSession.result&&!state.roundSessions?.length)throw new Error("Ya hay una jornada en curso");
 const games=state.schedule[state.round]||[];
 if(!games.some(item=>item.home===g.home&&item.away===g.away))throw new Error("El partido no pertenece a la fecha actual");
 runLifecycleHooks("beforeRound",state,"gamecast");
 prepareRound(state);
 state.roundSessions=games.map(item=>createGameSession(state,item));
 const session=state.roundSessions.find(item=>item.homeId===g.home&&item.awayId===g.away);
 state.gameSession=session;recordStarterSkipEvents(session,[state.teams.find(team=>team.id===session.homeId),state.teams.find(team=>team.id===session.awayId)].filter(Boolean));return session;
}
function isSaveSituationAtEntry(lead,runnersOnBase=0){
 const deficit=Math.max(0,Math.floor(Number(lead)||0)),runners=Math.max(0,Math.floor(Number(runnersOnBase)||0));
 // A lead of three or fewer is always a traditional save situation.
 // With a larger lead, the tying run must be on base, at bat, or on deck.
 return deficit>0&&(deficit<=3||runners>=deficit||runners+1>=deficit||runners+2>=deficit);
}
function gamecastTeam(state,teamId){return state.gamecastTeams?.find(team=>team.id===teamId)||state.teams.find(team=>team.id===teamId);}
function gamecastManagerTeamId(state){return state.gamecastUserTeamId||state.userTeamId;}
function recordGamecastDecision(session,event){
 if(!session||!event||!String(event.message||"").trim())return null;
 const key=[event.type,event.teamId,event.inning,event.half,event.playerId,event.outgoingId].map(value=>value??"").join(":");
 session._decisionKeys=Array.isArray(session._decisionKeys)?session._decisionKeys:[];
 if(session._decisionKeys.includes(key))return null;
 session._decisionKeys.push(key);session._decisionKeys=session._decisionKeys.slice(-30);
 session.decisionEvents=Array.isArray(session.decisionEvents)?session.decisionEvents:[];
 const entry={id:"decision-"+(Number(session.playSequence)||0)+"-"+session.decisionEvents.length+"-"+session._decisionKeys.length,...event};
 session.decisionEvents.push(entry);session.decisionEvents=session.decisionEvents.slice(-20);
 session.lastDecisionEvent=entry;return entry;
}
function recordStarterSkipEvents(session,teams){
 (teams||[]).forEach(team=>{
  const decision=session.pitchingState?.[team.id]?.starterDecision;
  if(!decision?.skipped)return;
  const skipped=decision.skippedPitcherName||"el abridor previsto",starter=decision.pitcher?.name||team.players?.find(player=>player.id===decision.pitcherId)?.name||"un abridor disponible";
  recordGamecastDecision(session,{type:"starter",teamId:team.id,playerId:decision.pitcher?.id||null,inning:1,half:"T",reason:decision.reason,message:"La CPU salta a "+skipped+" por "+decision.reason+" y abre con "+starter+"."});
 });
}
function changeGamePitcher(state,teamId,playerId){
 const s=state.gameSession;if(!s||s.result)throw new Error("No hay un partido activo");
 const defending=s.half==="T"?s.homeId:s.awayId;
 if(teamId!==gamecastManagerTeamId(state))throw new Error("Solo puedes gestionar los lanzadores de tu propio equipo");
 const club=gamecastTeam(state,teamId),ps=s.pitchingState[teamId],candidate=club?.players.find(p=>p.id===playerId);
 if(!club)throw new Error("El lanzador debe pertenecer al bullpen");
 normalizeRosterRoles(club);
 club.bullpen=club.players.filter(p=>p.role==="pitcher"&&p.position!=="SP").map(p=>p.id);
 if(!club.bullpen.includes(playerId)||candidate?.role!=="pitcher")throw new Error("El lanzador debe pertenecer al bullpen");
 if(!playerAvailable(candidate))throw new Error("No puedes utilizar un lanzador lesionado");
 if(ps.used.includes(playerId)||ps.pitcherId===playerId)throw new Error("Ese relevista ya participó o está en el montículo");
 ps.pitcherId=playerId;ps.pitches=0;ps.used.push(playerId);ps.manual=true;
 if(teamId===defending&&s.pendingAtBat){const batting=gamecastTeam(state,(s.half==="T"?s.awayId:s.homeId));s.pendingAtBat.pitcherId=playerId;s.pendingAtBat.dynamicPitching=true;s.pendingAtBat.outcome=null;s.pendingAtBat.pitches=[];s.pendingAtBat.pitchIndex=0;}
 ps.outsByPitcher=ps.outsByPitcher||{};ps.outsByPitcher[playerId]=ps.outsByPitcher[playerId]||0;
 const lead=teamId===s.homeId?s.homeRuns-s.awayRuns:s.awayRuns-s.homeRuns;
 const runnersOnBase=(s.halfState?.bases||[]).filter(Boolean).length;
 ps.saveCandidate=candidate.role==="pitcher"&&candidate.position!=="SP"&&isSaveSituationAtEntry(lead,runnersOnBase)?playerId:null;
 return true;
}
function changeGameBatter(state,teamId,playerId){
 const s=state.gameSession;if(!s||s.result)throw new Error("No hay un partido activo");
 const batting=s.half==="T"?s.awayId:s.homeId;
 if(teamId!==gamecastManagerTeamId(state))throw new Error("Solo puedes gestionar tu propio equipo");
 if(teamId!==batting)throw new Error("Tu equipo debe estar bateando para hacer un cambio de bateador");
 const club=gamecastTeam(state,teamId),incoming=club?.players.find(p=>p.id===playerId);
 if(!club||!incoming||incoming.role!=="position")throw new Error("El bateador debe estar disponible en la banca");
 if(!playerAvailable(incoming))throw new Error("No puedes utilizar un bateador lesionado");
 if(!availableGameBench(club).includes(playerId))throw new Error("El bateador debe estar disponible en la banca");
 const lineup=club.lineup||[],pendingBatterId=s.pendingAtBat?.batterId,slot=pendingBatterId?lineup.indexOf(pendingBatterId):(club.battingCursor||0)%lineup.length,outgoingId=lineup[slot],outgoing=club.players.find(p=>p.id===outgoingId);
 if(!outgoing||outgoingId===playerId)throw new Error("No se encontró un bateador sustituible");
 const position=Object.entries(club.fielding||{}).find(([,id])=>id===outgoingId)?.[0]||"DH";
 if(position!=="DH"&&Object.entries(club.fielding||{}).some(([pos,id])=>pos!==position&&id===playerId))throw new Error("El jugador ya ocupa otra posición defensiva");
 club.lineup[slot]=playerId;if(position!=="DH")club.fielding[position]=playerId;
 club.bench=club.bench.filter(id=>id!==playerId);club.removedPlayers=club.removedPlayers||[];club.removedPlayers.push(outgoingId);
 if(s.pendingAtBat){const defense=gamecastTeam(state,(s.half==="T"?s.homeId:s.awayId)),pitcher=defense.players.find(p=>p.id===s.pendingAtBat.pitcherId);s.pendingAtBat.batterId=playerId;s.pendingAtBat.dynamicPitching=true;s.pendingAtBat.outcome=null;s.pendingAtBat.pitches=[];s.pendingAtBat.pitchIndex=0;}
 return {incoming:incoming.name,outgoing:outgoing.name,slot:slot+1,position};
}
function changeGameDefender(state,teamId,position,playerId){
 const s=state.gameSession;if(!s||s.result)throw new Error("No hay un partido activo");
 if(teamId!==gamecastManagerTeamId(state))throw new Error("Solo puedes gestionar tu propio equipo");
 const allowed=["C","1B","2B","3B","SS","LF","CF","RF"];
 if(!allowed.includes(position))throw new Error("Posición defensiva inválida");
 const club=gamecastTeam(state,teamId),incoming=club?.players.find(p=>p.id===playerId);
 if(!club||!incoming||incoming.role!=="position")throw new Error("El jugador debe estar disponible en la banca");
 if(!playerAvailable(incoming))throw new Error("No puedes utilizar un defensor lesionado");
 if(!availableGameBench(club).includes(playerId))throw new Error("El jugador debe estar disponible en la banca");
 if(Object.entries(club.fielding||{}).some(([pos,id])=>pos!==position&&id===playerId))throw new Error("El jugador ya ocupa otra posición defensiva");
 const outgoingId=club.fielding?.[position],outgoing=club.players.find(p=>p.id===outgoingId);
 if(!outgoing||outgoingId===playerId)throw new Error("No hay un titular sustituible en esa posición");
 const battingSlot=club.lineup.indexOf(outgoingId);
 if(battingSlot<0)throw new Error("No se encontró el puesto al bate del jugador sustituido");
 club.fielding[position]=playerId;club.lineup[battingSlot]=playerId;club.bench=club.bench.filter(id=>id!==playerId);
 club.removedPlayers=club.removedPlayers||[];club.removedPlayers.push(outgoingId);
 if(s.pendingAtBat?.batterId===outgoingId){const batting=gamecastTeam(state,(s.half==="T"?s.awayId:s.homeId)),defense=gamecastTeam(state,(s.half==="T"?s.homeId:s.awayId)),pitcher=defense.players.find(p=>p.id===s.pendingAtBat.pitcherId);s.pendingAtBat.batterId=playerId;s.pendingAtBat.dynamicPitching=true;s.pendingAtBat.outcome=null;s.pendingAtBat.pitches=[];s.pendingAtBat.pitchIndex=0;}
 return {position,incoming:incoming.name,outgoing:outgoing.name,battingSlot};
}
function restoreSessionLineups(s,teams){
 (teams||[]).forEach(team=>{const snapshot=s.lineupSnapshots?.[team.id];if(snapshot){team.lineup=snapshot.lineup.slice();team.fielding={...snapshot.fielding};}team.removedPlayers=[];team.bench=team.players.filter(p=>p.role==="position"&&!(team.lineup||[]).includes(p.id)).map(p=>p.id);});
}
function finishSession(state,s){
 const h=state.teams.find(t=>t.id===s.homeId),a=state.teams.find(t=>t.id===s.awayId),hr=s.homeRuns,ar=s.awayRuns;
 if(s.exhibition){
  const winner=hr>ar?h:a;
  applyPitchingWorkload([h,a],s.pitchingState);
  s.result={home:h.name,away:a.name,homeRuns:hr,awayRuns:ar,innings:s.inning,winner:winner.name,linescore:s.linescore,series:s.game.series,game:s.game.game,exhibition:true};
  restoreSessionLineups(s,[h,a]);return s.result;
 }
 h.runsFor+=hr;h.runsAgainst+=ar;a.runsFor+=ar;a.runsAgainst+=hr;
 const winner=hr>ar?h:a,loser=hr>ar?a:h;
 applyPitchingWorkload([h,a],s.pitchingState);
 winner.wins++;loser.losses++;
 if(s.track&&!state.postseason&&Number.isInteger(state.round)&&state.round<APP_CONFIG.GAMES_PER_SEASON){[h,a].forEach(club=>club.players.forEach(player=>{player.seasonTeamGames=player.seasonTeamGames||{};player.seasonTeamGames[club.id]=(Number(player.seasonTeamGames[club.id])||0)+1;}));}
 if(s.track)recordManagerGame(state,h,a,winner);
 if(s.track){
  awardPitchingDecisions(winner,loser,s.pitchingState,s.decisionState,true,s.gamePitching);
  recordRecentPlayerGameStats([h,a],s.playerStatsSnapshot,state.season);
  advanceStarterRotation(h,s.pitchingState);
  advanceStarterRotation(a,s.pitchingState);
 }
 s.result={home:h.name,away:a.name,homeRuns:hr,awayRuns:ar,innings:s.inning,winner:winner.name,linescore:s.linescore,series:s.game.series,game:s.game.game,attendance:s.attendance,stadium:h.stadium};
 if(s.track)recordRivalryGame(state,h.id,a.id,hr,ar,"regular",`regular:${state.season}:${s.round}:${s.game?.series??0}:${s.game?.game??0}`);
 applyHomeGameFinance(state,h,a,s.result);
 state.played[state.round]=[...(state.played[state.round]||[]),s.result];
 if(h.id===state.userTeamId||a.id===state.userTeamId)addNews(state,s.result.away+" "+ar+" – "+hr+" "+s.result.home+". Ganó "+winner.name+".",{category:"results",teamIds:[h.id,a.id],round:s.round+1});
 restoreSessionLineups(s,[h,a]);return s.result;
}
function chooseSessionOutcome(offense,defense,pitcher,reservedBatterId=null){
 const batterId=reservedBatterId||offense.lineup?.[(offense.battingCursor||0)%(offense.lineup?.length||1)];
 const batter=offense.players.find(p=>p.id===batterId)||offense.players.find(p=>p.role==="position");
 const probabilities=calculateOutcomeProbabilities(offense,defense,pitcher,batter),x=window.PM_RANDOM.next();
 if(x<probabilities.walk)return "BB";
 if(x<probabilities.walk+probabilities.strike)return "SO";
 if(x<probabilities.walk+probabilities.strike+probabilities.homer)return "HR";
 if(x<probabilities.walk+probabilities.strike+probabilities.homer+probabilities.triple)return "3B";
 if(x<probabilities.walk+probabilities.strike+probabilities.homer+probabilities.triple+probabilities.double)return "2B";
 if(x<probabilities.singleEnd)return "1B";
 if(x<probabilities.singleEnd+probabilities.errorChance)return "ERR";
 return "OUT";
}
function ensurePitchRepertoire(pitcher){
 if(!pitcher||pitcher.role!=="pitcher")return [];
 if(Array.isArray(pitcher.pitchRepertoire)&&pitcher.pitchRepertoire.length)return pitcher.pitchRepertoire;
 const attrs=pitcher.attributes||{},control=Number(attrs.control)||60,movement=Number(attrs.movement)||60;
 const catalog=[["fastball","Recta",0],["slider","Slider",-4],["curveball","Curva",-8],["changeup","Cambio",-7],["cutter","Cortada",-3],["sinker","Sinker",-2]];
 const seed=String(pitcher.id||pitcher.name||"pitcher");
 const hash=text=>{let h=2166136261;for(const char of String(text)){h^=char.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;};
 pitcher.pitchRepertoire=catalog.filter((item,index)=>index===0||index===1||index===3||hash(seed+":"+item[0])>.72).slice(0,5).map(([id,label,velocityOffset])=>({id,label,velocityOffset,control:clamp(control+Math.round((hash(seed+":"+id+":control")-.5)*22),30,99),movement:clamp(movement+Math.round((hash(seed+":"+id+":movement")-.5)*28),25,99),mastery:clamp(Math.round((control+movement)/2+(hash(seed+":"+id+":mastery")-.5)*20),30,99)}));
 return pitcher.pitchRepertoire;
}
function pitchVelocityMph(pitcher,pitchType){
 const attrs=pitcher?.attributes||{},fatigue=clamp(Number(pitcher?.pitchingFatigue)||0,0,100)/100;
 const repertoire=ensurePitchRepertoire(pitcher),pitch=repertoire.find(item=>item.id===pitchType)||repertoire[0];
 const base=75+(Number(attrs.velocity)||60)*.20;
 return Math.max(55,Math.round(base+(Number(pitch?.velocityOffset)||0)-fatigue*3));
}
function selectPitchType(pitcher,balls=0,strikes=0,random=window.PM_RANDOM.next()){
 const repertoire=ensurePitchRepertoire(pitcher);
 if(!repertoire.length)return "fastball";
 const weights=repertoire.map((pitch,index)=>Math.max(1,Number(pitch.mastery)||50)*(pitch.id==="fastball"?(strikes>=2?1.12:1.35):pitch.id==="changeup"&&balls>=2?1.25:1)*(index===0?1.15:1));
 const total=weights.reduce((sum,value)=>sum+value,0);let roll=clamp(random,0,.999999)*total;
 for(let i=0;i<repertoire.length;i++){roll-=weights[i];if(roll<0)return repertoire[i].id;}
 return repertoire[0].id;
}
function pitchDecisionProfile(pitcher,batter,balls=0,strikes=0,pitchType=null){
 const ps=pitcher?.attributes||{},bs=batter?.attributes||{},fatigue=clamp(Number(pitcher?.pitchingFatigue)||0,0,100)/100;
 const repertoire=ensurePitchRepertoire(pitcher),selected=repertoire.find(item=>item.id===pitchType);
 const control=clamp((Number(selected?.control)||Number(ps.control)||60)-fatigue*12,0,100),velocity=clamp((Number(ps.velocity)||60)-fatigue*8+(Number(selected?.velocityOffset)||0)*.35,0,100),movement=clamp((Number(selected?.movement)||Number(ps.movement)||60)-fatigue*10,0,100);
 const eye=clamp(Number(bs.eye??bs.discipline??bs.contact)||60,0,100);
 const countPressure=strikes*0.025-balls*0.018;
 const ball=clamp(.34+(65-control)*.0025+(65-movement)*.0007+countPressure,.18,.55);
 const calledStrike=clamp(.18+(control-65)*.001+(velocity-65)*.0006+(strikes>=2?.055:0)+(balls>=3?.055:0),.09,.30);
 const foul=clamp(.22+(strikes>=2?.12:0)+(velocity-65)*.0004,.12,.43);
 const inPlay=Math.max(.05,1-ball-calledStrike-foul);
 const total=ball+calledStrike+foul+inPlay;
 return {ball:ball/total,strike:calledStrike/total,foul:foul/total,inPlay:inPlay/total};
}
function createBattedBallFlight(batter,outcome,battedBall,random=null){
 const hitTypes=["HR","3B","2B","1B","ERR","OUT"];
 if(!hitTypes.includes(outcome))return null;
 // La visualización no debe consumir Math.random ni alterar decisiones del partido.
 const seed=String(batter?.id||batter?.name||"batter")+":"+outcome+":"+(battedBall||"");
 let hash=2166136261;for(const char of seed){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
 const stableRoll=((hash>>>0)/4294967296);
 const roll=clamp(Number.isFinite(random)?Number(random):stableRoll,0,.999999),hand=String(batter?.bats||"").toUpperCase();
 const pullsRight=hand==="Z"||hand==="L",pullSide=pullsRight?"right":"left";
 let lane;
 if(roll<.52)lane=pullSide;
 else if(roll<.78)lane="center";
 else lane=pullSide==="left"?"right":"left";
 const laneCenter=lane==="left"?76:lane==="right"?304:190;
 const spread=lane==="center"?34:48;
 const x=Math.round(clamp(laneCenter+(roll-.5)*spread,48,332));
 let y;
 if(outcome==="HR")y=Math.round(48+((roll*17)%28));
 else if(outcome==="3B")y=Math.round(78+((roll*23)%24));
 else if(outcome==="2B")y=Math.round(91+((roll*27)%30));
 else if(outcome==="1B"||outcome==="ERR")y=Math.round(119+((roll*31)%27));
 else if(battedBall==="fly")y=Math.round(105+((roll*29)%32));
 else y=Math.round(151+((roll*17)%24));
 return {x,y,direction:lane,outcome,battedBall:battedBall||null};
}
function chooseBattedBallOutcome(probabilities,random=window.PM_RANDOM.next()){
 const keys=["HR","3B","2B","1B","ERR","OUT"];
 const weights=[probabilities.homer,probabilities.triple,probabilities.double,probabilities.single,probabilities.errorChance,Math.max(.01,1-probabilities.singleEnd-probabilities.errorChance)];
 const total=weights.reduce((sum,value)=>sum+Math.max(0,value),0);
 let roll=clamp(random,0,.999999)*total;
 for(let i=0;i<keys.length;i++){roll-=Math.max(0,weights[i]);if(roll<0)return keys[i];}
 return "OUT";
}
function nextRealPitch(pitcher,batter,balls,strikes,random=window.PM_RANDOM.next(),pitchType=null){
 const profile=pitchDecisionProfile(pitcher,batter,balls,strikes,pitchType),roll=clamp(random,0,.999999);
 if(roll<profile.ball)return "BALL";
 if(roll<profile.ball+profile.strike)return "STRIKE";
 if(roll<profile.ball+profile.strike+profile.foul)return "FOUL";
 return "IN_PLAY";
}
function createPitchSequence(outcome,initialBalls=0,initialStrikes=0){
 const pitches=[],count={balls:initialBalls,strikes:initialStrikes};
 if(outcome==="BB"){
  while(count.balls<4){const r=window.PM_RANDOM.next();if(r<.22&&count.strikes<2){pitches.push("STRIKE");count.strikes++;}else if(r<.38&&count.strikes<2){pitches.push("FOUL");count.strikes++;}else{pitches.push("BALL");count.balls++;}}
  return pitches;
 }
 if(outcome==="SO"){
  while(count.strikes<3){const r=window.PM_RANDOM.next();if(r<.24&&count.balls<3){pitches.push("BALL");count.balls++;}else if(r<.42&&count.strikes<2){pitches.push("FOUL");count.strikes++;}else{pitches.push("STRIKE");count.strikes++;}}
  return pitches;
 }
 const extra=1+Math.floor(window.PM_RANDOM.next()*4);
 for(let i=0;i<extra;i++){
  const r=window.PM_RANDOM.next(),type=r<.34?"BALL":r<.68?"STRIKE":"FOUL";
  if(type==="BALL"&&count.balls<3){pitches.push(type);count.balls++;}
  else if(type==="STRIKE"&&count.strikes<2){pitches.push(type);count.strikes++;}
  else if(type==="FOUL"){pitches.push(type);count.strikes=Math.min(2,count.strikes+1);}
  else pitches.push("FOUL");
 }
 pitches.push("IN_PLAY");return pitches;
}
function advanceSingleGameSession(state,s,pitchByPitch=true){if(!s||s.result)throw new Error("No hay un partido activo");
 const h=state.teams.find(t=>t.id===s.homeId),a=state.teams.find(t=>t.id===s.awayId);
 const offense=s.half==="T"?a:h,defense=s.half==="T"?h:a;
 const appeared=new Set(s.appeared);
 s.halfState=s.halfState||{outs:0,bases:[null,null,null],unearnedRunners:[]};
 const offensiveLead=offense.id===h.id?s.homeRuns-s.awayRuns:s.awayRuns-s.homeRuns;
 maybeUseCpuPinchRunner(state,offense,s.inning,offensiveLead,s.halfState,s);
 const defensiveLead=defense.id===h.id?s.homeRuns-s.awayRuns:s.awayRuns-s.homeRuns;
 maybeUseCpuDefensiveReplacement(state,defense,s.inning,defensiveLead,s);
 if(s.track){const tracked=s.defensiveAppearances||(s.defensiveAppearances={});const ids=tracked[defense.id]||(tracked[defense.id]=[]);Object.values(defense.fielding||{}).forEach(id=>{if(id&&!ids.includes(id)){ids.push(id);stat(defense,id,"DG");}});}
 if(s.extraRunnerRule&&s.inning>=10){const halfKey=s.inning+":"+s.half;if(s.extraRunnerHalfKey!==halfKey){const lineup=offense.lineup?.length?offense.lineup:offense.players.filter(player=>player.role==="position").map(player=>player.id);const cursor=((Number(offense.battingCursor)||0)-1+lineup.length)%Math.max(1,lineup.length);let runner=null;for(let offset=0;offset<lineup.length;offset++){const player=offense.players.find(item=>item.id===lineup[(cursor-offset+lineup.length)%lineup.length]);if(playerAvailable(player)){runner=player;break;}}s.extraRunnerId=null;if(runner&&!s.halfState.bases.some(Boolean)){s.halfState.bases[1]=runner;s.halfState.unearnedRunners=[...(s.halfState.unearnedRunners||[]),runner.id];s.extraRunnerId=runner.id;}s.extraRunnerHalfKey=halfKey;}}
 s.playSequence=(s.playSequence||0)+1;s.lastPlay=null;
 let gamePitcherId=s.pendingAtBat?.pitcherId||s.pitchingState?.[defense.id]?.pitcherId;
 let pitchingBefore={...(defense.playerStats?.[gamePitcherId]||{})};
 let event;
 if(pitchByPitch){
  const lead=defense.id===h.id?s.homeRuns-s.awayRuns:s.awayRuns-s.homeRuns;
  const ps=s.pitchingState[defense.id];
  let pitcher=s.pendingAtBat?defense.players.find(p=>p.id===s.pendingAtBat.pitcherId&&playerAvailable(p)):null;
  if(!pitcher){pitcher=selectPitcher(defense,s.inning,lead,s.pitchingState,(s.halfState?.bases||[]).filter(Boolean).length);if(!pitcher)throw new Error("No hay lanzadores disponibles: todos están lesionados");}
  gamePitcherId=pitcher.id;pitchingBefore={...(defense.playerStats?.[gamePitcherId]||{})};
  if(s.pendingAtBat&&s.pendingAtBat.pitcherId!==pitcher.id){
   s.pendingAtBat.pitcherId=pitcher.id;
   s.pendingAtBat.dynamicPitching=true;s.pendingAtBat.outcome=null;s.pendingAtBat.pitches=[];
   s.pendingAtBat.pitchIndex=0;
  }
  if(!s.pendingAtBat){
   if(offense.id!==gamecastManagerTeamId(state))maybeUseCpuPinchHitter(offense,pitcher,{userTeamId:gamecastManagerTeamId(state),inning:s.inning,half:s.half,outs:s.halfState.outs,bases:s.halfState.bases,offenseRuns:offense.id===h.id?s.homeRuns:s.awayRuns,defenseRuns:defense.id===h.id?s.homeRuns:s.awayRuns,postseason:!!state.postseason,eliminationGame:!!state.eliminationGame,pinchHitState:s});
   const batter=batterAt(offense);
   if(!batter)throw new Error("No hay bateadores disponibles: todos están lesionados");
   s.pendingAtBat={batterId:batter.id,pitcherId:pitcher.id,outcome:null,pitches:[],pitchIndex:0,balls:0,strikes:0,pitchCount:0,dynamicPitching:true};
  }else if(!playerAvailable(offense.players.find(p=>p.id===s.pendingAtBat.batterId))){
   const replacement=batterAt(offense);
   if(!replacement)throw new Error("No hay bateadores disponibles: todos están lesionados");
   s.pendingAtBat.batterId=replacement.id;
   s.pendingAtBat.dynamicPitching=true;s.pendingAtBat.outcome=null;s.pendingAtBat.pitches=[];
   s.pendingAtBat.pitchIndex=0;
  }
  const pending=s.pendingAtBat,batter=offense.players.find(player=>player.id===pending.batterId),pitchType=pending.dynamicPitching?selectPitchType(pitcher,pending.balls,pending.strikes):null,pitch=pending.dynamicPitching?nextRealPitch(pitcher,batter,pending.balls,pending.strikes,window.PM_RANDOM.next(),pitchType):pending.pitches[pending.pitchIndex++];
  pending.pitchCount++;
  if(pitch==="BALL"){pending.balls++;ps.ballsByPitcher=ps.ballsByPitcher||{};ps.ballsByPitcher[pending.pitcherId]=(ps.ballsByPitcher[pending.pitcherId]||0)+1;}
  else if(pitch==="STRIKE")pending.strikes++;
  else if(pitch==="FOUL")pending.strikes=Math.min(2,pending.strikes+1);
  ps.pitches=(ps.pitches||0)+1;ps.pitchesByPitcher=ps.pitchesByPitcher||{};ps.pitchesByPitcher[pending.pitcherId]=(ps.pitchesByPitcher[pending.pitcherId]||0)+1;
  s.lastPitchEvent={type:pitch,pitchType,pitchLabel:pitchType?ensurePitchRepertoire(pitcher).find(item=>item.id===pitchType)?.label||"Recta":null,pitchSpeed:pitchType?pitchVelocityMph(pitcher,pitchType):null,balls:pending.balls,strikes:pending.strikes,batterId:pending.batterId,pitcherId:pending.pitcherId,inning:s.inning,half:s.half};
  const terminal=pitch==="IN_PLAY"||pitch==="BALL"&&pending.balls===4||pitch==="STRIKE"&&pending.strikes===3;
  if(pending.dynamicPitching&&terminal){if(pitch==="BALL")pending.outcome="BB";else if(pitch==="STRIKE")pending.outcome="SO";else pending.outcome=chooseBattedBallOutcome(calculateOutcomeProbabilities(offense,defense,pitcher,batter));}
  if(!terminal)return {inning:s.inning,half:s.half,homeRuns:s.homeRuns,awayRuns:s.awayRuns,outs:s.halfState.outs,bases:s.halfState.bases.map(p=>p?.name||null),pitch:s.lastPitchEvent,completed:false};
  event=halfInning(offense,defense,s.inning,s.half,s.half==="B"&&s.inning>=9,{
   track:s.track,appeared,homeRuns:s.homeRuns,awayRuns:s.awayRuns,
   homeTeamId:h.id,pitchingState:s.pitchingState,decisionState:s.decisionState,
   strategy:offense.strategy,halfState:s.halfState,stepMode:true,forcedOutcome:pending.outcome,forcedBattedBall:s.forcedBattedBall,forcedBatterId:pending.batterId,forcedPitcherId:pending.pitcherId,pitchCountRecorded:true,forceMissedBaseAppeal:s.forceMissedBaseAppeal===true,postseason:!!state.postseason,eliminationGame:!!state.eliminationGame
  });
  s.pendingAtBat=null;
 }else{
  s.lastPitchEvent=null;s.pendingAtBat=null;
  const lead=defense.id===h.id?s.homeRuns-s.awayRuns:s.awayRuns-s.homeRuns;
  const nextSlot=((Number(offense.battingCursor)||0)%Math.max(1,(offense.lineup||[]).length)+(offense.lineup||[]).length)%Math.max(1,(offense.lineup||[]).length),nextBatter=offense.players.find(p=>p.id===offense.lineup?.[nextSlot]);
  const activePitcher=selectPitcher(defense,s.inning,lead,s.pitchingState,(s.halfState?.bases||[]).filter(Boolean).length,{batter:nextBatter});
  if(!activePitcher)throw new Error("No hay lanzadores disponibles: todos están lesionados");
  gamePitcherId=activePitcher.id;pitchingBefore={...(defense.playerStats?.[gamePitcherId]||{})};
  event=halfInning(offense,defense,s.inning,s.half,s.half==="B"&&s.inning>=9,{
   track:s.track,appeared,homeRuns:s.homeRuns,awayRuns:s.awayRuns,
   homeTeamId:h.id,pitchingState:s.pitchingState,decisionState:s.decisionState,
   strategy:offense.strategy,halfState:s.halfState,stepMode:true,forcedPitcherId:gamePitcherId,forcedBattedBall:s.forcedBattedBall,userTeamId:gamecastManagerTeamId(state),postseason:!!state.postseason,eliminationGame:!!state.eliminationGame,pinchHitState:s
  });
 }
 const pitcherDecision=s.pitchingState?.[defense.id]?.lastDecision;
 if(pitcherDecision){
  const decisionKey=[defense.id,pitcherDecision.inning,pitcherDecision.pitcherId,pitcherDecision.previousPitcherId,pitcherDecision.reason].join(":");
  if(s._lastPitcherDecisionKey!==decisionKey){
   s._lastPitcherDecisionKey=decisionKey;
   const role=pitcherDecision.role||defense.players.find(player=>player.id===pitcherDecision.pitcherId)?.position;
   const description=role==="CP"?"cerrador":role==="SP"?"abridor":pitcherDecision.reason==="relevo largo"?"relevo largo":"setup";
   recordGamecastDecision(s,{type:"pitcher",teamId:defense.id,playerId:pitcherDecision.pitcherId,outgoingId:pitcherDecision.previousPitcherId,inning:pitcherDecision.inning,half:s.half,reason:pitcherDecision.reason,message:"La CPU cambia a "+pitcherDecision.pitcherName+" ("+description+"): "+pitcherDecision.reason+"."});
  }
 }
 if(event.playEvent&&!s.exhibition)maybeInjureDuringPlay(state,s,offense,defense,event);
 if(gamePitcherId){const after=defense.playerStats?.[gamePitcherId]||{},line=s.gamePitching||(s.gamePitching={});line[gamePitcherId]=line[gamePitcherId]||{HA:0,ER:0,UER:0,BB:0,K:0,IPouts:0,inheritedRunsAllowed:0};const day=line[gamePitcherId];if(s.exhibition&&event.playEvent){const play=event.playEvent;day.HA+=["1B","2B","3B","HR"].includes(play.outcome)?1:0;day.ER+=Number(play.earnedRuns)||0;day.BB+=play.outcome==="BB"?1:0;day.K+=(play.outEvents||[]).filter(item=>item.cause==="strikeout").length;day.IPouts+=Math.max(0,(Number(play.outsAfter)||0)-(Number(play.outsBefore)||0));}else{day.HA+=(Number(after.HA)||0)-(Number(pitchingBefore.HA)||0);day.BB+=(Number(after.BB_allowed)||0)-(Number(pitchingBefore.BB_allowed)||0);day.K+=(Number(after.SO_pitch)||0)-(Number(pitchingBefore.SO_pitch)||0);day.IPouts+=(Number(after.IPouts)||0)-(Number(pitchingBefore.IPouts)||0);}}
 if(!s.exhibition&&event.playEvent?.pitcherRunCredits?.length){s.gamePitching=s.gamePitching||{};event.playEvent.pitcherRunCredits.forEach(credit=>{const line=s.gamePitching[credit.pitcherId]||(s.gamePitching[credit.pitcherId]={HA:0,ER:0,UER:0,BB:0,K:0,IPouts:0});line.ER=(Number(line.ER)||0)+(Number(credit.ER)||0);line.UER=(Number(line.UER)||0)+(Number(credit.UER)||0);line.inheritedRunsAllowed=(Number(line.inheritedRunsAllowed)||0)+(Number(credit.inheritedRunsAllowed)||0);});}
 s.appeared=Array.from(appeared);
 if(event.playEvent){s.lastPlay={...event.playEvent,inning:s.inning,half:s.half};s.gameFielding=s.gameFielding||{[h.id]:{E:0},[a.id]:{E:0}};s.gameFielding[defense.id]=s.gameFielding[defense.id]||{E:0};s.gameFielding[defense.id].E+=(event.playEvent.fieldingEvents||[]).filter(item=>item.cause==="error").length;if(event.playEvent.batterId){const line=s.gameBatting[event.playEvent.batterId]||(s.gameBatting[event.playEvent.batterId]={AB:0,H:0,HR:0,BB:0,SO:0});const sacrifice=(event.playEvent.outEvents||[]).find(item=>item.isBatter&&["sacrifice_fly","sacrifice_bunt"].includes(item.cause));if(event.playEvent.outcome!=="BB"&&!sacrifice)line.AB++;if(sacrifice?.cause==="sacrifice_fly")line.SF=(line.SF||0)+1;if(sacrifice?.cause==="sacrifice_bunt")line.SH=(line.SH||0)+1;if(["1B","2B","3B","HR"].includes(event.playEvent.outcome))line.H++;if(event.playEvent.outcome==="HR")line.HR++;if(event.playEvent.outcome==="BB")line.BB++;if(event.playEvent.outcome==="SO")line.SO++;}}
 if(event.appealEvent)s.lastPlay={...event.playEvent,...event.appealEvent,inning:s.inning,half:s.half};
 if(s.half==="T")s.awayRuns+=event.runs;else s.homeRuns+=event.runs;
 s.halfState={outs:event.outs,bases:event.bases,unearnedRunners:event.unearnedRunners,earnedOuts:event.playEvent?.earnedOuts??(Number(s.halfState?.earnedOuts)||event.outs),unearnedAllRuns:!!event.playEvent?.unearnedAllRuns};
 let line=s.linescore[s.linescore.length-1];
 if(s.half==="T"){
  if(!line||line.inning!==s.inning){line={inning:s.inning,away:0,home:0};s.linescore.push(line);}
  line.away+=event.runs;
 }else{
  if(!line||line.inning!==s.inning){line={inning:s.inning,away:0,home:0};s.linescore.push(line);}
  line.home+=event.runs;
 }
 const halfCompleted=event.completed||(s.half==="B"&&s.inning>=9&&s.homeRuns>s.awayRuns);
 if(!halfCompleted)return {inning:s.inning,half:s.half,homeRuns:s.homeRuns,awayRuns:s.awayRuns,outs:event.outs,bases:event.bases.map(p=>p?.name||null),runs:event.runs,battersProcessed:event.battersProcessed,completed:false};
 s.halfState={outs:0,bases:[null,null,null],unearnedRunners:[]};
 const defendingPitching=s.pitchingState?.[defense.id];if(defendingPitching?.runnerPitcherIds)Object.keys(defendingPitching.runnerPitcherIds).forEach(id=>delete defendingPitching.runnerPitcherIds[id]);
 if(s.half==="T"){
  if(s.inning>=9&&s.homeRuns>s.awayRuns)return {result:finishSession(state,s),completed:true};
  s.half="B";
 }else{
  if(s.inning>=9&&s.homeRuns!==s.awayRuns)return {result:finishSession(state,s),completed:true};
  s.inning++;s.half="T";
 }
 return {inning:s.inning,half:s.half,homeRuns:s.homeRuns,awayRuns:s.awayRuns,outs:0,bases:[null,null,null],runs:event.runs,battersProcessed:event.battersProcessed,halfCompleted:true,completed:false};
}
function gamecastSnapshot(session){
 if(!session)return null;
 const half=session.halfState||{},defenseId=session.half==="T"?session.homeId:session.awayId,ps=session.pitchingState?.[defenseId]||{},pitcherId=session.pendingAtBat?.pitcherId||session.lastPitchEvent?.pitcherId||ps.pitcherId;
 return {inning:Number(session.inning)||1,half:session.half,playSequence:Number(session.playSequence)||0,outs:Number(half.outs)||0,bases:(half.bases||[]).map(Boolean),pitcherId,pitches:Number(ps.pitchesByPitcher?.[pitcherId])||0,homeRuns:Number(session.homeRuns)||0,awayRuns:Number(session.awayRuns)||0};
}
function gamecastTiming(session,previous=null){
 if(!session)return {delay:0,reasons:[]};
 const current=gamecastSnapshot(session),before=previous||null,reasons=[];let delay=0;
 const halfChanged=!!before&&(current.inning!==before.inning||current.half!==before.half);
 if(halfChanged){delay+=3000;reasons.push("Cambio de entrada · pausa de 3 segundos");}
 if(halfChanged&&current.inning>before.inning&&current.inning%4===0){delay+=2000;reasons.push("Visita al montículo · pausa de 2 segundos");}
 if(halfChanged&&current.inning===9&&before.inning!==9&&Math.abs(current.homeRuns-current.awayRuns)<=1){delay+=1500;reasons.push("Novena entrada cerrada · pausa de 1,5 segundos");}
 if(session.lastPlay?.outcome==="HR"&&current.playSequence!==before?.playSequence){delay+=2000;reasons.push("Cuadrangular · pausa de 2 segundos");}
 if(current.bases.length===3&&current.bases.every(Boolean)){delay+=1000;reasons.push("Bases llenas · pausa de 1 segundo antes del lanzamiento");}
 return {delay,reasons};
}
function gamecastKeyPause(session,previous=null){
 if(!session)return [];
 const current=gamecastSnapshot(session),before=previous||null,triggers=[],halfChanged=!!before&&(current.inning!==before.inning||current.half!==before.half);
 if(halfChanged&&current.inning>=7&&current.inning<=9)triggers.push({key:"inning:"+current.inning+":"+current.half,reason:"Inicio de la "+current.inning+".ª entrada"});
 const scoreDiff=Math.abs(current.homeRuns-current.awayRuns),previousDiff=before?Math.abs(before.homeRuns-before.awayRuns):null;
 if(scoreDiff===1&&(halfChanged||previousDiff!==1)){const key="close:"+current.inning+":"+current.half+":"+current.playSequence;triggers.push({key,reason:"Partido con diferencia de una carrera"});}
 if(current.pitcherId&&current.pitches>80&&(!before||before.pitcherId!==current.pitcherId||before.pitches<=80))triggers.push({key:"pitcher:"+current.pitcherId+":80",reason:"El lanzador superó los 80 lanzamientos"});
 const basesFull=current.bases.length===3&&current.bases.every(Boolean),wasFull=before?.bases?.length===3&&before.bases.every(Boolean);
 if(basesFull&&!wasFull&&current.outs<2)triggers.push({key:"bases:"+current.inning+":"+current.half+":"+current.playSequence,reason:"Bases llenas con menos de dos outs"});
 return triggers;
}
function advanceGameSession(state,options={}){
 if(state.gamecastEvent==="all-star"){
  const step=advanceAllStarGame(state,options),session=step.session,completed=!!step.eventResult;
  state.gameSession=session;if(completed)state.gamecastEvent="all-star-finished";
  return {...step,roundCompleted:completed,activeGames:completed?0:1,roundResults:[{homeId:session.homeId,awayId:session.awayId,homeRuns:session.homeRuns,awayRuns:session.awayRuns,inning:session.inning,half:session.half,result:session.result,game:session.game}]};
 }
 if(state.gamecastEvent==="postseason")return advancePostseasonGameSession(state,options);
 const games=state.schedule[state.round]||[];
 if(!state.roundSessions?.length){
  if(!state.gameSession)throw new Error("No hay un partido activo");
  const primary=state.gameSession;
  state.roundSessions=games.map(g=>g.home===primary.homeId&&g.away===primary.awayId?primary:createGameSession(state,g));
 }
 const sessions=state.roundSessions,primary=state.gameSession;
 if(!primary)throw new Error("No se encontró tu partido en la jornada");
 if(sessions.every(session=>session.result))throw new Error("La jornada ya terminó");
 const steps=[];
 sessions.forEach(session=>{if(!session.result)steps.push({session,result:advanceSingleGameSession(state,session,!!options.pitchByPitch)});});
 const roundCompleted=sessions.every(session=>!!session.result);
 if(roundCompleted){
  const ordered=games.map(g=>sessions.find(session=>session.homeId===g.home&&session.awayId===g.away)?.result).filter(Boolean);
  state.played[state.round]=ordered;
  if(state.round===APP_CONFIG.GAMES_PER_SEASON-1)finalizeRegularSeasonFinance(state);
  state.round++;
  state.roundPrepared=false;
  evaluateManagerChangesWithHooks(state,"midseason");
  runLifecycleHooks("afterRound",state,ordered,"gamecast");
  checkMidseasonBreak(state);
  addNews(state,"Jornada completada: los diez partidos llegaron a su final.",{round:state.round});
 }
 const primaryStep=steps.find(item=>item.session===primary)?.result;
 return {...(primaryStep||{result:primary.result,completed:true,alreadyFinished:true}),roundCompleted,activeGames:sessions.filter(session=>!session.result).length,roundResults:sessions.map(session=>({homeId:session.homeId,awayId:session.awayId,homeRuns:session.homeRuns,awayRuns:session.awayRuns,inning:session.inning,half:session.half,result:session.result,game:session.game}))};
}
function setStartingPitcher(team,playerId){
 if(!team||!Array.isArray(team.rotation))throw new Error("Equipo sin rotación disponible");
 if(!playerAvailable(team.players.find(p=>p.id===playerId)))throw new Error("Un lanzador lesionado no puede abrir el partido");
 const chosen=team.rotation.indexOf(playerId);
 if(chosen<0)throw new Error("El lanzador elegido no pertenece a la rotación abridora");
 const current=(team.nextStarter||0)%team.rotation.length;
 const first=team.rotation[current];
 team.rotation[current]=playerId;
 team.rotation[chosen]=first;
 team.manualStarterId=playerId;
 return true;
}
function setLineupSlot(team,slot,playerId){
 if(!team||!Number.isInteger(slot)||slot<0||slot>=9)throw new Error("Puesto de alineación inválido");
 const player=team.players.find(p=>p.id===playerId);
 if(!player||player.role!=="position")throw new Error("Solo un jugador de posición puede batear");
 if(!playerAvailable(player))throw new Error("Un jugador lesionado no puede entrar en la alineación");
 if(team.removedPlayers?.includes(playerId))throw new Error("Un jugador sustituido no puede volver al partido");
 const current=team.lineup[slot],other=team.lineup.indexOf(playerId);
 if(other===slot)return true;
 if(other>=0){team.lineup[other]=current;}
 else{
  team.bench=(team.bench||[]).filter(id=>id!==playerId);
  if(current&&!team.bench.includes(current))team.bench.push(current);
 }
 team.lineup[slot]=playerId;
 const starters=team.lineup.map(id=>team.players.find(p=>p.id===id)).filter(Boolean),find=pos=>starters.find(p=>p.position===pos)?.id,outfield=starters.filter(p=>p.position==="OF");
 team.fielding={C:find("C"),"1B":find("1B"),"2B":find("2B"),"3B":find("3B"),SS:find("SS"),LF:outfield[0]?.id,CF:outfield[1]?.id,RF:outfield[2]?.id};
 return true;
}
function standings(s,group=null){
 const rows=s.teams.filter(team=>!group||team.group===group);
 const headToHeadPct=(team,tied)=>{let wins=0,games=0;for(const opponent of tied){if(opponent.id===team.id)continue;const record=team.headToHead?.[opponent.id];wins+=Number(record?.wins)||0;games+=(Number(record?.wins)||0)+(Number(record?.losses)||0);}return games?wins/games:-1;};
 return rows.sort((a,b)=>{
  const recordOrder=(Number(b.wins)||0)-(Number(a.wins)||0)||(Number(a.losses)||0)-(Number(b.losses)||0);
  if(recordOrder)return recordOrder;
  const tied=rows.filter(team=>team.wins===a.wins&&team.losses===a.losses);
  if(tied.length>1){const aPct=headToHeadPct(a,tied),bPct=headToHeadPct(b,tied);if(aPct!==bPct)return bPct-aPct;}
  return ((Number(b.runsFor)||0)-(Number(b.runsAgainst)||0))-((Number(a.runsFor)||0)-(Number(a.runsAgainst)||0))||(Number(b.runsFor)||0)-(Number(a.runsFor)||0)||(Number(a.runsAgainst)||0)-(Number(b.runsAgainst)||0)||String(a.id).localeCompare(String(b.id));
 });
}
function homeRunLeaders(state,count=8){
 const rows=[];
 state.teams.forEach(club=>club.players.filter(p=>p.role==="position").forEach(player=>{
  const stats=playerSeasonStats(state,player.id);
  rows.push({playerId:player.id,playerName:player.name,teamId:club.id,teamName:club.name,HR:Number(stats.HR)||0,AB:Number(stats.AB)||0,power:Number(player.attributes?.power)||50});
 }));
 return rows.sort((a,b)=>b.HR-a.HR||b.AB-a.AB||a.playerName.localeCompare(b.playerName,"es")).slice(0,count);
}
function startMidseasonBreak(state){
 const breakAfter=APP_CONFIG.SERIES_BEFORE_BREAK*APP_CONFIG.GAMES_PER_SERIES;
 if(state.round!==breakAfter)return null;
 if(state.midseasonBreak&&!state.midseasonBreak.completed)return state.midseasonBreak;
 if(state.midseasonBreak?.completed&&state.midseasonBreak.afterGames!==breakAfter){state.midseasonBreakHistory=Array.isArray(state.midseasonBreakHistory)?state.midseasonBreakHistory:[];state.midseasonBreakHistory.push(state.midseasonBreak);state.midseasonBreakHistory=state.midseasonBreakHistory.slice(-20);}
 if(state.midseasonBreak?.afterGames===breakAfter)return state.midseasonBreak;
 const leaders=homeRunLeaders(state,8);
 state.midseasonBreak={season:state.season,afterGames:breakAfter,day:1,phase:"derby",derby:{roundIndex:0,matchupIndex:0,champion:null,history:[],rounds:[{label:"Cuartos de final",matchups:Array.from({length:4},(_,i)=>({id:"qf-"+(i+1),players:[leaders[i].playerId,leaders[7-i].playerId],turns:[{outs:0,HR:0,done:false},{outs:0,HR:0,done:false}],active:0,winner:null,suddenDeath:0}))}]}};
 addNews(state,"Pausa de mitad de temporada: los ocho líderes de jonrones disputarán el Festival de Cuadrangulares.",{round:state.round});
 return state.midseasonBreak;
}

function allStarCandidateScore(state,player,club){
 const st=playerSeasonStats(state,player.id),overall=Number(player.overall)||50;
 if(player.role==="position"){const avg=st.AB?(st.H||0)/st.AB:0;return avg*100+(st.HR||0)*3+(st.RBI||0)*.35+(st.H||0)*.2+(st.SB||0)*.7+(st.BB||0)*.1+overall*.15;}
 const era=st.IPouts?(st.ER||0)*27/st.IPouts:9;
 return Math.max(0,100-era*10)+(st.IPouts||0)*.12+(st.SO_pitch||0)*.15+(st.W||0)*2+overall*.15;
}
function selectAllStarRoster(state,group){
 const candidates=state.teams.filter(t=>t.group===group).flatMap(club=>club.players.map(player=>({player,club,performance:allStarCandidateScore(state,player,club),fan:(Number(player.overall)||50)+club.wins*.12+stableRoll(state.season+":"+player.id+":fans")*20})));
 const choose=role=>{const pool=candidates.filter(x=>x.player.role===role),performance=[...pool].sort((a,b)=>b.performance-a.performance),fans=[...pool].sort((a,b)=>b.fan-a.fan),pRank=new Map(performance.map((x,i)=>[x.player.id,i])),fRank=new Map(fans.map((x,i)=>[x.player.id,i]));return pool.map(x=>({...x,selectionScore:.7*(pool.length-pRank.get(x.player.id))+.3*(pool.length-fRank.get(x.player.id))})).sort((a,b)=>b.selectionScore-a.selectionScore).slice(0,role==="position"?14:11);};
 return [...choose("position"),...choose("pitcher")].map(x=>({playerId:x.player.id,playerName:x.player.name,teamId:x.club.id,teamName:x.club.name,role:x.player.role,position:x.player.position,selectionScore:Number(x.selectionScore.toFixed(3))}));
}
function allStarExhibitionTeam(state,key,roster){
 const entries=roster.map(entry=>{const club=state.teams.find(team=>team.id===entry.teamId),player=club?.players.find(item=>item.id===entry.playerId);return player?{...player,attributes:{...(player.attributes||{})},injury:player.injury?{...player.injury}:undefined}:null;}).filter(Boolean);
 const positionPlayers=entries.filter(player=>player.role==="position"),pitchers=entries.filter(player=>player.role==="pitcher");
 const used=new Set(),pick=predicate=>{const player=positionPlayers.find(item=>!used.has(item.id)&&predicate(item));if(player)used.add(player.id);return player;};
 const catcher=pick(p=>p.position==="C"),first=pick(p=>p.position==="1B"),second=pick(p=>p.position==="2B"),third=pick(p=>p.position==="3B"),short=pick(p=>p.position==="SS");
 const outfield=[0,1,2].map(()=>pick(p=>p.position==="OF")||pick(()=>true));
 const dh=pick(()=>true)||positionPlayers.find(p=>!used.has(p.id));
 const lineup=[catcher,first,second,third,short,...outfield,dh].filter(Boolean).map(p=>p.id);
 const fielding={C:catcher?.id,"1B":first?.id,"2B":second?.id,"3B":third?.id,SS:short?.id,LF:outfield[0]?.id,CF:outfield[1]?.id,RF:outfield[2]?.id};
 const playerStats={};
 entries.forEach(player=>{const source=state.teams.find(team=>team.players.some(item=>item.id===player.id));playerStats[player.id]={...(source?.playerStats?.[player.id]||{})};});
 const strength=entries.length?entries.reduce((sum,p)=>sum+(Number(p.overall)||50),0)/entries.length:50;
 return {id:"allstar-"+key,name:"Selección Grupo "+key,group:key,players:entries,lineup,bench:positionPlayers.filter(p=>!lineup.includes(p.id)).map(p=>p.id),fielding,removedPlayers:[],rotation:pitchers.slice(0,5).map(p=>p.id),bullpen:pitchers.slice(5).map(p=>p.id),nextStarter:0,playerStats,wins:0,losses:0,runsFor:0,runsAgainst:0,strength,strategy:"balanced",stadium:{name:"Estadio de las Estrellas",capacity:15000}};
}
function startAllStarGame(state){
 const event=state.midseasonBreak;if(!event||event.phase!=="all-star")throw new Error("El Juego de Estrellas todavía no está disponible");
 if(event.allStar?.result)throw new Error("El Juego de Estrellas ya se disputó");
 if(event.allStar?.session){const session=event.allStar.session;state.gamecastEvent="all-star";state.gamecastTeams=event.allStar.teams;const user=state.teams.find(team=>team.id===state.userTeamId);state.gamecastUserTeamId="allstar-"+(user?.group==="B"?"B":"A");state.gameSession=session;state.roundSessions=[session];return session;}
 const groups={A:selectAllStarRoster(state,"A"),B:selectAllStarRoster(state,"B")};
 const teams=[allStarExhibitionTeam(state,"A",groups.A),allStarExhibitionTeam(state,"B",groups.B)];
 const exhibitionState={teams,trackStats:false,season:state.season,round:state.round};
 const session=createGameSession(exhibitionState,{home:teams[0].id,away:teams[1].id,series:"Juego de Estrellas",game:1});
 session.track=false;session.exhibition=true;session.extraRunnerRule=true;
 event.allStar={groups,teams,session,result:null,awardsApplied:false};
 state.gamecastEvent="all-star";state.gamecastTeams=teams;const user=state.teams.find(team=>team.id===state.userTeamId);state.gamecastUserTeamId="allstar-"+(user?.group==="B"?"B":"A");state.gameSession=session;state.roundSessions=[session];
 save(state);return session;
}
function finishAllStarEvent(state,event){
 const allStar=event.allStar,session=allStar.session,teams=allStar.teams;
 const candidates=["A","B"].flatMap(key=>allStar.groups[key].map(entry=>{
  const batting=session.gameBatting?.[entry.playerId]||{},pitching=session.gamePitching?.[entry.playerId]||{};
  const score=(Number(batting.HR)||0)*5+(Number(batting.H)||0)*2+(Number(batting.BB)||0)*.4+(Number(pitching.K)||0)*1.2+(Number(pitching.IPouts)||0)*.3-(Number(pitching.ER)||0)*1.5+window.PM_RANDOM.next()*.01;
  return {...entry,group:key,score};
 }));
 const mvp=candidates.sort((a,b)=>b.score-a.score)[0],club=state.teams.find(team=>team.id===mvp.teamId),player=club?.players.find(item=>item.id===mvp.playerId);
 ["A","B"].forEach(key=>allStar.groups[key].forEach(entry=>{const owner=state.teams.find(team=>team.id===entry.teamId),selected=owner?.players.find(item=>item.id===entry.playerId);if(selected)selected.allStarSelections=(selected.allStarSelections||0)+1;}));
 if(player)player.allStarMvp=(player.allStarMvp||0)+1;
 const score={A:session.homeRuns,B:session.awayRuns},linescore=session.linescore.map(row=>({inning:row.inning,A:row.home,B:row.away})),winner=score.A===score.B?"T":score.A>score.B?"A":"B";
 const result={season:state.season,score,winner,innings:session.inning,linescore,mvp:{playerId:mvp.playerId,playerName:mvp.playerName,teamId:mvp.teamId,teamName:mvp.teamName,group:mvp.group}};
 allStar.result=result;allStar.awardsApplied=true;allStar.teams=undefined;allStar.session=undefined;
 event.phase="completed";event.completed=true;
 state.allStarHistory=state.allStarHistory||[];state.allStarHistory.push({groups:allStar.groups,result});
 addNews(state,"Juego de Estrellas: "+(result.winner==="T"?"Empate":"Grupo "+result.winner)+" · "+score.A+"–"+score.B+". MVP: "+(player?.name||mvp.playerName)+". La temporada regular se reanuda.",{playerIds:[mvp.playerId],round:state.round});
 return result;
}
function advanceAllStarGame(state,options={}){
 const event=state.midseasonBreak;if(!event||event.phase!=="all-star")throw new Error("El Juego de Estrellas todavía no está disponible");
 const session=event.allStar?.session||startAllStarGame(state),allStar=event.allStar;session.extraRunnerRule=true;
 const wrapper={teams:allStar.teams,season:state.season,round:state.round,trackStats:false};
 let step={session};
 if(!session.result&&session.inning>=13&&session.half==="T"&&session.homeRuns===session.awayRuns&&!session.pendingAtBat&&(session.halfState?.outs||0)===0&&!(session.halfState?.bases||[]).some(Boolean)){session.inning=Math.max(9,session.inning-1);session.result=finishSession(wrapper,session);session.result.winner="T";session.result.tied=true;}
 else step=advanceSingleGameSession(wrapper,session,options.pitchByPitch!==false);
 let result=null;if(session.result)result=finishAllStarEvent(state,event);
 save(state);return {...step,eventResult:result,session};
}
function simulateAllStarGame(state){
 const event=state.midseasonBreak;if(event?.allStar?.result)throw new Error("El Juego de Estrellas ya se disputó");
 if(!event||event.phase!=="all-star")throw new Error("El Juego de Estrellas todavía no está disponible");
 startAllStarGame(state);let guard=0;
 while(!event.allStar?.result&&guard++<1000)advanceAllStarGame(state,{pitchByPitch:false});
 if(!event.allStar?.result)throw new Error("La simulación del Juego de Estrellas no pudo completarse");
 return event.allStar.result;
}
function currentDerbyTurn(state){
 const event=state.midseasonBreak;if(!event||event.phase!=="derby")return null;
 const round=event.derby.rounds[event.derby.roundIndex],match=round?.matchups[event.derby.matchupIndex];
 if(!match)return null;
 const playerId=match.players[match.active],club=state.teams.find(t=>t.players.some(p=>p.id===playerId));
 return {match,player:club?.players.find(p=>p.id===playerId),team:club,turn:match.turns[match.active],round:round.label};
}
function derbyHomeRunChance(power){
 const numeric=power==null?50:Number(power);
 const rating=clamp(Number.isFinite(numeric)?numeric:50,0,100);
 return clamp(.34+(rating-50)*.0025,.25,.50);
}
function derbyAction(state,action){
 const current=currentDerbyTurn(state);if(!current)throw new Error("No hay turno activo del Festival de Cuadrangulares");
 if(action==="take")return {taken:true,outs:current.turn.outs,HR:current.turn.HR};
 if(action!=="swing")throw new Error("Acción de festival no válida");
 const rawPower=current.player?.attributes?.power,power=rawPower==null?50:Number(rawPower),chance=derbyHomeRunChance(power),homerun=window.PM_RANDOM.next()<chance;
 if(homerun)current.turn.HR++;else current.turn.outs++;
 if(current.turn.outs>=10)current.turn.done=true;
 const event=state.midseasonBreak,derby=event.derby,round=derby.rounds[derby.roundIndex],match=current.match;
 let turnComplete=current.turn.done,matchComplete=false,champion=null;
 if(turnComplete&&match.active===0){match.active=1;}
 else if(turnComplete&&match.active===1){
  const [a,b]=match.turns;
  if(a.HR===b.HR){
   match.suddenDeath++;match.turns=[{outs:0,HR:0,done:false},{outs:0,HR:0,done:false}];match.active=0;
  }else{
   match.winner=match.players[a.HR>b.HR?0:1];matchComplete=true;
   derby.history.push({round:round.label,matchup:match.id,players:match.players.slice(),scores:[a.HR,b.HR],winner:match.winner,suddenDeath:match.suddenDeath});
   derby.matchupIndex++;
   if(derby.matchupIndex>=round.matchups.length){
    const winners=round.matchups.map(x=>x.winner);
    if(winners.length===1){derby.champion=winners[0];event.phase="all-star";event.day=2;champion=derby.champion;const winnerClub=state.teams.find(t=>t.players.some(p=>p.id===champion)),winnerPlayer=winnerClub?.players.find(p=>p.id===champion);if(winnerPlayer)winnerPlayer.derbyTitles=(winnerPlayer.derbyTitles||0)+1;state.derbyHistory=state.derbyHistory||[];state.derbyHistory.push({season:state.season,champion,playerName:winnerPlayer?.name,teamId:winnerClub?.id,teamName:winnerClub?.name});addNews(state,"¡"+winnerPlayer?.name+" gana el Festival de Cuadrangulares!",{teamIds:winnerClub?[winnerClub.id]:[],playerIds:winnerPlayer?[winnerPlayer.id]:[],round:state.round});}
    else{
     const nextLabel=derby.roundIndex===0?"Semifinales":"Gran final";
     const nextMatchups=[];for(let i=0;i<winners.length;i+=2)nextMatchups.push({id:"r"+(derby.roundIndex+2)+"-"+(nextMatchups.length+1),players:[winners[i],winners[i+1]],turns:[{outs:0,HR:0,done:false},{outs:0,HR:0,done:false}],active:0,winner:null,suddenDeath:0});
     derby.roundIndex++;derby.matchupIndex=0;derby.rounds.push({label:nextLabel,matchups:nextMatchups});
    }
   }
  }
 }
 save(state);
 return {taken:false,homerun,outs:current.turn.outs,HR:current.turn.HR,turnComplete,matchComplete,champion,suddenDeath:match.suddenDeath};
}
function startDerbyGamecast(state){
 const event=state.midseasonBreak;if(!event||event.phase!=="derby")throw new Error("El Festival de Cuadrangulares no está activo");
 state.gamecastEvent="derby";state.gamecastEventResult=null;state.gamecastTeams=null;state.gameSession=null;state.roundSessions=[];
 save(state);return {season:state.season,rounds:event.derby.rounds.length};
}
function advanceDerbyGamecast(state){
 const event=state.midseasonBreak;if(state.gamecastEvent!=="derby"||!event||event.phase!=="derby")throw new Error("No hay un Festival de Cuadrangulares en Gamecast");
 const step=derbyAction(state,"swing"),completed=event.phase!=="derby";
 if(completed){state.gamecastEvent="derby-finished";state.gamecastEventResult=state.derbyHistory?.at(-1)||{season:state.season,champion:event.derby.champion};}
 save(state);return {...step,completed,round:event.derby.rounds[event.derby.roundIndex]?.label||"Finalizado"};
}
function simulateDerby(state){
 const event=state.midseasonBreak;if(!event||event.phase!=="derby")throw new Error("El Festival de Cuadrangulares no está activo");
 let actions=0;while(event.phase==="derby"&&actions++<10000)derbyAction(state,"swing");
 if(event.phase==="derby")throw new Error("El Festival superó el límite de turnos de simulación");
 save(state);return {champion:event.derby.champion,history:event.derby.history.slice(),actions};
}
function checkMidseasonBreak(state){return startMidseasonBreak(state);}
function teamCurrentStreak(state,teamId){
 const team=state?.teams?.find(item=>item.id===teamId);
 if(!team||!Array.isArray(state.schedule)||!state.played||typeof state.played!=="object")return {teamId,type:null,count:0,label:"Sin partidos",lastResults:[],played:0};
 const outcomes=[];
 const rounds=Object.keys(state.played).map(Number).filter(Number.isInteger).sort((a,b)=>a-b);
 // Una racha no puede saltarse jornadas ausentes, incompletas o con marcadores inválidos.
 // La secuencia válida de una temporada debe comenzar en la primera jornada.
 if(rounds.length&&rounds[0]===0){
  for(let position=0;position<rounds.length;position++){
   const round=rounds[position];
   if(round!==position)break;
   const games=state.schedule[round],results=state.played[round];
   if(!Array.isArray(games)||games.length!==10||!Array.isArray(results)||results.length!==games.length)break;
   const valid=results.every(result=>result&&Number.isFinite(Number(result.homeRuns))&&Number.isFinite(Number(result.awayRuns))&&Number(result.homeRuns)!==Number(result.awayRuns));
   if(!valid)break;
   games.forEach((game,index)=>{
    if(game.home!==teamId&&game.away!==teamId)return;
    const result=results[index];
    const won=game.home===teamId?Number(result.homeRuns)>Number(result.awayRuns):Number(result.awayRuns)>Number(result.homeRuns);
    outcomes.push(won?"W":"L");
   });
  }
 }
 if(!outcomes.length)return {teamId,type:null,count:0,label:"Sin partidos",lastResults:[],played:0};
 const type=outcomes[outcomes.length-1];let count=0;
 for(let i=outcomes.length-1;i>=0&&outcomes[i]===type;i--)count++;
 return {teamId,type,count,label:(type==="W"?"Racha de victorias: ":"Racha de derrotas: ")+count,lastResults:outcomes.slice(-5),played:outcomes.length};
}
function simulateRound(s){
  if(s.roundSessions?.some(session=>!session.result)||s.gameSession&&!s.gameSession.result&&!s.roundSessions?.length)throw new Error("Termina la jornada en curso antes de simular otra fecha");
  if(s.midseasonBreak&&!s.midseasonBreak.completed)return null;
  if(s.round>=s.schedule.length)return null;
  runLifecycleHooks("beforeRound",s,"simulation");
  prepareRound(s);
  const games=s.schedule[s.round],results=games.map(g=>play(s,g));
  s.played[s.round]=results;s.roundSessions=games.map((g,i)=>({homeId:g.home,awayId:g.away,homeRuns:results[i].homeRuns,awayRuns:results[i].awayRuns,inning:results[i].innings,game:g,result:results[i]}));
  if(s.round===APP_CONFIG.GAMES_PER_SEASON-1)finalizeRegularSeasonFinance(s);
   s.round++;s.roundPrepared=false;evaluateManagerChangesWithHooks(s,"midseason");runLifecycleHooks("afterRound",s,results,"simulation");if(s.round===APP_CONFIG.SERIES_BEFORE_BREAK*APP_CONFIG.GAMES_PER_SERIES)startMidseasonBreak(s);
  addNews(s,"Jornada "+s.round+" completada: los diez partidos finalizaron.",{category:"results",round:s.round,stage:"temporada regular"});return results;
}

function playoffSeries(id,group,high,low,bestOf,round){
 return {id,group,highSeed:high.id,lowSeed:low.id,bestOf,round,highWins:0,lowWins:0,games:[],winner:null};
}
function startPlayoffs(s){
 if(s.round!==APP_CONFIG.GAMES_PER_SEASON)throw new Error("La temporada regular debe completar "+APP_CONFIG.GAMES_PER_SEASON+" partidos");
 if(s.postseason)throw new Error("Los playoffs ya comenzaron");
 const series=["A","B"].flatMap(group=>{
  const ranked=standings(s,group);
  return [
   playoffSeries("qf-"+group+"-1",group,ranked[0],ranked[3],5,"Cuartos de final"),
   playoffSeries("qf-"+group+"-2",group,ranked[1],ranked[2],5,"Cuartos de final")
  ];
 });
 s.postseason={round:"Cuartos de final",series,champion:null,history:[],format:"eight-team-cross-group"};
 addNews(s,"¡Comienzan los playoffs! Ocho equipos, cuatro por grupo, buscan el campeonato nacional.",{round:null,stage:"playoffs"});
 return s.postseason;
}
function clonePlayerStats(stats){if(typeof structuredClone==="function")return structuredClone(stats||{});return Object.fromEntries(Object.entries(stats||{}).map(([playerId,line])=>[playerId,line&&typeof line==="object"?{...line}:line]));}
function startPostseasonGameSession(state,id){
 const postseason=state.postseason;if(!postseason||postseason.champion)throw new Error("No hay playoffs activos");
 if(state.gamecastEvent==="postseason"&&state.gameSession&&!state.gameSession.result&&state.gamecastSeriesId!==id)throw new Error("Termina el partido de playoffs que está en curso antes de iniciar otro.");
 const series=postseason.series.find(item=>item.id===id);if(!series||series.winner)throw new Error("Serie no disponible");
 if(state.gamecastEvent==="postseason"&&state.gamecastSeriesId===id&&state.gameSession&&!state.gameSession.result)return state.gameSession;
 const n=series.games.length+1,bestOf=series.bestOf,highHome=bestOf===3?n<=2:bestOf===5?(n<=2||n===5):(n<=2||n===6||n===7);
 const homeId=highHome?series.highSeed:series.lowSeed,awayId=highHome?series.lowSeed:series.highSeed;
 const originals=[state.teams.find(team=>team.id===homeId),state.teams.find(team=>team.id===awayId)];
 if(originals.some(team=>!team))throw new Error("No se encontraron los equipos de la serie");
 originals.forEach(team=>{team.players.filter(player=>player.role==="pitcher").forEach(player=>{player.pitchingFatigue=clamp((Number(player.pitchingFatigue)||0)-8,0,100);});});
 recoverPlayerInjuries(originals);originals.forEach(team=>managerReady(team,state.season));
 const teams=originals.map(team=>({...team,playerStats:clonePlayerStats(team.playerStats),lineup:(team.lineup||[]).slice(),fielding:{...(team.fielding||{})},bench:(team.bench||[]).slice(),bullpen:(team.bullpen||[]).slice(),rotation:(team.rotation||[]).slice(),removedPlayers:[]}));
 const need=Math.floor(bestOf/2)+1,eliminationGame=series.highWins>=need-1||series.lowWins>=need-1;
 const wrapper={teams,trackStats:true,trackRivalries:false,postseason:true,eliminationGame,round:APP_CONFIG.GAMES_PER_SEASON+n,season:state.season,userTeamId:state.userTeamId,played:{},roundSessions:[]};
 const session=createGameSession(wrapper,{home:homeId,away:awayId,series:series.round,game:n});
 recordStarterSkipEvents(session,teams);
 session.pitchingState.postseason=true;session.pitchingState.eliminationGame=eliminationGame;session.postseason=true;session.eliminationGame=eliminationGame;
 state.gamecastEvent="postseason";state.gamecastSeriesId=id;state.gamecastTeams=teams;state.gamecastWrapper=wrapper;state.gamecastUserTeamId=state.userTeamId;state.gameSession=session;state.roundSessions=[session];
 save(state);return session;
}
function advancePostseasonGameSession(state,options={}){
 const session=state.gameSession,wrapper=state.gamecastWrapper;
 if(!session||session.result||!wrapper)throw new Error("No hay un partido de playoffs activo");
 state.gamecastTeams=wrapper.teams;
 const step=advanceSingleGameSession(wrapper,session,!!options.pitchByPitch);
 if(session.result){
  const postseason=state.postseason,series=postseason?.series.find(item=>item.id===state.gamecastSeriesId);
  if(!series)throw new Error("La serie de playoffs ya no está disponible");
  const homeId=session.homeId,awayId=session.awayId;
  recordRivalryGame(state,homeId,awayId,session.result.homeRuns,session.result.awayRuns,"playoffs",`playoffs:${state.season}:${series.id}:${series.games.length+1}`);
  postseason.playerStats=postseason.playerStats&&typeof postseason.playerStats==="object"?postseason.playerStats:{};
  // El Gamecast usa copias de clubes; conserva también la carga reciente del bullpen en la serie.
  wrapper.teams.forEach(tempClub=>{const original=state.teams.find(team=>team.id===tempClub.id);if(original){original.recentPitcherUsage=tempClub.recentPitcherUsage||original.recentPitcherUsage||{};tempClub.players.forEach(player=>{const live=original.players.find(item=>item.id===player.id);if(live&&Array.isArray(player.recentFormGames))live.recentFormGames=player.recentFormGames;});}});
  wrapper.teams.forEach(tempClub=>{
   const original=state.teams.find(team=>team.id===tempClub.id);if(!original)return;
   tempClub.players.forEach(player=>{
    const before=original.playerStats?.[player.id]||{},after=tempClub.playerStats?.[player.id]||{},delta={};
    Object.keys(after).forEach(key=>{const amount=(Number(after[key])||0)-(Number(before[key])||0);if(amount>0)delta[key]=amount;});
    if(!Object.keys(delta).length)return;
    const live=original.players.find(item=>item.id===player.id);if(!live)return;
    live.postseasonStats=live.postseasonStats&&typeof live.postseasonStats==="object"?live.postseasonStats:{};
    original.playerStats=original.playerStats&&typeof original.playerStats==="object"?original.playerStats:{};
    original.playerStats[player.id]=original.playerStats[player.id]||{};
    if(!live.postseasonStatsIntegrated){
     Object.entries(live.postseasonStats).forEach(([key,value])=>{original.playerStats[player.id][key]=(Number(original.playerStats[player.id][key])||0)+(Number(value)||0);});
     live.postseasonStatsIntegrated=true;
    }
    Object.entries(delta).forEach(([key,amount])=>{original.playerStats[player.id][key]=(Number(original.playerStats[player.id][key])||0)+amount;live.postseasonStats[key]=(Number(live.postseasonStats[key])||0)+amount;});
    postseason.playerStats[player.id]=postseason.playerStats[player.id]||{teamId:original.id,season:state.season,stats:{}};
    const line=postseason.playerStats[player.id].stats;Object.entries(delta).forEach(([key,amount])=>{line[key]=(Number(line[key])||0)+amount;});
   });
  });
  const home=state.teams.find(team=>team.id===homeId),away=state.teams.find(team=>team.id===awayId);
  advanceStarterRotation(home,session.pitchingState);advanceStarterRotation(away,session.pitchingState);
  const highName=state.teams.find(team=>team.id===series.highSeed).name;
  if(session.result.winner===highName)series.highWins++;else series.lowWins++;
  series.games.push(session.result);const need=Math.floor(series.bestOf/2)+1;
  if(series.highWins===need||series.lowWins===need)series.winner=series.highWins===need?series.highSeed:series.lowSeed;
  addNews(state,session.result.winner+" gana el juego "+series.games.length+" de "+series.round+".",{teamIds:[homeId,awayId],round:null,stage:series.round});
  state.gamecastWrapper=null;save(state);
 }
 return {...step,roundCompleted:!!session.result,activeGames:session.result?0:1,roundResults:[{homeId:session.homeId,awayId:session.awayId,homeRuns:session.homeRuns,awayRuns:session.awayRuns,inning:session.inning,half:session.half,result:session.result,game:session.game}]};
}
function simulatePostseasonGame(s,id){
 const p=s.postseason;if(!p||p.champion)throw new Error("No hay playoffs activos");
 if(s.gamecastEvent==="postseason"&&s.gameSession&&!s.gameSession.result)throw new Error("Termina el partido de playoffs que está en curso antes de simular otro.");
 const q=p.series.find(x=>x.id===id);if(!q||q.winner)throw new Error("Serie no disponible");
 const n=q.games.length+1,b=q.bestOf;
 const highHome=b===3?n<=2:b===5?(n<=2||n===5):(n<=2||n===6||n===7);
 const homeId=highHome?q.highSeed:q.lowSeed,awayId=highHome?q.lowSeed:q.highSeed;
 const h=s.teams.find(t=>t.id===homeId),a=s.teams.find(t=>t.id===awayId);
 [h,a].forEach(team=>team.players.filter(player=>player.role==="pitcher").forEach(player=>{player.pitchingFatigue=clamp((Number(player.pitchingFatigue)||0)-8,0,100);}));
 recoverPlayerInjuries([h,a]);
 // Asegura que el objeto del manager exista antes de compartir referencias con las copias del juego.
 managerReady(h,s.season);managerReady(a,s.season);
 const seriesWinsNeeded=Math.floor(b/2)+1,eliminationGame=q.highWins>=seriesWinsNeeded-1||q.lowWins>=seriesWinsNeeded-1;
 const temp={trackStats:true,trackRivalries:false,postseason:true,eliminationGame,round:APP_CONFIG.GAMES_PER_SEASON+n,season:s.season,userTeamId:s.userTeamId,teams:[{...h,playerStats:clonePlayerStats(h.playerStats),wins:h.wins,losses:h.losses,runsFor:h.runsFor,runsAgainst:h.runsAgainst},{...a,playerStats:clonePlayerStats(a.playerStats),wins:a.wins,losses:a.losses,runsFor:a.runsFor,runsAgainst:a.runsAgainst}]};
 const result=play(temp,{home:homeId,away:awayId,series:n,game:n});
 // El historial de carga del bullpen debe sobrevivir entre juegos de la misma serie.
 temp.teams.forEach(tempClub=>{const original=s.teams.find(team=>team.id===tempClub.id);if(original)original.recentPitcherUsage=tempClub.recentPitcherUsage||original.recentPitcherUsage||{};});
 recordRivalryGame(s,homeId,awayId,result.homeRuns,result.awayRuns,"playoffs",`playoffs:${s.season}:${q.id}:${n}`);
 // play() trabaja sobre copias de las estadísticas regulares; solo copiamos sus deltas a playoffs.
 p.playerStats=p.playerStats&&typeof p.playerStats==="object"?p.playerStats:{};
 temp.teams.forEach(tempClub=>{
  const original=s.teams.find(team=>team.id===tempClub.id);
  if(!original)return;
  tempClub.players.forEach(player=>{
   const before=original.playerStats?.[player.id]||{},after=tempClub.playerStats?.[player.id]||{},delta={};
   Object.keys(after).forEach(key=>{const amount=(Number(after[key])||0)-(Number(before[key])||0);if(amount>0)delta[key]=amount;});
   if(!Object.keys(delta).length)return;
   const live=original.players.find(item=>item.id===player.id);
   if(!live)return;
   live.postseasonStats=live.postseasonStats&&typeof live.postseasonStats==="object"?live.postseasonStats:{};
   original.playerStats=original.playerStats&&typeof original.playerStats==="object"?original.playerStats:{};
   original.playerStats[player.id]=original.playerStats[player.id]||{};
   // Migra una sola vez los playoffs históricos separados antes de integrar el nuevo delta.
   if(!live.postseasonStatsIntegrated){
    Object.entries(live.postseasonStats).forEach(([key,value])=>{original.playerStats[player.id][key]=(Number(original.playerStats[player.id][key])||0)+(Number(value)||0);});
    live.postseasonStatsIntegrated=true;
   }
   Object.entries(delta).forEach(([key,amount])=>{
    original.playerStats[player.id][key]=(Number(original.playerStats[player.id][key])||0)+amount;
    live.postseasonStats[key]=(Number(live.postseasonStats[key])||0)+amount;
   });
   p.playerStats[player.id]=p.playerStats[player.id]||{teamId:original.id,season:s.season,stats:{}};
   const line=p.playerStats[player.id].stats;
   Object.entries(delta).forEach(([key,amount])=>{line[key]=(Number(line[key])||0)+amount;});
  });
 });
 advanceStarterRotation(h,temp.pitchingState);advanceStarterRotation(a,temp.pitchingState);
 const highName=s.teams.find(t=>t.id===q.highSeed).name;
 if(result.winner===highName)q.highWins++;else q.lowWins++;
 q.games.push(result);
 const need=Math.floor(b/2)+1;
 if(q.highWins===need||q.lowWins===need)q.winner=q.highWins===need?q.highSeed:q.lowSeed;
 addNews(s,result.winner+" gana el juego "+n+" de "+q.round+".",{teamIds:[homeId,awayId],round:null,stage:q.round});
 save(s);return result;
}
function advancePostseason(s){
 const p=s.postseason;if(!p||p.champion||p.series.some(x=>!x.winner))return false;
 if(p.round==="Cuartos de final"){
  p.round="Semifinales";
  p.series=["A","B"].map(group=>{
   const upper=p.series.find(x=>x.id==="qf-"+group+"-1"),lower=p.series.find(x=>x.id==="qf-"+group+"-2");
   return playoffSeries("sf-"+group,group,s.teams.find(t=>t.id===upper.winner),s.teams.find(t=>t.id===lower.winner),5,"Semifinal");
  });
 }else if(p.round==="Wild Card"){
  // Compatibilidad: permite terminar una postemporada antigua que ya estaba en curso al actualizar.
  p.round="Semifinales";
  p.series=["A","B"].map(group=>{const wc=p.series.find(x=>x.group===group),rank=standings(s,group);return playoffSeries("sf-"+group,group,rank[0],s.teams.find(t=>t.id===wc.winner),5,"Semifinal");});
 }else if(p.round==="Semifinales"){
  const a=p.series.find(x=>x.group==="A"),b=p.series.find(x=>x.group==="B");
  p.round="Gran Final";p.series=[playoffSeries("final","Nacional",s.teams.find(t=>t.id===a.winner),s.teams.find(t=>t.id===b.winner),7,"Gran Final")];
 }else if(p.round==="Gran Final"){
  const final=p.series[0],championId=final.winner,runnerUpId=championId===final.highSeed?final.lowSeed:final.highSeed;
  const champion=s.teams.find(t=>t.id===championId),runnerUp=s.teams.find(t=>t.id===runnerUpId);
  p.champion=championId;p.round="Campeón";
  const championManager=managerReady(champion,s.season);
  s.championsHistory=Array.isArray(s.championsHistory)?s.championsHistory:[];
  if(!s.championsHistory.some(item=>item.season===s.season)){
   championManager.career.championships++;
   if(!championManager.career.championshipSeasons.includes(s.season))championManager.career.championshipSeasons.push(s.season);
   const championWins=championId===final.highSeed?final.highWins:final.lowWins;
   const runnerUpWins=championId===final.highSeed?final.lowWins:final.highWins;
   s.championsHistory.push({season:s.season,championId,championName:champion.name,runnerUpId,runnerUpName:runnerUp.name,championWins,runnerUpWins});
  }
  archivePostseasonFinance(s);
  addNews(s,"¡"+champion.name+" es campeón nacional!",{teamIds:[champion.id,runnerUp.id],round:null,stage:"Gran Final"});
 }
 save(s);return true;
}
function simulatePostseasonSeries(s,id){
 let result=null,q=s.postseason&&s.postseason.series.find(x=>x.id===id);
 if(!q||q.winner)return null;
 while(!q.winner)result=simulatePostseasonGame(s,id);
 return result;
}
function migrateSchedule(state){if(!state||!Array.isArray(state.schedule))return state;if(state.schedule.length===76){state.legacySeasonLength=76;const legacy=state.schedule,seasonStart=seasonStartDate(Number(state.season)||PM_DATA.season);legacy.forEach((games,index)=>{const seriesIndex=Math.floor(index/APP_CONFIG.GAMES_PER_SERIES),gameNo=index%APP_CONFIG.GAMES_PER_SERIES,weekOffset=seriesIndex+(seriesIndex>=10?1:0),date=new Date(seasonStart.getTime()+(weekOffset*7+gameNo)*86400000).toISOString().slice(0,10);(games||[]).forEach(game=>{game.date=game.date||date;game.startTime=game.startTime||"18:00";});});state.schedule=schedule(state.teams,Number(state.season)||PM_DATA.season);legacy.forEach((games,index)=>(games||[]).forEach((game,gameIndex)=>{const target=state.schedule[index]?.[gameIndex];if(target){target.date=game.date;target.startTime=game.startTime;}}));}state.midseasonBreakHistory=Array.isArray(state.midseasonBreakHistory)?state.midseasonBreakHistory:[];return state;}
function save(s){
 const warning=typeof document!=="undefined"&&document.getElementById("save-warning");
 const write=()=>localStorage.setItem(KEY,JSON.stringify(s));
 const isQuotaError=error=>!!error&&(error.name==="QuotaExceededError"||error.name==="NS_ERROR_DOM_QUOTA_REACHED"||error.code===22||error.code===1014);
 try{
  normalizeNews(s);
  try{write();}
  catch(error){
   if(!isQuotaError(error)||!Array.isArray(s.newsArchive)||!s.newsArchive.length)throw error;
   let recovered=false;
   // Las noticias antiguas son el único historial prescindible para recuperar espacio.
   // Se conservan íntegros calendario, resultados, plantillas, estadísticas y temporada.
   while(s.newsArchive.length){
    const removeCount=Math.max(1,Math.ceil(s.newsArchive.length/2));
    s.newsArchive.splice(0,removeCount);
    try{write();recovered=true;break;}
    catch(retryError){if(!isQuotaError(retryError))throw retryError;}
   }
   if(!recovered)throw error;
   if(warning){warning.textContent="Se recuperó espacio de almacenamiento compactando noticias antiguas. Tu temporada, resultados y plantillas se guardaron.";warning.hidden=false;}
   return true;
  }
  if(warning)warning.hidden=true;
  return true;
 }catch(e){
  console.warn("No se pudo guardar la partida",e);
  if(warning){warning.textContent="No se pudo guardar la partida en este dispositivo. El almacenamiento puede estar lleno. Exporta una copia JSON y libera espacio antes de continuar.";warning.hidden=false;}
  return false;
 }
}
function sanitizeGameSessions(saved){
 const discarded=[];
 if(!saved||typeof saved!=="object"||Array.isArray(saved))return {discarded};
 const validInContext=(session,teams)=>{
  if(!session||typeof session!=="object"||Array.isArray(session))return false;
  const clubs=Array.isArray(teams)?teams:[];
  const byId=new Map(clubs.filter(team=>team&&typeof team.id==="string").map(team=>[team.id,team]));
  if(!byId.has(session.homeId)||!byId.has(session.awayId)||session.homeId===session.awayId)return false;
  const playerIds=new Set(clubs.flatMap(team=>(Array.isArray(team.players)?team.players:[]).map(player=>player?.id).filter(id=>typeof id==="string")));
  if(session.lineupSnapshots&&[session.homeId,session.awayId].some(id=>{
   const snap=session.lineupSnapshots?.[id];
   return !snap||!Array.isArray(snap.lineup)||snap.lineup.some(playerId=>!playerIds.has(playerId))||
    !snap.fielding||Object.values(snap.fielding).some(playerId=>!playerIds.has(playerId));
  }))return false;
  const pitching=session.pitchingState;
  if(pitching&&Object.entries(pitching).some(([teamId,info])=>
   !byId.has(teamId)||!info||typeof info!=="object"||
   (info.pitcherId!=null&&!playerIds.has(info.pitcherId))||
   (Array.isArray(info.used)&&info.used.some(id=>!playerIds.has(id)))||
   (info.runnerPitcherIds&&Object.values(info.runnerPitcherIds).some(id=>!playerIds.has(id)))
  ))return false;
  const runnerIds=(session.halfState?.bases||[]).filter(Boolean).map(runner=>runner.id);
  if(runnerIds.some(id=>!playerIds.has(id)))return false;
  for(const key of ["batterId","pitcherId"]){
   const id=session.pendingAtBat?.[key];if(id!=null&&!playerIds.has(id))return false;
  }
  return true;
 };
 const structurallyValid=session=>validateGameSessions({...saved,roundSessions:[],gameSession:session,midseasonBreak:null,gamecastEvent:null,gamecastWrapper:null});
 const discard=(label)=>discarded.push(label);
 if("roundSessions" in saved&&!Array.isArray(saved.roundSessions)){discard("liga · lista de sesiones");saved.roundSessions=[];}
 if(Array.isArray(saved.roundSessions)){
  const roundTeams=saved.gamecastEvent==="all-star"?saved.midseasonBreak?.allStar?.teams:saved.gamecastEvent==="postseason"?saved.gamecastWrapper?.teams:saved.teams;
  const kept=saved.roundSessions.filter((session,index)=>{
   const valid=structurallyValid(session)&&validInContext(session,roundTeams);
   if(!valid)discard("liga · sesión "+(index+1));
   return valid;
  });
  saved.roundSessions=kept;
 }
 if(saved.gameSession){
  const postseason=saved.gamecastEvent==="postseason";
  const special=saved.gamecastEvent==="all-star";
  const teams=postseason?saved.gamecastWrapper?.teams:special?saved.midseasonBreak?.allStar?.teams:saved.teams;
  const valid=structurallyValid(saved.gameSession)&&validInContext(saved.gameSession,teams);
  if(!valid){
   discard(postseason?"playoffs":special?"Juego de Estrellas":"liga");
   saved.gameSession=null;
   if(postseason){
    saved.roundSessions=[];saved.gamecastWrapper=null;saved.gamecastTeams=null;saved.gamecastEvent=null;saved.gamecastSeriesId=null;
   }else if(special){
    saved.roundSessions=[];saved.gamecastTeams=null;saved.gamecastEvent=null;
   }
  }
 }
 const allStar=saved.midseasonBreak?.allStar;
 if(allStar?.session){
  const valid=structurallyValid(allStar.session)&&validInContext(allStar.session,allStar.teams);
  if(!valid){
   discard("Juego de Estrellas");
   delete allStar.session;delete allStar.teams;
   if(saved.gamecastEvent==="all-star"){saved.gameSession=null;saved.roundSessions=[];saved.gamecastTeams=null;saved.gamecastEvent=null;}
  }
 }
 if(saved.gamecastEvent==="postseason"&&!saved.gameSession){
  saved.gamecastEvent=null;saved.gamecastWrapper=null;saved.gamecastTeams=null;saved.gamecastSeriesId=null;saved.roundSessions=[];
 }
 return {discarded};
}
function validateGameSessions(saved){
 if(!saved||typeof saved!=="object"||Array.isArray(saved))return false;
 const validSession=session=>{
  if(!session||typeof session!=="object"||Array.isArray(session)||typeof session.homeId!=="string"||!session.homeId.trim()||typeof session.awayId!=="string"||!session.awayId.trim()||session.homeId===session.awayId)return false;
  if("inning" in session&&(!Number.isInteger(session.inning)||session.inning<1||session.inning>30))return false;
  if("half" in session&&!["T","B"].includes(session.half))return false;
  for(const key of ["homeRuns","awayRuns"])if(key in session&&(!Number.isFinite(session[key])||session[key]<0))return false;
  if("linescore" in session&&(!Array.isArray(session.linescore)||session.linescore.some(row=>!row||typeof row!=="object"||Array.isArray(row))))return false;
  if("pendingAtBat" in session&&session.pendingAtBat!==null&&(!session.pendingAtBat||typeof session.pendingAtBat!=="object"||Array.isArray(session.pendingAtBat)))return false;
  if("result" in session&&session.result!==null&&(!session.result||typeof session.result!=="object"||Array.isArray(session.result)))return false;
  if("pitchingState" in session){
   const pitching=session.pitchingState;
   if(!pitching||typeof pitching!=="object"||Array.isArray(pitching))return false;
   if(Object.values(pitching).some(teamState=>!teamState||typeof teamState!=="object"||Array.isArray(teamState)))return false;
  }
  // A malformed half-inning can make load() fail while restoring runner pitcher credits.
  if("halfState" in session){
   const half=session.halfState;
   if(!half||typeof half!=="object"||Array.isArray(half))return false;
   if(!Array.isArray(half.bases)||half.bases.length!==3||half.bases.some(runner=>runner!==null&&(!runner||typeof runner!=="object"||Array.isArray(runner)||typeof runner.id!=="string"||!runner.id.trim())))return false;
   if("unearnedRunners" in half&&(!Array.isArray(half.unearnedRunners)||half.unearnedRunners.some(id=>typeof id!=="string"||!id.trim())))return false;
  }
  // Older saves may not contain lineup snapshots; validate them strictly when present.
  if("lineupSnapshots" in session){
   const snapshots=session.lineupSnapshots;
   if(!snapshots||typeof snapshots!=="object"||Array.isArray(snapshots))return false;
   for(const teamId of [session.homeId,session.awayId]){
    const snapshot=snapshots[teamId];
    if(!snapshot||typeof snapshot!=="object"||Array.isArray(snapshot)||!Array.isArray(snapshot.lineup))return false;
    if(!snapshot.lineup.length||snapshot.lineup.some(id=>typeof id!=="string"||!id.trim())||new Set(snapshot.lineup).size!==snapshot.lineup.length)return false;
    const fielding=snapshot.fielding;
    if(!fielding||typeof fielding!=="object"||Array.isArray(fielding)||!Object.keys(fielding).length)return false;
    if(Object.entries(fielding).some(([position,id])=>!position.trim()||typeof id!=="string"||!id.trim()))return false;
   }
  }
  return true;
 };
 if("roundSessions" in saved){
  if(!Array.isArray(saved.roundSessions)||saved.roundSessions.some(session=>!validSession(session)))return false;
 }
 if("gameSession" in saved&&saved.gameSession!==null&&!validSession(saved.gameSession))return false;
 const savedAllStarSession=saved.midseasonBreak?.allStar?.session;
 if(savedAllStarSession!==undefined&&!validSession(savedAllStarSession))return false;
 if(saved.gamecastEvent==="all-star"&&savedAllStarSession){
  if(saved.gameSession&&(saved.gameSession.homeId!==savedAllStarSession.homeId||saved.gameSession.awayId!==savedAllStarSession.awayId))return false;
 }
 // load() reattaches the primary session to roundSessions by its home/away IDs.
 // Reject orphaned primary sessions instead of loading a Gamecast that cannot advance.
 if(saved.gameSession&&Array.isArray(saved.roundSessions)&&saved.roundSessions.length){
  if(!saved.roundSessions.some(session=>session.homeId===saved.gameSession.homeId&&session.awayId===saved.gameSession.awayId))return false;
 }
 return true;
}
function saveStatus(){
 try{
  const raw=localStorage.getItem(KEY);
  if(raw===null)return {status:"empty"};
  let saved;
  try{saved=JSON.parse(raw);}catch(error){return {status:"corrupt-json",message:"El archivo guardado no contiene JSON válido."};}
  const invalid=()=>({status:"invalid-structure",message:"La partida guardada tiene una estructura incompleta o no compatible."});
  if(!saved||typeof saved!=="object"||saved.version!==2||!Array.isArray(saved.teams)||saved.teams.length!==APP_CONFIG.TOTAL_TEAMS||!Array.isArray(saved.schedule)||![76,APP_CONFIG.GAMES_PER_SEASON].includes(saved.schedule.length))return invalid();
  const sessionSanitization=sanitizeGameSessions(saved);if(!validateGameSessions(saved))return invalid();
  const teamIds=new Set();
  const playerIds=new Set();
  for(const team of saved.teams){
   if(!team||typeof team!=="object"||Array.isArray(team)||typeof team.id!=="string"||!team.id.trim()||teamIds.has(team.id))return invalid();
   teamIds.add(team.id);
   if("players" in team){
    if(!Array.isArray(team.players)||team.players.length===0)return invalid();
    for(const player of team.players){
     if(!player||typeof player!=="object"||Array.isArray(player)||typeof player.id!=="string"||!player.id.trim()||playerIds.has(player.id))return invalid();
     playerIds.add(player.id);
    }
   }
  }
  if(typeof saved.userTeamId!=="string"||!teamIds.has(saved.userTeamId))return invalid();
  for(const round of saved.schedule){
   if(!Array.isArray(round)||round.length!==APP_CONFIG.TOTAL_TEAMS/2)return invalid();
   const scheduledTeams=new Set();
   for(const game of round){
    if(!game||typeof game!=="object"||!teamIds.has(game.home)||!teamIds.has(game.away)||game.home===game.away||scheduledTeams.has(game.home)||scheduledTeams.has(game.away))return invalid();
    scheduledTeams.add(game.home);scheduledTeams.add(game.away);
   }
   if(scheduledTeams.size!==APP_CONFIG.TOTAL_TEAMS)return invalid();
  }
  return {status:"valid",gamecastDiscarded:sessionSanitization.discarded};
 }catch(error){return {status:"unavailable",message:"No se pudo leer el almacenamiento local: "+(error?.message||String(error))};}
}
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.version===2&&Array.isArray(s.teams)&&s.teams.length===APP_CONFIG.TOTAL_TEAMS&&typeof s.userTeamId==="string"&&s.teams.some(team=>team?.id===s.userTeamId)&&Array.isArray(s.schedule)&&[76,APP_CONFIG.GAMES_PER_SEASON].includes(s.schedule.length)){sanitizeGameSessions(s);migrateSchedule(s);s.schedule.forEach((games,round)=>{const seriesIndex=Math.floor(round/APP_CONFIG.GAMES_PER_SERIES),gameNo=round%APP_CONFIG.GAMES_PER_SERIES,weekOffset=seriesIndex+(seriesIndex>=APP_CONFIG.SERIES_BEFORE_BREAK?1:0),date=new Date(seasonStartDate(Number(s.season)||PM_DATA.season).getTime()+(weekOffset*7+gameNo)*86400000).toISOString().slice(0,10);(games||[]).forEach(game=>{game.date=game.date||date;game.startTime=game.startTime||"18:00";});});const savedStadiumUpgrades={};s.teams.forEach(t=>{const id=TEAM_STADIUM_IDS[t.id]||t.stadiumId,level=Number(t.stadium?.upgradeLevel)||0;savedStadiumUpgrades[id]=Math.max(savedStadiumUpgrades[id]||0,level);});const sharedStadiums={};s.teams.forEach((t,i)=>{if(!Array.isArray(t.players))t.players=PM_ROSTERS.build(t,i);normalizeRosterRoles(t);if(!Array.isArray(t.lineup)||!Array.isArray(t.rotation)){Object.assign(t,management(t.players));}if(!t.playerStats)Object.assign(t,management(t.players));t.bullpen=t.players.filter(p=>p.role==="pitcher"&&p.position!=="SP").map(p=>p.id);t.bench=t.players.filter(p=>p.role==="position"&&!(t.lineup||[]).includes(p.id)).map(p=>p.id);t.stadiumId=TEAM_STADIUM_IDS[t.id]||t.stadiumId;t.stadium=stadiumForTeam(t.id,savedStadiumUpgrades[t.stadiumId]||0,sharedStadiums)||t.stadium||{id:"stadium-legacy-"+t.id,name:"Estadio de "+t.name,baseCapacity:APP_CONFIG.BASE_STADIUM_CAPACITY,capacity:APP_CONFIG.BASE_STADIUM_CAPACITY};ensureFielding(t);});s.records=s.records||{players:{},teams:{}};s.retiredPlayers=Array.isArray(s.retiredPlayers)?s.retiredPlayers.slice(-APP_CONFIG.MAX_ARCHIVE_ENTRIES):[];s.rivalries=Array.isArray(s.rivalries)?s.rivalries:[];ensureHistoricalRivalries(s);s.teams.forEach(t=>{t.retiredNumbers=Array.isArray(t.retiredNumbers)?t.retiredNumbers:[];t.reservedNumbers=Array.isArray(t.reservedNumbers)?t.reservedNumbers:[];t.scoutingReports=Array.isArray(t.scoutingReports)?t.scoutingReports:[];ensureJerseyNumbers(t);});s.teams.forEach(t=>t.players.forEach(p=>{delete p.priorCareer;delete p.priorAchievements;delete p.priorReputation;careerReady(p);}));s.managerArchive=Array.isArray(s.managerArchive)?s.managerArchive.slice(-APP_CONFIG.MAX_ARCHIVE_ENTRIES):[];s.teams.forEach(t=>{managerReady(t,s.season);ensureBoardExpectation(t,s.season);t.managerSequence=Math.max(1,Number(t.managerSequence)||1);});s.midseasonBreak=s.midseasonBreak||null;s.economy=s.economy||{cash:2500000,stadiumLevel:0,academyLevel:0,trainingLevel:0,capacity:APP_CONFIG.BASE_STADIUM_CAPACITY,ticketPrice:120,lifetimeRevenue:0,lifetimeExpenses:0};const userClub=s.teams.find(t=>t.id===s.userTeamId);s.teams.forEach(club=>{if(!club.finance)club.finance=club.id===s.userTeamId?s.economy:freshClubFinance(club.stadium);clubFinanceReady(club);});if(userClub?.stadium){const savedLevel=Number(s.economy.stadiumLevel)||Number(userClub.stadium.upgradeLevel)||0;userClub.stadium.upgradeLevel=Math.max(Number(userClub.stadium.upgradeLevel)||0,savedLevel);userClub.stadium.capacity=Math.min(50000,(Number(userClub.stadium.baseCapacity)||APP_CONFIG.BASE_STADIUM_CAPACITY)+userClub.stadium.upgradeLevel*1000);s.economy=userClub.finance;syncStadiumFinance(userClub);}s.derbyHistory=s.derbyHistory||[];s.allStarHistory=s.allStarHistory||[];s.championsHistory=Array.isArray(s.championsHistory)?s.championsHistory:[];s.freeAgents=s.freeAgents||[];normalizeNews(s);s.roundPrepared=!!s.roundPrepared;s.roundSessions=Array.isArray(s.roundSessions)?s.roundSessions:[];if(s.gameSession&&s.roundSessions.length){const current=s.roundSessions.find(item=>item.homeId===s.gameSession.homeId&&item.awayId===s.gameSession.awayId);if(current)s.gameSession=current;}if(s.gamecastEvent==="all-star"&&s.midseasonBreak?.allStar?.session){s.gameSession=s.midseasonBreak.allStar.session;s.roundSessions=[s.gameSession];s.gamecastTeams=s.midseasonBreak.allStar.teams;}if(s.gamecastEvent==="postseason"&&s.gamecastWrapper?.teams)s.gamecastTeams=s.gamecastWrapper.teams;const activeSessions=s.roundSessions.length?s.roundSessions:(s.gameSession?[s.gameSession]:[]);activeSessions.forEach(session=>{if(session.result)return;const defenseId=session.half==="T"?session.homeId:session.awayId,ps=session.pitchingState?.[defenseId];if(!ps)return;ps.runnerPitcherIds=ps.runnerPitcherIds&&typeof ps.runnerPitcherIds==="object"?ps.runnerPitcherIds:{};const fallback=session.pendingAtBat?.pitcherId||ps.pitcherId;(session.halfState?.bases||[]).filter(Boolean).forEach(runner=>{if(runner?.id&&fallback&&!ps.runnerPitcherIds[runner.id])ps.runnerPitcherIds[runner.id]=fallback;});});s.teams.forEach(t=>t.players.filter(p=>p.role==="pitcher").forEach(p=>{p.pitchingFatigue=clamp(Number(p.pitchingFatigue)||0,0,100);}));if(s.round===APP_CONFIG.SERIES_BEFORE_BREAK*APP_CONFIG.GAMES_PER_SERIES&&!s.postseason&&(!s.midseasonBreak||s.midseasonBreak.completed&&s.midseasonBreak.afterGames!==APP_CONFIG.SERIES_BEFORE_BREAK*APP_CONFIG.GAMES_PER_SERIES))startMidseasonBreak(s);return s;}}catch(e){}
  return null;
}
function validateBaseAppeal(play,runnerId,base,outs){
 const paths=Array.isArray(play?.runnerPathEvents)?play.runnerPathEvents:[];
 const matches=paths.filter(item=>item?.runnerId===runnerId);
 if(!matches.length)return {valid:false,reason:"runner_not_in_play",thirdOut:false};
 if(matches.length!==1)return {valid:false,reason:"ambiguous_runner_path",thirdOut:false};
 const path=matches[0];
 if(!Number.isInteger(base)||base<1||base>4)return {valid:false,reason:"invalid_base",thirdOut:false};
 if(!Number.isInteger(outs)||outs<0||outs>2)return {valid:false,reason:"invalid_out_count",thirdOut:false};
 if(!Array.isArray(path.expectedBases)||!Array.isArray(path.basesTouched)||!Array.isArray(path.missedBases))return {valid:false,reason:"incomplete_path_data",thirdOut:false};
 const validBases=values=>values.every(value=>Number.isInteger(value)&&value>=1&&value<=4);
 const unique=values=>new Set(values).size===values.length;
 if(!validBases(path.expectedBases)||!validBases(path.basesTouched)||!validBases(path.missedBases)||!unique(path.expectedBases)||!unique(path.basesTouched)||!unique(path.missedBases))return {valid:false,reason:"inconsistent_path_data",thirdOut:false};
 if(path.basesTouched.some(value=>!path.expectedBases.includes(value))||path.missedBases.some(value=>!path.expectedBases.includes(value))||path.missedBases.some(value=>path.basesTouched.includes(value)))return {valid:false,reason:"inconsistent_path_data",thirdOut:false};
 if(!path.expectedBases.includes(base))return {valid:false,reason:"base_not_required",thirdOut:false};
 if(path.basesTouched.includes(base))return {valid:false,reason:"base_was_touched",thirdOut:false};
 if(!path.missedBases.includes(base))return {valid:false,reason:"base_not_verified_missed",thirdOut:false};
 return {valid:true,reason:null,thirdOut:outs===2,runnerId,base};
}
function validateBaseAppealAction(play,action,defensivePlayerIds,outs){
 if(!action||typeof action!=="object")return {valid:false,reason:"invalid_appeal_action",thirdOut:false};
 if(action.type!=="touch_missed_base")return {valid:false,reason:"invalid_appeal_action_type",thirdOut:false};
 const control=action.ballControl,touch=action.baseTouch;
 if(!control||typeof control!=="object"||!touch||typeof touch!=="object")return {valid:false,reason:"missing_action_evidence",thirdOut:false};
 if(!Array.isArray(defensivePlayerIds)||!defensivePlayerIds.includes(control.fielderId)||!defensivePlayerIds.includes(touch.fielderId))return {valid:false,reason:"fielder_not_on_defense",thirdOut:false};
 if(control.fielderId!==touch.fielderId)return {valid:false,reason:"different_fielders",thirdOut:false};
 if(!Number.isInteger(control.sequence)||control.sequence<0||!Number.isInteger(touch.sequence)||touch.sequence<0)return {valid:false,reason:"invalid_action_sequence",thirdOut:false};
 if(control.sequence>touch.sequence)return {valid:false,reason:"ball_controlled_after_base_touch",thirdOut:false};
 if(!Number.isInteger(touch.base))return {valid:false,reason:"invalid_base_touch",thirdOut:false};
 const result=validateBaseAppeal(play,action.runnerId,touch.base,outs);
 if(!result.valid)return result;
 return {valid:true,reason:null,thirdOut:result.thirdOut,runnerId:result.runnerId,base:result.base,fielderId:control.fielderId,controlSequence:control.sequence,touchSequence:touch.sequence};
}
function getBaseAppealCandidates(play,outs){
 if(!Number.isInteger(outs)||outs<0||outs>2||!Array.isArray(play?.runnerPathEvents))return [];
 const candidates=[];
 for(const path of play.runnerPathEvents){
  if(!path||typeof path!=="object"||!Array.isArray(path.missedBases))continue;
  for(const base of new Set(path.missedBases)){
   const result=validateBaseAppeal(play,path.runnerId,base,outs);
   if(result.valid)candidates.push({runnerId:path.runnerId,base,thirdOut:result.thirdOut});
  }
 }
 return candidates;
}
function buildRunnerPathEvent(runnerId,fromBase,basesTouched,scored){
 if(typeof runnerId!=="string"||!runnerId||!Number.isInteger(fromBase)||fromBase<0||fromBase>3||!Array.isArray(basesTouched)||typeof scored!=="boolean")return null;
 const touched=[...new Set(basesTouched.filter(base=>Number.isInteger(base)&&base>=1&&base<=4))];
 const destination=scored?4:(touched.at(-1)||fromBase);
 if(destination<fromBase||destination>4)return null;
 const expectedBases=Array.from({length:Math.max(0,destination-fromBase)},(_,i)=>fromBase+i+1);
 if(touched.some(base=>!expectedBases.includes(base)))return null;
 const missedBases=expectedBases.filter(base=>!touched.includes(base));
 return {runnerId,fromBase,expectedBases,basesTouched:touched,missedBases,toBase:scored?null:destination,scored};
}
function evaluateAppealThirdOut(appeal,outs,scoringEvents=[]){
 if(!appeal||typeof appeal!=="object"||appeal.type!=="base_appeal")return {valid:false,reason:"invalid_appeal",thirdOut:false,runsAllowed:0};
 if(!Number.isInteger(outs)||outs<0||outs>2)return {valid:false,reason:"invalid_out_count",thirdOut:false,runsAllowed:0};
 if(!Array.isArray(scoringEvents)||scoringEvents.some(event=>!event||typeof event!=="object"||!Number.isInteger(event.sequence)||event.sequence<0))return {valid:false,reason:"invalid_scoring_events",thirdOut:false,runsAllowed:0};
 if(outs<2)return {valid:true,reason:null,thirdOut:false,thirdOutType:null,runsAllowed:scoringEvents.length};
 if(appeal.forceOut===true)return {valid:true,reason:null,thirdOut:true,thirdOutType:"force",runsAllowed:0};
 if(appeal.forceOut!==false||!Number.isInteger(appeal.sequence)||appeal.sequence<0)return {valid:false,reason:"incomplete_third_out_evidence",thirdOut:false,runsAllowed:0};
 const runsAllowed=scoringEvents.filter(event=>event.sequence<appeal.sequence).length;
 return {valid:true,reason:null,thirdOut:true,thirdOutType:"timing",runsAllowed};
}
function summarizePlayerAwards(player){
 const awards=Array.isArray(player?.awards)?player.awards:[];
 const counts={};
 awards.forEach(award=>{const category=String(award.category||"");const key=category.startsWith("gold-glove-")?"gold-glove":category;counts[key]=(counts[key]||0)+1;});
 return {total:awards.length,goldGlove:counts["gold-glove"]||0,mvp:counts.mvp||0,bestPitcher:counts["best-pitcher"]||0,rookie:counts.rookie||0,battingChampion:counts["batting-champion"]||0,homeRunLeader:counts["home-run-leader"]||0,allStarSelections:player?.allStarSelections||0,allStarMvp:player?.allStarMvp||0,derbyTitles:player?.derbyTitles||0};
}
window.PM_ENGINE={registerLifecycleHook,runLifecycleHooks,ensurePitchRepertoire,buildCpuLineup,bestAvailableReliever,aiClubWindowProfile,aiCompetitiveRankIndices,pitchVelocityMph,selectPitchType,pitchDecisionProfile,nextRealPitch,chooseBattedBallOutcome,calculateOutcomeProbabilities,playSportingOnly,management,migrateSchedule,gamecastSnapshot,gamecastTiming,gamecastKeyPause,availableGameBench,availableGameBullpen,ticketDemandFactor,recordRivalryGame,rivalryIntensity,clubRivalries,clubPopularityScore,clubPopularityFactor,projectedAttendance,updateClubPopularity,teamCurrentStreak,addNews,normalizeNews,evaluateManagerChanges,managerTargetRank,ensureBoardExpectation,evaluateBoardExpectation,boardExpectationData,managerNeeds,managerCandidateFit,managerCandidateScore,selectManagerCandidate,managerProfile,managerCareerHistory,clubMuseumData,managerHallOfFame,managerCareerLeaders,recordManagerGame,managerBullpenFatigueThreshold,bullpenDecisionProfile,managerDevelopmentBonus,strategyProfile,playerAvailable,injurePlayer,recoverPlayerInjuries,maybeInjureDuringPlay,validateBaseAppeal,validateBaseAppealAction,getBaseAppealCandidates,buildRunnerPathEvent,createBattedBallFlight,evaluateAppealThirdOut,formatCordobas,newState,newSeason,economyReady,clubFinanceReady,facilityUpgradeQuote,facilityUpgrade,ensureJerseyNumbers,aiPlayerMarket,aiClubRosterGaps,aiFacilityTargets,aiPlayerMarketValue,aiPlayerTradeCash,aiPlayerSeasonPerformance,aiPlayerRecentForm,selectCpuStartingPitcher,recordGamecastDecision,aiPlayerSaleTerms,aiPlayerOfferDecision,aiMarketBudgetTerms,aiMarketActivityChance,aiFreeAgentActivityChance,aiMarketCandidateCompare,aiClubPositionNeed,aiRenewContract,facilityUpgrade,stadiumUpgradeCost,playerDevelopmentFocusOptions,setPlayerDevelopmentFocus,developPlayer,marketListings,buyPlayer,scoutPlayer,setTicketPrice,offerContract,calculateSeasonAwards,summarizePlayerAwards,findPlayer,homeRunLeaders,playerSeasonStats,playerCombinedSeasonStats,startMidseasonBreak,currentDerbyTurn,derbyHomeRunChance,derbyAction,startDerbyGamecast,advanceDerbyGamecast,simulateDerby,selectAllStarRoster,startAllStarGame,advanceAllStarGame,simulateAllStarGame,checkMidseasonBreak,play,startGameSession,startPostseasonGameSession,advanceGameSession,changeGamePitcher,changeGameBatter,changeGameDefender,awardPitchingDecisions,updatePitchingDecisionOnRun,standings,setLineupSlot,setStartingPitcher,simulateRound,startPlayoffs,simulatePostseasonGame,simulatePostseasonSeries,advancePostseason,save,load,saveStatus,validateGameSessions,sanitizeGameSessions,selectPitcher,strategyProfile,stealDecisionProfile,buntDecisionProfile,pinchHitDecisionProfile,maybeUseCpuPinchHitter,maybeUseCpuDefensiveReplacement,maybeUseCpuPinchRunner,shouldCpuIntentionalWalk,setTeamStrategy,aiChooseTeamStrategy,prepareRound,applyPitchingWorkload};
})();