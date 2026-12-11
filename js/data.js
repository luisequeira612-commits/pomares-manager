/* Datos provisionales: nombres y ratings requieren validación frente a la temporada oficial. */
(() => {
const names=["Managua","León","Chinandega","Masaya","Granada","Rivas","Carazo","Boaco","Chontales","Matagalpa","Estelí","Nueva Segovia","Madriz","Jinotega","Río San Juan","Costa Caribe","Las Minas","Zelaya Central","Nueva Guinea","Chontales B"];
window.PM_DATA={season:2027,teams:names.map((name,i)=>({id:"club-"+(i+1),name,strength:64+(i*7)%19}))};
})();