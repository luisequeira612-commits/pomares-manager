/* Panel de consulta de academia y Pomares U23. No permite controlar equipos juveniles. */
(() => {
"use strict";
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=value=>Number.isFinite(Number(value))?Number(value).toFixed(1):"—";
const nav=$(".app-nav"),mobile=$(".app-mobile-nav"),views=$(".app-views");
if(!nav||!views||!window.PM_CURRENT_STATE||!window.PM_STAFF_ACADEMY||!window.PM_U23)return;
if(!nav.querySelector('[data-view-target="academia"]')){
 const button=document.createElement("button");button.type="button";button.dataset.viewTarget="academia";button.innerHTML='<span class="nav-symbol">♧</span>Academia y U23';nav.append(button);
}
if(mobile&&!mobile.querySelector('[data-view-target="academia"]')){
 const button=document.createElement("button");button.type="button";button.dataset.viewTarget="academia";button.innerHTML="<span>♧</span><small>Academia</small>";mobile.insertBefore(button,mobile.querySelector("[data-more-menu]")||null);
}
let view=$('[data-view="academia"]');
if(!view){view=document.createElement("section");view.className="app-view";view.dataset.view="academia";view.innerHTML='<div class="app-view-heading"><div><span class="app-kicker">DESARROLLO DE TALENTO</span><h1>Academia y Pomares U23</h1><p>Consulta el progreso de los prospectos y la competición juvenil administrada por el cuerpo técnico.</p></div></div><div id="academy-u23-content"></div>';views.append(view);}
const root=$("#academy-u23-content");
const currentTab={value:"prospects"};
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
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">PLANTILLA JUVENIL</p><h2>Prospectos de '+esc(club.name)+'</h2></div><span class="muted">'+roster.length+' jugadores</span></div><div class="scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>Edad</th><th>POS</th><th>OVR</th><th>POT</th><th>Enfoque</th><th>Evolución</th></tr></thead><tbody>'+roster.slice().sort((a,b)=>Number(b.potential)-Number(a.potential)).map(player=>{const history=player.development?.history||[],last=history.at(-1),gain=last?.gain;return '<tr><td><b>'+esc(player.name)+'</b>'+(player.isElite?'<small class="academy-elite">Talento excepcional</small>':"")+'</td><td>'+esc(player.age)+'</td><td>'+esc(player.position)+'</td><td>'+fmt(player.overall)+'</td><td>'+fmt(player.potential)+'</td><td>'+esc(player.development?.focus||"Por evaluar")+'</td><td>'+(last?(gain>0?"+":"")+fmt(gain):"Sin historial")+'</td></tr>';}).join("")+'</tbody></table></div></section>';
 }else if(active==="competition"){
  body='<section class="panel"><div class="section-heading"><div><p class="eyebrow">COMPETICIÓN JUVENIL</p><h2>Pomares U23 · Temporada '+esc(overview.season)+'</h2><p class="muted">'+esc(overview.round)+' de '+esc(overview.totalRounds)+' jornadas disputadas</p></div><span class="academy-u23-status">'+(overview.championName?"Campeón: "+esc(overview.championName):"Temporada en curso")+'</span></div><div class="scroll"><table class="league-table"><thead><tr><th>#</th><th>Club</th><th>JJ</th><th>JG</th><th>JP</th><th>CA</th><th>CP</th><th>Dif.</th></tr></thead><tbody>'+standings.map((row,index)=>'<tr'+(row.clubId===club.id?' class="academy-my-club"':"")+'><td>'+(index+1)+'</td><td><b>'+esc(row.clubName)+'</b></td><td>'+esc(row.GP)+'</td><td>'+esc(row.W)+'</td><td>'+esc(row.L)+'</td><td>'+esc(row.RS)+'</td><td>'+esc(row.RA)+'</td><td>'+esc((Number(row.RS)||0)-(Number(row.RA)||0))+'</td></tr>').join("")+'</tbody></table></div></section><div class="academy-u23-leaders"><section class="panel"><h3>Líderes de bateo</h3><div class="scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>Club</th><th>AVG</th><th>HR</th><th>RBI</th></tr></thead><tbody>'+leaders.batting.slice(0,10).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td>'+fmt(p.AVG)+'</td><td>'+esc(p.HR)+'</td><td>'+esc(p.RBI)+'</td></tr>').join("")+'</tbody></table></div></section><section class="panel"><h3>Líderes de pitcheo</h3><div class="scroll"><table class="league-table"><thead><tr><th>Jugador</th><th>Club</th><th>ERA</th><th>K</th><th>IP</th></tr></thead><tbody>'+leaders.pitching.slice(0,10).map(p=>'<tr><td>'+esc(p.playerName)+'</td><td>'+esc(p.clubName)+'</td><td>'+fmt(p.ERA)+'</td><td>'+esc(p.K)+'</td><td>'+fmt(p.IP)+'</td></tr>').join("")+'</tbody></table></div></section></div>';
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
root.addEventListener("click",event=>{const button=event.target.closest("[data-academy-tab]");if(!button)return;currentTab.value=button.dataset.academyTab;render();});
window.addEventListener("pomares-state-rendered",render);
render();
})();