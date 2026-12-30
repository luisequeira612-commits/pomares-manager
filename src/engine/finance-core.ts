/**
 * Shared stadium catalog and base club-finance normalization.
 * This module keeps the legacy engine's classic-script runtime contract.
 */
type FinanceCoreStadium = Stadium & {
  upgradeLevel: number;
  capacity: number;
  lastUpgradeSeason: number | null;
};

interface FinanceCoreApi {
  STADIUM_CATALOG: Record<string, Stadium>;
  TEAM_STADIUM_IDS: Record<string, string>;
  stadiumForTeam(teamId: string, stadiumLevel?: number, shared?: Record<string, FinanceCoreStadium>): FinanceCoreStadium | null;
  freshClubFinance(stadium?: Stadium | null): Finance;
  clubFinanceReady(club: Team): Finance;
  stadiumUpgradeCost(level: number): number;
  syncStadiumFinance(club: Team): Finance;
}

(() => {
  function create({ APP_CONFIG, clamp }: { APP_CONFIG: AppConfig; clamp: (value: number, min: number, max: number) => number }): FinanceCoreApi {
    // Capacidades de referencia definidas por el usuario para el universo del juego; no son aforos certificados.
    const STADIUM_CATALOG: Record<string, Stadium> = {
      "stadium-ernesto-incer-alvarez": { id: "stadium-ernesto-incer-alvarez", name: "Estadio Ernesto Incer Álvarez", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-nacional-soberania": { id: "stadium-nacional-soberania", name: "Estadio Nacional Soberanía", baseCapacity: 15000 },
      "stadium-pedro-selva": { id: "stadium-pedro-selva", name: "Estadio Pedro Selva", baseCapacity: 12000 },
      "stadium-jimmy-webster-palmer": { id: "stadium-jimmy-webster-palmer", name: "Estadio Jimmy Webster Palmer", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-glorias-costenas": { id: "stadium-glorias-costenas", name: "Estadio Glorias Costeñas", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-efrain-tijerino": { id: "stadium-efrain-tijerino", name: "Estadio Efraín Tijerino Mazariego", baseCapacity: 8000 },
      "stadium-carlos-guerra": { id: "stadium-carlos-guerra", name: "Estadio Carlos Guerra Colindres", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-rufo-marin": { id: "stadium-rufo-marin", name: "Estadio Rufo Marín", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-roque-tadeo-zavala": { id: "stadium-roque-tadeo-zavala", name: "Estadio Roque Tadeo Zavala", baseCapacity: 6000 },
      "stadium-moises-palacios": { id: "stadium-moises-palacios", name: "Estadio Moisés Palacios Escorcia", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-oncelo-martin": { id: "stadium-oncelo-martin", name: "Estadio Oncelo Martín Jackson", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-heroes-martires": { id: "stadium-heroes-martires", name: "Estadio Héroes y Mártires de Septiembre", baseCapacity: 8000 },
      "stadium-santiago": { id: "stadium-santiago", name: "Estadio Santiago", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-roberto-clemente": { id: "stadium-roberto-clemente", name: "Estadio Roberto Clemente", baseCapacity: 6000 },
      "stadium-chale-solis": { id: "stadium-chale-solis", name: "Estadio Chale Solís", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-glorias-del-deporte": { id: "stadium-glorias-del-deporte", name: "Estadio Glorias del Deporte", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-gabriel-aguirre": { id: "stadium-gabriel-aguirre", name: "Estadio Gabriel Aguirre Marín", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY },
      "stadium-yamil-rios": { id: "stadium-yamil-rios", name: "Estadio Yamil Ríos Ugarte", baseCapacity: 6000 },
      "stadium-san-luis": { id: "stadium-san-luis", name: "Estadio San Luis", baseCapacity: APP_CONFIG.BASE_STADIUM_CAPACITY }
    };
    const TEAM_STADIUM_IDS: Record<string, string> = {
      "club-boaco": "stadium-ernesto-incer-alvarez", "club-boer": "stadium-nacional-soberania",
      "club-carazo": "stadium-pedro-selva", "club-caribe-norte": "stadium-jimmy-webster-palmer",
      "club-caribe-sur": "stadium-glorias-costenas", "club-chinandega": "stadium-efrain-tijerino",
      "club-chontales": "stadium-carlos-guerra", "club-dantos": "stadium-nacional-soberania",
      "club-esteli": "stadium-rufo-marin", "club-granada": "stadium-roque-tadeo-zavala",
      "club-jinotega": "stadium-moises-palacios", "club-las-minas": "stadium-oncelo-martin",
      "club-leon": "stadium-heroes-martires", "club-madriz": "stadium-santiago",
      "club-masaya": "stadium-roberto-clemente", "club-matagalpa": "stadium-chale-solis",
      "club-nueva-segovia": "stadium-glorias-del-deporte", "club-rio-san-juan": "stadium-gabriel-aguirre",
      "club-rivas": "stadium-yamil-rios", "club-zelaya-central": "stadium-san-luis"
    };
    function stadiumForTeam(teamId: string, stadiumLevel = 0, shared: Record<string, FinanceCoreStadium> = {}): FinanceCoreStadium | null {
      const stadiumId = TEAM_STADIUM_IDS[teamId], base = STADIUM_CATALOG[stadiumId];
      if (!base) return null;
      if (!shared[stadiumId]) shared[stadiumId] = { ...base, upgradeLevel: 0, capacity: base.baseCapacity, lastUpgradeSeason: null };
      const stadium = shared[stadiumId];
      if (stadiumLevel > 0) {
        stadium.upgradeLevel = Math.max(Number(stadium.upgradeLevel) || 0, stadiumLevel);
        stadium.capacity = Math.min(50000, base.baseCapacity + stadium.upgradeLevel * 1000);
      }
      return stadium;
    }
    function freshClubFinance(stadium?: Stadium | null): Finance {
      return { cash: 2500000, stadiumLevel: Number(stadium?.upgradeLevel) || 0, academyLevel: 1, trainingLevel: 1, capacity: Number(stadium?.capacity) || Number(stadium?.baseCapacity) || APP_CONFIG.BASE_STADIUM_CAPACITY, ticketPrice: 120, lifetimeRevenue: 0, lifetimeExpenses: 0, financialHistory: [], currentSeason: null, postseasonHistory: [], currentPostseason: null, lastAwardedSeason: null };
    }
    function clubFinanceReady(club: Team): Finance {
      club.finance = club.finance && typeof club.finance === "object" ? club.finance : freshClubFinance(club.stadium);
      const f = club.finance;
      f.cash = Number(f.cash) || 0;
      f.stadiumLevel = Number(f.stadiumLevel) || Number(club.stadium?.upgradeLevel) || 0;
      f.academyLevel = clamp(Math.round(Number(f.academyLevel) || 1), 1, 10);
      f.trainingLevel = clamp(Math.round(Number(f.trainingLevel) || 1), 1, 10);
      f.ticketPrice = Number(f.ticketPrice) || 120;
      f.lifetimeRevenue = Number(f.lifetimeRevenue) || 0;
      f.lifetimeExpenses = Number(f.lifetimeExpenses) || 0;
      f.financialHistory = Array.isArray(f.financialHistory) ? f.financialHistory : [];
      f.postseasonHistory = Array.isArray(f.postseasonHistory) ? f.postseasonHistory : [];
      f.contractHistory = Array.isArray(f.contractHistory) ? f.contractHistory : [];
      f.currentPostseason = f.currentPostseason && typeof f.currentPostseason === "object" ? f.currentPostseason : null;
      return f;
    }
    function stadiumUpgradeCost(level: number): number {
      return Math.round(1200000 * Math.pow(1.5, Math.max(0, Number(level) || 0)));
    }
    function syncStadiumFinance(club: Team): Finance {
      const f = clubFinanceReady(club), stadium = club.stadium;
      if (!stadium) return f;
      f.stadiumLevel = Number(stadium.upgradeLevel) || 0;
      f.capacity = Math.min(50000, Number(stadium.baseCapacity || APP_CONFIG.BASE_STADIUM_CAPACITY) + f.stadiumLevel * 1000);
      stadium.capacity = f.capacity;
      return f;
    }
    return { STADIUM_CATALOG, TEAM_STADIUM_IDS, stadiumForTeam, freshClubFinance, clubFinanceReady, stadiumUpgradeCost, syncStadiumFinance };
  }
  window.PM_ENGINE_FINANCE_CORE = { create };
})();
