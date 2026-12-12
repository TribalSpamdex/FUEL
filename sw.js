const VERSION="0.2.2", CACHE="fuel-v"+VERSION, FILES=["./index.html","./recipes.js","./nutrition.js","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const responses=await Promise.all(FILES.map(async file=>{
   const url=new URL(file,self.registration.scope);
   url.searchParams.set("release",VERSION);
   const r=await fetch(url,{cache:"reload",signal:controller.signal});
   if(!r.ok)throw Error("Missing release asset "+file);
   // Read each response as it arrives, releasing connections before the
   // remaining assets have finished. Only a complete release can activate.
   const body=await r.clone().arrayBuffer();
   if(!body.byteLength)throw Error("Empty release asset "+file);
   if(file==="./index.html"&&!new TextDecoder().decode(body).includes('const VERSION="'+VERSION+'"'))throw Error("Release mismatch");
   return [new URL(file,self.registration.scope).href,r];
  }));
  const cache=await caches.open(CACHE);
  await Promise.all(responses.map(([url,r])=>cache.put(url,r)));
 }catch(err){controller.abort();await caches.delete(CACHE);throw err}
 finally{clearTimeout(timer)}
})()));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("fuel-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("message",e=>{if(e.data==="SKIP_WAITING")self.skipWaiting()});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url),scope=new URL(self.registration.scope);if(e.request.method!=="GET"||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname)||u.pathname===new URL("version.json",scope).pathname)return;
if(e.request.mode==="navigate"){e.respondWith(caches.open(CACHE).then(async c=>(await c.match(new URL("index.html",scope).href))||fetch(e.request)));return}
const asset=FILES.find(f=>new URL(f,scope).pathname===u.pathname);if(asset)e.respondWith(caches.open(CACHE).then(async c=>(await c.match(new URL(asset,scope).href))||fetch(e.request)))});
