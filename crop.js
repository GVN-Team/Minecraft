// ===== アイコンを切り取る（LINEと同じ：丸い枠の中に、ドラッグで動かして、ピンチ/スライダーで拡大縮小）=====
// 出力は正方形のPNG。切り取った大きさが128px以下ならそのまま、128pxを超えたら128×128に縮める
(function(){
  const el=id=>document.getElementById(id);
  const MAXOUT=128;
  let busy=false;
  window.cropIcon=function(file){
    return new Promise((resolve,reject)=>{
      if(busy)return resolve(null);busy=true;
      const url=URL.createObjectURL(file),img=new Image();
      const end=v=>{busy=false;URL.revokeObjectURL(url);el("crop").hidden=true;document.body.style.overflow="";resolve(v)};
      img.onerror=()=>{busy=false;URL.revokeObjectURL(url);reject(new Error("load"))};
      img.onload=()=>{
        const box=el("crop"),stage=el("cr-stage"),im=el("cr-img"),zoom=el("cr-zoom");
        box.hidden=false;document.body.style.overflow="hidden";
        const S=stage.clientWidth,nw=img.naturalWidth,nh=img.naturalHeight;
        const kMin=S/Math.min(nw,nh),RANGE=6;let k=kMin,ox=0,oy=0;
        im.src=url;im.style.width=nw+"px";im.style.height=nh+"px";
        const clamp=()=>{ox=Math.min(0,Math.max(S-nw*k,ox));oy=Math.min(0,Math.max(S-nh*k,oy))};
        const draw=()=>{clamp();im.style.transform=`translate(${ox}px,${oy}px) scale(${k})`;zoom.value=Math.round(Math.log(k/kMin)/Math.log(RANGE)*100)};
        const zoomAt=(nk,mx,my)=>{nk=Math.min(kMin*RANGE,Math.max(kMin,nk));ox=mx-(mx-ox)*(nk/k);oy=my-(my-oy)*(nk/k);k=nk;draw()};
        ox=(S-nw*k)/2;oy=(S-nh*k)/2;draw();
        // ドラッグ（1本指）とピンチ（2本指）
        const pts=new Map();let lastDist=0;
        const rel=e=>{const r=stage.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
        stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);pts.set(e.pointerId,rel(e));lastDist=0};
        stage.onpointermove=e=>{
          if(!pts.has(e.pointerId))return;
          const [x,y]=rel(e),[px,py]=pts.get(e.pointerId);pts.set(e.pointerId,[x,y]);
          if(pts.size===1){ox+=x-px;oy+=y-py;draw()}
          else if(pts.size===2){
            const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);
            if(lastDist)zoomAt(k*d/lastDist,(a[0]+b[0])/2,(a[1]+b[1])/2);
            lastDist=d;
          }
        };
        const up=e=>{pts.delete(e.pointerId);lastDist=0};
        stage.onpointerup=up;stage.onpointercancel=up;
        stage.onwheel=e=>{e.preventDefault();const [x,y]=rel(e);zoomAt(k*(e.deltaY<0?1.08:1/1.08),x,y)};
        zoom.oninput=()=>zoomAt(kMin*Math.pow(RANGE,zoom.value/100),S/2,S/2);
        el("cr-cancel").onclick=()=>end(null);
        el("cr-ok").onclick=()=>{
          const sw=S/k,out=Math.min(MAXOUT,Math.max(1,Math.round(sw)));   // 128以下ならそのまま／超えたら128×128
          const c=document.createElement("canvas");c.width=c.height=out;
          const g=c.getContext("2d");g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
          g.drawImage(img,-ox/k,-oy/k,sw,sw,0,0,out,out);
          c.toBlob(b=>end(b),"image/png");
        };
      };
      img.src=url;
    });
  };
})();
