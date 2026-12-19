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
const starterSlots=[0,1,2,3,4,5,6,7,8,14,15,16,17,18,24];
const benchSlots=[9,10,11,12,13,19,20,21,22,23];
function makeRatingValues(){
 const bands=[[90,99,4],[85,89,13],[80,84,35],[75,79,80],[70,74,100],[65,69,100],[60,64,80],[50,59,70],[40,49,18]];
 const values=[];
 bands.forEach(([min,max,count],bandIndex)=>{
  for(let i=0;i<count;i++){
   if(bandIndex===0){values.push([95,92,91,90][i]);continue;}
   values.push(min+Math.floor(hash((bandIndex+1)*10007+i*113+29)*(max-min+1)));
  }
 });
 return values.sort((a,b)=>b-a);
}
function buildRatingPlan(){
 const values=makeRatingValues(),plan=new Map(),starterState=Array.from({length:20},()=>({sum:0,count:0,slots:[...starterSlots]})),benchState=Array.from({length:20},()=>({sum:0,count:0,slots:[...benchSlots]}));
 function assign(teamIndex,slot,value,state){plan.set(teamIndex+":"+slot,value);state[teamIndex].sum+=value;state[teamIndex].count++;state[teamIndex].slots.splice(state[teamIndex].slots.indexOf(slot),1);}
 // Los 17 jugadores de 85+ se reservan primero, uno por equipo como máximo.
 for(let teamIndex=0;teamIndex<17;teamIndex++){
  const slotOrder=[14,0,15,5,16,1,17,6,18,2,24,7,3,8,4,14,0];
  const slot=slotOrder[teamIndex];
  assign(teamIndex,slot,values[teamIndex],starterState);
 }
 // El resto de titulares se distribuye por promedio acumulado, no por equipo aislado.
 for(let n=17;n<300;n++){
  let best=-1,bestSum=Infinity;
  for(let t=0;t<20;t++){const x=starterState[t];if(x.slots.length&&x.sum<bestSum){best=t;bestSum=x.sum;}}
  const x=starterState[best],slot=x.slots[0];
  assign(best,slot,values[n],starterState);
 }
 // Los 200 jugadores restantes forman banca y bullpen secundario.
 for(let n=300;n<500;n++){
  let best=-1,bestSum=Infinity;
  for(let t=0;t<20;t++){const x=benchState[t];if(x.slots.length&&x.sum<bestSum){best=t;bestSum=x.sum;}}
  const x=benchState[best],slot=x.slots[0];
  assign(best,slot,values[n],benchState);
 }
 // Conserva un jardinero OF en la banca: el DH sale de un infielder suplente.
 for(let t=0;t<20;t++){
  let bestSlot=9;
  for(let slot=10;slot<=13;slot++)if(plan.get(t+":"+slot)>plan.get(t+":"+bestSlot))bestSlot=slot;
  const outfieldValue=plan.get(t+":8"),infieldValue=plan.get(t+":"+bestSlot);
  if(outfieldValue>infieldValue){plan.set(t+":8",infieldValue);plan.set(t+":"+bestSlot,outfieldValue);}
 }
 return plan;
}
const ratingPlan=buildRatingPlan();
const prospectCandidates=[];
for(let t=0;t<20;t++)for(let i=0;i<25;i++){
 const overall=ratingPlan.get(t+":"+i),age=18+Math.floor(hash(t*31+i*13+5)*19);
 if(age>=18&&age<=23&&overall>=40&&overall<=65)prospectCandidates.push({key:t+":"+i,score:hash((t+1)*1777+i*83+101)});
}
prospectCandidates.sort((a,b)=>a.score-b.score);
const eliteProspects=new Set(prospectCandidates.slice(0,3).map(x=>x.key));
function stableRatingTeamIndex(teamIndex){const index=Math.trunc(Number(teamIndex)||0);return ((index%20)+20)%20;}
function potentialFor(teamIndex,playerIndex,age,overall){
 const roll=hash((teamIndex+1)*431+iSeed(playerIndex)+83);
 if(eliteProspects.has(stableRatingTeamIndex(teamIndex)+":"+playerIndex))return 90+Math.floor(roll*10);
 if(overall>=90)return Math.min(99,overall+Math.floor(roll*2));
 const bonus=age<=23?10+Math.floor(roll*15):age<=29?2+Math.floor(roll*6):Math.floor(roll*4);
 return Math.max(overall,Math.min(89,overall+bonus));
}
function iSeed(value){return value*59+7;}

function ratingDistribution(players){
 const ranges=[["90-99",90,99],["85-89",85,89],["80-84",80,84],["75-79",75,79],["70-74",70,74],["65-69",65,69],["60-64",60,64],["50-59",50,59],["40-49",40,49]];
 return ranges.map(([label,min,max])=>({range:label,count:players.filter(p=>p.overall>=min&&p.overall<=max).length}));
}
function validateRatings(teams){
 const players=teams.flatMap(t=>t.players||[]),distribution=ratingDistribution(players),counts=Object.fromEntries(distribution.map(x=>[x.range,x.count]));
 const teamReports=teams.map(team=>{
  const players=team.players||[],lineup=(team.lineup||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean),rotation=(team.rotation||[]).map(id=>players.find(p=>p.id===id)).filter(Boolean),closer=players.find(p=>p.position==="CP"),starters=[...lineup,...rotation,...(closer?[closer]:[])];
  const average=starters.reduce((sum,p)=>sum+p.overall,0)/(starters.length||1),bench=players.filter(p=>!starters.includes(p)),benchAverage=bench.reduce((sum,p)=>sum+p.overall,0)/(bench.length||1);
  return {team:team.name,average:Number(average.toFixed(2)),benchAverage:Number(benchAverage.toFixed(2)),weightedAverage:Number((average*.75+benchAverage*.25).toFixed(2)),high85:players.filter(p=>p.overall>=85).length,ace80:players.filter(p=>p.position==="SP"&&p.overall>=80).length,starters:starters.length};
 });
 const averages=teamReports.map(x=>x.average),leagueAverage=averages.reduce((a,b)=>a+b,0)/(averages.length||1);
 const errors=[];
 if(players.length!==500)errors.push("La liga debe tener 500 jugadores");
 const expected={"90-99":4,"85-89":13,"80-84":35,"75-79":80,"70-74":100,"65-69":100,"60-64":80,"50-59":70,"40-49":18};
 for(const [range,count] of Object.entries(expected))if(counts[range]!==count)errors.push("Rango "+range+": esperado "+count+", obtenido "+counts[range]);
 if(players.filter(p=>p.overall>=95).length>1)errors.push("Hay más de un jugador con OVR 95+");
 if(teamReports.some(x=>x.high85>1))errors.push("Un equipo supera el máximo de un jugador con OVR 85+");
 if(teamReports.some(x=>x.ace80>1))errors.push("Un equipo tiene más de un abridor con OVR 80+");
 if(teamReports.some(x=>x.starters!==15))errors.push("Cada equipo debe tener 15 titulares evaluables");
 if(averages.length&&Math.max(...averages)-Math.min(...averages)>4)errors.push("Los promedios titulares difieren más de ±2 puntos");
 if(players.some(p=>p.potential<p.overall||p.potential>99))errors.push("Hay potencial fuera de los límites permitidos");
 const prospects=players.filter(p=>p.age>=18&&p.age<=23&&p.overall<=65&&p.potential>=90);
 if(prospects.length>3)errors.push("Hay más de tres prospectos con potencial 90+");
 return {valid:errors.length===0,errors,distribution,teamReports,starterAverageRange:averages.length?Number((Math.max(...averages)-Math.min(...averages)).toFixed(2)):0,leagueStarterAverage:Number(leagueAverage.toFixed(2))};
}

function printRatingsSummary(teams){
 const report=validateRatings(teams);
 if(typeof console!=="undefined"){
  console.log("Distribución OVR de los 500 jugadores:");
  report.distribution.forEach(row=>console.log(row.range+": "+row.count));
  console.log("Promedios por equipo (75% titulares / 25% banca y bullpen):");
  report.teamReports.forEach(row=>console.log(row.team+" | titulares "+row.average+" | banca "+row.benchAverage+" | ponderado "+row.weightedAverage));
  console.log("Validación: "+(report.valid?"CORRECTA":"CON ERRORES")+(report.errors.length?" — "+report.errors.join("; "):""));
 }
 return report;
}
function build(team,teamIndex){
 const regional=["club-caribe-norte","club-caribe-sur","club-las-minas","club-zelaya-central"].includes(team.id);
 const fn=regional?caribbeanMaleFirst:firstNames,ln=regional?null:lastNames;
 const used=new Set(),ratingTeamIndex=stableRatingTeamIndex(teamIndex);
 return Array.from({length:25},(_,i)=>{
  const isPitcher=i>=14,slot=isPitcher?i-14:i;
  let a=(teamIndex*29+i*17)%fn.length,b=regional?0:(teamIndex*37+i*23+Math.floor(i/3))%ln.length;
  let surname=regional?window.PM_CARIBBEAN_NAMES.surname(team.id,team.id+":"+i):ln[b];
  let name=fn[a]+" "+surname,attempt=0;
  while(used.has(name)){a=(a+7)%fn.length;surname=regional?window.PM_CARIBBEAN_NAMES.surname(team.id,team.id+":"+(i+attempt+1)):ln[(b+11)%ln.length];b=(b+11)%ln.length;name=fn[a]+" "+surname;attempt++;if(attempt>fn.length*80)throw Error("No se pudo generar un nombre único");}
  used.add(name);
  const overall=ratingPlan.get(ratingTeamIndex+":"+i);
  const spread=[-3,-1,1,3].sort((a,b)=>hash((teamIndex+1)*997+i*31+a)-hash((teamIndex+1)*997+i*31+b));
  const rating=(offset)=>Math.max(0,Math.min(99,overall+spread[(offset-1)%4]));
  const attributes=isPitcher?{velocity:rating(1),control:rating(2),movement:rating(3),stamina:rating(4)}:{contact:rating(1),power:rating(2),speed:rating(3),defense:rating(4)};
  const age=18+Math.floor(hash(teamIndex*31+i*13+5)*19);
  const potential=potentialFor(teamIndex,i,age,overall);
  const repertoireTypes=[{id:"fastball",label:"Recta",offset:0},{id:"slider",label:"Slider",offset:-4},{id:"curveball",label:"Curva",offset:-8},{id:"changeup",label:"Cambio",offset:-7},{id:"cutter",label:"Cortada",offset:-3},{id:"sinker",label:"Sinker",offset:-2}];
  const repertoire=isPitcher?repertoireTypes.filter((pitch,index)=>index===0||index===1||index===3||hash(teamIndex*991+i*71+index*13)>.72).slice(0,5).map((pitch,index)=>({id:pitch.id,label:pitch.label,velocityOffset:pitch.offset,control:Math.max(35,Math.min(95,attributes.control+Math.round((hash(teamIndex*31+i*17+index*7)-.5)*22))),movement:Math.max(30,Math.min(98,attributes.movement+Math.round((hash(teamIndex*43+i*19+index*11)-.5)*28))),mastery:Math.max(35,Math.min(95,Math.round((attributes.control+attributes.movement)/2+(hash(teamIndex*59+i*23+index*17)-.5)*20)))})):undefined;
  return {id:team.id+"-p"+String(i+1).padStart(2,"0"),name,position:isPitcher?pitchers[slot]:fieldPositions[slot],role:isPitcher?"pitcher":"position",age,potential,overall,bats:hash(teamIndex*19+i*3+2)>.5?"D":"Z",throws:isPitcher&&hash(teamIndex*13+i*5+9)>.88?"Z":"D",attributes,...(repertoire?{pitchRepertoire:repertoire}:{})};
 });
}
window.PM_ROSTERS={build,validateRatings:validateRatings,distribution:ratingDistribution,printRatingsSummary:printRatingsSummary};
})();