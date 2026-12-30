/**
 * Pure regular-season calendar construction.
 * Kept as a classic-script factory to preserve the legacy engine contract.
 */
type ScheduleCoreConfig = Pick<AppConfig, "TOTAL_TEAMS" | "SERIES_BEFORE_BREAK">;

interface ScheduleCoreTeam {
  id: string;
}

interface ScheduleCoreApi {
  seasonStartDate(season?: number): Date;
  schedule(teams: readonly ScheduleCoreTeam[], season?: number): Schedule;
}

(() => {
  function create({ APP_CONFIG, defaultSeason }: {
    APP_CONFIG: ScheduleCoreConfig;
    defaultSeason: () => number;
  }): ScheduleCoreApi {
    function seasonStartDate(season = defaultSeason()): Date {
      const date = new Date(Date.UTC(Number(season) || defaultSeason(), 1, 2));
      while (date.getUTCDay() !== 2) date.setUTCDate(date.getUTCDate() + 1);
      return date;
    }

    function schedule(teams: readonly ScheduleCoreTeam[], season = defaultSeason()): Schedule {
      const ids = teams.map(team => team.id), matchupRounds: Array<Array<{ a: string; b: string }>> = [], n = ids.length;
      if (n !== APP_CONFIG.TOTAL_TEAMS) throw new Error("El campeonato requiere exactamente " + APP_CONFIG.TOTAL_TEAMS + " equipos");
      const boer = "club-boer", dantos = "club-dantos";
      for (let r = 0; r < n - 1; r++) {
        const games: Array<{ a: string; b: string }> = [];
        for (let i = 0; i < n / 2; i++) {
          const x = ids[i], y = ids[n - 1 - i];
          games.push({ a: x, b: y });
        }
        matchupRounds.push(games);
        ids.splice(1, 0, ids.pop() as string);
      }
      const dates: Schedule = [], seasonStart = seasonStartDate(season), doubleRound = matchupRounds.concat(matchupRounds.slice().reverse());
      doubleRound.forEach((series, seriesIndex) => {
        for (let gameNo = 0; gameNo < 4; gameNo++) {
          const weekOffset = seriesIndex + (seriesIndex >= APP_CONFIG.SERIES_BEFORE_BREAK ? 1 : 0), gameDate = new Date(seasonStart.getTime() + (weekOffset * 7 + gameNo) * 86400000), dateLabel = gameDate.toISOString().slice(0, 10);
          const date = series.map((pair, i) => {
            const flip = gameNo % 2 === 1;
            const firstHome = (seriesIndex + i) % 2 === 0;
            let home = (firstHome !== flip) ? pair.a : pair.b;
            let away = home === pair.a ? pair.b : pair.a;
            const hasBoer = pair.a === boer || pair.b === boer;
            const hasDantos = pair.a === dantos || pair.b === dantos;
            if (hasBoer && hasDantos) home = gameNo % 2 === 0 ? boer : dantos;
            else if (hasBoer) home = gameNo % 2 === 0 ? boer : (pair.a === boer ? pair.b : pair.a);
            else if (hasDantos) home = gameNo % 2 === 1 ? dantos : (pair.a === dantos ? pair.b : pair.a);
            away = home === pair.a ? pair.b : pair.a;
            return { home, away, series: seriesIndex + 1, game: gameNo + 1, date: dateLabel, startTime: "18:00" };
          });
          dates.push(date);
        }
      });
      return dates;
    }

    return { seasonStartDate, schedule };
  }

  window.PM_ENGINE_SCHEDULE = { create };
})();
