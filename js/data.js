// @ts-check
/* Equipos participantes del Pomares 2026 usados como base de franquicias.
   La distribución en grupos es una propuesta del modo carrera, no la oficial. */
(() => {
const teams=(/** @type {Array<[string, string, string, number, number]>} */ ([
["boaco","Boaco","A",69,0],
["boer","Bóer","A",82,1],
["carazo","Carazo","B",70,2],
["caribe-norte","Caribe Norte","B",73,3],
["caribe-sur","Caribe Sur","A",75,4],
["chinandega","Chinandega","B",78,5],
["chontales","Chontales","A",72,6],
["dantos","Dantos","B",84,7],
["esteli","Estelí","A",74,8],
["granada","Granada","A",76,9],
["jinotega","Jinotega","A",70,10],
["las-minas","Las Minas","A",68,11],
["leon","León","B",77,12],
["madriz","Madriz","B",67,13],
["masaya","Masaya","A",73,14],
["matagalpa","Matagalpa","B",80,15],
["nueva-segovia","Nueva Segovia","B",68,16],
["rio-san-juan","Río San Juan","B",66,17],
["rivas","Rivas","A",79,18],
["zelaya-central","Zelaya Central","B",71,19]
])).map(([id,name,group,strength,crestIndex])=>({id:"club-"+id,name,group,strength,crestIndex}));
window.PM_DATA={season:2027,teams};
})();