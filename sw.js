// Halaman: ambil versi terbaru bila online, pakai simpanan bila offline atau lambat.
const C="halal-v2",FONT="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700;800&display=swap";
const CORE=["./","data.json","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const c=await caches.open(C);await c.addAll(CORE);
  try{const r=await fetch(FONT);if(r.ok){const t=await r.clone().text();await c.put(FONT,r);await Promise.allSettled((t.match(/https:[^)]+woff2/g)||[]).map(u=>c.add(u)))}}catch(x){}
  self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=="GET")return;
  if(q.mode==="navigate"&&u.origin===location.origin){
    const net=fetch(q).then(async r=>{if(r.ok)await(await caches.open(C)).put("./",r.clone());return r});
    const slow=new Promise(f=>setTimeout(f,3000)).then(()=>caches.match("./"));
    e.respondWith(Promise.race([net,slow.then(r=>r||net)]).catch(()=>caches.match("./")));e.waitUntil(net.catch(()=>{}));return}
  if(u.origin===location.origin&&u.pathname.endsWith(".json")){
    e.respondWith(fetch(q).then(async r=>{if(r.ok)await(await caches.open(C)).put(u.pathname,r.clone());return r}).catch(()=>caches.match(u.pathname)));return}
  if(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))
    e.respondWith(caches.match(q).then(r=>r||fetch(q)));
});
