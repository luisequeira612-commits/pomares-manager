const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const names=["Managua","León","Chinandega","Masaya","Granada","Rivas","Carazo","Boaco","Chontales","Matagalpa","Estelí","Nueva Segovia","Madriz","Jinotega","Río San Juan","Costa Caribe","Las Minas","Zelaya Central","Nueva Guinea","Chontales B"];
function engine(){
  const data={season:2027,teams:names.map((name,i)=>({id:"club-"+(i+1),name,strength:64+(i*7)%19}))};
  const context={PM_DATA:data,window:{},localStorage:{getItem(){return null},setItem(){}},console,Math};
  vm.runInNewContext(fs.readFileSync("js/engine.js","utf8"),context);
  return context.window.PM_ENGINE;
}

test("genera 19 jornadas de 10 partidos sin repetir rivales",()=>{
  const e=engine(),s=e.newState();
  assert.equal(s.schedule.length,19);
  assert.ok(s.schedule.every(round=>round.length===10));
  const pairs=new Set();
  for(const round of s.schedule)for(const g of round){
    assert.notEqual(g.home,g.away);
    const pair=[g.home,g.away].sort().join(":");
    assert.ok(!pairs.has(pair),"rivalidad repetida: "+pair);
    pairs.add(pair);
  }
  assert.equal(pairs.size,190);
});

test("cada club disputa exactamente un partido por jornada",()=>{
  const s=engine().newState();
  for(const round of s.schedule){
    const ids=round.flatMap(g=>[g.home,g.away]);
    assert.equal(new Set(ids).size,20);
  }
});

test("simula la temporada completa y registra 19 juegos por club",()=>{
  const e=engine(),s=e.newState();
  for(let i=0;i<19;i++){
    const result=e.simulateRound(s);
    assert.equal(result.length,10);
    assert.equal(s.round,i+1);
    for(const game of result){
      assert.ok(game.innings>=9);
      assert.notEqual(game.homeRuns,game.awayRuns);
      assert.equal(game.linescore.length,game.innings);
    }
  }
  assert.equal(e.simulateRound(s),null);
  for(const club of s.teams)assert.equal(club.wins+club.losses,19);
  assert.equal(s.teams.reduce((sum,t)=>sum+t.wins,0),190);
  assert.equal(s.teams.reduce((sum,t)=>sum+t.losses,0),190);
});
