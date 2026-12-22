// ===== 画面に依存しない部品（検索・コマンド作成・並べ替え・利用の記録のまとめ）。node でもテストできる =====
(function(g){
  // かな・全角半角・大文字小文字をそろえる（カタカナ→ひらがな）
  const nz=s=>String(s==null?"":s).normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60));
  const tokens=q=>nz(q).split(/\s+/).filter(Boolean);
  // 検索：すべての語が、名前・題名・説明・書式・使用例・読み／別名のどこかに入っていること
  function hayOf(r,alias){return nz(r.slice(1).join(" ")+" "+(alias||""))}
  function relevance(r,alias,toks){
    const name=nz(r[1]),words=nz(alias||"").split(/\s+/).filter(Boolean),title=nz(r[2]);let s=0;
    for(const t of toks){
      if(name===t)s+=100;else if(name.startsWith(t))s+=60;else if(name.includes(t))s+=40;
      else if(words.some(w=>w===t))s+=35;else if(words.some(w=>w.startsWith(t)))s+=30;else if(words.some(w=>w.includes(t)))s+=20;
      else if(title.includes(t))s+=15;else s+=5;
    }
    return s;
  }
  // 書式「/tp [対象] <x y z | 移動先の対象>」を、文字・必須<>・省略可[]・「…」に分ける
  function parseSyntax(s){
    const re=/<[^>]+>|\[[^\]]+\]|\.\.\./g,segs=[];let last=0,m;
    while((m=re.exec(s))){
      if(m.index>last)segs.push({t:"lit",v:s.slice(last,m.index)});
      const tok=m[0];
      if(tok==="...")segs.push({t:"rest",label:"つづき"});
      else segs.push({t:tok[0]==="<"?"req":"opt",label:tok.slice(1,-1)});
      last=m.index+tok.length;
    }
    if(last<s.length)segs.push({t:"lit",v:s.slice(last)});
    return segs;
  }
  // 入力欄の種類：英数字だけの選択肢なら選ぶ形、そうでなければ文字入力＋かんたん入力ボタン
  function paramKind(label){
    const ascii=o=>/^[A-Za-z0-9_:.\-]+$/.test(o),opts=label.split("|").map(x=>x.trim());
    if(opts.length>=2&&opts.every(o=>o&&o.length<=24&&!/\s/.test(o))&&opts.every(ascii))return{kind:"select",options:opts,chips:[]};
    let chips=[];
    if(opts.length>=2&&opts.every(o=>o&&o.length<=24&&!/\s/.test(o)))chips=chips.concat(opts.filter(ascii));
    if(/対象|エンティティ/.test(label))chips=chips.concat(["@s","@a","@p","@r","@e"]);
    if(/^x\d? y\d? z\d?/.test(label))chips=chips.concat(["~ ~ ~","~ ~1 ~","~ ~-1 ~"]);
    else if(/^x\d? z\d?/.test(label))chips=chips.concat(["~ ~"]);
    return{kind:"text",options:[],chips:[...new Set(chips)]};
  }
  // 入力から、できあがりのコマンドを作る。未入力の必須は <名前> のまま残す
  function build(segs,vals){
    const parts=[];let unfilled=0;
    segs.forEach((s,i)=>{
      const v=String(vals[i]==null?"":vals[i]).trim();
      if(s.t==="lit")parts.push({k:"lit",v:s.v});
      else if(s.t==="req"){if(v)parts.push({k:"ok",v});else{unfilled++;parts.push({k:"no",v:"<"+s.label+">"})}}
      else if(v)parts.push({k:"ok",v});   // 省略できる値・つづきは、空なら入れない
    });
    // つづけて空白が並ばないようにする
    let text="";const fixed=[];
    for(const p of parts){
      let v=p.v;
      if(text.endsWith(" ")||text==="")v=v.replace(/^\s+/,"");
      v=v.replace(/\s{2,}/g," ");
      if(!v)continue;
      text+=v;fixed.push({k:p.k,v});
    }
    const trimmed=text.replace(/\s+$/,"");
    if(fixed.length&&trimmed!==text){const last=fixed[fixed.length-1];last.v=last.v.replace(/\s+$/,"");if(!last.v)fixed.pop()}
    return{text:trimmed,parts:fixed,unfilled};
  }
  // 保存したコマンドの並び：order に書いてある順 → 残りは元の順
  function orderSaved(names,order){
    const idx=new Map((order||[]).map((n,i)=>[n,i])),pos=new Map(names.map((n,i)=>[n,i]));
    return names.slice().sort((a,b)=>{const ia=idx.has(a)?idx.get(a):1e9,ib=idx.has(b)?idx.get(b):1e9;return ia-ib||pos.get(a)-pos.get(b)});
  }
  // 表示中の並びで、n を1つ動かす（dir=-1 上へ／+1 下へ）。全体の order を返す
  function moveInOrder(fullOrder,shown,n,dir){
    const i=shown.indexOf(n),j=i+dir;if(i<0||j<0||j>=shown.length)return fullOrder;
    const o=fullOrder.slice(),a=o.indexOf(n),b=o.indexOf(shown[j]);if(a<0||b<0)return fullOrder;
    [o[a],o[b]]=[o[b],o[a]];return o;
  }
  // 使った回数・最後に使った時刻を、2つ合わせる（多いほう・新しいほうを残す）
  function mergeUse(a,b){
    const out={};
    for(const src of [a||{},b||{}])for(const [n,u] of Object.entries(src)){
      if(!u||typeof u!=="object")continue;
      const o=out[n]||(out[n]={n:0,t:0});o.n=Math.max(o.n,u.n|0);o.t=Math.max(o.t,+u.t||0);
    }
    return out;
  }
  g.FL={nz,tokens,hayOf,relevance,parseSyntax,paramKind,build,orderSaved,moveInOrder,mergeUse};
})(typeof window!=="undefined"?window:globalThis);
