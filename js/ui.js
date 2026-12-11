(() => {
const $=id=>document.getElementById(id);let state=PM_ENGINE.load()||PM_ENGINE.newState();
const team=id=>state.teams.find(t=>t.id===id),me=()=>team(state.userTeamId);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function next(){return(state.schedule[state.round]||[]).find(g=>g.home===state.userTeamId||g.away===state.userTeamId)||null;}
function render(){
 const sel=$("team-select");if(!sel.options.length)sel.innerHTML=state.teams.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join("");
 sel.value=state.userTeamId;$("season").textContent=state.season;
 const g=next(),seriesNo=Math.floor(state.round/4)+1,gameNo=state.round%4+1;
 $("game-title").textContent=g?"Serie "+seriesNo+" · Juego "+gameNo:"Temporada regular finalizada";
 $("play-game").disabled=!g;$("simulate-day").disabled=!g;
 const ps=state.postseason,finished=state.round===76;
 $("start-playoffs").disabled=!finished||!!ps;
 $("postseason-title").textContent=ps?(ps.champion?"Campeón nacional":ps.round):"Playoffs pendientes";
 $("postseason").innerHTML=ps?(ps.champion?"<strong>Campeón: "+esc(team(ps.champion).name)+"</strong>":ps.series.map(s=>'<div class="playoff-series"><b>'+esc(s.round)+' · '+esc(s.group)+'</b><p>'+esc(team(s.highSeed).name)+' '+s.highWins+' – '+s.lowWins+' '+esc(team(s.lowSeed).name)+'</p><small>'+(s.winner?"Ganador: "+esc(team(s.winner).name):"Al mejor de "+s.bestOf+" · "+s.games.length+" partidos")+'</small><button data-series="'+s.id+'" '+(s.winner?"disabled":"")+'>'+(s.winner?"Serie terminada":"Simular serie completa")+'</button></div>').join(""):"Sin clasificados todavía");
 $("matchup").innerHTML=g?'<div>'+esc(team(g.away).name)+'<small>VISITANTE</small></div><b>VS</b><div>'+esc(team(g.home).name)+'<small>LOCAL</small></div>':'Temporada completada';
 const m=me(),table=PM_ENGINE.standings(state),n=m.wins+m.losses;
 const players=m.players||[];\n const byId=Object.fromEntries(players.map(p=>[p.id,p]));\n $("lineup").innerHTML=(m.lineup||[]).map((id,i)=>{const p=byId[id];return p?"<tr><td>"+(i+1)+"</td><td>"+esc(p.name)+"</td><td>"+p.position+"</td><td>"+p.overall+"</td></tr>":"";}).join("");\n $("rotation").innerHTML=(m.rotation||[]).map((id,i)=>{const p=byId[id];return p?"<li>"+(i+1)+". "+esc(p.name)+" <small>"+p.overall+" OVR</small></li>":"";}).join("");\n $("bullpen").innerHTML=(m.bullpen||[]).map(id=>{const p=byId[id];return p?"<li>"+esc(p.name)+" · "+p.position+" <small>"+p.overall+" OVR</small></li>":"";}).join("");\n $("bench").textContent=(m.bench||[]).map(id=>byId[id]?.name||"").filter(Boolean).join(", ");
 $("roster-summary").textContent=players.length+" jugadores · "+players.filter(p=>p.role==="position").length+" de posición · "+players.filter(p=>p.role==="pitcher").length+" lanzadores";
 $("roster").innerHTML=players.map(p=>"<tr><td>"+esc(p.name)+"</td><td>"+p.position+"</td><td>"+p.age+"</td><td>"+p.overall+"</td><td>"+p.potential+"</td></tr>").join("");
 $("club-name").textContent=m.name;$("record").textContent=m.wins+"–"+m.losses;
 $("pct").textContent=n?(m.wins/n).toFixed(3).replace(/^0/,""):".000";
 $("place").textContent=(PM_ENGINE.standings(state,m.group).findIndex(t=>t.id===m.id)+1)+"º · Grupo "+m.group;
 $("standings").innerHTML=table.map((t,i)=>{const p=t.wins+t.losses;return'<tr><td>'+(i+1)+'</td><td>'+esc(t.name)+' <small>('+t.group+')</small></td><td>'+p+'</td><td>'+t.wins+'</td><td>'+t.losses+'</td><td>'+(p?(t.wins/p).toFixed(3).replace(/^0/,""):".000")+'</td></tr>';}).join("");
 $("news").innerHTML=state.news.map(x=>"<li>"+esc(x)+"</li>").join("");
 $("progress").style.width=(state.round/76*100)+"%";$("progress-label").textContent=state.round+" de 76 partidos · "+Math.floor(state.round/4)+" de 19 series";
 PM_ENGINE.save(state);
}
function playGame(){
 const g=next();if(!g)return;const result=PM_ENGINE.play(state,g);
 const rest=state.schedule[state.round].filter(x=>x!==g).map(x=>PM_ENGINE.play(state,x));
 state.played[state.round]=[result,...rest];state.round++;
 state.news.unshift(result.away+" "+result.awayRuns+" – "+result.homeRuns+" "+result.home+". Ganó "+result.winner+".");
 state.news=state.news.slice(0,8);
 $("game-result").textContent="Final ("+result.innings+" entradas): "+result.away+" "+result.awayRuns+" – "+result.homeRuns+" "+result.home+". Ganador: "+result.winner;render();
}
$("play-game").addEventListener("click",playGame);
$("simulate-day").addEventListener("click",()=>{if(PM_ENGINE.simulateRound(state)){const g=state.played[state.round-1].find(x=>x.home===me().name||x.away===me().name);$("game-result").textContent=g?"Resultado: "+g.away+" "+g.awayRuns+" – "+g.homeRuns+" "+g.home+".":"Fecha simulada.";render();}});
$("team-select").addEventListener("change",e=>{state.userTeamId=e.target.value;render();});
$("new-season").addEventListener("click",()=>{if(confirm("¿Iniciar una nueva temporada? Se perderá el progreso guardado.")){const id=state.userTeamId;state=PM_ENGINE.newState();state.userTeamId=id;$("game-result").textContent="Nueva temporada iniciada.";render();}});
render();
})();