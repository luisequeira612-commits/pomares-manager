const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function setup(){
 const context={window:{},PM_DATA:null,localStorage:{getItem(){return null;},setItem(){}},console,Math,document:{readyState:"loading",addEventListener(){},querySelector(){return null;}}};
 for(const file of ["js/data.js","js/facilities-config.js","js/rosters.js","js/stats.js","js/engine/finance-core.js","js/engine.js","js/staff-academy.js"]){
  vm.runInNewContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  if(file==="js/data.js")context.PM_DATA=context.window.PM_DATA;
  if(file==="js/rosters.js")context.PM_ROSTERS=context.window.PM_ROSTERS;
  if(file==="js/stats.js")context.PM_STATS=context.window.PM_STATS;
 }
 vm.runInNewContext(fs.readFileSync("js/staff-delegation.js","utf8"),context,{filename:"js/staff-delegation.js"});
 return {engine:context.window.PM_ENGINE,delegation:context.window.PM_STAFF_DELEGATION,state:context.window.PM_ENGINE.newState()};
}
test("el mánager delegado prepara una alineación válida y el entrenador organiza rotación y bullpen",()=>{
 const {delegation,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const manager=staff.employees.find(person=>person.role==="fieldManager"),coach=staff.employees.find(person=>person.role==="pitchingCoach");
 staff.delegation.firstTeam.lineup=manager.id;staff.delegation.firstTeam.bullpen=coach.id;
 delegation.applyDelegations(state);
 assert.equal(club.lineup.length,9);
 assert.equal(new Set(club.lineup).size,9,"no debe repetir bateadores");
 assert.ok(club.lineup.every(id=>club.players.some(player=>player.id===id&&player.role==="position"&&!(player.injury?.gamesRemaining>0))));
 assert.equal(club.rotation.length,5);
 assert.ok(club.rotation.every(id=>club.players.some(player=>player.id===id&&player.position==="SP")));
 assert.ok(club.bullpen.every(id=>club.players.some(player=>player.id===id&&player.role==="pitcher"&&player.position!=="SP")));
});
test("las responsabilidades no delegadas conservan la alineación y el pitcheo manuales",()=>{
 const {delegation,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId);
 club.lineup=club.players.filter(player=>player.role==="position").slice(0,9).map(player=>player.id);
 club.rotation=club.players.filter(player=>player.position==="SP").slice(0,5).map(player=>player.id).reverse();
 club.bullpen=club.players.filter(player=>player.role==="pitcher"&&player.position!=="SP").map(player=>player.id).reverse();
 const before={lineup:club.lineup.slice(),rotation:club.rotation.slice(),bullpen:club.bullpen.slice()};
 delegation.applyDelegations(state);
 assert.deepEqual(club.lineup,before.lineup);
 assert.deepEqual(club.rotation,before.rotation);
 assert.deepEqual(club.bullpen,before.bullpen);
});
test("la calidad del staff influye en la selección del pitcheo y se respetan los lesionados",()=>{
 const {delegation,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const coach=staff.employees.find(person=>person.role==="pitchingCoach");staff.delegation.firstTeam.bullpen=coach.id;
 const injured=club.players.find(player=>player.position==="SP");injured.injury={gamesRemaining:2};
 delegation.applyDelegations(state);
 assert.ok(!club.rotation.includes(injured.id),"un abridor lesionado no puede ser seleccionado");
 assert.ok(club.rotation.length<=5);
});

test("el director de desarrollo asigna el atributo de entrenamiento y registra sus decisiones",()=>{
 const {delegation,state}=setup(),club=state.teams.find(team=>team.id===state.userTeamId),staff=state.staffSystem.clubs[club.id].staff;
 const director=staff.employees.find(person=>person.role==="developmentDirector");director.skills.playerDevelopment=100;
 const player=club.players.find(item=>item.role==="position");player.overall=50;player.potential=90;player.attributes={contact:45,power:52,speed:60,defense:48};
 const decisions=delegation.applyTrainingPlan(club,director,state.season+1,state);
 assert.equal(decisions.find(item=>item.playerId===player.id).focus,"contact");
 assert.equal(player.developmentFocus,"contact");
 assert.equal(staff.history.at(-1).type,"training-plan");
 assert.ok(director.career.decisions>=1);
 assert.ok(director.career.successfulDecisions>=1);
});
