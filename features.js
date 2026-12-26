// ===== 追加機能：コマンドを作る／最近・よく使う／保存の整理／検索の強化の仕上げ／リンク共有／あなたのおすすめ／マイページ／返信の通知／オフライン =====
(function(){
"use strict";
const FL=window.FL;
const RANKS=["COPPER","IRON","GOLD","DIAMOND","NETHERITE","COMMAND"];
const PLANCOL={COPPER:"#b8693d",IRON:"#8a949c",GOLD:"#d4a21f",DIAMOND:"#2fb8c4",NETHERITE:"#7d6672",COMMAND:"#a8472f"};
const rowOf=n=>DATA.find(r=>r[1]===n);
const who=()=>user||ghost;
const jsonH={"Content-Type":"application/json"};
const fmtD=t=>new Date(t).toLocaleDateString("ja-JP",{year:"numeric",month:"numeric",day:"numeric"});

// ---------- 使った記録／フォルダ：端末に保存し、ログイン中は、ほかの端末とも同期 ----------
let USE={},ORG={folders:[],map:{},order:[],at:0,f:"all"},prefsTimer=null;
try{USE=JSON.parse(localStorage.getItem("mc_use")||"{}")}catch(_){}
try{Object.assign(ORG,JSON.parse(localStorage.getItem("mc_org")||"{}"))}catch(_){}
function saveLocal(){try{localStorage.setItem("mc_use",JSON.stringify(USE));localStorage.setItem("mc_org",JSON.stringify(ORG))}catch(_){}}
function prefsDirty(){saveLocal();if(!user)return;clearTimeout(prefsTimer);prefsTimer=setTimeout(prefsPush,1500)}
async function prefsPush(){try{await api("/api/prefs",{method:"PUT",headers:jsonH,body:JSON.stringify({org:ORG,use:USE})})}catch(_){}}
async function prefsPull(){
  try{
    const r=await api("/api/prefs");if(!r.ok)return;
    const d=await r.json(),sOrg=d.org||{at:0};
    if((sOrg.at||0)>(ORG.at||0)){ORG.folders=sOrg.folders||[];ORG.map=sOrg.map||{};ORG.order=sOrg.order||[];ORG.at=sOrg.at}
    const before=Object.keys(USE).length;USE=FL.mergeUse(USE,d.use);saveLocal();
    if((ORG.at||0)>(sOrg.at||0)||before>Object.keys(d.use||{}).length)prefsDirty();
    render();
  }catch(_){}
}
const newId=()=>Math.random().toString(36).slice(2,8);
function touchOrg(){ORG.at=Date.now();prefsDirty()}

// ---------- 小さな入力画面（フォルダの名前など） ----------
function askText(title,def){
  return new Promise(res=>{
    const inp=$("ask-in");$("ask-t").textContent=title;inp.value=def||"";$("askdlg").hidden=false;
    setTimeout(()=>{inp.focus();inp.select()},50);
    const done=v=>{$("askdlg").hidden=true;$("ask-ok").onclick=$("ask-cancel").onclick=inp.onkeydown=null;res(v)};
    $("ask-ok").onclick=()=>done(inp.value.trim()||null);$("ask-cancel").onclick=()=>done(null);
    inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();done(inp.value.trim()||null)}};
  });
}

// ---------- 最近使った・よく使う ----------
window.trackUse=n=>{
  if(!n||!rowOf(n))return;
  const u=USE[n]||(USE[n]={n:0,t:0});u.n++;u.t=Date.now();prefsDirty();renderRecent();
};
function renderRecent(){
  const box=$("recent");if(!box)return;
  if(cat!=="all"||$("q").value.trim()||!DATA.length){box.hidden=true;return}
  const ents=Object.entries(USE).filter(([n])=>rowOf(n));
  const rec=ents.slice().sort((a,b)=>b[1].t-a[1].t).slice(0,5).map(e=>e[0]);
  const freq=ents.filter(e=>e[1].n>=2).sort((a,b)=>b[1].n-a[1].n||b[1].t-a[1].t).slice(0,5).map(e=>e[0]);
  if(!rec.length){box.hidden=true;return}
  const sec=(t,l)=>`<div class="rc"><span class="rc-t">${t}</span>${l.map(n=>`<button class="rc-b" data-jump="${esc(n)}">/${esc(n)}</button>`).join("")}</div>`;
  box.hidden=false;box.innerHTML=sec("最近使った",rec)+(freq.length?sec("よく使う",freq):"");
}

// ---------- リンク共有・ジャンプ ----------
function jumpTo(n){
  if(!rowOf(n))return;
  if($("viewer").hidden)openViewer();
  cat="all";$("q").value="";$("qc").hidden=true;chips();render();
  const el=document.querySelector(`#list [data-name="${CSS.escape(n)}"]`);
  if(el){el.scrollIntoView({behavior:"smooth",block:"start"});el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),1900)}
}
async function shareCmd(n){
  const r=rowOf(n);if(!r)return;
  const url=location.origin+"/#c="+encodeURIComponent(n);
  if(navigator.share){try{await navigator.share({title:"/"+n+"　"+r[2],text:r[2],url});return}catch(e){if(e&&e.name==="AbortError")return}}
  let ok=false;try{await navigator.clipboard.writeText(url);ok=true}catch(_){
    const t=document.createElement("textarea");t.value=url;t.style.cssText="position:fixed;left:-9999px";document.body.appendChild(t);t.select();try{ok=document.execCommand("copy")}catch(_){}t.remove();
  }
  toast(ok?"リンクをコピーしました":"コピーできませんでした");
}
let pendingJump=null,pendingDM=false;
// ---------- Discordでログイン（Workerが仲介。戻ってきたら、短いコードを、ログイン用のトークンに引き換える）----------
async function discordRedeem(code){
  if(!auth){$("lmsg").textContent="ログインの準備ができていません。";$("login").hidden=false;return}
  try{
    const r=await fetch(API_BASE+"/api/discord/redeem",{method:"POST",headers:jsonH,body:JSON.stringify({code})});
    if(!r.ok)throw new Error("redeem");
    const d=await r.json(),cred=await auth.signInWithCustomToken(d.token);
    if(cred.user&&!cred.user.displayName){await cred.user.updateProfile({displayName:d.name,photoURL:d.avatar||null}).catch(()=>{});saveCache();bar()}
    $("login").hidden=true;toast("ログインしました");
  }catch(_){$("lmsg").textContent="Discordでログインできませんでした。もう一度お試しください。";$("login").hidden=false}
}
const DCERR={cancel:"Discordでのログインを、やめました。",bad:"ログインの確認に失敗しました。もう一度お試しください。",expired:"時間が過ぎました。もう一度お試しください。",token:"Discordとのやりとりに失敗しました。",user:"Discordのアカウント情報を取得できませんでした。",error:"Discordでログインできませんでした。"};
$("dclogin").addEventListener("click",()=>{location.href=API_BASE+"/api/discord/start"});
function handleHash(){
  const dc=/^#dc=([A-Za-z0-9_-]{20,40})$/.exec(location.hash);
  if(dc){history.replaceState(null,"",location.pathname+location.search);discordRedeem(dc[1]);return}
  const de=/^#dcerr=([a-z]+)$/.exec(location.hash);
  if(de){history.replaceState(null,"",location.pathname+location.search);$("lmsg").textContent=DCERR[de[1]]||DCERR.error;$("login").hidden=false;return}
  const m=/^#c=(.+)$/.exec(location.hash);
  if(m){
    let n="";try{n=decodeURIComponent(m[1])}catch(_){}
    history.replaceState(null,"",location.pathname+location.search);
    if(DATA.length&&rowOf(n))jumpTo(n);
    else{pendingJump=n;if(sampleMode&&!user){toast("ログイン（無料）すると、このコマンドが見られます");$("login").hidden=false}}
  }else if(location.hash==="#dm"){
    history.replaceState(null,"",location.pathname+location.search);pendingDM=true;tryDM();
  }
}
function tryDM(){
  if(!pendingDM)return;
  if(user){pendingDM=false;openDM()}
}
window.afterCommands=()=>{if(pendingJump&&rowOf(pendingJump)){const n=pendingJump;pendingJump=null;jumpTo(n)}};

// ---------- コマンドを作る（ビルダー） ----------
let bd=null;
function openBuilder(n){
  const r=rowOf(n);if(!r)return;
  const v=ev(r);if(!v.avail)return;
  if(!user){toast("コマンドを作るには、ログイン（無料）してください");return}
  bd={n,syntax:v.syntax,ed:edition,vals:{},sel:{},token:"",left:null,used:false,text:"",errs:[],unfilled:0,segs:null,fields:[],ready:false};
  $("bd-title").textContent="/"+v.name+" を作る（"+edLabel(edition)+"）";$("bd-syn").textContent=FL.pipes(v.syntax);
  $("bd-form").replaceChildren();$("bd-out").textContent="";$("bd-st").textContent="読み込み中です…";$("bd-copy").disabled=true;
  $("builder").hidden=false;bdLoad();
}
// 選択肢は最初に1回だけ受け取り、覚えておく。組み立ては画面側
const bdCache=new Map();
async function bdLoad(){
  const cur=bd;if(!cur)return;
  const key=[user&&user.uid,typeof userPlan==="string"?userPlan:"",cur.ed,cur.n,cur.token].join("|");
  try{
    let j=bdCache.get(key);
    if(!j){
      const r=await api("/api/builder",{method:"POST",headers:jsonH,body:JSON.stringify({name:cur.n,ed:cur.ed,syntax:cur.syntax,token:cur.token})});
      if(!r.ok)throw 0;j=await r.json();bdCache.set(key,j);
    }
    if(bd!==cur)return;
    cur.segs=j.segs;cur.fields=j.fields;
    if(!$("bd-form").children.length)bdRender(j.fields);
    j.fields.forEach(bdFilters);bdUpdate();
  }catch(_){if(bd===cur)$("bd-st").textContent="読み込めませんでした。通信を確認して、「やり直す」を押してください。"}
}
function bdUpdate(){
  if(!bd||!bd.segs)return;
  const vals={...bd.vals};
  bd.fields.forEach(k=>{
    if(!k.selector)return;
    const v=String(vals[k.i]||""),base=/^@[sapren]$/.test(v)?v:"",box=$("bd-form").querySelector(`[data-s="${k.i}"] .bd-sel`);
    if(box&&k.filters){
      box.hidden=!base;box.querySelector('[data-sk="type"]').closest("label").hidden=!FL.canType(base);
      box.parentNode.querySelector("p").textContent=(base?"":"先に @e などを選んでください。")+(bd.left!=null?"お試しは、あと"+bd.left+"回です。":"");
    }
    if(base&&k.filters)vals[k.i]=FL.selector(base,bd.sel[k.i]);
  });
  const b=FL.build(bd.segs,vals);
  bdShow({text:b.text,parts:b.parts,unfilled:b.unfilled,errs:FL.validate(bd.segs,vals)});
}
const bdOption=(v,t)=>{const o=document.createElement("option");o.value=v;o.textContent=t;return o};
const bdSelect=(pairs,first)=>{const c=document.createElement("select");c.append(bdOption("",first),...pairs.map(([v,t])=>bdOption(v,t)));return c};
const bdText=(type,placeholder)=>{const x=document.createElement("input");x.type=type;x.placeholder=placeholder;x.autocapitalize="off";x.autocomplete="off";x.spellcheck=false;return x};
function bdRender(fields){
  const f=$("bd-form");
  fields.forEach(k=>{
    const i=k.i,wrap=document.createElement("div"),lab=document.createElement("label"),sp=document.createElement("span");wrap.className="bd-f";wrap.dataset.f=i;
    sp.textContent=(k.t==="rest"?"つづき（そのまま書きます）":k.label)+(k.t==="opt"?"　（省略できます）":"");lab.append(sp);
    let ctl;
    if(k.kind==="select"||k.kind==="combo"){ctl=bdSelect(k.options,k.t==="req"?"選んでください":"なし");if(k.kind==="combo")ctl.append(bdOption("__other","その他："+k.other))}
    else{ctl=bdText("text",k.t==="rest"?"":k.label);if(k.kind==="number")ctl.inputMode="numeric"}
    ctl.className="set-input";ctl.dataset.i=i;lab.append(ctl);wrap.append(lab);
    if(k.kind==="combo"){const ot=bdText("text",k.other);ot.className="set-input bd-other";ot.hidden=true;ot.dataset.o=i;wrap.append(ot)}
    if(k.blocks&&typeof MCB!=="undefined")bdBlocks(wrap,lab,ctl,k);
    if(k.selector){const s=document.createElement("div");s.dataset.s=i;wrap.append(s)}
    if(k.chips.length){
      const cd=document.createElement("div");cd.className="bd-chips";
      k.chips.forEach(c=>{const b=document.createElement("button");b.type="button";b.className="bd-chip";b.textContent=c;b.dataset.i=i;b.dataset.v=c;cd.append(b)});
      wrap.append(cd);
    }
    const er=document.createElement("div");er.className="bd-err";er.dataset.e=i;er.hidden=true;wrap.append(er);
    f.append(wrap);
  });
}
// 全ブロックの選択肢（しぼりこみつき）
function bdBlocks(wrap,lab,ctl,k){
  const find=bdText("search","しぼりこみ（例：ガラス、stone）");find.className="set-input bd-find";wrap.insertBefore(find,lab);
  const first=ctl.options[0],other=ctl.options[ctl.options.length-1];
  MCB.load(bd.ed).then(list=>{
    const known=new Map(list.map(b=>[b.id,b]));
    const all=k.options.map(o=>o[0]).filter(x=>!known.has(x)).map(id=>({id,ja:""})).concat(list);
    const fill=()=>{const cur=ctl.value,hit=MCB.search(all,find.value);
      if(cur&&cur!=="__other"&&!hit.some(b=>b.id===cur))hit.unshift(known.get(cur)||{id:cur,ja:""});
      ctl.replaceChildren(first,...hit.map(b=>bdOption(b.id,MCB.label(b))),other);ctl.value=cur};
    find.addEventListener("input",e=>{e.stopPropagation();fill()});fill();
  }).catch(e=>{find.placeholder="全ブロックを読み込めません（"+e.message+"）";find.disabled=true});
}
// 対象の絞り込み欄：サーバーが許可したときだけ、欄の中身が届く
function bdFilters(k){
  if(!k.selector)return;
  const host=$("bd-form").querySelector(`[data-s="${k.i}"]`);if(!host)return;
  if(k.filters){
    let box=host.querySelector(".bd-sel");
    if(!box){
      box=document.createElement("div");box.className="bd-sel";
      k.filters.forEach(x=>{const l=document.createElement("label"),t=document.createElement("span"),el=x.options?bdSelect(x.options,"指定しない"):bdText("text","指定しない");t.textContent=x.text;el.className="set-input";el.dataset.si=k.i;el.dataset.sk=x.key;l.append(t,el);box.append(l)});
      const note=document.createElement("p");note.className="hint";host.replaceChildren(box,note);
    }
  }else if(!host.children.length){
    const btn=document.createElement("button"),msg=document.createElement("p");btn.type="button";btn.className="bk bd-try";btn.textContent="モブの種類・タグ・名前で指定する（お試し5回まで）";msg.className="hint";msg.textContent="IRONプランなら何回でも使えます。";
    btn.addEventListener("click",async()=>{
      const cur=bd;if(!cur||cur.used)return;
      btn.disabled=true;msg.textContent="確認しています…";
      try{
        const r=await api("/api/selector",{method:"POST"});
        if(r.status===403){btn.textContent="🔒 お試し5回を使いきりました";msg.textContent="IRONプランから、何回でも使えます。";return}
        if(!r.ok)throw 0;const j=await r.json();if(bd!==cur)return;
        cur.used=true;cur.token=j.token;cur.left=j.left;
        $("bd-form").querySelectorAll("[data-s]").forEach(h=>h.replaceChildren());bdLoad();
      }catch(_){btn.disabled=false;msg.textContent="使えませんでした。通信を確認してください。"}
    });
    host.append(btn,msg);
  }
}
function bdShow(j){
  bd.text=j.text;bd.errs=j.errs;bd.unfilled=j.unfilled;bd.ready=true;
  $("bd-out").innerHTML=j.parts.map(p=>p.k==="no"?`<i class="no">${esc(p.v)}</i>`:p.k==="ok"?`<b class="ok">${esc(p.v)}</b>`:esc(p.v)).join("");
  const em=new Map(j.errs.map(e=>[String(e.i),e.msg]));
  $("bd-form").querySelectorAll("[data-e]").forEach(el=>{const m=em.get(el.dataset.e);el.hidden=!m;el.textContent=m||""});
  $("bd-copy").disabled=j.errs.length>0;
  $("bd-st").textContent=j.errs.length?"エラー："+j.errs[0].msg:j.unfilled?`あと${j.unfilled}か所、入力すると完成します。`:"できました。コピーして使えます。";
}
async function bdCopy(){
  if(!bd||!bd.ready)return;
  if(bd.errs&&bd.errs.length){toast(bd.errs[0].msg);return}
  let ok=false;try{await navigator.clipboard.writeText(bd.text);ok=true}catch(_){
    const t=document.createElement("textarea");t.value=bd.text;t.style.cssText="position:fixed;left:-9999px";document.body.appendChild(t);t.select();try{ok=document.execCommand("copy")}catch(_){}t.remove();
  }
  toast(!ok?"コピーできませんでした":bd.unfilled?"コピーしました（未入力の < > が残っています）":"コピーしました");
  if(ok)trackUse(bd.n);
}
function bdSet(e){
  if(!bd)return;
  const t=e.target,d=t.dataset||{};
  if(d.i!==undefined){
    if(t.tagName==="SELECT"){
      const ot=$("bd-form").querySelector(`[data-o="${d.i}"]`);
      if(t.value==="__other"){if(ot){ot.hidden=false;ot.focus();bd.vals[d.i]=ot.value}}
      else{if(ot)ot.hidden=true;bd.vals[d.i]=t.value}
    }else bd.vals[d.i]=t.value;
  }else if(d.si!==undefined){(bd.sel[d.si]||(bd.sel[d.si]={}))[d.sk]=t.value}
  else if(d.o!==undefined)bd.vals[d.o]=t.value;
  else return;
  bdUpdate();
}
$("bd-form").addEventListener("input",bdSet);$("bd-form").addEventListener("change",bdSet);
$("bd-form").addEventListener("click",e=>{
  const c=e.target.closest(".bd-chip");if(!c||!bd)return;
  const ctl=$("bd-form").querySelector(`[data-i="${c.dataset.i}"].set-input`);ctl.value=c.dataset.v;bd.vals[c.dataset.i]=c.dataset.v;bdUpdate();
});
$("bd-copy").addEventListener("click",bdCopy);
$("bd-reset").addEventListener("click",()=>{if(bd)openBuilder(bd.n)});
$("bd-close").addEventListener("click",()=>{$("builder").hidden=true;bd=null});

// ---------- 保存したコマンドの整理（フォルダ・並べ替え） ----------
window.orgRows=rows=>{
  const idx=new Map(ORG.order.map((n,i)=>[n,i])),at=r=>idx.has(r[1])?idx.get(r[1]):1e9;
  let out=rows.map((r,i)=>[r,i]).sort((a,b)=>at(a[0])-at(b[0])||a[1]-b[1]).map(x=>x[0]);
  if(ORG.f==="none")out=out.filter(r=>!ORG.map[r[1]]);
  else if(ORG.f&&ORG.f!=="all")out=out.filter(r=>ORG.map[r[1]]===ORG.f);
  return out;
};
window.orgCardHtml=n=>`<div class="org"><label>フォルダ<select class="fsel" data-n="${esc(n)}"><option value="">未分類</option>${ORG.folders.map(f=>`<option value="${f.id}"${ORG.map[n]===f.id?" selected":""}>${esc(f.name)}</option>`).join("")}</select></label><span class="mvs"><button class="mv" data-n="${esc(n)}" data-d="-1" aria-label="上へ">↑</button><button class="mv" data-n="${esc(n)}" data-d="1" aria-label="下へ">↓</button></span></div>`;
function renderOrgBar(){
  const bar=$("orgbar");
  if(cat!=="saved"){bar.hidden=true;return}
  if(ORG.f&&!["all","none"].includes(ORG.f)&&!ORG.folders.some(x=>x.id===ORG.f))ORG.f="all";
  const f=ORG.f||"all",chip=(id,l)=>`<button class="chip" data-f="${id}" aria-pressed="${f===id}">${l}</button>`;
  const real=ORG.folders.find(x=>x.id===f);
  bar.hidden=false;
  bar.innerHTML=chip("all","すべて")+chip("none","未分類")+ORG.folders.map(x=>chip(x.id,esc(x.name))).join("")
    +`<button class="chip add" data-f="+">＋ フォルダ</button>`+(real?`<button class="chip add" data-f="rename">名前を変える</button><button class="chip add" data-f="del">削除</button>`:"");
}
$("orgbar").addEventListener("click",async e=>{
  const b=e.target.closest("[data-f]");if(!b)return;const k=b.dataset.f;
  if(k==="+"){
    if(ORG.folders.length>=30){toast("フォルダは30個までです");return}
    const name=await askText("フォルダの名前","");if(!name)return;
    const id=newId();ORG.folders.push({id,name:name.slice(0,20)});ORG.f=id;touchOrg();render();
  }else if(k==="rename"){
    const x=ORG.folders.find(y=>y.id===ORG.f);if(!x)return;
    const name=await askText("フォルダの名前",x.name);if(!name)return;x.name=name.slice(0,20);touchOrg();render();
  }else if(k==="del"){
    const x=ORG.folders.find(y=>y.id===ORG.f);if(!x||!confirm("「"+x.name+"」を削除しますか？（中のコマンドは、未分類にもどります）"))return;
    ORG.folders=ORG.folders.filter(y=>y.id!==x.id);for(const n of Object.keys(ORG.map))if(ORG.map[n]===x.id)delete ORG.map[n];
    ORG.f="all";touchOrg();render();
  }else{ORG.f=k;saveLocal();render()}
});
$("list").addEventListener("change",e=>{
  const s=e.target.closest(".fsel");if(!s)return;
  if(s.value)ORG.map[s.dataset.n]=s.value;else delete ORG.map[s.dataset.n];
  touchOrg();render();
});

// ---------- あなたのおすすめ（DIAMOND から） ----------
let recKey="",recData=[];
async function renderRecs(){
  const box=$("recs");if(!box)return;
  if(cat!=="saved"||!who()){box.hidden=true;return}
  box.hidden=false;
  if(RANKS.indexOf(userPlan||"COPPER")<3){
    box.innerHTML=`<div class="rec-h"><b>あなたのおすすめ</b><span class="badge">DIAMOND</span></div><p class="rec-p">保存したコマンドから、次に覚えるとよいコマンドを選びます。DIAMOND以上のプランで使えます。</p><button class="bk" data-go="plans">プランを見る</button>`;return;
  }
  if(!saved.size){box.innerHTML=`<div class="rec-h"><b>あなたのおすすめ</b><span class="badge">DIAMOND</span></div><p class="rec-p">コマンドを保存すると、ここにおすすめが出ます。</p>`;return}
  const key=[...saved].sort().join(",");
  if(recKey!==key){
    box.innerHTML=`<div class="rec-h"><b>あなたのおすすめ</b><span class="badge">DIAMOND</span></div><p class="rec-p">読み込み中…</p>`;
    try{
      const r=await api("/api/recommend",{method:"POST",headers:jsonH,body:JSON.stringify({saved:[...saved]})});
      if(!r.ok)throw new Error("rec");
      recData=(await r.json()).recs||[];recKey=key;
    }catch(_){if(cat==="saved")box.innerHTML=`<div class="rec-h"><b>あなたのおすすめ</b></div><p class="rec-p">読み込めませんでした。</p>`;return}
    if(cat!=="saved")return;
  }
  box.innerHTML=`<div class="rec-h"><b>あなたのおすすめ</b><span class="badge">DIAMOND</span></div>`
    +(recData.filter(x=>{const q=rowOf(x.name);return q&&ev(q).avail}).length?recData.filter(x=>{const q=rowOf(x.name);return q&&ev(q).avail}).map(x=>`<div class="rec"><div class="rec-m"><b>/${esc(x.name)}</b><span>${esc(x.title)}</span><small>${esc(x.reason)}</small></div><div class="rec-b"><button class="bk" data-jump="${esc(x.name)}">見る</button><button class="bk" data-save="${esc(x.name)}">保存</button></div></div>`).join(""):`<p class="rec-p">保存したコマンドは、ほとんど全部そろっています。</p>`);
}
window.renderRecs=renderRecs;
document.addEventListener("click",e=>{
  const j=e.target.closest("[data-jump]");if(j){jumpTo(j.dataset.jump);return}
  const sv=e.target.closest("[data-save]");if(sv){saved.add(sv.dataset.save);persist();toast("保存しました");render();return}
  const g=e.target.closest("[data-go=plans]");if(g){closeViewer();const p=document.querySelector(".plans");if(p)p.scrollIntoView({behavior:"smooth"})}
});

// ---------- 一覧のボタン ----------
$("list").addEventListener("click",e=>{
  const mk=e.target.closest(".mk");if(mk){openBuilder(mk.dataset.n);return}
  const sh=e.target.closest(".sh");if(sh){shareCmd(sh.dataset.n);return}
  const mv=e.target.closest(".mv");if(mv){
    const n=mv.dataset.n,d=+mv.dataset.d;
    const shown=[...document.querySelectorAll("#list [data-name]")].map(x=>x.dataset.name);
    const all=[...new Set(DATA.filter(r=>saved.has(r[1])).map(r=>r[1]))];
    ORG.order=FL.moveInOrder(FL.orderSaved(all,ORG.order),shown,n,d);touchOrg();render();
    const el=document.querySelector(`#list [data-name="${CSS.escape(n)}"]`);if(el)el.scrollIntoView({block:"nearest"});
  }
});
window.afterRender=()=>{renderRecent();renderOrgBar();renderRecs()};

// ---------- マイページ ----------
function mpClose(){$("mypage").hidden=true;document.body.style.overflow=""}
window.openMyPage=async function(){
  if(!who())return;
  $("mypage").hidden=false;document.body.style.overflow="hidden";$("mpbody").innerHTML='<p class="hint">読み込み中…</p>';
  try{
    const r=await api("/api/mypage");if(!r.ok)throw new Error("mp");
    const d=await r.json(),now=Date.now(),col=PLANCOL[d.plan]||"#888";
    const lastGrant=d.history.find(h=>h.action==="grant"&&h.plan===d.plan);
    const left=d.until?Math.ceil((d.until-now)/864e5):0;
    let bar="";
    if(d.until&&lastGrant&&lastGrant.days>0){const pct=Math.max(0,Math.min(100,(d.until-now)/(lastGrant.days*864e5)*100));bar=`<div class="mp-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>`}
    const term=d.plan==="COPPER"?"無料のプランです。":!d.until?"期限はありません。":`${fmtD(d.until)}まで（あと${left}日）`;
    const nm=(acct&&acct.name)||(who()&&who().displayName)||"";
    const hist=d.history.length?d.history.map(h=>`<li><time>${fmtD(h.t)}</time><span>${h.action==="revoke"?"プランを解除しました":esc(h.plan)+" プラン"+(h.days>0?"（"+h.days+"日間）":"（期限なし）")}</span></li>`).join(""):'<li class="hint"><span>まだ履歴がありません。購入は、運営DMでご相談ください。</span></li>';
    $("mpbody").innerHTML=`
      <section class="card"><h3>${esc(nm||"アカウント")}</h3>
        <div class="mp-plan" style="--pc:${col}"><b class="mp-name">${esc(d.plan)}</b><span class="mp-term">${esc(term)}</span></div>${bar}
        ${d.expired?`<p class="mp-warn">${esc(d.expired.plan)}プランは、${fmtD(d.expired.until)}に期限が切れました。続ける場合は、運営DMでご相談ください。</p>`:""}
        <div class="mp-btns"><button class="bk" data-mp="dm">運営DMで相談</button><button class="bk" data-mp="plans">プランを見る</button></div>
      </section>
      <section class="card"><h3>購入・プランの履歴</h3><ul class="mp-hist">${hist}</ul></section>`;
  }catch(_){$("mpbody").innerHTML='<p class="hint">読み込めませんでした。通信を確認して、もう一度開いてください。</p>'}
};
$("mpclose").addEventListener("click",mpClose);
$("mypage").addEventListener("click",e=>{
  const b=e.target.closest("[data-mp]");if(!b)return;
  mpClose();
  if(b.dataset.mp==="dm")openDM();else{const p=document.querySelector(".plans");if(p)p.scrollIntoView({behavior:"smooth"})}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("mypage").hidden)mpClose();if(!$("builder").hidden){$("builder").hidden=true;bd=null}}});

// ---------- 返信の通知（スマホ）・オフライン ----------
const pushOK="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const u8=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");s+="=".repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
async function curSub(){if(!pushOK)return null;try{const reg=await navigator.serviceWorker.getRegistration("/");return reg?await reg.pushManager.getSubscription():null}catch(_){return null}}
async function sendSub(s){try{await api("/api/push/user",{method:"POST",headers:jsonH,body:JSON.stringify({subscription:s})})}catch(_){}}
window.pushToggle=async function(){
  try{
    const sub=await curSub();
    if(sub){await api("/api/push/user",{method:"DELETE"});await sub.unsubscribe();toast("通知をオフにしました")}
    else{
      const p=await Notification.requestPermission();if(p!=="granted"){toast("通知が許可されていません");featSettings();return}
      const reg=await navigator.serviceWorker.register("/sw.js");await navigator.serviceWorker.ready;
      const {key}=await (await fetch(API_BASE+"/api/vapid")).json();
      const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)});
      const r=await api("/api/push/user",{method:"POST",headers:jsonH,body:JSON.stringify({subscription:s})});if(!r.ok)throw new Error("push");
      toast("通知をオンにしました");
    }
  }catch(_){toast("通知を切りかえられませんでした")}
  featSettings();
};
window.featSettings=async function(){
  const pr=$("pushrow"),of=$("offrow");if(!pr||!of)return;
  if(!pushOK)pr.innerHTML='<p class="hint">この端末・ブラウザは、通知に対応していません。</p>';
  else if(Notification.permission==="denied")pr.innerHTML='<p class="hint">通知がブロックされています。端末の設定で、このサイトの通知を許可してください。</p>';
  else{const on=!!(await curSub());pr.innerHTML=`<div class="line"><button class="bk" data-a="pushtoggle">${on?"通知をオフにする":"通知をオンにする"}</button></div>`}
  of.textContent="serviceWorker" in navigator?(navigator.serviceWorker.controller?"オフライン対応：有効です。一度開いたあとは、電波がなくても、コマンド一覧を見られます。":"オフライン対応：準備中です。もう一度開くと、有効になります。"):"この端末・ブラウザは、オフラインに対応していません。";
};
if("serviceWorker" in navigator&&location.protocol==="https:")window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));

// ---------- ログイン後・ハッシュ ----------
window.featAfterUser=async u=>{
  if(u){
    prefsPull();renderRecs();
    if(pushOK&&Notification.permission==="granted"){const s=await curSub();if(s)sendSub(s)}   // 通知の登録を、念のため最新にする
    tryDM();
  }else{
    renderRecs();
    if(pendingDM){pendingDM=false;$("lmsg").textContent="運営DMを開くには、ログインしてください。";$("login").hidden=false}
  }
};
window.addEventListener("hashchange",handleHash);
handleHash();
})();
