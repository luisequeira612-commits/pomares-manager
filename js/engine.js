(() => {
const KEY="pomares-manager-v1";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function schedule(teams){
  const ids=teams.map(t=>t.id),matchupRounds=[],n=ids.length;
  if(n!==20)throw new Error("El campeonato requiere exactamente 20 equipos");
  for(let r=0;r<n-1;r++){
    const games=[];
    for(let i=0;i<n/2;i++){
      const x=ids[i],y=ids[n-1-i];
      games.push({a:x,b:y});
    }
    matchupRounds.push(games);
    ids.splice(1,0,ids.pop());
  }
  const dates=[];
  matchupRounds.forEach((series,seriesIndex)=>{
    for(let gameNo=0;gameNo<4;gameNo++){
      dates.push(series.map((pair,i)=>{
        const flip=gameNo%2===1;
        const firstHome=(seriesIndex+i)%2===0;
        const home=(firstHome!==flip)?pair.a:pair.b;
        const away=home===pair.a?pair.b:pair.a;
        return {home,away,series:seriesIndex+1,game:gameNo+1};
      }));
    }
  });
  return dates;
}
function management(players){
 const positionPlayers=players.filter(p=>p.role==="position");
 const starters=[];
 for(const pos of ["C","1B","2B","3B","SS"]){
  const p=positionPlayers.find(x=>x.position===pos&&!starters.includes(x));
  if(p)starters.push(p);
 }
 for(let i=0;i<3;i++){
  const p=positionPlayers.find(x=>x.position==="OF"&&!starters.includes(x));
  if(p)starters.push(p);
 }
 const dh=positionPlayers.filter(p=>!starters.includes(p)).sort((a,b)=>b.overall-a.overall)[0];
 if(dh)starters.push(dh);
 const pitchers=players.filter(p=>p.role==="pitcher");
 const rotation=pitchers.filter(p=>p.position==="SP").slice(0,5);
 const bullpen=pitchers.filter(p=>p.position!=="SP");
 return {
  lineup:starters.map(p=>p.id),
  bench:positionPlayers.filter(p=>!starters.includes(p)).map(p=>p.id),
  rotation:rotation.map(p=>p.id),
  bullpen:bullpen.map(p=>p.id),
  nextStarter:0,
  playerStats:Object.fromEntries(players.map(p=>[p.id,{G:0,PA:0,AB:0,H:0,"2B":0,"3B":0,HR:0,R:0,RBI:0,SB:0,CS:0,BB:0,SO:0,TB:0,IPouts:0,ER:0,HA:0,HR_allowed:0,BB_allowed:0,SO_pitch:0,W:0,L:0,SV:0,GS:0}]))
 };
}
function newState(){
  const teams=PM_DATA.teams.map((t,i)=>{const players=PM_ROSTERS.build(t,i);return {...t,wins:0,losses:0,runsFor:0,runsAgainst:0,players,...management(players)};});
  return {version:2,season:PM_DATA.season,teams,schedule:schedule(teams),round:0,played:{},userTeamId:teams[0].id,news:["¡Comienza la temporada!"]};
}
function halfInning(offense,defense,homeRuns,awayRuns,inning,half,walkOffAllowed){
  let outs=0,runs=0;const bases=[null,null,null];
  while(outs<3){
    const edge=clamp((offense.strength-defense.strength)*0.0015,-0.025,0.025),x=Math.random();
    if(x<0.665-edge){outs++;continue;}
    if(x<0.745-edge){
      if(bases[0]!==null&&bases[1]!==null&&bases[2]!==null){runs++;bases[2]=bases[1];bases[1]=bases[0];}
      else if(bases[0]!==null&&bases[1]!==null){bases[2]=bases[1];bases[1]=bases[0];}
      else if(bases[0]!==null){bases[1]=bases[0];}
      bases[0]="B";
    }else if(x<0.895-edge){
      if(bases[2]!==null)runs++;
      bases[2]=bases[1]!==null?bases[1]:null;bases[1]=bases[0]!==null?bases[0]:null;bases[0]="B";
    }else if(x<0.955-edge){
      runs+=(bases[2]!==null?1:0)+(bases[1]!==null?1:0);
      bases[2]=bases[0]!==null?"B":null;bases[1]=null;bases[0]=null;
    }else if(x<0.97-edge){
      runs+=(bases[0]!==null?1:0)+(bases[1]!==null?1:0)+(bases[2]!==null?1:0);
      bases[0]=null;bases[1]=null;bases[2]="B";
    }else{
      runs+=1+(bases[0]!==null?1:0)+(bases[1]!==null?1:0)+(bases[2]!==null?1:0);
      bases[0]=null;bases[1]=null;bases[2]=null;
    }
    if(walkOffAllowed&&half==="B"&&homeRuns+runs>awayRuns)break;
  }
  return runs;
}
function play(state,g){
  const h=state.teams.find(t=>t.id===g.home),a=state.teams.find(t=>t.id===g.away);
  if(!h||!a||h.id===a.id)throw new Error("Enfrentamiento inválido");
  let hr=0,ar=0,inning=1;const linescore=[];
  while(true){
    const awayInning=halfInning(a,h,hr,ar,inning,"T",false);ar+=awayInning;
    let homeInning=0;
    if(!(inning>=9&&hr>ar))homeInning=halfInning(h,a,hr,ar,inning,"B",inning>=9);
    hr+=homeInning;linescore.push({inning,away:awayInning,home:homeInning});
    if(inning>=9&&hr!==ar)break;
    inning++;
  }
  h.runsFor+=hr;h.runsAgainst+=ar;a.runsFor+=ar;a.runsAgainst+=hr;
  if(hr>ar){h.wins++;a.losses++;}else{a.wins++;h.losses++;}
  return {home:h.name,away:a.name,homeRuns:hr,awayRuns:ar,innings:inning,winner:hr>ar?h.name:a.name,linescore,series:g.series,game:g.game};
}
function standings(s,group=null){
  return s.teams.filter(t=>!group||t.group===group).sort((a,b)=>b.wins-a.wins||a.losses-b.losses||(b.runsFor-b.runsAgainst)-(a.runsFor-a.runsAgainst));
}
function simulateRound(s){
  if(s.round>=s.schedule.length)return null;
  const results=s.schedule[s.round].map(g=>play(s,g));
  s.played[s.round]=results;s.round++;
  s.news.unshift("Serie "+results[0].series+", juego "+results[0].game+" completado.");
  s.news=s.news.slice(0,8);return results;
}

function playoffSeries(id,group,high,low,bestOf,round){
 return {id,group,highSeed:high.id,lowSeed:low.id,bestOf,round,highWins:0,lowWins:0,games:[],winner:null};
}
function startPlayoffs(s){
 if(s.round!==76)throw new Error("La temporada regular debe completar 76 partidos");
 if(s.postseason)throw new Error("Los playoffs ya comenzaron");
 const series=["A","B"].map(group=>{const r=standings(s,group);return playoffSeries("wc-"+group,group,r[1],r[2],3,"Wild Card");});
 s.postseason={round:"Wild Card",series,champion:null,history:[]};
 s.news.unshift("¡Comienzan los playoffs! Seis equipos buscan el campeonato.");
 return s.postseason;
}
function simulatePostseasonGame(s,id){
 const p=s.postseason;if(!p||p.champion)throw new Error("No hay playoffs activos");
 const q=p.series.find(x=>x.id===id);if(!q||q.winner)throw new Error("Serie no disponible");
 const n=q.games.length+1,b=q.bestOf;
 const highHome=b===3?n<=2:b===5?(n<=2||n===5):(n<=2||n===6||n===7);
 const homeId=highHome?q.highSeed:q.lowSeed,awayId=highHome?q.lowSeed:q.highSeed;
 const h=s.teams.find(t=>t.id===homeId),a=s.teams.find(t=>t.id===awayId);
 const temp={teams:[{...h,wins:0,losses:0,runsFor:0,runsAgainst:0},{...a,wins:0,losses:0,runsFor:0,runsAgainst:0}]};
 const result=play(temp,{home:homeId,away:awayId,series:n,game:n});
 const highName=s.teams.find(t=>t.id===q.highSeed).name;
 if(result.winner===highName)q.highWins++;else q.lowWins++;
 q.games.push(result);
 const need=Math.floor(b/2)+1;
 if(q.highWins===need||q.lowWins===need)q.winner=q.highWins===need?q.highSeed:q.lowSeed;
 s.news.unshift(result.winner+" gana el juego "+n+" de "+q.round+".");s.news=s.news.slice(0,8);
 save(s);return result;
}
function advancePostseason(s){
 const p=s.postseason;if(!p||p.champion||p.series.some(x=>!x.winner))return false;
 if(p.round==="Wild Card"){
  p.round="Semifinales";
  p.series=["A","B"].map(group=>{const wc=p.series.find(x=>x.group===group),rank=standings(s,group);return playoffSeries("sf-"+group,group,rank[0],s.teams.find(t=>t.id===wc.winner),5,"Semifinal");});
 }else if(p.round==="Semifinales"){
  const a=p.series.find(x=>x.group==="A"),b=p.series.find(x=>x.group==="B");
  p.round="Gran Final";p.series=[playoffSeries("final","Nacional",s.teams.find(t=>t.id===a.winner),s.teams.find(t=>t.id===b.winner),7,"Gran Final")];
 }else if(p.round==="Gran Final"){
  p.champion=p.series[0].winner;p.round="Campeón";
  s.news.unshift("¡"+s.teams.find(t=>t.id===p.champion).name+" es campeón nacional!");
 }
 save(s);return true;
}
function simulatePostseasonSeries(s,id){
 let result=null,q=s.postseason&&s.postseason.series.find(x=>x.id===id);
 if(!q||q.winner)return null;
 while(!q.winner)result=simulatePostseasonGame(s,id);
 return result;
}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){console.warn("No se pudo guardar la partida",e);}}
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.version===2&&Array.isArray(s.teams)&&s.teams.length===20&&Array.isArray(s.schedule)&&s.schedule.length===76){s.teams.forEach((t,i)=>{if(!Array.isArray(t.players))t.players=PM_ROSTERS.build(t,i);if(!Array.isArray(t.lineup)||!Array.isArray(t.rotation)){Object.assign(t,management(t.players));}});return s;}}catch(e){}
  return null;
}
window.PM_ENGINE={newState,play,standings,simulateRound,startPlayoffs,simulatePostseasonGame,simulatePostseasonSeries,advancePostseason,save,load};
})();