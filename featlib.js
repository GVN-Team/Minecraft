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
  // ---- 選択肢の一覧（コマンドを作る画面の「選ぶ」欄）----
  const TARGETS=["@s","@a","@p","@r","@e"];
  const EFFECTS=["speed","slowness","haste","mining_fatigue","strength","instant_health","instant_damage","jump_boost","nausea","regeneration","resistance","fire_resistance","water_breathing","invisibility","blindness","night_vision","hunger","weakness","poison","wither","health_boost","absorption","saturation","glowing","luck","unluck","dolphins_grace","hero_of_the_village","breath_of_the_nautilus","levitation","fatal_poison","conduit_power","slow_falling","bad_omen","village_hero","darkness","wind_charged","weaving","oozing","infested","raid_omen","trial_omen"];
  const BE_EFFECTS=EFFECTS.filter(x=>!["glowing","luck","unluck","dolphins_grace","hero_of_the_village"].includes(x));
  const EFFECTS_JE=EFFECTS.filter(x=>x!=="fatal_poison"&&x!=="village_hero");   // 版ごとに、ある効果・名前がちがう
  const ENCHANTS=["protection","fire_protection","feather_falling","blast_protection","projectile_protection","respiration","aqua_affinity","thorns","depth_strider","frost_walker","binding","sharpness","smite","bane_of_arthropods","knockback","fire_aspect","looting","efficiency","silk_touch","unbreaking","fortune","power","punch","flame","infinity","luck_of_the_sea","lure","loyalty","impaling","riptide","channeling","multishot","piercing","quick_charge","soul_speed","swift_sneak","mending","vanishing"];
  const ENCHANTS_JE=ENCHANTS.map(x=>x==="binding"?"binding_curse":x==="vanishing"?"vanishing_curse":x);
  const ENTITIES={be:["allay","armadillo","axolotl","bat","bee","blaze","bogged","breeze","camel","camel_husk","cat","cave_spider","chicken","cod","copper_golem","cow","creaking","creeper","dolphin","donkey","drowned","elder_guardian","ender_dragon","enderman","endermite","evocation_illager","fox","frog","frostbite","ghast","glow_squid","goat","guardian","happy_ghast","hoglin","horse","husk","iron_golem","llama","magma_cube","mooshroom","mule","nautilus","ocelot","panda","parched","parrot","phantom","pig","piglin","piglin_brute","pillager","polar_bear","pufferfish","rabbit","ravager","salmon","sheep","shulker","silverfish","skeleton","skeleton_horse","slime","sniffer","snow_golem","spider","squid","stray","strider","sulfur_cube","tadpole","trader_llama","tropicalfish","turtle","vex","villager_v2","vindicator","wandering_trader","warden","witch","wither","wither_skeleton","wolf","zoglin","zombie","zombie_horse","zombie_nautilus","zombie_villager_v2","zombie_pigman","player","item","armor_stand","arrow","tnt","lightning_bolt","minecart","boat"],je:["allay","armadillo","axolotl","bat","bee","blaze","bogged","breeze","camel","camel_husk","cat","cave_spider","chicken","cod","copper_golem","cow","creaking","creeper","dolphin","donkey","drowned","elder_guardian","ender_dragon","enderman","endermite","evoker","fox","frog","frostbite","ghast","giant","glow_squid","goat","guardian","happy_ghast","hoglin","horse","husk","illusioner","iron_golem","llama","magma_cube","mooshroom","mule","nautilus","ocelot","panda","parched","parrot","phantom","pig","piglin","piglin_brute","pillager","polar_bear","pufferfish","rabbit","ravager","salmon","sheep","shulker","silverfish","skeleton","skeleton_horse","slime","sniffer","snow_golem","spider","squid","stray","strider","sulfur_cube","tadpole","trader_llama","tropical_fish","turtle","vex","villager","vindicator","wandering_trader","warden","witch","wither","wither_skeleton","wolf","zoglin","zombie","zombie_horse","zombie_nautilus","zombie_villager","zombified_piglin","player","item","armor_stand","arrow","tnt","lightning_bolt","minecart","oak_boat"]};
  const BLOCKS=["air","stone","dirt","grass_block","cobblestone","oak_planks","oak_log","glass","water","lava","sand","gravel","obsidian","bedrock","tnt","torch","glowstone","sea_lantern","redstone_block","stone_bricks","bricks","quartz_block","white_wool","white_concrete","gold_block","iron_block","diamond_block","emerald_block","netherite_block","coal_block","copper_block","ice","snow_block","netherrack","end_stone","slime_block","honey_block","barrier"];
  const ITEMS=["diamond","iron_ingot","gold_ingot","netherite_ingot","emerald","coal","stick","diamond_sword","diamond_pickaxe","diamond_axe","diamond_shovel","diamond_helmet","diamond_chestplate","diamond_leggings","diamond_boots","netherite_sword","netherite_pickaxe","bow","arrow","crossbow","trident","shield","elytra","totem_of_undying","golden_apple","enchanted_golden_apple","cooked_beef","bread","ender_pearl","firework_rocket","water_bucket","lava_bucket","torch","tnt","cobblestone","oak_planks"];
  const GAMERULES_COMMON=["commandBlockOutput","doDaylightCycle","doEntityDrops","doFireTick","doImmediateRespawn","doInsomnia","doLimitedCrafting","doMobLoot","doMobSpawning","doTileDrops","doWeatherCycle","drowningDamage","fallDamage","fireDamage","freezeDamage","keepInventory","maxCommandChainLength","mobGriefing","naturalRegeneration","playersSleepingPercentage","randomTickSpeed","respawnBlocksExplode","sendCommandFeedback","spawnRadius"];
  const GAMERULES={be:GAMERULES_COMMON.concat(["pvp","showCoordinates","tntExplodes","showDaysPlayed","functionCommandLimit"]),je:GAMERULES_COMMON.concat(["announceAdvancements","disableElytraMovementCheck","disableRaids","doPatrolSpawning","doTraderSpawning","doWardenSpawning","forgiveDeadPlayers","logAdminCommands","maxEntityCramming","reducedDebugInfo","spectatorsGenerateChunks","universalAnger"])};
  const SLOTS={be:["slot.weapon.mainhand","slot.weapon.offhand","slot.armor.head","slot.armor.chest","slot.armor.legs","slot.armor.feet","slot.hotbar","slot.inventory","slot.enderchest"],je:["weapon.mainhand","weapon.offhand","armor.head","armor.chest","armor.legs","armor.feet","hotbar.0","inventory.0","enderchest.0"]};
  const SOUND_SOURCES=["master","music","record","weather","block","hostile","neutral","player","ambient","voice"];
  const NAMES={"allay":"アレイ","armadillo":"アルマジロ","axolotl":"ウーパールーパー","bat":"コウモリ","bee":"ミツバチ","blaze":"ブレイズ","bogged":"ボグド","breeze":"ブリーズ","camel":"ラクダ","camel_husk":"ラクダのハスク","cat":"ネコ","cave_spider":"洞窟グモ","chicken":"ニワトリ","cod":"タラ","copper_golem":"銅のゴーレム","cow":"ウシ","creaking":"クリーキング","creeper":"クリーパー","dolphin":"イルカ","donkey":"ロバ","drowned":"ドラウンド","elder_guardian":"エルダーガーディアン","ender_dragon":"エンダードラゴン","enderman":"エンダーマン","endermite":"エンダーマイト","evoker":"エヴォーカー","fox":"キツネ","frog":"カエル","frostbite":"フロストバイト","ghast":"ガスト","giant":"ジャイアント","glow_squid":"発光するイカ","goat":"ヤギ","guardian":"ガーディアン","happy_ghast":"ハッピーガスト","hoglin":"ホグリン","horse":"ウマ","husk":"ハスク","illusioner":"イリュージョナー","iron_golem":"アイアンゴーレム","llama":"ラマ","magma_cube":"マグマキューブ","mooshroom":"ムーシュルーム","mule":"ラバ","nautilus":"オウムガイ","ocelot":"ヤマネコ","panda":"パンダ","parched":"パーチド","parrot":"オウム","phantom":"ファントム","pig":"ブタ","piglin":"ピグリン","piglin_brute":"ピグリンブルート","pillager":"ピリジャー","polar_bear":"シロクマ","pufferfish":"フグ","rabbit":"ウサギ","ravager":"ラヴェジャー","salmon":"サケ","sheep":"ヒツジ","shulker":"シュルカー","silverfish":"シルバーフィッシュ","skeleton":"スケルトン","skeleton_horse":"スケルトンホース","slime":"スライム","sniffer":"スニッファー","snow_golem":"スノーゴーレム","spider":"クモ","squid":"イカ","stray":"ストレイ","strider":"ストライダー","sulfur_cube":"サルファーキューブ","tadpole":"オタマジャクシ","trader_llama":"行商人のラマ","tropical_fish":"熱帯魚","turtle":"カメ","vex":"ヴェックス","villager":"村人","vindicator":"ヴィンディケーター","wandering_trader":"行商人","warden":"ウォーデン","witch":"ウィッチ","wither":"ウィザー","wither_skeleton":"ウィザースケルトン","wolf":"オオカミ","zoglin":"ゾグリン","zombie":"ゾンビ","zombie_horse":"ゾンビホース","zombie_nautilus":"ゾンビオウムガイ","zombie_villager":"村人ゾンビ","zombified_piglin":"ゾンビピグリン","evocation_illager":"エヴォーカー","tropicalfish":"熱帯魚","villager_v2":"村人","zombie_villager_v2":"村人ゾンビ","zombie_pigman":"ゾンビピグリン","player":"プレイヤー","item":"落ちているアイテム","armor_stand":"防具立て","arrow":"矢","tnt":"点火したTNT","lightning_bolt":"雷","minecart":"トロッコ","boat":"ボート","speed":"移動速度上昇","slowness":"移動速度低下","haste":"採掘速度上昇","mining_fatigue":"採掘速度低下","strength":"攻撃力上昇","instant_health":"即時回復","instant_damage":"即時ダメージ","jump_boost":"跳躍力上昇","nausea":"吐き気","regeneration":"再生能力","resistance":"耐性","fire_resistance":"火炎耐性","water_breathing":"水中呼吸","invisibility":"透明化","blindness":"盲目","night_vision":"暗視","hunger":"空腹","weakness":"弱体化","poison":"毒","wither":"衰弱","health_boost":"体力増強","absorption":"衝撃吸収","saturation":"満腹度回復","glowing":"発光","luck":"幸運","unluck":"不運","dolphins_grace":"イルカの好意","hero_of_the_village":"村の英雄","village_hero":"村の英雄","breath_of_the_nautilus":"オウムガイの息吹","levitation":"浮遊","fatal_poison":"致死毒","conduit_power":"コンジットパワー","slow_falling":"落下速度低下","bad_omen":"不吉な予感","darkness":"暗闇","wind_charged":"蓄風","weaving":"巣張り","oozing":"滲出","infested":"虫食い","raid_omen":"襲撃の予兆","trial_omen":"試練の予兆","@s":"自分","@a":"全員","@p":"一番近いプレイヤー","@r":"ランダムなプレイヤー","@e":"すべてのエンティティ","@n":"一番近いエンティティ","true":"はい","false":"いいえ"};
  const optLabel=o=>Object.prototype.hasOwnProperty.call(NAMES,o)?o+"（"+NAMES[o]+"）":o;
  const PARTICLES={be:["minecraft:basic_flame_particle","minecraft:heart_particle","minecraft:totem_particle","minecraft:endrod","minecraft:villager_happy","minecraft:huge_explosion_emitter","minecraft:dragon_breath_trail","minecraft:redstone_wire_dust_particle"],je:["flame","heart","totem_of_undying","end_rod","happy_villager","explosion_emitter","dragon_breath","smoke","portal","cloud"]};
  const SOUNDS={be:["random.levelup","random.orb","random.explode","note.pling","note.bell","mob.enderdragon.growl","ambient.weather.thunder"],je:["minecraft:entity.player.levelup","minecraft:entity.experience_orb.pickup","minecraft:entity.generic.explode","minecraft:block.note_block.pling","minecraft:entity.ender_dragon.growl","minecraft:entity.lightning_bolt.thunder"]};
  const PLACES=["village","stronghold","mansion","monument","fortress","bastion_remnant","end_city","ancient_city","plains","desert","forest","jungle","swamp","taiga","mushroom_fields","cherry_grove"];
  const FILLMODES=["replace","destroy","keep","hollow","outline"];
  const BOOLS=["true","false"];
  // 入力欄の種類：select＝選ぶだけ／combo＝選ぶ＋「その他（入力）」／number＝数字（範囲つき）／text＝文字（かんたん入力ボタンつき）
  function paramKind(label,ctx){
    ctx=ctx||{};const ed=ctx.edition==="je"?"je":"be",cmd=ctx.name||"",lab=String(label).trim();
    const ascii=o=>/^[A-Za-z0-9_:.\-]+$/.test(o),opts=lab.split("|").map(x=>x.trim());
    const simple=opts.length>=2&&opts.every(o=>o&&o.length<=24&&!/\s/.test(o));
    const sel=o=>({kind:"select",options:o,chips:[]}),combo=(o,other)=>({kind:"combo",options:o,other:other||"ほかを入力",chips:[]});
    if(lab==="強さ")return{kind:"number",min:0,max:255,label:"強さ",chips:[]};
    if(lab==="秒"&&cmd==="effect")return{kind:"number",min:0,max:1000000,label:"秒",chips:[]};
    if(lab==="効果"||lab==="効果名")return sel(ed==="je"?EFFECTS_JE:BE_EFFECTS);
    if(lab==="エンチャント")return combo(ed==="je"?ENCHANTS_JE:ENCHANTS,"ほかの名前を入力");
    if(lab==="エンティティ")return combo(ENTITIES[ed],"ほかの名前を入力");
    if(lab==="ブロック")return combo(BLOCKS,"ほかの名前を入力");
    if(lab==="アイテム")return combo(ITEMS,"ほかの名前を入力");
    if(lab==="ルール名")return combo(GAMERULES[ed],"ほかのルール名を入力");
    if(lab==="値"&&cmd==="gamerule")return combo(BOOLS,"数字を入力");
    if(lab==="モード"&&cmd==="fill")return sel(FILLMODES);
    if(lab==="スロット"&&cmd==="item")return combo(SLOTS[ed],"ほかを入力");
    if(lab==="音源の種類")return sel(SOUND_SOURCES);
    if(lab==="パーティクル非表示"||lab==="チーム別")return sel(BOOLS);
    if(lab==="対象"||lab==="プレイヤー名")return Object.assign(combo(ed==="je"?TARGETS.concat("@n"):TARGETS,"プレイヤー名を入力"),{selector:true,types:ENTITIES[ed]});
    if(lab==="パーティクル")return combo(PARTICLES[ed],"ほかの名前を入力");
    if(lab==="音")return combo(SOUNDS[ed],"ほかの名前を入力");
    if(lab==="名前"&&cmd==="locate")return combo(PLACES,"ほかの名前を入力");
    if(simple&&opts.every(ascii))return sel(opts);                       // 英数字だけの選択肢（true|false など）
    if(simple)return combo(opts.filter(ascii),"数字などを入力");          // 「day|night|noon|midnight|数値」のような、選ぶ＋入力
    let chips=[];
    if(/対象|エンティティ/.test(lab))chips=chips.concat(TARGETS);
    if(/^x\d? y\d? z\d?/.test(lab))chips=chips.concat(["~ ~ ~","~ ~1 ~","~ ~-1 ~"]);
    else if(/^x\d? z\d?/.test(lab))chips=chips.concat(["~ ~"]);
    return{kind:"text",options:[],chips:[...new Set(chips)]};
  }
  // 対象の絞り込み：@e[type=…,tag=…,name=…]。type は @a・@p には使えない
  const canType=b=>["@e","@r","@s","@n"].includes(b);
  function selector(base,f){
    f=f||{};if(!/^@[sapren]$/.test(base))return base;
    const q=v=>{const not=v[0]==="!"?"!":"",x=not?v.slice(1):v;return not+(/[\s,=\[\]{}"]/.test(x)?'"'+x.replace(/["\\]/g,"\\$&")+'"':x)};
    const a=[],type=String(f.type||"").trim(),tag=String(f.tag||"").trim(),name=String(f.name||"").trim();
    if(type&&canType(base))a.push("type="+type);
    if(tag)a.push("tag="+q(tag));
    if(name)a.push("name="+q(name));
    return a.length?base+"["+a.join(",")+"]":base;
  }
  // 入力のチェック：数字の欄が、整数で、範囲に入っているか
  function validate(segs,vals,ctx){
    const errs=[];
    segs.forEach((s,i)=>{
      if(s.t==="lit")return;
      const k=paramKind(s.label,ctx),v=String(vals[i]==null?"":vals[i]).trim();
      if(k.kind!=="number"||!v)return;
      if(!/^-?\d+$/.test(v)){errs.push({i,msg:k.label+"は、整数で入力してください"});return}
      const n=+v;
      if(n>k.max)errs.push({i,msg:k.label+"は"+k.max+"以下にしてください（入力：「"+v+"」）"});
      else if(n<k.min)errs.push({i,msg:k.label+"は"+k.min+"以上にしてください（入力：「"+v+"」）"});
    });
    return errs;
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
  g.FL={canType,selector,optLabel,nz,tokens,hayOf,relevance,parseSyntax,paramKind,validate,build,orderSaved,moveInOrder,mergeUse};
})(typeof window!=="undefined"?window:globalThis);
