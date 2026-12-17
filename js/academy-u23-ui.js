/* Panel de consulta de academia y Pomares U23. No permite controlar equipos juveniles. */
(() => {
"use strict";
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(value,digits=1)=>Number.isFinite(Number(value))?Number(value).toFixed(digits):"—";
const nav=$(".app-nav"),mobile=$(".app-mobile-nav"),views=$(".app-views");
if(!nav||!views||!window.PM_CURRENT_STATE||!window.PM_STAFF_ACADEMY||!window.PM_U23)return;
if(!nav.querySelector('[data-view-target="academia"]')){
 const button=document.createElement("button");button.type="button";button.dataset.viewTarget="academia";button.innerHTML='<span class="nav-symbol">♧</span>Academia y U23';nav.append(button);
}
// En móvil, la nueva pantalla se abre desde el menú lateral para conservar la barra inferior compacta.
let view=$('[data-view="academia"]');
if(!view){view=document.createElement("section");view.className="app-view";view.dataset.view="academia";view.innerHTML='<div class="app-view-heading"><div><span class="app-kicker">DESARROLLO DE TALENTO</span><h1>Academia y Pomares U23</h1><p>Consulta el progreso de los prospectos y la competición juvenil administrada por el cuerpo técnico.</p></div></div><div id="academy-u23-content"></div>';views.append(view);}
const root=$("#academy-u23-content");
const currentTab={value:"prospects"};
function showU23PlayerProfile(playerId){
 const state=window.PM_CURRENT_STATE,club=state?.teams?.find(team=>team.id===state.userTeamId),data=state?.staffSystem?.clubs?.[club?.id],player=data?.academy?.roster?.find(item=>item.id===playerId);
 if(!player||!club)return;
 const stats=player.stats||{},season=player.seasonStats||{},pitcher=player.role==="pitcher"||["SP","RP","CP"].includes(player.position);
 const n=value=>Number(value)||0,fmt=(value,d=0)=>n(value).toFixed(d),innings=s=>{const outs=n(s.IPouts);return Math.floor(outs/3)+"."+outs%3;};
 const avg=s=>n(s.AB)?(n(s.H)/n(s.AB)).toFixed(3):".000",era=s=>n(s.IPouts)?(n(s.ER)*27/n(s.IPouts)).toFixed(2):"0.00";
 const career=pitcher?[["JJ",stats.G],["JG-JP",n(stats.W)+"-"+n(stats.L)],["ERA",era(stats)],["IP",innings(stats)],["K",stats.SO_pitch],["SV",stats.SV],["ER",stats.ER],["BB",stats.BB_allowed],["H permitidos",stats.HA],["HR permitidos",stats.HR_allowed]]:[["JJ",stats.G],["H",stats.H],["AVG",avg(stats)],["HR",stats.HR],["RBI",stats.RBI],["CA",stats.R],["BR",stats.SB],["2B",stats["2B"]],["3B",stats["3B"]],["BB",stats.BB],["K",stats.SO]];
 const current=pitcher?[["JJ",season.G],["JG-JP",n(season.W)+"-"+n(season.L)],["ERA",era(season)],["IP",innings(season)],["K",season.SO_pitch],["SV",season.SV]]:[["JJ",season.G],["H",season.H],["AVG",avg(season)],["HR",season.HR],["RBI",season.RBI],["CA",season.R],["BR",season.SB]];
 const labels=pitcher?{velocity:"Velocidad",control:"Control",movement:"Movimiento",stamina:"Resistencia"}:{contact:"Contacto",power:"Poder",speed:"Velocidad",defense:"Defensa"};
 const line=items=>'<div class="profile-grid">'+items.map(([label,value])=>'<div><b>'+esc(value??0)+'</b><small>'+esc(label)+'</small></div>').join("")+'</div>';
 const attrs=Object.entries(player.attributes||{}).map(([key,value])=>[labels[key]||key,fmt(value)+"/100"]);
 const history=(player.development?.history||[]).slice().reverse();
 const historyRows=history.length?'<div class="scroll"><table class="league-table"><thead><tr><th>Temporada</th><th>Edad</th><th>Enfoque</th><th>OVR</th><th>Mejora</th></tr></thead><tbody>'+history.map(item=>'<tr><td>'+esc(item.season)+'</td><td>'+esc(item.age)+'</td><td>'+esc(labels[item.focus]||item.focus||"—")+'</td><td>'+fmt(item.overallAfter,1)+'</td><td>+'+fmt(item.gain,1)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">Todavía no hay historial de desarrollo.</p>';
 const root=document.getElementById("profile-content");if(!root)return;
 root.innerHTML='<p class="eyebrow">JUGADOR U23 · '+esc(club.name)+'</p><h2>'+esc(player.name)+'</h2><p class="muted">'+esc(player.position||"—")+' · '+esc(player.age)+' años · OVR '+fmt(player.overall,1)+'/100 · POT '+fmt(player.potential,1)+'/100</p><h3>Habilidades (0–100)</h3>'+line(attrs)+'<h3>Estadísticas de la temporada U23</h3>'+line(current)+'<h3>Estadísticas acumuladas U23</h3>'+line(career)+'<h3>Desarrollo y evolución</h3><p class="muted">Enfoque actual: '+esc(labels[player.development?.focus]||player.development?.focus||"Por evaluar")+'</p>'+historyRows;
 const dialog=document.getElementById("player-profile");if(dialog?.showModal&&!dialog.open)dialog.showModal();else if(dialog&&!dialog.open)dialog.setAttribute("open","");
}
function render(){
 const state=window.PM_CURRENT_STATE;if(!state?.staffSystem||!root)return;
 const club=state.teams.find(team=>team.id===state.userTeamId);if(!club)return;
 const data=state.staffSystem.clubs?.[club.id];if(!data)return;
 const academy=data.academy,roster=academy.roster||[],overview=window.PM_U23.competitionOverview(state);
 const standings=overview.standings||[],myStanding=standings.find(row=>row.clubId===club.id);
 const reports=window.PM_STAFF_ACADEMY.recommendations(state,club.id);
 const leaders=overview.leaders||{batting:[],pitching:[]};
 const tabs=[["prospects","Prospectos"],["competition","Pomares U23"],["reports","Informes"]];
 const active=currentTab.value;
 const header='<div class="academy-u23-tabs" role="tablist">'+tabs.map(([id,label])=>'<button type="button" role="tab" aria-selected="'+(active===id)+'" data-academy-tab="'+id+'" class="'+(active===id?"is-active":"")+'">'+label+'</button>').join("")+'</div>';
 const summary='<div class="academy-u23-summary"><article><b>'+roster.length+'</b><small>Prospectos elegibles</small></article><article><b>'+((academy.annualIntakes||[]).at(-1)?.signedCount||0)+'</b><small>Firmados última camada</small></article><article><b>'+overview.round+'/'+overview.totalRounds+'</b><small>Jornadas U23</small></article><article><b>'+(myStanding?myStanding.W+"–"+myStanding.L:"—")+'</b><small>Récord U23</small></article></div>';
 let body="";
 if(active==="prospects"){
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">PLANTILLA JUVENIL</p><h2>Prospectos de '+esc(club.name)+'</h2></div><span class="muted">'+roster.length+' jugadores</span></div><div class="scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>Edad</th><th>POS</th><th>OVR</th><th>POT</th><th>Enfoque</th><th>Evolución</th></tr></thead><tbody>'+roster.slice().sort((a,b)=>Number(b.potential)-Number(a.potential)).map(player=>{const history=player.development?.history||[],last=history.at(-1),gain=last?.gain;return '<tr><td><button type="button" class="player-link" data-u23-player="'+esc(player.id)+'">'+esc(player.name)+'</button>'+(player.isElite?'<small class="academy-elite">Talento excepcional</small>':"")+'</td><td>'+esc(player.age)+'</td><td>'+esc(player.position)+'</td><td>'+fmt(player.overall)+'</td><td>'+fmt(player.potential)+'</td><td>'+esc(player.development?.focus||"Por evaluar")+'</td><td>'+(last?(gain>0?"+":"")+fmt(gain):"Sin historial")+'</td></tr>';}).join("")+'</tbody></table></div></section>';
 }else if(active==="competition"){
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">COMPETICIÓN JUVENIL</p><h2>Pomares U23 · Temporada '+esc(overview.season)+'</h2><p class="muted">'+esc(overview.round)+' de '+esc(overview.totalRounds)+' jornadas disputadas</p></div><span class="academy-u23-status">'+(overview.championName?"Campeón: "+esc(overview.championName):"Temporada en curso")+'</span></div><div class="scroll"><table class="league-table"><thead><tr><th>#</th><th>Club</th><th>JJ</th><th>JG</th><th>JP</th><th>CA</th><th>CP</th><th>Dif.</th></tr></thead><tbody>'+standings.map((row,index)=>'<tr'+(row.clubId===club.id?' class="academy-my-club"':"")+'><td>'+(index+1)+'</td><td><b>'+esc(row.clubName)+'</b></td><td>'+esc(row.GP)+'</td><td>'+esc(row.W)+'</td><td>'+esc(row.L)+'</td><td>'+esc(row.RS)+'</td><td>'+esc(row.RA)+'</td><td>'+esc((Number(row.RS)||0)-(Number(row.RA)||0))+'</td></tr>').join("")+'</tbody></table></div></section><div class="academy-u23-leaders"><section class="panel"><h3>Líderes de bateo</h3><div class="scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>Club</th><th>AVG</th><th>HR</th><th>RBI</th></tr></thead><tbody>'+leaders.batting.slice(0,10).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td>'+fmt(p.AVG,3)+'</td><td>'+esc(p.HR)+'</td><td>'+esc(p.RBI)+'</td></tr>').join("")+'</tbody></table></div></section><section class="panel"><h3>Líderes de pitcheo</h3><div class="scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>Club</th><th>ERA</th><th>K</th><th>IP</th></tr></thead><tbody>'+leaders.pitching.slice(0,10).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td>'+fmt(p.ERA,2)+'</td><td>'+esc(p.K)+'</td><td>'+fmt(p.IP)+'</td></tr>').join("")+'</tbody></table></div></section></div>';
 }else{
  body='<section class="panel"><p class="eyebrow">RECOMENDACIONES DEL CUERPO TÉCNICO</p><h2>Informes de academia</h2>'+(reports.length?'<div class="academy-report-list">'+reports.map(report=>'<article><div><b>'+esc(report.playerName)+'</b><small>'+esc(report.age||"—")+' años · '+esc(report.position||"—")+' · OVR '+fmt(report.overall)+' · POT '+fmt(report.potential)+'</small></div><span class="academy-report-priority">'+(report.priority==="high"?"Prioridad alta":"Seguimiento")+'</span><p>'+esc(report.message)+'</p></article>').join("")+'</div>':'<p class="muted">El cuerpo técnico todavía no ha emitido recomendaciones para el primer equipo.</p>')+'</section><section class="panel"><p class="eyebrow">EVOLUCIÓN ANUAL</p><h2>Historial de desarrollo</h2>'+(academy.developmentHistory?.length?'<div class="scroll"><table class="league-table"><thead><tr><th>Temporada</th><th>Jugadores mejorados</th><th>Ganancia media OVR</th></tr></thead><tbody>'+academy.developmentHistory.slice().reverse().map(item=>'<tr><td>'+esc(item.season)+'</td><td>'+esc(item.players)+'</td><td>'+fmt(item.averageGain)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">El primer informe aparecerá al completar una temporada.</p>')+'</section>';
 }
 root.innerHTML=header+summary+body;
}
document.addEventListener("click",event=>{
 const button=event.target.closest('[data-view-target="academia"]');if(!button)return;
 document.querySelectorAll(".app-view").forEach(item=>item.classList.toggle("active",item.dataset.view==="academia"));
 document.querySelectorAll(".app-nav [data-view-target],.app-mobile-nav [data-view-target]").forEach(item=>item.classList.toggle("active",item.dataset.viewTarget==="academia"));
 document.title="Academia y Pomares U23 · Pomares Manager";
 render();
});
root.addEventListener("click",event=>{const player=event.target.closest("[data-u23-player]");if(player){showU23PlayerProfile(player.dataset.u23Player);return;}const button=event.target.closest("[data-academy-tab]");if(!button)return;currentTab.value=button.dataset.academyTab;render();});
window.addEventListener("pomares-state-rendered",render);
render();
})();