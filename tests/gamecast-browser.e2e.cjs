const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml"};

function startServer() {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep) && file !== path.join(root, "index.html")) return res.writeHead(403).end("Forbidden");
    fs.readFile(file, (error, data) => {
      if (error) return res.writeHead(404).end("Not found");
      res.writeHead(200, {"content-type":mime[path.extname(file)]||"application/octet-stream"}).end(data);
    });
  });
  return new Promise(resolve => server.listen(0,"127.0.0.1",()=>resolve(server)));
}

test("PWA: la aplicación y la partida guardada abren sin conexión", {timeout:90000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  const context = await browser.newContext({serviceWorkers:"allow"});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:15000});
    const saved = await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      const teamId = state.userTeamId;
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo crear la partida de prueba");
      return {teamId,saveStatus:PM_ENGINE.saveStatus().status};
    });
    assert.equal(saved.saveStatus,"valid","la partida debe quedar guardada antes de desconectar");
    await context.setOffline(true);
    await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("#team-select").waitFor({state:"attached",timeout:15000});
    await page.waitForFunction(()=>typeof window.PM_ENGINE==="object",{timeout:15000});
    const offline = await page.evaluate(() => {
      const state = PM_ENGINE.load();
      return {
        controlled:!!navigator.serviceWorker.controller,
        engineLoaded:typeof PM_ENGINE==="object",
        teamId:state?.userTeamId,
        saveStatus:PM_ENGINE.saveStatus().status,
        teamOptions:document.querySelectorAll("#team-select option").length
      };
    });
    assert.equal(offline.engineLoaded,true,"el motor debe cargar desde la caché");
    assert.equal(offline.saveStatus,"valid","la partida debe seguir siendo legible sin conexión");
    assert.equal(offline.teamId,saved.teamId,"debe conservarse el equipo de la partida guardada");
    assert.ok(offline.teamOptions>0,"la interfaz debe reconstruir la selección de equipo");
    const offlineNameBanks = await page.evaluate(() => ({
      loaded:!!window.PM_ROSTER_NAMES,
      boerBanked:window.PM_ROSTER_NAMES?.isBanked("club-boer")===true,
      caribbeanBanked:window.PM_ROSTER_NAMES?.isCaribbean("club-caribe-norte")===true
    }));
    assert.deepEqual(offlineNameBanks,{loaded:true,boerBanked:true,caribbeanBanked:true},"los bancos de nombres aprobados deben estar disponibles sin conexión");
    assert.deepEqual(errors,[],"no deben aparecer errores de JavaScript al iniciar sin conexión");
  } finally {
    await context.close();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test("Finanzas: la vista del club muestra el desglose del ledger activo e histórico de postemporada", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    // Evita que el estado inicial de la UI sobrescriba el fixture al recargar.
    // El guardado/carga del motor se valida explícitamente dentro de la prueba.
    await page.addInitScript(() => {
      const addWindowListener = window.addEventListener.bind(window);
      window.addEventListener = (type, ...args) => {
        if (type === "pagehide") return;
        return addWindowListener(type, ...args);
      };
      const addDocumentListener = Document.prototype.addEventListener;
      Document.prototype.addEventListener = function(type, ...args) {
        if (type === "visibilitychange") return;
        return addDocumentListener.call(this, type, ...args);
      };
    });
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      const club = state.teams.find(team=>team.id===state.userTeamId);
      PM_ENGINE.economyReady(state);
      club.finance.currentPostseason = {
        season:state.season,revenue:100000,gate:60000,merchandise:15000,sponsorship:25000,
        payroll:30000,upkeep:10000,totalExpenses:40000,profit:60000,games:3,homeGames:1,awayGames:2
      };
      club.finance.postseasonHistory = [{
        season:state.season-1,revenue:200000,gate:120000,merchandise:30000,sponsorship:50000,
        payroll:60000,upkeep:20000,totalExpenses:80000,profit:120000,games:7,homeGames:4,awayGames:3
      }];
      state.economy = club.finance;
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo guardar el estado de prueba");
      const restored = PM_ENGINE.load();
      if (restored?.teams?.find(team=>team.id===restored.userTeamId)?.finance?.currentPostseason?.games !== 3) {
        throw new Error("El ledger de postemporada no sobrevivió a la serialización");
      }
    });
    await page.reload({waitUntil:"networkidle"});
    const persistenceDiagnostics = await page.evaluate(() => {
      const raw = localStorage.getItem("pomares-manager-v1");
      let saved = null;
      try { saved = raw ? JSON.parse(raw) : null; } catch {}
      const restored = PM_ENGINE.load();
      const club = restored?.teams?.find(team=>team.id===restored.userTeamId);
      const rawClub = saved?.teams?.find(team=>team.id===saved.userTeamId);
      return {
        saveStatus:PM_ENGINE.saveStatus(),
        rawExists:raw!==null,
        rawVersion:saved?.version,
        rawUserTeamId:saved?.userTeamId,
        rawClubFound:!!rawClub,
        rawFinanceKeys:rawClub?.finance?Object.keys(rawClub.finance):[],
        rawFinance:rawClub?.finance ?? null,
        rawEconomyKeys:saved?.economy?Object.keys(saved.economy):[],
        rawEconomy:saved?.economy ?? null,
        loadedUserTeamId:restored?.userTeamId,
        loadedFinance:club?.finance ?? null,
        loadedGames:club?.finance?.currentPostseason?.games ?? null,
        loadedSeason:restored?.season
      };
    });
    assert.equal(persistenceDiagnostics.loadedGames,3,"La carga inicial debe conservar el ledger del club: "+JSON.stringify(persistenceDiagnostics));

    await page.locator('[data-view-target="finanzas"]').first().click();
    const ledger = page.locator('[data-finance-block="postseason"]');
    await ledger.waitFor({state:"visible"});
    const content = await ledger.innerText();
    assert.match(content,/Libro activo/);
    assert.match(content,/Locales 1 · Visitantes 2/);
    const history = ledger.locator("details");
    await history.locator("summary").click();
    assert.match(await ledger.innerText(),/Locales 4 · Visitantes 3/);
    assert.match(content,/Historial de postemporada \(1\)/);
    assert.match(content,/Taquilla/);
    assert.match(content,/Nómina/);
    assert.match(content,/Operación/);
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test("Gamecast: una sustitución real no bloquea los controles del partido", {timeout:300000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  const errors = [];
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("pageerror",error=>errors.push(error.stack||error.message));
    page.on("console",message=>{if(message.type()==="error")errors.push(message.text());});
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    page.once("dialog",dialog=>dialog.accept());
    await page.locator("#simulation-speed").selectOption("slow", {force:true});
    await page.locator('[data-view-target="finanzas"]').first().click();
    // El control permanece en el DOM, pero el panel de navegación puede dejarlo fuera del viewport en el layout compacto.
    await page.locator("#new-game").evaluate(element=>element.click());
    await page.locator('[data-finance-block="postseason"]').waitFor({state:"attached"});
    assert.match(await page.locator('[data-finance-block="postseason"]').innerText(),/Balance de postemporada/);
    await page.locator('[data-view-target="inicio"]').first().evaluate(element=>element.click());
    await page.locator("#play-game").click();
    await page.locator("#autoplay-toggle").click();
    await page.waitForFunction(()=>document.body.classList.contains("gamecast-mode"));
    await page.locator("#changes-open").click();
    await page.locator("#changes-sheet").waitFor({state:"visible"});

    const pitcher=page.locator("#game-pitcher-select");
    await page.waitForTimeout(500);
    const pitcherDiagnostics=await page.evaluate(()=>({status:document.querySelector("#game-session-status")?.textContent,gamecast:document.body.classList.contains("gamecast-mode"),result:document.querySelector("#game-result")?.textContent,autoplay:document.querySelector("#autoplay-status")?.textContent,options:document.querySelector("#game-pitcher-select")?.innerHTML,disabled:document.querySelector("#relieve-pitcher")?.disabled,consoleErrors:window.__gamecastTestErrors||[]}));
    assert.ok(await pitcher.locator("option").count()>0,"debe haber relevistas disponibles. Diagnóstico: "+JSON.stringify(pitcherDiagnostics)+" Errores: "+errors.join(" | "));
    await pitcher.selectOption({index:0});
    await page.locator("#relieve-pitcher").click();
    await page.locator("#changes-sheet").waitFor({state:"hidden"});
    await page.waitForFunction(()=>document.querySelector("#autoplay-toggle .gc-action-label")?.textContent==="Pausar",{timeout:5000});

    await page.locator("#autoplay-toggle").click();
    await page.locator("#changes-open").click();
    const defender=page.locator("#game-defense-player");
    await page.waitForFunction(()=>document.querySelector("#game-defense-player")?.options.length>0);
    assert.ok(await defender.locator("option").count()>0,"debe haber jugadores de banca");
    await defender.selectOption({index:0});
    await page.locator("#substitute-defender").click();
    await page.locator("#changes-sheet").waitFor({state:"hidden"});
    await page.waitForFunction(()=>document.querySelector("#autoplay-toggle .gc-action-label")?.textContent==="Pausar",{timeout:5000});

    // Abrir el panel refresca la elegibilidad usando el estado vivo del partido.
    // Si aún batea el rival, cerramos el panel para que el juego avance y reintentamos.
    const batter=page.locator("#game-batter-select");
    let batterReady=false;
    const batterDeadline=Date.now()+180000;
    while(!batterReady&&Date.now()<batterDeadline){
      await page.locator("#changes-open").click();
      await page.locator("#changes-sheet").waitFor({state:"visible"});
      batterReady=await page.locator("#substitute-batter").isEnabled();
      if(!batterReady){
        await page.locator("#changes-close").click();
        await page.locator("#changes-sheet").waitFor({state:"hidden"});
        await page.waitForTimeout(750);
      }
    }
    assert.ok(batterReady,"el cambio debe habilitarse cuando el equipo del usuario esté bateando");
    assert.ok(await batter.locator("option").count()>0,"debe haber bateadores emergentes disponibles");
    await batter.selectOption({index:0});
    await page.locator("#substitute-batter").click();
    await page.locator("#changes-sheet").waitFor({state:"hidden"});
    await page.waitForFunction(()=>document.querySelector("#autoplay-toggle .gc-action-label")?.textContent==="Pausar",{timeout:5000});

    await page.locator("#autoplay-toggle").click();
    await page.waitForFunction(()=>document.querySelector("#autoplay-toggle .gc-action-label")?.textContent==="Reanudar");
    await page.locator("#autoplay-toggle").click();
    await page.waitForFunction(()=>document.querySelector("#autoplay-toggle .gc-action-label")?.textContent==="Pausar");
    const statusBefore=await page.locator("#game-session-status").innerText();
    await page.locator("#next-at-bat").click();
    await page.waitForFunction(previous=>document.querySelector("#game-session-status")?.textContent!==previous,statusBefore,{timeout:30000});
    await page.waitForFunction(()=>document.body.dataset.manualAdvanceRunning==="false",{timeout:10000});
    await page.locator("#simulate-to-final").click();
    try {
      await page.locator("#gc-final-panel").waitFor({state:"visible",timeout:240000});
    } catch (error) {
      const diagnostics = await page.evaluate(() => {
        let save = null;
        try { save = JSON.parse(localStorage.getItem("pomares-manager-v1")); } catch {}
        const sessions = save?.roundSessions || [];
        const summarize = session => ({
          homeId:session.homeId,awayId:session.awayId,inning:session.inning,half:session.half,
          homeRuns:session.homeRuns,awayRuns:session.awayRuns,hasResult:!!session.result,
          pendingAtBat:!!session.pendingAtBat,outs:session.halfState?.outs
        });
        return {
          gameResult:document.querySelector("#game-result")?.textContent,
          autoplay:document.querySelector("#autoplay-status")?.textContent,
          manualAdvanceRunning:document.body.dataset.manualAdvanceRunning,
          round:save?.round,sessionCount:sessions.length,
          completed:sessions.filter(session=>session.result).length,
          userGame:save?.gameSession?summarize(save.gameSession):null,
          sessions:sessions.map(summarize),
          finalPanelHidden:document.querySelector("#gc-final-panel")?.hidden
        };
      });
      throw new Error(error.message+"; estado al fallar: "+JSON.stringify(diagnostics));
    }
    assert.deepEqual(errors,[],"el navegador no debe registrar errores de ejecución");
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Festival: el botón abre el Gamecast e inicia la simulación automática", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    // Evita que los listeners de salida de la interfaz sobrescriban el fixture al recargar.
    await page.addInitScript(() => {
      const addWindowListener = window.addEventListener.bind(window);
      window.addEventListener = (type, ...args) => {
        if (type === "pagehide") return;
        return addWindowListener(type, ...args);
      };
      const addDocumentListener = Document.prototype.addEventListener;
      Document.prototype.addEventListener = function(type, ...args) {
        if (type === "visibilitychange") return;
        return addDocumentListener.call(this, type, ...args);
      };
    });
    const errors = [];
    page.on("pageerror",error=>errors.push(error.stack||error.message));
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      state.round = window.PM_CONFIG.SERIES_BEFORE_BREAK * window.PM_CONFIG.GAMES_PER_SERIES;
      PM_ENGINE.checkMidseasonBreak(state);
      if (state.midseasonBreak?.phase !== "derby") throw new Error("No se pudo preparar el Festival de prueba");
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo guardar el Festival de prueba");
    });
    await page.reload({waitUntil:"networkidle"});
    const launch = page.locator("#derby-watch-gamecast");
    await launch.waitFor({state:"visible"});
    await launch.click();
    await page.waitForFunction(() => document.body.classList.contains("gamecast-mode") &&
      document.querySelector("#gc-event-view")?.hidden === false &&
      document.querySelector("#gc-event-view")?.textContent.includes("Festival de Cuadrangulares"), {timeout:10000});
    await page.waitForFunction(() => document.querySelector("#autoplay-status")?.textContent.includes("Festival en curso"), {timeout:10000});
    assert.deepEqual(errors,[],"el inicio del Gamecast no debe producir errores JavaScript");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Juego de Estrellas: el botón abre Gamecast y asigna el grupo del usuario", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    // Evita que los listeners de salida de la interfaz sobrescriban el fixture al recargar.
    await page.addInitScript(() => {
      const addWindowListener = window.addEventListener.bind(window);
      window.addEventListener = (type, ...args) => {
        if (type === "pagehide") return;
        return addWindowListener(type, ...args);
      };
      const addDocumentListener = Document.prototype.addEventListener;
      Document.prototype.addEventListener = function(type, ...args) {
        if (type === "visibilitychange") return;
        return addDocumentListener.call(this, type, ...args);
      };
    });
    const errors = [];
    page.on("pageerror",error=>errors.push(error.stack||error.message));
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      const groupB = state.teams.find(team=>team.group==="B");
      if (!groupB) throw new Error("No existe un equipo del Grupo B para la prueba");
      state.userTeamId = groupB.id;
      state.round = window.PM_CONFIG.SERIES_BEFORE_BREAK * window.PM_CONFIG.GAMES_PER_SERIES;
      PM_ENGINE.checkMidseasonBreak(state);
      state.midseasonBreak.phase = "all-star";
      state.midseasonBreak.allStar = null;
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo guardar el Juego de Estrellas de prueba");
    });
    await page.reload({waitUntil:"networkidle"});
    await page.locator("#allstar-start").waitFor({state:"visible"});
    await page.locator("#allstar-start").click();
    await page.waitForFunction(() => document.body.classList.contains("gamecast-mode") &&
      document.querySelector("#gamecast-view")?.hidden === false &&
      !!document.querySelector("#gc-score-body")?.textContent.trim(), {timeout:10000});
    const live = await page.evaluate(() => ({
      event:window.PM_ENGINE.load()?.gamecastEvent,
      userTeamId:window.PM_ENGINE.load()?.gamecastUserTeamId,
      status:document.querySelector("#autoplay-status")?.textContent,
      screenVisible:document.querySelector("#gamecast-screen")?.getAttribute("aria-hidden")==="false"
    }));
    assert.equal(live.event,"all-star","el evento debe quedar en modo Juego de Estrellas");
    assert.equal(live.userTeamId,"allstar-B","el usuario de un club del Grupo B debe controlar al Grupo B");
    assert.equal(live.screenVisible,true,"la pantalla Gamecast debe abrirse");
    assert.match(live.status,/Partido en juego|Pausa en momento clave/,"la sesión debe quedar lista para avanzar en Gamecast");
    assert.deepEqual(errors,[],"el inicio del Juego de Estrellas no debe producir errores JavaScript");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Navegación: el menú inferior no duplica Más y Equipo U23 contiene sus subsecciones", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator('[data-view-target="equipo-u23"]').first().waitFor();
    const bottomLabels = await page.locator(".app-mobile-nav small").allTextContents();
    assert.deepEqual(bottomLabels,["Inicio","Plantilla","Staff","Liga","Buzón"]);
    await page.locator('.app-nav [data-view-target="equipo-u23"]').click();
    await page.locator('[data-u23-tab="employees"]').waitFor();
    const tabs = await page.locator("[data-u23-tab]").allTextContents();
    assert.deepEqual(tabs,["Plantilla U23","Empleados","Calendario y resultados","Clasificación liga U23","Estadísticas liga U23","Historial temporadas","Informes"]);
    assert.equal(await page.locator('.app-view[data-view="equipo-u23"]').evaluate(el=>el.classList.contains("active")),true);
    await page.locator('[data-u23-tab="roster"]').click();
    await page.locator(".academy-u23-summary").waitFor();
    const rosterHeaders = await page.locator("#u23-hub-content .league-table thead").first().innerText();
    assert.match(rosterHeaders,/JUGADOR\s+EDAD\s+POS\s+OVR\s+POT/i);
    assert.doesNotMatch(rosterHeaders,/Estado|Desarrollo/);
    await page.locator('[data-u23-tab="calendar"]').click();
    await page.getByRole("heading",{name:"Próxima jornada U23"}).waitFor();
    await page.getByRole("heading",{name:"Resultados recientes U23"}).waitFor();
    assert.equal(await page.locator("#u23-hub-content section.panel").first().locator("tbody tr").count(),1,"el calendario debe mostrar solo el juego del club del usuario");
    await page.locator('[data-u23-tab="standings"]').click();
    await page.getByRole("heading",{name:"Clasificación de la liga"}).waitFor();
    const standingsHeaders = await page.locator("#u23-hub-content .league-table thead").first().innerText();
    assert.match(standingsHeaders,/JJ\s+JG\s+JP\s+PCT/i);
    assert.doesNotMatch(standingsHeaders,/CA|CP|Dif/);
    assert.ok(await page.locator(".u23-team-identity .team-crest").count()>0,"la clasificación debe mostrar escudos");
    await page.locator("[data-u23-team]").first().click();
    await page.getByRole("heading",{name:"Jugadores del equipo"}).waitFor();
    const rivalPlayer = page.locator("#profile-content [data-u23-player]").first();
    await rivalPlayer.waitFor();
    await rivalPlayer.click();
    await page.getByRole("heading",{name:/./}).filter({hasText:/./}).last().waitFor();
    assert.match(await page.locator("#profile-content").innerText(),/OVR|Habilidades|Estadísticas de temporada/);
    await page.locator("#profile-close").click();
    await page.locator('[data-u23-tab="stats"]').click();
    await page.getByRole("heading",{name:"Estadísticas de la liga U23"}).waitFor();
    await page.getByText("Top 10 · Promedio",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Jonrones"}).click();
    await page.getByText("Top 10 · Jonrones").waitFor();
    assert.equal(await page.getByRole("heading",{name:"Estadísticas individuales U23"}).count(),0);
    await page.locator('[data-u23-tab="employees"]').click();
    await page.getByRole("heading",{name:"Empleados del Equipo U23"}).waitFor();
    assert.equal(await page.locator(".academy-u23-summary").count(),0,"el resumen de plantilla solo debe aparecer en Plantilla U23");
    assert.equal(await page.locator("#manager-info").count(),0,"el manager no debe aparecer duplicado en la tarjeta de franquicia");
    assert.equal(await page.locator(".app-competitive-summary").count(),0,"el resumen competitivo duplicado no debe aparecer");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Navegación: vistas exclusivas y paneles de Finanzas/Mercado estables tras renderizar", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.evaluate(() => {
      const state=PM_ENGINE.newState();
      if(!state.userTeamId)state.userTeamId=state.teams[0].id;
      PM_ENGINE.economyReady(state);
      if(!PM_ENGINE.save(state))throw new Error("No se pudo guardar la partida de navegación");
    });
    await page.reload({waitUntil:"networkidle"});

    const activeViews=()=>page.locator(".app-view.active").evaluateAll(items=>items.map(item=>item.dataset.view));
    await page.locator('.app-nav [data-view-target="equipo-u23"]').click();
    assert.deepEqual(await activeViews(),["equipo-u23"],"Equipo U23 debe ser la única vista activa");

    await page.locator('.app-nav [data-view-target="finanzas"]').click();
    assert.deepEqual(await activeViews(),["finanzas"],"Finanzas debe desactivar también las vistas dinámicas");
    await page.locator(".app-view[data-view='finanzas'] .finance-balance").waitFor({state:"visible"});
    assert.equal(await page.locator(".app-view[data-view='finanzas'] .app-market-card").isVisible(),false,"el mercado no debe aparecer en Finanzas");

    await page.locator('.app-nav [data-view-target="inicio"]').click();
    assert.deepEqual(await activeViews(),["inicio"],"Inicio debe ser la única vista activa");
    await page.locator(".app-view[data-view='inicio'] #board-expectations").waitFor({state:"visible"});

    await page.locator('.app-nav [data-view-target="liga"]').click();
    assert.deepEqual(await activeViews(),["liga"],"Liga debe ser la única vista activa");
    await page.locator(".app-view[data-view='liga'] #club-museum").waitFor({state:"visible"});
    await page.locator(".app-view[data-view='liga'] #club-rivalries").waitFor({state:"visible"});

    await page.locator('.app-nav [data-view-target="mercado"]').click();
    assert.deepEqual(await activeViews(),["mercado"],"Mercado debe ser la única vista activa");
    const marketCard=page.locator(".app-view[data-view='mercado'] .app-market-card");
    await marketCard.waitFor({state:"visible"});
    await page.locator(".app-view[data-view='mercado'] #club-scouting").waitFor({state:"visible"});
    const marketFilter=page.locator("#market-position-filter");
    await marketFilter.waitFor({state:"visible"});
    await marketFilter.selectOption("SP");
    assert.equal(await marketFilter.inputValue(),"SP","el filtro de posición debe conservar su selección al reconstruir el panel");
    await marketCard.waitFor({state:"visible"});
    assert.equal(await page.locator(".app-view[data-view='mercado'] .finance-balance").isVisible(),false,"el mercado no debe mostrar el balance financiero");

    await page.locator('.app-nav [data-view-target="finanzas"]').click();
    assert.deepEqual(await activeViews(),["finanzas"],"volver a Finanzas debe apagar Mercado");
    await page.locator(".app-view[data-view='finanzas'] .finance-balance").waitFor({state:"visible"});
    assert.equal(await page.locator(".app-view[data-view='finanzas'] .app-market-card").isVisible(),false,"el mercado debe seguir oculto al regresar a Finanzas");
    assert.deepEqual(errors,[],"la navegación y los renderizados no deben producir errores JavaScript");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test("Dashboard: se actualiza mediante el evento de renderizado sin MutationObserver", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#dashboard-roster-summary").waitFor();
    const updated = await page.evaluate(() => {
      const NativeMutationObserver = window.MutationObserver;
      try {
        window.MutationObserver = class {
          constructor() { throw new Error("El dashboard no debe depender de MutationObserver"); }
        };
        document.querySelector("#roster-summary").textContent = "Evento de renderizado verificado";
        window.dispatchEvent(new Event("pomares-state-rendered"));
        return document.querySelector("#dashboard-roster-summary")?.textContent;
      } finally {
        window.MutationObserver = NativeMutationObserver;
      }
    });
    assert.equal(updated,"Evento de renderizado verificado");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Importación: rechaza IDs de jugador compartidos entre equipos y conserva la partida", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    const fixture = await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      const originalTeam = state.teams[0];
      const originalPlayer = originalTeam.players[0];
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo guardar la partida de referencia");
      const imported = JSON.parse(JSON.stringify(state));
      imported.teams[1].players[0].id = originalPlayer.id;
      imported.teams[1].players[0].name = originalPlayer.name;
      return {savedTeamId:state.userTeamId, savedPlayerId:originalPlayer.id, imported};
    });
    page.on("dialog", dialog => dialog.accept());
    await page.locator("#import-save-file").setInputFiles({
      name:"partida-duplicada.json",
      mimeType:"application/json",
      buffer:Buffer.from(JSON.stringify(fixture.imported))
    });
    await page.waitForFunction(() => /aparece en más de un equipo/.test(document.querySelector("#game-result")?.textContent||""));
    const after = await page.evaluate(() => {
      const loaded = PM_ENGINE.load();
      return {teamId:loaded.userTeamId, playerId:loaded.teams[0].players[0].id};
    });
    assert.equal(after.teamId,fixture.savedTeamId,"la importación inválida no debe reemplazar el equipo guardado");
    assert.equal(after.playerId,fixture.savedPlayerId,"la importación inválida no debe reemplazar los jugadores guardados");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});




test("Importación: rechaza calendarios desequilibrados y conserva la partida", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    const fixture = await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo guardar la partida de referencia");
      const imported = JSON.parse(JSON.stringify(state));
      const first = imported.schedule[0][0], second = imported.schedule[0][1];
      const away = first.away;
      first.away = second.away;
      second.away = away;
      return {savedTeamId:state.userTeamId, imported};
    });
    page.on("dialog", dialog => dialog.accept());
    await page.locator("#import-save-file").setInputFiles({
      name:"partida-calendario-desequilibrado.json",
      mimeType:"application/json",
      buffer:Buffer.from(JSON.stringify(fixture.imported))
    });
    await page.waitForFunction(() => /equilibrio de enfrentamientos y localías/.test(document.querySelector("#game-result")?.textContent||""));
    const after = await page.evaluate(() => PM_ENGINE.load().userTeamId);
    assert.equal(after,fixture.savedTeamId,"un calendario inválido no debe reemplazar la partida guardada");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Seguridad UI: los campos importados del bullpen y plantilla se renderizan como texto", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    const payload = '<img src=x onerror="window.__xss=1">';
    const fixture = await page.evaluate((value) => {
      const state = PM_ENGINE.newState();
      const club = state.teams.find(team => team.id === state.userTeamId);
      const pitcher = club.players.find(player => player.role === "pitcher");
      const batter = club.players.find(player => player.role === "position");
      if (!pitcher || !batter) throw new Error("La plantilla de prueba necesita un lanzador y un bateador");
      club.bullpen = [pitcher.id];
      pitcher.position = value;
      batter.potential = value;
      return state;
    },payload);
    page.on("dialog", dialog => dialog.accept());
    await page.locator("#import-save-file").setInputFiles({
      name:"partida-xss.json",
      mimeType:"application/json",
      buffer:Buffer.from(JSON.stringify(fixture))
    });
    await page.waitForFunction(() => /Partida importada correctamente/.test(document.querySelector("#game-result")?.textContent||""));
    const bullpen = await page.evaluate(() => ({
      injectedImages:document.querySelectorAll("#bullpen img").length,
      payloadText:document.querySelector("#bullpen").textContent.includes('<img src=x onerror="window.__xss=1">'),
      executed:window.__xss===1
    }));
    assert.equal(bullpen.injectedImages,0,"la posición importada no debe crear elementos HTML");
    assert.equal(bullpen.payloadText,true,"la posición importada debe mostrarse como texto literal");
    assert.equal(bullpen.executed,false,"la posición importada no debe ejecutar atributos de evento");
    await page.locator('[data-view-target="plantilla"]').first().click();
    const roster = await page.evaluate(() => ({
      injectedImages:document.querySelectorAll("#roster img").length,
      payloadText:document.querySelector("#roster").textContent.includes('<img src=x onerror="window.__xss=1">'),
      executed:window.__xss===1
    }));
    assert.equal(roster.injectedImages,0,"el potencial importado no debe crear elementos HTML");
    assert.equal(roster.payloadText,true,"el potencial importado debe mostrarse como texto literal");
    assert.equal(roster.executed,false,"el potencial importado no debe ejecutar atributos de evento");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Franquicia: permite elegir otro equipo al iniciar una nueva carrera", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo preparar la carrera existente");
    });
    await page.reload({waitUntil:"networkidle"});
    const selector = page.locator("#team-select");
    await page.waitForFunction(() => document.querySelector("#team-select")?.hidden === true);
    const originalTeam = await selector.inputValue();
    await page.locator("#new-game").evaluate(element=>element.click());
    await page.waitForFunction(() => document.querySelector("#team-select")?.hidden === false);
    await selector.selectOption({index:7});
    const chosenTeam = await selector.inputValue();
    const chosenTeamName = await selector.locator("option:checked").innerText();
    assert.notEqual(chosenTeam,originalTeam,"la prueba debe seleccionar una franquicia distinta");
    page.once("dialog",dialog=>dialog.accept());
    await page.locator("#new-game").evaluate(element=>element.click());
    await page.waitForFunction(id => window.PM_CURRENT_STATE?.userTeamId === id,chosenTeam);
    assert.equal(await selector.isHidden(),true,"el selector debe volver a ocultarse al iniciar la carrera");
    assert.equal(await page.locator("#selected-club-name").innerText(),chosenTeamName,"la interfaz debe mostrar la franquicia elegida");
    assert.equal(await page.evaluate(()=>PM_CURRENT_STATE.round),0,"la nueva carrera debe comenzar sin partidos jugados");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test("Importación: un fallo de almacenamiento no bloquea los guardados posteriores", {timeout:60000}, async () => {
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port,{waitUntil:"networkidle"});
    await page.locator("#team-select").waitFor();
    await page.evaluate(() => {
      const state = PM_ENGINE.newState();
      if (!PM_ENGINE.save(state)) throw new Error("No se pudo guardar la partida inicial");
      window.__originalSetItem = Storage.prototype.setItem;
      window.__failNextSave = true;
      Storage.prototype.setItem = function(key,value) {
        if (key === "pomares-manager-v1" && window.__failNextSave) {
          window.__failNextSave = false;
          throw new DOMException("Quota exceeded","QuotaExceededError");
        }
        return window.__originalSetItem.call(this,key,value);
      };
    });
    page.on("dialog", dialog => dialog.accept());
    await page.locator("#import-save-file").setInputFiles({
      name:"partida-valida.json",mimeType:"application/json",
      buffer:Buffer.from(await page.evaluate(() => JSON.stringify(PM_ENGINE.newState())))
    });
    await page.waitForFunction(() => /No se pudo guardar la importación/.test(document.querySelector("#game-result")?.textContent||""));
    await page.evaluate(() => { Storage.prototype.setItem = window.__originalSetItem; });
    const before = await page.evaluate(() => PM_ENGINE.load().round);
    await page.locator("#simulate-day").click();
    await page.waitForFunction(previous => PM_ENGINE.load()?.round === previous + 1,before);
    assert.equal(await page.evaluate(() => PM_ENGINE.load().round),before+1,
      "un fallo puntual al importar no debe bloquear el guardado de acciones posteriores");
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
