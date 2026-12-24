/* Cálculos y consultas estadísticas de la liga.
   IP se almacena como outs (IPouts) para evitar errores con tercios de entrada. */
interface StatsLine { [stat: string]: number; }
interface StatsPlayer { id: string; name: string; role: "pitcher" | "position"; seasonTeamGames?: Record<string, number>; }
interface StatsTeam { id: string; name: string; players: StatsPlayer[]; wins: number; losses: number; runsFor?: number; runsAgainst?: number; playerStats?: Record<string, StatsLine>; }
interface TeamSplit { teamId: string; teamName: string; stats: StatsLine; }
interface PlayerRow { player: StatsPlayer; team: StatsTeam; stats: StatsLine; teamGames: number; teamSplits: TeamSplit[]; }
interface LeaderRow extends StatsPlayer { teamId: string; teamName: string; teamSplits: TeamSplit[]; value: number; rawStats: StatsLine; }
interface TeamTotals { [key: string]: number | string | undefined; AVG?: number; ERA?: number; IP?: string; games?: number; G?: number; W?: number; L?: number; PCT?: number; RS?: number; RA?: number; DIF?: number; IPouts?: number; AB?: number; }
interface TeamLeaderRow { teamId: string; teamName: string; value: number | string; stats: TeamTotals; }
interface PlayerRecord { metric: string; label: string; value: number; playerId: string; playerName: string; teamId: string | null; teamName: string; teamSplits: TeamSplit[]; season: number; }
interface TeamRecord { metric: string; label: string; value: number; teamId: string; teamName: string; season: number; }
interface RecordBook { players: Record<string, PlayerRecord>; teams: Record<string, TeamRecord>; }
interface RecordEntry { playerId?: string; teamId?: string; value?: number; season?: number; }
interface StatsApi {
 battingAverage: (stats?: {AB?: number;H?: number} | null) => number;
 earnedRunAverage: (stats?: {IPouts?: number;ER?: number} | null) => number;
 innings: (stats?: {IPouts?: number} | null) => string;
 playerRows: (teams: StatsTeam[]) => PlayerRow[];
 teamTotals: (team: StatsTeam) => TeamTotals;
 leaderboard: (teams: StatsTeam[], metric: string) => LeaderRow[];
 teamLeaderboard: (teams: StatsTeam[], metric: string) => TeamLeaderRow[];
 updateRecords: (book: RecordBook | null | undefined, teams: StatsTeam[], season: number) => RecordBook;
 recordChanged: (previous: RecordEntry | null | undefined, current: RecordEntry | null | undefined, kind?: string) => boolean;
 battingMetrics: string[];
 pitchingMetrics: string[];
}
interface Window { PM_STATS: StatsApi; }
(() => {
 const battingMetrics=["AVG","H","HR","2B","3B","SB","CS","RBI","R","BB","SO","TB","SF","SH","E","PO","A"];
 const pitchingMetrics=["ERA","W","L","SV","SO_pitch","IPouts","ER","HA","HR_allowed","BB_allowed"];
 const battingAverage=(s?: {AB?: number;H?: number} | null): number => s&&s.AB!>0?s.H!/s.AB!:0;
 const innings=(s?: {IPouts?: number} | null): string => Math.floor((s?.IPouts||0)/3)+"."+(Math.max(0,s?.IPouts||0)%3);
 const earnedRunAverage=(s?: {IPouts?: number;ER?: number} | null): number => s&&s.IPouts!>0?(s.ER!*27)/s.IPouts!:0;
 const sum=(stats: StatsLine[],key: string): number => stats.reduce((n,s)=>n+(Number(s?.[key])||0),0);
 function playerRows(teams: StatsTeam[]): PlayerRow[] {
  return teams.flatMap(team=>team.players.map(player=>{
   const lines=teams.map(club=>club.playerStats?.[player.id]||{}),keys=new Set(lines.flatMap(line=>Object.keys(line))),stats: StatsLine={};
   keys.forEach(key=>stats[key]=sum(lines,key));
   const tracked=player.seasonTeamGames||{},teamGames=teams.reduce((total,club)=>{
    if(Object.prototype.hasOwnProperty.call(tracked,club.id))return total+Math.max(0,Number(tracked[club.id])||0);
    const line=club.playerStats?.[player.id];
    return total+(line&&Object.values(line).some(value=>Number(value)>0)?(Number(club.wins)||0)+(Number(club.losses)||0):0);
   },0);
   const teamSplits=teams.filter(club=>club.playerStats?.[player.id]&&Object.values(club.playerStats[player.id]).some(value=>Number(value)>0)).map(club=>({teamId:club.id,teamName:club.name,stats:{...club.playerStats![player.id]}}));
   return {player,team,stats,teamGames,teamSplits};
  }));
 }
 function teamTotals(team: StatsTeam): TeamTotals {
  const rows=Object.values(team.playerStats||{}),totals: TeamTotals={};
  for(const key of ["G","PA","AB","H","HR","2B","3B","SB","CS","RBI","R","BB","SO","TB","SF","SH","E","PO","A","IPouts","ER","UER","W","L","SV","SO_pitch","HA","HR_allowed","BB_allowed"])totals[key]=sum(rows,key);
  totals.AVG=battingAverage(totals);
  totals.ERA=earnedRunAverage(totals);
  totals.IP=innings(totals);
  totals.games=team.wins+team.losses;
  totals.G=totals.games;totals.W=team.wins||0;totals.L=team.losses||0;
  totals.PCT=totals.games?totals.W/totals.games:0;
  totals.RS=Number(team.runsFor)||0;totals.RA=Number(team.runsAgainst)||0;totals.DIF=totals.RS-totals.RA;
  return totals;
 }
 function leaderboard(teams: StatsTeam[],metric: string): LeaderRow[] {
  const pitching=pitchingMetrics.includes(metric);
  const rows=playerRows(teams).filter(x=>pitching?x.player.role==="pitcher":x.player.role==="position");
  const eligible=rows.filter(({teamGames,stats})=>{
   const games=teamGames;
   if(metric==="AVG")return stats.PA>=Math.ceil(games*3.1)&&(Number(stats.AB)||0)>0;
   if(metric==="ERA")return stats.IPouts>0&&stats.IPouts>=games*3;
   return (Number(stats[metric])||0)>0;
  }).map(({player,team,stats,teamSplits})=>({...player,teamId:team.id,teamName:teamSplits.length>1?"Varios equipos":team.name,teamSplits,value:metric==="AVG"?battingAverage(stats):metric==="ERA"?earnedRunAverage(stats):Number(stats[metric])||0,rawStats:stats}));
  const lower=metric==="ERA";
  return eligible.sort((a,b)=>lower?a.value-b.value:b.value-a.value||a.name.localeCompare(b.name));
 }
 function teamLeaderboard(teams: StatsTeam[],metric: string): TeamLeaderRow[] {
  return teams.map(team=>({teamId:team.id,teamName:team.name,value:teamTotals(team)[metric]||0,stats:teamTotals(team)}))
   .filter(row=>metric==="ERA"?Number(row.stats.IPouts)>0:metric==="AVG"?Number(row.stats.AB)>0:true)
   .sort((a,b)=>metric==="ERA"?Number(a.value)-Number(b.value):Number(b.value)-Number(a.value)||a.teamName.localeCompare(b.teamName));
 }
 const recordMetrics=[
  ["AVG","Mejor average de bateo","batting"],["H","Más hits","batting"],["HR","Más cuadrangulares","batting"],["E","Más errores defensivos de un jugador","fielding"],
  ["2B","Más dobles","batting"],["3B","Más triples","batting"],["SB","Más bases robadas","batting"],
  ["RBI","Más carreras impulsadas","batting"],["SO","Más ponches de un bateador","batting"],["SO_pitch","Más ponches de un lanzador","pitching"],
  ["W","Más victorias de un lanzador","pitching"],["SV","Más salvamentos","pitching"],["ERA","Mejor ERA","pitching"]
 ];
 const teamRecordMetrics=[["H","Más hits de un equipo"],["HR","Más cuadrangulares de un equipo"],["2B","Más dobles de un equipo"],["3B","Más triples de un equipo"],["SB","Más bases robadas de un equipo"],["R","Más carreras anotadas por un equipo"],["SO","Más ponches de un equipo"],["E","Más errores defensivos"],["PO","Más outs defensivos"],["A","Más asistencias defensivas"],["W","Más victorias de un equipo"],["AVG","Mejor average colectivo"],["ERA","Mejor ERA colectivo"]];
 function updateRecords(book: RecordBook | null | undefined,teams: StatsTeam[],season: number): RecordBook {
  const next=book||{players:{},teams:{}};
  next.players=next.players||{};next.teams=next.teams||{};
  for(const [metric,label] of recordMetrics){
   const rows=leaderboard(teams,metric);if(!rows.length)continue;
   const row=rows[0];if(metric==="AVG"&&row.rawStats.AB===0)continue;if(metric==="ERA"&&row.rawStats.IPouts===0)continue;if(metric!=="AVG"&&metric!=="ERA"&&Number(row.value)<=0)continue;
   const old=next.players[metric],better=!old||(metric==="ERA"?Number(row.value)<old.value:Number(row.value)>old.value);
   if(better)next.players[metric]={metric,label,value:row.value,playerId:row.id,playerName:row.name,teamId:row.teamId||null,teamName:row.teamName,teamSplits:Array.isArray(row.teamSplits)?row.teamSplits:[],season};
  }
  for(const [metric,label] of teamRecordMetrics){
   const rows=teamLeaderboard(teams,metric);if(!rows.length)continue;
   const row=rows[0],old=next.teams[metric];if(metric==="AVG"&&row.stats.AB===0)continue;if(metric==="ERA"&&row.stats.IPouts===0)continue;if(metric!=="AVG"&&metric!=="ERA"&&Number(row.value)<=0)continue;const better=!old||(metric==="ERA"?Number(row.value)<old.value:Number(row.value)>old.value);
   if(better)next.teams[metric]={metric,label,value:Number(row.value),teamId:row.teamId,teamName:row.teamName,season};
  }
  return next;
 }
 function recordChanged(previous: RecordEntry | null | undefined,current: RecordEntry | null | undefined,kind="player"): boolean {
  if(!current)return false;
  if(!previous)return true;
  const holderChanged=kind==="team"?current.teamId!==previous.teamId:current.playerId!==previous.playerId;
  return holderChanged||current.season!==previous.season||current.value!==previous.value;
 }
 window.PM_STATS={battingAverage,earnedRunAverage,innings,playerRows,teamTotals,leaderboard,teamLeaderboard,updateRecords,recordChanged,battingMetrics,pitchingMetrics};
})();
