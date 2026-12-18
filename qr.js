// ===== QRログイン =====
// 未ログインの端末：QRと8桁の数字を出して待つ。ログイン済みの端末：QRを読み取る（またはコードを貼る）→ 承認
(function(){
const el=id=>document.getElementById(id);
const CODE_RE=/[A-Za-z0-9_-]{512}/;
let st=null,busy=false,pendingCode=null;

function stopPoll(){if(st&&st.timer){clearInterval(st.timer);st.timer=null}}
function svgOf(text){
  const q=qrcode(0,"L");q.addData(text);q.make();
  const n=q.getModuleCount(),m=4;let d="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x+m} ${y+m}h1v1h-1z`;
  const s=n+m*2;
  return `<svg viewBox="0 0 ${s} ${s}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="ログイン用QRコード"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// ---- 未ログイン側 ----
async function qrStart(){
  el("login").hidden=true;el("qrx").hidden=false;
  el("qrx-img").innerHTML="";el("qrx-digits").textContent="";el("qrx-code").value="";
  el("qrx-msg").textContent="準備中…";stopPoll();
  try{
    const r=await fetch(API_BASE+"/api/qr/start",{method:"POST"});
    if(!r.ok)throw new Error("start");
    const d=await r.json();
    st={code:d.code,pollKey:d.pollKey,until:Date.now()+d.expiresIn*1000,timer:null};
    el("qrx-code").value=d.code;
    el("qrx-digits").textContent=d.digits.replace(/(\d{4})(\d{4})/,"$1 $2");
    if(typeof qrcode==="function")el("qrx-img").innerHTML=svgOf(location.origin+"/#qr="+d.code);
    el("qrx-msg").textContent="ログイン済みの端末でQRを読み取ってください。読み取れないときは、下のコードをコピーして、ログイン済みの端末に貼り付けます。";
    st.timer=setInterval(poll,2000);
  }catch(e){el("qrx-msg").textContent="QRを作れませんでした。時間をおいて、もう一度お試しください。"}
}
async function poll(){
  if(!st||busy)return;
  if(Date.now()>st.until){stopPoll();el("qrx-msg").textContent="期限が切れました。「閉じる」を押して、もう一度やり直してください。";return}
  busy=true;
  try{
    const r=await fetch(API_BASE+"/api/qr/poll",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:st.code,pollKey:st.pollKey})});
    if(r.status===410){stopPoll();el("qrx-msg").textContent="期限が切れました。「閉じる」を押して、もう一度やり直してください。";return}
    if(!r.ok)return;
    const d=await r.json();
    if(d.status==="approved"){stopPoll();await auth.signInWithCustomToken(d.token);st=null;el("qrx").hidden=true}
  }catch(e){}finally{busy=false}
}
function qrClose(){stopPoll();st=null;el("qrx").hidden=true}

// ---- ログイン済み側 ----
function openApprove(code){
  el("qra-in").value=code||"";el("qra-step").innerHTML="";el("qra-msg").textContent="ログインしたい端末のQRを読み取るか、そのコードを貼り付けてください。";
  el("qra").hidden=false;
}
function codeOf(){const m=CODE_RE.exec(el("qra-in").value||"");return m?m[0]:null}
function say(t){el("qra-msg").textContent=t}
function errText(status){
  return status===410?"期限が切れているか、使えないコードです。ログインしたい端末で、QRを作り直してください。":
    status===409?"このコードはすでに使われました。":
    status===429?"間違いが続いたため、このコードは無効になりました。QRを作り直してください。":
    status===403?"数字が違います。":"うまくいきませんでした。もう一度お試しください。";
}
async function post(path,body){
  return api(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}
async function modeSee(){
  const code=codeOf();if(!code){say("コードが読み取れません。512文字すべてを貼り付けてください。");return}
  say("確認中…");
  const r=await post("/api/qr/info",{code,show:true});
  if(!r.ok){say(errText(r.status));return}
  const d=await r.json();
  el("qra-step").innerHTML=`<div class="qrx-digits">${d.digits.replace(/(\d{4})(\d{4})/,"$1 $2")}</div><button class="bk go" id="qra-ok">同じ数字です。承認する</button>`;
  say("ログインしたい端末の画面に、この数字が出ていますか？ 同じときだけ承認してください。");
  el("qra-ok").onclick=async()=>{
    const r2=await post("/api/qr/approve",{code,confirmed:true});
    if(!r2.ok){say(errText(r2.status));return}
    el("qra-step").innerHTML="";say("承認しました。もう一方の端末がログインします。");
  };
}
async function modeType(){
  const code=codeOf();if(!code){say("コードが読み取れません。512文字すべてを貼り付けてください。");return}
  say("確認中…");
  const r=await post("/api/qr/info",{code});
  if(!r.ok){say(errText(r.status));return}
  el("qra-step").innerHTML=`<input id="qra-dg" class="set-input" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="8桁の数字"><button class="bk go" id="qra-ok">承認する</button>`;
  say("ログインしたい端末に出ている8桁の数字を入力してください。");
  el("qra-ok").onclick=async()=>{
    const r2=await post("/api/qr/approve",{code,digits:el("qra-dg").value});
    if(!r2.ok){say(errText(r2.status));if(r2.status===429||r2.status===410)el("qra-step").innerHTML="";return}
    el("qra-step").innerHTML="";say("承認しました。もう一方の端末がログインします。");
  };
}

// ---- 読み取り（スマホのカメラで #qr=... のURLが開かれたとき）----
function readHash(){
  const m=/^#qr=([A-Za-z0-9_-]{512})$/.exec(location.hash);
  if(!m)return;
  pendingCode=m[1];history.replaceState(null,"",location.pathname+location.search); // コードをURLに残さない
  if(typeof user!=="undefined"&&user){openApprove(pendingCode);pendingCode=null}
  else if(typeof auth!=="undefined"&&auth&&auth.currentUser===null&&window.__authKnown){showLoginFirst()}
}
function showLoginFirst(){el("login").hidden=false;el("lmsg").textContent="別の端末をログインさせるには、まずこの端末でログインしてください。ログインすると、承認の画面が開きます。"}
window.qrAfterLogin=function(u){
  window.__authKnown=true;
  if(!pendingCode)return;
  if(u){openApprove(pendingCode);pendingCode=null}else showLoginFirst();
};
window.qrOpenApprove=()=>openApprove("");

el("qrstart").addEventListener("click",qrStart);
el("qrx-close").addEventListener("click",qrClose);
el("qrx-copy").addEventListener("click",async()=>{
  if(!st)return;const t=el("qrx-copy");
  try{await navigator.clipboard.writeText(st.code);t.textContent="コピーしました"}
  catch(e){el("qrx-code").select();t.textContent="選択しました（長押しでコピー）"}
  setTimeout(()=>{t.textContent="コードをコピー"},2500);
});
el("qra-see").addEventListener("click",modeSee);
el("qra-type").addEventListener("click",modeType);
el("qra-close").addEventListener("click",()=>{el("qra").hidden=true});
window.addEventListener("hashchange",readHash);
readHash();
})();
