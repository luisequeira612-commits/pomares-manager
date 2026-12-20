/* Navegación modular: reorganiza los nodos existentes sin duplicar IDs ni tocar el motor. */
(() => {
  "use strict";
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
  const HOME_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></svg></span>';
  const ROSTER_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20z"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6.2M17 14.2a4.5 4.5 0 0 1 4 4.5V20h-3"/></svg></span>';
  const STAFF_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></svg></span>';
  const FINANCE_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 15v-3M12 15V8M17 15v-5"/></svg></span>';
  const MARKET_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M7 7h13l-3-3M17 17H4l3 3"/><path d="M20 7v5M4 17v-5"/></svg></span>';
  const LEAGUE_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></svg></span>';
  const NEWS_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h4"/></svg></span>';
  const INBOX_ICON = '<span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6M3 14h5l2 2h4l2-2h5"/></svg></span>';
  const originalMain = $("body > main");
  const originalHeader = $("body > header");
  if (!originalMain || !originalHeader || $(".app-shell")) return;

  const shell = document.createElement("div");
  shell.className = "app-shell";
  const sidebar = document.createElement("aside");
  sidebar.className = "app-sidebar";
  sidebar.setAttribute("aria-label", "Navegación principal");
  sidebar.innerHTML = `
    <a class="app-brand" href="#inicio">
      <span class="app-brand-mark">PM</span>
      <span><strong>Pomares Manager</strong><small>BÉISBOL NICARAGÜENSE</small></span>
    </a>
    <div class="app-club-picker"><label for="team-select">MI FRANQUICIA</label></div>
    <nav class="app-nav">
      <button type="button" data-view-target="inicio" class="active">${HOME_ICON}Inicio</button>
      <button type="button" data-view-target="plantilla">${ROSTER_ICON}Plantilla y alineación</button>
      <button type="button" data-view-target="empleados">${STAFF_ICON}Empleados</button>
      <button type="button" data-view-target="finanzas">${FINANCE_ICON}Finanzas e instalaciones</button>
      <button type="button" data-view-target="mercado">${MARKET_ICON}Mercado de jugadores</button>
      <button type="button" data-view-target="liga">${LEAGUE_ICON}Liga</button>
      <button type="button" data-view-target="noticias">${NEWS_ICON}Noticias</button>
      <button type="button" data-view-target="buzon">${INBOX_ICON}Buzón</button>
    </nav>
    <div class="app-sidebar-bottom"><span class="app-season">TEMPORADA <b id="sidebar-season">2027</b></span></div>`;
  const workspace = document.createElement("div");
  workspace.className = "app-workspace";
  const backdrop = document.createElement("div");
  backdrop.className = "app-sidebar-backdrop";
  backdrop.setAttribute("aria-hidden","true");
  document.body.insertBefore(shell, originalHeader);
  shell.append(sidebar, workspace);
  workspace.append(originalHeader, originalMain);
  document.body.append(backdrop);

  originalHeader.insertAdjacentHTML("afterbegin", '<button type="button" class="app-menu-toggle" aria-label="Abrir menú" aria-expanded="false">☰</button>');
  const oldBrand = $(".brand",originalHeader);
  if (oldBrand) oldBrand.outerHTML = '<div class="app-topbar-club"><small>CAMPEONATO GERMÁN POMARES</small><strong id="topbar-club">Mi franquicia</strong></div>';
  originalHeader.classList.add("app-topbar");

  const clubPicker = $(".app-club-picker", sidebar);
  const teamSelect = $("#team-select");
  const newGame = $("#new-game");
  if (teamSelect) clubPicker.append(teamSelect);
  const selectedClubName=$("#selected-club-name");if(selectedClubName)clubPicker.append(selectedClubName);
  const sidebarBottom=$(".app-sidebar-bottom",sidebar);
  if(newGame)sidebarBottom.append(newGame);
  ["export-save","import-save","import-save-file","save-warning"].forEach(id=>{const node=$("#"+id);if(node)sidebarBottom.append(node);});
  $(".toolbar",originalMain)?.remove();

  const viewsRoot = document.createElement("div");
  viewsRoot.className = "app-views";
  const specs = [
    ["inicio","Inicio","CENTRO DE GESTIÓN",""],
    ["plantilla","Plantilla y alineación","GESTIÓN DEPORTIVA","Prepara titulares, banca, rotación y estrategia."],
    ["empleados","Empleados","RECURSOS HUMANOS","Gestiona el cuerpo técnico y decide qué responsabilidades delegar."],
    ["finanzas","Finanzas e instalaciones","GESTIÓN DEL CLUB","Controla el presupuesto, los contratos y el estadio."],
    ["mercado","Mercado de jugadores","FICHAJES","Explora jugadores disponibles y oportunidades de contratación."],
    ["liga","Liga","CAMPEONATO","Clasificación, estadísticas, premios y trayectoria histórica."],
    ["noticias","Noticias","SALA DE PRENSA","Sigue los acontecimientos de tu franquicia y de la liga."],
    ["buzon","Buzón","OFICINA DEL MÁNAGER","Ofertas, informes, resultados U23 y decisiones de tu carrera."]
  ];
  const viewMap = {};
  specs.forEach(([id,title,kicker,description]) => {
    const view = document.createElement("section");
    view.className = "app-view" + (id==="inicio"?" active":"");
    view.dataset.view = id;
    view.innerHTML = '<div class="app-view-heading"><div><span class="app-kicker">'+kicker+'</span><h1>'+title+'</h1>'+(description?'<p>'+description+'</p>':'')+'</div></div>';
    viewsRoot.append(view);
    viewMap[id] = view;
  });

  const dashboard = viewMap.inicio;
  const rosterView = viewMap.plantilla;
  const financeView = viewMap.finanzas;
  const marketView = viewMap.mercado;
  const leagueView = viewMap.liga;
  const newsView = viewMap.noticias;
  const move = (node, target) => { if(node && target) target.append(node); };
  const sectionFor = id => $("#"+id)?.closest("section.panel") || $("#"+id)?.closest("section");
  const columns = $(".columns", originalMain);
  const mainCol = $(".maincol", columns);
  const aside = $("aside", columns);

  $(".hero",originalMain)?.remove();
  move($(".toolbar",originalMain), dashboard);
  move($("#postseason-panel",mainCol), dashboard);
  move($("#midseason-event",mainCol), dashboard);
  move(sectionFor("game-title"), dashboard);
  move(sectionFor("club-name"), dashboard);
  move(sectionFor("progress"), dashboard);
  move(sectionFor("lineup"), rosterView);
  move(sectionFor("roster"), rosterView);
  const lineupPanel = sectionFor("lineup");
  if (lineupPanel && !$(".app-lineup-intro",lineupPanel)) {
    const intro = document.createElement("div");
    intro.className = "app-lineup-intro";
    intro.innerHTML = '<div><span class="app-kicker">PIZARRA DEL EQUIPO</span><h3>Orden al bate</h3><p>Organiza tus nueve titulares y comprueba sus posiciones antes del primer lanzamiento.</p></div><span class="app-lineup-count">9 TITULARES</span>';
    const strategy = $("#team-strategy",lineupPanel);
    strategy?.closest("label")?.before(intro);
    if (!strategy?.closest("label")) lineupPanel.insertBefore(intro,$("h2",lineupPanel)?.nextSibling || lineupPanel.firstChild);
    const lineupTable = $("#lineup",lineupPanel)?.closest("table");
    if (lineupTable) {
      lineupTable.classList.add("app-lineup-table");
      const header = lineupTable.querySelector("thead");
      if (header) header.setAttribute("aria-hidden","true");
    }
    const bench = $("#bench",lineupPanel);
    if (bench) bench.closest("p")?.classList.add("app-bench-summary");
    $("#rotation",lineupPanel)?.closest("ol")?.classList.add("app-rotation-list");
    $("#bullpen",lineupPanel)?.classList.add("app-bullpen-list");
    const strategyLabel = strategy?.closest("label");
    strategyLabel?.classList.add("app-strategy-label");
  }
  move(sectionFor("club-finances"), financeView);
  move(sectionFor("board-expectations"), dashboard);
  move(sectionFor("club-museum"), leagueView);
  move(sectionFor("club-rivalries"), leagueView);
  move(sectionFor("club-scouting"), marketView);
  move($(".press-room",mainCol), newsView);

  ["postseason-title","standings","league-leaders","season-awards","event-history","league-palmares","hall-of-fame"].forEach(id => move(sectionFor(id), leagueView));

  if (columns) columns.remove();
  const footer = $("footer", originalMain);
  const dialog = $("dialog#player-profile", originalMain);
  originalMain.insertBefore(viewsRoot, footer || dialog || null);
  if (footer) originalMain.append(footer);
  if (dialog) originalMain.append(dialog);
  originalMain.classList.add("app-main");

  // El mercado ya se renderiza dentro del panel financiero; se presenta como pantalla
  // independiente sin mover sus botones fuera del listener existente de #club-finances.
  const financePanel = sectionFor("club-finances");
  const marketIntro = document.createElement("p");
  marketIntro.className = "muted market-intro";
  marketIntro.textContent = "Jugadores disponibles para reforzar tu franquicia. Las contrataciones se descuentan del presupuesto.";
  const marketCard = document.createElement("section");
  marketCard.className = "panel app-market-card";
  marketCard.innerHTML = '<p class="eyebrow">REFUERZOS</p><h2>Oportunidades de mercado</h2>';
  marketCard.append(marketIntro);

  const newsTools = $(".news-tools",newsView);
  if (newsTools) {
    const details = document.createElement("details");
    details.className = "app-filter-details";
    details.innerHTML = "<summary>Filtros avanzados</summary>";
    const body = document.createElement("div");
    body.className = "app-filter-fields";
    while (newsTools.firstChild) body.append(newsTools.firstChild);
    details.append(body);
    newsTools.append(details);
  }

  const dashboardNews = document.createElement("section");
  dashboardNews.className = "panel";
  dashboardNews.innerHTML = '<div class="section-heading"><div><p class="eyebrow">ACTUALIDAD</p><h2>Últimas noticias</h2></div><button type="button" class="text-action" data-view-target="noticias">Ver todas →</button></div><div class="app-dashboard-news" aria-live="polite"></div>';
  dashboard.append(dashboardNews);
  const quickLinks = document.createElement("div");
  quickLinks.className = "app-dashboard-grid";
  quickLinks.innerHTML = '<section class="panel"><p class="eyebrow">ECONOMÍA</p><h2>Presupuesto del club</h2><div class="app-finance-snapshot"></div><button type="button" class="text-action" data-view-target="finanzas">Administrar finanzas →</button></section><section class="panel"><p class="eyebrow">PLANTILLA</p><h2>Estado del equipo</h2><p id="dashboard-roster-summary" class="muted"></p><button type="button" class="text-action" data-view-target="plantilla">Administrar plantilla →</button></section>';
  dashboard.append(quickLinks);

  const summary = document.createElement("div");
  summary.className = "app-dashboard-summary";
  const orgPanel = sectionFor("club-name");
  if (orgPanel) {
    summary.append(orgPanel);
    orgPanel.classList.add("app-org-card");
    const title = $(".eyebrow",orgPanel);
    if (title) title.textContent = "MI FRANQUICIA";
  }
  const nextGame = sectionFor("game-title");
  dashboard.insertBefore(summary, nextGame || dashboard.children[1] || null);
  if (nextGame) {
    nextGame.classList.add("app-next-game");
    const prepare = document.createElement("button");
    prepare.type = "button";
    prepare.className = "secondary";
    prepare.textContent = "Revisar alineación";
    prepare.dataset.viewTarget = "plantilla";
    $("#play-game",nextGame)?.before(prepare);
    $("#play-game",nextGame)?.classList.add("primary-action");
    $("#simulate-day",nextGame)?.classList.add("secondary-action");
  }

  const progressPanel = sectionFor("progress");
  if (progressPanel) progressPanel.classList.add("app-progress-card");

  // El selector de equipo y la acción de nueva partida se conservan con sus IDs originales.
  const seasonSync = () => {
    const season = $("#season")?.textContent || "2027";
    const target = $("#sidebar-season");
    if (target) target.textContent = season;
    const club = $("#club-name")?.textContent || "Pomares Manager";
    const topbarClub = $("#topbar-club");
    if (topbarClub) topbarClub.textContent = club;
  };

  const syncFinanceViews = () => {
    const financeRoot = $("#club-finances");
    if (!financeRoot || financeRoot.querySelector(".app-finance-details")) return;
    const block = name => financeRoot.querySelector('[data-finance-block="'+name+'"]');
    const balance=block("balance"),stadium=block("stadium"),gate=block("gate"),ticket=block("ticket"),facilities=block("facilities");
    const reportTitle=block("report-title"),reportSummary=block("report-summary"),reportBreakdown=block("report-breakdown"),lifetime=block("lifetime");
    const postseason=block("postseason");
    const contracts=block("contracts"),marketTitle=block("market-title"),marketList=block("market-list"),explanation=block("explanation");
    const marketFilters=[...financeRoot.querySelectorAll('[data-finance-block="market-filter"]')];
    if (!balance || !stadium || !gate || !ticket || !facilities || !contracts || !marketTitle || !marketList || marketFilters.length===0) return;
    const facilitiesDetails=document.createElement("details");facilitiesDetails.className="app-finance-details";facilitiesDetails.open=true;facilitiesDetails.innerHTML="<summary>Taquilla e instalaciones</summary>";
    const facilitiesBody=document.createElement("div");facilitiesBody.className="app-finance-details-body";[stadium,gate,ticket,facilities].forEach(node=>node&&facilitiesBody.append(node));facilitiesDetails.append(facilitiesBody);
    const reportDetails=document.createElement("details");reportDetails.className="app-finance-details";reportDetails.innerHTML="<summary>Balance e historial económico</summary>";
    const reportBody=document.createElement("div");reportBody.className="app-finance-details-body";[reportTitle,reportSummary,reportBreakdown,lifetime].forEach(node=>node&&reportBody.append(node));reportDetails.append(reportBody);
    financeRoot.replaceChildren(...[balance,facilitiesDetails,reportDetails,postseason,contracts].filter(Boolean));
    marketCard.querySelectorAll("h3,.market-list,[data-finance-block=\"market-filter\"]").forEach(node=>node.remove());marketCard.append(marketTitle,...marketFilters,marketList);financeRoot.append(marketCard);if(explanation){const help=document.createElement("details");help.className="app-finance-details app-finance-help";help.innerHTML="<summary>Cómo funcionan las instalaciones</summary>";help.append(explanation);financeRoot.append(help);}

  };

  financePanel?.addEventListener("change",event=>{if(event.target?.id==="market-position-filter")syncFinanceViews();});

  const refreshDashboard = () => {
    syncFinanceViews();
    const feed = $("#press-feed");
    const target = $(".app-dashboard-news");
    if (feed && target) {
      target.replaceChildren(...$$(":scope > li",feed).slice(0,4).map(item => {
        const card = document.createElement("article");
        card.className = "press-item";
        const category = $(".press-category",item);
        const message = $("p",item);
        const meta = $$("small",item).at(-1);
        if (category) card.append(category.cloneNode(true));
        if (message) card.append(message.cloneNode(true));
        if (meta) card.append(meta.cloneNode(true));
        return card;
      }));
    }
    const finance = $(".finance-balance",financeView);
    const snapshot = $(".app-finance-snapshot");
    if (finance && snapshot) snapshot.replaceChildren(finance.cloneNode(true));
    const rosterText = $("#roster-summary")?.textContent || "Consulta disponibilidad y profundidad de la plantilla.";
    const rosterSummary = $("#dashboard-roster-summary");
    if (rosterSummary) rosterSummary.textContent = rosterText;
    seasonSync();
  };
  // ui.js dispatches this event after each complete render; avoid observing
  // multiple subtrees and triggering redundant dashboard refreshes mid-render.
  window.addEventListener("pomares-state-rendered",refreshDashboard);
  refreshDashboard();

  const mobileNav = document.createElement("nav");
  mobileNav.className = "app-mobile-nav";
  mobileNav.setAttribute("aria-label","Navegación móvil");
  mobileNav.innerHTML = '<button data-view-target="inicio" class="active"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/></svg></span><small>Inicio</small></button><button data-view-target="plantilla"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20z"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6.2M17 14.2a4.5 4.5 0 0 1 4 4.5V20h-3"/></svg></span><small>Plantilla</small></button><button data-view-target="empleados"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></svg></span><small>Staff</small></button><button data-view-target="liga"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></svg></span><small>Liga</small></button><button data-view-target="buzon"><span class="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6M3 14h5l2 2h4l2-2h5"/></svg></span><small>Buzón</small></button>';
  document.body.append(mobileNav);

  const menuToggle = $(".app-menu-toggle",originalHeader);
  const closeSidebar = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("visible");
    menuToggle?.setAttribute("aria-expanded","false");
  };
  const openSidebar = () => {
    sidebar.classList.add("open");
    backdrop.classList.add("visible");
    menuToggle?.setAttribute("aria-expanded","true");
  };
  menuToggle?.addEventListener("click",() => sidebar.classList.contains("open") ? closeSidebar() : openSidebar());
  backdrop.addEventListener("click",closeSidebar);

  const showView = id => {
    const market = id === "mercado";
    if (market && financePanel && financePanel.parentElement !== marketView) marketView.append(financePanel);
    if (id === "finanzas" && financePanel && financePanel.parentElement !== financeView) financeView.append(financePanel);
    financePanel?.classList.toggle("market-mode-panel",market);
    if (id === "finanzas" || id === "mercado") { window.PM_RENDER_CLUB_FINANCE?.(); syncFinanceViews(); }
    $$(".app-views > .app-view").forEach(view => view.classList.toggle("active",view.dataset.view===id));
    $$(".app-nav [data-view-target],.app-mobile-nav [data-view-target]").forEach(button => {
      button.classList.toggle("active",button.dataset.viewTarget===id);
    });
    const activeTitle = specs.find(s=>s[0]===id)?.[1] || "Pomares Manager";
    document.title = activeTitle + " · Pomares Manager";
    closeSidebar();
    window.scrollTo({top:0,behavior:"smooth"});
  };
  document.addEventListener("click",event => {
    const button = event.target.closest("[data-view-target]");
    if (button) {
      event.preventDefault();
      showView(button.dataset.viewTarget);
    }
    if (event.target.closest("[data-more-menu]")) openSidebar();
  });
  window.POMARES_NAV = { showView };
  showView("inicio");
document.body.style.visibility="";
})();
