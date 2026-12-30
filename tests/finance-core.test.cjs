const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function financeCore() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync("js/engine/finance-core.js", "utf8"), context);
  return context.window.PM_ENGINE_FINANCE_CORE.create({
    APP_CONFIG: { BASE_STADIUM_CAPACITY: 5000 },
    clamp: (value, min, max) => Math.max(min, Math.min(max, value))
  });
}

test("el catálogo conserva los 19 estadios y las 20 asignaciones de clubes", () => {
  const core = financeCore();
  assert.equal(Object.keys(core.STADIUM_CATALOG).length, 19);
  assert.equal(Object.keys(core.TEAM_STADIUM_IDS).length, 20);
  assert.equal(core.STADIUM_CATALOG["stadium-nacional-soberania"].baseCapacity, 15000);
  assert.equal(core.STADIUM_CATALOG["stadium-roque-tadeo-zavala"].baseCapacity, 6000);
  assert.equal(core.stadiumForTeam("club-desconocido"), null);
});

test("Bóer y Dantos comparten estadio y el aforo conserva el límite de 50 mil", () => {
  const core = financeCore(), shared = {};
  const boer = core.stadiumForTeam("club-boer", 50, shared);
  const dantos = core.stadiumForTeam("club-dantos", 0, shared);
  assert.equal(boer, dantos);
  assert.equal(boer.id, "stadium-nacional-soberania");
  assert.equal(boer.upgradeLevel, 50);
  assert.equal(boer.capacity, 50000);
});

test("las finanzas nuevas conservan sus valores predeterminados y costos", () => {
  const core = financeCore();
  assert.deepEqual(JSON.parse(JSON.stringify(core.freshClubFinance({ baseCapacity: 8000 }))), {
    cash: 2500000, stadiumLevel: 0, academyLevel: 1, trainingLevel: 1, capacity: 8000,
    ticketPrice: 120, lifetimeRevenue: 0, lifetimeExpenses: 0, financialHistory: [],
    currentSeason: null, postseasonHistory: [], currentPostseason: null, lastAwardedSeason: null
  });
  assert.equal(core.stadiumUpgradeCost(0), 1200000);
  assert.equal(core.stadiumUpgradeCost(1), 1800000);
  assert.equal(core.stadiumUpgradeCost(2), 2700000);
});

test("la normalización financiera conserva coerciones, límites y campos históricos", () => {
  const core = financeCore();
  const club = { finance: {
    cash: "", stadiumLevel: 0, academyLevel: 12, trainingLevel: -2, ticketPrice: 0,
    lifetimeRevenue: "1200", lifetimeExpenses: "invalid", financialHistory: "invalid",
    postseasonHistory: null, contractHistory: "invalid", currentPostseason: []
  } };
  const finance = core.clubFinanceReady(club);
  assert.equal(finance.cash, 0);
  assert.equal(finance.stadiumLevel, 0);
  assert.equal(finance.academyLevel, 10);
  assert.equal(finance.trainingLevel, 1);
  assert.equal(finance.ticketPrice, 120);
  assert.equal(finance.lifetimeRevenue, 1200);
  assert.equal(finance.lifetimeExpenses, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(finance.financialHistory)), []);
  assert.deepEqual(JSON.parse(JSON.stringify(finance.postseasonHistory)), []);
  assert.deepEqual(JSON.parse(JSON.stringify(finance.contractHistory)), []);
  assert.deepEqual(JSON.parse(JSON.stringify(finance.currentPostseason)), []);
});

test("la sincronización actualiza capacidad y finanzas sin superar 50 mil", () => {
  const core = financeCore();
  const club = { stadium: { id: "test", name: "Test", baseCapacity: 15000, upgradeLevel: 40 } };
  const finance = core.syncStadiumFinance(club);
  assert.equal(finance.stadiumLevel, 40);
  assert.equal(finance.capacity, 50000);
  assert.equal(club.stadium.capacity, 50000);
});
