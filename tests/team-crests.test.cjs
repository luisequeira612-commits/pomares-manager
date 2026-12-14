const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const dataSource = fs.readFileSync(path.join(__dirname, "../js/data.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(dataSource, context);
const teams = Array.from(context.window.PM_DATA.teams, team => ({
  id: team.id,
  name: team.name,
  crestIndex: team.crestIndex
}));

test("los 20 equipos tienen un índice de escudo único entre 0 y 19", () => {
  assert.equal(teams.length, 20);
  assert.deepEqual(
    teams.map(team => team.crestIndex).sort((a, b) => a - b),
    Array.from({ length: 20 }, (_, index) => index)
  );
});

test("el atlas local de escudos existe y usa formato WebP", () => {
  const atlasPath = path.join(__dirname, "../assets/team-crests.webp");
  const atlas = fs.readFileSync(atlasPath);
  assert.equal(atlas.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(atlas.subarray(8, 12).toString("ascii"), "WEBP");
  assert.ok(atlas.length < 100_000, "el atlas debe mantenerse ligero");
});

test("el orden de los índices coincide con los 20 archivos aprobados", () => {
  assert.deepEqual(teams.map(team => team.name), [
    "Boaco", "Bóer", "Carazo", "Caribe Norte", "Caribe Sur",
    "Chinandega", "Chontales", "Dantos", "Estelí", "Granada",
    "Jinotega", "Las Minas", "León", "Madriz", "Masaya",
    "Matagalpa", "Nueva Segovia", "Río San Juan", "Rivas",
    "Zelaya Central"
  ]);
});
