
const API_BASE="https://minecraft-server.yuina070788.workers.dev";
// アイコン画像そのものも端末に保存しておく（Discordのように、開いた瞬間に通信なしで表示）
let iconImg=null;try{iconImg=JSON.parse(localStorage.getItem("mc_iconimg")||"null")}catch(_){}
const iconSrc=u=>u&&iconImg&&iconImg.url===u&&iconImg.data?iconImg.data:u;
async function cacheIcon(u){
  try{
    if(!u){iconImg=null;localStorage.removeItem("mc_iconimg");return}
    if(iconImg&&iconImg.url===u)return;
    const r=await fetch(u);if(!r.ok)return;
    const b=await r.blob();if(b.size>400000)return;
    const data=await new Promise((ok,ng)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=ng;f.readAsDataURL(b)});
    iconImg={url:u,data};localStorage.setItem("mc_iconimg",JSON.stringify(iconImg));
  }catch(_){}
}
let iconUrl=null,pendingCred=null,acct={name:"",hasPassword:false},dmUnread=0,dmTimer=null,dmLast="",userPlan=null,userUntil=0;
function flag(on){return `<svg class="flag" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z" fill="${on?"currentColor":"none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`}
const CATS={basic:["基本","var(--c-basic)"],item:["アイテム","var(--c-item)"],world:["ワールド","var(--c-world)"],move:["移動・探索","var(--c-move)"],build:["建築","var(--c-build)"],system:["システム","var(--c-system)"]};
let DATA=[];
let EXPL={};
let ALIAS={};   // 読み・別名（検索用）
let SELECTOR=null,BUNDLE={},sampleMode=true,bundlePlan=null,bundleBusy=false,sampleBusy=false;   // BUNDLE＝買ったプランの有料の内容（ログイン直後にまとめて取得）
let ED={};const ROWIDX=new Map();   // Java版・統合版の違い（行の番号 → {v,je,be}）
let edition="be",showOther=false;   // 見ている版：be＝統合版／je＝Java版
try{edition=localStorage.getItem("mc_ed")==="je"?"je":"be";showOther=localStorage.getItem("mc_edall")==="1"}catch(_){}
const NONE="このコマンドには、切り替えて使うオプションはありません。書式の < > は必須の値、[ ] は省略できる値です。使用例の値を入れ替えて使います。";
function ek(r){return r[1]==="scoreboard"?(r[2].includes("目標")?"scoreboard-obj":"scoreboard-pl"):r[1]}
function explain(r,v){
  const s=(v&&v.expl)||EXPL[ek(r)];
  const body=s?"<dl>"+s.split("|").map(x=>{const i=x.indexOf("=");return `<dt>${esc(x.slice(0,i))}</dt><dd>${esc(x.slice(i+1))}</dd>`}).join("")+"</dl>":`<p class="ex-note">${esc(NONE)}</p>`;
  return `<details class="exp"><summary>説明</summary>${body}</details>`;
}
const $=id=>document.getElementById(id);
// 画面の上に、すぐ出して、少しして消えるお知らせ（ログアウトなど）
let toastTimer=null;
function toast(msg){
  const t=$("toast");t.textContent=msg;t.hidden=false;t.classList.remove("show");void t.offsetWidth;t.classList.add("show");
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.classList.remove("show");setTimeout(()=>{t.hidden=true},250)},2200);
}
let cat="all";let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem("mc_saved")||"[]"))}catch(_){}
function esc(s){return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function chips(){
  const items=[["all","すべて"],["saved",flag(false)+"<span>保存済み</span>"],...Object.entries(CATS).map(([k,v])=>[k,v[0]])];
  $("chips").innerHTML=items.map(([k,l])=>`<button class="chip" data-k="${k}" aria-pressed="${k===cat}">${l}</button>`).join("");
}
function edUI(){
  document.querySelectorAll("#ed [data-ed]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.ed===edition)));
  const c=$("edall");if(c)c.checked=showOther;
}
const HAY=new Map();
const hayOf=r=>{let h=HAY.get(r);if(!h){h=FL.hayOf(r,ALIAS[r[1]]);HAY.set(r,h)}return h};
function setCmds(j){DATA=j.data;EXPL=j.expl;ALIAS=j.alias||{};ED=j.ed||{};HAY.clear();ROWIDX.clear();DATA.forEach((r,i)=>ROWIDX.set(r,i))}
// いま見ている版での、そのコマンドの書き方・使えるかどうか
function ev(r){
  const e=ED[ROWIDX.get(r)],v=e?e.v:"both",avail=v==="both"||v===edition,o=(avail&&e&&e[edition])||{};
  return{v,avail,name:o.name||r[1],syntax:o.syntax||r[4],example:o.example||r[5],exdesc:o.exampleDesc||r[6],expl:o.expl||"",note:o.note||""};
}
const edLabel=e=>e==="je"?"Java版":"統合版";
function render(){
  if(!DATA.length){$("count").textContent="読み込み中…";$("list").innerHTML="";return}
  const toks=FL.tokens($("q").value);
  let rows=DATA.filter(r=>(cat==="all"||(cat==="saved"?saved.has(r[1]):r[0]===cat))&&(!toks.length||(h=>toks.every(t=>h.includes(t)))(hayOf(r))));
  const hid=showOther?0:rows.filter(r=>!ev(r).avail).length;
  if(!showOther)rows=rows.filter(r=>ev(r).avail);   // いま見ている版にないコマンドは、ふだんは出さない
  if(toks.length)rows.sort((a,b)=>FL.relevance(b,ALIAS[b[1]],toks)-FL.relevance(a,ALIAS[a[1]],toks));   // 名前が合うものを上に
  if(cat==="saved"&&window.orgRows)rows=orgRows(rows);
  $("count").textContent=rows.length+" 件のコマンド"+(hid?`（${edLabel(edition==="je"?"be":"je")}にしかないもの ${hid} 件は、非表示）`:"");
  $("list").innerHTML=rows.length?rows.map(r=>{const v=ev(r);return `
  <article class="cmd${v.avail?"":" na"}" data-name="${esc(r[1])}" style="--cat:${CATS[r[0]][1]}">
    <h2>/${esc(v.name)} <span>${CATS[r[0]][0]}</span>${v.v!=="both"?`<span class="edb ${v.v}">${v.v==="je"?"Java版のみ":"統合版のみ"}</span>`:""}<button class="star" data-id="${esc(r[1])}" aria-pressed="${saved.has(r[1])}">${flag(saved.has(r[1]))}<span>${saved.has(r[1])?"保存済み":"保存"}</span></button></h2>
    <p><strong>${esc(r[2])}</strong>　${esc(r[3])}</p>
    ${v.avail?"":`<p class="notav">${v.v==="je"?"このコマンドは、Java版にだけあります。統合版では使えません。":"このコマンドは、統合版にだけあります。Java版では使えません。"}</p>`}
    <code class="syntax">${esc(FL.pipes(v.syntax))}</code>
    ${v.note?`<p class="ex-note">${esc(FL.pipes(v.note))}</p>`:""}
    ${v.avail?`<div class="acts"><button class="mk" data-n="${esc(r[1])}">コマンドを作る</button><button class="sh" data-n="${esc(r[1])}">リンクを共有</button></div>`:""}
    ${cat==="saved"&&window.orgCardHtml?orgCardHtml(r[1]):""}
    ${explain(r,v)}<details open><summary>使用例</summary>
      <div class="ex"><code class="syntax">${esc(v.example)}</code>${v.avail?`<button class="copy" data-c="${esc(v.example)}" data-n="${esc(r[1])}">コピー</button>`:""}</div>
      <p class="ex-note">${esc(FL.pipes(v.exdesc))}</p>
    </details>
  </article>`}).join(""):`<div class="empty">見つかりませんでした。別のキーワードで検索するか、カテゴリを「すべて」に戻してください。</div>`;
  if(window.afterRender)afterRender();
}
$("chips").addEventListener("click",e=>{const b=e.target.closest(".chip");if(!b)return;cat=b.dataset.k;chips();render()});
function suggest(){
  const v=FL.nz($("q").value.trim()),box=$("sugg");
  if(!v){box.hidden=true;return}
  const names=[...new Set(DATA.map(r=>r[1]))],lc=n=>FL.nz(n);
  const a=names.filter(n=>lc(n).startsWith(v)).sort((x,y)=>x.length-y.length);
  const b=names.filter(n=>!lc(n).startsWith(v)&&(lc(n).includes(v)||FL.nz(ALIAS[n]||"").includes(v)));
  const list=[...a,...b].filter(n=>lc(n)!==v).slice(0,8);
  if(!list.length){box.hidden=true;return}
  box.innerHTML='<li class="hd">もしかして</li>'+list.map(n=>`<li role="option" data-n="${esc(n)}">/${esc(n)}<span>${esc(DATA.find(r=>r[1]===n)[2])}</span></li>`).join("");
  box.hidden=false;
}
$("q").addEventListener("input",()=>{$("qc").hidden=!$("q").value;render();suggest()});
$("q").addEventListener("focus",suggest);
$("q").addEventListener("blur",()=>setTimeout(()=>{$("sugg").hidden=true},150));
$("q").addEventListener("keydown",e=>{if(e.key==="Escape")$("sugg").hidden=true});
$("sugg").addEventListener("mousedown",e=>e.preventDefault());
$("sugg").addEventListener("click",e=>{const li=e.target.closest("[data-n]");if(!li)return;$("q").value=li.dataset.n;$("qc").hidden=false;$("sugg").hidden=true;render();$("q").blur()});
$("q").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.target.blur()}});
$("qc").addEventListener("click",()=>{$("q").value="";$("qc").hidden=true;render();$("q").focus()});
$("list").addEventListener("click",async e=>{
  const b=e.target.closest(".copy");if(!b)return;
  let ok=false;
  try{await navigator.clipboard.writeText(b.dataset.c);ok=true}catch(_){
    const t=document.createElement("textarea");t.value=b.dataset.c;document.body.appendChild(t);t.select();
    try{ok=document.execCommand("copy")}catch(_){}t.remove();
  }
  b.textContent=ok?"コピーしました":"失敗";b.classList.toggle("done",ok);if(ok&&window.trackUse)trackUse(b.dataset.n);
  setTimeout(()=>{b.textContent="コピー";b.classList.remove("done")},1400);
});
// ログイン済みの端末（前回の状態が残っている）のときだけ、前回の一覧を、すぐ表示。それ以外は、お試しの一覧を取得
try{const had=!!localStorage.getItem("mc_acct"),c=had&&JSON.parse(localStorage.getItem("mc_cmds")||"null");if(c&&c.data){setCmds(c);sampleMode=false}else localStorage.removeItem("mc_cmds")}catch(_){}
chips();edUI();render();showSample();if(!DATA.length)loadSample();
$("sample-login").addEventListener("click",()=>{$("login").hidden=false});
$("ed").addEventListener("click",e=>{
  const b=e.target.closest("[data-ed]");if(!b)return;
  edition=b.dataset.ed;try{localStorage.setItem("mc_ed",edition)}catch(_){}
  edUI();render();toast(edLabel(edition)+"の書き方にしました");
});
$("edall").addEventListener("change",e=>{showOther=e.target.checked;try{localStorage.setItem("mc_edall",showOther?"1":"0")}catch(_){}render()});
function openViewer(){$("viewer").hidden=false;document.body.style.overflow="hidden";$("viewer").scrollTop=0}
function closeViewer(){$("viewer").hidden=true;document.body.style.overflow=""}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("viewer").hidden)closeViewer()});
// ===== Firebase（firebaseConfig を自分のプロジェクトの値に置き換えてください）=====
const firebaseConfig={apiKey:"AIzaSyBXnu2HGmCeNM2841JIS79aKc4VjAbx5L0",authDomain:"minec0.firebaseapp.com",projectId:"minec0",storageBucket:"minec0.firebasestorage.app",messagingSenderId:"532612236349",appId:"1:532612236349:web:a3287fd70b72d13bfad654"};
// ログインの通り道を、このサイト自身のドメインにする（Render側の設定が終わったら true にする。手順はREADME参照）
const OWN_AUTH_DOMAIN=false;
if(OWN_AUTH_DOMAIN&&location.hostname==="mc0.onrender.com")firebaseConfig.authDomain=location.host;
const loginErr=c=>c==="auth/popup-closed-by-user"||c==="auth/cancelled-popup-request"?"ログインの画面が閉じられました。もう一度お試しください。":
  c==="auth/unauthorized-domain"?"このサイトのドメインが、Firebaseの「承認済みドメイン」に入っていません。":
  c==="auth/network-request-failed"?"通信に失敗しました。電波を確認してもう一度お試しください。":
  "ログインに失敗しました："+(c||"不明なエラー");
const PROVIDERS={
  google:()=>{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});return p},
  github:()=>{const p=new firebase.auth.GithubAuthProvider();p.setCustomParameters({prompt:"select_account",allow_signup:"false"});return p},
  microsoft:()=>{const p=new firebase.auth.OAuthProvider("microsoft.com");p.setCustomParameters({prompt:"select_account"});return p},
  x:()=>new firebase.auth.TwitterAuthProvider()
  // Yahoo を追加するとき： yahoo:()=>new firebase.auth.OAuthProvider("yahoo.com"), と、ログイン画面に data-p="yahoo" のボタンを1つ足す
};
let auth=null,db=null,user=null,ghost=null,_authRes;const authReadyP=new Promise(r=>{_authRes=r});
const ready=!!(window.firebase&&firebaseConfig.apiKey);
function persist(){
  try{localStorage.setItem("mc_saved",JSON.stringify([...saved]))}catch(_){}
  if(user&&db)db.doc("users/"+user.uid).set({saved:[...saved]},{merge:true}).catch(e=>{console.error(e);if(!persist.w){persist.w=1;alert("Firebaseに保存できませんでした。Firestoreのデータベースとルールの設定を確認してください")}});
}
function saveCache(){
  try{if(user)localStorage.setItem("mc_acct",JSON.stringify({uid:user.uid,displayName:user.displayName||"",iconUrl,acct,dmUnread,userPlan,userUntil}))}catch(_){}
}
function onUser(u){
  _authRes();
  if(window.qrAfterLogin)setTimeout(()=>qrAfterLogin(u),0);
  if(window.featAfterUser)setTimeout(()=>featAfterUser(u),0);
  const same=!!(u&&ghost&&ghost.uid===u.uid);
  user=u;ghost=null;
  if(u)fetchBundle();else{clearCmds();sampleMode=true;loadSample()}   // ログインした瞬間に、全コマンドと有料の内容を、まとめて取得
  if(!same){iconUrl=null;if(!u){userPlan=null;userUntil=0;dmUnread=0}}
  if(!u){try{localStorage.removeItem("mc_acct")}catch(_){}}
  bar();renderPlans();loadMe();
  if(u)db.doc("users/"+u.uid).get().then(s=>{((s.data()||{}).saved||[]).forEach(x=>saved.add(x));persist();render()}).catch(console.error);
}
if(ready){try{firebase.initializeApp(firebaseConfig);auth=firebase.auth();db=firebase.firestore();auth.onAuthStateChanged(onUser);auth.getRedirectResult().catch(e=>{console.error(e);$("lmsg").textContent=loginErr(e.code);$("login").hidden=false})}catch(e){console.error(e)}}
$("login").addEventListener("click",e=>{
  if(e.target===$("login")||e.target.id==="lc"){$("login").hidden=true;return}
  const b=e.target.closest("[data-p]");if(!b)return;
  if(!ready){$("lmsg").textContent="Firebaseの設定が未入力です。firebaseConfig に値を入れてください。";return}
  const prov=PROVIDERS[b.dataset.p]();
  auth.signInWithPopup(prov).then(async res=>{
    if(pendingCred){try{await res.user.linkWithCredential(pendingCred)}catch(e){console.error(e)}pendingCred=null}
    $("login").hidden=true;
  }).catch(err=>{
    if(err.code==="auth/account-exists-with-different-credential"){
      pendingCred=err.credential||null;
      $("lmsg").textContent="このメールアドレスは、別のログイン方法ですでに登録されています。最初に使った方法（Googleなど）でログインしてください。そのあと、この方法も自動でつながります。";
      return;
    }
    if(["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/web-storage-unsupported"].includes(err.code))return auth.signInWithRedirect(prov);
    $("lmsg").textContent=loginErr(err.code);
  });
});
$("list").addEventListener("click",e=>{
  const s=e.target.closest(".star");if(!s)return;
  const id=s.dataset.id;saved.has(id)?saved.delete(id):saved.add(id);persist();render();
});
bar();
(function(){
  const els=document.querySelectorAll(".plans h2,.plans>p,.plan");
  if(!("IntersectionObserver" in window)||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  els.forEach((el,i)=>{el.classList.add("reveal");el.style.transitionDelay=Math.min(i,7)*90+"ms"});
  const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target)}}),{threshold:.12});
  els.forEach(el=>io.observe(el));
})();
// ログインなし：お試しの5件だけ。ログイン：POSTで、全コマンドと、買ったプランの内容を、1回でまとめて取得
function cmdError(){if(DATA.length)return;$("count").textContent="";$("list").innerHTML='<div class="empty">コマンドを読み込めませんでした。時間をおいて、もう一度開いてください。</div>'}
function showSample(){const s=$("sample");if(s)s.hidden=!sampleMode}
async function loadSample(){
  if(sampleBusy)return;sampleBusy=true;
  try{
    const r=await fetch(API_BASE+"/api/commands");if(!r.ok)throw 0;const j=await r.json();
    if(user)return;   // 取得中にログインしたら、そちらを使う
    setCmds(j);sampleMode=true;SELECTOR=null;BUNDLE={};bundlePlan=null;render();showSample();if(window.afterCommands)afterCommands();
  }catch(_){cmdError()}finally{sampleBusy=false}
}
async function fetchBundle(){
  if(bundleBusy||!user)return;bundleBusy=true;
  try{
    const r=await api("/api/commands",{method:"POST"});if(!r.ok)throw 0;
    const j=await r.json();BUNDLE=j.contents||{};bundlePlan=j.plan;SELECTOR=j.selector||null;if(SELECTOR)FL.addNames(SELECTOR.names);
    const pack={...j};delete pack.contents;delete pack.selector;setCmds(pack);sampleMode=false;
    try{localStorage.setItem("mc_cmds",JSON.stringify(pack))}catch(_){}   // 有料の内容は、端末に保存しない（コマンド一覧だけ）
    render();showSample();if(window.afterCommands)afterCommands();
  }catch(_){cmdError()}finally{bundleBusy=false}
}
function clearCmds(){SELECTOR=null;BUNDLE={};bundlePlan=null;try{localStorage.removeItem("mc_cmds")}catch(_){}}

// ===== API呼び出し・アイコン・メニュー =====
async function api(path,opt={}){
  if(!user&&auth)await authReadyP; // 起動直後は、ログインの確認が終わるまで待つ
  if(!user)throw new Error("not signed in");
  const t=await user.getIdToken();
  return fetch(API_BASE+path,{...opt,headers:{Authorization:"Bearer "+t,...(opt.headers||{})}});
}
async function loadMe(){
  if(!user)return;
  try{const r=await api("/api/me");if(r.ok){const d=await r.json();iconUrl=d.icon||null;cacheIcon(iconUrl);acct={name:d.name||"",hasPassword:!!d.hasPassword};dmUnread=d.dmUnread||0;userPlan=d.plan||"COPPER";userUntil=d.planUntil||0;saveCache();bar();renderPlans();if(bundlePlan&&bundlePlan!==userPlan)fetchBundle();if(window.renderRecs)renderRecs()}}catch(_){}
}
function bar(){
  const cu=user||ghost;const av=cu?`<button class="avatar" id="av" aria-label="メニュー" aria-haspopup="menu">${iconUrl?`<img src="${esc(iconSrc(iconUrl))}" alt="">`:esc((cu.displayName||"?").slice(0,1).toUpperCase())}</button>${dmUnread?'<i class="dot"></i>':""}<div class="menu" id="menu" role="menu" hidden><div class="menu-name">${esc(cu.displayName||"ログイン中")}</div><button role="menuitem" data-m="icon">アイコンを変更</button><button role="menuitem" data-m="dm">運営DM${dmUnread?` (${dmUnread})`:""}</button><button role="menuitem" data-m="mypage">マイページ</button><button role="menuitem" data-m="settings">設定</button><button role="menuitem" data-m="logout">ログアウト</button></div>`:"";
  $("authbar").innerHTML=`<div class="left">${av}</div>`+(cu?"":`<span>ログインで保存を同期</span><button class="bk" id="li">ログイン</button>`);
}
$("authbar").addEventListener("click",e=>{
  if(e.target.id==="li"){$("login").hidden=false;return}
  if(e.target.closest("#av")){$("menu").hidden=!$("menu").hidden;return}
  const m=e.target.closest("[data-m]");if(!m)return;
  $("menu").hidden=true;
  if(m.dataset.m==="icon")$("iconfile").click();
  if(m.dataset.m==="settings")openSettings();
  if(m.dataset.m==="dm")openDM();
  if(m.dataset.m==="mypage"&&window.openMyPage)openMyPage();
  if(m.dataset.m==="logout"&&auth){toast("ログアウトしました");auth.signOut()}
});
document.addEventListener("click",e=>{const mn=$("menu");if(mn&&!mn.hidden&&!e.target.closest(".left"))mn.hidden=true});
$("iconfile").addEventListener("change",async e=>{
  const f=e.target.files[0];e.target.value="";if(!f||!user)return;
  try{
    const blob=await cropIcon(f);if(!blob)return;   // 切り取り画面で「キャンセル」したら、何もしない
    const r=await api("/api/icon",{method:"POST",headers:{"Content-Type":"image/png"},body:blob});
    if(!r.ok)throw 0;
    iconUrl=(await r.json()).icon;cacheIcon(iconUrl);bar();if(!$("settings").hidden)renderSettings();
  }catch(_){alert("アイコンを変更できませんでした")}
});

// ===== リンク発行（取得ボタン） =====

// ===== 設定（画面全体を覆う） =====
let S={theme:"auto",size:"1",motion:"on"};
try{Object.assign(S,JSON.parse(localStorage.getItem("mc_settings")||"{}"))}catch(_){}
const OPTS={theme:[["auto","自動"],["light","ライト"],["dark","ダーク"]],size:[["0.9","小"],["1","標準"],["1.15","大"]],motion:[["on","あり"],["off","なし"]]};
function applySettings(){
  const r=document.documentElement;
  if(S.theme==="auto")r.removeAttribute("data-theme");else r.setAttribute("data-theme",S.theme);
  if(window.siteIcons)siteIcons();
  document.body.style.zoom=S.size;
  r.classList.toggle("no-motion",S.motion==="off");
}
function saveS(){try{localStorage.setItem("mc_settings",JSON.stringify(S))}catch(_){}applySettings()}
function renderSettings(){
  const seg=(k,l)=>`<div class="srow"><div class="slabel">${l}</div><div class="seg">${OPTS[k].map(([v,t])=>`<button data-k="${k}" data-v="${v}" aria-pressed="${S[k]===v}">${t}</button>`).join("")}</div></div>`;
  const raw=((acct.name||((user||ghost)&&(user||ghost).displayName))||"").trim(),nm=esc(raw);
  const who=`<div class="profile">${iconUrl?`<img src="${esc(iconSrc(iconUrl))}" alt="">`:`<div class="ph">${esc((raw||"?").slice(0,1).toUpperCase())}</div>`}<div><div class="pname">${nm||"名前が未設定です"}</div><div class="psub">ログイン中${userPlan?` · ${userPlan}${userUntil?`（あと${Math.max(0,Math.ceil((userUntil-Date.now())/864e5))}日）`:""}`:""}</div></div></div>`;
  $("setbody").innerHTML=`
  <section class="card"><h3>アカウント</h3>${who}
    <div class="srow"><div class="slabel">名前</div><div class="line"><input id="setname" class="set-input" maxlength="20" placeholder="2〜20文字" value="${nm}"><button class="bk" data-a="savename">保存</button></div></div>
    <div class="srow"><div class="slabel">パスワード${acct.hasPassword?"（設定済み）":""}</div><div class="line"><input id="setpw" type="password" class="set-input" placeholder="10文字以上" autocomplete="new-password"><button class="bk" data-a="savepw">${acct.hasPassword?"変更":"設定"}</button></div><div class="hint">押すと、今のアカウント（Googleなど）でもう一度ログインして確認します。名前とセットで、ログインに使えます。</div></div>
    <div class="srow"><div class="slabel">アイコン</div><div class="line"><button class="bk" data-a="icon">変更</button><button class="bk" data-a="delicon">削除</button></div></div>
  </section>
  <section class="card"><h3>ログイン方法</h3>
    <div class="srow"><div class="slabel">QRで別の端末にログイン</div><div class="line"><button class="bk" data-a="qrissue">QRを発行</button></div><div class="hint">新しい端末でQRを読み取り、ここに出る8桁の数字を入力すると、そのアカウントでログインできます。</div></div>
    <div class="srow"><div class="slabel">パスキー</div><div id="pklist"></div><div class="line"><button class="bk" data-a="pkadd">パスキーを追加</button></div><div class="hint">指紋・顔・画面ロックでログインできます。ログイン画面の「パスキーでログイン」で使います。</div></div>
  </section>
  <section class="card"><h3>通知とオフライン</h3>
    <div class="srow"><div class="slabel">運営DMの返信を通知</div><div id="pushrow"></div><div class="hint">運営から返信が来たら、スマホに通知します。iPhoneは、ホーム画面に追加したアプリで使えます。</div></div>
    <div class="srow"><div class="slabel">オフライン</div><div class="hint" id="offrow"></div></div>
  </section>
  <section class="card"><h3>表示</h3>${seg("theme","テーマ")}${seg("size","文字の大きさ")}${seg("motion","アニメーション")}</section>
  <section class="card"><h3>データ</h3><div class="srow"><div class="slabel">保存したコマンド</div><div class="line"><button class="bk" data-a="clearsaved">すべて削除</button></div></div></section>
  <button class="bk danger" data-a="logout">ログアウト</button>`;
  if(window.pkLoad)pkLoad();
  if(window.featSettings)featSettings();
}
function openSettings(){renderSettings();$("settings").hidden=false;document.body.style.overflow="hidden"}
function closeSettings(){$("settings").hidden=true;document.body.style.overflow=""}
$("settings").addEventListener("click",async e=>{
  if(e.target.id==="setclose"){closeSettings();return}
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.k){S[b.dataset.k]=b.dataset.v;saveS();renderSettings();return}
  const a=b.dataset.a;
  if(a==="icon")$("iconfile").click();
  if(a==="savename"&&user){
    const v=$("setname").value.trim();
    try{
      const r=await api("/api/account/name",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:v})});
      if(r.status===409){alert("その名前はすでに使われています");return}
      if(!r.ok){alert("名前は2〜20文字で、文字・数字・_ - が使えます");return}
      await user.updateProfile({displayName:v});acct.name=v;bar();renderSettings();
    }catch(_){alert("名前を変更できませんでした")}
  }
  if(a==="savepw"&&user){
    const pw=$("setpw").value;
    if(!acct.name){alert("先に名前を保存してください");return}
    if(pw.length<10){alert("パスワードは10文字以上にしてください");return}
    const info=user.providerData[0],key=info&&{"google.com":"google","github.com":"github","microsoft.com":"microsoft","twitter.com":"x"}[info.providerId];
    if(!key){alert("Googleなどでログインした状態で、もう一度お試しください");return}
    try{
      await user.reauthenticateWithPopup(PROVIDERS[key]()); // 今のアカウントで再ログイン。別のアカウントだとここで失敗する
      await user.getIdToken(true);
      const r=await api("/api/account/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:pw})});
      if(r.status===403){alert("再ログインの確認が取れませんでした。もう一度お試しください");return}
      if(!r.ok){alert("パスワードを設定できませんでした");return}
      $("setpw").value="";acct.hasPassword=true;renderSettings();alert("パスワードを設定しました");
    }catch(e){alert(e.code==="auth/user-mismatch"?"別のアカウントでログインされたため、変更できません":"再ログインに失敗しました")}
  }
  if(a==="delicon"&&user){try{const r=await api("/api/icon",{method:"DELETE"});if(r.ok){iconUrl=null;cacheIcon(null);bar();renderSettings()}}catch(_){alert("削除できませんでした")}}
  if(a==="clearsaved"&&confirm("保存したコマンドをすべて削除しますか？")){saved.clear();persist();render()}
  if(a==="logout"&&auth){closeSettings();toast("ログアウトしました");auth.signOut()}
  if(a==="qrissue"&&window.qrIssue)qrIssue();
  if(a==="pushtoggle"&&window.pushToggle)pushToggle();
  if(a==="pkadd"&&window.pkAdd)pkAdd();
  if(a==="pkdel"&&window.pkDel)pkDel(b.dataset.id);
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("settings").hidden)closeSettings()});
applySettings();

// ===== ダウンロード：リンクを発行して、そのままダウンロード開始（確認なし） =====
let dlBusy=false;
async function dl(file,btn){
  if(!ready||!user){$("login").hidden=false;return}
  if(dlBusy)return;dlBusy=true;
  const label=btn?btn.textContent:"";if(btn)btn.textContent="発行中…";
  try{
    const r=await api("/api/link",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file})});
    if(r.status===404){alert("ファイルがまだ用意されていません");return}
    if(r.status===403){alert("このプランでは取得できません");return}
    if(!r.ok){alert("リンクを発行できませんでした");return}
    location.href=(await r.json()).url;
  }catch(e){alert("リンクを発行できませんでした")}
  finally{dlBusy=false;if(btn)btn.textContent=label}
}

// ===== 名前とパスワードでログイン =====
$("lgo").addEventListener("click",async()=>{
  const name=$("ln").value.trim(),password=$("lp").value;
  if(!name||!password)return;
  if(!ready){$("lmsg").textContent="Firebaseの設定が未入力です。";return}
  try{
    const r=await fetch(API_BASE+"/api/login/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,password})});
    if(r.status===429){$("lmsg").textContent="失敗が続いたため、15分ほどロックされています。";return}
    if(!r.ok){$("lmsg").textContent="名前またはパスワードが違います。";return}
    await auth.signInWithCustomToken((await r.json()).token);
    $("lp").value="";$("login").hidden=true;
  }catch(e){$("lmsg").textContent="ログインに失敗しました："+(e.code||"")}
});

// ===== 運営DM（ログインした人だけ。購入の相談もここから）=====
function fmtT(t){return new Date(t).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})}
function openDM(plan){
  if(!user){$("login").hidden=false;return}
  $("dm").hidden=false;document.body.style.overflow="hidden";
  if(plan&&!$("dmtext").value)$("dmtext").value="【"+plan+"プラン】購入したいです。";
  loadDMmsgs(true);clearInterval(dmTimer);dmTimer=setInterval(()=>loadDMmsgs(false),5000);
}
function closeDM(){$("dm").hidden=true;document.body.style.overflow="";clearInterval(dmTimer)}
let dmServer=[],dmReadT=0,dmPending=[],dmSeq=0,dmBusy=false;
async function fetchDM(){
  const r=await api("/api/dm");if(!r.ok)return false;
  const d=await r.json();dmServer=d.msgs;dmReadT=d.readT||0;return true;
}
async function loadDMmsgs(force){
  if(!user)return;
  try{if(!(await fetchDM()))return;if(dmUnread){dmUnread=0;bar()}renderDM(force)}catch(_){}
}
// 自分のメッセージの下：送信中 → （送れたら何も出さない）→ 相手が読んだら「既読」
function renderDM(force){
  const sig=JSON.stringify([dmServer.map(m=>m.t),dmReadT,dmPending.map(p=>[p.id,p.state])]);
  if(!force&&sig===dmLast)return;dmLast=sig;
  const box=$("dmlist"),near=box.scrollHeight-box.scrollTop-box.clientHeight<80;
  box.replaceChildren();
  if(!dmServer.length&&!dmPending.length){const p=document.createElement("p");p.className="hint";p.textContent="購入の相談や質問を、ここから直接送れます。お支払い方法は、PayPay または Kyash です。手順は、ここでご案内します。";box.append(p)}
  const add=(cls,text,label,onclick)=>{
    const el=document.createElement("div");el.className="msg "+cls;el.textContent=text;
    const tm=document.createElement("time");tm.textContent=label;el.append(tm);
    if(onclick){el.style.cursor="pointer";el.addEventListener("click",onclick)}
    box.append(el);
  };
  for(const m of dmServer){
    const mine=m.from==="user";
    add(mine?"me":"adm",m.text,fmtT(m.t)+(mine&&m.t<=dmReadT?"　既読":""));
  }
  for(const p of dmPending){
    if(p.state==="sending")add("me",p.text,fmtT(p.t)+"　送信中");
    else add("me failed",p.text,"送信できませんでした。タップで再送",()=>{p.state="sending";renderDM(true);pumpDM()});
  }
  if(force||near)box.scrollTop=box.scrollHeight;
}
$("dmclose").addEventListener("click",closeDM);
// 押したらすぐ画面に出す（「送信中」）。裏で順番に送る
$("dmsend").addEventListener("click",()=>{
  const t=$("dmtext").value.trim();if(!t||!user)return;
  dmPending.push({id:++dmSeq,text:t,t:Date.now(),state:"sending"});
  $("dmtext").value="";renderDM(true);pumpDM();
});
async function pumpDM(){
  if(dmBusy)return;dmBusy=true;
  try{
    for(;;){
      const p=dmPending.find(x=>x.state==="sending");if(!p)break;
      let ok=false;
      for(let n=0;n<3;n++){
        try{
          const r=await api("/api/dm",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:p.text})});
          if(r.status===429){await new Promise(z=>setTimeout(z,1700));continue}  // 続けて送りすぎ：少し待って、もう一度
          ok=r.ok;break;
        }catch(_){break}
      }
      if(ok){
        let got=false;try{got=await fetchDM()}catch(_){}
        if(!got)dmServer=dmServer.concat([{from:"user",text:p.text,t:Date.now()}]);   // 取得に失敗しても、消さずに残す（次の更新で本物に入れかわる）
        dmPending=dmPending.filter(x=>x!==p);
      }else p.state="failed";
      renderDM(true);
    }
  }finally{dmBusy=false}
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("dm").hidden)closeDM()});
setInterval(async()=>{   // 画面を開いていない間も、1分ごとに新着を確認して印を出す
  if(!user||!$("dm").hidden)return;
  try{const r=await api("/api/me");if(!r.ok)return;const d=await r.json();if((d.dmUnread||0)!==dmUnread){dmUnread=d.dmUnread||0;const mn=$("menu");if(!mn||mn.hidden)bar()}}catch(_){}
},60000);

// ===== プランごとの「VIEW」と「DMで購入」 =====
const RANKS={COPPER:0,IRON:1,GOLD:2,DIAMOND:3,NETHERITE:4,COMMAND:5};
const BUYABLE=new Set(["IRON"]);   // ワールドが入るプラン（DIAMOND以上）は、Mojangへの確認が取れるまで購入できない。GOLDは中身ができるまで
function renderPlans(){
  document.querySelectorAll(".pact").forEach(el=>{
    const p=el.dataset.plan,b=document.createElement("button");
    const owned=p==="COPPER"||(userPlan&&RANKS[p]<=RANKS[userPlan]);   // 今のプラン以下は、購入ではなく VIEW
    if(owned){b.className="view";b.textContent="VIEW";b.addEventListener("click",()=>openPlanView(p))}
    else if(BUYABLE.has(p)){b.className="view buydm";b.textContent=p==="COMMAND"?"DMで相談・注文":"DMで購入";b.addEventListener("click",()=>openDM(p))}
    else{b.disabled=true;b.textContent="準備中"}
    el.replaceChildren(b);
  });
}
function closePV(){$("pv").hidden=true;document.body.style.overflow=""}
function pvItem(title,text,btn){
  const d=document.createElement("div");d.className="pv-item";
  const h=document.createElement("h3");h.textContent=title;const p=document.createElement("p");p.textContent=text;d.append(h,p);
  if(btn)d.append(btn);return d;
}
function worldBtn(file){const b=document.createElement("button");b.className="bk go";b.textContent="ワールドを取得";b.addEventListener("click",()=>dl(file,b));return b}
// 有料の中身は、サーバーでプランを確認してから受け取る（端末には保存しない）
async function loadPaid(id,box){
  if(BUNDLE[id]){const w=document.createElement("div");w.innerHTML=BUNDLE[id];box.append(w);return}   // ログイン直後に取得ずみ：すぐ表示
  const ph=document.createElement("p");ph.className="hint";ph.textContent="読み込み中…";box.append(ph);
  try{
    const r=await api("/api/content",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
    if(ph.parentNode!==box)return;
    if(r.status===403){ph.textContent="このプランでは見られません。プランの期限が切れているかもしれません。";return}
    if(!r.ok)throw new Error("content");
    const d=await r.json();
    const wrap=document.createElement("div");wrap.innerHTML=d.html;ph.replaceWith(wrap);
  }catch(e){ph.textContent="読み込めませんでした。通信を確認して、もう一度開いてください。"}
}
function openPlanView(p){
  if(p==="COPPER"){openViewer();return}   // 銅は、コマンド一覧の一番下に「ワールドを取得」がある
  const box=$("pvb");box.replaceChildren();$("pvt").textContent=p;
  if(p==="IRON"){
    box.append(pvItem("練習ワールド「executeラボ」","台のボタンを押すと、その場で execute が動いて、チャットにやさしい説明が出ます。「もし○○の座標に△△のブロックがあったら、ゾンビを出す」のような条件つきの命令も、実際に試せます。コマンドブロックの中身は、そのまま読めて、書きかえられます。",worldBtn("iron-execute.mcworld")));
    loadPaid("iron-execute",box);
  }
  else if(p==="GOLD")box.append(pvItem("execute の実用コマンド50個","準備中です。できあがったら、ここに追加されます。"));
  else if(p==="DIAMOND")box.append(pvItem("仕掛けワールド「天罰の隕石」","夜と雷雨の中、地面に炎の輪が広がり、空から巨大隕石が落ちて、エンドクリスタルの連続爆発で地形が砕けます。釣竿を投げると始まります。",worldBtn("meteor.mcworld")));
  else if(p==="NETHERITE"){
    box.append(pvItem("仕掛けワールド「竜巻」","12段の渦が育ち、進路の地形をえぐりながらゆっくり進む竜巻です。釣竿を投げると始まります。",worldBtn("tornado.mcworld")));
    box.append(pvItem("30〜100コマンドのセット50個","準備中です。できあがったら、ここに追加されます。"));
  }else if(p==="COMMAND"){
    const b=document.createElement("button");b.className="bk go";b.textContent="DMで相談する";b.addEventListener("click",()=>{closePV();openDM("COMMAND")});
    box.append(pvItem("完全オーダーメイド","作ってほしいコマンドや仕掛けを、運営DMで相談してください。",b));
  }
  $("pv").hidden=false;$("pv").scrollTop=0;document.body.style.overflow="hidden";
}
$("pvclose").addEventListener("click",closePV);
$("vworld").addEventListener("click",()=>dl("copper-sample.mcworld",$("vworld")));
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("pv").hidden)closePV()});
renderPlans();

// ===== 起動：前回のログイン状態を端末から先に読み込んで、すぐ表示（Firebaseの確認はあとから裏で）=====
(function(){
  try{
    const c=JSON.parse(localStorage.getItem("mc_acct")||"null");
    if(c&&c.uid&&!user){
      ghost={uid:c.uid,displayName:c.displayName||""};
      iconUrl=c.iconUrl||null;if(c.acct)acct=c.acct;dmUnread=c.dmUnread||0;userPlan=c.userPlan||null;userUntil=c.userUntil||0;
      bar();renderPlans();
    }
  }catch(_){}
})();
