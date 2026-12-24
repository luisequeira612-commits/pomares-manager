// @ts-check
/* Configuración central de Pomares Manager. Sin dependencias ni compilación. */
(() => {
 const MAX_FACILITY_LEVEL=10;
 const clampLevel=(/** @type {number} */ value)=>Math.max(1,Math.min(MAX_FACILITY_LEVEL,Number(value)||1));
 const academyCosts=Object.freeze([0,0,300000,450000,700000,1050000,1550000,2300000,3400000,5000000,7500000]);
 const trainingCosts=Object.freeze([0,0,350000,500000,750000,1100000,1650000,2450000,3650000,5400000,8100000]);
 const facilities=Object.freeze({
  maxLevel:MAX_FACILITY_LEVEL,academyCosts,trainingCosts,
  academyMean:(/** @type {number} */ value)=>65+(clampLevel(value)-1)*10/9,
  academyEliteChance:(/** @type {number} */ value)=>.005+(clampLevel(value)-1)*.025/9,
  prospectCount:(/** @type {number} */ value)=>Math.round(2+(clampLevel(value)-1)/3),
  fieldBonus:(/** @type {number} */ value)=>.5*Math.pow((clampLevel(value)-1)/9,.72),
  attainmentMean:(/** @type {number} */ value)=>.85+(clampLevel(value)-1)*.12/9,
  baseDevelopmentRate:.18,randomDevelopmentMin:.7,randomDevelopmentMax:1.3,aiLevelMin:5,aiLevelMax:7
 });
 window.PM_CONFIG=Object.freeze({
  TOTAL_TEAMS:20,
  GAMES_PER_SEASON:152,
  GAMES_PER_SERIES:4,
  SERIES_PER_SEASON:38,
  SERIES_BEFORE_BREAK:19,
  MAX_FACILITY_LEVEL,
  BASE_STADIUM_CAPACITY:5000,
  LOCAL_STORAGE_KEY:"pomares-manager-v1",
  MAX_ARCHIVE_ENTRIES:100,
  FACILITIES:facilities
 });
})();
