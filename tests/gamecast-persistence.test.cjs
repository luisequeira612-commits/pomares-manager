"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("js/ui.js", "utf8");
const helper = source.match(/function persistGamecastState\(\)\s*\{[\s\S]*?\n\}/);

test("Gamecast: detiene la simulación y restaura el último guardado si falla la escritura", () => {
 assert.ok(helper, "debe existir un punto único para guardar avances de Gamecast");
 const saved = { season: 2028, round: 42, gameSession: { inning: 3 }, teams: [{ wins: 20 }] };
 const sandbox = {
  state: { season: 2028, round: 42, gameSession: { inning: 4 }, teams: [{ wins: 21 }] },
  saveBlocked: false,
  persistState: () => false,
  PM_ENGINE: { load: () => JSON.parse(JSON.stringify(saved)) },
  stopAutoplay: () => { sandbox.stopped = true; }
 };
 assert.throws(\n  () => vm.runInNewContext(helper[0] + "; persistGamecastState();", sandbox),\n  /se recuperó la última partida guardada/\n );\n assert.deepEqual(JSON.parse(JSON.stringify(sandbox.state)), saved);\n assert.equal(sandbox.stopped, true);
});

test("Gamecast: informa del fallo y no permite sobrescribir si tampoco puede recuperar el guardado", () => {
 assert.ok(helper);
 const sandbox = {
  state: { season: 2028, round: 42 },
  saveBlocked: false,
  persistState: () => false,
  PM_ENGINE: { load: () => null },
  stopAutoplay: () => { sandbox.stopped = true; }
 };
 assert.throws(
  () => vm.runInNewContext(helper[0] + "; persistGamecastState();", sandbox),
  /el guardado quedó protegido/
 );
 assert.equal(sandbox.saveBlocked, true);
 assert.equal(sandbox.stopped, true);
});

test("Gamecast: los puntos de avance y cierre usan el guardado protegido", () => {
 for (const marker of [
  "if(step.halfCompleted)persistGamecastState();",
  "if(result.halfCompleted)persistGamecastState();",
  "if(primary?.result||result.roundCompleted)persistGamecastState();",
  "advanceDerbyGamecast(state);renderGamecast();persistGamecastState();",
  "startGameSession(state,g);"
 ]) assert.ok(source.includes(marker), "falta el punto esperado: " + marker);
});
