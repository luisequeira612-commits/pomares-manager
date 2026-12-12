/* Configuración editable de Academia y Campo de Entrenamiento. Costos en C$. */
(() => {
 const academyCosts=[0,300000,450000,700000,1050000,1550000,2300000,3400000,5000000,7500000,11250000];
 const trainingCosts=[0,350000,500000,750000,1100000,1650000,2450000,3650000,5400000,8100000,12150000];
 const clampLevel=n=>Math.max(1,Math.min(10,Number(n)||1));
 window.PM_FACILITY_CONFIG={maxLevel:10,academyCosts,trainingCosts,academyMean:n=>65+(clampLevel(n)-1)*10/9,academyEliteChance:n=>.005+(clampLevel(n)-1)*.025/9,prospectCount:n=>Math.round(2+(clampLevel(n)-1)/3),fieldBonus:n=>.5*Math.pow((clampLevel(n)-1)/9,.72),attainmentMean:n=>.85+(clampLevel(n)-1)*.12/9,baseDevelopmentRate:.10,randomDevelopmentMin:.7,randomDevelopmentMax:1.3,aiLevelMin:5,aiLevelMax:7};
})();