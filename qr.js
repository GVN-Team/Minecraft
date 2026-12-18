// ===== QRログイン =====
// ログイン済みの端末（設定 → QRを発行）：QRと8桁の数字を出す
// 新しい端末（ログイン画面 → QRコードでログイン）：QRをカメラで読み取り（またはコードを貼り付け）、8桁の数字を入力
(function(){
const el=id=>document.getElementById(id);
const CODE_RE=/[A-Za-z0-9_-]{512}/;
let issued=null,tick=null;

function svgOf(text){
  const q=qrcode(0,"L");q.addData(text);q.make();
  const n=q.getModuleCount(),m=4;let d="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x+m} ${y+m}h1v1h-1z`;
  const s=n+m*2;
  return `<svg viewBox="0 0 ${s} ${s}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="ログイン用QRコード"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// ---- 発行（ログイン済み側）----
function stopTick(){if(tick){clearInterval(tick);tick=null}}
async function qrIssue(){
  if(!(user||ghost))return;
  stopTick();issued=null;
  el("qrx").hidden=false;el("qrx-img").innerHTML="";el("qrx-digits").textContent="";
  el("qrx-msg").textContent="準備中…";
  try{
    const r=await api("/api/qr/create",{method:"POST"});
    if(!r.ok)throw new Error("create");
    const d=await r.json();
    issued={code:d.code,until:Date.now()+d.expiresIn*1000};
    el("qrx-digits").textContent=d.digits.replace(/(\d{4})(\d{4})/,"$1 $2");
    if(typeof qrcode==="function")el("qrx-img").innerHTML=svgOf(location.origin+"/#qr="+d.code);
    const upd=()=>{
      const left=Math.max(0,Math.ceil((issued.until-Date.now())/1000));
      if(!left){stopTick();el("qrx-msg").textContent="期限が切れました。「閉じる」を押して、もう一度発行してください。";el("qrx-img").innerHTML="";el("qrx-digits").textContent="";return}
      el("qrx-msg").textContent=`新しい端末のカメラでこのQRを読み取り、上の8桁の数字を入力してください。（あと${Math.floor(left/60)}分${String(left%60).padStart(2,"0")}秒）QRと数字は、他の人に見せないでください。読み取れないときは、コードをコピーして、新しい端末の「QRコードでログイン」に貼り付けます。`;
    };
    upd();tick=setInterval(upd,1000);
  }catch(e){el("qrx-msg").textContent="QRを発行できませんでした。時間をおいて、もう一度お試しください。"}
}
function qrIssueClose(){stopTick();issued=null;el("qrx").hidden=true}

// ---- 引き換え（新しい端末側）----
function openRedeem(code){
  el("login").hidden=true;
  el("qra-in").value=code||"";el("qra-dg").value="";el("qra-msg").textContent="ログイン済みの端末で「QRを発行」し、そのQRを読み取るか、コードを貼り付けてください。そのあと、その端末に出ている8桁の数字を入力します。";
  el("qra").hidden=false;
}
function errText(status){
  return status===410?"期限が切れているか、使えないコードです。ログイン済みの端末で、QRを発行し直してください。":
    status===429?"間違いが続いたため、このコードは無効になりました。QRを発行し直してください。":
    status===403?"数字が違います。":
    status===400?"コードと8桁の数字を入力してください。":"うまくいきませんでした。もう一度お試しください。";
}
async function redeem(){
  const m=CODE_RE.exec(el("qra-in").value||"");
  const dg=(el("qra-dg").value||"").replace(/\D/g,"");
  if(!m){el("qra-msg").textContent="コードが読み取れません。512文字すべてを貼り付けてください。";return}
  if(dg.length!==8){el("qra-msg").textContent="8桁の数字を入力してください。";return}
  el("qra-go").disabled=true;el("qra-msg").textContent="確認中…";
  try{
    const r=await fetch(API_BASE+"/api/qr/redeem",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:m[0],digits:dg})});
    if(!r.ok){el("qra-msg").textContent=errText(r.status);if(r.status===429||r.status===410)el("qra-dg").value="";return}
    const d=await r.json();
    await auth.signInWithCustomToken(d.token);
    el("qra-in").value="";el("qra-dg").value="";el("qra").hidden=true;
  }catch(e){el("qra-msg").textContent="うまくいきませんでした。もう一度お試しください。"}
  finally{el("qra-go").disabled=false}
}

// ---- カメラで読み取ったとき（URLの #qr=...）----
function readHash(){
  const m=/^#qr=([A-Za-z0-9_-]{512})$/.exec(location.hash);
  if(!m)return;
  history.replaceState(null,"",location.pathname+location.search); // コードをURLに残さない
  openRedeem(m[1]);
}
window.qrAfterLogin=function(u){if(u)el("qra").hidden=true};
window.qrIssue=qrIssue;

el("qrstart").addEventListener("click",()=>openRedeem(""));
el("qra-go").addEventListener("click",redeem);
el("qra-close").addEventListener("click",()=>{el("qra").hidden=true});
el("qrx-close").addEventListener("click",qrIssueClose);
el("qrx-copy").addEventListener("click",async()=>{
  if(!issued)return;const t=el("qrx-copy");let done=false;
  try{await navigator.clipboard.writeText(issued.code);done=true}
  catch(e){
    try{const ta=document.createElement("textarea");ta.value=issued.code;ta.style.cssText="position:fixed;left:-9999px;top:0";document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);done=document.execCommand("copy");ta.remove()}catch(_){}
  }
  t.textContent=done?"コピーしました":"コピーできませんでした";
  setTimeout(()=>{t.textContent="コードをコピー"},2500);
});
window.addEventListener("hashchange",readHash);
readHash();
})();
