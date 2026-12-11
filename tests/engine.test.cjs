const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
function engine(){
  const context={PM_DATA:null,window:{},localStorage:{getItem(){return null},setItem(){}},console,Math};
  vm.runInNewContext(fs.readFileSync("js/data.js","utf8"),context);
  context.PM_DATA=context.window.PM_DATA;
  vm.runInNewContext(fs.readFileSync("js/engine.js","utf8"),context);
  return context.window.PM_ENGINE;
}
test("define 20 franquicias y dos grupos de diez",()=>{
  const s=engine().newState();
  assert.equal(s.teams.length,20);
  assert.equal(s.teams.filter(t=>t.group==="A").length,10);
  assert.equal(s.teams.filter(t=>t.group==="B").length,10);
});
test("separates las seis franquicias indicadas por el usuario",()=>{
  const s=engine().newState(),group=id=>s.teams.find(t=>t.id==="club-"+id).group;
  for(const [a,b] of [["boer","dantos"],["caribe-sur","caribe-norte"],["las-minas","zelaya-central"]])assert.notEqual(group(a),group(b));
  assert.equal(group("boer"),"A");assert.equal(group("caribe-sur"),"A");assert.equal(group("las-minas"),"A");
  assert.equal(group("dantos"),"B");assert.equal(group("caribe-norte"),"B");assert.equal(group("zelaya-central"),"B");
});
test("genera 76 fechas de diez juegos: 19 series de cuatro",()=>{
  const s=engine().newState();
  assert.equal(s.schedule.length,76);
  assert.ok(s.schedule.every(date=>date.length===10));
  for(let i=0;i<76;i+=4){
    const series=s.schedule.slice(i,i+4);
    assert.ok(series.every(date=>date[0].series===i/4+1));
    for(let j=1;j<4;j++)assert.equal(series[j].map(g=>g.home+">"+g.away).join("|"),series[0].map(g=>g.home+">"+g.away).join("|"));
  }
});
test("cada equipo juega un partido por fecha y 4 contra cada rival",()=>{
  const s=engine().newState(),counts=new Map();
  for(const date of s.schedule){
    const ids=date.flatMap(g=>[g.home,g.away]);assert.equal(new Set(ids).size,20);
    for(const g of date){const key=[g.home,g.away].sort().join(":");counts.set(key,(counts.get(key)||0)+1);}
  }
  assert.equal(counts.size,190);assert.ok([...counts.values()].every(n=>n===4));
});
test("cada serie alterna localía y visitante dos juegos por equipo",()=>{
  const s=engine().newState();
  for(let i=0;i<76;i+=4)for(const game of s.schedule.slice(i,i+4)){
    for(const g of game){const homeCount=s.schedule.slice(i,i+4).filter(d=>d.some(x=>x.home===g.home&&x.away===g.away)).length;assert.equal(homeCount,4);}
  }
  for(let i=0;i<76;i+=4)for(let g=0;g<10;g++){
    const series=s.schedule.slice(i,i+4).map(d=>d[g]);assert.equal(series.filter(x=>x.home===series[0].home).length,2);
  }
});
test("simula 76 partidos por club y equilibra victorias y derrotas",()=>{
  const e=engine(),s=e.newState();
  for(let i=0;i<76;i++){const result=e.simulateRound(s);assert.equal(result.length,10);assert.equal(s.round,i+1);for(const game of result){assert.ok(game.innings>=9);assert.notEqual(game.homeRuns,game.awayRuns);}}
  assert.equal(e.simulateRound(s),null);
  for(const club of s.teams)assert.equal(club.wins+club.losses,76);
  assert.equal(s.teams.reduce((n,t)=>n+t.wins,0),760);assert.equal(s.teams.reduce((n,t)=>n+t.losses,0),760);
});
test("el marcador coincide con las carreras y la clasificación conserva balance",()=>{
  const e=engine(),s=e.newState();for(let i=0;i<76;i++)e.simulateRound(s);
  for(const game of Object.values(s.played).flat()){
    assert.equal(game.linescore.reduce((n,r)=>n+r.away,0),game.awayRuns);
    assert.equal(game.linescore.reduce((n,r)=>n+r.home,0),game.homeRuns);
  }
  assert.equal(s.teams.reduce((n,t)=>n+t.runsFor,0),s.teams.reduce((n,t)=>n+t.runsAgainst,0));
  assert.equal(e.standings(s).length,20);assert.equal(e.standings(s,"A").length,10);assert.equal(e.standings(s,"B").length,10);
});
