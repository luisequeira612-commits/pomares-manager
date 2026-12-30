/**
 * Domain contracts for the existing Pomares Manager runtime.
 * Fields added by save normalization or optional subsystems remain optional
 * so older version-2 saves can be represented without pretending they are complete.
 */

type PlayerRole = "pitcher" | "position";
type Handedness = "D" | "Z" | "A";
type TeamGroup = "A" | "B";
type TeamStrategy = "balanced" | "aggressive" | "defensive" | "development";
type ManagerStatus = "active" | "dismissed" | "retired";

interface PlayerAttributes {
  contact?: number;
  power?: number;
  speed?: number;
  defense?: number;
  velocity?: number;
  control?: number;
  movement?: number;
  stamina?: number;
  [attribute: string]: number | undefined;
}

interface PitchType {
  id: string;
  label: string;
  velocityOffset?: number;
  control?: number;
  movement?: number;
  mastery?: number;
}

interface Player {
  id: string;
  name: string;
  position: string;
  role: PlayerRole;
  age: number;
  overall: number;
  potential: number;
  bats?: Handedness;
  throws?: Handedness;
  attributes: PlayerAttributes;
  number?: number;
  salary?: number;
  contractYears?: number;
  developmentRate?: number;
  workEthic?: number;
  developmentFocus?: string | null;
  developmentCeiling?: number;
  developmentCeilingLevel?: number;
  pitchingFatigue?: number;
  injury?: string | null;
  injured?: boolean;
  status?: string;
  pitchRepertoire?: PitchType[];
  careerStats?: Record<string, number>;
  seasonHistory?: Record<string, unknown>[];
  seasonTeamGames?: Record<string, number>;
  recentFormGames?: Record<string, unknown>[];
  awards?: Record<string, unknown>[];
  [field: string]: unknown;
}

interface PlayerStatLine {
  [stat: string]: number;
}

interface Stadium {
  id: string;
  name: string;
  baseCapacity: number;
  capacity?: number;
  upgradeLevel?: number;
}

interface FinanceHistoryEntry {
  [field: string]: string | number | boolean | null | undefined;
}

interface Finance {
  cash: number;
  stadiumLevel: number;
  academyLevel: number;
  trainingLevel: number;
  capacity: number;
  ticketPrice: number;
  lifetimeRevenue: number;
  lifetimeExpenses: number;
  financialHistory: FinanceHistoryEntry[];
  currentSeason: FinanceHistoryEntry | null;
  postseasonHistory: FinanceHistoryEntry[];
  currentPostseason: FinanceHistoryEntry | null;
  lastAwardedSeason: number | null;
  contractHistory?: FinanceHistoryEntry[];
}

interface ManagerSkills {
  bullpenManagement: number;
  offensiveStrategy: number;
  playerDevelopment: number;
  [skill: string]: number;
}

interface ManagerCareer {
  games: number;
  wins: number;
  losses: number;
  championships: number;
  seasonsManaged: number[];
  championshipSeasons: number[];
  boardObjectives?: Record<string, unknown>[];
}

interface ManagerObjective {
  targetRank: number;
  competition: string;
  season: number;
}

interface ManagerProfile {
  type: string;
  label: string;
  level: string;
  summary: string;
  rating: number;
}

interface Manager {
  id: string;
  name: string;
  age: number;
  retirementAge: number;
  appointedSeason: number;
  status: ManagerStatus;
  skills: ManagerSkills;
  objective: ManagerObjective;
  career: ManagerCareer;
  profile?: ManagerProfile;
}

interface Team {
  id: string;
  name: string;
  group: TeamGroup | string;
  strength: number;
  crestIndex: number;
  stadiumId?: string;
  stadium?: Stadium;
  wins: number;
  losses: number;
  runsFor: number;
  runsAgainst: number;
  headToHead: Record<string, number>;
  strategy: string;
  popularity: number;
  players: Player[];
  lineup: string[];
  bench: string[];
  fielding: Record<string, string | undefined>;
  removedPlayers: string[];
  rotation: string[];
  bullpen: string[];
  nextStarter: number;
  playerStats: Record<string, PlayerStatLine>;
  finance?: Finance;
  currentManager?: Manager;
  managerSequence?: number;
  retiredNumbers?: number[];
  reservedNumbers?: number[];
  scoutingReports?: Record<string, unknown>[];
  [field: string]: unknown;
}

interface TeamSeed {
  id: string;
  name: string;
  group: TeamGroup | string;
  strength: number;
  crestIndex: number;
}

interface ScheduledGame {
  home: string;
  away: string;
  series: number;
  game: number;
  date?: string | null;
  startTime?: string;
}

type Schedule = ScheduledGame[][];

interface GamecastRunner {
  id: string;
  [field: string]: unknown;
}

interface HalfInningState {
  outs?: number;
  bases: Array<GamecastRunner | null>;
  unearnedRunners?: string[];
  [field: string]: unknown;
}

interface PitchingTeamState {
  pitcherId?: string;
  rotationIndex?: number;
  pitches?: number;
  pitchesByPitcher?: Record<string, number>;
  used?: string[];
  saveCandidate?: string | null;
  outsByPitcher?: Record<string, number>;
  runnerPitcherIds?: Record<string, string>;
  [field: string]: unknown;
}

interface GameSession {
  homeId: string;
  awayId: string;
  lineupSnapshots?: Record<string, { lineup: string[]; fielding: Record<string, string> }>;
  roundNumber?: number;
  date?: string | null;
  startTime?: string;
  homeRuns?: number;
  awayRuns?: number;
  inning?: number;
  half?: "T" | "B";
  linescore?: Record<string, unknown>[];
  appeared?: string[];
  pitchingState?: Record<string, PitchingTeamState>;
  userTeamId?: string | null;
  postseason?: boolean;
  eliminationGame?: boolean;
  halfState?: HalfInningState;
  pendingAtBat?: Record<string, unknown> | null;
  result?: Record<string, unknown> | null;
  [field: string]: unknown;
}

interface StaffSkills {
  leadership?: number;
  negotiation?: number;
  talentEvaluation?: number;
  playerDevelopment?: number;
  offensiveStrategy?: number;
  bullpenManagement?: number;
  defensiveCoaching?: number;
  recruitment?: number;
  [skill: string]: number | undefined;
}

type StaffRole =
  | "fieldManager" | "pitchingCoach" | "developmentDirector" | "sportingDirector"
  | "u23Manager" | "u23PitchingCoach" | "u23HittingCoach" | "u23DefenseCoach"
  | "academyDirector";

interface StaffEmployee {
  id: string;
  name: string;
  age: number;
  role: StaffRole | string;
  roleLabel: string;
  reputation: number;
  skills: StaffSkills;
  specialty: string;
  philosophy: string;
  annualSalary: number;
  contractYears: number;
  appointedSeason: number;
  experience: number;
  career: { seasons: number; decisions: number; successfulDecisions: number };
}

interface StaffDelegation {
  firstTeam: Record<string, string | null>;
  u23: Record<string, string | null>;
}

interface Staff {
  employees: StaffEmployee[];
  delegation: StaffDelegation;
  assignments: { firstTeam: Record<string, string>; u23: Record<string, string> };
  history: Record<string, unknown>[];
}

interface AcademyProspect extends Player {
  status: string;
  signedSeason: number | null;
  joinedSeason: number;
  development: { focus: string | null; lastOverall: number; history: Record<string, unknown>[] };
  stats: PlayerStatLine;
  seasonStats: PlayerStatLine;
  isElite: boolean;
}

interface AcademyIntake {
  season: number;
  candidates: AcademyProspect[];
  signedIds: string[];
  signedCount: number;
  report: { director: string; evaluationSkill: number; recruitmentSkill: number };
}

interface Academy {
  roster: AcademyProspect[];
  annualIntakes: AcademyIntake[];
  reports: Record<string, unknown>[];
  released: AcademyProspect[];
  promoted: AcademyProspect[];
  lastIntakeSeason: number | null;
}

interface StaffClubData {
  staff: Staff;
  academy: Academy;
}

interface Facilities {
  maxLevel: number;
  academyCosts: readonly number[];
  trainingCosts: readonly number[];
  academyMean: (level: number) => number;
  academyEliteChance: (level: number) => number;
  prospectCount: (level: number) => number;
  fieldBonus: (level: number) => number;
  attainmentMean: (level: number) => number;
  baseDevelopmentRate: number;
  randomDevelopmentMin: number;
  randomDevelopmentMax: number;
  aiLevelMin: number;
  aiLevelMax: number;
}

interface AppConfig {
  TOTAL_TEAMS: number;
  GAMES_PER_SEASON: number;
  GAMES_PER_SERIES: number;
  SERIES_PER_SEASON: number;
  SERIES_BEFORE_BREAK: number;
  MAX_FACILITY_LEVEL: number;
  BASE_STADIUM_CAPACITY: number;
  LOCAL_STORAGE_KEY: string;
  MAX_ARCHIVE_ENTRIES: number;
  FACILITIES: Facilities;
}

interface SaveState {
  version: 2;
  season: number;
  teams: Team[];
  schedule: Schedule;
  round: number;
  played: Record<string, unknown>;
  roundSessions?: GameSession[];
  gameSession?: GameSession | null;
  userTeamId: string;
  economy: Finance;
  records?: { players: Record<string, unknown>; teams: Record<string, unknown> };
  managerArchive?: Record<string, unknown>[];
  midseasonBreak?: Record<string, unknown> | null;
  derbyHistory?: Record<string, unknown>[];
  allStarHistory?: Record<string, unknown>[];
  championsHistory?: Record<string, unknown>[];
  retiredPlayers?: Record<string, unknown>[];
  rivalries?: Record<string, unknown>[];
  freeAgents?: Player[];
  academyArchive?: Record<string, unknown>[];
  news?: Record<string, unknown>[];
  newsSequence?: number;
  staffSystem?: {
    clubs: Record<string, StaffClubData>;
    competition?: Record<string, unknown>;
  };
  [field: string]: unknown;
}

interface Window {
  PM_ENGINE_SCHEDULE: {
    create(deps: { APP_CONFIG: Pick<AppConfig, "TOTAL_TEAMS" | "SERIES_BEFORE_BREAK">; defaultSeason: () => number }): ScheduleCoreApi;
  };
  PM_ENGINE_FINANCE_CORE: {
    create(deps: { APP_CONFIG: AppConfig; clamp: (value: number, min: number, max: number) => number }): FinanceCoreApi;
  };
  PM_RANDOM: {
    next(): number;
    withSeed<T>(seed: number, callback: () => T): T;
  };
  PM_DATA: { season: number; teams: TeamSeed[] };
  PM_CONFIG: AppConfig;
  PM_ENGINE: {
    save(state: SaveState): boolean;
    load(): SaveState | null;
    saveStatus(): SaveStatus;
    sanitizeGameSessions(state: SaveState): { discarded: string[] };
    validateGameSessions(state: SaveState): boolean;
  };
}


/** Result of inspecting the version-2 save stored in localStorage. */
type SaveStatus =
  | { status: "empty" }
  | { status: "corrupt-json"; message: string }
  | { status: "invalid-structure"; message: string }
  | { status: "unavailable"; message: string }
  | { status: "valid"; gamecastDiscarded: string[] };

/** Import/export backup envelope; the state remains the version-2 domain shape. */
interface SaveBackupEnvelope {
  savedAt: string;
  state: SaveState;
}

/** Untrusted JSON at the persistence boundary must be validated before use. */
type UntrustedSaveData = unknown;
