(() => {
const $=id=>document.getElementById(id);const initialSaveStatus=PM_ENGINE.saveStatus();const loadedState=PM_ENGINE.load();let state=loadedState||PM_ENGINE.newState();Object.defineProperty(window,"PM_CURRENT_STATE",{get:()=>state});let careerStarted=!!loadedState;let selectingNewTeam=false;let saveBlocked=!loadedState&&initialSaveStatus.status!=="empty";const persistState=()=>saveBlocked?false:PM_ENGINE.save(state);
function persistGamecastState(){
 if(persistState())return true;
 const recovered=PM_ENGINE.load();
 if(recovered)state=recovered;
 else saveBlocked=true;
 stopAutoplay();
 throw new Error(recovered
  ?"No se pudo guardar el avance. La simulación se detuvo y se recuperó la última partida guardada."
  :"No se pudo guardar ni recuperar la partida. La simulación se detuvo y el guardado quedó protegido.");
}
const addNews=(message,options={})=>PM_ENGINE.addNews(state,message,options);let autoplayTimer=null,autoplayRunning=false,simulationSpeed="normal",changesWasRunning=false,manualAdvanceRunning=false,keyPauseEnabled=false;const keyPauseSeen=new Set();const commentary=[];let gamecastMode=false;let activeLeagueTab="classification",activeLeaderGroup="batting",activeLeaderMetric="AVG";
const team=id=>state.teams.find(t=>t.id===id)||state.gamecastTeams?.find(t=>t.id===id),gamecastTeam=id=>state.gamecastTeams?.find(t=>t.id===id)||state.teams.find(t=>t.id===id),me=()=>team(state.userTeamId);
const crestMarkup=(club,size=32)=>{
 const index=PM_DATA.teams.find(item=>item.id===club?.id)?.crestIndex;
 if(!Number.isInteger(index))return '<span class="team-crest team-crest-fallback" aria-hidden="true"></span>';
 const col=index%4,row=Math.floor(index/4);
 // Dantos keeps its full atlas-cell width while trimming vertical margins.
 const wideDantos=club?.id==="club-dantos"&&size===30;
 const compactMasaya=club?.id==="club-masaya"&&size===30;
 // Dantos uses its full native 48px atlas cell; crop only the vertical margins.
 const displayWidth=wideDantos?48:compactMasaya?27:size;
 const displayHeight=wideDantos?30:compactMasaya?27:size;
 const atlasSize=wideDantos?48:compactMasaya?27:size;
 const teamClass=club?.id==="club-dantos"?" team-crest-dantos":club?.id==="club-masaya"?" team-crest-masaya":"";
 const offsetY=row*atlasSize+(wideDantos?9:0);
 return '<span class="team-crest'+teamClass+'" role="img" aria-label="Escudo de '+esc(club.name)+'" style="width:'+displayWidth+'px;height:'+displayHeight+'px;background-size:'+(atlasSize*4)+'px '+(atlasSize*5)+'px;background-position:-'+(col*atlasSize)+'px -'+offsetY+'px"></span>';
};
window.PM_UI_CREST=crestMarkup;
const scoutingReportFor=playerId=>(me().scoutingReports||[]).filter(report=>report.playerId===playerId&&state.season-Number(report.season)<=2).sort((a,b)=>b.season-a.season||b.round-a.round)[0]||null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const formatGameDate=g=>{if(!g?.date)return "Fecha por confirmar";const [y,m,d]=g.date.split("-").map(Number);return new Intl.DateTimeFormat("es-NI",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(y,m-1,d,12));};
const formatGameTime=time=>{const [hour,minute]=String(time||"18:00").split(":").map(Number);return ((hour%12)||12)+":"+String(minute||0).padStart(2,"0")+" "+(hour>=12?"p. m.":"a. m.");};
const injuryStatus=p=>p?.injury&&p.injury.gamesRemaining>0?"Lesionado · "+p.injury.label+" · "+p.injury.gamesRemaining+" fecha(s)":"Disponible";
const injuryBadge=p=>p?.injury&&p.injury.gamesRemaining>0?'<small class="injury-status">'+esc(injuryStatus(p))+'</small>':'<small class="muted">Disponible</small>';
function next(){if(state.midseasonBreak&&!state.midseasonBreak.completed)return null;return(state.schedule[state.round]||[]).find(g=>g.home===state.userTeamId||g.away===state.userTeamId)||null;}
let activeTeamRosterFilter="all";
function showTeamRoster(teamId){
 const club=team(teamId);if(!club)return;
 const players=club.players||[],ownTeam=club.id===state.userTeamId,played=(club.wins||0)+(club.losses||0),pct=played?(club.wins/played).toFixed(3).replace(/^0/,""):".000";
 const avg=players.length?Math.round(players.reduce((sum,p)=>sum+(Number(p.overall)||0),0)/players.length):0;
 const root=$("team-profile-content");
 const renderRows=()=>{
  const query=(root.querySelector("#team-roster-search")?.value||"").trim().toLocaleLowerCase("es");
  const filtered=players.filter(p=>(activeTeamRosterFilter==="all"||(activeTeamRosterFilter==="pitchers"?p.role==="pitcher":p.role!=="pitcher"))&&(!query||(String(p.name||"")+" "+String(p.position||"")).toLocaleLowerCase("es").includes(query)));
  root.querySelector("#team-roster-rows").innerHTML=filtered.map(p=>{const report=scoutingReportFor(p.id),potential=ownTeam?(p.potential??"—"):report?report.potentialLow+"–"+report.potentialHigh+" est.":"Sin explorar",scout=ownTeam?"":'<button type="button" class="secondary" data-scout-player="'+esc(p.id)+'">'+(report&&report.season===state.season?"Informe":"Scoutear · "+PM_ENGINE.formatCordobas(25000+Math.round((Number(p.overall)||50)*250)))+'</button>';return '<tr><td><button type="button" class="player-link" data-player-profile="'+esc(p.id)+'">'+esc(p.name)+'</button></td><td>'+esc(p.position||"—")+'</td><td>'+esc(p.age??"—")+'</td><td><b>'+esc(p.overall??"—")+'</b></td><td>'+esc(potential)+'</td><td>'+injuryBadge(p)+'</td><td>'+scout+'</td></tr>';}).join("")||(query?'<tr><td colspan="7" class="muted">No se encontraron jugadores con esa búsqueda.</td></tr>':'<tr><td colspan="7" class="muted">No hay jugadores en esta categoría.</td></tr>');
  root.querySelectorAll("[data-roster-filter]").forEach(button=>{const active=button.dataset.rosterFilter===activeTeamRosterFilter;button.classList.toggle("is-active",active);button.setAttribute("aria-pressed",String(active));});
  root.querySelector("#team-roster-count").textContent=filtered.length+" resultados · "+players.length+" jugadores en plantilla";
 };
 root.innerHTML='<p class="eyebrow">PLANTILLA DEL EQUIPO · GRUPO '+esc(club.group||"—")+'</p><div class="team-profile-heading">'+crestMarkup(club,48)+'<h2>'+esc(club.name)+'</h2></div><div class="team-profile-summary"><div><b>'+(club.wins||0)+'–'+(club.losses||0)+'</b><small>JG–JP</small></div><div><b>'+pct+'</b><small>PCT</small></div><div><b>'+avg+'</b><small>OVR medio</small></div><div><b>'+players.length+'</b><small>Jugadores</small></div></div><div class="team-roster-filters" role="group" aria-label="Filtrar plantilla"><button type="button" class="secondary" data-roster-filter="all" aria-pressed="true">Todos</button><button type="button" class="secondary" data-roster-filter="batters" aria-pressed="false">Bateadores</button><button type="button" class="secondary" data-roster-filter="pitchers" aria-pressed="false">Lanzadores</button></div><label class="team-roster-search-label" for="team-roster-search">Buscar jugador</label><input id="team-roster-search" class="team-roster-search" type="search" placeholder="Nombre o posición…" autocomplete="off"><p id="team-roster-count" class="muted" aria-live="polite"></p><div class="scroll team-roster-scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>POS</th><th>Edad</th><th>OVR</th><th>POT</th><th>Estado</th><th>Scouting</th></tr></thead><tbody id="team-roster-rows"></tbody></table></div>';
 activeTeamRosterFilter="all";renderRows();
 const dialog=$("team-profile");if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
 root.oninput=e=>{if(e.target.matches("#team-roster-search"))renderRows();};
 root.onclick=e=>{const scout=e.target.closest("[data-scout-player]");if(scout){try{const report=PM_ENGINE.scoutPlayer(state,scout.dataset.scoutPlayer);$("team-profile").close();$("game-result").textContent="Informe de scouting listo para "+report.playerName+" · POT estimado "+report.potentialLow+"–"+report.potentialHigh+".";render();}catch(err){$("game-result").textContent=err.message;}return;}const player=e.target.closest("[data-player-profile]");if(player){$("team-profile").close();showPlayerProfile(player.dataset.playerProfile);return;}const filter=e.target.closest("[data-roster-filter]");if(filter){activeTeamRosterFilter=filter.dataset.rosterFilter;renderRows();}};
}
function showPlayerProfile(playerId){
 const found=PM_ENGINE.findPlayer(state,playerId);if(!found)return;
 const p=found.player,c=found.team,current=found.active?PM_ENGINE.playerCombinedSeasonStats(state,p.id):{},bat={...(p.careerStats||{})};const ownPlayer=found.active&&c.id===state.userTeamId,scoutingReport=found.active&&!ownPlayer?scoutingReportFor(p.id):null,potentialLabel=ownPlayer||!found.active?"POT "+(p.potential??"—"):scoutingReport?"POT estimado "+scoutingReport.potentialLow+"–"+scoutingReport.potentialHigh+" · "+scoutingReport.confidence+"%":"POT sin explorar";Object.keys(current).forEach(key=>bat[key]=(Number(bat[key])||0)+(Number(current[key])||0));const currentSplits=found.active?state.teams.filter(team=>team.playerStats?.[p.id]&&Object.values(team.playerStats[p.id]).some(value=>Number(value)>0)).map(team=>({teamId:team.id,teamName:team.name,stats:{...team.playerStats[p.id]}})):[];const history=(p.seasonHistory||[]).concat(found.active?[{season:state.season,teamId:c.id,teamName:c.name,age:p.age,stats:current,teamSplits:currentSplits}]:[]).slice().reverse();
 const avg=PM_STATS.battingAverage(bat),era=PM_STATS.earnedRunAverage(bat);
 const batting=p.role==="position",pitching=p.role==="pitcher";
 const careerLine=batting?'<div class="profile-grid"><div><b>'+bat.G+'</b><small>JJ</small></div><div><b>'+bat.H+'</b><small>Hits</small></div><div><b>'+avg.toFixed(3)+'</b><small>AVG</small></div><div><b>'+bat.HR+'</b><small>HR</small></div><div><b>'+bat.RBI+'</b><small>RBI</small></div><div><b>'+bat.SB+'</b><small>BR</small></div><div><b>'+bat["2B"]+'</b><small>2B</small></div><div><b>'+bat["3B"]+'</b><small>3B</small></div><div><b>'+bat.BB+'</b><small>BB</small></div><div><b>'+bat.SO+'</b><small>SO</small></div></div>':'';
 const pitchLine=pitching?'<div class="profile-grid"><div><b>'+bat.G+'</b><small>JJ</small></div><div><b>'+bat.W+'-'+bat.L+'</b><small>JG-JP</small></div><div><b>'+era.toFixed(2)+'</b><small>ERA</small></div><div><b>'+PM_STATS.innings(bat)+'</b><small>IP</small></div><div><b>'+bat.SO_pitch+'</b><small>SO</small></div><div><b>'+bat.SV+'</b><small>SV</small></div><div><b>'+bat.ER+'</b><small>ER</small></div><div><b>'+bat.BB_allowed+'</b><small>BB</small></div><div><b>'+bat.HA+'</b><small>H permitidos</small></div><div><b>'+bat.HR_allowed+'</b><small>HR permitidos</small></div></div>':'';
 const pitchRepertoire=pitching?(PM_ENGINE.ensurePitchRepertoire?.(p)||p.pitchRepertoire||[]):[];
 const pitchRepertoireLine=pitchRepertoire.length?'<h3>Repertorio de lanzamientos</h3><div class="profile-grid">'+pitchRepertoire.map(pitch=>{const speed=PM_ENGINE.pitchVelocityMph?.(p,pitch.id);return '<div><b>'+esc(pitch.label||pitch.id)+'</b><small>'+(Number.isFinite(speed)?speed+' MPH · ':'')+'Dominio '+Math.round(Number(pitch.mastery)||0)+'/100</small></div>';}).join("")+'</div>':'';
 const attributeLabels=batting?{contact:"Contacto",power:"Poder",speed:"Velocidad",defense:"Defensa"}:{velocity:"Velocidad de lanzamiento",control:"Control",movement:"Movimiento",stamina:"Resistencia"};
  const attributeLine=ownPlayer||!found.active?'<div class="profile-grid">'+Object.entries(p.attributes||{}).map(([key,value])=>'<div><b>'+Math.max(0,Math.min(100,Number(value)||0))+'/100</b><small>'+esc(attributeLabels[key]||key)+'</small></div>').join("")+'</div>':scoutingReport?'<p class="muted">Informe de scouting · Confianza '+scoutingReport.confidence+'%</p><div class="profile-grid">'+scoutingReport.strengths.map(item=>'<div><b>'+item.value+'/100</b><small>'+esc(item.label)+' · Fortaleza</small></div>').concat(scoutingReport.weaknesses.map(item=>'<div><b>'+item.value+'/100</b><small>'+esc(item.label)+' · Debilidad</small></div>')).join("")+'</div>':'<p class="muted">Atributos y potencial ocultos hasta solicitar un informe de scouting.</p>';
 $("profile-content").innerHTML='<p class="eyebrow">'+(found.active?"JUGADOR ACTIVO":"JUGADOR RETIRADO")+' · '+esc(c.name||"Historial")+'</p><h2>'+esc(p.name)+'</h2><p class="muted">'+esc(p.position)+' · Dorsal #'+(p.number||"—")+' · '+p.age+' años · OVR '+p.overall+'/100 · '+potentialLabel+(p.status==="retired"?" · Retirado tras "+p.retiredAfterSeason:"")+'</p>'+'<h3>Atributos (0–100)</h3>'+attributeLine+'<h3>Estadísticas oficiales de Pomares Manager</h3>'+(batting?careerLine:pitchLine)+pitchRepertoireLine+'<h3>Palmarés individual</h3>'+(()=>{const h=PM_ENGINE.summarizePlayerAwards(p);const items=[['Guantes de Oro',h.goldGlove],['MVP',h.mvp],['Mejor Lanzador',h.bestPitcher],['Novato del Año',h.rookie],['Campeón de Bateo',h.battingChampion],['Líder de Jonrones',h.homeRunLeader],['Convocatorias al Juego de Estrellas',h.allStarSelections],['MVP del Juego de Estrellas',h.allStarMvp],['Campeón del Festival de Cuadrangulares',h.derbyTitles]].filter(x=>x[1]>0);return items.length?'<div class="profile-grid">'+items.map(x=>'<div><b>'+x[1]+'</b><small>'+x[0]+'</small></div>').join('')+'</div>':'<p class="muted">Todavía no tiene premios ni participaciones especiales.</p>';})()+'<h3>Historial de reconocimientos</h3>'+(p.awards?.length?'<ul class="award-list">'+p.awards.slice().sort((a,b)=>b.season-a.season).map(a=>'<li><b>'+esc(a.label)+'</b> · '+a.season+'</li>').join('')+'</ul>':'<p class="muted">Todavía no tiene premios de temporada.</p>')+'<h3>Noticias y momentos destacados</h3>'+(()=>{const stories=[...(state.news||[]),...(state.newsArchive||[])].filter(item=>(item.playerIds||[]).includes(p.id)).sort((a,b)=>(Number(b.createdOrder)||0)-(Number(a.createdOrder)||0));return stories.length?'<ul class="award-list">'+stories.map(item=>'<li><b>Temporada '+(Number.isInteger(item.season)?item.season:"sin dato")+'</b> · '+esc(item.message)+'</li>').join("")+'</ul>':'<p class="muted">Todavía no hay noticias históricas vinculadas a este jugador.</p>';})()+'<h3>Historial por temporada</h3><div class="scroll"><table><thead><tr><th>Año</th><th>Club</th><th>Edad</th><th>JJ</th><th>H</th><th>HR</th><th>AVG / ERA</th></tr></thead><tbody>'+history.map(row=>{const st=row.stats||{},value=batting?(st.AB?(st.H/st.AB).toFixed(3):".000"):(st.IPouts?(st.ER*27/st.IPouts).toFixed(2):"0.00");return '<tr><td>'+row.season+'</td><td>'+(()=>{const clubs=(row.teamSplits||[]).map(split=>split.teamName).filter(Boolean);const names=clubs.length?clubs:[row.teamName].filter(Boolean);return names.length>1?'<b>Varios equipos</b><small>'+names.map(esc).join(' / ')+'</small>':esc(names[0]||"—");})()+'</td><td>'+row.age+'</td><td>'+st.G+'</td><td>'+st.H+'</td><td>'+st.HR+'</td><td>'+value+'</td></tr>';}).join("")+'</tbody></table></div>';
 const dialog=$("player-profile");if(dialog.showModal&&!dialog.open)dialog.showModal();else if(!dialog.open)dialog.setAttribute("open","");
}

function renderLeagueStats(){
 const groups={
  batting:[["AVG","Promedio de bateo"],["H","Hits"],["HR","Cuadrangulares"],["2B","Dobles"],["3B","Triples"],["RBI","Carreras impulsadas"],["R","Carreras anotadas"],["SB","Bases robadas"],["CS","Atrapado robando"],["BB","Bases por bolas"],["SO","Ponches recibidos"]],
  pitching:[["ERA","Efectividad (ERA)"],["W","Victorias"],["SO_pitch","Ponches lanzados"],["SV","Salvamentos"]],
  defense:[["E","Errores"],["PO","Outs (PO)"],["A","Asistencias"]]
 };
 const groupLabels={batting:"Bateo",pitching:"Pitcheo",defense:"Defensa"},metrics=groups[activeLeaderGroup]||groups.batting;
 if(!metrics.some(([metric])=>metric===activeLeaderMetric))activeLeaderMetric=metrics[0][0];
 const metric=activeLeaderMetric,label=metrics.find(item=>item[0]===metric)?.[1]||metric,rows=PM_STATS.leaderboard(state.teams,metric).slice(0,10);
 $("league-leaders").innerHTML='<div class="leader-group-tabs" role="group" aria-label="Área estadística">'+Object.entries(groupLabels).map(([key,name])=>'<button type="button" class="leader-group-tab '+(activeLeaderGroup===key?'is-active':'')+'" data-leader-group="'+key+'" aria-pressed="'+(activeLeaderGroup===key)+'">'+name+'</button>').join("")+'</div><div class="leader-metric-tabs" role="group" aria-label="Categoría estadística">'+metrics.map(([key,name])=>'<button type="button" class="leader-metric-tab '+(metric===key?'is-active':'')+'" data-leader-metric="'+key+'" aria-pressed="'+(metric===key)+'">'+name+'</button>').join("")+'</div><div class="leader-table-heading"><b>Top 10 · '+label+'</b><span>'+rows.length+' jugador(es) clasificados</span></div><div class="scroll league-table-scroll"><table class="league-table leader-table"><thead><tr><th>#</th><th>Jugador</th><th>Equipo</th><th title="'+esc(label)+'">Valor</th></tr></thead><tbody>'+(rows.length?rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td><button type="button" class="player-link" data-player-profile="'+esc(r.id)+'">'+esc(r.name)+'</button></td><td>'+esc(r.teamName)+'</td><td><b>'+(metric==="AVG"?r.value.toFixed(3):metric==="ERA"?r.value.toFixed(2):r.value)+'</b></td></tr>').join(""):'<tr><td colspan="4" class="muted">Todavía no hay estadísticas para esta categoría.</td></tr>')+'</tbody></table></div>';
 $("team-statistics").innerHTML=state.teams.map(t=>({team:t,stats:PM_STATS.teamTotals(t)})).sort((a,b)=>b.stats.HR-a.stats.HR).map(({team:t,stats:s})=>"<tr><td>"+esc(t.name)+"</td><td>"+s.AVG.toFixed(3)+"</td><td>"+s.H+"</td><td>"+s.HR+"</td><td>"+s["2B"]+"</td><td>"+s["3B"]+"</td><td>"+s.SB+"</td><td>"+s.R+"</td><td>"+s.RBI+"</td><td>"+s.SO+"</td><td>"+s.E+"</td><td>"+s.PO+"</td><td>"+s.A+"</td><td>"+s.CS+"</td><td>"+t.wins+"-"+t.losses+"</td><td>"+s.PCT.toFixed(3).replace(/^0/,"")+"</td><td>"+s.RS+"</td><td>"+s.RA+"</td><td>"+s.ERA.toFixed(2)+"</td></tr>").join("");
 const records=state.records||{players:{},teams:{}};
 $("record-book").innerHTML=Object.values(records.players||{}).map(r=>"<tr><td>"+esc(r.label)+"</td><td><button class='player-link' data-player-profile='"+esc(r.playerId)+"'>"+esc(r.playerName)+"</button></td><td>"+esc(r.teamName)+"</td><td>"+(r.metric==="AVG"?Number(r.value).toFixed(3):r.metric==="ERA"?Number(r.value).toFixed(2):r.value)+"</td><td>"+r.season+"</td></tr>").join("")+Object.values(records.teams||{}).map(r=>"<tr><td>"+esc(r.label)+"</td><td>"+esc(r.teamName)+"</td><td>Equipo</td><td>"+(typeof r.value==="number"&&r.metric==="AVG"?r.value.toFixed(3):r.value)+"</td><td>"+r.season+"</td></tr>").join("");
 const emptyRecords=$("pre-league-records");if(emptyRecords)emptyRecords.innerHTML="<tr><td colspan=\"5\">La liga comienza sin récords anteriores. Las marcas aparecerán conforme se jueguen temporadas.</td></tr>";
}

function careerTotals(player,club){
 const totals={...(player.careerStats||{})},current=club?PM_ENGINE.playerCombinedSeasonStats(state,player.id):{};
 Object.keys(current).forEach(k=>totals[k]=(Number(totals[k])||0)+(Number(current[k])||0));
 return totals;
}
function renderLegends(){
 if(!$("retired-search")||!$("retired-count")||!$("retired-players")||!$("hall-of-fame"))return;
 const retired=(state.retiredPlayers||[]).slice().sort((a,b)=>(b.retiredAfterSeason||0)-(a.retiredAfterSeason||0)||(b.careerStats?.H||0)-(a.careerStats?.H||0));
 const query=($("retired-search").value||"").trim().toLocaleLowerCase("es");
 const filtered=retired.filter(p=>(p.name+" "+(p.lastTeamName||"")).toLocaleLowerCase("es").includes(query));
 $("retired-count").textContent=retired.length+" jugadores retirados en la historia de la liga";
 $("retired-players").innerHTML=filtered.length?filtered.map(p=>{const s=p.careerStats||{},avg=s.AB?(s.H/s.AB).toFixed(3):".000";return "<tr><td><button class=\"player-link\" data-player-profile=\""+esc(p.id)+"\">"+esc(p.name)+"</button></td><td>"+esc(p.lastTeamName||"—")+"</td><td>"+p.age+"</td><td>"+p.retiredAfterSeason+"</td><td>"+(p.seasonHistory||[]).length+"</td><td>"+(s.H||0)+"</td><td>"+(s.HR||0)+"</td><td>"+avg+"</td></tr>";}).join(""):"<tr><td colspan=\"8\">"+(retired.length?"No hay retirados que coincidan con la búsqueda.":"Todavía no hay jugadores retirados. Cuando termine su carrera, aparecerán aquí.")+"</td></tr>";
 const all=[];
 (state.retiredPlayers||[]).forEach(p=>all.push({player:p,team:null,stats:careerTotals(p,null)}));
 const categories=[["H","Hits de por vida",s=>s.H||0],["HR","Jonrones de por vida",s=>s.HR||0],["SB","Robos de por vida",s=>s.SB||0],["RBI","Carreras impulsadas",s=>s.RBI||0],["W","Victorias de lanzador",s=>s.W||0],["SO_pitch","Ponches de lanzador",s=>s.SO_pitch||0],["SV","Salvamentos",s=>s.SV||0],["AVG","Mejor AVG (mín. 1,000 AB)",s=>(s.AB||0)>=1000?(s.H||0)/s.AB:-1],["ERA","Mejor ERA (mín. 300 IP)",s=>(s.IPouts||0)>=900?(s.ER||0)*27/s.IPouts:Infinity]];
 $("hall-of-fame").innerHTML=categories.map(([key,label,value])=>{const list=all.map(x=>({...x,value:value(x.stats)})).filter(x=>Number.isFinite(x.value)&&(key==="AVG"||key==="ERA"?x.value>=0:x.value>0)).sort((a,b)=>key==="ERA"||key==="AVG"?a.value-b.value:b.value-a.value).slice(0,5);return "<div class=\"hof-category\"><h3>"+label+"</h3><ol>"+(list.length?list.map(x=>"<li><button class=\"player-link\" data-player-profile=\""+esc(x.player.id)+"\">"+esc(x.player.name)+"</button> <span>"+(key==="AVG"?x.value.toFixed(3):key==="ERA"?x.value.toFixed(2):x.value)+"</span></li>").join(""):"<li class=\"muted\">Aún no hay marcas clasificadas.</li>")+"</ol></div>";}).join("");
}
function renderAwards(){
 const history=(state.awardsHistory||[]).slice().sort((a,b)=>b.season-a.season),current=history.find(year=>year.season===state.season),past=history.filter(year=>year.season!==state.season);
 const cards=year=>'<div class="award-season"><h4>Temporada '+year.season+'</h4><div class="award-grid">'+(year.awards||[]).map(a=>'<article class="award-card"><b>'+esc(a.label)+'</b><button class="player-link" data-player-profile="'+esc(a.playerId)+'">'+esc(a.playerName)+'</button><small>'+esc(a.teamName)+'</small></article>').join("")+'</div></div>';
 $("season-awards-current").innerHTML=current?cards(current):'<div class="league-empty-state"><b>Premios de '+state.season+' pendientes</b><p>Los reconocimientos oficiales se entregan al finalizar la temporada, cuando se hayan completado los partidos y las evaluaciones individuales.</p></div>';
 $("season-awards").innerHTML=past.length?past.map(cards).join(""):'<p class="muted">Todavía no hay premios de temporadas anteriores. Los ganadores se archivarán aquí al cerrar cada temporada.</p>';
}

function renderMidseason(){
 const root=$("midseason-event");if(!root)return;
 const event=state.midseasonBreak;
 if(!event||event.completed){root.hidden=true;root.innerHTML="";return;}
 root.hidden=false;
 if(event.phase==="derby"){
  const rounds=event.derby?.rounds||[],playerById=id=>state.teams.find(club=>club.players.some(player=>player.id===id))?.players.find(player=>player.id===id);
  const bracket=rounds.map(round=>"<div class=\"bracket-round\"><b>"+esc(round.label)+"</b>"+round.matchups.map(match=>"<div class=\"bracket-match\">"+match.players.map((id,index)=>{const player=playerById(id),turn=match.turns[index];return "<span>"+esc(player?.name||"Jugador")+" · "+(turn?.HR||0)+" HR"+(turn?.done?" · Final":" · "+(turn?.outs||0)+"/10 outs")+"</span>";}).join("")+(match.winner?"<small>Avanza: "+esc(playerById(match.winner)?.name||"")+"</small>":"")+"</div>").join("")+"</div>").join("");
  root.innerHTML="<p class=eyebrow>PAUSA DE MITAD DE TEMPORADA · DÍA 1</p><h2>Festival de Cuadrangulares</h2><p>La competencia se ejecuta automáticamente y se transmite en el Gamecast. No controlas a los participantes.</p><div class=\"derby-bracket\">"+bracket+"</div><button id=derby-watch-gamecast>"+(state.gamecastEvent==="derby"?"Continuar en Gamecast":"Ver festival en Gamecast")+"</button>";
 }else if(event.phase==="all-star"){
  const allStar=event.allStar||{},groups=allStar.groups||{A:PM_ENGINE.selectAllStarRoster(state,"A"),B:PM_ENGINE.selectAllStarRoster(state,"B")};
  const list=key=>groups[key].map(player=>"<li>"+esc(player.playerName)+" <small>"+esc(player.teamName)+" · "+esc(player.position)+"</small></li>").join("");
  const rosters="<div class=allstar-rosters><div><h3>Grupo A</h3><ol>"+list("A")+"</ol></div><div><h3>Grupo B</h3><ol>"+list("B")+"</ol></div></div>";
  root.innerHTML="<p class=eyebrow>PAUSA DE MITAD DE TEMPORADA · DÍA 2</p><h2>Juego de Estrellas</h2><p>25 jugadores por grupo. En el Gamecast controlarás al grupo de tu club: "+(me()?.group||"A")+".</p>"+rosters+"<button id=allstar-start>"+(allStar.session?"Continuar Juego de Estrellas en Gamecast":"Jugar Juego de Estrellas en Gamecast")+"</button><p class=muted>Exhibición de nueve entradas, corredor automático en segunda desde la décima y empate posible tras 12 entradas. No modifica las estadísticas oficiales de los clubes.</p>";
 }
}
function renderClubScouting(){
 const root=$("club-scouting");if(!root)return;
 const reports=(me().scoutingReports||[]).slice().sort((a,b)=>b.season-a.season||b.round-a.round).slice(0,10);
 root.innerHTML=reports.length?'<div class="stats"><div><b>'+reports.length+'</b><small>Informes recientes</small></div><div><b>'+reports.filter(report=>report.season===state.season).length+'</b><small>Esta temporada</small></div></div><ul class="award-list">'+reports.map(report=>'<li><b>'+esc(report.playerName)+'</b> · '+esc(report.sourceTeamName)+' · '+esc(report.position)+' · OVR '+report.overall+' · POT estimado '+report.potentialLow+'–'+report.potentialHigh+' ('+report.confidence+'%) · Encaje '+report.fit+'<small>Fortalezas: '+report.strengths.map(item=>esc(item.label)+' '+item.value).join(', ')+' · Debilidades: '+report.weaknesses.map(item=>esc(item.label)+' '+item.value).join(', ')+' · Temporada '+report.season+'</small></li>').join('')+'</ul>':'<p class="muted">No hay informes de scouting. Explora jugadores rivales o agentes libres para conocer su potencial estimado, fortalezas y encaje.</p>';
}
function renderClubRivalries(){
 const root=$("club-rivalries");if(!root)return;
 const rivals=PM_ENGINE.clubRivalries(state,state.userTeamId);
 root.innerHTML=rivals.length?'<div class="stats"><div><b>'+rivals.length+'</b><small>Rivalidades registradas</small></div><div><b>'+rivals.filter(item=>item.historic).length+'</b><small>Clásicos históricos</small></div></div><ul class="award-list">'+rivals.slice(0,8).map(item=>'<li><b>'+esc(item.rivalName)+'</b> · '+item.wins+'–'+item.losses+' · '+item.games+' juegos · '+item.playoffGames+' de playoffs · '+item.intensity+'/100 · '+item.label+(item.historic?' · Importancia #'+item.historicImportance:'')+(item.lastMeeting?' · Último: '+item.lastMeeting.ourRuns+'–'+item.lastMeeting.rivalRuns+' ('+item.lastMeeting.season+')':'')+'</li>').join('')+'</ul>':'<p class="muted">Las rivalidades históricas aparecen desde el inicio; sus estadísticas se completan con partidos de temporada regular y playoffs.</p>';
}
function renderBoardExpectations(){
 const root=$("board-expectations");if(!root)return;
 const data=PM_ENGINE.boardExpectationData(state,state.userTeamId);
 if(!data){root.innerHTML='<p class="muted">No hay una directiva asignada.</p>';return;}
 const latest=data.latest;
 root.innerHTML='<div class="stats"><div><b>Top '+data.targetRank+'</b><small>Objetivo del Grupo '+esc(data.group)+'</small></div><div><b>'+data.currentRank+'º</b><small>Posición actual</small></div><div><b>'+data.confidence+'/100</b><small>Confianza</small></div></div><p class="muted"><b>'+data.status+'</b> · '+data.outlook+'.</p><p class="muted">La directiva evalúa los resultados al terminar la temporada. Si la confianza cae demasiado y el equipo queda lejos del objetivo, puede cambiar al manager.</p>'+(latest?'<h3>Última evaluación · Temporada '+latest.season+'</h3><p class="muted">Objetivo: '+latest.targetRank+'º · Resultado: '+latest.finalRank+'º · '+esc(latest.result)+' · Confianza '+latest.confidenceBefore+' → '+latest.confidenceAfter+'</p>':'<p class="muted">Todavía no hay una evaluación de temporada archivada.</p>')+(data.history.length>1?'<h3>Historial de evaluaciones</h3><ul class="award-list">'+data.history.slice(1).map(item=>'<li><b>'+item.season+'</b> · Meta '+item.targetRank+'º · Puesto '+item.finalRank+'º · Confianza '+item.confidenceAfter+'/100</li>').join('')+'</ul>':'');
}
function renderClubMuseum(){
 const root=$("club-museum");if(!root)return;
 const museum=PM_ENGINE.clubMuseumData(state,state.userTeamId);
 if(!museum){root.innerHTML='<p class="muted">Selecciona un club para consultar su museo.</p>';return;}
 const summary='<div class="stats"><div><b>'+museum.championships.length+'</b><small>Campeonatos</small></div><div><b>'+museum.legends.length+'</b><small>Leyendas</small></div><div><b>'+museum.records.length+'</b><small>Récords del club</small></div></div>';
 const trophies= museum.championships.length?'<ul class="award-list">'+museum.championships.map(item=>'<li><b>Temporada '+item.season+'</b> · Campeón nacional'+(item.runnerUpName?' · Final ante '+esc(item.runnerUpName):'')+'</li>').join('')+'</ul>':'<p class="muted">El club todavía no ha ganado el campeonato nacional.</p>';
 const runners= museum.runnerUps.length?'<ul class="award-list">'+museum.runnerUps.map(item=>'<li><b>Temporada '+item.season+'</b> · Subcampeón nacional ante '+esc(item.championName||"el campeón")+'</li>').join('')+'</ul>':'<p class="muted">No hay finales nacionales como subcampeón registradas.</p>';

 const legends=museum.legends.length?'<ul class="award-list">'+museum.legends.slice(0,10).map(player=>'<li><button class="player-link" data-player-profile="'+esc(player.id)+'">'+esc(player.name)+'</button> · '+player.awardCount+' premio(s) · '+player.games+' JJ · '+player.hits+' H · '+player.homeRuns+' HR</li>').join('')+'</ul>':'<p class="muted">Las leyendas aparecerán aquí cuando jugadores históricos terminen su carrera en este club.</p>';
 const records=museum.records.length?'<ul class="award-list">'+museum.records.map(record=>'<li><b>'+esc(record.label||record.metric)+'</b> · '+esc(String(record.value))+' · Temporada '+record.season+'</li>').join('')+'</ul>':'<p class="muted">El libro de récords del club todavía está por escribirse.</p>';
 const managers=museum.managers.length?'<ul class="award-list">'+museum.managers.map(manager=>'<li><b>'+esc(manager.name)+'</b> · '+(manager.career?.championships||0)+' campeonato(s) · '+(manager.winPct*100).toFixed(1)+'% de victorias</li>').join('')+'</ul>':'<p class="muted">Todavía no hay managers históricos con temporadas registradas.</p>';
 const allStars=museum.allStarMVPs.length?'<ul class="award-list">'+museum.allStarMVPs.map(item=>'<li><b>Temporada '+item.season+'</b> · MVP del Juego de Estrellas: '+esc(item.playerName||"Jugador")+'</li>').join('')+'</ul>':'<p class="muted">Ningún jugador del club ha sido MVP del Juego de Estrellas todavía.</p>';
 $("club-museum").innerHTML=summary+'<h3>Campeonatos nacionales</h3>'+trophies+'<h3>Finales nacionales</h3>'+runners+'<h3>Leyendas del club</h3>'+legends+'<h3>Récords históricos</h3>'+records+'<h3>Managers históricos</h3>'+managers+'<h3>MVP del Juego de Estrellas</h3>'+allStars;
}
function renderClubFinance(){
 const e=PM_ENGINE.economyReady(state),money=n=>PM_ENGINE.formatCordobas(n),club=state.teams.find(t=>t.id===state.userTeamId),allMarket=PM_ENGINE.marketListings(state,1000),selectedPosition=$("market-position-filter")?.value||"all",market=selectedPosition==="all"?allMarket:allMarket.filter(item=>item.position===selectedPosition),marketPositions=["C","1B","2B","3B","SS","OF","SP","RP"],positionLabels={"C":"Catcher","1B":"Primera base","2B":"Segunda base","3B":"Tercera base","SS":"Campocorto","OF":"Jardinero","SP":"Abridor","RP":"Relevista"},season=e.currentSeason||(e.financialHistory||[]).slice(-1)[0];
 const levels=[["stadiumLevel","Estadio","stadium"],["academyLevel","Academia juvenil","academy"],["trainingLevel","Campo de entrenamiento","training"]];
 const postseason=e.currentPostseason&&e.currentPostseason.season===state.season?e.currentPostseason:null,postseasonHistory=(e.postseasonHistory||[]).slice().sort((a,b)=>(b.season||0)-(a.season||0)).slice(0,3);
 const postseasonSummary=item=>{const expenses=Number.isFinite(Number(item.totalExpenses))?Number(item.totalExpenses):(Number(item.payroll)||0)+(Number(item.upkeep)||0)+(Number(item.scouting)||0);return "<p class=\"muted\">Temporada "+Number(item.season||0)+" · "+(item.games||0)+" juegos · Locales "+(item.homeGames||0)+" · Visitantes "+(item.awayGames||0)+" · Ingresos "+money(item.revenue)+" · Gastos "+money(expenses)+" · Resultado "+money(item.profit)+"</p><p class=\"muted\">Taquilla "+money(item.gate)+" · Merchandising "+money(item.merchandise)+" · Patrocinio "+money(item.sponsorship)+" · Nómina "+money(item.payroll)+" · Operación "+money(item.upkeep)+" · Scouting "+money(item.scouting||0)+"</p>";};
 const postseasonPanel="<section data-finance-block=\"postseason\" class=\"postseason-finance\"><h3>Balance de postemporada</h3>"+(postseason?"<p class=\"muted\">Libro activo · Temporada "+postseason.season+" · "+(postseason.games||0)+" juegos</p>"+postseasonSummary(postseason):"<p class=\"muted\">No hay actividad de postemporada en curso.</p>")+(postseasonHistory.length?"<details><summary>Historial de postemporada ("+postseasonHistory.length+")</summary>"+postseasonHistory.map(postseasonSummary).join("")+"</details>":"<p class=\"muted\">Los balances aparecerán aquí al finalizar una postemporada.</p>")+"</section>";
 const contracts=club.players.slice().sort((a,b)=>(b.overall||0)-(a.overall||0)).map(p=>"<div class=\"contract-row\"><div><b>"+esc(p.name)+"</b><small>OVR "+p.overall+" · "+(p.contractYears||0)+" temporada(s) restantes</small></div><input type=\"number\" min=\""+Math.round((p.overall||50)*700)+"\" max=\""+Math.round((p.overall||50)*6000+100000)+"\" step=\"1000\" value=\""+(p.salary||0)+"\" data-salary=\""+esc(p.id)+"\"><select data-years=\""+esc(p.id)+"\"><option value=\"1\">1 año</option><option value=\"2\" selected>2 años</option><option value=\"3\">3 años</option><option value=\"4\">4 años</option><option value=\"5\">5 años</option></select><button data-contract=\""+esc(p.id)+"\">Renovar</button></div>").join("");
 $("club-finances").innerHTML="<div data-finance-block=\"balance\" class=\"finance-balance\"><small>Presupuesto disponible</small><b>"+money(e.cash)+"</b></div><p data-finance-block=\"stadium\" class=\"muted\"><b>Estadio:</b> "+esc(club.stadium?.name||("Estadio de "+club.name))+" · <b>Capacidad:</b> "+(club.stadium?.capacity||e.capacity).toLocaleString("es-NI")+" espectadores</p><p data-finance-block=\"gate\" class=\"muted\">Aforo: "+(club.stadium?.capacity||e.capacity).toLocaleString("es-NI")+" espectadores · Entradas: "+money(e.ticketPrice)+" por persona</p><div data-finance-block=\"ticket\" class=\"ticket-control\"><label>Precio de entrada (C$ 60–250)</label><input type=\"number\" min=\"60\" max=\"250\" step=\"5\" value=\""+e.ticketPrice+"\" id=\"ticket-price\"><button data-ticket-save>Actualizar precio</button></div><div data-finance-block=\"facilities\" class=\"facility-list\">"+levels.map(([key,label,id])=>{const q=PM_ENGINE.facilityUpgradeQuote(state,id);return "<div class=\"facility-row\"><div><b>"+label+"</b><small>Nivel "+q.level+(id==="stadium"?"":" /"+window.PM_CONFIG.MAX_FACILITY_LEVEL)+" · "+(q.maxed?"Máximo":"Próximo: "+money(q.cost))+(q.maxed?"":" · Disponible: "+money(q.cash)+(q.canAfford?"":" · Faltan: "+money(q.shortfall)))+"</small></div><button data-upgrade=\""+id+"\" "+(q.maxed?"disabled":"")+">"+(q.maxed?"Máximo":"Mejorar")+"</button></div>"}).join("")+"</div><h3 data-finance-block=\"report-title\">Balance de temporada</h3>"+(season?"<p data-finance-block=\"report-summary\" class=\"muted\">Ingresos "+money(season.revenue)+" · Gastos "+money(season.payroll+season.upkeep+(season.scouting||0))+" · Resultado "+money(season.profit)+"</p><p data-finance-block=\"report-breakdown\" class=\"muted\">Taquilla "+money(season.gate)+" · Merchandising "+money(season.merchandise)+" · Patrocinio "+money(season.sponsorship)+" · Nómina "+money(season.payroll)+" · Scouting "+money(season.scouting||0)+"</p>":"<p class=\"muted\">El informe se completa al terminar la temporada.</p>")+postseasonPanel+"<p data-finance-block=\"lifetime\" class=\"muted\">Acumulado histórico: ingresos "+money(e.lifetimeRevenue)+" · gastos "+money(e.lifetimeExpenses)+"</p><details data-finance-block=\"contracts\" class=\"contract-panel\"><summary>Contratos de la plantilla (25 jugadores)</summary><p class=\"muted\">Ajusta el salario anual y la duración. La nómina se descuenta durante toda la temporada, juegues en casa o como visitante.</p>"+contracts+"</details><h3 data-finance-block=\"market-title\">Mercado de jugadores</h3><label data-finance-block=\"market-filter\" for=\"market-position-filter\">Filtrar por posición</label><select id=\"market-position-filter\" data-finance-block=\"market-filter\"><option value=\"all\">Todas las posiciones</option>"+marketPositions.map(position=>'<option value="'+esc(position)+'" '+(selectedPosition===position?"selected":"")+'>'+esc(positionLabels[position]||position)+'</option>').join("")+"</select><div data-finance-block=\"market-list\" class=\"market-list\">"+(market.length?market.map(p=>{const report=scoutingReportFor(p.playerId),potential=report?"POT est. "+report.potentialLow+"–"+report.potentialHigh+" · "+report.confidence+"%":"POT sin explorar";return "<div class=\"market-player\"><div><b>"+esc(p.name)+"</b><small>"+esc(p.teamName)+" · "+p.position+" · "+p.age+" años · OVR "+p.overall+" · "+potential+"</small></div><button class=\"secondary\" data-scout-player=\""+esc(p.playerId)+"\">"+(report&&report.season===state.season?"Informe listo":"Scoutear · "+money(25000+Math.round(p.overall*250)))+"</button><button data-buy-player=\""+esc(p.playerId)+"\">"+money(p.price)+"</button></div>"}).join(""):"<p class=\"muted\">No hay jugadores disponibles.</p>")+"</div><p data-finance-block=\"explanation\" class=\"muted\">El estadio aumenta aforo e ingresos. La Academia genera 2–5 prospectos por temporada (OVR 40–65) y eleva gradualmente su potencial medio de 65 a 75. El Campo acelera el desarrollo y mejora la proporción de potencial alcanzada, sin modificar el potencial. Los patrocinadores aportan ingresos por temporada y el merchandising depende de la asistencia.</p>";
}
window.PM_RENDER_CLUB_FINANCE=renderClubFinance;

function renderLeaguePalmares(){
 const history=(state.championsHistory||[]).slice().sort((a,b)=>b.season-a.season),counts={};
 history.forEach(item=>{counts[item.championName]=(counts[item.championName]||0)+1;});
 const ranking=Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"es"));
 $("league-palmares").innerHTML="<div class=\"palmares-summary\"><div><b>"+history.length+"</b><small>Campeonatos disputados</small></div><div><b>"+(ranking[0]?.[1]||0)+"</b><small>Máximo de títulos</small></div></div><h3>Clubes más laureados</h3>"+(ranking.length?"<ol class=\"palmares-ranking\">"+ranking.map(([name,titles])=>"<li><span>"+esc(name)+"</span><b>"+titles+" "+(titles===1?"título":"títulos")+"</b></li>").join("")+"</ol>":"<p class=\"muted\">Aún no hay títulos. El primer campeón se registrará al ganar la Gran Final.</p>")+"<h3>Campeones por temporada</h3>"+(history.length?"<div class=\"scroll\"><table><thead><tr><th>Temporada</th><th>Campeón</th><th>Subcampeón</th><th>Final</th></tr></thead><tbody>"+history.map(x=>"<tr><td>"+x.season+"</td><td><b>"+esc(x.championName)+"</b></td><td>"+esc(x.runnerUpName)+"</td><td>"+x.championWins+"–"+x.runnerUpWins+"</td></tr>").join("")+"</tbody></table></div>":"<p class=\"muted\">El historial está vacío: comienza tu propia historia desde cero.</p>");
}
function renderPress(){
 PM_ENGINE.normalizeNews(state);
 const recentEntries=Array.isArray(state.news)?state.news.slice(0,40):[],archiveEntries=Array.isArray(state.newsArchive)?state.newsArchive:[];
 const entries=[...recentEntries,...archiveEntries].sort((a,b)=>(Number(b?.createdOrder)||0)-(Number(a?.createdOrder)||0));
 const filter=$("news-filter").value,seasonFilter=$("news-season-filter").value,teamFilter=$("news-team-filter").value,playerFilter=$("news-player-filter").value,query=$("news-search").value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es");
 const labels={injuries:"Lesiones",transfers:"Mercado",management:"Managers",league:"Liga",results:"Resultados",club:"Club",scouting:"Scouting"};
 const classify=entry=>{if(entry?.category==="league"&&entry?.stage&&/playoffs|wild card|semifinal|gran final/i.test(entry.stage))return ["league","Postemporada"];if(entry?.category&&labels[entry.category])return [entry.category,labels[entry.category]];const s=String(entry?.message??entry).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es");
  if(/lesion|lesionado|sufrio una lesion|recupero/.test(s))return ["injuries",labels.injuries];
  if(/fichaje|ficho|traspaso|mercado|contrato|renovo/.test(s))return ["transfers",labels.transfers];
  if(/manager|directiva|objetivo|despido|deja el cargo/.test(s))return ["management",labels.management];
  if(/playoff|serie final|gran final|semifinal|clasifica|eliminatoria/.test(s))return ["league","Postemporada"];
  if(/gano|resultado|jornada|\u2013|\u2014/.test(s))return ["results",labels.results];
  if(/juego de estrellas|festival|cuadrangulares|premio|record|temporada|estadio|academia|patrocinio|asistencia|campeon|subcampeon/.test(s))return ["league",labels.league];
  return ["club",labels.club];
 };
 const ranked=state.teams.slice().sort((a,b)=>{const ap=(a.wins||0)+(a.losses||0),bp=(b.wins||0)+(b.losses||0),ar=ap?(a.wins||0)/ap:0,br=bp?(b.wins||0)/bp:0;return br-ar||(b.wins||0)-(a.wins||0)||a.name.localeCompare(b.name,"es");});
 const best=ranked[0],userClub=state.teams.find(t=>t.id===state.userTeamId),record=t=>(t?.wins||0)+"-"+(t?.losses||0);
 const streaks=state.teams.map(team=>({team,streak:PM_ENGINE.teamCurrentStreak(state,team.id)})).filter(item=>item.streak.count>=2).sort((a,b)=>b.streak.count-a.streak.count||a.team.name.localeCompare(b.team.name,"es"));
 const userStreak=userClub?PM_ENGINE.teamCurrentStreak(state,userClub.id):null;
 const teamNames=new Map(state.teams.map(team=>[team.id,team.name]));
 const playerNames=new Map([...state.teams.flatMap(team=>team.players||[]),...(state.retiredPlayers||[])].map(player=>[player.id,player.name]));
 const playerOptions=[...playerNames.entries()].filter(([id])=>entries.some(entry=>(entry?.playerIds||[]).includes(id))).sort((a,b)=>a[1].localeCompare(b[1],"es"));
 const seasons=[...new Set(entries.map(entry=>entry?.season).filter(Number.isInteger))].sort((a,b)=>b-a);
 const seasonSelect=$("news-season-filter"),selectedSeason=seasonFilter;
 seasonSelect.innerHTML='<option value="">Todas las temporadas</option>'+seasons.map(season=>'<option value="'+season+'">Temporada '+season+'</option>').join("");
 seasonSelect.value=seasons.some(season=>String(season)===selectedSeason)?selectedSeason:"";
 const setOptions=(element,first,options,selected)=>{element.innerHTML='<option value="">'+first+'</option>'+options.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join("");element.value=options.some(([id])=>id===selected)?selected:"";};
 setOptions($("news-team-filter"),"Todos los equipos",state.teams.map(team=>[team.id,team.name]).sort((a,b)=>a[1].localeCompare(b[1],"es")),teamFilter);
 setOptions($("news-player-filter"),"Todos los jugadores",playerOptions,playerFilter);
 const latest=entries[0],latestMessage=latest?.message??latest??"";
 const headlineCards=[];
 if(best&&(best.wins||best.losses))headlineCards.push('<article class="press-headline"><span>MEJOR RÉCORD</span><b>'+esc(best.name)+'</b><strong>'+record(best)+'</strong><small>Balance actual de temporada</small></article>');
 if(userClub)headlineCards.push('<article class="press-headline"><span>TU FRANQUICIA</span><b>'+esc(userClub.name)+'</b><strong>'+record(userClub)+'</strong><small>Victorias y derrotas</small></article>');
 if(userClub&&userStreak?.count)headlineCards.push('<article class="press-headline"><span>RACHA ACTUAL · TU EQUIPO</span><b>'+esc(userClub.name)+'</b><strong>'+userStreak.count+' '+(userStreak.type==="W"?"victoria(s)":"derrota(s)")+'</strong><small>Secuencia consecutiva vigente</small></article>');
 if(streaks.length){const leader=streaks[0];headlineCards.push('<article class="press-headline"><span>RACHA DESTACADA</span><b>'+esc(leader.team.name)+'</b><strong>'+leader.streak.count+' '+(leader.streak.type==="W"?"victorias":"derrotas")+'</strong><small>Secuencia consecutiva actual</small></article>');}
 if(latest)headlineCards.push('<article class="press-headline press-latest"><span>ÚLTIMO ACONTECIMIENTO</span><b>'+esc(latestMessage)+'</b><small>'+(Number.isInteger(latest.season)?"Temporada "+latest.season:"Archivo sin temporada identificada")+'</small></article>');
 $("press-headlines").innerHTML=headlineCards.join("");
 const visible=entries.map((entry,index)=>{const message=String(entry?.message??entry??"");return {entry,message,index,category:classify(entry)};}).filter(item=>(filter==="all"||item.category[0]===filter)&&(!seasonFilter||String(item.entry?.season)===seasonFilter)&&(!teamFilter||(item.entry?.teamIds||[]).includes(teamFilter))&&(!playerFilter||(item.entry?.playerIds||[]).includes(playerFilter))&&(!query||item.message.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").includes(query)));
 $("news-count").textContent=visible.length+" noticia(s) · "+recentEntries.length+" recientes · "+archiveEntries.length+" históricas conservadas";
 $("press-feed").innerHTML=visible.length?visible.map(item=>{const entry=item.entry,details=[];if(Number.isInteger(entry?.season))details.push("Temporada "+entry.season);if(Number.isInteger(entry?.round))details.push("Jornada "+entry.round);if(entry?.stage)details.push(entry.stage);details.push("Registro "+(entries.length-item.index));const relatedTeams=(entry?.teamIds||[]).map(id=>teamNames.get(id)).filter(Boolean),relatedPlayers=(entry?.playerIds||[]).map(id=>playerNames.get(id)).filter(Boolean);const context=[relatedTeams.length?"Equipos: "+relatedTeams.join(", "):"",relatedPlayers.length?"Jugadores: "+relatedPlayers.join(", "):""].filter(Boolean);return '<li class="press-item"><span class="press-category">'+esc(item.category[1])+'</span><p>'+esc(item.message)+'</p>'+(context.length?'<small class="press-context">'+esc(context.join(" · "))+'</small>':"")+'<small>'+esc(details.join(" · "))+'</small></li>';}).join(""):'<li class="press-empty">No hay noticias que coincidan con esta búsqueda.</li>';
}

function gamecastTeamAbbr(club){const parts=String(club?.abbr||club?.shortName||club?.name||"—").split(/\s+/);return (parts.length===1?parts[0].slice(0,3):parts.map(part=>part[0]).join("").slice(0,3)).toUpperCase();}
function gamecastHandLabel(value){const hand=String(value||"").trim().toLowerCase();if(!hand)return "";if(["r","d","right","right-handed","derecho","derecha"].includes(hand))return "Derecho";if(["l","z","left","left-handed","zurdo","zurda"].includes(hand))return "Zurdo";if(["s","a","switch","ambidextrous","ambidiestro"].includes(hand))return "Ambidiestro";return "";}
function gamecastLights(id,count,max){const node=$(id);if(!node)return;node.innerHTML=Array.from({length:max},(_,i)=>'<i class="'+(i<count?'is-on':'')+'"></i>').join("");}
function gamecastPlayLabel(p){
 if(!p)return "";
 if(p.appealEvent?.type==="base_appeal")return "OUT POR APELACIÓN · PRIMERA BASE";
 const runs=Math.max(0,Number(p.runsScored)||0);
 if(p.outcome==="HR"){
  const scored=runs||1;
  if(scored>=4)return "¡GRAND SLAM!";
  if(scored===3)return "¡JONRÓN DE 3 CARRERAS!";
  if(scored===2)return "¡JONRÓN DE 2 CARRERAS!";
  return "¡JONRÓN!";
 }
 if(p.outcome==="3B"||p.outcome==="2B"){
  const base=p.outcome==="3B"?"¡TRIPLE!":"¡DOBLE!";
  return runs>0?base+" · "+runs+" "+(runs===1?"carrera":"carreras"):base;
 }
 if(runs>0)return runs===1?"¡CARRERA ANOTADA!":"¡"+runs+" CARRERAS!";
 const labels={HR:"¡JONRÓN!", "3B":"¡TRIPLE!", "2B":"¡DOBLE!", "1B":"IMPARABLE", HIT:"IMPARABLE", BB:"BASE POR BOLAS", SO:"PONCHE", STRIKEOUT:"PONCHE", ERR:"ERROR DEFENSIVO", SB:"ROBO DE BASE", CS:"ATRAPADO ROBANDO", OUT:"ELIMINADO"};
 if(p.outcome==="OUT"&&p.outEvents?.some(e=>e.cause==="double_play"))return "DOBLE MATANZA";
 if(p.outcome==="OUT"&&p.outEvents?.some(e=>e.cause==="out_at_home"))return "ELIMINADO EN HOME";
 if(p.outcome==="OUT")return "ELIMINADO EN JUGADA";
 return labels[p.outcome]||"JUGADA";
}
window.PM_GAMECAST_PLAY_LABEL=gamecastPlayLabel;
function updateGamecastPitchAnimation(session){
 const detail=$("gc-pitch-detail"),diamond=document.querySelector(".gc-diamond");
 if(!detail||!diamond)return;
 const pitch=session?.lastPitchEvent;
 if(!pitch){detail.textContent="";return;}
 const label=String(pitch.pitchLabel||({BALL:"Bola",STRIKE:"Strike",FOUL:"Foul",IN_PLAY:"Contacto"}[pitch.type]||""));
 const speed=Number(pitch.pitchSpeed);
 detail.textContent=label+(Number.isFinite(speed)&&speed>0?" · "+speed+" MPH":"");
 const stamp=[session.inning,session.half,pitch.pitcherId,pitch.batterId,session.playSequence,pitch.balls,pitch.strikes].join("-");
 if(session._lastPitchAnimationStamp===stamp)return;
 session._lastPitchAnimationStamp=stamp;
 diamond.classList.remove("is-pitching");void diamond.offsetWidth;diamond.classList.add("is-pitching");
}
function updateGamecastBattedBallFlight(session){
 const svg=document.querySelector(".gc-field-svg");if(!svg)return;
 svg.querySelectorAll(".gc-batted-flight").forEach(node=>node.remove());
 const flight=session?.lastPlay?.battedBallFlight;
 if(!flight||!Number.isFinite(Number(flight.x))||!Number.isFinite(Number(flight.y)))return;
 const x=Math.max(42,Math.min(338,Number(flight.x))),y=Math.max(42,Math.min(190,Number(flight.y)));
 const pathData="M190 245 Q"+Math.round((190+x)/2)+" "+Math.max(30,y-44)+" "+x+" "+y;
 const path=document.createElementNS("http://www.w3.org/2000/svg","path");
 path.setAttribute("d",pathData);path.setAttribute("pathLength","100");path.setAttribute("class","gc-batted-flight gc-batted-flight-trail");
 const ball=document.createElementNS("http://www.w3.org/2000/svg","circle");
 ball.setAttribute("r","4");ball.setAttribute("class","gc-batted-flight gc-batted-flight-ball");
 const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 if(reduced){ball.setAttribute("cx",String(x));ball.setAttribute("cy",String(y));}
 else{
  const motion=document.createElementNS("http://www.w3.org/2000/svg","animateMotion");
  motion.setAttribute("path",pathData);motion.setAttribute("dur",flight.outcome==="HR"?"1.5s":flight.outcome==="3B"||flight.outcome==="2B"?"1.05s":".75s");motion.setAttribute("fill","freeze");ball.append(motion);
 }
 svg.append(path,ball);
}
function updateGamecastPlayFlash(session){
 const node=$("gc-play-flash");if(!node||!session?.lastPlay)return;
 const stamp=[session.playSequence,session.lastPlay.inning,session.lastPlay.half,session.lastPlay.batterId,session.lastPlay.outcome].join("-");
 if(session._lastFlashStamp===stamp)return;
 session._lastFlashStamp=stamp;updateGamecastBattedBallFlight(session);node.textContent=gamecastPlayLabel(session.lastPlay);node.classList.remove("is-visible","is-homerun");const diamond=document.querySelector(".gc-diamond");if(diamond&&session.lastPlay.outcome==="HR"){diamond.classList.remove("is-homerun");void diamond.offsetWidth;diamond.classList.add("is-homerun");diamond.addEventListener("animationend",event=>{if(event.animationName==="gc-diamond-gold-flash")diamond.classList.remove("is-homerun");},{once:true});}if(session.lastPlay.outcome==="HR")node.classList.add("is-homerun");void node.offsetWidth;node.classList.add("is-visible");
}
function gamecastRunnerFullName(occupant,offense){
 const players=offense?.players||[];
 const id=typeof occupant==="string"||typeof occupant==="number"?occupant:occupant?.id??occupant?.playerId??occupant?.runnerId;
 let runner=id!=null?players.find(player=>String(player.id)===String(id)):null;
 if(!runner&&occupant&&typeof occupant==="object"){
  if(occupant.name)runner=occupant;
  else if(occupant.player?.name)runner=occupant.player;
 }
 if(!runner&&typeof occupant==="string")runner=players.find(player=>player.name===occupant);
 return String(runner?.name||"").trim();
}
function gamecastRunnerLabel(fullName){
 const parts=String(fullName||"").trim().split(/\s+/).filter(Boolean);
 if(!parts.length)return "";
 const surname=parts.length>=4?parts[parts.length-2]:parts[parts.length-1];
 return surname.length>10?surname.slice(0,9)+"…":surname;
}
function setGamecastRunner(base,fullName){
 const text=$("gc-runner-"+base),tag=$("gc-tag-"+base),shape=$("gc-base-shape-"+base);
 if(!text||!tag)return;
 const label=gamecastRunnerLabel(fullName),occupied=!!label;
 text.textContent=label;
 shape?.classList.toggle("occupied",occupied);
 tag.classList.toggle("is-visible",occupied);
 if(!occupied){tag.removeAttribute("aria-label");tag.removeAttribute("role");return;}
 const width=Math.round(label.length*8.9+16),side=tag.dataset.side,x=side==="left"?-width:side==="top"?-width/2:0,bg=tag.querySelector(".gc-tag-bg");
 bg.setAttribute("x",x);bg.setAttribute("width",width);text.setAttribute("x",x+width/2);
 tag.setAttribute("role","img");tag.setAttribute("aria-label","Corredor en "+({1:"primera",2:"segunda",3:"tercera"})[base]+": "+fullName);
}
function renderDerbyGamecast(){
 const root=$("gc-event-view");if(!root)return;
 const event=state.midseasonBreak,derby=event?.derby;
 if(!derby){root.innerHTML="<h2>Festival de Cuadrangulares</h2><p>El resultado del festival no está disponible.</p>";return;}
 const clubForPlayer=id=>state.teams.find(club=>club.players.some(player=>player.id===id));
 const playerById=id=>clubForPlayer(id)?.players.find(player=>player.id===id);
 const bracket=(derby.rounds||[]).map(round=>"<div class=\"bracket-round\"><b>"+esc(round.label)+"</b>"+round.matchups.map(match=>"<div class=\"bracket-match\">"+match.players.map((id,index)=>{const player=playerById(id),turn=match.turns[index];return "<span>"+esc(player?.name||"Jugador")+" · "+(turn?.HR||0)+" HR"+(turn?.done?" · Final":" · "+(turn?.outs||0)+"/10 outs")+"</span>";}).join("")+(match.winner?"<small>Avanza: "+esc(playerById(match.winner)?.name||"")+"</small>":"")+"</div>").join("")+"</div>").join("");
 const round=derby.rounds?.[derby.roundIndex],match=round?.matchups?.[derby.matchupIndex],active=match?.players?.[match.active],player=playerById(active),club=clubForPlayer(active),turn=match?.turns?.[match.active];
 const champion=playerById(derby.champion),finished=state.gamecastEvent==="derby-finished",title=finished?"Festival finalizado":(round?.label||"Competencia")+" · Duelo "+((derby.matchupIndex||0)+1);
 const batterName=finished?(champion?.name||"Campeón"):player?.name||"Preparando turno",batterClub=finished?(clubForPlayer(derby.champion)?.name||"Campeón"):club?.name||"Festival de Cuadrangulares";
 const homeRuns=Number(turn?.HR)||0,outs=Number(turn?.outs)||0;
 const field="<section class=\"gc-field-panel derby-field-panel\"><div class=\"gc-field-title\"><b>DIAMANTE · FESTIVAL</b><span>"+(finished?"FINAL":"EN VIVO")+"</span></div><div class=\"derby-scoreboard\"><div class=\"derby-batter-card\"><small>"+(finished?"CAMPEÓN":"AL BATE")+"</small><b>"+esc(batterName)+"</b><span>"+esc(batterClub)+"</span></div><div class=\"derby-stat-card\"><b>"+homeRuns+"</b><small>CUADRANGULARES</small></div><div class=\"derby-stat-card\"><b>"+outs+"/10</b><small>OUTS</small></div></div><div class=\"gc-diamond derby-diamond\" role=\"img\" aria-label=\"Diamante de béisbol del festival de cuadrangulares\"><svg class=\"gc-field-svg\" viewBox=\"0 0 380 290\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\"><defs><clipPath id=\"derby-field-clip\"><path d=\"M190 248 L40 98 A212.13 212.13 0 0 1 340 98 Z\"/></clipPath><linearGradient id=\"derby-grass-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#2c6e45\"/><stop offset=\"1\" stop-color=\"#3a8656\"/></linearGradient></defs><path d=\"M190 248 L40 98 A212.13 212.13 0 0 1 340 98 Z\" fill=\"url(#derby-grass-grad)\"/><path d=\"M46.5 104.5 A203 203 0 0 1 333.5 104.5\" fill=\"none\" stroke=\"#8a6a44\" stroke-width=\"14\" opacity=\".75\"/><g clip-path=\"url(#derby-field-clip)\"><circle cx=\"190\" cy=\"176\" r=\"98\" fill=\"#a97f55\"/></g><polygon points=\"190,226 240,176 190,126 140,176\" fill=\"#3f9060\"/><path d=\"M40 98 A212.13 212.13 0 0 1 340 98\" fill=\"none\" stroke=\"#e8eef0\" stroke-width=\"3\"/><path d=\"M40 98 L190 248 L340 98\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/><circle cx=\"190\" cy=\"176\" r=\"12\" fill=\"#b98f60\" stroke=\"#8f6a44\" stroke-width=\"1.5\"/><rect x=\"185\" y=\"174.5\" width=\"10\" height=\"3\" rx=\"1\" fill=\"#fff\"/><polygon points=\"183,242 197,242 197,249 190,256 183,249\" fill=\"#fff\" stroke=\"#c9d2d6\"/><rect x=\"-6.5\" y=\"-6.5\" width=\"13\" height=\"13\" transform=\"translate(262 176) rotate(45)\" fill=\"#fff\" stroke=\"#c9d2d6\"/><rect x=\"-6.5\" y=\"-6.5\" width=\"13\" height=\"13\" transform=\"translate(190 104) rotate(45)\" fill=\"#fff\" stroke=\"#c9d2d6\"/><rect x=\"-6.5\" y=\"-6.5\" width=\"13\" height=\"13\" transform=\"translate(118 176) rotate(45)\" fill=\"#fff\" stroke=\"#c9d2d6\"/></svg></div><p class=\"derby-field-caption\">Cada participante dispone de 10 outs para conectar la mayor cantidad de cuadrangulares.</p></section>";
 root.innerHTML="<p class=\"eyebrow\">POMARES MANAGER · GAMECAST</p><h2>Festival de Cuadrangulares</h2><h3>"+esc(title)+"</h3>"+(finished?"<p>¡"+esc(champion?.name||"El campeón")+" se lleva el festival! · "+(derby.history||[]).length+" duelos registrados.</p>":"<p>Turno de "+esc(player?.name||"—")+" · "+homeRuns+" cuadrangulares · "+outs+"/10 outs. La competencia avanza automáticamente.</p>")+field+"<div class=\"derby-bracket\">"+bracket+"</div>";
}
function renderGamecast(){
 const view=$("gamecast-view"),s=state.gameSession,eventView=$("gc-event-view");
 if(!view)return;
 if(state.gamecastEvent==="derby"||state.gamecastEvent==="derby-finished"){
  view.hidden=true;if(eventView){eventView.hidden=false;renderDerbyGamecast();}return;
 }
 if(eventView)eventView.hidden=true;
 if(!s){view.hidden=true;return;}
 view.hidden=false;
 const home=gamecastTeam(s.homeId),away=gamecastTeam(s.awayId);
 if(!home||!away){view.hidden=true;return;}
 const inningCount=Math.max(9,...(s.linescore||[]).map(line=>Number(line.inning)||0));
 const innings=Array.from({length:inningCount},(_,i)=>i+1);
 const cell=(value)=>'<td>'+((value===0||value)?value:"—")+'</td>';
 $("gc-score-head").innerHTML='<tr><th>CLUB</th>'+innings.map(n=>'<th data-inning="'+n+'" class="'+(n===s.inning?"is-current-inning":"")+'">'+n+'</th>').join("")+'<th>R</th><th>H</th><th>E</th></tr>';
 const gameHits=(clubId)=>Object.entries(s.gameBatting||{}).reduce((sum,[playerId,line])=>{const club=state.gamecastTeams?.find(t=>t.players.some(p=>p.id===playerId))||state.teams.find(t=>t.players.some(p=>p.id===playerId));return sum+(club?.id===clubId?Number(line.H)||0:0);},0);
 const fielding=s.gameFielding||{};
 const row=(club,isHome)=>{const lineByInning=new Map((s.linescore||[]).map(item=>[item.inning,item]));const runs=Number(isHome?s.homeRuns:s.awayRuns)||0,hits=gameHits(club.id),errors=Number(fielding[club.id]?.E)||0;return '<tr class="'+(isHome?'gc-home-row':'gc-away-row')+'"><th><span>'+gamecastTeamAbbr(club)+'</span> '+ '<small class="gc-full-team-name">'+esc(club.name)+'</small>' +'</th>'+innings.map(n=>{const l=lineByInning.get(n);const value=l?(isHome?l.home:l.away):null;return cell(value);}).join("")+'<td class="gc-total">'+runs+'</td><td>'+hits+'</td><td>'+errors+'</td></tr>';};
 $("gc-score-body").innerHTML=row(away,false)+row(home,true);
 const scoreScroll=document.querySelector(".gc-score-scroll"),currentInning=document.querySelector(".gc-linescore thead .is-current-inning");
 if(scoreScroll&&currentInning&&window.matchMedia("(max-width: 600px)").matches){const target=currentInning.offsetLeft+currentInning.offsetWidth/2-scoreScroll.clientWidth/2;scoreScroll.scrollLeft=Math.max(0,target);}
 const top=s.half==="T",batting=top?away:home,defending=top?home:away,half=s.halfState||{outs:0,bases:[null,null,null]},ps=s.pitchingState?.[defending.id]||{};
 const pitcher=defending.players.find(p=>p.id===ps.pitcherId);
 const pending=s.pendingAtBat;
 const lastBatter=s.lastPlay?.inning===s.inning&&s.lastPlay?.half===s.half?s.lastPlay?.batterId:null;
 const batterId=pending?.batterId||lastBatter||batting.lineup?.[(batting.battingCursor||0)%Math.max(1,batting.lineup?.length||1)];
 const batter=batting.players.find(p=>p.id===batterId);
 const pStats=defending.playerStats?.[pitcher?.id]||{},pGame=s.gamePitching?.[pitcher?.id]||{},bStats=batting.playerStats?.[batter?.id]||{},bGame=s.gameBatting?.[batter?.id]||{};
 const outsP=Number(pGame.IPouts??ps.outsByPitcher?.[pitcher?.id])||0,pitches=Number(ps.pitchesByPitcher?.[pitcher?.id])||0,ballsThrown=Number(ps.ballsByPitcher?.[pitcher?.id])||0;
 const inningsP=(outsP/3).toFixed(0)+(outsP%3?'.'+(outsP%3):'');
 const pEra=PM_STATS.earnedRunAverage(pStats).toFixed(2),bAvg=PM_STATS.battingAverage(bStats).toFixed(3),bObp=(Number(bStats.AB)+Number(bStats.BB))?((Number(bStats.H||0)+Number(bStats.BB||0))/(Number(bStats.AB||0)+Number(bStats.BB||0))).toFixed(3):".000";
 $("gc-inning-label").textContent=(top?"ALTA ":"BAJA ")+s.inning+".ª";
 $("gc-pitcher-avatar").textContent=(pitcher?.name||"P").trim().charAt(0).toUpperCase();
 $("gc-pitcher-name").textContent=pitcher?.name||"Lanzador no disponible";
 const pitcherHand=gamecastHandLabel(pitcher?.throws||pitcher?.throwHand||pitcher?.hand);$("gc-pitcher-hand").textContent=pitcherHand?"Lanza: "+pitcherHand:"";$("gc-pitcher-hand").hidden=!pitcherHand;
 $("gc-pitcher-stats").innerHTML='<b>HOY</b> IP '+inningsP+' · H '+(pGame.HA||0)+' · ER '+(pGame.ER||0)+' · BB '+(pGame.BB||0)+' · K '+(pGame.K||0)+' · BOLAS '+ballsThrown+' · '+pitches+' LANZAMIENTOS<br><b>TEMP.</b> ERA '+pEra+' · H '+(pStats.HA||0)+' · ER '+(pStats.ER||0)+' · BB '+(pStats.BB_allowed||0)+' · K '+(pStats.SO_pitch||0);
 $("gc-batter-avatar").textContent=(batter?.name||"B").trim().charAt(0).toUpperCase();
 $("gc-batter-name").textContent=batter?.name||"Bateador no disponible";
 const batterHand=gamecastHandLabel(batter?.bats||batter?.batHand||batter?.hand);$("gc-batter-hand").textContent=batterHand?"Batea: "+batterHand:"";$("gc-batter-hand").hidden=!batterHand;
 $("gc-batter-stats").innerHTML='<b>HOY</b> '+(bGame.H||0)+'-'+(bGame.AB||0)+' · HR '+(bGame.HR||0)+'<br><b>TEMP.</b> AVG '+bAvg+' · OBP '+bObp+' · HR '+(bStats.HR||0)+' · RBI '+(bStats.RBI||0);
 $("gc-batting-team").textContent=batting.name.toUpperCase()+" AL BATE";
 $("gc-field-status").textContent=s.result?"FINAL":(s.lastPitchEvent?.type==="IN_PLAY"?"BOLA EN JUEGO":"EN JUEGO");
 updateGamecastPitchAnimation(s);
 const bases=Array.isArray(half.bases)?half.bases:[],occupantAt=base=>bases[base-1]??null;
 [1,2,3].forEach(base=>setGamecastRunner(base,gamecastRunnerFullName(occupantAt(base),batting)));
 const pitch=pending?(s.lastPitchEvent||pending):{},balls=Number(pitch.balls)||0,strikes=Number(pitch.strikes)||0,outs=Number(half.outs)||0;
 gamecastLights("gc-balls",balls,4);gamecastLights("gc-strikes",strikes,3);gamecastLights("gc-outs",outs,3);
 $("gc-count-text").textContent=balls+"-"+strikes+" · "+outs+" out";
 updateGamecastPlayFlash(s);
}
function roundHasStarted(){const sessions=[...(state.roundSessions||[]),...(state.gameSession?[state.gameSession]:[])];return sessions.some(item=>item.inning!==1||item.half!=="T"||item.lastPlay||Number(item.homeRuns)||Number(item.awayRuns)||Object.values(item.pitchingState||{}).some(ps=>Number(ps.pitches)>0||Object.values(ps.pitchesByPitcher||{}).some(Number)));}
function setGamecastMode(active){gamecastMode=!!active;document.body.classList.toggle("gamecast-mode",gamecastMode);const screen=$("gamecast-screen");if(screen)screen.setAttribute("aria-hidden",gamecastMode?"false":"true");}
function mountGamecastScreen(){const screen=$("gamecast-screen"),content=$("gamecast-screen-content"),view=$("gamecast-view");if(!screen||!content||!view)return;content.insertBefore(view,content.firstChild);const sessionStatus=$("game-session-status"),autoStatus=$("autoplay-status");if(sessionStatus&&autoStatus){const status=document.createElement("div");status.className="gc-session-status";status.append(sessionStatus,autoStatus);content.insertBefore(status,view);}const exit=()=>setGamecastMode(false);["gc-exit","gc-final-return"].forEach(id=>{const button=$(id);if(button&&!button.dataset.bound){button.dataset.bound="1";button.addEventListener("click",exit);}});const summary=$("gc-final-summary");if(summary&&!summary.dataset.bound){summary.dataset.bound="1";summary.addEventListener("click",()=>{setGamecastMode(false);document.getElementById("round-scoreboard")?.scrollIntoView({behavior:"smooth",block:"center"});});}}
function setLeagueTab(tab){activeLeagueTab=tab;document.querySelectorAll("[data-league-tab]").forEach(button=>{const selected=button.dataset.leagueTab===tab;button.classList.toggle("is-active",selected);button.setAttribute("aria-selected",String(selected));});document.querySelectorAll(".league-tab-panel").forEach(panel=>{panel.hidden=panel.id!=="league-panel-"+tab;});}
function renderPostseason(){
 const root=$("postseason-panel");if(!root)return;
 const postseason=state.postseason;
 if(!postseason){
  root.hidden=state.round!==window.PM_CONFIG.GAMES_PER_SEASON;
  root.innerHTML=state.round===window.PM_CONFIG.GAMES_PER_SEASON?'<p class="eyebrow">FIN DE TEMPORADA REGULAR</p><h2>Postemporada</h2><p>La temporada regular terminó. Ya puedes iniciar los playoffs.</p><button type="button" data-postseason-action="start">Iniciar playoffs</button>':"";
  return;
 }
 root.hidden=false;
 const series=(postseason.series||[]).map(q=>{
  const high=team(q.highSeed),low=team(q.lowSeed),winner=q.winner?team(q.winner):null,userSeries=q.highSeed===state.userTeamId||q.lowSeed===state.userTeamId,activeGame=state.gamecastEvent==="postseason"&&state.gamecastSeriesId===q.id&&!state.gameSession?.result;
  const games=(q.games||[]).map((g,i)=>'<li>Juego '+(i+1)+': '+esc(g.away)+' '+g.awayRuns+' – '+g.homeRuns+' '+esc(g.home)+'</li>').join("");
  return '<article class="postseason-series"><h3>'+esc(q.round||postseason.round)+' · '+esc(q.group||"Nacional")+'</h3><p>'+esc(high?.name||"Equipo")+" "+q.highWins+' – '+q.lowWins+" "+esc(low?.name||"Equipo")+'</p>'+(winner?'<p><b>Clasificado: '+esc(winner.name)+'</b></p>':'')+'<ol>'+games+'</ol>'+(winner?'':userSeries?'<button type="button" data-postseason-action="play" data-series="'+esc(q.id)+'">'+(activeGame?'Continuar en Gamecast':'Jugar en Gamecast')+'</button>':'<button type="button" class="secondary" data-postseason-action="game" data-series="'+esc(q.id)+'">Simular juego</button> <button type="button" data-postseason-action="series" data-series="'+esc(q.id)+'">Simular serie</button>')+'</article>';
 }).join("");
 const allWon=(postseason.series||[]).length>0&&postseason.series.every(q=>q.winner);
 root.innerHTML='<p class="eyebrow">POSTEMPORADA · TEMPORADA '+state.season+'</p><h2>'+esc(postseason.round)+'</h2><div class="postseason-series-list">'+series+'</div>'+(postseason.champion?'<p class="postseason-champion"><b>¡Campeón nacional: '+esc(team(postseason.champion)?.name||"Equipo")+'!</b></p><button type="button" data-postseason-action="new-season">Iniciar temporada siguiente</button>':allWon?'<button type="button" data-postseason-action="advance">Avanzar ronda</button>':'');
}
function setSelectOptions(select,markup){
 if(!select)return;const selected=select.value;
 if(select.innerHTML===markup)return;
 select.innerHTML=markup;
 if([...select.options].some(option=>option.value===selected))select.value=selected;
}
function render(){
 const m=me();
 const sel=$("team-select");if(!sel.options.length)sel.innerHTML=state.teams.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join("");
 if(careerStarted&&state.userTeamId&&!selectingNewTeam){sel.hidden=true;const label=sel.previousElementSibling;if(label?.tagName==="LABEL")label.hidden=true;const clubName=$("selected-club-name");if(clubName){clubName.hidden=false;clubName.textContent=me()?.name||"";}}else{sel.hidden=false;const label=sel.previousElementSibling;if(label?.tagName==="LABEL")label.hidden=false;const clubName=$("selected-club-name");if(clubName)clubName.hidden=true;}if(state.userTeamId&&!selectingNewTeam)sel.value=state.userTeamId;$("season").textContent=state.season;
 renderMidseason();renderPostseason();const activeView=document.querySelector('.app-view.active');if(!activeView||['finanzas','mercado'].includes(activeView.dataset.view))renderClubFinance();renderClubMuseum();renderBoardExpectations();renderClubRivalries();renderClubScouting();renderLeaguePalmares();renderAwards();renderLegends();const g=next(),seriesNo=Math.floor(state.round/4)+1,gameNo=state.round%4+1;
 $("game-title").textContent=g?"Serie "+seriesNo+" · Juego "+gameNo+" · "+formatGameDate(g)+" · "+formatGameTime(g.startTime):(state.midseasonBreak&&!state.midseasonBreak.completed?"Pausa de mitad de temporada":"Temporada regular finalizada");
 $("play-game").disabled=!g;$("simulate-day").disabled=!g;
 $("matchup").innerHTML=g?'<div>'+esc(team(g.away).name)+'<small>VISITANTE</small></div><b>VS</b><div>'+esc(team(g.home).name)+'<small>LOCAL</small></div>':(state.midseasonBreak&&!state.midseasonBreak.completed?'Eventos especiales en curso':'Temporada completada');
 const session=state.gameSession&&!state.gameSession.result?state.gameSession:null,specialEventPending=!!state.midseasonBreak&&!state.midseasonBreak.completed,specialGameActive=["all-star","postseason","derby"].includes(state.gamecastEvent),sessionPending=!!((state.roundSessions?.some(item=>!item.result)||state.gameSession&&!state.gameSession.result)&&!roundHasStarted()),roundActive=specialEventPending||specialGameActive||!!((state.roundSessions?.some(item=>!item.result)||(state.gameSession&&!state.gameSession.result))&&roundHasStarted());
 $("team-strategy").value=m.strategy||"balanced";$("team-strategy").disabled=roundActive;
 $("team-select").disabled=roundActive&&!selectingNewTeam;$("set-starter").disabled=roundActive;
 $("play-game").disabled=!g||roundActive;$("play-game").textContent=roundActive?"Jornada en curso":"Iniciar partido";
 $("simulate-day").disabled=!g||roundActive||sessionPending;
 $("autoplay-status").textContent=roundActive?(autoplayRunning?"Partido en juego · simulación automática":"Partido detenido para cambios"):"La simulación automática está lista.";
 if(session){const defending=session.half==="T"?gamecastTeam(session.homeId):gamecastTeam(session.awayId),activeUserTeamId=state.gamecastUserTeamId||state.userTeamId,userClub=gamecastTeam(activeUserTeamId),userPs=session.pitchingState[userClub.id]||{used:[],pitcherId:null};const ps=session.pitchingState[defending.id];
  const hs=session.halfState||{outs:0,bases:[null,null,null]};const batting=session.half==="T"?gamecastTeam(session.awayId):gamecastTeam(session.homeId);const occupied=(hs.bases||[]).map((occupant,i)=>{const runner=typeof occupant==="string"?batting.players.find(p=>p.id===occupant):occupant?.id?batting.players.find(p=>p.id===occupant.id)||occupant:null;return runner?.name?(i+1)+"B: "+runner.name:"";}).filter(Boolean).join(" · ")||"Bases vacías";
  const lastPlay=session.lastPlay;const lastBatter=lastPlay?.batterId?batting.players.find(p=>p.id===lastPlay.batterId)?.name:"";const outSummary=(lastPlay?.outEvents||[]).map(ev=>{const name=ev.runnerId?(batting.players.find(p=>p.id===ev.runnerId)?.name||"Corredor"):(lastBatter||"Bateador");const cause=ev.cause==="caught_stealing"?"atrapado robando":ev.cause==="double_play"?"eliminado en doble play":ev.cause==="appeal_early_departure"?"eliminado por apelación de salida anticipada":ev.cause==="out_at_home"?"eliminado en home":ev.cause==="sacrifice_fly"?"out en fly de sacrificio":ev.cause==="sacrifice_bunt"?"out en toque de sacrificio":ev.cause==="strikeout"?"ponchado":"out del bateador";return name+" "+cause+" (out "+(ev.outNumber||"?")+")";}).join(", ");const fieldingSummary=(lastPlay?.fieldingEvents||[]).map(ev=>{const fielder=defending.players.find(p=>p.id===ev.fielderId);return (fielder?.name||"Defensor")+(ev.position?" ("+ev.position+")":"")+(ev.cause==="error"?" cometió error":ev.cause==="assist"?" recibió asistencia":" registró out defensivo");}).join(", ");const runnerSummary=(lastPlay?.runnerEvents||[]).map(ev=>{const runner=batting.players.find(p=>p.id===ev.runnerId);const name=runner?.name||"Corredor";const destination=ev.status==="scored"?"anotó":ev.status==="advanced"?"avanzó a "+ev.toBase+"B":ev.status==="reached"?"llegó a "+ev.toBase+"B":ev.status==="held"?"se mantuvo en "+ev.toBase+"B":ev.status==="retreated"?"retrocedió a "+ev.toBase+"B":"dejó de ocupar una base";return name+" "+destination;}).join(", ");const tagUpSummary=(lastPlay?.tagUpEvents||[]).map(ev=>{const runner=batting.players.find(p=>p.id===ev.runnerId);return (runner?.name||"Corredor")+" esperó en "+ev.base+"B a que atraparan el elevado y luego avanzó a "+(ev.advancedTo===4?"home":ev.advancedTo+"B");}).join(", ");const lastPlayText=lastPlay?" · Última jugada: "+(lastPlay.type==="early_departure"?"apelación por salida anticipada de "+(batting.players.find(p=>p.id===lastPlay.runnerId)?.name||"corredor")+(lastPlay.thirdOut?" (tercer out; carrera anulada)":lastPlay.crossedBeforeAppeal?" (home cruzado antes; carrera válida)":" (apelación antes de home; carrera anulada)"):((lastBatter||(lastPlay.batterId?"Bateador":"Jugada sin aparición al plato"))+" · "+(lastPlay.outcome||"jugada")+" · "+(lastPlay.runsScored||0)+" carrera(s)"+(runnerSummary?" · "+runnerSummary:"")+(tagUpSummary?" · Tras la atrapada: "+tagUpSummary:"")+(outSummary?" · Outs: "+outSummary:"")+(fieldingSummary?" · Defensa: "+fieldingSummary:""))):"";
  const activePitcher=defending.players.find(p=>p.id===ps.pitcherId),pitcherStats=defending.playerStats?.[ps.pitcherId]||{},pitcherEra=PM_STATS.earnedRunAverage(pitcherStats);$("game-session-status").textContent="Fecha: "+formatGameDate(session)+" · "+formatGameTime(session.startTime)+" · Entrada "+session.inning+" · "+(session.half==="T"?"Alta":"Baja")+" · "+session.awayRuns+" – "+session.homeRuns+" · Outs: "+hs.outs+" · "+occupied+" · Lanzador: "+(activePitcher?.name||"—")+" · ERA: "+pitcherEra.toFixed(2)+" · Fatiga: "+Math.round(activePitcher?.pitchingFatigue||0)+"/100"+lastPlayText+(session.lastInjuryEvent?" · LESIÓN: "+session.lastInjuryEvent.playerName+" ("+session.lastInjuryEvent.label+", "+session.lastInjuryEvent.gamesRemaining+" fechas)": "");const venue=gamecastTeam(session.homeId),venueName=venue.stadium?.name||("Estadio de "+venue.name),venueCapacity=Number(venue.stadium?.capacity)||5000;$("game-attendance").textContent=Number.isFinite(session.attendance)?venueName+" · Asistencia: "+session.attendance.toLocaleString("es-NI")+" · Capacidad: "+venueCapacity.toLocaleString("es-NI")+" espectadores":venueName+" · Asistencia no disponible · Capacidad: "+venueCapacity.toLocaleString("es-NI")+" espectadores";
  const availableRelievers=PM_ENGINE.availableGameBullpen(userClub,userPs);
  setSelectOptions($("game-pitcher-select"),availableRelievers.map(id=>{const p=userClub.players.find(x=>x.id===id);return p?'<option value="'+esc(id)+'">'+esc(p.name)+' · '+p.position+'</option>':"";}).join(""));
  $("relieve-pitcher").disabled=availableRelievers.length===0;
  const fieldPositions=["C","1B","2B","3B","SS","LF","CF","RF"],posSelect=$("game-defense-position"),playerSelect=$("game-defense-player");
  const priorPosition=fieldPositions.includes(posSelect.value)?posSelect.value:"LF";
  setSelectOptions(posSelect,fieldPositions.map(pos=>'<option value="'+pos+'">'+pos+' · '+(userClub.players.find(p=>p.id===userClub.fielding?.[pos])?.name||"—")+'</option>').join(""));posSelect.value=priorPosition;
  const eligible=PM_ENGINE.availableGameBench(userClub);
  setSelectOptions(playerSelect,eligible.map(id=>{const p=userClub.players.find(x=>x.id===id);return '<option value="'+esc(id)+'">'+esc(p.name)+' · '+p.position+'</option>';}).join(""));
  $("substitute-defender").disabled=eligible.length===0;
  const batterSelect=$("game-batter-select"),battingTeam=session.half==="T"?gamecastTeam(session.awayId):gamecastTeam(session.homeId),battingUser=battingTeam.id===activeUserTeamId;
  const pendingBatterId=battingUser?session.pendingAtBat?.batterId:null,nextSlot=pendingBatterId?Math.max(0,(userClub.lineup||[]).indexOf(pendingBatterId)):(userClub.battingCursor||0)%(userClub.lineup||[]).length,nextId=userClub.lineup?.[nextSlot];
  const batterEligible=PM_ENGINE.availableGameBench(userClub);
  setSelectOptions(batterSelect,batterEligible.map(id=>{const p=userClub.players.find(x=>x.id===id);return '<option value="'+esc(id)+'">'+esc(p.name)+' · '+p.position+'</option>';}).join(""));
  $("substitute-batter").disabled=!battingUser||batterEligible.length===0;$("reliever-controls").hidden=false;$("defense-controls").hidden=false;$("substitution-controls").hidden=false;$("changes-hint").textContent="Los tres cambios están disponibles durante el partido. El relevo y los cambios defensivos se aplican a tu equipo; el emergente cuando te corresponda batear.";
 }else{$("game-session-status").textContent=roundActive?"Tu partido ya terminó. Los demás encuentros siguen en juego.":"No hay partido en curso.";$("game-attendance").textContent="La asistencia del estadio anfitrión aparecerá durante el partido.";$("game-pitcher-select").innerHTML="";$("relieve-pitcher").disabled=true;$("game-defense-position").innerHTML="";$("game-defense-player").innerHTML="";$("substitute-defender").disabled=true;$("game-batter-select").innerHTML="";$("substitute-batter").disabled=true;}

 const scoreSessions=Array.isArray(state.roundSessions)?state.roundSessions:[];
 $("round-scoreboard").innerHTML=scoreSessions.length?'<h3>'+(roundActive?'Marcadores en directo':'Resultados de la última jornada')+'</h3><p class="muted">'+scoreSessions.filter(x=>x.result).length+' de 10 partidos finalizados'+(roundActive?' · Cada avance actualiza todos los encuentros activos.':'')+'</p><div class="scroll"><table><thead><tr><th>Visitante</th><th>C</th><th>Local</th><th>C</th><th>Situación</th></tr></thead><tbody>'+scoreSessions.map(item=>{const home=team(item.homeId),away=team(item.awayId),status=item.result?'FINAL':('Entrada '+item.inning+' · '+(item.half==='T'?'Alta':'Baja'));return '<tr'+(item===state.gameSession?' class="current-game"':'')+'><td>'+esc(away.name)+'</td><td><b>'+(item.result?item.result.awayRuns:item.awayRuns)+'</b></td><td>'+esc(home.name)+'</td><td><b>'+(item.result?item.result.homeRuns:item.homeRuns)+'</b></td><td>'+status+'</td></tr>';}).join('')+'</tbody></table></div>':'<div class="muted">Los marcadores de la jornada aparecerán al iniciar tu partido.</div>';
 const table=["A","B"].flatMap(group=>PM_ENGINE.standings(state,group)),n=m.wins+m.losses;
 const players=m.players||[];
 const byId=Object.fromEntries(players.map(p=>[p.id,p]));
 $("lineup").innerHTML=(m.lineup||[]).map((id,i)=>{const p=byId[id];const options=players.filter(x=>x.role==="position").map(x=>'<option value="'+esc(x.id)+'" '+(x.id===id?"selected":"")+(x.injury&&x.injury.gamesRemaining>0?" disabled":"")+'>'+esc(x.name)+' · '+x.position+(x.injury&&x.injury.gamesRemaining>0?" · LESIONADO":"")+'</option>').join("");return p?"<tr><td>"+(i+1)+"</td><td><select class=\"lineup-choice\" data-slot=\""+i+"\" "+(roundActive?"disabled":"")+">"+options+"</select></td><td>"+(i===8?"DH":p.position)+"</td><td>"+p.overall+"</td></tr>":"";}).join("");
 $("rotation").innerHTML=(m.rotation||[]).map((id,i)=>{const p=byId[id];return p?"<li>"+(i+1)+". "+esc(p.name)+" <small>"+p.overall+" OVR</small> "+injuryBadge(p)+"</li>":"";}).join("");
 const starterSelect=$("starter-select");
 if(starterSelect){starterSelect.innerHTML=(m.rotation||[]).map(id=>{const p=byId[id];return p?'<option value="'+esc(id)+'" '+(p.injury&&p.injury.gamesRemaining>0?"disabled":"")+'>'+esc(p.name)+' · '+p.overall+' OVR'+(p.injury&&p.injury.gamesRemaining>0?" · LESIONADO":"")+'</option>':"";}).join("");starterSelect.value=m.rotation?.[(m.nextStarter||0)%Math.max(1,m.rotation.length)]||"";}

 $("bullpen").innerHTML=(m.bullpen||[]).map(id=>{const p=byId[id];return p?"<li>"+esc(p.name)+" · "+esc(p.position)+" <small>"+esc(p.overall)+" OVR</small> "+injuryBadge(p)+"</li>":"";}).join("");
 $("bench").innerHTML=(m.bench||[]).map(id=>{const p=byId[id];return p?esc(p.name)+" "+(p.injury&&p.injury.gamesRemaining>0?'<small class="injury-status">Lesionado · '+p.injury.gamesRemaining+' fecha(s)</small>':""):"";}).filter(Boolean).join(", ");
 $("roster-summary").textContent=players.length+" jugadores · "+players.filter(p=>p.role==="position").length+" de posición · "+players.filter(p=>p.role==="pitcher").length+" lanzadores";
 $("roster").innerHTML=players.map(p=>{const options=PM_ENGINE.playerDevelopmentFocusOptions(p),selected=p.developmentFocus||"",focusSelect="<select class=\"development-focus-select\" data-development-focus=\""+esc(p.id)+"\" "+(roundActive?"disabled":"")+">"+options.map(option=>"<option value=\""+esc(option.value)+"\" "+(option.value===selected?"selected":"")+">"+esc(option.label)+"</option>").join("")+"</select>";return "<tr><td>"+esc(p.number||"—")+"</td><td><button class=\"player-link\" data-player-profile=\""+esc(p.id)+"\">"+esc(p.name)+"</button></td><td>"+esc(p.position)+"</td><td>"+esc(p.age)+"</td><td>"+esc(p.overall)+"</td><td>"+esc(p.potential)+"</td><td>"+injuryBadge(p)+"</td><td>"+focusSelect+"</td></tr>";}).join("");
 $("club-name").textContent=m.name;$("record").textContent=m.wins+"–"+m.losses;
 const popularity=PM_ENGINE.clubPopularityScore(m);$("club-popularity").textContent="Popularidad de la afición: "+popularity+"/100 · "+(popularity>=80?"Muy alta":popularity>=60?"Alta":popularity>=40?"Moderada":popularity>=20?"Baja":"Muy baja");

 $("pct").textContent=n?(m.wins/n).toFixed(3).replace(/^0/,""):".000";
 $("place").textContent=(PM_ENGINE.standings(state,m.group).findIndex(t=>t.id===m.id)+1)+"º · Grupo "+m.group;
  /* El manager se consulta en Empleados; no se duplica en Mi franquicia. */
 for(const group of ["A","B"]){const rows=PM_ENGINE.standings(state,group);$("standings-"+group.toLowerCase()).innerHTML=rows.map((t,i)=>{const played=(t.wins||0)+(t.losses||0),mine=t.id===state.userTeamId;return '<tr class="'+(mine?"is-user-team":"")+'"'+(mine?' aria-label="Tu equipo"':"")+'><td>'+(i+1)+'</td><td class="standings-team-name" title="'+esc(t.name)+'"><button type="button" class="team-roster-link" data-team-roster="'+esc(t.id)+'" aria-label="Ver plantilla de '+esc(t.name)+'">'+crestMarkup(t,30)+'<b>'+esc(t.name)+'</b></button>'+(mine?'<span class="league-you-tag">TÚ</span>':"")+'</td><td>'+(t.wins||0)+'</td><td>'+(t.losses||0)+'</td><td>'+(played?(t.wins/played).toFixed(3).replace(/^0/,""):".000")+'</td></tr>';}).join("");}

 $("progress").style.width=(state.round/window.PM_CONFIG.GAMES_PER_SEASON*100)+"%";$("progress-label").textContent=state.round+" de "+window.PM_CONFIG.GAMES_PER_SEASON+" partidos · "+Math.floor(state.round/window.PM_CONFIG.GAMES_PER_SERIES)+" de "+window.PM_CONFIG.SERIES_PER_SEASON+" series";

 renderLeagueStats();
 renderLegends();
 renderPress();
 $("game-commentary").innerHTML=commentary.length?"<h3>Relato del partido</h3><ol>"+commentary.slice(-18).reverse().map(line=>"<li>"+esc(line)+"</li>").join("")+"</ol>":"<p class=\"muted\">La narración aparecerá cuando comience el encuentro.</p>";
 renderGamecast();
 renderFinalGamePanel();
 updateAutoplayButton();
 window.dispatchEvent(new Event("pomares-state-rendered"));
 const changeCount=["game-pitcher-select","game-batter-select","game-defense-player"].reduce((n,id)=>n+Array.from($(id)?.options||[]).filter(o=>!o.disabled).length,0);if($("changes-count"))$("changes-count").textContent=String(changeCount);
}
const GC_ICON_PAUSE='<svg viewBox="0 0 24 24" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const GC_ICON_PLAY='<svg viewBox="0 0 24 24" focusable="false"><path d="M8 5.5v13l11-6.5z"/></svg>';
function updateAutoplayButton(){const toggle=$("autoplay-toggle");if(!toggle)return;const icon=toggle.querySelector(".gc-action-icon"),label=toggle.querySelector(".gc-action-label");if(icon)icon.innerHTML=autoplayRunning?GC_ICON_PAUSE:GC_ICON_PLAY;if(label)label.textContent=autoplayRunning?"Pausar":"Reanudar";}
function stopAutoplay(){if(autoplayTimer!==null){clearTimeout(autoplayTimer);autoplayTimer=null;}autoplayRunning=false;updateAutoplayButton();}
function startAutoplay(){if(state.gamecastEvent==="derby"){setGamecastMode(true);autoplayRunning=true;updateAutoplayButton();$("autoplay-status").textContent="Festival en curso · simulación automática";if(autoplayTimer===null)autoplayTimer=setTimeout(autoAdvance,0);return;}if(!state.roundSessions?.some(item=>!item.result))return;if(keyPauseEnabled){const current=PM_ENGINE.gamecastKeyPause(state.gameSession,null).filter(item=>!keyPauseSeen.has(item.key));if(current.length){current.forEach(item=>keyPauseSeen.add(item.key));autoplayRunning=false;updateAutoplayButton();$("autoplay-status").textContent="Pausa en momento clave: "+current.map(item=>item.reason).join(" · ")+". Pulsa Reanudar para continuar.";return;}}setGamecastMode(true);autoplayRunning=true;updateAutoplayButton();$("autoplay-status").textContent="Partido en juego · simulación automática";if(autoplayTimer===null)autoplayTimer=setTimeout(autoAdvance,0);}
function describePlay(session){const p=session.lastPlay;if(!p)return 'La entrada continúa.';const batting=team((p.half||session.half)==='T'?session.awayId:session.homeId),defending=team((p.half||session.half)==='T'?session.homeId:session.awayId),batter=batting.players.find(x=>x.id===p.batterId);const names={BB:"BASE POR BOLAS",SO:"PONCHE",HR:"CUADRANGULAR", "3B":"TRIPLE","2B":"DOBLE","1B":"HIT",ERR:"ALCANZA POR ERROR",OUT:"OUT",SB:"ROBA UNA BASE",CS:"ATRAPADO ROBANDO"};let text=(batter?.name||'Un corredor')+' '+(names[p.outcome]||'participa en la jugada');const movements=(p.runnerEvents||[]).filter(ev=>ev.runnerId!==p.batterId).map(ev=>{const runner=batting.players.find(x=>x.id===ev.runnerId);if(!runner)return '';const action=ev.status==='scored'?'anota':ev.status==='advanced'?'avanza a '+ev.toBase+'B':ev.status==='removed'?'es puesto out':'se mantiene en base';return runner.name+' '+action;}).filter(Boolean);if(movements.length)text+='; '+movements.join(', ');const outs=(p.outEvents||[]).map(ev=>{const runner=ev.runnerId?batting.players.find(x=>x.id===ev.runnerId):batter;return (runner?.name||'Un corredor')+(ev.cause==='double_play'?' es eliminado en doble play':ev.cause==='caught_stealing'?' es atrapado robando':ev.cause==='out_at_home'?' es puesto out en home':ev.cause==='strikeout'?' es ponchado':' es retirado');});if(outs.length)text+='; '+outs.join(', ');const errors=(p.fieldingEvents||[]).filter(ev=>ev.cause==='error').map(ev=>{const f=defending.players.find(x=>x.id===ev.fielderId);return 'error de '+(f?.name||'la defensa')+(ev.position?' en '+ev.position:'');});if(errors.length)text+='; '+errors.join(', ');if(p.appealEvent?.type==='base_appeal'){const appeal=p.appealEvent,fielder=defending.players.find(x=>x.id===appeal.fielderId);text=(batter?.name||'El bateador')+' omitió tocar primera base; '+(fielder?.name||'La defensa')+' controló la pelota y tocó la almohadilla para apelar. El árbitro lo declaró out por apelación en primera base.';}if(p.runsScored)text+='; '+p.runsScored+(p.runsScored===1?' carrera anotada':' carreras anotadas');return text+'.';}
function renderFinalGamePanel(){
 const finalPanel=$("gc-final-panel");if(!finalPanel)return;
 const sessions=Array.isArray(state.roundSessions)?state.roundSessions:[],specialEvent=state.gamecastEvent==="all-star-finished"||state.gamecastEvent==="postseason",roundCompleted=specialEvent?!!state.gameSession?.result:!!state.gameSession?.result&&sessions.length>0&&sessions.every(session=>!!session.result);
 finalPanel.hidden=!roundCompleted;
 const nextButton=$("gc-next-round");
 if(nextButton){
  const midseason=!!state.midseasonBreak&&!state.midseasonBreak.completed,playoffs=state.round===window.PM_CONFIG.GAMES_PER_SEASON&&!state.postseason;
  nextButton.hidden=specialEvent||!roundCompleted||(!midseason&&!playoffs&&state.round>=window.PM_CONFIG.GAMES_PER_SEASON);
  nextButton.textContent=midseason?"Ir al Festival de Cuadrangulares":playoffs?"Ir a playoffs":"Siguiente jornada";
 }
 if(roundCompleted){
  const r=state.gameSession.result,roundNumber=state.gameSession.roundNumber||Math.max(1,state.round);
  $("gc-final-score").textContent=r.away+" "+r.awayRuns+" – "+r.homeRuns+" "+r.home;
  $("gc-final-detail").textContent=state.gamecastEvent==="all-star-finished"?"Juego de Estrellas · "+r.innings+" entradas · Exhibición":state.gamecastEvent==="postseason"?"Playoffs · "+r.innings+" entradas · "+r.series+" · Juego "+r.game:"Partido de la jornada "+roundNumber+" · "+r.innings+" entradas · "+sessions.filter(x=>x.result).length+" de 10 encuentros finalizados.";
 }
}
function renderLiveScoreboard(){
 const root=$("round-scoreboard");if(!root)return;
 const sessions=Array.isArray(state.roundSessions)?state.roundSessions:[],active=sessions.some(x=>!x.result),totalGames=["all-star","all-star-finished","postseason"].includes(state.gamecastEvent)?1:10;
 root.innerHTML=sessions.length?'<h3>'+(active?'Marcadores en directo':'Resultados de la última jornada')+'</h3><p class="muted">'+sessions.filter(x=>x.result).length+' de '+totalGames+' partido(s) finalizado(s)'+(active?' · Cada avance actualiza todos los encuentros activos.':'')+'</p><div class="scroll"><table><thead><tr><th>Visitante</th><th>C</th><th>Local</th><th>C</th><th>Situación</th></tr></thead><tbody>'+sessions.map(item=>{const home=team(item.homeId),away=team(item.awayId),status=item.result?'FINAL':('Entrada '+item.inning+' · '+(item.half==='T'?'Alta':'Baja'));return '<tr'+(item===state.gameSession?' class="current-game"':'')+'><td>'+esc(away?.name||'—')+'</td><td><b>'+(item.result?item.result.awayRuns:item.awayRuns)+'</b></td><td>'+esc(home?.name||'—')+'</td><td><b>'+(item.result?item.result.homeRuns:item.homeRuns)+'</b></td><td>'+status+'</td></tr>';}).join('')+'</tbody></table></div>':'<div class="muted">Los marcadores de la jornada aparecerán al iniciar tu partido.</div>';
}
function yieldGamecastUi(){
 return new Promise(resolve=>setTimeout(resolve,0));
}
async function completeRemainingRoundAsync(shouldContinue=()=>true){
 let completed=!!state.roundSessions?.length&&state.roundSessions.every(session=>!!session.result),guard=0;
 while(!completed&&guard++<5000&&shouldContinue()){
  for(let batch=0;batch<12&&!completed&&shouldContinue();batch++){
   const step=PM_ENGINE.advanceGameSession(state,{pitchByPitch:false});
   completed=!!step.roundCompleted;
  }
  persistGamecastState();
  renderGamecast();renderLiveScoreboard();renderFinalGamePanel();
  if(!completed&&shouldContinue())await yieldGamecastUi();
 }
 if(!completed&&shouldContinue())throw new Error("La jornada superó el límite de seguridad al completar los otros encuentros");
 persistGamecastState();
 return completed;
}
async function simulateUserGameToEnd(){
 if(manualAdvanceRunning)return;
 stopAutoplay();if(!state.gameSession||state.gameSession.result)return;
 manualAdvanceRunning=true;document.body.dataset.manualAdvanceRunning="true";
 try{
  let guard=0;
  while(state.gameSession&&!state.gameSession.result&&guard++<5000){
   for(let batch=0;batch<12&&state.gameSession&&!state.gameSession.result;batch++){
    const step=PM_ENGINE.advanceGameSession(state,{pitchByPitch:false});
    if(step.halfCompleted)persistGamecastState();
   }
   renderGamecast();renderLiveScoreboard();renderFinalGamePanel();
   await yieldGamecastUi();
  }
  if(!state.gameSession?.result)throw new Error("La simulación superó el límite de seguridad");
  if(state.gamecastEvent!=="all-star-finished"&&state.gamecastEvent!=="postseason")await completeRemainingRoundAsync();
  $("game-result").textContent=state.gamecastEvent==="all-star-finished"?"Juego de Estrellas finalizado.":state.gamecastEvent==="postseason"?"Partido de playoffs finalizado.":"Tu partido terminó y la jornada está completa.";render();setGamecastMode(true);
 }finally{manualAdvanceRunning=false;document.body.dataset.manualAdvanceRunning="false";}
}
async function advanceToNextUserAtBat(){
 if(manualAdvanceRunning)return;
 stopAutoplay();const session=state.gameSession;if(!session||session.result)throw new Error("No hay un partido activo");
 manualAdvanceRunning=true;document.body.dataset.manualAdvanceRunning="true";
 try{
  const user=state.gamecastUserTeamId||state.userTeamId;let batting=session.half==="T"?session.awayId:session.homeId;
  const initialCursor=gamecastTeam(user)?.battingCursor||0;let guard=0,advanced=false;
  while(session&&!session.result&&guard++<5000){
   for(let batch=0;batch<18&&!session.result;batch++){
    batting=session.half==="T"?session.awayId:session.homeId;
    if(batting===user&&(gamecastTeam(user)?.battingCursor||0)!==initialCursor){advanced=true;break;}
    const step=PM_ENGINE.advanceGameSession(state,{pitchByPitch:true});
    if(step.halfCompleted)persistGamecastState();
   }
   renderGamecast();renderLiveScoreboard();renderFinalGamePanel();
   if(advanced)break;
   await yieldGamecastUi();
  }
  if(session.result){if(state.gamecastEvent!=="all-star-finished"&&state.gamecastEvent!=="postseason")await completeRemainingRoundAsync();persistGamecastState();render();setGamecastMode(true);return;}
  if(!advanced)throw new Error("No se pudo avanzar hasta el próximo turno al bate");
   persistGamecastState();render();setGamecastMode(true);
 }finally{manualAdvanceRunning=false;document.body.dataset.manualAdvanceRunning="false";}
}
function playGame(){
 const g=next(),active=state.roundSessions?.some(item=>!item.result);
 if(!g||active&&roundHasStarted())return;
 if(!active){keyPauseSeen.clear();state.played[state.round]=[];state.gameSession=null;state.roundSessions=[];PM_ENGINE.startGameSession(state,g);}
 setGamecastMode(true);commentary.length=0;$("game-result").textContent="¡Play ball! Comienza la jornada.";
 try{persistGamecastState();startAutoplay();render();}
 catch(err){console.error("Error al iniciar Gamecast:",err?.stack||err);stopAutoplay();$("game-result").textContent="No se pudo iniciar la simulación: "+(err?.message||String(err));$("autoplay-status").textContent="La simulación está detenida por un error."; }
}
function applyLiveGameChange(change){
 stopAutoplay();
 try{
  const message=change();
   persistGamecastState();
  changesWasRunning=false;
  $("game-result").textContent=message;
  $("changes-sheet")?.close();
  render();
  setGamecastMode(true);
  // Tras una sustitución, el partido debe continuar automáticamente.
  // Se difiere para dejar que el navegador cierre primero el diálogo nativo.
  if(state.roundSessions?.some(item=>!item.result))setTimeout(startAutoplay,0);
 }catch(err){
  changesWasRunning=false;
  $("game-result").textContent=err?.message||String(err);
  updateAutoplayButton();
 }
}
function relieve(){applyLiveGameChange(()=>{
 const teamId=state.gamecastUserTeamId||state.userTeamId;
 PM_ENGINE.changeGamePitcher(state,teamId,$("game-pitcher-select").value);
 return "Cambio de lanzador realizado. El partido continúa.";
});}
function substituteBatter(){applyLiveGameChange(()=>{
 const s=state.gameSession,teamId=s.half==="T"?s.awayId:s.homeId;
 const result=PM_ENGINE.changeGameBatter(state,teamId,$("game-batter-select").value);
 return result.incoming+" entra por "+result.outgoing+" en el turno al bate "+result.slot+". El partido continúa.";
});}
function substituteDefender(){applyLiveGameChange(()=>{
 const s=state.gameSession,teamId=state.gamecastUserTeamId||state.userTeamId;
 const result=PM_ENGINE.changeGameDefender(state,teamId,$("game-defense-position").value,$("game-defense-player").value);
 return result.incoming+" sustituye a "+result.outgoing+" en "+result.position+" y ocupa su puesto al bate. El partido continúa.";
});}
$("roster").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});

$("club-museum").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("roster").addEventListener("change",e=>{const control=e.target.closest("[data-development-focus]");if(!control)return;try{const result=PM_ENGINE.setPlayerDevelopmentFocus(state,control.dataset.developmentFocus,control.value);if(result.changed) $("game-result").textContent=result.player+(result.focus?" priorizará el atributo seleccionado en el próximo desarrollo de temporada.":" ya no tiene un enfoque individual.");render();}catch(err){$("game-result").textContent=err.message;render();}});
$("retired-players")?.addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("hall-of-fame")?.addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("season-awards").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("season-awards-current").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("record-book").addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("retired-search")?.addEventListener("input",renderLegends);
$("news-filter").addEventListener("change",renderPress);$("news-season-filter").addEventListener("change",renderPress);$("news-team-filter").addEventListener("change",renderPress);$("news-player-filter").addEventListener("change",renderPress);$("news-search").addEventListener("input",renderPress);
$("profile-close").addEventListener("click",()=>$("player-profile").close());
$("team-profile-close").addEventListener("click",()=>$("team-profile").close());
$("team-profile").addEventListener("click",e=>{if(e.target===$("team-profile"))$("team-profile").close();});
$("standings-a").addEventListener("click",e=>{const button=e.target.closest("[data-team-roster]");if(button)showTeamRoster(button.dataset.teamRoster);});
$("standings-b").addEventListener("click",e=>{const button=e.target.closest("[data-team-roster]");if(button)showTeamRoster(button.dataset.teamRoster);});
$("player-profile").addEventListener("click",e=>{if(e.target===$("player-profile"))$("player-profile").close();});
$("lineup").addEventListener("change",e=>{const control=e.target.closest(".lineup-choice");if(!control)return;try{PM_ENGINE.setLineupSlot(me(),Number(control.dataset.slot),control.value);addNews("Alineación actualizada: "+me().players.find(p=>p.id===control.value).name+" ocupa el puesto "+(Number(control.dataset.slot)+1)+".",{category:"club",teamIds:[me().id],playerIds:[control.value]});render();}catch(err){$("game-result").textContent=err.message;render();}});
$("set-starter").addEventListener("click",()=>{try{const chosen=$("starter-select").value;PM_ENGINE.setStartingPitcher(me(),chosen);if(state.gameSession&&!roundHasStarted()&&state.gameSession.pitchingState?.[me().id])state.gameSession.pitchingState[me().id].pitcherId=chosen;const pending=state.roundSessions?.find(item=>item.homeId===me().id||item.awayId===me().id);if(pending&&!roundHasStarted()&&pending.pitchingState?.[me().id])pending.pitchingState[me().id].pitcherId=chosen;addNews("Próximo abridor confirmado: "+me().players.find(p=>p.id===$("starter-select").value).name+".",{category:"club",teamIds:[me().id],playerIds:[$("starter-select").value]});render();}catch(err){$("game-result").textContent=err.message;}});
$("simulation-speed").addEventListener("change",e=>{simulationSpeed=e.target.value;document.querySelectorAll("[data-speed]").forEach(item=>item.classList.toggle("is-active",item.dataset.speed===simulationSpeed));if(autoplayRunning){stopAutoplay();startAutoplay();}});
$("key-pause-toggle")?.addEventListener("click",()=>{keyPauseEnabled=!keyPauseEnabled;const button=$("key-pause-toggle");button?.setAttribute("aria-pressed",String(keyPauseEnabled));if(button){button.classList.toggle("is-active",keyPauseEnabled);button.textContent="Pausar en momentos clave: "+(keyPauseEnabled?"Activado":"Desactivado");}if(keyPauseEnabled){const current=PM_ENGINE.gamecastKeyPause(state.gameSession,null).filter(item=>!keyPauseSeen.has(item.key));if(current.length){current.forEach(item=>keyPauseSeen.add(item.key));if(autoplayRunning)stopAutoplay();$("autoplay-status").textContent="Pausa en momento clave: "+current.map(item=>item.reason).join(" · ")+". Pulsa Reanudar para continuar.";}}});
document.querySelectorAll("[data-speed]").forEach(button=>button.addEventListener("click",()=>{const speed=$("simulation-speed");if(!speed)return;speed.value=button.dataset.speed;document.querySelectorAll("[data-speed]").forEach(item=>item.classList.toggle("is-active",item===button));speed.dispatchEvent(new Event("change",{bubbles:true}));}));
$("changes-open")?.addEventListener("click",()=>{const sheet=$("changes-sheet");if(!sheet)return;changesWasRunning=autoplayRunning;if(changesWasRunning)stopAutoplay();render();if(sheet.showModal)sheet.showModal();else sheet.setAttribute("open","");});
$("changes-close")?.addEventListener("click",()=>$("changes-sheet")?.close());
$("changes-sheet")?.addEventListener("click",e=>{if(e.target===$("changes-sheet"))$("changes-sheet").close();});
$("changes-sheet")?.addEventListener("close",()=>{if(changesWasRunning){const resume=changesWasRunning;changesWasRunning=false;if(resume&&state.roundSessions?.some(item=>!item.result))startAutoplay();}});
$("play-game").addEventListener("click",playGame);

$("relieve-pitcher").addEventListener("click",relieve);
$("substitute-defender").addEventListener("click",substituteDefender);
$("substitute-batter").addEventListener("click",substituteBatter);
$("game-defense-position").addEventListener("change",()=>render());
$("simulate-day").addEventListener("click",()=>{if(PM_ENGINE.simulateRound(state)){const g=state.played[state.round-1].find(x=>x.home===me().name||x.away===me().name);$("game-result").textContent=g?"Resultado: "+g.away+" "+g.awayRuns+" – "+g.homeRuns+" "+g.home+".":"Fecha simulada.";persistState();render();}});
$("club-finances").addEventListener("change",e=>{if(e.target?.id==="market-position-filter")renderClubFinance();});
$("club-finances").addEventListener("click",e=>{const scout=e.target.closest("[data-scout-player]");if(scout){try{const report=PM_ENGINE.scoutPlayer(state,scout.dataset.scoutPlayer);$("game-result").textContent=report.alreadyScouted?"Ya existe un informe de "+report.playerName+" para esta temporada.":"Informe de scouting listo para "+report.playerName+" · POT estimado "+report.potentialLow+"–"+report.potentialHigh+" · Confianza "+report.confidence+"%.";render();}catch(err){$("game-result").textContent=err.message;}return;}const contract=e.target.closest("[data-contract]");if(contract){try{const id=contract.dataset.contract,salary=$("club-finances").querySelector("[data-salary=\""+id+"\"]"),years=$("club-finances").querySelector("[data-years=\""+id+"\"]"),result=PM_ENGINE.offerContract(state,id,salary.value,years.value);$("game-result").textContent="Contrato renovado: "+result.player+" · "+PM_ENGINE.formatCordobas(result.salary)+" por temporada.";render();}catch(err){$("game-result").textContent=err.message;}return;}if(e.target.closest("[data-ticket-save]")){try{const ticketInput=$("ticket-price");if(!ticketInput)throw new Error("No se encontró el control del precio de entrada.");const value=PM_ENGINE.setTicketPrice(state,ticketInput.value);$("game-result").textContent="Nuevo precio de entrada: "+PM_ENGINE.formatCordobas(value)+".";render();}catch(err){$("game-result").textContent=err.message;}return;}const buy=e.target.closest("[data-buy-player]");if(buy){try{const listing=PM_ENGINE.marketListings(state,1000).find(item=>item.playerId===buy.dataset.buyPlayer),candidates=me().players.filter(p=>p.role===listing?.role&&p.position===listing?.position);if(!listing||!candidates.length)throw new Error("No hay un jugador disponible para reemplazar.");const modal=document.createElement("dialog");modal.className="buy-replacement-dialog";modal.innerHTML='<form method="dialog"><h2>Elegir jugador saliente</h2><p>Selecciona a quién reemplazará el fichaje.</p><div class="buy-replacement-list">'+candidates.map(p=>'<button type="button" data-buy-outgoing="'+esc(p.id)+'"><b>'+esc(p.name)+'</b><small>OVR '+p.overall+' · '+esc(p.position)+' · '+p.age+' años</small></button>').join("")+'</div><button type="submit" class="secondary">Cancelar</button></form>';document.body.appendChild(modal);modal.addEventListener("click",ev=>{const choice=ev.target.closest("[data-buy-outgoing]");if(!choice)return;try{const result=PM_ENGINE.buyPlayer(state,buy.dataset.buyPlayer,choice.dataset.buyOutgoing);$("game-result").textContent="Fichaje completado: "+result.player+" llega desde "+result.from+" por "+PM_ENGINE.formatCordobas(result.price)+".";modal.close();modal.remove();render();}catch(err){$("game-result").textContent=err.message;}});modal.addEventListener("close",()=>modal.remove(),{once:true});modal.showModal();}catch(err){$("game-result").textContent=err.message;}return;}const button=e.target.closest("[data-upgrade]");if(!button)return;try{const result=PM_ENGINE.facilityUpgrade(state,button.dataset.upgrade);$("game-result").textContent="Mejora completada: nivel "+result.level+". Costo: "+PM_ENGINE.formatCordobas(result.cost)+".";render();}catch(err){$("game-result").textContent=err.message;}});
$("event-history")?.addEventListener("click",e=>{const button=e.target.closest("[data-player-profile]");if(button)showPlayerProfile(button.dataset.playerProfile);});
$("midseason-event")?.addEventListener("click",e=>{
 const id=e.target.id;
 try{
  if(id==="derby-watch-gamecast"){
   if(!state.midseasonBreak||state.midseasonBreak.phase!=="derby")throw new Error("El Festival de Cuadrangulares no está disponible");
   PM_ENGINE.startDerbyGamecast(state);persistGamecastState();render();renderGamecast();setGamecastMode(true);startAutoplay();return;
  }
  if(id==="allstar-start"){PM_ENGINE.startAllStarGame(state);persistGamecastState();$("game-result").textContent="Juego de Estrellas iniciado. Controlas al Grupo "+(me()?.group||"A")+". Avanza lanzamiento a lanzamiento.";render();setGamecastMode(true);startAutoplay();return;}
  if(id==="allstar-simulate"||id==="allstar-simulate-rest"){const r=PM_ENGINE.simulateAllStarGame(state);$("game-result").textContent="Juego de Estrellas finalizado"+(r.winner==="T"?" en empate: ":" : Grupo "+r.winner+" ")+r.score.A+"–"+r.score.B+". MVP: "+r.mvp.playerName;render();return;}
  if(id==="allstar-next-pitch"){const r=PM_ENGINE.advanceAllStarGame(state,{pitchByPitch:true});const pitch=r.session?.lastPitchEvent;$("game-result").textContent=r.eventResult?"Juego de Estrellas finalizado"+(r.eventResult.winner==="T"?" en empate: ":" : Grupo "+r.eventResult.winner+" ")+r.eventResult.score.A+"–"+r.eventResult.score.B+". MVP: "+r.eventResult.mvp.playerName:pitch?"Lanzamiento: "+pitch.type+" · Cuenta "+pitch.balls+"-"+pitch.strikes+".":"El juego continúa.";render();return;}
  if(id==="derby-simulate"){const r=PM_ENGINE.simulateDerby(state);const winner=state.teams.flatMap(t=>t.players).find(p=>p.id===r.champion);$("game-result").textContent="Festival completado. Campeón: "+(winner?.name||"—")+". "+r.actions+" swings simulados.";render();return;}
  if(id!=="derby-take"&&id!=="derby-swing")return;
  const result=PM_ENGINE.derbyAction(state,id==="derby-take"?"take":"swing");$("game-result").textContent=result.taken?"Lanzamiento dejado pasar. Sin out.":result.homerun?"¡Cuadrangular! El bateador conserva sus outs.":"No fue jonrón: suma un out.";render();
 }catch(err){$("game-result").textContent=err.message;}
});
$("team-strategy").addEventListener("change",e=>{try{PM_ENGINE.setTeamStrategy(me(),e.target.value);const labels={aggressive:"agresiva",balanced:"equilibrada",conservative:"conservadora"};addNews("Estrategia de "+me().name+" actualizada: "+labels[e.target.value]+".",{category:"club",teamIds:[me().id]});render();}catch(err){$("game-result").textContent=err.message;render();}});
$("postseason-panel")?.addEventListener("click",e=>{
 const button=e.target.closest("[data-postseason-action]");if(!button)return;
 const action=button.dataset.postseasonAction,seriesId=button.dataset.series;
 try{
  if(action==="start")PM_ENGINE.startPlayoffs(state);
  else if(action==="game")PM_ENGINE.simulatePostseasonGame(state,seriesId);
  else if(action==="play"){PM_ENGINE.startPostseasonGameSession(state,seriesId);persistGamecastState();render();setGamecastMode(true);startAutoplay();return;}
  else if(action==="series")PM_ENGINE.simulatePostseasonSeries(state,seriesId);
  else if(action==="advance")PM_ENGINE.advancePostseason(state);
  else if(action==="new-season"){
   if(!confirm("¿Iniciar la temporada siguiente? Se archivarán las estadísticas y comenzará una nueva temporada."))return;
   PM_ENGINE.newSeason(state);
  }
  persistState();render();
 }catch(err){$("game-result").textContent=err.message;render();}
});
$("autoplay-toggle")?.addEventListener("click",()=>{if(manualAdvanceRunning){$("autoplay-status").textContent="Espera a que termine el avance manual.";return;}if(autoplayRunning){stopAutoplay();$("autoplay-status").textContent="Partido detenido para cambios.";}else{startAutoplay();}});
$("simulate-to-final")?.addEventListener("click",async()=>{try{await simulateUserGameToEnd();}catch(err){$("game-result").textContent=err.message;render();}});
$("next-at-bat")?.addEventListener("click",async()=>{try{await advanceToNextUserAtBat();}catch(err){$("game-result").textContent=err.message;render();}});
$("export-save")?.addEventListener("click",()=>{
 const payload=JSON.stringify(state,null,2),blob=new Blob([payload],{type:"application/json"}),url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="pomares-manager-temporada-"+state.season+".json";document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
});
$("import-save")?.addEventListener("click",()=>$("import-save-file")?.click());
function validateImportedSave(save){
 if(!save||typeof save!=="object"||Array.isArray(save)||save.version!==2)throw new Error("Versión de partida no compatible.");
 if(!Number.isInteger(Number(save.season))||Number(save.season)<2027)throw new Error("La temporada del archivo no es válida.");
 if(save.round!==undefined&&(!Number.isInteger(save.round)||save.round<0||save.round>window.PM_CONFIG.GAMES_PER_SEASON))throw new Error("La jornada actual de la partida no es válida.");
 if(!Array.isArray(save.teams)||save.teams.length!==window.PM_CONFIG.TOTAL_TEAMS)throw new Error("La partida debe contener exactamente "+window.PM_CONFIG.TOTAL_TEAMS+" equipos.");
 const teamIds=new Set(),globalPlayerIds=new Set();
 save.teams.forEach((club,index)=>{
  if(!club||typeof club!=="object"||Array.isArray(club)||typeof club.id!=="string"||!club.id.trim()||typeof club.name!=="string"||!club.name.trim())throw new Error("El equipo "+(index+1)+" está incompleto.");
  if(teamIds.has(club.id))throw new Error("Hay equipos duplicados en el archivo.");
  teamIds.add(club.id);
  if(!Array.isArray(club.players)||club.players.length<1)throw new Error("La plantilla de "+club.name+" está vacía o dañada.");
  const playerIds=new Set();
  club.players.forEach(player=>{
   if(!player||typeof player!=="object"||Array.isArray(player)||typeof player.id!=="string"||!player.id.trim()||typeof player.name!=="string"||!player.name.trim())throw new Error("Hay un jugador incompleto en "+club.name+".");
   if(playerIds.has(player.id))throw new Error("Hay jugadores duplicados en "+club.name+".");
   if(globalPlayerIds.has(player.id))throw new Error("El jugador "+player.name+" aparece en más de un equipo.");
   playerIds.add(player.id);globalPlayerIds.add(player.id);
  });
 });
 if(!teamIds.has(save.userTeamId))throw new Error("El equipo seleccionado no existe en el archivo.");
 const sessionSanitization=PM_ENGINE.sanitizeGameSessions(save);if(!PM_ENGINE.validateGameSessions(save))throw new Error("La estructura de Gamecast no pudo sanearse de forma segura.");
 if(!Array.isArray(save.schedule)||![76,window.PM_CONFIG.GAMES_PER_SEASON].includes(save.schedule.length))throw new Error("El calendario debe contener 76 jornadas (partida antigua) o "+window.PM_CONFIG.GAMES_PER_SEASON+" jornadas.");
 save.schedule.forEach((games,index)=>{
  if(!Array.isArray(games)||games.length!==10)throw new Error("La jornada "+(index+1)+" no contiene sus 10 partidos.");
  const participants=new Set(),matchups=new Set(),homeTeams=new Set();
  games.forEach(game=>{
   if(!game||typeof game!=="object"||Array.isArray(game)||!teamIds.has(game.home)||!teamIds.has(game.away)||game.home===game.away)throw new Error("Hay un partido con equipos inválidos en la jornada "+(index+1)+".");
   participants.add(game.home);participants.add(game.away);homeTeams.add(game.home);
   const matchup=JSON.stringify([game.home,game.away].sort());
   if(matchups.has(matchup))throw new Error("Hay un enfrentamiento duplicado en la jornada "+(index+1)+".");
   matchups.add(matchup);
   if(game.date!==undefined&&!(typeof game.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(game.date)&&!Number.isNaN(Date.parse(game.date+"T00:00:00Z"))&&new Date(game.date+"T00:00:00Z").toISOString().slice(0,10)===game.date))throw new Error("Hay una fecha inválida en la jornada "+(index+1)+".");
   if(game.startTime!==undefined&&!(typeof game.startTime==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(game.startTime)))throw new Error("Hay un horario inválido en la jornada "+(index+1)+".");
  });
  if(participants.size!==window.PM_CONFIG.TOTAL_TEAMS)throw new Error("La jornada "+(index+1)+" no incluye exactamente una vez a cada equipo.");
  if(homeTeams.has("club-boer")&&homeTeams.has("club-dantos"))throw new Error("Bóer y Dantos no pueden jugar como locales el mismo día (jornada "+(index+1)+").");
 });
 const expectedGamesPerPair=save.schedule.length===76?4:8;
 const expectedHomeGamesPerPair=expectedGamesPerPair/2;
 const matchupCounts=new Map();
 save.schedule.forEach(games=>games.forEach(game=>{
  const key=[game.home,game.away].sort().join("|");
  const counts=matchupCounts.get(key)||{total:0,home:new Map()};
  counts.total++;
  counts.home.set(game.home,(counts.home.get(game.home)||0)+1);
  matchupCounts.set(key,counts);
 }));
 const expectedPairs=window.PM_CONFIG.TOTAL_TEAMS*(window.PM_CONFIG.TOTAL_TEAMS-1)/2;
 if(matchupCounts.size!==expectedPairs||[...matchupCounts.values()].some(counts=>counts.total!==expectedGamesPerPair||[...counts.home.values()].some(count=>count!==expectedHomeGamesPerPair)))throw new Error("El calendario no mantiene el equilibrio de enfrentamientos y localías de la temporada.");
 return sessionSanitization.discarded;
}
$("import-save-file")?.addEventListener("change",async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  const imported=JSON.parse(await file.text());
  const discardedSessions=validateImportedSave(imported);
  PM_ENGINE.migrateSchedule(imported);
  if(!confirm("¿Importar esta partida? Reemplazará el progreso actual de este navegador. Se guardará una copia de seguridad del progreso actual antes de continuar."))return;
  const previousState=state,previousSaveBlocked=saveBlocked,backupKey="pomares-manager-import-backup-v1";
  localStorage.setItem(backupKey,JSON.stringify({savedAt:new Date().toISOString(),state:previousState}));
  try{stopAutoplay();state=imported;saveBlocked=false;if(!persistState())throw new Error("El navegador rechazó el guardado.");}
  catch(saveError){state=previousState;saveBlocked=previousSaveBlocked;throw new Error("No se pudo guardar la importación. El progreso anterior se conservó: "+saveError.message);}
  careerStarted=true;commentary.length=0;render();$("game-result").textContent="Partida importada correctamente. Se conservó una copia de seguridad del progreso anterior."+(discardedSessions.length?" Se descartaron sesiones Gamecast dañadas ("+discardedSessions.join(", ")+"); el resto de la partida se conservó.":"");
 }catch(err){$("game-result").textContent="No se pudo importar: "+err.message;}finally{e.target.value="";}
});
$("team-select").addEventListener("change",()=>{if(selectingNewTeam){const selected=state.teams.find(team=>team.id===$("team-select").value);$("new-game").textContent=selected?"Iniciar con "+selected.name:"Iniciar nueva carrera";}});
$("new-game").addEventListener("click",()=>{
 const selector=$("team-select"),button=$("new-game");
 if(careerStarted&&!selectingNewTeam){
  selectingNewTeam=true;selector.hidden=false;selector.disabled=false;
  const label=selector.previousElementSibling;if(label?.tagName==="LABEL")label.hidden=false;
  const clubName=$("selected-club-name");if(clubName)clubName.hidden=true;
  selector.value=state.userTeamId;
  const selected=state.teams.find(team=>team.id===selector.value);
  button.textContent=selected?"Iniciar con "+selected.name:"Iniciar nueva carrera";
  $("game-result").textContent="Elige la nueva franquicia y pulsa «Iniciar con…» para confirmar. Tu partida actual no se reemplazará hasta que confirmes.";
  return;
 }
 const selectedTeamId=selector.value,selectedTeam=state.teams.find(t=>t.id===selectedTeamId);if(!selectedTeam)return;
 if(confirm("¿Empezar una nueva carrera con "+selectedTeam.name+"? Se borrará la partida actual de este navegador y comenzará una liga nueva en 2027. Se reiniciarán resultados, plantillas, estadísticas, premios, noticias y todo el progreso. Esta acción no se puede deshacer.")){
  try{
   stopAutoplay();const previousState=state,wasBlocked=saveBlocked;state=PM_ENGINE.newState(selectedTeamId);saveBlocked=false;
   if(!persistState()){state=previousState;saveBlocked=wasBlocked;throw new Error("No se pudo guardar la nueva partida. El progreso anterior se conservó.");}
   careerStarted=true;selectingNewTeam=false;commentary.length=0;setGamecastMode(false);$("game-result").textContent="Nueva carrera iniciada con "+selectedTeam.name+". La liga comienza en 2027.";render();
  }catch(err){$("game-result").textContent=err.message;}
 }
});
const leagueHub=$("league-hub");if(leagueHub){leagueHub.addEventListener("input",e=>{if(e.target.id==="retired-search")renderLegends();});leagueHub.addEventListener("click",e=>{const player=e.target.closest("[data-player-profile]");if(player){showPlayerProfile(player.dataset.playerProfile);return;}const tab=e.target.closest("[data-league-tab]");if(tab){setLeagueTab(tab.dataset.leagueTab);return;}const group=e.target.closest("[data-leader-group]");if(group){activeLeaderGroup=group.dataset.leaderGroup;activeLeaderMetric=({batting:"AVG",pitching:"ERA",defense:"E"})[activeLeaderGroup];renderLeagueStats();return;}const metric=e.target.closest("[data-leader-metric]");if(metric){activeLeaderMetric=metric.dataset.leaderMetric;renderLeagueStats();}});}
setLeagueTab(activeLeagueTab);
mountGamecastScreen();
$("gc-next-round")?.addEventListener("click",()=>{
 if(state.midseasonBreak&&!state.midseasonBreak.completed){setGamecastMode(false);$("midseason-event")?.scrollIntoView({behavior:"smooth",block:"start"});return;}
 if(state.round===window.PM_CONFIG.GAMES_PER_SEASON&&!state.postseason){setGamecastMode(false);$("postseason-panel")?.scrollIntoView({behavior:"smooth",block:"start"});return;}
 playGame();
});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")persistState();});
window.addEventListener("pagehide",()=>persistState());
render();
if(initialSaveStatus.gamecastDiscarded?.length){const warning=$("save-warning");if(warning){warning.textContent="Se descartaron sesiones Gamecast dañadas ("+initialSaveStatus.gamecastDiscarded.join(", ")+"). El resto de la partida se conservó.";warning.hidden=false;} $("game-result").textContent="La partida se cargó; se descartaron únicamente las sesiones Gamecast dañadas.";}if(saveBlocked){const warning=$("save-warning");if(warning){warning.textContent="Se detectó una partida guardada dañada o ilegible. No se ha sobrescrito. Importa una copia válida o inicia una nueva partida solo si aceptas reemplazar el guardado anterior.";warning.hidden=false;} $("game-result").textContent="Partida guardada protegida: el progreso anterior no se modificará automáticamente.";} 
if(state.roundSessions?.some(item=>!item.result)&&roundHasStarted()){setGamecastMode(true);startAutoplay();}
async function autoAdvance(){
 if(!autoplayRunning)return;
 autoplayTimer=null;
 let keyPauses=[],timing={delay:0};
 try{
  if(state.gamecastEvent==="derby"){
   const eventStep=PM_ENGINE.advanceDerbyGamecast(state);renderGamecast();persistGamecastState();
   if(eventStep.completed){stopAutoplay();$("game-result").textContent="Festival finalizado. El campeón se muestra en Gamecast.";render();setGamecastMode(true);return;}
   const delay=({slow:700,normal:350,fast:120,ultra:40})[simulationSpeed]??350;autoplayTimer=setTimeout(autoAdvance,delay);return;
  }
  const before=PM_ENGINE.gamecastSnapshot(state.gameSession);
  let result=PM_ENGINE.advanceGameSession(state,{pitchByPitch:true});
  const primary=state.gameSession;
  if(primary?.decisionEvents?.length){
   primary._narratedDecisionIds=Array.isArray(primary._narratedDecisionIds)?primary._narratedDecisionIds:[];
   primary.decisionEvents.forEach(event=>{
    if(event?.id&&!primary._narratedDecisionIds.includes(event.id)){
     commentary.push(event.message);
     primary._narratedDecisionIds.push(event.id);
    }
   });
   primary._narratedDecisionIds=primary._narratedDecisionIds.slice(-30);
  }
  timing=PM_ENGINE.gamecastTiming(primary,before);
  keyPauses=keyPauseEnabled?PM_ENGINE.gamecastKeyPause(primary,before).filter(item=>!keyPauseSeen.has(item.key)):[];
  if(timing.reasons.some(reason=>reason.startsWith("Visita al montículo")))commentary.push("Visita al montículo: el manager y el receptor conversan con el lanzador.");
  if(primary?.lastPitchEvent){
   const pitch=primary.lastPitchEvent,batterTeam=team((pitch.half||before?.half||primary.half)==="T"?primary.awayId:primary.homeId),batter=batterTeam.players.find(p=>p.id===pitch.batterId),pitchLabels={BALL:"Bola",STRIKE:"Strike",FOUL:"Foul",IN_PLAY:"Contacto"};
   commentary.push((pitch.pitchLabel?pitch.pitchLabel+(Number(pitch.pitchSpeed)>0?" "+pitch.pitchSpeed+" MPH":"")+" · ":"")+(pitchLabels[pitch.type]||pitch.type)+" · "+pitch.balls+"-"+pitch.strikes+".");
  }
  if(primary?.lastPlay){
   const stamp=primary.playSequence+"-"+primary.lastPlay.inning+"-"+primary.lastPlay.half;
   if(primary._lastNarrated!==stamp){primary._lastNarrated=stamp;commentary.push("Entrada "+primary.lastPlay.inning+" · "+(primary.lastPlay.half==="T"?"Alta":"Baja"));commentary.push(describePlay(primary));}
  }
  if(before&&primary&&(primary.inning!==before.inning||primary.half!==before.half))commentary.push(primary.result?"Final: "+primary.result.away+" "+primary.result.awayRuns+" – "+primary.result.homeRuns+" "+primary.result.home+".":"Cambio de entrada: "+primary.inning+" · "+(primary.half==="T"?"Alta":"Baja")+".");
  if(result.halfCompleted)persistGamecastState();
  if(primary?.result&&!result.roundCompleted){const completed=await completeRemainingRoundAsync(()=>autoplayRunning);if(completed)result={...result,roundCompleted:true};}
  if(result.roundCompleted){stopAutoplay();if(state.gamecastEvent==="all-star-finished"){$("game-result").textContent="¡Juego de Estrellas finalizado!";commentary.push("El Juego de Estrellas llegó a su final.");}else if(state.gamecastEvent==="postseason"){$("game-result").textContent="¡Partido de playoffs finalizado!";commentary.push("El encuentro de postemporada llegó a su final.");}else{commentary.push("La jornada terminó: los diez partidos son finales.");$("game-result").textContent="¡Jornada completa!";}}
  else if(primary?.result){$("game-result").textContent="Tu partido terminó. Los otros encuentros continúan automáticamente.";}
  else $("game-result").textContent="Partido en desarrollo. "+(primary?primary.awayRuns+" – "+primary.homeRuns:"");
  if(primary?.result||result.roundCompleted)persistGamecastState();
  if(result.roundCompleted)render();
  else{renderGamecast();renderLiveScoreboard();renderFinalGamePanel();}
  $("game-commentary").innerHTML=commentary.length?"<h3>Relato del partido</h3><ol>"+commentary.slice(-18).reverse().map(line=>"<li>"+esc(line)+"</li>").join("")+"</ol>":"<p class=\"muted\">La narración aparecerá cuando comience el encuentro.</p>";
 }catch(err){stopAutoplay();$("game-result").textContent=err.message;}
 if(keyPauses.length&&!result.roundCompleted){keyPauses.forEach(item=>keyPauseSeen.add(item.key));stopAutoplay();$("autoplay-status").textContent="Pausa en momento clave: "+keyPauses.map(item=>item.reason).join(" · ")+". Pulsa Reanudar para continuar.";} 
 if(autoplayRunning){const baseDelay=({slow:1800,normal:900,fast:350,ultra:50})[simulationSpeed]??900;autoplayTimer=setTimeout(autoAdvance,baseDelay+timing.delay);}
}
})();
