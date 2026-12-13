const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function stats(){
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync("js/stats.js","utf8"),context);
 return context.window.PM_STATS;
}
function team(id,name,players,wins=0,losses=0,runsFor=0,runsAgainst=0){
 return {id,name,players,wins,losses,runsFor,runsAgainst,playerStats:Object.fromEntries(players.map(p=>[p.id,{...p.stats}]))};
}
test("AVG y ERA usan denominadores correctos y protegen división por cero",()=>{
 const s=stats();
 assert.equal(s.battingAverage({H:30,AB:100}),.3);
 assert.equal(s.battingAverage({H:0,AB:0}),0);
 assert.equal(s.earnedRunAverage({ER:4,IPouts:18}),6);
 assert.equal(s.earnedRunAverage({ER:3,IPouts:0}),0);
 assert.equal(s.innings({IPouts:20}),"6.2");
});
test("estadísticas colectivas agregan defensa, récord, porcentaje y diferencial",()=>{
 const s=stats();
 const club=team("a","Boaco",[
  {id:"b1",role:"position",stats:{PA:20,AB:18,H:6,HR:1,"2B":2,"3B":0,SB:2,CS:1,R:3,RBI:4,SO:5,TB:11,E:1,PO:4,A:3}},
  {id:"p1",role:"pitcher",stats:{IPouts:27,ER:3,SO_pitch:8,PO:2,A:1,W:1}}
 ],3,1,20,12);
 const totals=s.teamTotals(club);
 assert.equal(totals.AVG,6/18);
 assert.equal(totals.PO,6);
 assert.equal(totals.A,4);
 assert.equal(totals.CS,1);
 assert.equal(totals.PCT,.75);
 assert.equal(totals.RS,20);
 assert.equal(totals.RA,12);
 assert.equal(totals.DIF,8);
 assert.equal(totals.ERA,3);
});
test("líderes de bateo y pitcheo filtran roles y aplican mínimo de elegibilidad",()=>{
 const s=stats();
 const clubs=[
  team("a","Boaco",[
   {id:"a1",name:"Bateador A",role:"position",stats:{PA:40,AB:18,H:9,HR:2,SO:4}},
   {id:"a2",name:"Bateador B",role:"position",stats:{PA:4,AB:4,H:4,HR:4}},
   {id:"ap",name:"Pitcher A",role:"pitcher",stats:{IPouts:30,ER:3,SO_pitch:10}}
  ],5,5),
  team("b","León",[
   {id:"b1",name:"Bateador C",role:"position",stats:{PA:40,AB:18,H:8,HR:3}},
   {id:"bp",name:"Pitcher B",role:"pitcher",stats:{IPouts:30,ER:6,SO_pitch:12}}
  ],5,5)
 ];
 assert.equal(s.leaderboard(clubs,"AVG")[0].id,"a1");
 assert.equal(s.leaderboard(clubs,"AVG").some(p=>p.id==="a2"),false);
 assert.equal(s.leaderboard(clubs,"ERA")[0].id,"ap");
 assert.equal(s.leaderboard(clubs,"SO_pitch")[0].id,"bp");
 assert.equal(s.leaderboard(clubs,"HR")[0].id,"a2");
});
test("líderes y récords identifican al jugador que acumuló estadísticas en varios clubes",()=>{
 const s=stats();
 const player={id:"traded",name:"Jugador Traspasado",role:"position",seasonTeamGames:{a:20,b:20}};
 const clubs=[
  {id:"a",name:"Boaco",players:[],wins:10,losses:10,playerStats:{traded:{G:20,PA:70,AB:60,H:20,HR:4}}},
  {id:"b",name:"León",players:[player],wins:10,losses:10,playerStats:{traded:{G:20,PA:70,AB:60,H:25,HR:6}}}
 ];
 const leader=s.leaderboard(clubs,"HR")[0];
 assert.equal(leader.id,"traded");
 assert.equal(leader.teamName,"Varios equipos");
 assert.deepEqual(leader.teamSplits.map(x=>x.teamName),["Boaco","León"]);
 const records=s.updateRecords({players:{},teams:{}},clubs,2027);
 assert.equal(records.players.HR.teamName,"Varios equipos");
 assert.equal(records.players.HR.teamSplits.length,2);
});
test("el libro conserva récords individuales y colectivos sin degradarlos",()=>{
 const s=stats(),clubs=[team("a","Boaco",[
  {id:"b1",name:"Jugador",role:"position",stats:{PA:40,AB:35,H:14,HR:5,SO:3,PO:4}}
 ],8,2,40,20)];
 let book=s.updateRecords({players:{},teams:{}},clubs,2027);
 assert.equal(book.players.HR.value,5);
 assert.equal(book.teams.PO.value,4);
 clubs[0].playerStats.b1.HR=3;
 book=s.updateRecords(book,clubs,2028);
 assert.equal(book.players.HR.value,5);
 assert.equal(book.players.HR.season,2027);
});
