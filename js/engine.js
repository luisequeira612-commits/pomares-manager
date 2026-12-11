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
function newState(){
  const teams=PM_DATA.teams.map(t=>({...t,wins:0,losses:0,runsFor:0,runsAgainst:0}));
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
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){console.warn("No se pudo guardar la partida",e);}}
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.version===2&&Array.isArray(s.teams)&&s.teams.length===20&&Array.isArray(s.schedule)&&s.schedule.length===76)return s;}catch(e){}
  return null;
}
window.PM_ENGINE={newState,play,standings,simulateRound,save,load};
})();