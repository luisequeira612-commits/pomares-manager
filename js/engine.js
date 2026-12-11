(() => {
const KEY="pomares-manager-v1";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a,b)=>Math.floor(Math.random()*(b-a+1))+a;

function schedule(teams){
  const ids=teams.map(t=>t.id),rounds=[],n=ids.length;
  for(let r=0;r<n-1;r++){
    const games=[];
    for(let i=0;i<n/2;i++){
      const x=ids[i],y=ids[n-1-i];
      games.push({home:(r+i)%2?y:x,away:(r+i)%2?x:y});
    }
    rounds.push(games);
    ids.splice(1,0,ids.pop());
  }
  return rounds;
}

function newState(){
  const teams=PM_DATA.teams.map(t=>({...t,wins:0,losses:0,runsFor:0,runsAgainst:0}));
  return {version:1,season:PM_DATA.season,teams,schedule:schedule(teams),round:0,played:{},userTeamId:teams[0].id,news:["¡Comienza la temporada!"]};
}

function halfInning(offense,defense,homeRuns,awayRuns,inning,half,walkOffAllowed){
  let outs=0,runs=0,pa=0;
  const bases=[null,null,null];
  while(outs<3 && pa++<30){
    const edge=clamp((offense.strength-defense.strength)*0.0015,-0.025,0.025);
    const x=Math.random();
    if(x<0.665-edge){outs++;continue;}
    if(x<0.745-edge){
      if(bases[0]!==null&&bases[1]!==null&&bases[2]!==null){runs++;bases[2]=bases[1];bases[1]=bases[0];}
      else if(bases[0]!==null&&bases[1]!==null){bases[2]=bases[1];bases[1]=bases[0];}
      else if(bases[0]!==null){bases[1]=bases[0];}
      bases[0]="B";
    } else if(x<0.895-edge){
      if(bases[2]!==null)runs++;
      if(bases[1]!==null)bases[2]=bases[1];else bases[2]=null;
      if(bases[0]!==null)bases[1]=bases[0];else bases[1]=null;
      bases[0]="B";
    } else if(x<0.955-edge){
      runs+=(bases[2]!==null?1:0)+(bases[1]!==null?1:0);
      bases[2]=bases[0]!==null?"B":null;
      bases[1]=null;bases[0]=null;
    } else if(x<0.97-edge){
      runs+=(bases[0]!==null?1:0)+(bases[1]!==null?1:0)+(bases[2]!==null?1:0);
      bases[0]=null;bases[1]=null;bases[2]="B";
    } else {
      runs+=1+(bases[0]!==null?1:0)+(bases[1]!==null?1:0)+(bases[2]!==null?1:0);
      bases[0]=null;bases[1]=null;bases[2]=null;
    }
    if(walkOffAllowed && homeRuns+awayRuns+runs>awayRuns+homeRuns && half==="B")break;
  }
  return runs;
}

function play(state,g){
  const h=state.teams.find(t=>t.id===g.home),a=state.teams.find(t=>t.id===g.away);
  if(!h||!a||h.id===a.id)throw new Error("Enfrentamiento inválido");
  let hr=0,ar=0,inning=1;
  const linescore=[];
  while(true){
    const awayInning=halfInning(a,h,hr,ar,inning,"T",false);
    ar+=awayInning;
    let homeInning=0;
    const homeCanWalkOff=inning>=9;
    if(!(inning>=9&&hr>ar)){
      homeInning=halfInning(h,a,hr,ar,inning,"B",homeCanWalkOff);
      hr+=homeInning;
    }
    linescore.push({inning,away:awayInning,home:homeInning});
    if(inning>=9&&hr!==ar)break;
    inning++;
  }
  h.runsFor+=hr;h.runsAgainst+=ar;a.runsFor+=ar;a.runsAgainst+=hr;
  if(hr>ar){h.wins++;a.losses++;}else{a.wins++;h.losses++;}
  return {home:h.name,away:a.name,homeRuns:hr,awayRuns:ar,innings:inning,winner:hr>ar?h.name:a.name,linescore};
}

function standings(s){
  return [...s.teams].sort((a,b)=>b.wins-a.wins||a.losses-b.losses||(b.runsFor-b.runsAgainst)-(a.runsFor-a.runsAgainst));
}
function simulateRound(s){
  if(s.round>=s.schedule.length)return null;
  const results=s.schedule[s.round].map(g=>play(s,g));
  s.played[s.round]=results;s.round++;
  s.news.unshift("Jornada "+s.round+" completada.");s.news=s.news.slice(0,8);
  return results;
}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){console.warn("No se pudo guardar la partida",e);}}
function load(){
  try{
    const s=JSON.parse(localStorage.getItem(KEY));
    if(s?.version===1&&Array.isArray(s.teams)&&s.teams.length===PM_DATA.teams.length&&Array.isArray(s.schedule))return s;
  }catch(e){}
  return null;
}
window.PM_ENGINE={newState,play,standings,simulateRound,save,load};
})();