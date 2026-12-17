/* Centro de consulta del equipo U23. La filial funciona de forma autónoma y esta pantalla es informativa. */
(() => {
"use strict";
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=value=>Number.isFinite(Number(value))?Number(value):0;
const fmt=(value,d=1)=>num(value).toFixed(d);
const nav=$(".app-nav"),views=$(".app-views");
if(!nav||!views||!window.PM_CURRENT_STATE||!window.PM_STAFF_ACADEMY||!window.PM_U23)return;
if(!nav.querySelector('[data-view-target="equipo-u23"]')){
 const button=document.createElement("button");button.type="button";button.dataset.viewTarget="equipo-u23";
 button.innerHTML='<span class="nav-symbol">♧</span>Equipo U23';nav.append(button);
}
let view=$('[data-view="equipo-u23"]');
if(!view){view=document.createElement("section");view.className="app-view";view.dataset.view="equipo-u23";
 view.innerHTML='<div class="app-view-heading"><div><span class="app-kicker">FILIAL Y DESARROLLO DE TALENTO</span><h1>Equipo U23</h1><p>Consulta la plantilla, el cuerpo técnico, la competición y la evolución de los jugadores. La filial se gestiona automáticamente.</p></div></div><div id="u23-hub-content"></div>';views.append(view);}
const root=$("#u23-hub-content"),tabState={value:"roster",historySeason:null,historyPage:0,leaderGroup:"batting",leaderMetric:"AVG"};
const roleLabels={u23Manager:"Mánager U23",u23PitchingCoach:"Entrenador de pitcheo U23",u23HittingCoach:"Entrenador de bateo U23",u23DefenseCoach:"Entrenador defensivo U23",academyDirector:"Director de academia"};
const skillLabels={leadership:"Liderazgo",bullpenManagement:"Gestión del pitcheo",offensiveStrategy:"Estrategia ofensiva",defensiveCoaching:"Entrenamiento defensivo",talentEvaluation:"Evaluación de talento",recruitment:"Reclutamiento",playerDevelopment:"Desarrollo de jugadores"};
function playerProfile(id){
 const state=window.PM_CURRENT_STATE,club=state?.teams?.find(t=>t.id===state.userTeamId),data=state?.staffSystem?.clubs?.[club?.id],player=data?.academy?.roster?.find(p=>p.id===id);
 if(!player||!club)return;
 const stats=player.seasonStats||{},pitcher=player.role==="pitcher"||["SP","RP","CP"].includes(player.position);
 const avg=s=>num(s.AB)?(num(s.H)/num(s.AB)).toFixed(3):".000";
 const era=s=>num(s.IPouts)?(num(s.ER)*27/num(s.IPouts)).toFixed(2):"0.00";
 const innings=s=>Math.floor(num(s.IPouts)/3)+"."+(num(s.IPouts)%3);
 const items=pitcher?[["JJ",stats.G],["JG-JP",num(stats.W)+"-"+num(stats.L)],["ERA",era(stats)],["IP",innings(stats)],["K",stats.SO_pitch],["SV",stats.SV]]:[["JJ",stats.G],["H",stats.H],["AVG",avg(stats)],["HR",stats.HR],["RBI",stats.RBI],["CA",stats.R],["BR",stats.SB]];
 const labels=pitcher?{velocity:"Velocidad",control:"Control",movement:"Movimiento",stamina:"Resistencia"}:{contact:"Contacto",power:"Poder",speed:"Velocidad",defense:"Defensa"};
 const grid=rows=>'<div class="profile-grid">'+rows.map(([k,v])=>'<div><b>'+esc(v??0)+'</b><small>'+esc(k)+'</small></div>').join("")+'</div>';
 const attributes=Object.entries(player.attributes||{}).map(([k,v])=>[labels[k]||k,fmt(v,0)+"/100"]);
 const history=(player.development?.history||[]).slice().reverse();
 const historyHtml=history.length?'<div class="scroll"><table class="league-table"><thead><tr><th>Temporada</th><th>Edad</th><th>Enfoque</th><th>OVR</th><th>Mejora</th></tr></thead><tbody>'+history.map(h=>'<tr><td>'+esc(h.season)+'</td><td>'+esc(h.age)+'</td><td>'+esc(labels[h.focus]||h.focus||"—")+'</td><td>'+fmt(h.overallAfter)+'</td><td>+'+fmt(h.gain)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">Todavía no hay historial de desarrollo.</p>';
 const body=$("#profile-content");if(!body)return;
 body.innerHTML='<p class="eyebrow">JUGADOR U23 · '+esc(club.name)+'</p><h2>'+esc(player.name)+'</h2><p class="muted">'+esc(player.position)+' · '+esc(player.age)+' años · OVR '+fmt(player.overall)+'/100 · POT '+fmt(player.potential)+'/100</p><h3>Habilidades</h3>'+grid(attributes)+'<h3>Estadísticas de temporada</h3>'+grid(items)+'<h3>Historial de desarrollo</h3>'+historyHtml;
 const dialog=$("#player-profile");if(dialog?.showModal&&!dialog.open)dialog.showModal();else if(dialog&&!dialog.open)dialog.setAttribute("open","");
}
function table(rows,headers){return '<div class="scroll"><table class="league-table"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div>';}
function render(){
 const state=window.PM_CURRENT_STATE;if(!state?.staffSystem||!root)return;
 const club=state.teams?.find(t=>t.id===state.userTeamId),data=state.staffSystem.clubs?.[club?.id];if(!club||!data)return;
 const academy=data.academy||{},roster=academy.roster||[],staff=data.staff||{},employees=staff.employees||[],assigned=staff.assignments?.u23||{};
 const overview=window.PM_U23.competitionOverview(state),standings=overview.standings||[],mine=standings.find(r=>r.clubId===club.id);
 const leaders=overview.leaders||{batting:[],pitching:[]},reports=window.PM_STAFF_ACADEMY.recommendations(state,club.id)||[];
 const tabs=[["roster","Plantilla U23"],["employees","Empleados"],["calendar","Calendario y resultados"],["standings","Clasificación liga U23"],["stats","Estadísticas liga U23"],["history","Historial temporadas"],["reports","Informes"]];
 const active=tabState.value;
 const navHtml='<nav class="u23-section-tabs" aria-label="Secciones del equipo U23" role="tablist">'+tabs.map(([id,label])=>'<button type="button" role="tab" aria-selected="'+(active===id)+'" data-u23-tab="'+id+'" class="'+(active===id?"is-active":"")+'">'+label+'</button>').join("")+'</nav>';
 const summary='<div class="academy-u23-summary"><article><b>'+roster.length+'</b><small>Jugadores U23</small></article><article><b>'+(mine?mine.W+"–"+mine.L:"—")+'</b><small>Récord de liga</small></article><article><b>'+esc(overview.round)+'/'+esc(overview.totalRounds)+'</b><small>Jornadas disputadas</small></article><article><b>'+employees.filter(p=>Object.values(roleLabels).includes(p.roleLabel)||roleLabels[p.role]).length+'</b><small>Empleados U23</small></article></div>';
 let body="";
 if(active==="roster"){
  const sorted=roster.slice().sort((a,b)=>num(b.overall)-num(a.overall));
  const rows=sorted.map(p=>'<tr><td class="u23-player-name"><button type="button" class="player-link" data-u23-player="'+esc(p.id)+'">'+esc(p.name)+'</button>'+(p.isElite?'<small class="academy-elite">Talento excepcional</small>':"")+'</td><td>'+esc(p.age)+'</td><td>'+esc(p.position)+'</td><td>'+fmt(p.overall)+'</td><td>'+fmt(p.potential)+'</td></tr>').join("");
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">PLANTILLA DE LA FILIAL</p><h2>Jugadores del Equipo U23</h2><p class="muted">Selecciona un jugador para consultar sus habilidades, estadísticas y evolución.</p></div><span class="muted">'+roster.length+' jugadores</span></div>'+table(rows,["Jugador","Edad","POS","OVR","POT"])+'</section>';
 }else if(active==="employees"){
  const u23Employees=employees.filter(p=>p.role?.startsWith("u23")||p.role==="academyDirector");
  const cards=u23Employees.map(p=>{
   const task=Object.entries(assigned).find(([key,id])=>id===p.id)?.[0];
   const skills=Object.entries(p.skills||{}).sort((a,b)=>num(b[1])-num(a[1])).map(([k,v])=>'<span>'+esc(skillLabels[k]||k)+' <b>'+esc(v)+'</b></span>').join("");
   return '<article class="staff-card u23-employee-card"><div class="staff-card-top"><div><small>'+esc(roleLabels[p.role]||p.roleLabel||"Empleado U23")+'</small><h3>'+esc(p.name)+'</h3></div><span class="staff-rating">REP '+esc(p.reputation??"—")+'</span></div><p class="muted">'+esc(p.age)+' años · '+esc(p.experience||0)+' años de experiencia</p><p>'+esc(p.philosophy||"")+'</p><div class="staff-skills">'+skills+'</div><div class="staff-contract">Salario anual registrado: C$ '+num(p.annualSalary).toLocaleString("es-NI")+' · Contrato: '+esc(p.contractYears||1)+' año(s)</div><small class="u23-assignment">Responsabilidad: '+esc(task?({lineup:"Gestión del equipo",bullpen:"Pitcheo",training:"Entrenamiento",recruitment:"Reclutamiento",development:"Desarrollo"}[task]||task):"Sin asignación directa")+'</small></article>';
  }).join("");
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">CUERPO TÉCNICO AUTÓNOMO</p><h2>Empleados del Equipo U23</h2><p class="muted">El staff administra la filial y el desarrollo juvenil automáticamente.</p></div></div><div class="u23-employee-grid">'+(cards||'<p class="muted">No hay empleados registrados para la filial.</p>')+'</div></section>';
 }else if(active==="calendar"){
  const clubs=new Map(state.teams.map(team=>[team.id,team.name]));
  const next=(overview.nextGames||[]).filter(game=>game.home===club.id||game.away===club.id).map(game=>"<tr><td>"+esc(game.date||"Por programar")+"</td><td>"+esc(game.game||"—")+"</td><td>"+esc(clubs.get(game.away)||game.away)+"</td><td>"+esc(clubs.get(game.home)||game.home)+"</td></tr>").join("");
  const recent=(overview.recentResults||[]).filter(result=>result.homeId===club.id||result.awayId===club.id).slice().reverse().slice(0,20).map(result=>"<tr><td>"+esc(result.date||"—")+"</td><td>"+esc(result.round||"—")+"</td><td>"+esc(clubs.get(result.awayId)||result.awayId)+"</td><td>"+esc(result.awayRuns)+"–"+esc(result.homeRuns)+"</td><td>"+esc(clubs.get(result.homeId)||result.homeId)+"</td></tr>").join("");
  body="<section class=\"panel\"><p class=\"eyebrow\">PRÓXIMOS COMPROMISOS</p><h2>Próxima jornada U23</h2><p class=\"muted\">Jornada "+esc(overview.round+1)+" de "+esc(overview.totalRounds)+". Los partidos se disputan automáticamente en los días libres del primer equipo.</p>"+(next?table(next,["Fecha","Juego","Visitante","Local"]):"<p class=\"muted\">La temporada U23 ha finalizado; no quedan partidos pendientes.</p>")+"</section><section class=\"panel\"><p class=\"eyebrow\">ACTUALIDAD DE LA COMPETICIÓN</p><h2>Resultados recientes U23</h2>"+(recent?table(recent,["Fecha","Jornada","Visitante","Marcador","Local"]):"<p class=\"muted\">Todavía no se han disputado partidos esta temporada.</p>")+"</section>";
 }else if(active==="standings"){
  const rows=standings.map((r,i)=>{const team=state.teams.find(item=>item.id===r.clubId),played=num(r.GP),pct=played?(num(r.W)/played).toFixed(3).replace(/^0/,""):".000",crest=team&&window.PM_UI_CREST?window.PM_UI_CREST(team,30):"";return '<tr'+(r.clubId===club.id?' class="academy-my-club"':"")+'><td>'+(i+1)+'</td><td class="u23-standings-team"><span class="u23-team-identity">'+crest+'<b>'+esc(r.clubName)+'</b></span></td><td>'+esc(r.GP)+'</td><td>'+esc(r.W)+'</td><td>'+esc(r.L)+'</td><td>'+pct+'</td></tr>';}).join("");
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">POMARES U23</p><h2>Clasificación de la liga</h2><p class="muted">Temporada '+esc(overview.season)+' · '+esc(overview.round)+' de '+esc(overview.totalRounds)+' jornadas.</p></div><span class="academy-u23-status">'+(overview.championName?"Campeón: "+esc(overview.championName):"Temporada en curso")+'</span></div>'+table(rows,["#","Equipo","JJ","JG","JP","PCT"])+'</section>';
 }else if(active==="stats"){
  const groups={batting:{label:"Líderes de bateo",metrics:[["AVG","Promedio"],["H","Hits"],["HR","Jonrones"],["2B","Dobles"],["3B","Triples"],["RBI","Carreras impulsadas"],["R","Carreras anotadas"],["SB","Bases robadas"],["BB","Bases por bolas"],["SO","Ponches recibidos"]]},pitching:{label:"Líderes de pitcheo",metrics:[["W","Victorias"],["L","Derrotas"],["SO_pitch","Ponches"],["SV","Salvamentos"],["ERA","Efectividad (ERA)"],["IP","Entradas lanzadas"],["WHIP","WHIP"]]}};
  if(!groups[tabState.leaderGroup])tabState.leaderGroup="batting";
  const group=groups[tabState.leaderGroup];if(!group.metrics.some(([key])=>key===tabState.leaderMetric))tabState.leaderMetric=group.metrics[0][0];
  const metric=tabState.leaderMetric,source=tabState.leaderGroup==="batting"?(leaders.batting||[]):(leaders.pitching||[]),lowerIsBetter=metric==="ERA"||metric==="WHIP";
  const rows=source.filter(p=>Number.isFinite(Number(p[metric]))&&(tabState.leaderGroup==="batting"?num(p.AB)>0:num(p.IP)>0)).sort((x,y)=>lowerIsBetter?num(x[metric])-num(y[metric]):num(y[metric])-num(x[metric])).slice(0,10);
  const value=p=>metric==="AVG"?fmt(p[metric],3):metric==="ERA"||metric==="WHIP"||metric==="IP"?fmt(p[metric],2):esc(p[metric]??0);
  const leaderRows=rows.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td><b>'+value(p)+'</b></td></tr>').join("");
  body='<section class="panel"><p class="eyebrow">LIDERATOS OFICIALES · TEMPORADA '+esc(overview.season)+'</p><h2>Estadísticas de la liga U23</h2><div class="u23-leader-groups">'+Object.entries(groups).map(([key,item])=>'<button type="button" data-u23-leader-group="'+key+'" class="'+(tabState.leaderGroup===key?'is-active':'')+'">'+item.label+'</button>').join("")+'</div><div class="u23-leader-metrics">'+group.metrics.map(([key,label])=>'<button type="button" data-u23-leader-metric="'+key+'" class="'+(metric===key?'is-active':'')+'">'+label+'</button>').join("")+'</div><div class="leader-table-heading"><b>Top 10 · '+esc(group.metrics.find(([key])=>key===metric)?.[1]||metric)+'</b><span>'+rows.length+' jugador(es)</span></div>'+table(leaderRows,["#","Jugador","Equipo","Valor"])+'</section>';
 }else if(active==="history"){
  const seasons=(overview.history||[]).slice().sort((a,b)=>num(b.season)-num(a.season));
  const selected=seasons.find(item=>String(item.season)===String(tabState.historySeason))||seasons[0];
  if(selected){tabState.historySeason=selected.season;const results=selected.results||[],pageSize=50,pages=Math.max(1,Math.ceil(results.length/pageSize));tabState.historyPage=Math.max(0,Math.min(tabState.historyPage,pages-1));const start=tabState.historyPage*pageSize;
   const seasonChoices=seasons.map(item=>'<button type="button" class="player-link" data-u23-history-season="'+esc(item.season)+'"'+(item.season===selected.season?' aria-current="true"':"")+'>'+esc(item.season)+(item.championName?' · '+esc(item.championName):"")+'</button>').join(" ");
   const standingRows=(selected.standings||[]).map((r,i)=>'<tr'+(r.clubId===club.id?' class="academy-my-club"':"")+'><td>'+(i+1)+'</td><td>'+esc(r.clubName)+'</td><td>'+esc(r.GP)+'</td><td>'+esc(r.W)+'</td><td>'+esc(r.L)+'</td><td>'+esc(r.RS)+'</td><td>'+esc(r.RA)+'</td></tr>').join("");
   const batting=(selected.leaders?.batting||[]).slice(0,10).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td>'+fmt(p.AVG,3)+'</td><td>'+esc(p.HR||0)+'</td><td>'+esc(p.RBI||0)+'</td></tr>').join("");
   const pitching=(selected.leaders?.pitching||[]).slice(0,10).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td>'+fmt(p.ERA,2)+'</td><td>'+esc(p.K||0)+'</td><td>'+fmt(p.IP,1)+'</td></tr>').join("");
   const personal=(selected.playerStats||[]).filter(p=>p.clubId===club.id).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.position)+'</td><td>'+esc(p.stats.G||0)+'</td><td>'+esc(p.stats.H||0)+'</td><td>'+esc(p.stats.HR||0)+'</td><td>'+esc(p.stats.RBI||0)+'</td><td>'+esc(p.stats.SO_pitch||0)+'</td></tr>').join("");
   const historicalClubs=new Map(state.teams.map(team=>[team.id,team.name]));
   const resultRows=results.slice(start,start+pageSize).map(r=>'<tr><td>'+esc(r.date||"—")+'</td><td>'+esc(r.round||"—")+'</td><td>'+esc(r.game||"—")+'</td><td>'+esc(historicalClubs.get(r.awayId)||r.awayId)+'</td><td>'+esc(r.awayRuns)+'</td><td>'+esc(r.homeRuns)+'</td><td>'+esc(historicalClubs.get(r.homeId)||r.homeId)+'</td></tr>').join("");
   body='<section class="panel"><p class="eyebrow">ARCHIVO HISTÓRICO POMARES U23</p><h2>Historial de temporadas</h2><p class="muted">'+seasons.length+' temporadas archivadas · se conservan hasta 20 campañas completas o parciales.</p><div class="u23-section-tabs">'+seasonChoices+'</div><h3>Temporada '+esc(selected.season)+'</h3><p class="muted">'+(selected.completed?'Temporada finalizada':'Temporada incompleta archivada')+' · '+esc(selected.gamesPlayed||0)+' partidos guardados · '+(selected.championName?'Campeón: '+esc(selected.championName):'Sin campeón registrado')+'</p>'+table(standingRows,["#","Equipo","JJ","JG","JP","CA","CP"])+'</section><section class="panel"><h2>Líderes históricos de bateo</h2>'+table(batting,["Jugador","Equipo","AVG","HR","RBI"])+'<h2>Líderes históricos de pitcheo</h2>'+table(pitching,["Lanzador","Equipo","ERA","K","IP"])+'</section><section class="panel"><h2>Estadísticas de tu filial · '+esc(selected.season)+'</h2>'+table(personal,["Jugador","POS","JJ","H","HR","RBI","K"])+'</section><section class="panel"><h2>Resultados históricos · '+esc(selected.season)+'</h2><p class="muted">Mostrando partidos '+(results.length?start+1:0)+'–'+Math.min(start+pageSize,results.length)+' de '+results.length+'.</p>'+table(resultRows,["Fecha","Jornada","Juego","Visitante","C","C","Local"])+'<div class="u23-section-tabs"><button type="button" class="player-link" data-u23-history-page="-1"'+(tabState.historyPage===0?' disabled':"")+'">Anterior</button><span>Página '+(tabState.historyPage+1)+' de '+pages+'</span><button type="button" class="player-link" data-u23-history-page="1"'+(tabState.historyPage>=pages-1?' disabled':"")+'">Siguiente</button></div></section>';
  }else{body='<section class="panel"><h2>Historial de temporadas</h2><p class="muted">Todavía no hay temporadas U23 archivadas. La primera aparecerá al terminar una campaña o al iniciar una nueva.</p></section>';}
 }else{
  const reportHtml=reports.length?'<div class="academy-report-list">'+reports.map(r=>'<article><div><b>'+esc(r.playerName)+'</b><small>'+esc(r.age||"—")+' años · '+esc(r.position||"—")+' · OVR '+fmt(r.overall)+' · POT '+fmt(r.potential)+'</small></div><span class="academy-report-priority">'+(r.priority==="high"?"Prioridad alta":"Seguimiento")+'</span><p>'+esc(r.message)+'</p></article>').join("")+'</div>':'<p class="muted">El cuerpo técnico todavía no ha emitido recomendaciones.</p>';
  const history=academy.developmentHistory||[];
  body='<section class="panel"><p class="eyebrow">RECOMENDACIONES DEL CUERPO TÉCNICO</p><h2>Informes de academia</h2>'+reportHtml+'</section><section class="panel"><p class="eyebrow">EVOLUCIÓN ANUAL</p><h2>Historial de desarrollo</h2>'+(history.length?table(history.slice().reverse().map(h=>'<tr><td>'+esc(h.season)+'</td><td>'+esc(h.players)+'</td><td>'+fmt(h.averageGain)+'</td></tr>').join(""),["Temporada","Jugadores mejorados","Ganancia media OVR"]):'<p class="muted">El primer informe aparecerá al completar una temporada.</p>')+'</section>';
 }
 root.innerHTML=navHtml+(active==="roster"?summary:"")+body;
}
document.addEventListener("click",event=>{
 const trigger=event.target.closest('[data-view-target="equipo-u23"]');
 if(trigger){document.querySelectorAll(".app-view").forEach(item=>item.classList.toggle("active",item.dataset.view==="equipo-u23"));document.querySelectorAll(".app-nav [data-view-target],.app-mobile-nav [data-view-target]").forEach(item=>item.classList.toggle("active",item.dataset.viewTarget==="equipo-u23"));document.title="Equipo U23 · Pomares Manager";render();return;}
});
root.addEventListener("click",event=>{const leaderGroup=event.target.closest("[data-u23-leader-group]");if(leaderGroup){tabState.leaderGroup=leaderGroup.dataset.u23LeaderGroup;tabState.leaderMetric=leaderGroup.dataset.u23LeaderGroup==="batting"?"AVG":"W";render();return;}const leaderMetric=event.target.closest("[data-u23-leader-metric]");if(leaderMetric){tabState.leaderMetric=leaderMetric.dataset.u23LeaderMetric;render();return;}const player=event.target.closest("[data-u23-player]");if(player){playerProfile(player.dataset.u23Player);return;}const season=event.target.closest("[data-u23-history-season]");if(season){tabState.historySeason=season.dataset.u23HistorySeason;tabState.historyPage=0;render();return;}const page=event.target.closest("[data-u23-history-page]");if(page){tabState.historyPage+=Number(page.dataset.u23HistoryPage)||0;render();return;}const tab=event.target.closest("[data-u23-tab]");if(tab){tabState.value=tab.dataset.u23Tab;render();}});
window.addEventListener("pomares-state-rendered",render);
render();
})();