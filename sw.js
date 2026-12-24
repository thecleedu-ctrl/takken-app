const V="takken-v6",SHELL=["./","index.html","style.css","app.js","manifest.webmanifest","icon.svg","data/index.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const u=new URL(e.request.url); if(u.origin!==location.origin)return;
  // app shell+data: network first (so updates arrive), images: cache first
  const isImg=u.pathname.includes("/img/");
  e.respondWith(isImg?caches.match(e.request).then(r=>r||fetch(e.request).then(x=>{const c=x.clone();caches.open(V).then(ch=>ch.put(e.request,c));return x}))
    :fetch(e.request,{cache:'no-cache'}).then(x=>{const c=x.clone();caches.open(V).then(ch=>ch.put(e.request,c));return x}).catch(()=>caches.match(e.request)));
});
