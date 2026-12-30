const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function scheduleCore(season = 2027) {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync("js/engine/schedule-core.js", "utf8"), context);
  return context.window.PM_ENGINE_SCHEDULE.create({
    APP_CONFIG: { TOTAL_TEAMS: 20, SERIES_BEFORE_BREAK: 19 },
    defaultSeason: () => season
  });
}

test("el núcleo de calendario conserva fechas y estructura de 152 jornadas", () => {
  const core = scheduleCore(), teams = Array.from({ length: 20 }, (_, index) => ({ id: "club-" + index }));
  teams[0].id = "club-boer";
  teams[1].id = "club-dantos";
  const originalIds = teams.map(team => team.id);
  const result = core.schedule(teams);
  assert.equal(result.length, 152);
  assert.equal(result[0][0].date, "2027-02-02");
  assert.equal(result[39][0].date, "2027-04-09");
  assert.equal(result[40][0].date, "2027-04-13");
  assert.equal(result[75][0].date, "2027-06-11");
  assert.equal(result[76][0].date, "2027-06-22");
  assert.equal(result[151][0].date, "2027-10-29");
  assert.deepEqual(teams.map(team => team.id), originalIds, "no debe mutar el arreglo de equipos");
  for (const round of result) {
    assert.equal(round.length, 10);
    assert.equal(new Set(round.flatMap(game => [game.home, game.away])).size, 20);
    assert.ok(round.every(game => game.date === round[0].date && game.startTime === "18:00"));
  }
});

test("el núcleo conserva ocho enfrentamientos por pareja y 76 localías por club", () => {
  const teams = Array.from({ length: 20 }, (_, index) => ({ id: "club-" + index }));
  const gamesByPair = new Map(), gamesByClub = new Map(teams.map(team => [team.id, { games: 0, home: 0, away: 0 }]));
  for (const round of scheduleCore().schedule(teams)) {
    for (const game of round) {
      const home = gamesByClub.get(game.home), away = gamesByClub.get(game.away);
      assert.ok(home && away);
      home.games++; home.home++; away.games++; away.away++;
      const key = [game.home, game.away].sort().join("|");
      const pair = gamesByPair.get(key) || { games: 0 };
      pair.games++;
      gamesByPair.set(key, pair);
    }
  }
  assert.equal(gamesByPair.size, 190);
  for (const pair of gamesByPair.values()) assert.equal(pair.games, 8);
  for (const club of gamesByClub.values()) {
    assert.equal(club.games, 152);
    assert.equal(club.home, 76);
    assert.equal(club.away, 76);
  }
});

test("el núcleo respeta años bisiestos y el proveedor de temporada predeterminada", () => {
  const core = scheduleCore(2028), result = core.schedule(Array.from({ length: 20 }, (_, index) => ({ id: "club-" + index })));
  assert.equal(result[0][0].date, "2028-02-08");
  assert.equal(result[39][0].date, "2028-04-14");
  assert.equal(result[75][0].date, "2028-06-16");
  assert.equal(core.seasonStartDate().toISOString().slice(0, 10), "2028-02-08");
  assert.ok(result.flat().every(game => [2, 3, 4, 5].includes(new Date(game.date + "T00:00:00Z").getUTCDay())));
});

test("el núcleo rechaza una cantidad de clubes distinta a la configuración", () => {
  const core = scheduleCore();
  assert.throws(() => core.schedule([{ id: "club-only" }]), /El campeonato requiere exactamente 20 equipos/);
});
