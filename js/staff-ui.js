/* Gestión visible del cuerpo técnico y delegación. Los salarios son datos contractuales; esta fase no altera finanzas. */
(() => {
"use strict";
const $=s=>document.querySelector(s),esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const FIRST=[["fieldManager","Mánager de campo"],["pitchingCoach","Entrenador de pitcheo"],["developmentDirector","Director de desarrollo"],["sportingDirector","Director deportivo"]];
const U23=[["u23Manager","Mánager U23"],["u23PitchingCoach","Entrenador de pitcheo U23"],["u23HittingCoach","Entrenador de bateo U23"],["u23DefenseCoach","Entrenador defensivo U23"],["academyDirector","Director de academia"]];
const TASKS={firstTeam:[["lineup","Alineación y descansos"],["bullpen","Bullpen y rotación"],["training","Entrenamiento individual"],["scouting","Scouting"],["contracts","Negociación de contratos"],["renewals","Renovaciones"],["sales","Ventas y traspasos"],["signings","Fichajes"]],u23:[["lineup","Alineación U23"],["bullpen","Pitcheo U23"],["training","Desarrollo U23"],["recruitment","Reclutamiento"],["development","Planes de desarrollo"]]};
let candidates=[];
function state(){return window.PM_CURRENT_STATE}
function club(){const s=state();return s?.teams?.find(t=>t.id===s.userTeamId)||null}
function staff(){const c=club();return c?window.PM_STAFF_ACADEMY?.staffFor(state(),c.id):null}
function skillLabel(key){return ({leadership:"Liderazgo",negotiation:"Negociación",talentEvaluation:"Evaluación de talento",playerDevelopment:"Desarrollo de jugadores",offensiveStrategy:"Estrategia ofensiva",bullpenManagement:"Manejo del bullpen",defensiveCoaching:"Entrenamiento defensivo",recruitment:"Reclutamiento"})[key]||key}
function render(){
 const root=$("#staff-management-content"),c=club(),api=window.PM_STAFF_ACADEMY,s=staff();if(!root)return;
 if(!c||!s){root.innerHTML='<p class="muted">Inicia una carrera y selecciona tu franquicia para consultar el cuerpo técnico.</p>';return;}
 const groups=[["firstTeam","Primer equipo",FIRST],["u23","Pomares U23",U23]];
 const cards=groups.map(([scope,title,roles])=>'<section class="panel staff-group"><div class="section-heading"><div><p class="eyebrow">CUERPO TÉCNICO</p><h2>'+title+'</h2></div><span class="staff-count">'+roles.length+' cargos</span></div><div class="staff-grid">'+roles.map(([role,label])=>{
  const person=s.employees.find(p=>p.role===role);
  return '<article class="staff-card"><div class="staff-card-top"><div><small>'+esc(label)+'</small><h3>'+esc(person?.name||"Vacante")+'</h3></div><span class="staff-rating">REP '+(person?.reputation??"—")+'</span></div>'+(person?'<p class="muted">'+person.age+' años · '+person.experience+' años de experiencia · '+esc(person.philosophy)+'</p><div class="staff-skills">'+Object.entries(person.skills||{}).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([key,value])=>'<span>'+esc(skillLabel(key))+' <b>'+value+'</b></span>').join("")+'</div><div class="staff-contract">Salario anual registrado: '+Number(person.annualSalary||0).toLocaleString("es-NI")+' · Contrato: '+person.contractYears+' año(s)</div><div class="staff-actions"><button type="button" data-profile="'+esc(person.id)+'">Ver perfil</button><button type="button" class="secondary" data-candidate="'+scope+':'+role+'">Buscar sustituto</button><button type="button" class="danger" data-dismiss="'+esc(person.id)+'">Despedir</button></div>':'<p class="muted">Cargo vacante.</p><button type="button" data-candidate="'+scope+':'+role+'">Buscar candidato</button>')+'</article>';
 }).join("")+'</div></section>').join("");
 const delegation=groups.map(([scope,title,roles])=>'<section class="panel"><p class="eyebrow">AUTONOMÍA DEL STAFF</p><h2>'+title+'</h2><div class="staff-delegation-grid">'+TASKS[scope].map(([task,label])=>{
  const assigned=s.delegation?.[scope]?.[task]||"",available=s.employees.filter(p=>p.id&&((scope==="u23"?(p.role.startsWith("u23")||p.role==="academyDirector"):!p.role.startsWith("u23"))));
  return '<label>'+esc(label)+'<select data-delegate-scope="'+scope+'" data-delegate-task="'+task+'"><option value="">Mantener control manual</option>'+available.map(p=>'<option value="'+esc(p.id)+'" '+(assigned===p.id?"selected":"")+'>'+esc(p.name)+' · '+esc(p.roleLabel)+'</option>').join("")+'</select></label>';
 }).join("")+'</div></section>').join("");
 const candidateMarkup=candidates.length?'<section class="panel"><div class="section-heading"><h2>Candidatos disponibles</h2><button type="button" class="secondary" data-clear-candidates>Ocultar</button></div><div class="staff-grid">'+candidates.map(item=>'<article class="staff-card"><small>'+esc(item.roleLabel)+'</small><h3>'+esc(item.name)+'</h3><p>'+item.age+' años · Reputación '+item.reputation+'</p><div class="staff-skills">'+Object.entries(item.skills).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([key,value])=>'<span>'+esc(skillLabel(key))+' <b>'+value+'</b></span>').join("")+'</div><button type="button" data-hire="'+esc(item.id)+'">Contratar para el cargo</button></article>').join("")+'</div></section>':'';
 root.innerHTML='<div class="staff-intro"><div><p class="eyebrow">DIRECCIÓN DEL CLUB</p><h2>'+esc(c.name)+'</h2><p>Gestiona los profesionales del primer equipo y el equipo U23. La delegación es opcional y cada responsabilidad puede permanecer bajo tu control.</p></div><button type="button" class="primary" data-delegate-all>Delegar responsabilidades</button></div>'+cards+delegation+candidateMarkup+'<p class="staff-note">Los salarios y contratos se muestran como información del empleado. Esta primera fase no los descuenta del presupuesto ni modifica la economía del club.</p>';
}
function makeCandidate(scope,role){
 const s=state(),c=club(),api=window.PM_STAFF_ACADEMY;if(!s||!c||!api)return;
 const generated=api.createStaff({...c,id:c.id+"-candidate-"+role+"-"+(s.season)+"-"+candidates.length},s.season);
 const person=generated.employees.find(p=>p.role===role);if(!person)return;
 person.id="candidate-"+candidates.length+"-"+person.id;candidates.push(person);render();
}
function hire(id){
 const c=club(),s=staff();const candidate=candidates.find(p=>p.id===id);if(!candidate||!s)return;
 const old=s.employees.find(p=>p.role===candidate.role);if(old){s.employees=s.employees.filter(p=>p.id!==old.id);for(const scope of ["firstTeam","u23"])for(const key of Object.keys(s.delegation[scope]||{}))if(s.delegation[scope][key]===old.id)s.delegation[scope][key]=null;}
 const person={...candidate,id:"staff-"+c.id+"-"+candidate.role+"-"+s.employees.length+"-"+state().season};delete person.candidate;
 s.employees.push(person);if(s.assignments?.firstTeam&&Object.hasOwn(s.assignments.firstTeam,person.role))s.assignments.firstTeam[person.role]=person.id;if(s.assignments?.u23&&Object.hasOwn(s.assignments.u23,person.role))s.assignments.u23[person.role]=person.id;
 candidates=candidates.filter(p=>p.id!==id);window.PM_ENGINE.save(state());render();
}
function dismiss(id){
 const s=staff();if(!s)return;const person=s.employees.find(p=>p.id===id);if(!person)return;
 s.employees=s.employees.filter(p=>p.id!==id);
 for(const scope of ["firstTeam","u23"])for(const key of Object.keys(s.delegation[scope]||{}))if(s.delegation[scope][key]===id)s.delegation[scope][key]=null;
 for(const scope of ["firstTeam","u23"])if(s.assignments?.[scope]?.[person.role]===id)s.assignments[scope][person.role]=null;
 window.PM_ENGINE.save(state());render();
}
function profile(id){
 const person=staff()?.employees.find(p=>p.id===id);if(!person)return;
 const dialog=$("#staff-profile"),body=$("#staff-profile-content");body.innerHTML='<p class="eyebrow">'+esc(person.roleLabel)+'</p><h2>'+esc(person.name)+'</h2><p>'+person.age+' años · '+person.experience+' años de experiencia · Reputación '+person.reputation+'</p><p>Filosofía: '+esc(person.philosophy)+'</p><h3>Habilidades</h3><div class="staff-profile-skills">'+Object.entries(person.skills||{}).map(([key,value])=>'<div><span>'+esc(skillLabel(key))+'</span><b>'+value+'/100</b><i><span style="width:'+Math.max(0,Math.min(100,Number(value)||0))+'%"></span></i></div>').join("")+'</div><h3>Contrato</h3><p>Salario anual: '+Number(person.annualSalary||0).toLocaleString("es-NI")+' · Duración: '+person.contractYears+' año(s) · Incorporación: '+person.appointedSeason+'</p><h3>Trayectoria</h3><p>'+person.experience+' años de experiencia · '+Number(person.career?.decisions||0)+' decisiones registradas · '+Number(person.career?.successfulDecisions||0)+' decisiones exitosas.</p>';
 if(dialog?.showModal)dialog.showModal();else dialog?.setAttribute("open","");
}
document.addEventListener("click",event=>{
 const b=event.target.closest("[data-view-target='empleados']");if(b){render();return;}
 const p=event.target.closest("[data-profile]");if(p){profile(p.dataset.profile);return;}
 const candidate=event.target.closest("[data-candidate]");if(candidate){const [scope,role]=candidate.dataset.candidate.split(":");makeCandidate(scope,role);return;}
 const hireButton=event.target.closest("[data-hire]");if(hireButton){hire(hireButton.dataset.hire);return;}
 const fire=event.target.closest("[data-dismiss]");if(fire){if(confirm("¿Despedir a este empleado? Las responsabilidades delegadas volverán al control manual."))dismiss(fire.dataset.dismiss);return;}
 if(event.target.closest("[data-clear-candidates]")){candidates=[];render();return;}
 if(event.target.closest("[data-delegate-all]")){document.querySelectorAll("#staff-management-content select[data-delegate-scope]").forEach(select=>{const options=[...select.options].filter(option=>option.value);if(options.length)select.value=options[0].value;select.dispatchEvent(new Event("change",{bubbles:true}));});}
});
document.addEventListener("change",event=>{
 const select=event.target.closest("select[data-delegate-scope]");if(!select)return;
 try{window.PM_STAFF_ACADEMY.setDelegation(state(),club().id,select.dataset.delegateScope,select.dataset.delegateTask,select.value||null);window.PM_ENGINE.save(state());render();}catch(error){alert(error.message);render();}
});
const close=$("#staff-profile-close");close?.addEventListener("click",()=>$("#staff-profile")?.close());
function install(){
 const nav=$(".app-nav"),views=$(".app-views");if(!nav||!views||$("#staff-management-view"))return false;
 const button=document.createElement("button");button.type="button";button.dataset.viewTarget="empleados";button.innerHTML='<span class="nav-symbol">♟</span>Empleados';nav.insertBefore(button,nav.querySelector('[data-view-target="finanzas"]'));
 const view=document.createElement("section");view.className="app-view";view.dataset.view="empleados";view.id="staff-management-view";view.innerHTML='<div class="app-view-heading"><div><span class="app-kicker">RECURSOS HUMANOS</span><h1>Empleados</h1><p>Tu cuerpo técnico, sus especialidades y las responsabilidades que decides delegar.</p></div></div><div id="staff-management-content"></div>';views.append(view);
 const mobile=document.querySelector(".app-mobile-nav");if(mobile){const more=mobile.querySelector("[data-more-menu]");const item=document.createElement("button");item.type="button";item.dataset.viewTarget="empleados";item.innerHTML="<span>♟</span><small>Staff</small>";mobile.insertBefore(item,more);}
 return true;
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{install();render();});else{install();render();}
window.PM_STAFF_UI={render};
})();