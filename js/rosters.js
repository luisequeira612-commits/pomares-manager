/* Plantillas ficticias del modo carrera. Los nombres no representan personas reales
   ni atribuyen identidad cultural individual. Atributos, OVR y potencial: escala 0–100. */
(() => {
const firstNames=["Adrián","Ángel","Brandon","Carlos","Cristian","Daniel","David","Eduardo","Emmanuel","Erick","Esteban","Fernando","Francisco","Gabriel","Gerald","Henry","Isaac","Javier","Johan","Jonathan","José","Juan","Kevin","Luis","Manuel","Marcos","Mario","Miguel","Noel","Óscar","Pablo","Pedro","Rafael","Ramón","Ricardo","Roberto","Samuel","Sergio","Wilber","William","Abel","Alberto","Andrés","Anthony","Bryan","César","Dilan","Elias","Emanuel","Fabio","Gerson","Joel","Jorge","Josué","Leonel","Melvin","Orlando","René","Saúl","Víctor"];
const lastNames=["Acuña","Aguilar","Alvarado","Blandón","Brenes","Calero","Castillo","Cruz","Dávila","Delgado","Díaz","Espinoza","Flores","García","Gómez","González","Gutiérrez","Hernández","López","Luna","Martínez","Medina","Mendoza","Méndez","Morales","Moreno","Navarro","Obando","Ortega","Pérez","Ramírez","Reyes","Rivera","Rodríguez","Ruiz","Sánchez","Santos","Suárez","Torres","Vargas","Vásquez","Zamora","Barrera","Cáceres","Chavarría","Escobar","Galeano","Jarquín","Mairena","Pineda","Ramos","Ríos","Salazar","Téllez","Urbina","Valle","Zelaya","Castro"];
// Nombres masculinos para los cuatro clubes caribeños. Bancos ficticios
// inspirados en comunidades locales; no asignan etnia a jugadores.
const caribbeanMaleFirst=["William","George","James","John","Robert","Charles","Edward","Thomas","Henry","Patrick","Sean","Ian","Winston","Leroy","Calvin","Nathaniel","Malcolm","Jamal","Jermaine","Kendrick","Marvin","Alvin","Denzel","Wayne","Marlon","Roderick","Aubrey","Lester","Owen","Randy","Elvin","Jared","Shawn","Tyrone","Darian","Ariel","Osman","Yader","Jairo","Leonel","Melvin","Noel","Anthony","Kevin","Daniel","David","Samuel","Rafael","Elias","Joel","Jorge","Adrian","Eric","Ruben","Fresh","Elister","Wilbert","Andrew","Peter","Michael","Francis","Joseph"];
const caribbeanAngloLast=["Downs","Jackson","Williams","McDonald","Hodgson","Wilson","Hooker","Smith","Campbell","Forbes","McLean","Britton","Jameson","Archbold","Watson","Green","Dixon","Jones","Wallace","Faint","Aston","Sambola","Bennett","Bowie","Robinson","Thompson","Davis","Powell","Allen","Cunningham","Miller","Taylor","Patterson","Brown","Gordon","Livingston","Peters","Grant","Reid","Morris"];
const caribbeanGermanLast=["Brautingam","Knutsen","Vogel","Renner","Pfeiffer","Reinke","Grünewald","Mayer","Stockmann","Siegert","Neuhans","Staudinger","Wolff","Fuchs","Geyer","Jaenschke"];
const caribbeanIrishLast=["O'Brien","O'Reardon","McCarthy","Sullivan","Murphy","Kelly","Doyle","Ryan","O'Connor","Walsh"];
// Apellidos chinos documentados en genealogía nicaragüense; nunca son nombres
// de pila. El banco neerlandés/flamenco es pequeño por la evidencia limitada.
const caribbeanChineseLast=["Leyton","Chow","Quant","Chang","Lau","Wong","Woo","Kuan","Lee","Law","Fong","Siu","Sujo","Samcam","Cheng","How","Chau","Tom","Wang","Ow"];
const caribbeanDutchLast=["De Vries","Van Houten","Van Dijk","Janssen","Bakker"];
const caribbeanLocalLast=["Zelaya","Mairena","Obando","Galeano","Ríos","Cruz","Blandón","Álvarez","Castillo","Lacayo","Pineda","Mendoza"];
function caribbeanLastName(teamIndex,i){
 const roll=hash((teamIndex+1)*997+i*37+73);
 const pool=roll<.56?caribbeanAngloLast:roll<.75?caribbeanLocalLast:roll<.85?caribbeanGermanLast:roll<.92?caribbeanIrishLast:roll<.96?caribbeanDutchLast:caribbeanChineseLast;
 return pool[Math.floor(hash((teamIndex+1)*431+i*61+19)*pool.length)];
}
const fieldPositions=["C","1B","2B","3B","SS","OF","OF","OF","OF","C","1B","2B","3B","SS"];
const pitchers=["SP","SP","SP","SP","SP","RP","RP","RP","RP","RP","CP"];
const hash=(n)=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const qualityOrder=Array.from({length:500},(_,n)=>({teamIndex:Math.floor(n/25),playerIndex:n%25,score:hash((Math.floor(n/25)+1)*733+(n%25)*97+41)})).sort((a,b)=>a.score-b.score);
const qualityRank=new Map(qualityOrder.map((entry,rank)=>[entry.teamIndex+":"+entry.playerIndex,rank]));
function targetOverall(teamIndex,playerIndex){
 const rank=qualityRank.get(teamIndex+":"+playerIndex);
 const roll=hash((teamIndex+1)*811+playerIndex*53+17);
 if(rank<5)return 90+Math.floor(roll*4);
 if(rank<80)return 80+Math.floor(roll*10);
 if(rank<410)return 60+Math.floor(roll*20);
 return 50+Math.floor(roll*10);
}

function build(team,teamIndex){
 const regional=["club-caribe-norte","club-caribe-sur","club-las-minas","club-zelaya-central"].includes(team.id);
 const fn=regional?caribbeanMaleFirst:firstNames,ln=regional?null:lastNames;
 const used=new Set();
 return Array.from({length:25},(_,i)=>{
  const isPitcher=i>=14,slot=isPitcher?i-14:i;
  let a=(teamIndex*29+i*17)%fn.length,b=regional?0:(teamIndex*37+i*23+Math.floor(i/3))%ln.length;
  let surname=regional?caribbeanLastName(teamIndex,i):ln[b];
  let name=fn[a]+" "+surname,attempt=0;
  while(used.has(name)){a=(a+7)%fn.length;surname=regional?caribbeanLastName(teamIndex,i+attempt+1):ln[(b+11)%ln.length];b=(b+11)%ln.length;name=fn[a]+" "+surname;attempt++;if(attempt>fn.length*80)throw Error("No se pudo generar un nombre único");}
  used.add(name);
  const overall=targetOverall(teamIndex,i);
  const spread=[-6,-2,2,6].sort((a,b)=>hash((teamIndex+1)*997+i*31+a+0)-hash((teamIndex+1)*997+i*31+b+offsetSeed()));
  const rating=(offset)=>Math.max(0,Math.min(100,overall+spread[(offset-1)%4]));
  const attributes=isPitcher?{velocity:rating(1),control:rating(2),movement:rating(3),stamina:rating(4)}:{contact:rating(1),power:rating(2),speed:rating(3),defense:rating(4)};
  const age=18+Math.floor(hash(teamIndex*31+i*13+5)*19);
  // El techo depende de la edad: la mayoría progresa de forma moderada; 90+ es excepcional. 
  const potentialRoll=hash(teamIndex*43+i*19+8); 
  const potentialBonus=age<=21?1+potentialRoll*5:age<=25?1+potentialRoll*4:age<=29?potentialRoll*3:potentialRoll*2;
  // No se rebaja el OVR: los techos superiores a 94 solo pueden existir si el OVR ya los supera.
  const potential=Math.max(overall,Math.min(94,overall+Math.round(potentialBonus)));
  return {id:team.id+"-p"+String(i+1).padStart(2,"0"),name,position:isPitcher?pitchers[slot]:fieldPositions[slot],role:isPitcher?"pitcher":"position",age,potential,overall,bats:hash(teamIndex*19+i*3+2)>.5?"D":"Z",throws:isPitcher&&hash(teamIndex*13+i*5+9)>.88?"Z":"D",attributes};
 });
}
window.PM_ROSTERS={build};
})();