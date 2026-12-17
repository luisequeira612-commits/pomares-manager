const test=require("node:test");
const assert=require("node:assert/strict");
const inbox=require("../js/inbox.js");
function state(){return {news:[],newsArchive:[],inbox:[]};}
test("migrates saves without inbox and keeps message identity",()=>{
 const s={news:[]};assert.deepEqual(inbox.ensure(s),[]);assert.equal(s.inboxSequence,0);
 s.inbox.push({id:"mail-1",subject:"Test",body:"Body"});
 assert.equal(inbox.ensure(s).length,1);assert.equal(inbox.ensure(s)[0].id,"mail-1");
});
test("imports only relevant news and never duplicates source events",()=>{
 const s=state();s.news=[
  {id:"n1",category:"injuries",message:"Jugador lesionado",season:2027,round:2},
  {id:"n2",category:"league",type:"u23-result",message:"Pomares U23 · jornada doble",season:2027,round:3},
  {id:"n3",category:"club",message:"Cambio de orden al bate",season:2027,round:4}
 ];
 assert.equal(inbox.syncNews(s),2);assert.equal(inbox.syncNews(s),0);
 assert.deepEqual(s.inbox.map(x=>x.category).sort(),["injuries","u23"]);
 assert.equal(s.inbox.find(x=>x.sourceId==="n2").subject,"Resultados Pomares U23");
});
test("read and archive states are independent and survive normalization",()=>{
 const s=state();s.news=[{id:"n1",category:"transfers",message:"Nuevo fichaje"}];inbox.syncNews(s);
 const id=s.inbox[0].id;assert.equal(inbox.setRead(s,id,true),true);assert.ok(inbox.find(s,id).readAt);
 assert.equal(inbox.setArchived(s,id,true),true);assert.ok(inbox.find(s,id).archivedAt);
 inbox.ensure(s);assert.ok(inbox.find(s,id).readAt);assert.ok(inbox.find(s,id).archivedAt);
 assert.equal(inbox.setArchived(s,id,false),true);assert.equal(inbox.find(s,id).archivedAt,null);
});
test("permanent deletion does not alter original news and pending decisions are protected",()=>{
 const s=state();s.news=[{id:"n1",category:"management",message:"Manager report"}];inbox.syncNews(s);
 const id=s.inbox[0].id;assert.equal(inbox.remove(s,id),true);assert.equal(s.inbox.length,0);assert.equal(s.news.length,1);assert.equal(inbox.syncNews(s),0);assert.equal(s.inbox.length,0,"el mensaje eliminado no debe reaparecer en el siguiente render");
 s.inbox.push({id:"pending",decisionPending:true,readAt:"2027-01-01T00:00:00.000Z"});
 assert.equal(inbox.remove(s,"pending"),false);assert.equal(inbox.removeRead(s),0);assert.equal(s.inbox.length,1);
});
test("bulk deletion removes read messages but retains unread and pending messages",()=>{
 const s=state();s.inbox=[{id:"read",readAt:"x"},{id:"unread",readAt:null},{id:"pending",readAt:"x",decisionPending:true}];
 assert.equal(inbox.removeRead(s),1);assert.deepEqual(s.inbox.map(x=>x.id),["unread","pending"]);
 assert.equal(inbox.removeMany(s,["unread","pending"]),1);assert.deepEqual(s.inbox.map(x=>x.id),["pending"]);
});
