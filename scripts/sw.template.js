const cacheName="voicedesk-BUILD_ID"
// Keep the regular offline shell small. Fetch the neural engine only when
// someone chooses export. Transformers caches the model under its own key.
const audioAssets=new Set([
  "/wav-worker.mjs","/vendor/kokoro/engine.mjs",
  "/vendor/kokoro/af_heart.bin","/vendor/kokoro/af_bella.bin",
  "/vendor/kokoro/af_nicole.bin","/vendor/kokoro/am_michael.bin",
  "/vendor/kokoro/am_fenrir.bin","/vendor/kokoro/bf_emma.bin",
  "/vendor/kokoro/bm_george.bin",
  "/vendor/kokoro/ort-wasm-simd-threaded.jsep.mjs",
  "/vendor/kokoro/ort-wasm-simd-threaded.jsep.wasm"
])
const shell=["/","/manifest.webmanifest","/icon-192.png","/icon-512.png",/* ASSETS */]
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()))
})
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("voicedesk-")&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=="GET"||url.origin!==location.origin)return
 if(audioAssets.has(url.pathname+url.search)){
  event.respondWith(caches.open(cacheName).then(async cache=>{
   const cached=await cache.match(req)
   if(cached)return cached
   const response=await fetch(req)
   if(response.ok){
    // A full device cache must not prevent the current export.
    try{await cache.put(req,response.clone())}catch{/* Quota exceeded. Keep streaming. */}
   }
   return response
  }))
  return
 }
 const home=req.mode==="navigate"&&url.pathname==="/"
 if(!home&&!shell.includes(url.pathname+url.search))return
 event.respondWith(caches.open(cacheName).then(async cache=>{
  if(!home)return await cache.match(req)||fetch(req)
  try{return await fetch(req)}catch{return await cache.match("/")||Response.error()}
 }))
})
