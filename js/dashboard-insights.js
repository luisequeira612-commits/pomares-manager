/* Resumen competitivo del dashboard. Solo presenta datos ya calculados por el motor. */
(() => {
  "use strict";
  const $ = (selector, root=document) => root.querySelector(selector);
  const dashboard = $('.app-view[data-view="inicio"]');
  if (!dashboard || $('.app-competitive-summary', dashboard)) return;

  const panel = document.createElement("section");
  panel.className = "panel app-competitive-summary";
  panel.setAttribute("aria-live", "polite");
  panel.innerHTML = `
    <div class="section-heading">
      <div><p class="eyebrow">TEMPORADA EN CURSO</p><h2>Resumen competitivo</h2></div>
      <span class="app-competitive-season" data-summary="season">Temporada —</span>
    </div>
    <div class="app-competitive-metrics">
      <div><b data-summary="record">—</b><small>Victorias · Derrotas</small></div>
      <div><b data-summary="pct">—</b><small>Porcentaje de victorias</small></div>
      <div><b data-summary="place">—</b><small>Posición en el grupo</small></div>
    </div>
    <p class="app-competitive-progress" data-summary="progress">Progreso de la temporada pendiente.</p>`;
  const anchor = $(".app-dashboard-summary", dashboard) || $(".app-next-game", dashboard);
  if (anchor) anchor.insertAdjacentElement("afterend", panel);
  else dashboard.append(panel);

  const update = () => {
    const values = {
      season: $("#season")?.textContent?.trim() || "—",
      record: $("#record")?.textContent?.trim() || "—",
      pct: $("#pct")?.textContent?.trim() || "—",
      place: $("#place")?.textContent?.trim() || "—",
      progress: $("#progress-label")?.textContent?.trim() || "Progreso de la temporada pendiente."
    };
    for (const [key, value] of Object.entries(values)) {
      const target = panel.querySelector('[data-summary="' + key + '"]');
      if (target) target.textContent = key === "season" ? "Temporada " + value : value;
    }
  };

  const observer = new MutationObserver(update);
  ["#season", "#record", "#pct", "#place", "#progress-label"].forEach(selector => {
    const node = $(selector);
    if (node) observer.observe(node, { childList: true, subtree: true, characterData: true });
  });
  update();
})();
