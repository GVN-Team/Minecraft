// ===== パスキー =====
(function(){
const el=id=>document.getElementById(id);
const b64e=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64d=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");s+="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer};
const ok=()=>!!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext);
const post=(path,body,authed)=>{
  const o={method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})};
  return authed?api(path,o):fetch(API_BASE+path,o);
};
const cancelled=e=>e&&(e.name==="NotAllowedError"||e.name==="AbortError");

// ---- ログイン（ログイン画面）----
async function pkLogin(){
  const msg=el("lmsg");
  if(!ok()){msg.textContent="この端末・ブラウザは、パスキーに対応していません。";return}
  msg.textContent="パスキーを確認しています…";
  try{
    const r=await post("/api/pk/auth-options");if(!r.ok)throw new Error("options");
    const o=await r.json();
    const c=await navigator.credentials.get({publicKey:{challenge:b64d(o.challenge),rpId:o.rpId,userVerification:o.userVerification,timeout:o.timeout}});
    const a=c.response;
    const v=await post("/api/pk/auth-verify",{id:c.id,clientDataJSON:b64e(a.clientDataJSON),authenticatorData:b64e(a.authenticatorData),signature:b64e(a.signature)});
    if(!v.ok)throw new Error("verify");
    await auth.signInWithCustomToken((await v.json()).token);
    msg.textContent="";el("login").hidden=true;
  }catch(e){msg.textContent=cancelled(e)?"キャンセルしました。":"パスキーでログインできませんでした。先にこの端末でパスキーを追加しているか、確認してください。"}
}

// ---- 追加・一覧・削除（設定）----
async function pkAdd(){
  if(!user)return;
  if(!ok()){alert("この端末・ブラウザは、パスキーに対応していません");return}
  const name=prompt("パスキーの名前（どの端末か分かるように）","パスキー "+new Date().toLocaleDateString("ja-JP"));
  if(name===null)return;
  try{
    const r=await post("/api/pk/reg-options",{},true);
    if(!r.ok){alert(r.status===400?"パスキーは10個まで追加できます":"追加できませんでした");return}
    const o=await r.json();
    const c=await navigator.credentials.create({publicKey:{
      challenge:b64d(o.challenge),rp:o.rp,
      user:{id:b64d(o.user.id),name:o.user.name,displayName:o.user.displayName},
      pubKeyCredParams:o.pubKeyCredParams,authenticatorSelection:o.authenticatorSelection,
      attestation:"none",timeout:o.timeout,
      excludeCredentials:o.excludeCredentials.map(x=>({type:"public-key",id:b64d(x.id)}))
    }});
    const a=c.response;
    if(!a.getPublicKey||!a.getPublicKeyAlgorithm||!a.getPublicKey()){alert("このブラウザは、パスキーの追加に対応していません");return}
    const v=await post("/api/pk/reg-verify",{id:c.id,clientDataJSON:b64e(a.clientDataJSON),publicKey:b64e(a.getPublicKey()),alg:a.getPublicKeyAlgorithm(),name:name.trim()||"パスキー"},true);
    if(!v.ok){alert(v.status===409?"このパスキーはすでに追加されています":"追加できませんでした");return}
    alert("パスキーを追加しました");
    pkLoad();
  }catch(e){if(!cancelled(e))alert("追加できませんでした")}
}
async function pkLoad(){
  const box=el("pklist");if(!box||!user)return;
  try{
    const r=await api("/api/pk/list",{method:"POST"});if(!r.ok)return;
    const l=(await r.json()).passkeys||[];
    const day=t=>new Date(t*1000).toLocaleDateString("ja-JP");
    box.innerHTML=l.length?l.map(p=>`<div class="line pkrow"><div class="pkname">${esc(p.name)}<span class="hint">追加 ${day(p.created)}${p.last?` · 最後に使用 ${day(p.last)}`:""}</span></div><button class="bk" data-a="pkdel" data-id="${esc(p.hash)}">削除</button></div>`).join(""):`<div class="hint">まだありません。</div>`;
  }catch(e){}
}
async function pkDel(hash){
  if(!user||!confirm("このパスキーを削除しますか？（この端末のパスキーでは、ログインできなくなります）"))return;
  try{const r=await api("/api/pk/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({hash})});if(!r.ok)throw 0;pkLoad()}
  catch(e){alert("削除できませんでした")}
}
window.pkAdd=pkAdd;window.pkLoad=pkLoad;window.pkDel=pkDel;
el("pklogin").addEventListener("click",pkLogin);
})();
