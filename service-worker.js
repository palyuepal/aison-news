const CACHE='aison-ui-20261226-bugfix1';
const CORE=['theme.js','theme.css','reader-ui.css','./','index.html','daily.html','live.html','weekly.html','guides.html','reviews.html','review-elevenlabs-cantonese.html','topics.html','archive.html','article.html','about.html','methodology.html','corrections.html','privacy.html','offline.html','manifest.webmanifest','styles.css','visual-system-v2.css','homepage-editorial.css','home-foundation-v6.css','home-v6.css','live-stream-v2.css','engagement.css','trust.css','broadsheet.css','app.js','app-editorial.js','phase1-home.js','home-v6.js','broadsheet.js','archive.js','topics.js','weekly.js','lite-home.js','engagement.js','analytics.js','story-updates.js','article-enhancements.js','news-visuals-v1.css','news-visuals-v1.js','search-quality.js','daily-share.js','live.js','live-timeline.js','trust.js','corrections.js','pwa-return.js','data/live.js','data/latest.js','data/search-index.json','data/storylines.json','data/editorial.js','data/corrections.js','data/site.js','data/status.js','assets/mascot.webp','assets/favicon.png','assets/icon-192.png','assets/icon-512.png','assets/apple-touch-icon.png'];
const LIVE_DATA=new Set(['/theme.js','/theme.css','/reader-ui.css','/styles.css','/visual-system-v2.css','/homepage-editorial.css','/engagement.css','/trust.css','/broadsheet.css','/broadsheet.js','/app.js','/app-editorial.js','/phase1-home.js','/archive.js','/topics.js','/weekly.js','/lite-home.js','/engagement.js','/story-updates.js','/analytics.js','/search-quality.js','/daily-share.js','/trust.js','/corrections.js','/pwa-return.js','/home-foundation-v6.css','/home-v6.css','/home-v6.js','/article-enhancements.js','/news-visuals-v1.css','/news-visuals-v1.js','/live-stream-v2.css','/live.js','/live-timeline.js','/data/live.js','/data/latest.js','/data/editorial.js','/data/status.js','/data/site.js','/data/corrections.js','/data/search-index.json','/data/storylines.json']);

function isQueryRoute(pathname){
  return pathname.endsWith('/article.html')||pathname.endsWith('/topics.html');
}

async function put(request,response){
  if(!response||!response.ok)return response;
  try{
    const cache=await caches.open(CACHE);
    await cache.put(request,response.clone());
    const url=new URL(request.url);
    if(url.search && !isQueryRoute(url.pathname)){
      await cache.put(url.origin+url.pathname,response.clone());
    }
  }catch{}
  return response;
}

async function offlineResponse(navigation){
  if(navigation){
    const page=await caches.match('offline.html');
    if(page)return page;
    return new Response('目前處於離線狀態，請重新連線後再試。',{status:503,headers:{'content-type':'text/plain;charset=utf-8'}});
  }
  return new Response('',{status:504,statusText:'Offline'});
}

async function networkFirst(request,{navigation=false}={}){
  try{return await put(request,await fetch(request))}
  catch{
    const exact=await caches.match(request);
    if(exact)return exact;
    const fallback=await caches.match(request,{ignoreSearch:true});
    if(fallback)return fallback;
    return offlineResponse(navigation);
  }
}

async function staleWhileRevalidate(request,event){
  const exact=await caches.match(request);
  const network=fetch(request).then(response=>put(request,response)).catch(()=>null);
  if(exact){
    event?.waitUntil?.(network);
    return exact;
  }
  const fresh=await network;
  if(fresh)return fresh;
  const fallback=await caches.match(request,{ignoreSearch:true});
  return fallback||offlineResponse(false);
}

self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(networkFirst(request,{navigation:true}));
    return;
  }
  if(LIVE_DATA.has(url.pathname)){
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request,event));
});
