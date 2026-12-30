const CACHE_NAME="pomares-manager-static-v9";
const CORE_ASSETS=[
 "./","./index.html","./manifest.json","./sw.js","./assets/pwa-icon.svg","./assets/team-crests.webp",
 "./css/styles.css","./css/manager-ui.css","./css/academy-u23.css","./css/staff-ui.css",
 "./css/staff-delegation.css","./css/inbox.css","./css/gamecast-field.css","./css/modern-refresh.css",
 "./js/config.js","./js/data.js","./js/facilities-config.js","./js/roster-surname-banks.js","./js/rosters.js",
 "./js/stats.js","./js/engine/attendance.js","./js/random.js","./js/engine/finance-core.js","./js/engine/schedule-core.js","./js/engine.js","./js/staff-academy.js","./js/u23-simulation.js",
 "./js/player-offers.js","./js/staff-market.js","./js/staff-market-outgoing.js","./js/inbox.js",
 "./js/manager-jobs.js","./js/ui.js","./js/manager-navigation.js","./js/staff-ui.js",
 "./js/staff-delegation.js","./js/academy-u23-ui.js","./js/inbox-ui.js","./js/dashboard-insights.js"
];
const scopeUrl=new URL(self.registration.scope);

function isStaticRequest(url){
 const path=url.pathname;
 return path===scopeUrl.pathname||path.includes("/css/")||path.includes("/js/")||path.includes("/assets/")||path.endsWith("/manifest.json")||path.endsWith("/sw.js");
}

async function cacheResponse(request,cache){
 const response=await fetch(request);
 if(response&&response.ok)await cache.put(request,response.clone());
 return response;
}

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await cache.addAll(CORE_ASSETS.map(path=>new URL(path,scopeUrl).toString()));
  await self.skipWaiting();
 })());
});

self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith("pomares-manager-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});

self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==scopeUrl.origin||!url.pathname.startsWith(scopeUrl.pathname))return;

 if(request.mode==="navigate"){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_NAME);
   try{
    const response=await fetch(request);
    if(response&&response.ok)await cache.put(new URL("./index.html",scopeUrl).toString(),response.clone());
    return response;
   }catch{
    return (await cache.match(new URL("./index.html",scopeUrl).toString()))||Response.error();
   }
  })());
  return;
 }

 if(!isStaticRequest(url))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME);
  const cached=await cache.match(request,{ignoreSearch:true});
  if(cached){
   event.waitUntil(cacheResponse(request,cache).catch(()=>{}));
   return cached;
  }
  try{return await cacheResponse(request,cache);}
  catch{return new Response("Recurso no disponible sin conexión",{status:503,statusText:"Offline"});}
 })());
});
