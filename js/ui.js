(() => {
const $=id=>document.getElementById(id);let state=PM_ENGINE.load()||PM_ENGINE.newState();
const team=id=>state.teams.find(t=>t.id===id),me=()=>team(state.userTeamId);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function next(){if(state.midseasonBreak&&!state.midseasonBreak.completed)return null;return(state.schedule[state.round]||[]).find(g=>g.home===state.userTeamId||g.away===state.userTeamId)||null;}
function showPlayerProfile(playerId){
 const found=PM_ENGINE.findPlayer(state,playerId);if(!found)return;
 const p=found.player,c=found.team,current=found.active?(c.playerStats?.[p.id]||{}):{},bat={...(p.careerStats||{})};Object.keys(current).forEach(key=>bat[key]=(Number(bat[key])||0)+(Number(current[key])||0));const history=(p.seasonHistory||[]).concat(found.active?[{season:state.season,teamId:c.id,teamName:c.name,age:p.age,stats:current}]:[]).slice().reverse();
 const avg=PM_STATS.battingAverage(bat),era=PM_STATS.earnedRunAverage(bat);
 const batting=p.role==="position",pitching=p.role==="pitcher";
 const careerLine=batting?'<div class="profile-grid"><div><b>'+bat.G+'</b><small>JJ</small></div><div><b>'+bat.H+'</b><small>Hits</small></div><div><b>'+avg.toFixed(3)+'</b><small>AVG</small></div><div><b>'+bat.HR+'</b><small>HR</small></div><div><b>'+bat.RBI+'</b><small>RBI</small></div><div><b>'+bat.SB+'</b><small>BR</small></div><div><b>'+bat["2B"]+'</b><small>2B</small></div><div><b>'+bat["3B"]+'</b><small>3B</small></div><div><b>'+bat.BB+'</b><small>BB</small></div><div><b>'+bat.SO+'</b><small>SO</small></div></div>':'';
 const pitchLine=pitching?'<div class="profile-grid"><div><b>'+bat.G+'</b><small>JJ</small></div><div><b>'+bat.W+'-'+bat.L+'</b><small>JG-JP</small></div><div><b>'+era.toFixed(2)+'</b><small>ERA</small></div><div><b>'+PM_STATS.innings(bat)+'</b><small>IP</small></div><div><b>'+bat.SO_pitch+'</b><small>SO</small></div><div><b>'+bat.SV+'</b><small>SV</small></div><div><b>'+bat.ER+'</b><small>ER</small></div><div><b>'+bat.BB_allowed+'</b><small>BB</small></div><div><b>'+bat.HA+'</b><small>H permitidos</small></div><div><b>'+bat.HR_allowed+'</b><small>HR permitidos</small></div></div>':'';
 $("profile-content").innerHTML='<p class="eyebrow">'+(found.active?"JUGADOR ACTIVO":"JUGADOR RETIRADO")+' · '+esc(c.name||"Historial")+'</p><h2>'+esc(p.name)+'</h2><p class="muted">'+esc(p.position)+' · '+p.age+' años · OVR '+p.overall+(p.status==="retired"?" · Retirado tras "+p.retiredAfterSeason:"")+'</p><h3>Estadísticas de por vida</h3>'+(batting?careerLine:pitchLine)+'<h3>Palmarés individual</h3>'+(()=>{const h=PM_ENGINE.summarizePlayerAwards(p);const items=[['Guantes de Oro',h.goldGlove],['MVP',h.mvp],['Mejor Lanzador',h.bestPitcher],['Novato del Año',h.rookie],['Campeón de Bateo',h.battingChampion],['Líder de Jonrones',h.homeRunLeader],['Convocatorias al Juego de Estrellas',h.allStarSelections],['MVP del Juego de Estrellas',h.allStarMvp],['Campeón del Festival de Cuadrangulares',h.derbyTitles]].filter(x=>x[1]>0);return items.length?'<div class="profile-grid">'+items.map(x=>'<div><b>'+x[1]+'</b><small>'+x[0]+'</small></div>').join('')+'</div>':'<p class="muted">Todavía no tiene premios ni participaciones especiales.</p>';})()+'<h3>Historial de reconocimientos</h3>'+(p.awards?.length?'<ul class="award-list">'+p.awards.slice().sort((a,b)=>b.season-a.season).map(a=>'<li><b>'+esc(a.label)+'</b> · '+a.season+'</li>').join('')+'</ul>':'<p class="muted">Todavía no tiene premios de temporada.</p>')+'<h3>Historial por temporada</h3><div class="scroll"><table><thead><tr><th>Año</th><th>Club</th><th>Edad</th><th>JJ</th><th>H</th><th>HR</th><th>AVG / ERA</th></tr></thead><tbody>'+history.map(row=>{const st=row.stats||{},value=batting?(st.AB?(st.H/st.AB).toFixed(3):".000"):(st.IPouts?(st.ER*27/st.IPouts).toFixed(2):"0.00");return '<tr><td>'+row.season+'</td><td>'+esc(row.teamName)+'</td><td>'+row.age+'</td><td>'+st.G+'</td><td>'+st.H+'</td><td>'+st.HR+'</td><td>'+value+'</td></tr>';}).join("")+'</tbody></table></div>';
 const dialog=$("player-profile");if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
}

function renderLeagueStats(){
 const leaders=[["AVG","AVG"],["H","Hits"],["HR","HR"],["2B","Dobles"],["3B","Triples"],["SB","Robos"],["CS","Atrapado robando"],["SO","K bateador"],["SO_pitch","K lanzador"],["E","Errores"],["PO","PO defensivos"],["A","Asistencias"],["RBI","RBI"],["R","Carreras"],["BB","BB"],["W","Victorias P"],["SV","Salvamentos"],["ERA","ERA"]];
 $("league-leaders").innerHTML=leaders.map(([metric,label])=>{
  const rows=PM_STATS.leaderboard(state.teams,metric).slice(0,5);
  return "<h3>"+label+"</h3><div class=\"scroll\"><table><thead><tr><th>#</th><th>Jugador</th><th>Equipo</th><th>"+label+"</th></tr></thead><tbody>"+rows.map((r,i)=>"<tr><td>"+(i+1)+"</td><td>"+esc(r.name)+"</td><td>"+esc(r.teamName)+"</td><td>"+(metric==="AVG"?r.value.toFixed(3):metric==="ERA"?r.value.toFixed(2):r.value)+"</td></tr>").join("")+"</tbody></table></div>";
 }).join("");
 $("team-statistics").innerHTML=state.teams.map(t=>({team:t,stats:PM_STATS.teamTotals(t)})).sort((a,b)=>b.stats.HR-a.stats.HR).map(({team:t,stats:s})=>"<tr><td>"+esc(t.name)+"</td><td>"+s.AVG.toFixed(3)+"</td><td>"+s.H+"</td><td>"+s.HR+"</td><td>"+s["2B"]+"</td><td>"+s["3B"]+"</td><td>"+s.SB+"</td><td>"+s.R+"</td><td>"+s.RBI+"</td><td>"+s.SO+"</td><td>"+s.E+"</td><td>"+s.PO+"</td><td>"+s.A+"</td><td>"+s.CS+"</td><td>"+t.wins+"-"+t.losses+"</td><td>"+s.PCT.toFixed(3).replace(/^0/,"")+"</td><td>"+s.RS+"</td><td>"+s.RA+"</td><td>"+s.ERA.toFixed(2)+"</td></tr>").join("");
 const records=state.records||{players:{},teams:{}};
 $("record-book").innerHTML=Object.values(records.players||{}).map(r=>"<tr><td>"+esc(r.label)+"</td><td>"+esc(r.playerName)+"</td><td>"+esc(r.teamName)+"</td><td>"+r.value+"</td><td>"+r.season+"</td></tr>").join("")+Object.values(records.teams||{}).map(r=>"<tr><td>"+esc(r.label)+"</td><td>"+esc(r.teamName)+"</td><td>Equipo</td><td>"+(typeof r.value==="number"&&r.metric==="AVG"?r.value.toFixed(3):r.value)+"</td><td>"+r.season+"</td></tr>").join("");
}

function careerTotals(player,club){
 const totals={...(player.careerStats||{})},current=club?.playerStats?.[player.id]||{};
 Object.keys(current).forEach(k=>totals[k]=(Number(totals[k])||0)+(Number(current[k])||0));
 return totals;
}
function renderLegends(){
 const retired=(state.retiredPlayers||[]).slice().sort((a,b)=>(b.retiredAfterSeason||0)-(a.retiredAfterSeason||0)||(b.careerStats?.H||0)-(a.careerStats?.H||0));
 const query=($("retired-search").value||"").trim().toLocaleLowerCase("es");
 const filtered=retired.filter(p=>(p.name+" "+(p.lastTeamName||"")).toLocaleLowerCase("es").includes(query));
 $("retired-count").textContent=retired.length+" jugadores retirados en la historia de la liga";
 $("retired-players").innerHTML=filtered.length?filtered.map(p=>{const s=p.careerStats||{},avg=s.AB?(s.H/s.AB).toFixed(3):".000";return "<tr><td><button class=\"player-link\" data-player-profile=\""+esc(p.id)+"\">"+esc(p.name)+"</button></td><td>"+esc(p.lastTeamName||"—")+"</td><td>"+p.age+"</td><td>"+p.retiredAfterSeason+"</td><td>"+(p.seasonHistory||[]).length+"</td><td>"+(s.H||0)+"</td><td>"+(s.HR||0)+"</td><td>"+avg+"</td></tr>";}).join(""):"<tr><td colspan=\"8\">"+(retired.length?"No hay retirados que coincidan con la búsqueda.":"Todavía no hay jugadores retirados. Cuando termine su carrera, aparecerán aquí.")+"</td></tr>";
 const all=[];
 state.teams.forEach(club=>club.players.forEach(p=>all.push({player:p,team:club,stats:careerTotals(p,club)})));
 (state.retiredPlayers||[]).forEach(p=>all.push({player:p,team:null,stats:careerTotals(p,null)}));
 const categories=[["H","Hits de por vida",s=>s.H||0],["HR","Jonrones de por vida",s=>s.HR||0],["SB","Robos de por vida",s=>s.SB||0],["RBI","Carreras impulsadas",s=>s.RBI||0],["W","Victorias de lanzador",s=>s.W||0],["SO_pitch","Ponches de lanzador",s=>s.SO_pitch||0],["SV","Salvamentos",s=>s.SV||0],["AVG","Mejor AVG (mín. 1,000 AB)",s=>(s.AB||0)>=1000?(s.H||0)/s.AB:-1],["ERA","Mejor ERA (mín. 300 IP)",s=>(s.IPouts||0)>=900?(s.ER||0)*27/s.IPouts:Infinity]];
 $("hall-of-fame").innerHTML=categories.map(([key,label,value])=>{const list=all.map(x=>({...x,value:value(x.stats)})).filter(x=>Number.isFinite(x.value)&&(key==="AVG"||key==="ERA"?x.value>=0:x.value>0)).sort((a,b)=>key==="ERA"||key==="AVG"?a.value-b.value:b.value-a.value).slice(0,5);return "<div class=\"hof-category\"><h3>"+label+"</h3><ol>"+(list.length?list.map(x=>"<li><button class=\"player-link\" data-player-profile=\""+esc(x.player.id)+"\">"+esc(x.player.name)+"</button> <span>"+(key==="AVG"?x.value.toFixed(3):key==="ERA"?x.value.toFixed(2):x.value)+"</span></li>").join(""):"<li class=\"muted\">Aún no hay marcas clasificadas.</li>")+"</ol></div>";}).join("");
}
function renderAwards(){
 const history=(state.awardsHistory||[]).slice().sort((a,b)=>b.season-a.season);
 $("season-awards").innerHTML=history.length?history.map(year=>"<div class=\"award-season\"><h3>Temporada "+year.season+"</h3><div class=\"award-grid\">"+(year.awards||[]).map(a=>"<article class=\"award-card\"><b>"+esc(a.label)+"</b><button class=\"player-link\" data-player-profile=\""+esc(a.playerId)+"\">"+esc(a.playerName)+"</button><small>"+esc(a.teamName)+"</small></article>").join("")+"</div></div>").join(""):"<p class=\"muted\">Los premios aparecerán aquí al finalizar cada temporada.</p>";
}
function renderMidseason(){
 const root=$("midseason-event"),event=state.midseasonBreak;
 if(!event||event.completed){root.hidden=true;root.innerHTML="";return;}
 root.hidden=false;
 if(event.phase==="derby"){
  const current=PM_ENGINE.currentDerbyTurn(state),round=event.derby.rounds[event.derby.roundIndex],match=round.matchups[event.derby.matchupIndex];
  const player=current.player,bracket=event.derby.rounds.map(r=>"<div class=\"bracket-round\"><b>"+esc(r.label)+"</b>"+r.matchups.map(m=>"<div class=\"bracket-match\">"+m.players.map((id,i)=>{const p=state.teams.flatMap(c=>c.players).find(x=>x.id===id);return "<span>"+esc(p?.name||"Jugador")+" "+(m.turns[i].done?"· "+m.turns[i].HR+" HR":"")+"</span>";}).join("")+(m.winner?"<small>Avanza: "+esc(state.teams.flatMap(c=>c.players).find(p=>p.id===m.winner)?.name||"")+"</small>":"")+"</div>").join("")+"</div>").join(""),score=match.turns.map((t,i)=>{const p=state.teams.flatMap(c=>c.players).find(x=>x.id===match.players[i]);return "<div class=derby-score><b>"+esc(p?.name||"Jugador")+"</b><span>"+t.HR+" HR · "+t.outs+"/10 outs</span></div>";}).join("");
  root.innerHTML="<p class=eyebrow>PAUSA DE MITAD DE TEMPORADA · DÍA 1</p><h2>Festival de Cuadrangulares</h2><p>Avanza quien conecte más jonrones. Dejar pasar un lanzamiento no suma out; un swing sin HR sí.</p><h3>"+esc(round.label)+" · Duelo "+(event.derby.matchupIndex+1)+"</h3><div class=\"derby-bracket\">"+bracket+"</div>"+score+"<div class=derby-active><b>Turno de "+esc(player?.name||"—")+"</b><small>"+esc(current.team?.name||"")+"</small><p>"+current.turn.HR+" cuadrangulares · "+current.turn.outs+" de 10 outs</p><button id=derby-take class=secondary>Dejar pasar lanzamiento</button> <button id=derby-swing>¡Batear!</button></div><p class=muted>Los ocho participantes fueron seleccionados por HR oficiales al cierre de 36 partidos.</p>";
 }else if(event.phase==="all-star"){
  const groups={A:PM_ENGINE.selectAllStarRoster(state,"A"),B:PM_ENGINE.selectAllStarRoster(state,"B")};
  const list=key=>groups[key].map(p=>"<li>"+esc(p.playerName)+" <small>"+esc(p.teamName)+" · "+esc(p.position)+"</small></li>").join("");
  root.innerHTML="<p class=eyebrow>PAUSA DE MITAD DE TEMPORADA · DÍA 2</p><h2>Juego de Estrellas</h2><p>25 jugadores por grupo. Rendimiento estadístico: 70%; apoyo de la afición: 30%.</p><div class=allstar-rosters><div><h3>Grupo A</h3><ol>"+list("A")+"</ol></div><div><h3>Grupo B</h3><ol>"+list("B")+"</ol></div></div><button id=allstar-play>Disputar Juego de Estrellas</button><p class=muted>Partido de nueve entradas con entradas extras si hay empate. Sus estadísticas no alteran las oficiales de liga.</p>";
 }
}
function renderClubFinance(){
 const e=PM_ENGINE.economyReady(state),money=n=>Math.round(n).toLocaleString("es-NI")+" monedas";
 const levels=[["stadiumLevel","Estadio","stadium"],["academyLevel","Academia juvenil","academy"],["trainingLevel","Campo de entrenamiento","training"]],market=PM_ENGINE.marketListings(state,10);
 $("club-finances").innerHTML="<div class=\"finance-balance\"><small>Presupuesto disponible</small><b>"+money(e.cash)+"</b></div><p class=\"muted\">Aforo: "+e.capacity.toLocaleString("es-NI")+" · Entradas: "+money(e.ticketPrice)+" por persona</p><div class=\"facility-list\">"+levels.map(([key,label,id])=>"<div class=\"facility-row\"><div><b>"+label+"</b><small>Nivel "+e[key]+"/5</small></div><button data-upgrade=\""+id+"\" "+(e[key]>=5?"disabled":"")+">Mejorar</button></div>").join("")+"</div><h3>Mercado de jugadores</h3><div class=\"market-list\">"+(market.length?market.map(p=>"<div class=\"market-player\"><div><b>"+esc(p.name)+"</b><small>"+esc(p.teamName)+" · "+p.position+" · "+p.age+" años · OVR "+p.overall+" · POT "+p.potential+"</small></div><button data-buy-player=\""+esc(p.playerId)+"\">"+money(p.price)+"</button></div>").join(""):"<p class=\"muted\">No hay jugadores disponibles.</p>")+"</div><p class=\"muted\">Ingresos acumulados: "+money(e.lifetimeRevenue)+" · Gastos: "+money(e.lifetimeExpenses)+"</p><p class=\"muted\">El estadio aumenta el aforo y los ingresos; la academia mejora el potencial de los nuevos regens; el entrenamiento acelera el desarrollo de los jugadores jóvenes.</p>";
}
function renderEventHistory(){
 const derby=(state.derbyHistory||[]).slice().sort((a,b)=>b.season-a.season),allstar=(state.allStarHistory||[]).slice().sort((a,b)=>(b.result?.season||0)-(a.result?.season||0));
 $("event-history").innerHTML="<h3>Festival de Cuadrangulares</h3>"+(derby.length?derby.map(x=>"<article class=\"award-card\"><b>Temporada "+x.season+"</b><button class=\"player-link\" data-player-profile=\""+esc(x.champion)+"\">"+esc(x.playerName||"Campeón")+"</button><small>"+esc(x.teamName||"")+"</small></article>").join(""):"<p class=\"muted\">Todavía no hay campeones.</p>")+"<h3>Juegos de Estrellas</h3>"+(allstar.length?allstar.map(x=>{const r=x.result||{};return "<article class=\"award-card\"><b>Temporada "+r.season+"</b><span>Grupo A "+r.score?.A+" – "+r.score?.B+" Grupo B</span><small>MVP: "+esc(r.mvp?.playerName||"—")+" · "+esc(r.mvp?.teamName||"")+"</small></article>";}).join(""):"<p class=\"muted\">Todavía no hay partidos archivados.</p>");
}
function render(){
 const sel=$("team-select");if(!sel.options.length)sel.innerHTML=state.teams.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join("");
 sel.value=state.userTeamId;$("season").textContent=state.season;
 renderMidseason();renderClubFinance();renderEventHistory();const g=next(),seriesNo=Math.floor(state.round/4)+1,gameNo=state.round%4+1;
 $("game-title").textContent=g?"Serie "+seriesNo+" · Juego "+gameNo:(state.midseasonBreak&&!state.midseasonBreak.completed?"Pausa de mitad de temporada":"Temporada regular finalizada");
 $("play-game").disabled=!g;$("simulate-day").disabled=!g;
 const ps=state.postseason,finished=state.round===76;
 $("start-playoffs").disabled=!finished||!!ps;
 $("postseason-title").textContent=ps?(ps.champion?"Campeón nacional":ps.round):"Playoffs pendientes";
 if(ps){if(ps.champion){$("postseason").innerHTML="<strong>Campeón: "+esc(team(ps.champion).name)+"</strong>";}else{$("postseason").innerHTML=ps.series.map(s=>'<div class="playoff-series"><b>'+esc(s.round)+' · '+esc(s.group)+'</b><p>'+esc(team(s.highSeed).name)+' '+s.highWins+' – '+s.lowWins+' '+esc(team(s.lowSeed).name)+'</p><small>'+(s.winner?"Ganador: "+esc(team(s.winner).name):"Al mejor de "+s.bestOf+" · "+s.games.length+" partidos")+'</small><button data-series="'+s.id+'" '+(s.winner?"disabled":"")+'>'+(s.winner?"Serie terminada":"Simular serie completa")+'</button></div>').join("");}}else{$("postseason").innerHTML="Sin clasificados todavía";}
 $("matchup").innerHTML=g?'<div>'+esc(team(g.away).name)+'<small>VISITANTE</small></div><b>VS</b><div>'+esc(team(g.home).name)+'<small>LOCAL</small></div>':(state.midseasonBreak&&!state.midseasonBreak.completed?'Eventos especiales en curso':'Temporada completada');
 const session=state.gameSession&&!state.gameSession.result?state.gameSession:null;
 $("team-select").disabled=!!session;$("set-starter").disabled=!!session;
 $("play-game").disabled=!g||!!session;$("play-game").textContent=session?"Partido en curso":"Iniciar partido";
 $("simulate-day").disabled=!g||!!session;
 $("advance-half").disabled=!session;
 if(session){const defending=session.half==="T"?team(session.homeId):team(session.awayId);const ps=session.pitchingState[defending.id];
  const hs=session.halfState||{outs:0,bases:[null,null,null]};const batting=session.half==="T"?team(session.awayId):team(session.homeId);const occupied=(hs.bases||[]).map((id,i)=>id?(i+1)+"B: "+(batting.players.find(p=>p.id===id)?.name||"corredor"):"").filter(Boolean).join(" · ")||"Bases vacías";
  const lastPlay=session.lastPlay;const lastBatter=lastPlay?.batterId?batting.players.find(p=>p.id===lastPlay.batterId)?.name:"";const outSummary=(lastPlay?.outEvents||[]).map(ev=>{const name=ev.runnerId?(batting.players.find(p=>p.id===ev.runnerId)?.name||"Corredor"):(lastBatter||"Bateador");const cause=ev.cause==="caught_stealing"?"atrapado robando":ev.cause==="double_play"?"eliminado en doble play":ev.cause==="appeal_early_departure"?"eliminado por apelación de salida anticipada":ev.cause==="out_at_home"?"eliminado en home":ev.cause==="sacrifice_fly"?"out en fly de sacrificio":ev.cause==="sacrifice_bunt"?"out en toque de sacrificio":ev.cause==="strikeout"?"ponchado":"out del bateador";return name+" "+cause+" (out "+(ev.outNumber||"?")+")";}).join(", ");const fieldingSummary=(lastPlay?.fieldingEvents||[]).map(ev=>{const fielder=defending.players.find(p=>p.id===ev.fielderId);return (fielder?.name||"Defensor")+(ev.position?" ("+ev.position+")":"")+(ev.cause==="error"?" cometió error":ev.cause==="assist"?" recibió asistencia":" registró out defensivo");}).join(", ");const runnerSummary=(lastPlay?.runnerEvents||[]).map(ev=>{const runner=batting.players.find(p=>p.id===ev.runnerId);const name=runner?.name||"Corredor";const destination=ev.status==="scored"?"anotó":ev.status==="advanced"?"avanzó a "+ev.toBase+"B":ev.status==="reached"?"llegó a "+ev.toBase+"B":ev.status==="held"?"se mantuvo en "+ev.toBase+"B":ev.status==="retreated"?"retrocedió a "+ev.toBase+"B":"dejó de ocupar una base";return name+" "+destination;}).join(", ");const lastPlayText=lastPlay?" · Última jugada: "+(lastPlay.type==="early_departure"?"apelación por salida anticipada de "+(batting.players.find(p=>p.id===lastPlay.runnerId)?.name||"corredor")+(lastPlay.thirdOut?" (tercer out; carrera anulada)":lastPlay.crossedBeforeAppeal?" (home cruzado antes; carrera válida)":" (apelación antes de home; carrera anulada)"):((lastBatter||(lastPlay.batterId?"Bateador":"Jugada sin aparición al plato"))+" · "+(lastPlay.outcome||"jugada")+" · "+(lastPlay.runsScored||0)+" carrera(s)"+(runnerSummary?" · "+runnerSummary:"")+(outSummary?" · Outs: "+outSummary:"")+(fieldingSummary?" · Defensa: "+fieldingSummary:""))):"";
  $("game-session-status").textContent="Entrada "+session.inning+" · "+(session.half==="T"?"Alta":"Baja")+" · "+session.awayRuns+" – "+session.homeRuns+" · Outs: "+hs.outs+" · "+occupied+" · Lanzador: "+(defending.players.find(p=>p.id===ps.pitcherId)?.name||"—")+lastPlayText;
  $("game-pitcher-select").innerHTML=defending.bullpen.filter(id=>!ps.used.includes(id)).map(id=>{const p=defending.players.find(x=>x.id===id);return p?'<option value="'+esc(id)+'">'+esc(p.name)+' · '+p.position+'</option>':"";}).join("");
  $("relieve-pitcher").disabled=defending.id!==state.userTeamId||!defending.bullpen.some(id=>!ps.used.includes(id));
  const fieldPositions=["C","1B","2B","3B","SS","LF","CF","RF"],posSelect=$("game-defense-position"),playerSelect=$("game-defense-player");
  const priorPosition=fieldPositions.includes(posSelect.value)?posSelect.value:"LF";
  posSelect.innerHTML=fieldPositions.map(pos=>'<option value="'+pos+'">'+pos+' · '+(defending.players.find(p=>p.id===defending.fielding?.[pos])?.name||"—")+'</option>').join("");posSelect.value=priorPosition;
  const eligible=defending.bench.filter(id=>{const p=defending.players.find(x=>x.id===id);return p&&(priorPosition==="LF"||priorPosition==="CF"||priorPosition==="RF"?p.position==="OF":p.position===priorPosition);});
  playerSelect.innerHTML=eligible.map(id=>{const p=defending.players.find(x=>x.id===id);return '<option value="'+esc(id)+'">'+esc(p.name)+' · '+p.position+'</option>';}).join("");
  $("substitute-defender").disabled=defending.id!==state.userTeamId||eligible.length===0;
 }else{$("game-session-status").textContent="No hay partido en curso.";$("game-pitcher-select").innerHTML="";$("relieve-pitcher").disabled=true;$("game-defense-position").innerHTML="";$("game-defense-player").innerHTML="";$("substitute-defender").disabled=true;}
 const m=me(),table=PM_ENGINE.standings(state),n=m.wins+m.losses;
 const players=m.players||[];
 const byId=Object.fromEntries(players.map(p=>[p.id,p]));
 $("lineup").innerHTML=(m.lineup||[]).map((id,i)=>{const p=byId[id];const options=players.filter(x=>x.role==="position").map(x=>'<option value="'+esc(x.id)+'" '+(x.id===id?"selected":"")+'>'+esc(x.name)+' · '+x.position+'</option>').join("");return p?"<tr><td>"+(i+1)+"</td><td><select class=\"lineup-choice\" data-slot=\""+i+"\" "+(session?"disabled":"")+">"+options+"</select></td><td>"+p.position+"</td><td>"+p.overall+"</td></tr>":"";}).join("");
 $("rotation").innerHTML=(m.rotation||[]).map((id,i)=>{const p=byId[id];return p?"<li>"+(i+1)+". "+esc(p.name)+" <small>"+p.overall+" OVR</small></li>":"";}).join("");
 const starterSelect=$("starter-select");
 if(starterSelect){starterSelect.innerHTML=(m.rotation||[]).map(id=>{const p=byId[id];return p?'<option value="'+esc(id)+'">'+esc(p.name)+' · '+p.overall+' OVR</option>':"";}).join("");starterSelect.value=m.rotation?.[(m.nextStarter||0)%Math.max(1,m.rotation.length)]||"";}

 $("bullpen").innerHTML=(m.bullpen||[]).map(id=>{const p=byId[id];return p?"<li>"+esc(p.name)+" · "+p.position+" <small>"+p.overall+" OVR</small></li>":"";}).join("");
 $("bench").textContent=(m.bench||[]).map(id=>byId[id]?.name||"").filter(Boolean).join(", ");
 $("roster-summary").textContent=players.length+" jugadores · "+players.filter(p=>p.role==="position").length+" de posición · "+players.filter(p=>p.role==="pitcher").length+" lanzadores";
 $("roster").innerHTML=players.map(p=>"<tr><td><button class=\"player-link\" data-player-profile=\""+esc(p.id)+"\">"+esc(p.name)+"</button></td><td>"+p.position+"</td><td>"+p.age+"</td><td>"+p.overall+"</td><td>"+p.potential+"</td></tr>").join("");
 $("club-name").textContent=m.name;$("record").textContent=m.wins+"–"+m.losses;
 $("pct").textContent=n?(m.wins/n).toFixed(3).replace(/^0/,""):".000";
 $("place").textContent=(PM_ENGINE.standings(state,m.group).findIndex(t=>t.id===m.id)+1)+"º · Grupo "+m.group;
 $("standings").innerHTML=table.map((t,i)=>{const p=t.wins+t.losses;return'<tr><td>'+(i+1)+'</td><td>'+esc(t.name)+' <small>('+t.group+')</small></td><td>'+p+'</td><td>'+t.wins+'</td><td>'+t.losses+'</td><td>'+(p?(t.wins/p).toFixed(3).replace(/^0/,""):".000")+'</td></tr>';}).join("");
 $("news").innerHTML=state.news.map(x=>"<li>"+esc(x)+"</li>").join("");
 $("progress").style.width=(state.round/76*100)+"%";$("progress-label").textContent=state.round+" de 76 partidos · "+Math.floor(state.round/4)+" de 19 series";
 if(state.records&&PM_STATS)state.records=PM_STATS.updateRecords(state.records,state.teams,state.season);
 renderLeagueStats();
 renderLegends();
 PM_ENGINE.save(state);
}
function playGame(){
 const g=next();if(!g||state.gameSession&&!state.gameSession.result)return;
 PM_ENGINE.startGameSession(state,g);state.played[state.round]=[];
 $("game-result").textContent="Partido iniciado. Avanza por medias entradas y decide cuándo usar el bullpen.";render();
}
function advanceHalf(){
 try{const result=PM_ENGINE.advanceGameSession(state);
  if(result.result){const games=state.schedule[state.round]||[];const rest=games.filter(g=>!(g.home===state.gameSession.homeId&&g.away===state.gameSession.awayId)).map(g=>PM_ENGINE.play(state,g));state.played[state.round].push(...rest);state.round++;PM_ENGINE.checkMidseasonBreak(state);$("game-result").textContent="Final ("+result.innings+" entradas): "+result.away+" "+result.awayRuns+" – "+result.homeRuns+" "+result.home+". Ganador: "+result.winner;}
  else $("game-result").textContent=result.halfCompleted?"Tres outs. Media entrada completada. Marcador: "+result.awayRuns+" – "+result.homeRuns+".":"Jugada resuelta"+(result.battersProcessed?" · aparición al plato":" · tercer out en las bases")+". Outs: "+result.outs+". Marcador: "+result.awayRuns+" – "+result.homeRuns+". Puedes hacer cambios antes de la próxima jugada.";
  render();
 }catch(err){$("game-result").textContent=err.message;}
}
function relieve(){try{const s=state.gameSession,teamId=s.half==="T"?s.homeId:s.awayId;PM_ENGINE.changeGamePitcher(state,teamId,$("game-pitcher-select").value);render();}catch(err){$("game-result").textContent=err.message;}}
function substituteDefender(){try{const s=state.gameSession,teamId=s.half==="T"?s.homeId:s.awayId;const result=PM_ENGINE.changeGameDefender(state,teamId,$("game-defense-position").value,$("game-defense-player").value);$("game-result").textContent=result.incoming+" sustituye a "+result.outgoing+" en "+result.position+" y ocupa su puesto al bate.";render();}catch(err){$("game-result").textContent=err.message;}}
$("roster").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("retired-players").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("hall-of-fame").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("season-awards").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("retired-search").addEventListener("input",renderLegends);
$("profile-close").addEventListener("click",()=>$("player-profile").close());
$("player-profile").addEventListener("click",e=>{if(e.target===$("player-profile"))$("player-profile").close();});
$("lineup").addEventListener("change",e=>{const control=e.target.closest(".lineup-choice");if(!control)return;try{PM_ENGINE.setLineupSlot(me(),Number(control.dataset.slot),control.value);state.news.unshift("Alineación actualizada: "+me().players.find(p=>p.id===control.value).name+" ocupa el puesto "+(Number(control.dataset.slot)+1)+".");state.news=state.news.slice(0,8);render();}catch(err){$("game-result").textContent=err.message;render();}});
$("set-starter").addEventListener("click",()=>{try{PM_ENGINE.setStartingPitcher(me(),$("starter-select").value);state.news.unshift("Próximo abridor confirmado: "+me().players.find(p=>p.id===$("starter-select").value).name+".");state.news=state.news.slice(0,8);render();}catch(err){$("game-result").textContent=err.message;}});
$("play-game").addEventListener("click",playGame);
$("advance-half").addEventListener("click",advanceHalf);
$("relieve-pitcher").addEventListener("click",relieve);
$("substitute-defender").addEventListener("click",substituteDefender);
$("game-defense-position").addEventListener("change",()=>render());
$("simulate-day").addEventListener("click",()=>{if(PM_ENGINE.simulateRound(state)){const g=state.played[state.round-1].find(x=>x.home===me().name||x.away===me().name);$("game-result").textContent=g?"Resultado: "+g.away+" "+g.awayRuns+" – "+g.homeRuns+" "+g.home+".":"Fecha simulada.";render();}});
$("club-finances").addEventListener("click",e=>{const buy=e.target.closest("[data-buy-player]");if(buy){try{const result=PM_ENGINE.buyPlayer(state,buy.dataset.buyPlayer);$("game-result").textContent="Fichaje completado: "+result.player+" llega desde "+result.from+" por "+result.price.toLocaleString("es-NI")+" monedas.";render();}catch(err){$("game-result").textContent=err.message;}return;}const button=e.target.closest("[data-upgrade]");if(!button)return;try{const result=PM_ENGINE.facilityUpgrade(state,button.dataset.upgrade);$("game-result").textContent="Mejora completada: nivel "+result.level+". Costo: "+result.cost.toLocaleString("es-NI")+" monedas.";render();}catch(err){$("game-result").textContent=err.message;}});
$("event-history").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("midseason-event").addEventListener("click",e=>{
 if(e.target.id==="allstar-play"){try{const r=PM_ENGINE.simulateAllStarGame(state);$("game-result").textContent="Juego de Estrellas finalizado: Grupo "+r.winner+" "+r.score.A+"–"+r.score.B+". MVP: "+r.mvp.playerName;render();}catch(err){$("game-result").textContent=err.message;}return;}
 if(e.target.id!=="derby-take"&&e.target.id!=="derby-swing")return;
 try{const result=PM_ENGINE.derbyAction(state,e.target.id==="derby-take"?"take":"swing");$("game-result").textContent=result.taken?"Lanzamiento dejado pasar. Sin out.":result.homerun?"¡Cuadrangular! El bateador conserva sus outs.":"No fue jonrón: suma un out.";render();}catch(err){$("game-result").textContent=err.message;}
});
$("team-select").addEventListener("change",e=>{state.userTeamId=e.target.value;render();});
$("new-season").addEventListener("click",()=>{if(confirm("¿Iniciar la siguiente temporada? Se archivarán las estadísticas, los jugadores envejecerán y los retirados serán reemplazados por novatos. No se borrará el historial.")){try{PM_ENGINE.newSeason(state);$("game-result").textContent="Temporada "+state.season+" iniciada. Se conservaron las carreras y se generaron los reemplazos.";render();}catch(err){$("game-result").textContent=err.message;}}});
render();
})();