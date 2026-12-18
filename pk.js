// ===== パスキー =====
(function(){
const el=id=>document.getElementById(id);
const b64e=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64d=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");s+="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const supported=()=>!!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext);
const cancelled=e=>e&&(e.name==="NotAllowedError"||e.name==="AbortError");
const cu=()=>user||ghost;
const post=(path,body,authed)=>{
  const o={method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})};
  return authed?api(path,o):fetch(API_BASE+path,o);
};

// ---- ログイン：確認用データを先に取っておく（押してすぐ認証画面が出る。Safariの「タップ直後でないと不可」対策にもなる）----
let pre=null,preAt=0;
function prefetchAuth(){
  if(pre&&Date.now()-preAt<240000)return;
  preAt=Date.now();
  pre=post("/api/pk/auth-options").then(r=>r.ok?r.json():null).catch(()=>null);
}
async function getAuthOpts(){
  const p=pre&&Date.now()-preAt<240000?pre:null;pre=null;
  if(p){const o=await p;if(o)return o}
  const r=await post("/api/pk/auth-options");if(!r.ok)throw new Error("options");
  return r.json();
}
async function pkLogin(){
  const msg=el("lmsg");
  if(!supported()){msg.textContent="この端末・ブラウザは、パスキーに対応していません。";return}
  msg.textContent="パスキーを確認しています…";
  try{
    const o=await getAuthOpts();
    const c=await navigator.credentials.get({publicKey:{challenge:b64d(o.challenge),rpId:o.rpId,userVerification:o.userVerification,timeout:o.timeout}});
    const a=c.response;
    const v=await post("/api/pk/auth-verify",{id:c.id,clientDataJSON:b64e(a.clientDataJSON),authenticatorData:b64e(a.authenticatorData),signature:b64e(a.signature)});
    if(!v.ok)throw new Error("verify");
    await auth.signInWithCustomToken((await v.json()).token);
    msg.textContent="";el("login").hidden=true;
  }catch(e){msg.textContent=cancelled(e)?"キャンセルしました。":"パスキーでログインできませんでした。先にこの端末でパスキーを追加しているか、確認してください。"}
}

// ---- 一覧（端末に覚えておいて、設定を開いたらすぐ表示。裏で最新にする）----
let list=null;
const CK="mc_pk";
function readCache(){
  try{const c=JSON.parse(localStorage.getItem(CK)||"null");if(c&&cu()&&c.uid===cu().uid&&Array.isArray(c.list))return c.list}catch(_){}
  return null;
}
function writeCache(){try{if(cu()&&list)localStorage.setItem(CK,JSON.stringify({uid:cu().uid,list}))}catch(_){}}
function pkRender(){
  const box=el("pklist");if(!box)return;
  const day=t=>new Date(t*1000).toLocaleDateString("ja-JP");
  if(list===null){box.innerHTML=`<div class="hint">読み込み中…</div>`;return}
  box.innerHTML=list.length?list.map(p=>`<div class="line pkrow"><div class="pkname">${esc(p.name)}<span class="hint">追加 ${day(p.created)}${p.last?` · 最後に使用 ${day(p.last)}`:""}</span></div><button class="bk" data-a="pkdel" data-id="${esc(p.hash)}">削除</button></div>`).join(""):`<div class="hint">まだありません。</div>`;
}
async function pkLoad(){
  if(!cu())return;
  if(list===null)list=readCache();
  pkRender();
  try{
    const r=await api("/api/pk/list",{method:"POST"});if(!r.ok)return;
    list=(await r.json()).passkeys||[];writeCache();pkRender();
  }catch(e){}
}
async function pkDel(hash){
  if(!cu()||!confirm("このパスキーを削除しますか？（このパスキーでは、ログインできなくなります）"))return;
  const old=list;
  list=(list||[]).filter(p=>p.hash!==hash);writeCache();pkRender(); // 先に画面から消す
  try{const r=await api("/api/pk/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({hash})});if(!r.ok)throw 0}
  catch(e){list=old;writeCache();pkRender();alert("削除できませんでした")}
}

// ---- 追加（名前を入れる画面 → 確認中…の表示 → 完了したらすぐ一覧に出す）----
let regOpts=null,dots=null;
function prefetchReg(){
  regOpts=post("/api/pk/reg-options",{},true).then(async r=>{if(!r.ok){const e=new Error("opts");e.status=r.status;throw e}return r.json()});
  regOpts.catch(()=>{});
}
function busy(on){
  el("pkn-st").hidden=!on;el("pkn-go").disabled=on;el("pkn-in").disabled=on;el("pkn-close").disabled=on;
  if(dots){clearInterval(dots);dots=null}
  if(on){let n=1;el("pkn-tx").textContent="確認中.";dots=setInterval(()=>{n=n%3+1;el("pkn-tx").textContent="確認中"+".".repeat(n)},450)}
}
function pkAdd(){
  if(!cu())return;
  busy(false);el("pkn-msg").textContent="";
  el("pkn-in").value="パスキー "+new Date().toLocaleDateString("ja-JP");
  el("pkname").hidden=false;
  if(!supported()){el("pkn-msg").textContent="この端末・ブラウザは、パスキーに対応していません。";el("pkn-go").disabled=true;return}
  prefetchReg();
  setTimeout(()=>{el("pkn-in").focus();el("pkn-in").select()},50);
}
async function pkDo(){
  const name=el("pkn-in").value.trim()||"パスキー";
  el("pkn-msg").textContent="";busy(true);
  try{
    const o=await regOpts; // 先に取ってあるので、すぐ認証画面が出る
    const c=await navigator.credentials.create({publicKey:{
      challenge:b64d(o.challenge),rp:o.rp,
      user:{id:b64d(o.user.id),name:o.user.name,displayName:o.user.displayName},
      pubKeyCredParams:o.pubKeyCredParams,authenticatorSelection:o.authenticatorSelection,
      attestation:"none",timeout:o.timeout,
      excludeCredentials:o.excludeCredentials.map(x=>({type:"public-key",id:b64d(x.id)}))
    }});
    const a=c.response;
    if(!a.getPublicKey||!a.getPublicKeyAlgorithm||!a.getPublicKey()){busy(false);el("pkn-msg").textContent="このブラウザは、パスキーの追加に対応していません。";return}
    const v=await post("/api/pk/reg-verify",{id:c.id,clientDataJSON:b64e(a.clientDataJSON),publicKey:b64e(a.getPublicKey()),alg:a.getPublicKeyAlgorithm(),name},true);
    if(!v.ok){const e=new Error("verify");e.status=v.status;throw e}
    // 追加できた：すぐ一覧に出す（ハッシュは端末側で同じ計算ができる）
    const hash=hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c.id)));
    if(list===null)list=readCache()||[];
    list=list.filter(p=>p.hash!==hash).concat([{hash,name:name.slice(0,30),created:Math.floor(Date.now()/1000),last:0}]);
    writeCache();pkRender();busy(false);el("pkname").hidden=true;
    pkLoad();
  }catch(e){
    busy(false);prefetchReg();
    el("pkn-msg").textContent=cancelled(e)?"キャンセルしました。もう一度「追加する」を押してください。":
      e.status===409?"このパスキーは、すでに追加されています。":
      e.name==="InvalidStateError"?"この端末のパスキーは、すでに追加されています。":
      e.message==="opts"&&e.status===400?"パスキーは10個まで追加できます。":"追加できませんでした。もう一度お試しください。";
  }
}
window.pkAdd=pkAdd;window.pkLoad=pkLoad;window.pkDel=pkDel;
el("pklogin").addEventListener("click",pkLogin);
el("pkn-go").addEventListener("click",pkDo);
el("pkn-in").addEventListener("keydown",e=>{if(e.key==="Enter"&&!el("pkn-go").disabled)pkDo()});
el("pkn-close").addEventListener("click",()=>{busy(false);el("pkname").hidden=true});
document.addEventListener("click",e=>{if(e.target.id==="li")prefetchAuth()},true);
})();
