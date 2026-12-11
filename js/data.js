/* Equipos participantes del Pomares 2026 usados como base de franquicias.
   La distribución en grupos es una propuesta del modo carrera, no la oficial. */
(() => {
const teams=[
["boaco","Boaco","A",69],
["boer","Bóer","A",82],
["carazo","Carazo","B",70],
["caribe-norte","Caribe Norte","B",73],
["caribe-sur","Caribe Sur","A",75],
["chinandega","Chinandega","B",78],
["chontales","Chontales","A",72],
["dantos","Dantos","B",84],
["esteli","Estelí","A",74],
["granada","Granada","A",76],
["jinotega","Jinotega","A",70],
["las-minas","Las Minas","A",68],
["leon","León","B",77],
["madriz","Madriz","B",67],
["masaya","Masaya","A",73],
["matagalpa","Matagalpa","B",80],
["nueva-segovia","Nueva Segovia","B",68],
["rio-san-juan","Río San Juan","B",66],
["rivas","Rivas","A",79],
["zelaya-central","Zelaya Central","B",71]
].map(([id,name,group,strength])=>({id:"club-"+id,name,group,strength}));
window.PM_DATA={season:2027,teams};
})();