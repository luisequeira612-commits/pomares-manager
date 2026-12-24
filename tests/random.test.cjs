const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function randomApi() {
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync("js/random.js", "utf8"), context);
  return { api: context.window.PM_RANDOM, context };
}

test("PM_RANDOM conserva Math.random dinámico en el modo normal", () => {
  const { api: random, context } = randomApi();
  let calls = 0;
  context.onRandom = () => (++calls === 1 ? 0.1 : 0.75);
  vm.runInContext("Math.random = () => onRandom()", context);
  assert.equal(random.next(), 0.1);
  vm.runInContext("Math.random = () => onRandom()", context);
  assert.equal(random.next(), 0.75);
  assert.equal(calls, 2);
});

test("PM_RANDOM produce la misma secuencia para una misma semilla", () => {
  const { api: random } = randomApi();
  const sequence = () => random.withSeed(123456789, () =>
    Array.from({ length: 12 }, () => random.next()));
  assert.deepEqual(sequence(), sequence());
});

test("PM_RANDOM separa secuencias de semillas distintas y admite semilla cero", () => {
  const { api: random } = randomApi();
  const first = random.withSeed(1, () => random.next());
  const second = random.withSeed(2, () => random.next());
  const zero = random.withSeed(0, () => random.next());
  assert.notEqual(first, second);
  assert.ok(zero >= 0 && zero < 1);
});

test("PM_RANDOM mantiene todos los resultados dentro del intervalo [0, 1)", () => {
  const { api: random } = randomApi();
  const values = random.withSeed(987654321, () =>
    Array.from({ length: 1000 }, () => random.next()));
  assert.ok(values.every(value => Number.isFinite(value) && value >= 0 && value < 1));
});

test("PM_RANDOM restaura el generador anterior después de un ámbito anidado", () => {
  const { api: random } = randomApi();
  const actual = random.withSeed(42, () => {
    const first = random.next();
    const nested = random.withSeed(99, () => random.next());
    return [first, nested, random.next()];
  });
  const outer = random.withSeed(42, () => [random.next(), random.next()]);
  const nested = random.withSeed(99, () => random.next());
  assert.deepEqual(actual, [outer[0], nested, outer[1]]);
});

test("PM_RANDOM restaura el modo anterior si el callback lanza una excepción", () => {
  const { api: random, context } = randomApi();
  vm.runInContext("Math.random = () => 0.625", context);
  assert.throws(() => random.withSeed(5, () => {
    throw new Error("fallo esperado");
  }), /fallo esperado/);
  assert.equal(random.next(), 0.625);
});

test("PM_RANDOM rechaza semillas inválidas y callbacks asíncronos", () => {
  const { api: random } = randomApi();
  for (const seed of [-1, 1.5, NaN, Infinity, 0x100000000]) {
    assert.throws(() => random.withSeed(seed, () => random.next()), error => error?.name === "RangeError");
  }
  assert.throws(() => random.withSeed(1, async () => 1), /callbacks síncronos/);
  assert.throws(() => random.withSeed(1, null), error => error?.name === "TypeError");
});

test("el motor centraliza las 41 decisiones aleatorias sin llamadas directas", () => {
  const engine = fs.readFileSync("js/engine.js", "utf8");
  assert.equal((engine.match(/Math\.random\(\)/g) || []).length, 0);
  assert.equal((engine.match(/window\.PM_RANDOM\.next\(\)/g) || []).length, 41);
});
