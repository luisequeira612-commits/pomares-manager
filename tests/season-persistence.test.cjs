"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const uiSource = fs.readFileSync("js/ui.js", "utf8");
const transition = uiSource.match(/function startNextSeason\(\)\s*\{[\s\S]*?\n\}/);

test("UI: restaura toda la partida si falla el guardado al iniciar la siguiente temporada", () => {
 assert.ok(transition, "la transición debe tener un punto único y comprobable");
 const previous = { season: 2028, round: 152, finances: { cash: 123456 }, teams: [{ id: "club-test", wins: 80 }] };
 const sandbox = {
  state: JSON.parse(JSON.stringify(previous)),
  PM_ENGINE: {
   newSeason(state) {
    state.season = 2029;
    state.round = 0;
    state.finances.cash = 999;
    state.teams[0].wins = 0;
   }
  },
  persistState: () => false
 };
 assert.throws(
  () => vm.runInNewContext(transition[0] + "; startNextSeason();", sandbox),
  /Se restauró el progreso anterior/
 );
 assert.deepEqual(JSON.parse(JSON.stringify(sandbox.state)), previous);
});

test("UI: conserva la nueva temporada cuando el guardado tiene éxito", () => {
 assert.ok(transition, "la transición debe tener un punto único y comprobable");
 const sandbox = {
  state: { season: 2028, round: 152 },
  PM_ENGINE: { newSeason(state) { state.season = 2029; state.round = 0; } },
  persistState: () => true
 };
 vm.runInNewContext(transition[0] + "; startNextSeason();", sandbox);
 assert.equal(sandbox.state.season, 2029);
 assert.equal(sandbox.state.round, 0);
});

test("UI: el botón de nueva temporada usa la transición protegida sin guardar dos veces", () => {
 assert.match(uiSource, /startNextSeason\(\);\s*render\(\);\s*return;/);
});
