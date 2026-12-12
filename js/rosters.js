/* Plantillas ficticias del modo carrera. Los nombres no representan personas reales
   ni atribuyen identidad cultural individual. Atributos, OVR y potencial: escala 0–100. */
(() => {
const firstNames=["Adrián","Ángel","Brandon","Carlos","Cristian","Daniel","David","Eduardo","Emmanuel","Erick","Esteban","Fernando","Francisco","Gabriel","Gerald","Henry","Isaac","Javier","Johan","Jonathan","José","Juan","Kevin","Luis","Manuel","Marcos","Mario","Miguel","Noel","Óscar","Pablo","Pedro","Rafael","Ramón","Ricardo","Roberto","Samuel","Sergio","Wilber","William","Abel","Alberto","Andrés","Anthony","Bryan","César","Dilan","Elias","Emanuel","Fabio","Gerson","Joel","Jorge","Josué","Leonel","Melvin","Orlando","René","Saúl","Víctor"];
const lastNames=["Acuña","Aguilar","Alvarado","Blandón","Brenes","Calero","Castillo","Cruz","Dávila","Delgado","Díaz","Espinoza","Flores","García","Gómez","González","Gutiérrez","Hernández","López","Luna","Martínez","Medina","Mendoza","Méndez","Morales","Moreno","Navarro","Obando","Ortega","Pérez","Ramírez","Reyes","Rivera","Rodríguez","Ruiz","Sánchez","Santos","Suárez","Torres","Vargas","Vásquez","Zamora","Barrera","Cáceres","Chavarría","Escobar","Galeano","Jarquín","Mairena","Pineda","Ramos","Ríos","Salazar","Téllez","Urbina","Valle","Zelaya","Wilson","Campbell","Bennett","Bowie","Hodgson","McLean","Sambola","Watson","Archbold","Forbes","Miller","Robinson","Thompson","Green","Dixon","Davis","Smith","Powell","Castro","Morris","Allen","Cunningham"];
const minasFirst=["Aubrey","Calvin","Denzel","Ethan","Jamal","Jermaine","Kendrick","Leroy","Malcolm","Marvin","Nathaniel","Rashad","Shawn","Tyrone","Wayne","Alvin","Darian","Elvin","Ian","Jared","Kenrick","Lester","Marlon","Owen","Randy","Roderick","Tavon","Winston","Yuri","Ariel","Brayan","Darwin","Elián","Jairo","Jhon","Leonardo","Nixon","Osman","Róger","Yader"];
const minasLast=["Bennett","Bowie","Campbell","Davis","Forbes","Green","Hodgson","McLean","Robinson","Sambola","Smith","Watson","Archbold","Miller","Powell","Thompson","Dixon","Allen","Cunningham","Wilson","Álvarez","Blandón","Castillo","Dixon","Gómez","Hodgson","López","Mairena","Martínez","Mendoza","Obando","Pérez","Rivera","Sánchez","Taylor","Zelaya","Lacayo","Galeano","Ríos","Cruz"];
const fieldPositions=["C","1B","2B","3B","SS","OF","OF","OF","OF","C","1B","2B","3B","SS"];
const pitchers=["SP","SP","SP","SP","SP","RP","RP","RP","RP","RP","CP"];
const hash=(n)=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function build(team,teamIndex){
 const regional=team.id==="club-las-minas";
 const fn=regional?minasFirst:firstNames,ln=regional?minasLast:lastNames;
 const used=new Set();
 return Array.from({length:25},(_,i)=>{
  const isPitcher=i>=14,slot=isPitcher?i-14:i;
  let a=(teamIndex*29+i*17)%fn.length,b=(teamIndex*37+i*23+Math.floor(i/3))%ln.length;
  let name=fn[a]+" "+ln[b],attempt=0;
  while(used.has(name)){a=(a+7)%fn.length;b=(b+11)%ln.length;name=fn[a]+" "+ln[b];attempt++;if(attempt>fn.length*ln.length)throw Error("No se pudo generar un nombre único");}
  used.add(name);
  const rating=(offset)=>Math.max(0,Math.min(100,Math.round(team.strength-8+hash((teamIndex+1)*100+i*7+offset)*25)));
  const attributes=isPitcher?{velocity:rating(1),control:rating(2),movement:rating(3),stamina:rating(4)}:{contact:rating(1),power:rating(2),speed:rating(3),defense:rating(4)};
  const overall=Math.round(Object.values(attributes).reduce((s,v)=>s+v,0)/4);
  const age=18+Math.floor(hash(teamIndex*31+i*13+5)*19);
  return {id:team.id+"-p"+String(i+1).padStart(2,"0"),name,position:isPitcher?pitchers[slot]:fieldPositions[slot],role:isPitcher?"pitcher":"position",age,potential:Math.min(100,Math.max(overall,overall+Math.round(hash(teamIndex*43+i*19+8)*19))),overall,bats:hash(teamIndex*19+i*3+2)>.5?"D":"Z",throws:isPitcher&&hash(teamIndex*13+i*5+9)>.88?"Z":"D",attributes};
 });
}
window.PM_ROSTERS={build};
})();