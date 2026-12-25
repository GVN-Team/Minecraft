// 英語の文字のフォントを、文字の並び（半角の連なり）ごとに分ける
//   英語だけの文で、全部大文字（例：COPPER、NOT AN OFFICIAL…）→ Minecraft Fifty Solid（.en-u）
//   小文字が1つでも入っている（例：execute as @a、Plan IRON）、または日本語の文の中にある英語（例：IRONのVIEW、運営DM）→ Monocraft（詰めた版）（.en-l）
// 日本語で区切られたところが、1つの「並び」。画面に出た文字は、あとから増えても自動で振り分ける。
(function(){
  const SKIP="script,style,textarea,option,title,noscript,svg,.en-u,.en-l";
  const HAS=/[A-Za-z\/]/;
  function wrap(node){
    const v=node.nodeValue;
    if(!HAS.test(v))return;
    const p=node.parentElement;if(!p||p.closest(SKIP))return;
    const jp=/[^\x00-\x7F]/.test(v)||!!p.closest(".view");   // 「VIEW」ボタンも Monocraft。 日本語の文の中の英語は、全部大文字でも Monocraft（例：「IRONのVIEW」「運営DM」）
    let last=0,frag=null;
    for(const m of v.matchAll(/[\x20-\x7E]+/g)){
      const seg=m[0];if(!HAS.test(seg))continue;
      const lead=seg.length-seg.trimStart().length,core=seg.trim();
      const s=m.index+lead,e=s+core.length;
      if(!frag)frag=document.createDocumentFragment();
      if(s>last)frag.append(v.slice(last,s));
      const sp=document.createElement("span");
      sp.className=jp||/[a-z]/.test(core)?"en-l":"en-u";
      sp.textContent=core;frag.append(sp);last=e;
    }
    if(!frag)return;
    if(last<v.length)frag.append(v.slice(last));
    // 横並び（flex／grid）の中で分けると、文が段に割れるので、1つにまとめて入れる
    if(typeof getComputedStyle==="function"&&/flex|grid/.test(getComputedStyle(p).display)){const box=document.createElement("fx-t");box.append(frag);frag=box}
    node.replaceWith(frag);
  }
  function walk(root){
    if(root.nodeType===3){wrap(root);return}
    if(root.nodeType!==1||root.closest(SKIP))return;
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const list=[];while(w.nextNode())list.push(w.currentNode);
    list.forEach(wrap);
  }
  const mo=new MutationObserver(ms=>{
    mo.disconnect();
    for(const m of ms){
      if(m.type==="characterData")wrap(m.target);
      else m.addedNodes.forEach(walk);
    }
    mo.takeRecords();connect();
  });
  function connect(){mo.observe(document.body,{childList:true,subtree:true,characterData:true})}
  walk(document.body);connect();
  window.__fontsWalk=walk;
})();
