const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
function attendance(){
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context);
 return context.window.PM_ATTENDANCE;
}
test("factores de asistencia conservan límites y valores de referencia",()=>{
 const api=attendance();
 assert.equal(api.capacityDemandFactor(50000,25000,.3),Math.pow(2,.3));
 assert.equal(api.capacityDemandFactor(10000,25000,.3),1);
 assert.equal(api.capacityDemandFactor(1000000,1,.5),1.45);
 assert.equal(api.ticketDemandFactor(100),1.15);
 assert.equal(api.ticketDemandFactor(0),1.15);
 assert.equal(api.ticketDemandFactor(1000),.18);
 assert.equal(api.clubPopularityFactor(50),1);
 assert.equal(api.clubPopularityFactor(-10),.65);
 assert.equal(api.clubPopularityFactor(200),1.35);
});
test("factores de asistencia manejan entradas no numéricas sin alterar el contrato global",()=>{
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync("js/engine/attendance.js","utf8"),context);
 assert.equal(typeof context.window.PM_ATTENDANCE.ticketDemandFactor,"function");
 assert.equal(context.window.PM_ATTENDANCE.clubPopularityFactor("no-num"),1);
 assert.equal(Number.isNaN(context.window.PM_ATTENDANCE.capacityDemandFactor(100,"no-num",.3)),true);
});
