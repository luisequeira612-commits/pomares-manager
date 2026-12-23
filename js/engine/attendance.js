/* Funciones puras de demanda de asistencia. Se carga antes de engine.js. */
(function(root){
 "use strict";
 function capacityDemandFactor(capacity,baseCapacity,exponent){
  const ratio=Math.max(1,Number(capacity)/Number(baseCapacity));
  const safeExponent=Number.isFinite(Number(exponent))?Math.min(.5,Math.max(0,Number(exponent))):.3;
  return Math.min(1.45,Math.max(1,Math.pow(ratio,safeExponent)));
 }
 function clampValue(value,min,max){return Math.min(max,Math.max(min,value));}
 function ticketDemandFactor(ticketPrice){const price=Number(ticketPrice)||100;return clampValue(1.15-((price-100)/500)-Math.max(0,price-100)/200,.18,1.35);}
 function clubPopularityFactor(popularity){const score=Number.isFinite(Number(popularity))?clampValue(Number(popularity),0,100):50;return .65+score*.007;}

 function projectedAttendance(home,away,ticketPrice,season,round,state=null,capacityDemandExponent,dependencies={}){
  const {baseStadiumCapacity,stableRoll,clamp,clubPopularityScore,rivalryDemandFactor}=dependencies;
  const capacity=Math.max(0,Number(home?.stadium?.capacity)||baseStadiumCapacity),wins=Math.max(0,Number(home?.wins)||0),strength=Number.isFinite(Number(home?.strength))?Number(home.strength):60,opponentStrength=Number.isFinite(Number(away?.strength))?Number(away.strength):60;
  const base=900+wins*35+Math.max(0,strength-opponentStrength)*18,variance=.85+stableRoll(String(season)+":"+round+":"+home.id)*.3,capacityExponent=Number.isFinite(Number(capacityDemandExponent))?clamp(Number(capacityDemandExponent),0,.5):Number.isFinite(Number(state?.stadiumDemandExponent))?clamp(Number(state.stadiumDemandExponent),0,.5):.3,capacityFactor=capacityDemandFactor(capacity,baseStadiumCapacity,capacityExponent);
  const opponentAppeal=.82+clubPopularityScore(away)*.0036;
  const matchupAppeal=1+Math.max(0,12-Math.abs(strength-opponentStrength))*.004;
  const lateSeasonAppeal=Number(round)>=65?1.04:Number(round)>=50?1.02:1;
  const rivalryAppeal=rivalryDemandFactor(state,home,away);
  return Math.min(capacity,Math.max(0,Math.round(base*variance*ticketDemandFactor(ticketPrice)*clubPopularityFactor(clubPopularityScore(home))*opponentAppeal*matchupAppeal*lateSeasonAppeal*rivalryAppeal*capacityFactor*1.5)));
 }
 const api=Object.freeze({capacityDemandFactor,ticketDemandFactor,clubPopularityFactor,projectedAttendance});
 root.PM_ATTENDANCE=api;
 if(typeof globalThis!=="undefined")globalThis.PM_ATTENDANCE=api;
})(typeof window!=="undefined"?window:globalThis);
