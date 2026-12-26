// サービスワーカー：①運営DMの通知（管理者・ユーザー）②オフラインで見られるように、ページとコマンド一覧を保存
const V='mc-v2';   // v1 では、全コマンドのGETの応答を保存していたので、捨てる
const CORE=['/','/styles.css','/featlib.js','/blocks.js','/app.js','/qr.js','/pk.js','/crop.js','/features.js','/fonts.js','/Monocraft-Tight.ttf','/MinecraftFifty-Solid.otf','/icon-192.png','/manifest.webmanifest'];
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))));   // 1つ失敗しても、ほかは保存する
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==V)await caches.delete(k);   // 古い保存を捨てる
  await self.clients.claim();
})()));
// ネット優先：つながるときは、いつも最新。つながらないときだけ、保存したものを使う
async function netFirst(req){
  const c=await caches.open(V);
  try{
    const r=await Promise.race([fetch(req),new Promise((_,ng)=>setTimeout(()=>ng(new Error('timeout')),6000))]);
    if(r&&r.status===200&&(r.type==='basic'||r.type==='cors'))c.put(req,r.clone());
    return r;
  }catch(err){
    const hit=await c.match(req,{ignoreSearch:true,ignoreVary:true});
    if(hit)return hit;
    if(req.mode==='navigate'){const home=await c.match('/');if(home)return home}
    throw err;
  }
}
const STATIC=/\.(?:html|js|css|otf|ttf|png|svg|webmanifest|txt)$/;
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url),same=url.origin===location.origin;
  if(same&&url.pathname.startsWith('/main/admin'))return;          // 管理者ページには、触らない
  if(same&&(req.mode==='navigate'||url.pathname==='/'||STATIC.test(url.pathname)))e.respondWith(netFirst(req));
  else if(url.pathname==='/api/commands')e.respondWith(netFirst(req));   // コマンド一覧（読み・別名つき）
  // ほかの通信（ログイン・DM・有料の中身など）は、保存せず、そのまま
});
self.addEventListener('push',e=>{
  let d={};
  try{d=e.data?e.data.json():{}}catch(_){d={title:'新着DM',body:e.data?e.data.text():''}}
  const admin=(d.url||'').startsWith('/main/admin');
  e.waitUntil(self.registration.showNotification(d.title||'新着DM',{body:d.body||'',icon:admin?'/admin-icon-192.png':'/icon-192.png',data:{url:d.url||'/'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const u=(e.notification.data&&e.notification.data.url)||'/';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if('focus' in c){if(c.navigate)c.navigate(u);return c.focus()}}
    return self.clients.openWindow(u);
  }));
});
