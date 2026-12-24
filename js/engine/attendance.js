/* Funciones puras de demanda de asistencia. Se carga antes de engine.js. */
(function (root) {
    "use strict";
    function capacityDemandFactor(capacity, baseCapacity, exponent) {
        const ratio = Math.max(1, Number(capacity) / Number(baseCapacity));
        const safeExponent = Number.isFinite(Number(exponent)) ? Math.min(.5, Math.max(0, Number(exponent))) : .3;
        return Math.min(1.45, Math.max(1, Math.pow(ratio, safeExponent)));
    }
    function clampValue(value, min, max) { return Math.min(max, Math.max(min, value)); }
    function ticketDemandFactor(ticketPrice) { const price = Number(ticketPrice) || 100; return clampValue(1.15 - ((price - 100) / 500) - Math.max(0, price - 100) / 200, .18, 1.35); }
    function clubPopularityFactor(popularity) { const score = Number.isFinite(Number(popularity)) ? clampValue(Number(popularity), 0, 100) : 50; return .65 + score * .007; }
    const api = Object.freeze({ capacityDemandFactor, ticketDemandFactor, clubPopularityFactor });
    root.PM_ATTENDANCE = api;
    if (typeof globalThis !== "undefined")
        globalThis.PM_ATTENDANCE = api;
})(typeof window !== "undefined" ? window : globalThis);
