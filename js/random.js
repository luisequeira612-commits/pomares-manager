/**
 * Deterministic random source for reproducible tests and simulations.
 * Normal gameplay delegates to Math.random on every call, preserving
 * existing monkey-patching and the browser's native random distribution.
 */


(() => {
  let seededState = null;
  const ZERO_SEED_STATE = 0x6d2b79f5;

  function validateSeed(seed) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError("La semilla debe ser un entero entre 0 y 4294967295");
    }
    return seed === 0 ? ZERO_SEED_STATE : seed >>> 0;
  }

  function next() {
    if (seededState === null) return Math.random();

    let value = seededState >>> 0;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    seededState = value >>> 0;
    return seededState / 0x100000000;
  }

  function withSeed(seed, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("withSeed requiere una función");
    }

    const previousState = seededState;
    seededState = validateSeed(seed);
    try {
      const result = callback();
      if (result !== null && (typeof result === "object" || typeof result === "function")
        && typeof result.then === "function") {
        throw new TypeError("withSeed solo admite callbacks síncronos");
      }
      return result;
    } finally {
      seededState = previousState;
    }
  }

  const api = { next, withSeed };
  window.PM_RANDOM = api;
})();
