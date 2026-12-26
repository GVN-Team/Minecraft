// ブロックIDの一覧：ログインした人に、バックエンド（Worker）から配る
(function(g){
  const cache={};
  function load(ed){
    if(cache[ed])return cache[ed];
    return cache[ed]=api("/api/blocks?ed="+(ed==="je"?"je":"be")).then(async r=>{
      if(!r.ok)throw new Error("blocks "+r.status);
      return (await r.json()).list;
    }).catch(e=>{delete cache[ed];throw e});
  }
  // ひらがなでもカタカナの名前が見つかるようにする
  const norm=s=>String(s).toLowerCase().replace(/^minecraft:/,"").replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).trim();
  const search=(list,q)=>{const w=norm(q).split(/\s+/).filter(Boolean);return list.filter(b=>{const h=norm(b.id+" "+b.ja);return w.every(x=>h.includes(x))})};
  const label=b=>b.ja?b.id+"（"+b.ja+"）":b.id;
  g.MCB={load,search,label};

  // ===== ブロックIDの検索 =====
  if(typeof document==="undefined")return;
  const $=i=>document.getElementById(i),box=$("bsearch");if(!box)return;
  const ed=()=>typeof edition==="string"?edition:"be";
  async function show(){
    const q=$("bq").value,out=$("bres"),st=$("bst"),e=ed();
    if(!box.open)return;
    st.textContent="読み込み中です…";
    let list;try{list=await load(e)}catch(_){st.textContent="読み込めませんでした。ログインと通信を確認して、もう一度開いてください。";return}
    if(q!==$("bq").value||e!==ed())return;
    const hit=search(list,q),top=hit.slice(0,50);
    st.textContent=(e==="je"?"Java版":"統合版")+"："+hit.length+"件"+(hit.length>50?"（先頭の50件）":"")+"。押すとIDをコピーします。";
    out.replaceChildren(...top.map(b=>{const x=document.createElement("button");x.type="button";x.className="bitem";x.dataset.id=b.id;x.textContent=label(b);return x}));
  }
  box.addEventListener("toggle",show);$("bq").addEventListener("input",show);
  const eds=$("ed");if(eds)eds.addEventListener("click",()=>setTimeout(show,0));
  $("bres").addEventListener("click",async e=>{
    const b=e.target.closest(".bitem");if(!b)return;
    try{await navigator.clipboard.writeText(b.dataset.id);$("bst").textContent=b.dataset.id+" をコピーしました"}catch(_){$("bst").textContent="コピーできませんでした："+b.dataset.id}
  });
})(typeof window!=="undefined"?window:globalThis);
