// Cloudflare Worker（ダッシュボードで Worker を作って、このコードを貼り付ける）
// 必要な設定：R2バケットを「BUCKET」という名前でバインドする（Settings → Bindings）
const PROJECT_ID = "commandler";
const PLANS = {}; // 例: {"Firebaseのuid":"GOLD"}  未登録の人は COPPER
const FILES = { "copper-sample.mcworld": "COPPER", "iron-execute.mcworld": "IRON", "meteor.mcworld": "DIAMOND", "tornado.mcworld": "NETHERITE" }; // R2のファイル名 → 必要な最低プラン
// ===== 検索用の読み・別名（クライアントに渡す）／「あなたのおすすめ」用の関連（サーバーだけが使う）=====
// ===== Java版と統合版（BE）の違い。COMMANDS の本体は、書き方がちがうところは Java版。v＝使える版（省略＝両方）、je/be＝その版での書き方の上書き =====
const ED_SRC = {"effect": {"be": {"syntax": "/effect <対象> <効果> [秒] [強さ] [true]", "example": "/effect @s night_vision 999999 0 true", "exampleDesc": "自分に、暗視を長い時間つけます（最後のtrueで、粒子を隠します）。", "expl": "効果=speed、night_vision、regeneration など。|秒=省略すると30秒です。|強さ=0が最弱です。|最後の true=画面の粒子表示を隠します。|消すとき=/effect <対象> clear [効果] で消します。効果名を省略するとすべて消えます。", "note": "統合版には「give」はありません。"}}, "xp": {"be": {"syntax": "/xp <量> [対象]", "example": "/xp 10L @s", "exampleDesc": "自分に、レベルを10足します。", "expl": "量=数字だけだと、経験値ポイントを足します。|L=数字のうしろに L を付けると、レベルになります（例：10L）。|マイナス=レベルをマイナスにして、減らすこともできます。", "note": "統合版には「add」「set」はありません。"}}, "weather": {"je": {"syntax": "/weather <clear|rain|thunder> [時間]", "expl": "clear=晴れにします。|rain=雨にします。寒い場所では雪になります。|thunder=雷雨にします。|時間=省略できます。数字だけだと、20で1秒の単位（tick）です。600s のように、秒で指定もできます。"}, "be": {"syntax": "/weather <clear|rain|thunder> [秒]", "expl": "clear=晴れにします。|rain=雨にします。寒い場所では雪になります。|thunder=雷雨にします。|秒=省略できます。その天気が続く時間です。"}}, "summon": {"be": {"syntax": "/summon <エンティティ> [x y z] [スポーンイベント] [名前]", "example": "/summon horse ~ ~ ~", "exampleDesc": "自分の場所に、馬を出します。"}}, "locate": {"be": {"syntax": "/locate <structure|biome> <名前>", "example": "/locate structure village", "exampleDesc": "いちばん近い村の座標を表示します。", "expl": "structure=村や要塞などの構造物を探します。|biome=バイオームを探します。|名前=village（村）、stronghold（要塞）のように、名前空間（minecraft:）なしで指定します。入力中に候補が出ます。"}}, "scoreboard-obj": {"be": {"example": "/scoreboard objectives add kills dummy キル数", "exampleDesc": "「kills」という目標を作ります。「キル数」は、画面に出る名前です。", "expl": "add=目標を作ります。統合版では、条件は dummy だけです。あとに表示名をつけられます。|remove=目標を消します。|list=目標の一覧を表示します。|setdisplay=list・sidebar・belowname のどれかの場所に、目標を表示します。", "note": "統合版では、playerKillCount などの条件は使えません。"}}, "scoreboard-pl": {"be": {"syntax": "/scoreboard players <list|set|add|remove|reset|random|operation|test> <対象> <目標> [値]", "expl": "set=スコアをその値にします。|add=値を足します。|remove=値を引きます。|reset=スコアを消します。|list=スコアの一覧を表示します。|random=範囲の中から、ランダムな値にします。|operation=スコア同士で代入や足し算をします。|test=スコアが範囲に入っているか調べます。", "note": "統合版には「get」はありません。"}}, "function": {"be": {"syntax": "/function <パス>", "example": "/function mypack/start", "exampleDesc": "ビヘイビアーパックの functions フォルダの mypack/start.mcfunction を実行します。"}}, "schedule": {"be": {"syntax": "/schedule delay add <ファイル> <時間> [append|replace]", "example": "/schedule delay add mypack/loop 10s", "exampleDesc": "10秒後に、mypack/loop.mcfunction を実行します。", "expl": "delay add=指定した時間のあとに、ファンクションを実行します。|時間=1s（秒）、10t（ティック）、1d（日）の形で指定します。|append=同じ予約があっても追加します。|replace=同じ予約があれば置き換えます。|on_area_loaded=/schedule on_area_loaded add <x1 y1 z1> <x2 y2 z2> <ファイル> で、そのエリアが読み込まれたときに実行します。"}}, "title": {"be": {"syntax": "/title <対象> <title|subtitle|actionbar> <文字>", "example": "/title @a title START", "exampleDesc": "全員の画面の中央に、「START」と大きく出します。", "expl": "title=画面中央に大きなタイトルを出します。|subtitle=タイトルの下に小さな文字を出します。|actionbar=ホットバーの上に短い文字を出します。|clear=/title <対象> clear で、表示を消します。|reset=/title <対象> reset で、設定をもどします。|times=/title <対象> times <出る> <止まる> <消える> で、長さを変えます（tick）。", "note": "統合版は、文字をそのまま書きます（JSONではありません）。"}}, "tellraw": {"be": {"syntax": "/tellraw <対象> <rawtext形式のJSON>", "example": "/tellraw @a {\"rawtext\":[{\"text\":\"§6こんにちは\"}]}", "exampleDesc": "全員のチャットに、金色の「こんにちは」を出します。", "note": "統合版は、{\"rawtext\":[{\"text\":\"…\"}]} の形です。色は § のコードで付けます。"}}, "item": {"be": {"name": "replaceitem", "syntax": "/replaceitem entity <対象> <スロット> <番号> <アイテム> [数]", "example": "/replaceitem entity @s slot.weapon.mainhand 0 diamond_sword", "exampleDesc": "自分の右手に、ダイヤの剣を持たせます。", "expl": "スロット=slot.weapon.mainhand（右手）、slot.armor.head（頭）、slot.hotbar（ホットバー）など。|番号=スロットの中の番号です。右手や防具は0です。|block=チェストなど、ブロックの中身を置き換えるときは、/replaceitem block <x y z> … を使います。", "note": "統合版では、「/item」ではなく「/replaceitem」というコマンドです。"}}, "particle": {"be": {"syntax": "/particle <パーティクル> [x y z]", "example": "/particle minecraft:heart_particle ~ ~2 ~", "exampleDesc": "自分の頭の上に、ハートを出します。"}}, "playsound": {"be": {"syntax": "/playsound <音> [対象] [x y z] [音量] [音程] [最小音量]", "example": "/playsound random.levelup @s", "exampleDesc": "自分に、レベルアップの音を鳴らします。", "expl": "音=random.levelup（レベルアップ）、mob.cat.meow（ネコの鳴き声）のような名前です。|対象=省略すると自分です。|音量=1が標準です。遠くまで聞こえるのは、大きい値です。|音程=1が標準です。小さいと低く、大きいと高くなります。"}}, "spreadplayers": {"be": {"syntax": "/spreadplayers <x> <z> <間隔> <最大距離> <対象>", "example": "/spreadplayers 0 0 10 100 @a", "exampleDesc": "座標(0, 0)を中心に、半径100の中へ、10ブロック以上はなして、全員を配置します。", "expl": "x z=中心の座標です。|間隔=対象どうしを、最低でもこれだけはなします。|最大距離=中心から、これより外には置きません。|対象=ばらまく相手です。"}}, "give": {"be": {"syntax": "/give <対象> <アイテム> [数] [データ値]"}}, "team": {"v": "je"}, "data": {"v": "je"}, "trigger": {"v": "je"}, "tick": {"v": "je"}, "forceload": {"v": "je"}, "advancement": {"v": "je"}, "worldborder": {"v": "je"}, "tickingarea": {"v": "be"}};
const edKey = (r) => (r[1] === "scoreboard" ? (r[2].includes("目標") ? "scoreboard-obj" : "scoreboard-pl") : r[1]);
const edMap = () => { const o = {}; COMMANDS.data.forEach((r, i) => { const e = ED_SRC[edKey(r)]; if (e && (e.v || e.je || e.be)) o[i] = { v: e.v || "both", ...(e.je ? { je: e.je } : {}), ...(e.be ? { be: e.be } : {}) }; }); return o; };
const ALIAS = {"gamemode": "げーむもーど ゲームモード モード切替 クリエイティブ サバイバル アドベンチャー スペクテイター くりえいてぃぶ さばいばる gm", "kill": "きる キル 倒す たおす 消す 殺す 全滅 自殺 じさつ", "effect": "えふぇくと エフェクト 効果 ステータス 暗視 速度 ポーション ばふ バフ デバフ", "xp": "けいけんち 経験値 レベル れべる exp レベルアップ", "difficulty": "なんいど 難易度 ピースフル いーじー のーまる はーど", "say": "せい セイ 発言 チャット メッセージ しゃべる 話す", "op": "おーぷ オペレーター 権限 管理者 けんげん オペ", "give": "ぎぶ ギブ アイテム 入手 もらう 渡す あいてむ 武器 装備", "clear": "くりあ クリア アイテム消去 削除 インベントリ 持ち物を消す", "enchant": "えんちゃんと エンチャント 魔法 付与 強くする", "time": "たいむ タイム 時間 朝 夜 昼 あさ よる ひる", "weather": "うぇざー ウェザー 天気 雨 雷 晴れ はれ あめ かみなり", "gamerule": "げーむるーる ゲームルール ルール 持ち物保持 keepinventory 設定", "setworldspawn": "わーるどすぽーん ワールドスポーン スポーン地点 初期地点 初期位置", "spawnpoint": "すぽーんぽいんと スポーンポイント リスポーン リスポーン地点 復活 ベッド", "seed": "しーど シード 種 ワールドの種 シード値", "summon": "さうもん サモン 召喚 モブ 呼ぶ 動物 敵 馬を出す", "tp": "てぃーぴー テレポート てれぽーと ワープ 瞬間移動 移動 飛ぶ teleport", "locate": "ろけーと ロケート 探す 場所 村 要塞 バイオーム 構造物", "setblock": "せっとぶろっく セットブロック ブロック設置 ブロックを置く 置く", "fill": "ふぃる フィル 埋める 範囲 一括 まとめて置く 敷き詰め 空洞", "clone": "くろーん クローン コピー 複製 範囲コピー 建築コピー", "scoreboard": "すこあぼーど スコアボード 点数 スコア 得点 ポイント 目標", "tag": "たぐ タグ 目印 ラベル", "team": "ちーむ チーム 味方 色分け 班", "data": "でーた データ nbt 情報 データを見る", "function": "ふぁんくしょん ファンクション 関数 まとめ実行 mcfunction", "schedule": "すけじゅーる スケジュール 予約 あとで実行 遅延 ディレイ", "trigger": "とりがー トリガー きっかけ スコア変更 ボタン", "tick": "てぃっく ティック 速度 時間停止 ゲーム速度 フリーズ", "forceload": "ふぉーすろーど フォースロード 常時読み込み チャンク", "tickingarea": "てぃっきんぐえりあ ティッキングエリア 常時読み込み エリア 読み込み", "title": "たいとる タイトル 画面表示 大きい文字 字幕 サブタイトル アクションバー", "tellraw": "てるろー テルロー 色付きメッセージ JSONメッセージ チャット表示", "advancement": "あどばんすめんと アドバンスメント 進捗 実績 じっせき", "item": "あいてむ アイテム スロット 持ち物 置き換え 装備変更 replaceitem りぷれいすあいてむ", "worldborder": "わーるどぼーだー ワールドボーダー 境界 行動範囲 制限 バトルロイヤル", "particle": "ぱーてぃくる パーティクル 粒子 演出 炎 ハート", "playsound": "ぷれいさうんど プレイサウンド 音 効果音 サウンド 音を鳴らす", "spreadplayers": "すぷれっどぷれいやーず スプレッドプレイヤーズ ばらまく ランダム配置 散らばる 分散"};
const REL = {"gamemode": ["effect", "give", "difficulty", "tp"], "kill": ["effect", "summon", "gamerule", "clear"], "effect": ["gamemode", "xp", "give", "enchant"], "xp": ["give", "enchant", "effect"], "difficulty": ["gamerule", "weather", "time"], "say": ["tellraw", "title", "playsound"], "op": ["gamemode", "gamerule", "difficulty"], "give": ["enchant", "clear", "item", "effect"], "clear": ["give", "item", "kill"], "enchant": ["give", "item", "xp"], "time": ["weather", "gamerule", "playsound"], "weather": ["time", "gamerule"], "gamerule": ["time", "difficulty", "kill"], "setworldspawn": ["spawnpoint", "tp", "worldborder"], "spawnpoint": ["setworldspawn", "tp"], "seed": ["locate", "worldborder"], "summon": ["kill", "effect", "tag", "particle"], "tp": ["spawnpoint", "locate", "spreadplayers"], "locate": ["tp", "seed"], "setblock": ["fill", "clone"], "fill": ["setblock", "clone", "worldborder"], "clone": ["fill", "setblock"], "scoreboard": ["tag", "team", "trigger"], "tag": ["scoreboard", "team", "kill"], "team": ["scoreboard", "tag"], "data": ["item", "tellraw", "summon"], "function": ["schedule", "scoreboard", "tick"], "schedule": ["function", "tick"], "trigger": ["scoreboard", "tellraw"], "tick": ["schedule", "function"], "forceload": ["tickingarea", "worldborder"], "tickingarea": ["forceload", "fill"], "title": ["tellraw", "say", "playsound"], "tellraw": ["title", "say", "scoreboard"], "advancement": ["xp", "give"], "item": ["give", "enchant", "clear"], "worldborder": ["spreadplayers", "setworldspawn", "tp"], "particle": ["playsound", "summon", "title"], "playsound": ["particle", "title", "say"], "spreadplayers": ["tp", "team", "worldborder"]};
// 端末をまたいで同期する設定（保存コマンドのフォルダ・並び・使った記録）。形をそろえて、決まった大きさに収める
function cleanPrefs(b) {
  const known = new Set(COMMANDS.data.map((r) => r[1])), out = { org: { folders: [], map: {}, order: [], at: 0 }, use: {}, at: Date.now() };
  const o = b && typeof b.org === "object" && b.org ? b.org : {}, ids = new Set();
  for (const f of Array.isArray(o.folders) ? o.folders.slice(0, 30) : []) {
    if (f && typeof f.id === "string" && /^[a-z0-9]{1,12}$/.test(f.id) && !ids.has(f.id) && typeof f.name === "string" && f.name.trim()) { ids.add(f.id); out.org.folders.push({ id: f.id, name: f.name.trim().slice(0, 20) }); }
  }
  if (o.map && typeof o.map === "object") for (const [k, v] of Object.entries(o.map).slice(0, 300)) if (known.has(k) && ids.has(v)) out.org.map[k] = v;
  for (const n of Array.isArray(o.order) ? o.order.slice(0, 300) : []) if (known.has(n) && !out.org.order.includes(n)) out.org.order.push(n);
  out.org.at = Number.isFinite(+o.at) ? +o.at : 0;
  if (b && b.use && typeof b.use === "object") for (const [k, v] of Object.entries(b.use).slice(0, 100)) if (known.has(k) && v && typeof v === "object") out.use[k] = { n: Math.max(0, Math.min(1e6, v.n | 0)), t: Number.isFinite(+v.t) ? +v.t : 0 };
  return out;
}
const CATNAME = { basic: "基本", item: "アイテム", world: "ワールド", move: "移動・探索", build: "建築", system: "システム" };
// 保存したコマンドから、まだ保存していないコマンドを6つ選ぶ（関連のあるコマンド＋同じカテゴリ）
function recommend(savedNames) {
  const byName = new Map(); for (const r of COMMANDS.data) if (!byName.has(r[1])) byName.set(r[1], r);
  const saved = [...new Set(Array.isArray(savedNames) ? savedNames : [])].filter((n) => typeof n === "string" && byName.has(n)).slice(0, 200);
  if (!saved.length) return [];
  const have = new Set(saved), catCount = {}, score = new Map(), why = new Map();
  for (const n of saved) { const c = byName.get(n)[0]; catCount[c] = (catCount[c] || 0) + 1; }
  for (const n of saved) for (const rel of REL[n] || []) if (byName.has(rel) && !have.has(rel)) {
    score.set(rel, (score.get(rel) || 0) + 5);
    if (!why.has(rel)) why.set(rel, "/" + n + " を保存しているので");
  }
  const order = [...byName.keys()];
  for (const n of order) if (!have.has(n)) {
    const c = byName.get(n)[0];
    if (catCount[c]) { score.set(n, (score.get(n) || 0) + 2 * catCount[c]); if (!why.has(n)) why.set(n, "「" + CATNAME[c] + "」のコマンドをよく保存しているので"); }
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0])).slice(0, 6)
    .map(([n]) => ({ name: n, title: byName.get(n)[2], reason: why.get(n) }));
}
const RANK = { COPPER: 0, IRON: 1, GOLD: 2, DIAMOND: 3, NETHERITE: 4, COMMAND: 5 };
// 有料の中身。ここ（サーバー）にだけ置き、プランを確認できた人にだけ返す（フロントのコードには入れない）
const CONTENT = {
  "iron-execute": { need: "IRON", html: "<section class=\"guide\">\n  <h2>executeの使い方<span class=\"badge\">IRON</span></h2>\n  <p>統合版（1.19.50以降の新しい書き方）の <code>/execute</code> をまとめました。「誰が」「どこで」「どんな条件で」実行するかをサブコマンドでつなげ、最後に <code>run</code> で、実行したいコマンドを書きます。</p>\n\n  <h3>まず覚える3つの考え方</h3>\n  <p class=\"gnote\"><b>実行者</b>：<code>@s</code> が指す人。<code>as</code> で変えます。<br><b>位置・向き・ディメンション</b>：<code>~ ~ ~</code> の基準になる場所。<code>at</code> で変えます。<br><b>as と at は別もの</b>：<code>as</code> だけでは位置は変わらず、<code>at</code> だけでは実行者は変わりません。いちばんよく使う形が <code>as @a at @s</code>（全員を、それぞれの場所で）です。</p>\n  <p>サブコマンドは左から順に効いていき、何個でもつなげられます。</p>\n  <h3>実行者と場所を変える</h3>\n  <dl>\n    <dt>/execute as &lt;対象&gt; …</dt><dd>実行者を変えます。対象が複数なら、1人ずつ順に実行し、そのたびに <code>@s</code> がその人になります。位置は変わりません。</dd>\n    <dt>/execute at &lt;対象&gt; …</dt><dd>位置・向き・ディメンションを対象のものにします。実行者は変わりません。</dd>\n    <dt>/execute positioned &lt;x y z&gt; …</dt><dd>位置だけを指定します。<code>~</code> や <code>^</code> は、今の位置が基準です。</dd>\n    <dt>/execute positioned as &lt;対象&gt; …</dt><dd>位置だけを対象のものにします。<code>at</code> と違い、向きとディメンションは変えません。</dd>\n    <dt>/execute in &lt;overworld|nether|the_end&gt; …</dt><dd>ディメンションを指定します。オーバーワールドとネザーの間では、座標が8倍・8分の1になります。</dd>\n    <dt>/execute align &lt;xyz&gt; …</dt><dd>座標を切り捨てて、ブロックの角にそろえます。<code>align xyz</code> のように、使う軸だけ書きます。</dd>\n    <dt>/execute anchored &lt;eyes|feet&gt; …</dt><dd>基準を目の高さか足元にします。<code>^ ^ ^</code> の始まりの位置が変わります。公式の既知の不具合で、<code>~</code> にも影響します。また、1つの execute の中で効くのは最初の1回だけです。</dd>\n    <dt>/execute rotated &lt;横 縦&gt; …</dt><dd>向きを数字で指定します（横は-180〜180、縦は-90〜90）。</dd>\n    <dt>/execute rotated as &lt;対象&gt; …</dt><dd>向きを対象のものにします。</dd>\n    <dt>/execute facing &lt;x y z&gt; …</dt><dd>その座標の方を向きます。</dd>\n    <dt>/execute facing entity &lt;対象&gt; &lt;eyes|feet&gt; …</dt><dd>対象の目（eyes）か足元（feet）の方を向きます。</dd>\n  </dl>\n  <h3>条件をつける（if / unless）</h3>\n  <p><code>if</code> は「そうなら続ける」、<code>unless</code> は「そうでないなら続ける」です。<code>if</code> を何個もつなげると「〜かつ〜」になります。</p>\n  <dl>\n    <dt>… if entity &lt;対象&gt; …</dt><dd>対象が1体でもいれば続けます。例：<code>if entity @e[type=cow,r=10]</code></dd>\n    <dt>… if block &lt;x y z&gt; &lt;ブロック&gt; …</dt><dd>その座標が、そのブロックなら続けます。ブロック名は <code>gold_block</code> のように書けます。向きなどの状態は、書かなければ無視されます。</dd>\n    <dt>… if blocks &lt;始点&gt; &lt;終点&gt; &lt;比較先&gt; &lt;all|masked&gt; …</dt><dd>始点〜終点の範囲が、比較先の範囲と同じ並びなら続けます。<code>masked</code> は空気を無視します。</dd>\n    <dt>… if score &lt;対象&gt; &lt;名前&gt; matches &lt;範囲&gt; …</dt><dd>スコアが範囲に入っていれば続けます。範囲は、<code>5</code>（ちょうど5）、<code>5..</code>（5以上）、<code>..5</code>（5以下）、<code>1..10</code> のように書きます。</dd>\n    <dt>… if score &lt;対象&gt; &lt;名前&gt; &lt;演算子&gt; &lt;対象2&gt; &lt;名前2&gt; …</dt><dd>2つのスコアを比べます。演算子は <code>=</code> <code>&lt;</code> <code>&lt;=</code> <code>&gt;</code> <code>&gt;=</code> です。</dd>\n  </dl>\n  <p class=\"gnote\">最後を <code>if</code> や <code>unless</code> で終えてもかまいません（<code>run</code> は省略できます）。条件を満たしたかどうかだけを調べたいときに使えます。</p>\n\n  <h3>そのまま使える例</h3>\n  <dl>\n    <dt>/execute as @a run say こんにちは</dt><dd>全員が、それぞれ「こんにちは」と発言します。</dd>\n    <dt>/execute at @a run summon lightning_bolt ~ ~ ~</dt><dd>全員のいる場所に、雷を落とします。<code>at</code> だけなので、実行者は変わりません。</dd>\n    <dt>/execute as @a at @s if block ~ ~-1 ~ gold_block run effect @s speed 10 2</dt><dd>足元が金ブロックの人全員に、速度上昇を10秒つけます。統合版は <code>effect give</code> ではなく、<code>effect @s speed 10 2</code> と書きます。</dd>\n    <dt>/execute as @a at @s if entity @e[type=sheep,r=10] run say 近くに羊がいます</dt><dd>半径10ブロック以内に羊がいる人が、発言します。</dd>\n    <dt>/execute as @a at @s if block ~ ~-1 ~ gold_block if entity @e[type=sheep,r=10] run say 金ブロックの上で、近くに羊がいます</dt><dd>条件を2つつなげた例です。両方を満たす人だけが発言します。</dd>\n    <dt>/execute as @a unless entity @s[tag=ok] run tell @s まだ許可されていません</dt><dd><code>ok</code> タグのない人にだけ、メッセージを送ります。タグは <code>/tag @s add ok</code> でつけます。</dd>\n    <dt>/execute as @a if score @s point matches 10.. run say 10点以上です</dt><dd>先に <code>/scoreboard objectives add point dummy</code> で点数を作っておきます。10点以上の人が発言します。</dd>\n    <dt>/execute as @a if score @s cash &gt;= @s price run say 買えます</dt><dd><code>cash</code> と <code>price</code> を、どちらも先に作っておきます。自分の cash が price 以上なら発言します。</dd>\n    <dt>/execute as @p at @s run tp @s ^ ^ ^3</dt><dd>いちばん近い人を、向いている方向に3ブロック進めます。<code>^ ^ ^</code> は、向きを基準にした座標です。</dd>\n    <dt>/execute positioned ~ ~5 ~ run summon pig ~ ~ ~</dt><dd>実行した場所の5ブロック上に、ブタを出します。<code>positioned</code> のあとの <code>~ ~ ~</code> は、新しい位置が基準です。</dd>\n    <dt>/execute as @e[type=item] at @s align xyz run tp @s ~0.5 ~ ~0.5</dt><dd>落ちているアイテムを、ブロックの真ん中に寄せます。</dd>\n  </dl>\n\n  <h3>古い書き方の置きかえ</h3>\n  <dl>\n    <dt>/execute @a ~ ~ ~ say hi</dt><dd>古い書き方です（今は新しい書き方をおすすめします）。</dd>\n    <dt>/execute as @a at @s run say hi</dt><dd>同じことを新しい書き方にしたものです。「<code>as 対象 at @s</code>」で、古い書き方と同じ動きになります。</dd>\n    <dt>/execute @a ~ ~ ~ detect ~ ~-1 ~ stone 0 say hi</dt><dd>古い書き方の、ブロック判定です。</dd>\n    <dt>/execute as @a at @s if block ~ ~-1 ~ stone run say hi</dt><dd>新しい書き方の、ブロック判定です。<code>detect</code> は <code>if block</code> に変わりました。</dd>\n  </dl>\n\n  <h3>つまずきやすいところ</h3>\n  <p class=\"gnote\"><b>位置がずれる</b>：<code>as</code> のあとに <code>at @s</code> を入れ忘れると、コマンドを打った人の場所で動きます。<br><b>コマンドブロックの @s</b>：コマンドブロックには実行者がいないので、先に <code>as</code> で実行者を決めます。<br><b>Java版との違い</b>：Java版の <code>store</code>（結果をスコアなどに保存）は、統合版の公式資料では未対応です。Java版の動画や記事の書き方は、そのままでは動かないことがあります。<br><b>半径と人数</b>：<code>r=10</code> は半径10ブロック、<code>c=1</code> は一番近い1体です。</p>\n</section>" },
};
const SECRET = "17af6e526e3161a8cd4e2e3d4f4d060f0f9c947b2456335922f903a54fd75bc7";
const TTL = 60;
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
// 無料で配るコマンド一覧（サイトが /api/commands から取得する）
const COMMANDS = {"data":[["basic","gamemode","ゲームモードを変更","サバイバル、クリエイティブ、アドベンチャー、スペクテイターを切り替えます。","/gamemode <survival|creative|adventure|spectator> [対象]","/gamemode creative","自分をクリエイティブにします。"],["basic","kill","エンティティを倒す","対象を即座に倒します。対象を省略すると自分が倒れます。","/kill [対象]","/kill @e[type=zombie]","ゾンビをすべて倒します。"],["basic","effect","ステータス効果を付ける","移動速度上昇や暗視などの効果を付与・解除します。","/effect give <対象> <効果> [秒] [強さ] [パーティクル非表示]","/effect give @s night_vision 999999 0 true","自分に暗視をずっと付けます。"],["basic","xp","経験値を操作","経験値ポイントやレベルを増減します。","/xp add <対象> <量> [points|levels]","/xp add @s 30 levels","30レベル追加します。"],["basic","difficulty","難易度を変更","ピースフルからハードまで切り替えます。","/difficulty <peaceful|easy|normal|hard>","/difficulty peaceful","敵モブが出なくなります。"],["basic","say","全員にメッセージを送る","チャットにメッセージを表示します。","/say <メッセージ>","/say 集合してください","全員のチャットに表示されます。"],["basic","op","オペレーター権限を付与","マルチサーバーでコマンドを使える権限を与えます。","/op <プレイヤー名>","/op Steve","Steveにコマンド権限を与えます。"],["item","give","アイテムを渡す","指定したアイテムを指定した数だけ渡します。","/give <対象> <アイテム> [数]","/give @s diamond_sword 1","自分にダイヤの剣を渡します。"],["item","clear","アイテムを消す","インベントリからアイテムを削除します。","/clear [対象] [アイテム] [数]","/clear @s cobblestone","自分の丸石をすべて消します。"],["item","enchant","エンチャントを付ける","手に持っているアイテムにエンチャントを付けます。","/enchant <対象> <エンチャント> [レベル]","/enchant @s sharpness 5","手持ちの武器にダメージ増加Vを付けます。"],["world","time","時間を変更","昼夜を切り替えたり、時間を数値で指定します。","/time set <day|night|noon|midnight|数値>","/time set day","朝にします。"],["world","weather","天気を変更","晴れ、雨、雷雨に切り替えます。","/weather <clear|rain|thunder> [秒]","/weather clear","晴れにします。"],["world","gamerule","ゲームルールを変更","持ち物保持や昼夜の進行など、世界のルールを設定します。","/gamerule <ルール名> <値>","/gamerule keepInventory true","死んでもアイテムを落とさなくなります。"],["world","setworldspawn","ワールドのスポーン地点を設定","新規プレイヤーが最初に現れる地点を決めます。","/setworldspawn [x y z]","/setworldspawn ~ ~ ~","今いる場所をワールドスポーンにします。"],["world","spawnpoint","リスポーン地点を設定","指定したプレイヤーが復活する地点を決めます。","/spawnpoint [対象] [x y z]","/spawnpoint @s ~ ~ ~","今いる場所をリスポーン地点にします。"],["world","seed","シード値を表示","ワールドのシード値をチャットに表示します。","/seed","/seed","同じ地形のワールドを作るときに使います。"],["world","summon","エンティティを召喚","モブやアイテムなどをその場に呼び出します。","/summon <エンティティ> [x y z]","/summon minecraft:horse ~ ~ ~","足元に馬を召喚します。"],["move","tp","テレポート","プレイヤーや他のエンティティを指定の場所へ移動します。","/tp [対象] <x y z | 移動先の対象>","/tp @s 100 80 -250","座標 100 80 -250 に移動します。"],["move","locate","構造物やバイオームを探す","最も近い村や要塞などの座標を教えてくれます。","/locate <structure|biome> <名前>","/locate structure minecraft:village_plains","近くの平原の村を探します。"],["build","setblock","ブロックを1つ置く","指定した座標にブロックを設置します。","/setblock <x y z> <ブロック> [replace|destroy|keep]","/setblock ~ ~1 ~ minecraft:glowstone","頭上にグロウストーンを置きます。"],["build","fill","範囲をブロックで埋める","2点で囲んだ範囲をまとめてブロックで埋めます。","/fill <x1 y1 z1> <x2 y2 z2> <ブロック> [モード]","/fill ~-5 ~ ~-5 ~5 ~ ~5 minecraft:stone","足元に10×10の石の床を作ります。"],["build","clone","範囲をコピー","指定した範囲の建物を別の場所に複製します。","/clone <x1 y1 z1> <x2 y2 z2> <x y z>","/clone ~ ~ ~ ~10 ~10 ~10 ~20 ~ ~","10×10×10の範囲を20ブロック先にコピーします。"],["system","scoreboard","スコアボード（目標の作成）","スコアを記録する「目標」を作ったり、サイドバーなどに表示したりします。","/scoreboard objectives <add|remove|list|setdisplay> ...","/scoreboard objectives add kills playerKillCount","プレイヤーを倒した数を記録する目標 kills を作ります。"],["system","scoreboard","スコアボード（スコアの操作）","プレイヤーやエンティティのスコアを設定・加算・計算します。","/scoreboard players <set|add|remove|reset|get|operation> <対象> <目標> [値]","/scoreboard players add @s coins 10","自分の coins スコアを10増やします。"],["system","tag","タグを付ける","エンティティにタグを付けて、セレクタで絞り込めるようにします。","/tag <対象> <add|remove|list> [タグ名]","/tag @s add vip","自分に vip タグを付けます。"],["system","team","チームを作る","チームの作成、色の設定、メンバー追加ができます。","/team <add|remove|join|leave|modify|list> ...","/team add red","red というチームを作ります。"],["system","data","NBTデータを読み書き","エンティティ、ブロック、ストレージのNBTデータを取得・変更します。","/data <get|merge|modify|remove> <entity|block|storage> ...","/data get entity @s Health","自分の体力を表示します。"],["system","function","ファンクションを実行","データパック内のファンクション（コマンドの集まり）を実行します。","/function <名前空間:パス>","/function mypack:start","mypack の start ファンクションを実行します。"],["system","schedule","コマンドを遅延実行","ファンクションを指定した時間のあとに実行します。","/schedule function <名前> <時間> [append|replace]","/schedule function mypack:loop 1s","1秒後に loop を実行します。"],["system","trigger","トリガーを使う","コマンド権限のないプレイヤーでも自分で実行できる、スコア変更用のコマンドです。","/trigger <目標> [add|set <値>]","/trigger shop set 1","shop スコアを1にします。"],["system","tick","ティック（ゲーム速度）の操作","ゲームの進む速さを変えたり、止めたり、1ステップずつ進めたりします。1.20.3以降。","/tick <rate|freeze|unfreeze|step|sprint|query> [値]","/tick rate 40","ゲーム速度を1秒あたり40ティックにします（通常は20）。"],["system","forceload","チャンクを常に読み込む","プレイヤーが離れていても、指定したチャンクを動かし続けます。Java版でティック領域にあたる機能です。","/forceload <add|remove|query> <x z>","/forceload add ~ ~","今いるチャンクを常に読み込みます。"],["system","tickingarea","ティック領域（統合版）","統合版（Bedrock）専用。指定したエリアを常に動かし続けます。Java版では /forceload を使います。","/tickingarea add <x1 y1 z1> <x2 y2 z2> [名前]","/tickingarea add ~ ~ ~ ~15 ~ ~15 farm","農場用のエリア farm を常時読み込みにします。"],["basic","title","タイトルを表示","画面中央に大きなタイトルやサブタイトルを表示します。","/title <対象> <title|subtitle|actionbar|clear|reset|times> ...","/title @a title {\"text\":\"START\"}","全員に START と表示します。"],["basic","tellraw","装飾つきメッセージを送る","色や装飾をつけたメッセージをJSON形式で送ります。","/tellraw <対象> <JSONテキスト>","/tellraw @a {\"text\":\"Hello\",\"color\":\"gold\"}","金色の Hello を全員に表示します。"],["basic","advancement","進捗を付与・取り消し","プレイヤーの進捗を付与したり取り消したりします。","/advancement <grant|revoke> <対象> <only|from|until|through|everything> ...","/advancement grant @s everything","すべての進捗を付与します。"],["item","item","スロットのアイテムを置き換える","プレイヤーやブロックのスロットにアイテムを直接設定します。","/item replace <entity|block> <対象> <スロット> with <アイテム> [数]","/item replace entity @s weapon.mainhand with diamond_sword","メインハンドをダイヤの剣にします。"],["world","worldborder","ワールドボーダー","ワールドの境界の大きさや中心、ダメージなどを設定します。","/worldborder <set|add|center|get|damage|warning> ...","/worldborder set 1000","一辺1000ブロックの範囲にします。"],["world","particle","パーティクルを出す","指定した位置に演出用のパーティクルを出します。","/particle <パーティクル> [x y z] [dx dy dz] [速度] [数]","/particle minecraft:flame ~ ~1 ~ 0.5 0.5 0.5 0.01 50","頭上に炎のパーティクルを出します。"],["world","playsound","効果音を鳴らす","指定した効果音を再生します。","/playsound <音> <音源の種類> <対象> [x y z] [音量] [音程]","/playsound minecraft:entity.player.levelup master @s","レベルアップ音を鳴らします。"],["move","spreadplayers","ランダムに散らばらせる","指定した範囲内に、エンティティをランダムに分散させます。","/spreadplayers <x> <z> <間隔> <最大距離> <チーム別> <対象>","/spreadplayers 0 0 10 100 false @a","原点から半径100以内に全員をばらまきます。"]],"expl":{"gamemode":"survival=サバイバル。体力や空腹があり、素材を集めて遊ぶ通常のモードです。|creative=クリエイティブ。アイテムが無限で、空を飛べて、ダメージも受けません。|adventure=アドベンチャー。ブロックの破壊や設置ができず、配布マップを遊ぶ用です。|spectator=スペクテイター。壁を通り抜けて観戦だけができます。|対象=省略すると自分です。@a を使うと全員に変えられます。","effect":"give=効果を付けます。効果名のあとに、秒数と強さ（0が最弱）を指定します。|clear=効果を消します。効果名を省略するとすべて消えます。|効果名=speed、night_vision、regeneration など。|最後の true=画面の粒子表示を隠します。","xp":"add=経験値を増やします。マイナスの数で減らせます。|set=経験値をその数にします。|query=今の値を表示します。|points=経験値ポイントとして数えます。|levels=レベルとして数えます。","difficulty":"peaceful=敵モブが出ず、体力も自然に回復します。|easy=敵は出ますが、ダメージは弱めです。|normal=標準の難易度です。|hard=敵が強く、空腹でも倒れる最も厳しい難易度です。","time":"set=時間を指定の値にします。|day=朝（1000）です。|noon=正午（6000）です。|night=夜（13000）です。|midnight=真夜中（18000）です。|数値=0〜24000の好きな時間を指定できます。","weather":"clear=晴れにします。|rain=雨にします。寒い場所では雪になります。|thunder=雷雨にします。|秒=省略できます。その天気が続く時間です。","gamerule":"ルール名=keepInventory（死んでも持ち物を落とさない）、doDaylightCycle（時間が進む）、mobGriefing（モブがブロックを壊す）などです。|値=true で有効、false で無効です。数字で指定するルールもあります。","locate":"structure=村や要塞などの構造物を探します。|biome=バイオームを探します。|名前=minecraft:village_plains のように、名前空間つきで指定します。","setblock":"replace=すでにあるブロックを置き換えます。何も付けないとこの動作です。|destroy=今あるブロックを壊してアイテムを落としてから置きます。|keep=空気のときだけ置きます。","fill":"replace=範囲内のブロックを置き換えます。ブロック名を足すと、そのブロックだけを置き換えます。|destroy=壊してアイテムを落としながら埋めます。|hollow=外側だけ作り、中を空気にします。|outline=外側だけ作り、中は変えません。|keep=空気の場所だけ埋めます。","clone":"replace=すべてをコピーします。|masked=空気以外のブロックだけコピーします。|move=コピー元を消して移動させます。|force=範囲が重なっていても実行します。","scoreboard-obj":"add=目標を作ります。条件（dummy など）を指定します。|remove=目標を消します。|list=目標の一覧を表示します。|setdisplay=sidebar や list など、画面の場所に目標を表示します。","scoreboard-pl":"set=スコアをその値にします。|add=値を足します。|remove=値を引きます。|reset=スコアを消します。|get=今のスコアを表示します。|operation=スコア同士で代入や足し算をします。","tag":"add=タグを付けます。|remove=タグを外します。|list=付いているタグの一覧を表示します。","team":"add=チームを作ります。|remove=チームを消します。|join=対象をチームに入れます。|leave=チームから外します。|modify=色や味方への攻撃可否などの設定を変えます。|list=チームの一覧を表示します。","data":"get=データを表示します。|merge=指定した値を上書きして足します。|modify=リストなどを細かく書き換えます。|remove=データの一部を消します。|entity=エンティティのデータが対象です。|block=チェストなどブロックのデータが対象です。|storage=自由に使える保存場所が対象です。","schedule":"function=ファンクションを予約します。|append=同じ予約があっても追加します。|replace=同じ予約があれば置き換えます。何も付けないとこの動作です。|時間=1s（秒）、10t（ティック）、1d（日）の形で指定します。","trigger":"add=スコアに値を足します。|set=スコアをその値にします。","tick":"rate=1秒あたりのティック数を変えます。標準は20です。|freeze=ゲームの時間を止めます。|unfreeze=止めた時間を再び動かします。|step=止まっている間に、指定した分だけ進めます。|sprint=指定した分を最速で進めます。|query=今の速度を表示します。","forceload":"add=チャンクを常に読み込む状態にします。|remove=その設定を解除します。|query=常時読み込みかどうかを調べます。","tickingarea":"add=常時読み込むエリアを追加します。|remove=エリアを削除します。|list=エリアの一覧を表示します。","title":"title=画面中央に大きなタイトルを出します。|subtitle=タイトルの下に小さな文字を出します。|actionbar=ホットバーの上に短く出します。|clear=今の表示を消します。|reset=設定を初期状態に戻します。|times=出る・留まる・消えるまでの長さを決めます。","tellraw":"text=表示する文字です。|color=文字の色です。gold や red などが使えます。","advancement":"grant=進捗を付与します。|revoke=進捗を取り消します。|only=指定した進捗だけが対象です。|from=その進捗と、その先のものすべてが対象です。|until=その進捗と、そこまでの前提すべてが対象です。|through=前提から先まで、つながるものすべてが対象です。|everything=すべての進捗が対象です。","item":"replace=スロットのアイテムを置き換えます。|modify=スロットのアイテムをルールに沿って変更します。|entity=プレイヤーなどが対象です。|block=チェストなどのブロックが対象です。","worldborder":"set=境界の大きさを設定します。|add=今の大きさに足します。|center=境界の中心を決めます。|get=今の大きさを表示します。|damage=境界の外に出たときのダメージを決めます。|warning=警告を出す距離や時間を決めます。","playsound":"master=全体の音量に従います。|music=音楽として扱います。|record=ジュークボックスの音量に従います。|weather=天気の音量に従います。|block=ブロックの音量に従います。|hostile=敵モブの音量に従います。|neutral=動物などの音量に従います。|player=プレイヤーの音量に従います。|ambient=環境音の音量に従います。|voice=声の音量に従います。","spreadplayers":"間隔=対象同士が最低これだけ離れます。|最大距離=中心から、この範囲の中に散らばります。|チーム別=true にすると、チームごとにまとまって散らばります。"}};
const enc = new TextEncoder();
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map(async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
  return x === y;
}

async function verifyIdToken(token) {
  const [h, p, s] = token.split(".");
  const dec = new TextDecoder();
  const header = JSON.parse(dec.decode(b64u(h)));
  const payload = JSON.parse(dec.decode(b64u(p)));
  if (header.alg !== "RS256") throw new Error("alg");
  const jwks = await (await fetch(JWKS_URL, { cf: { cacheTtl: 3600 } })).json();
  const jwk = jwks.keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(s), enc.encode(h + "." + p));
  if (!ok || payload.aud !== PROJECT_ID || payload.iss !== "https://securetoken.google.com/" + PROJECT_ID || payload.exp < Date.now() / 1000 || !payload.sub) throw new Error("token");
  return payload;
}
async function sign(text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

async function getUser(req) {
  return verifyIdToken((req.headers.get("Authorization") || "").replace(/^Bearer /, ""));
}
const rand = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
async function currentIconId(env, uid) {
  const o = await env.BUCKET.get("iconmeta/" + uid);
  if (!o) return null;
  try { return (await o.json()).id || null; } catch (e) { return null; }
}

// ===== アカウント（名前・パスワード）。秘密の鍵 FIREBASE_SERVICE_ACCOUNT が必要 =====
const PBKDF2_ITER = 30000; // 無料プランのCPU時間に収まるよう控えめ。パスワードは10文字以上にしている
const fromHex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
async function pbkdf2(password, saltBytes, iter) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: iter }, key, 256));
}
const nameKeyOf = (n) => n.normalize("NFKC").toLowerCase();
const validName = (n) => /^[\p{L}\p{N}_-]{2,20}$/u.test(n);
async function getJson(env, key) {
  const o = await env.BUCKET.get(key);
  if (!o) return null;
  try { return await o.json(); } catch (e) { return null; }
}
const putJson = (env, key, v) => env.BUCKET.put(key, JSON.stringify(v), { httpMetadata: { contentType: "application/json" } });
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function customToken(env, uid) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = b64url(enc.encode(JSON.stringify({ iss: sa.client_email, sub: sa.client_email, aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit", iat: now, exp: now + 3600, uid })));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head + "." + body));
  return head + "." + body + "." + b64url(sig);
}

// ===== 運営DM・管理者・プッシュ通知 =====
const ADMIN_PATH = "/main/admin/admins/admin.layout/layout/admin";
const MAXMSG = 300;
const b64uEnc = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const dmKey = (uid) => "dm/" + uid + ".json";
const validUid = (u) => typeof u === "string" && /^[A-Za-z0-9_-]{6,128}$/.test(u);
async function loadDM(env, uid) { return (await getJson(env, dmKey(uid))) || { uid, name: "", msgs: [], lastT: 0, unreadAdmin: 0, unreadUser: 0 }; }
const saveDM = (env, c) => putJson(env, dmKey(c.uid), c);
// 既読：相手が最後にDMを開いた時刻。それ以前に送ったメッセージは「既読」。（古い会話は、未読数が0なら、最後の更新まで読んだ扱い）
const adminSeen = (c) => (c.adminReadT !== undefined ? c.adminReadT : c.unreadAdmin ? 0 : c.lastT || 0);
const userSeen = (c) => (c.userReadT !== undefined ? c.userReadT : c.unreadUser ? 0 : c.lastT || 0);
const lastFrom = (c, from) => c.msgs.reduce((a, m) => (m.from === from ? Math.max(a, m.t) : a), 0);
// プラン：コードの PLANS → 管理者が付与した R2 の記録 → COPPER の順に見る
async function getPlanInfo(env, uid) {
  if (PLANS[uid]) return { plan: PLANS[uid], until: 0 };
  const p = await getJson(env, "plans/" + uid + ".json");
  if (!p || RANK[p.plan] === undefined) return { plan: "COPPER", until: 0 };
  if (p.until && p.until < Date.now()) return { plan: "COPPER", until: 0 };   // 期限が過ぎたら自動でCOPPERに戻る
  return { plan: p.plan, until: p.until || 0 };
}
const getPlan = async (env, uid) => (await getPlanInfo(env, uid)).plan;
async function planFields(env, uid) { const p = await getPlanInfo(env, uid); return { plan: p.plan, until: p.until }; }
// 管理者の合言葉を確認できた人に渡す、2時間だけ有効な署名つきトークン
const adminTag = async (env) => hex(await crypto.subtle.digest("SHA-256", enc.encode(env.ADMIN_PASSWORD || "")));
async function adminToken(env) { const exp = Math.floor(Date.now() / 1000) + 30 * 86400; return exp + "." + (await sign("admin." + exp + "." + (await adminTag(env)))); }
async function adminOk(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer /, ""), [exp, sig] = t.split(".");
  return !!exp && !!sig && Number(exp) > Date.now() / 1000 && sig === (await sign("admin." + exp + "." + (await adminTag(env))));
}
// Web Push の鍵（VAPID）は、最初に必要になったときに自動で作って R2 に保存する
async function vapidKeys(env) {
  let k = await getJson(env, "vapid.json");
  if (!k) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    k = { priv: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64uEnc(await crypto.subtle.exportKey("raw", kp.publicKey)) };
    await putJson(env, "vapid.json", k);
  }
  return k;
}
// 1件のプッシュ通知を送る（RFC 8291 の aes128gcm 暗号化 ＋ RFC 8292 の VAPID 認証）
async function sendPush(env, sub, payload, subject) {
  const k = await vapidKeys(env);
  const ua = b64u(sub.keys.p256dh), auth = b64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const hkdf = async (salt, ikm, info, len) => {
    const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
  };
  const ikm = await hkdf(auth, ecdh, new Uint8Array([...enc.encode("WebPush: info\0"), ...ua, ...asPub]), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, new Uint8Array([...enc.encode(JSON.stringify(payload)), 2])));
  const body = new Uint8Array(86 + ct.length);
  body.set(salt, 0); new DataView(body.buffer).setUint32(16, 4096); body[20] = 65; body.set(asPub, 21); body.set(ct, 86);
  const head = b64uEnc(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEnc(enc.encode(JSON.stringify({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: subject })));
  const sk = await crypto.subtle.importKey("jwk", k.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = b64uEnc(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sk, enc.encode(head + "." + claims)));
  return fetch(sub.endpoint, { method: "POST", headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high", Authorization: `vapid t=${head}.${claims}.${sig}, k=${k.pub}` }, body });
}
async function notifyAdmin(env, title, text) {
  const subs = (await getJson(env, "push/admin.json")) || [];
  if (!subs.length) return;
  const subject = (env.ALLOW_ORIGIN || "").split(",")[0].trim().replace(/\/$/, "") || "https://example.com";
  const keep = [];
  for (const s of subs) {
    try { const r = await sendPush(env, s, { title, body: text, url: ADMIN_PATH }, subject); if (r.status !== 404 && r.status !== 410) keep.push(s); }
    catch (e) { keep.push(s); }
  }
  if (keep.length !== subs.length) await putJson(env, "push/admin.json", keep);
}

async function notifyUser(env, uid, title, text) {
  const key = "push/u/" + uid + ".json";
  const subs = (await getJson(env, key)) || [];
  if (!subs.length) return;
  const subject = (env.ALLOW_ORIGIN || "").split(",")[0].trim().replace(/\/$/, "") || "https://example.com";
  const keep = [];
  for (const s of subs) {
    try { const r = await sendPush(env, s, { title, body: text, url: "/#dm" }, subject); if (r.status !== 404 && r.status !== 410) keep.push(s); }
    catch (e) { keep.push(s); }
  }
  if (keep.length !== subs.length) await putJson(env, key, keep);
}
const PLANLOG_MAX = 50;
async function logPlan(env, uid, entry) {
  const key = "planlog/" + uid + ".json", l = (await getJson(env, key)) || [];
  l.push({ t: Date.now(), ...entry });
  await putJson(env, key, l.slice(-PLANLOG_MAX));
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname;
    // ALLOW_ORIGIN（環境変数）に書いたサイトだけ、ブラウザから呼べる。カンマ区切りで複数OK
    const origin = req.headers.get("Origin") || "";
    const allowed = (env.ALLOW_ORIGIN || "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
    const originOk = !origin || allowed.includes(origin);
    const cors = { Vary: "Origin" };
    if (origin && allowed.includes(origin)) {
      cors["Access-Control-Allow-Origin"] = origin;
      cors["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
      cors["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
    }
    const reply = (body, status = 200) => new Response(body, { status, headers: cors });
    if (req.method === "OPTIONS") return reply(null);
    if (path.startsWith("/api/") && !path.startsWith("/api/upload/") && !originOk) return reply("forbidden origin", 403);

    // アップロード：PUT /api/upload/<ファイル名>  合言葉(UPLOAD_TOKEN)が合う人だけ。ブラウザからは一切不可
    if (path.startsWith("/api/upload/") && req.method === "PUT") {
      if (origin) return reply("forbidden", 403);
      const given = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
      if (!env.UPLOAD_TOKEN || !(await same(given, env.UPLOAD_TOKEN))) return reply("unauthorized", 401);
      const file = decodeURIComponent(path.slice("/api/upload/".length));
      if (!FILES[file]) return reply("unknown file", 404);
      await env.BUCKET.put(file, req.body, { httpMetadata: { contentType: "application/octet-stream" } });
      return reply("ok");
    }

    if (path === "/api/content" && req.method === "POST") {
      let user;
      try { user = await verifyIdToken((req.headers.get("Authorization") || "").replace(/^Bearer /, "")); } catch (e) { return reply("unauthorized", 401); }
      const { id } = await req.json().catch(() => ({}));
      const c = typeof id === "string" && Object.prototype.hasOwnProperty.call(CONTENT, id) ? CONTENT[id] : null;
      if (!c) return reply("not found", 404);
      if ((RANK[await getPlan(env, user.sub)] ?? 0) < RANK[c.need]) return reply("plan required", 403); // 期限切れ・剥奪も、ここで止まる
      return Response.json({ html: c.html }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }

    if (path === "/api/link" && req.method === "POST") {
      try {
        const user = await verifyIdToken((req.headers.get("Authorization") || "").replace(/^Bearer /, ""));
        const { file } = await req.json();
        const need = FILES[file];
        if (!need) return reply("not found", 404);
        const plan = await getPlan(env, user.sub);
        if ((RANK[plan] ?? 0) < RANK[need]) return reply("plan required", 403);
        if (!(await env.BUCKET.head(file))) return reply("file missing", 404);
        const ttl = Math.min(Math.max(Number(env.LINK_TTL) || TTL, 10), 3600); // 環境変数 LINK_TTL（秒）で変更可。10〜3600秒
        const exp = Math.floor(Date.now() / 1000) + ttl;
        const sig = await sign(file + "." + exp);
        return Response.json({ url: `${url.origin}/dl/${encodeURIComponent(file)}?exp=${exp}&sig=${sig}`, expiresIn: ttl, expiresAt: exp }, { headers: cors });
      } catch (e) {
        return reply("unauthorized", 401);
      }
    }

    if (path.startsWith("/dl/") && req.method === "GET") {
      const file = decodeURIComponent(path.slice(4));
      const exp = Number(url.searchParams.get("exp"));
      const sig = url.searchParams.get("sig") || "";
      if (!FILES[file] || !exp || exp < Date.now() / 1000 || sig !== (await sign(file + "." + exp))) return reply("expired or invalid", 403);
      const obj = await env.BUCKET.get(file);
      if (!obj) return reply("not found", 404);
      return new Response(obj.body, { headers: { ...cors, "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "no-store" } });
    }
        // アイコン：自分の情報 / 変更 / 削除。変更・削除すると前のアイコンのファイル（=リンク）はR2から消える
    if (path === "/api/me" && req.method === "GET") {
      try {
        const user = await getUser(req);
        const id = await currentIconId(env, user.sub);
        const ac = (await getJson(env, "acct/uid/" + user.sub)) || {};
        return Response.json({ icon: id ? `${url.origin}/icon/${id}` : null, ...(await (async () => { const pi = await getPlanInfo(env, user.sub); return { plan: pi.plan, planUntil: pi.until }; })()), name: ac.name || "", hasPassword: !!ac.hash, dmUnread: ((await getJson(env, dmKey(user.sub))) || {}).unreadUser || 0 }, { headers: cors });
      } catch (e) { return reply("unauthorized", 401); }
    }
    if (path === "/api/icon" && (req.method === "POST" || req.method === "DELETE")) {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      const oldId = await currentIconId(env, user.sub);
      let newId = null;
      if (req.method === "POST") {
        const buf = await req.arrayBuffer();
        const sig = new Uint8Array(buf.slice(0, 8)).join(",");
        if (buf.byteLength > 1000000 || sig !== "137,80,78,71,13,10,26,10") return reply("bad image", 400);
        newId = rand();
        await env.BUCKET.put("icons/" + newId, buf, { httpMetadata: { contentType: "image/png" } });
        await env.BUCKET.put("iconmeta/" + user.sub, JSON.stringify({ id: newId }));
      } else {
        await env.BUCKET.delete("iconmeta/" + user.sub);
      }
      if (oldId) await env.BUCKET.delete("icons/" + oldId);
      return Response.json({ icon: newId ? `${url.origin}/icon/${newId}` : null }, { headers: cors });
    }
    if (path.startsWith("/icon/") && req.method === "GET") {
      const id = path.slice(6);
      if (!/^[0-9a-f]{32}$/.test(id)) return reply("not found", 404);
      const o = await env.BUCKET.get("icons/" + id);
      if (!o) return reply("not found", 404);
      return new Response(o.body, { headers: { "Content-Type": "image/png", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } }); // 画像は変えるたびにIDが変わるので、1年キャッシュしてよい
    }
    // 診断用：設定が入っているか、R2にファイルがあるかを true/false で返す（秘密の値は返さない）
    if (path === "/api/health" && req.method === "GET") {
      const files = {};
      for (const f of Object.keys(FILES)) files[f] = env.BUCKET ? !!(await env.BUCKET.head(f)) : false;
      return Response.json({ bucket: !!env.BUCKET, uploadToken: !!env.UPLOAD_TOKEN, allowOriginCount: allowed.length, files }, { headers: cors });
    }
    // 名前の設定・変更（ほかの人と同じ名前は不可）
    if (path === "/api/account/name" && req.method === "POST") {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      const { name } = await req.json().catch(() => ({}));
      if (typeof name !== "string" || !validName(name.trim())) return reply("bad name", 400);
      const nm = name.trim(), key = nameKeyOf(nm);
      const taken = await getJson(env, "acct/name/" + encodeURIComponent(key));
      if (taken && taken.uid !== user.sub) return reply("name taken", 409);
      const ac = (await getJson(env, "acct/uid/" + user.sub)) || {};
      if (ac.nameKey && ac.nameKey !== key) await env.BUCKET.delete("acct/name/" + encodeURIComponent(ac.nameKey));
      await putJson(env, "acct/name/" + encodeURIComponent(key), { uid: user.sub });
      await putJson(env, "acct/uid/" + user.sub, { ...ac, name: nm, nameKey: key });
      return Response.json({ ok: true, name: nm }, { headers: cors });
    }
    // パスワードの設定・変更：直前（5分以内）に、今のアカウントで再ログインした人だけ
    if (path === "/api/account/password" && req.method === "POST") {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      if (!user.auth_time || Date.now() / 1000 - user.auth_time > 300) return reply("reauth required", 403);
      const { password } = await req.json().catch(() => ({}));
      if (typeof password !== "string" || password.length < 10 || password.length > 128) return reply("bad password", 400);
      const ac = (await getJson(env, "acct/uid/" + user.sub)) || {};
      if (!ac.nameKey) return reply("set name first", 400);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      await putJson(env, "acct/uid/" + user.sub, { ...ac, salt: hex(salt), iter: PBKDF2_ITER, hash: await pbkdf2(password, salt, PBKDF2_ITER) });
      return Response.json({ ok: true }, { headers: cors });
    }
    // 名前+パスワードでログイン：5回失敗すると15分ロック。名前がなくても同じ計算をして、違いを見分けられないようにする
    if (path === "/api/login/password" && req.method === "POST") {
      const { name, password } = await req.json().catch(() => ({}));
      if (typeof name !== "string" || typeof password !== "string" || !validName(name.trim())) return reply("invalid", 401);
      const key = nameKeyOf(name.trim()), lockKey = "fail/" + encodeURIComponent(key);
      const lock = (await getJson(env, lockKey)) || { n: 0, until: 0 };
      if (lock.until > Date.now() / 1000) return reply("locked", 429);
      const idx = await getJson(env, "acct/name/" + encodeURIComponent(key));
      const ac = idx ? await getJson(env, "acct/uid/" + idx.uid) : null;
      const got = await pbkdf2(password, ac && ac.salt ? fromHex(ac.salt) : new Uint8Array(16), (ac && ac.iter) || PBKDF2_ITER);
      const ok = !!(ac && ac.hash) && (await same(got, ac.hash));
      if (!ok) {
        lock.n += 1;
        if (lock.n >= 5) { lock.until = Math.floor(Date.now() / 1000) + 900; lock.n = 0; }
        await putJson(env, lockKey, lock);
        return reply("invalid", 401);
      }
      if (lock.n) await env.BUCKET.delete(lockKey);
      return Response.json({ token: await customToken(env, idx.uid) }, { headers: cors });
    }
    // ---- QRログイン（ログイン済みの端末がQRと8桁を発行 → 新しい端末でQRを読み取り、8桁を入力）----
    // QRだけでは入れない。5分で期限切れ・1回きり・8桁を5回間違えると無効
    if (path.startsWith("/api/qr/") && req.method === "POST") {
      const QR_TTL = 300, now = Math.floor(Date.now() / 1000);
      const h = async (t) => hex(await crypto.subtle.digest("SHA-256", enc.encode(String(t))));
      const b = await req.json().catch(() => ({}));
      if (path === "/api/qr/create") {
        let user;
        try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
        const last = await getJson(env, "qrlast/" + user.sub); // 前に出したQRは無効にする
        if (last && last.k) await env.BUCKET.delete(last.k);
        const code = b64url(crypto.getRandomValues(new Uint8Array(384))); // ちょうど512文字
        const digits = String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, "0");
        const qkey = "qr/" + (await h(code));
        await putJson(env, qkey, { exp: now + QR_TTL, digits, uid: user.sub, bad: 0 });
        await putJson(env, "qrlast/" + user.sub, { k: qkey });
        return Response.json({ code, digits, expiresIn: QR_TTL }, { headers: cors });
      }
      if (path === "/api/qr/redeem") {
        if (typeof b.code !== "string" || !/^[A-Za-z0-9_-]{512}$/.test(b.code)) return reply("invalid", 400);
        if (typeof b.digits !== "string") return reply("digits required", 400);
        const qkey = "qr/" + (await h(b.code));
        const r = await getJson(env, qkey);
        if (!r || r.exp < now) { if (r) await env.BUCKET.delete(qkey); return reply("expired", 410); }
        if (!(await same(b.digits.replace(/\D/g, ""), r.digits))) {
          r.bad = (r.bad || 0) + 1;
          if (r.bad >= 5) { await env.BUCKET.delete(qkey); return reply("locked", 429); }
          await putJson(env, qkey, r);
          return reply("wrong digits", 403);
        }
        await env.BUCKET.delete(qkey); // 1回しか使えない
        return Response.json({ token: await customToken(env, r.uid) }, { headers: cors });
      }
      return reply("not found", 404);
    }

    // ---- パスキー（WebAuthn）。署名はここで検証し、合えばカスタムトークンを返す ----
    if (path.startsWith("/api/pk/") && req.method === "POST") {
      if (!origin || !allowed.includes(origin)) return reply("forbidden origin", 403);
      const rpId = new URL(origin).hostname, now = Math.floor(Date.now() / 1000), pdec = new TextDecoder();
      const sha = async (d) => new Uint8Array(await crypto.subtle.digest("SHA-256", d));
      const fromB = (t) => { t = t.replace(/-/g, "+").replace(/_/g, "/"); t += "=".repeat((4 - (t.length % 4)) % 4); return Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); };
      const importPk = (spki, alg) => crypto.subtle.importKey("spki", fromB(spki), alg === -7 ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      const derToRaw = (d) => {
        if (d[0] !== 0x30) throw new Error("der");
        let i = d[1] & 0x80 ? 2 + (d[1] & 0x7f) : 2;
        const rd = () => { if (d[i] !== 2) throw new Error("der"); const l = d[i + 1]; let v = d.slice(i + 2, i + 2 + l); i += 2 + l; while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
        const r = rd(), t = rd(); const out = new Uint8Array(64); out.set(r, 0); out.set(t, 32); return out;
      };
      const b = await req.json().catch(() => ({}));
      const newChallenge = async (type, uid) => {
        const ch = b64url(crypto.getRandomValues(new Uint8Array(32)));
        await putJson(env, "pkch/" + hex(await sha(enc.encode(ch))), { type, uid, exp: now + 300, origin });
        return ch;
      };
      const parseCD = (t) => { try { return typeof t === "string" ? JSON.parse(pdec.decode(fromB(t))) : null; } catch (e) { return null; } };
      const takeChallenge = async (cd, type) => { // チャレンジは1回きり
        if (!cd || cd.type !== (type === "reg" ? "webauthn.create" : "webauthn.get") || typeof cd.challenge !== "string") return null;
        const k = "pkch/" + hex(await sha(enc.encode(cd.challenge)));
        const c = await getJson(env, k);
        if (!c) return null;
        await env.BUCKET.delete(k);
        if (c.type !== type || c.exp < now || c.origin !== origin || cd.origin !== origin) return null;
        return c;
      };
      const validId = (t) => typeof t === "string" && /^[A-Za-z0-9_-]{16,512}$/.test(t);
      const needUser = async () => { try { return await getUser(req); } catch (e) { return null; } };

      if (path === "/api/pk/auth-options") {
        return Response.json({ challenge: await newChallenge("auth", null), rpId, userVerification: "preferred", timeout: 120000 }, { headers: cors });
      }
      if (path === "/api/pk/auth-verify") {
        const c = await takeChallenge(parseCD(b.clientDataJSON), "auth");
        if (!c || !validId(b.id) || typeof b.authenticatorData !== "string" || typeof b.signature !== "string") return reply("bad request", 400);
        const ckey = "pk/cred/" + hex(await sha(enc.encode(b.id)));
        const cred = await getJson(env, ckey);
        if (!cred || cred.rpId !== rpId) return reply("unknown passkey", 401);
        try {
          const ad = fromB(b.authenticatorData), sig = fromB(b.signature), cdRaw = fromB(b.clientDataJSON);
          if (ad.length < 37) return reply("bad request", 400);
          const want = await sha(enc.encode(rpId));
          if (!want.every((v, i) => v === ad[i])) return reply("bad rp", 401);
          if (!(ad[32] & 1)) return reply("no user presence", 401);
          const counter = new DataView(ad.buffer, ad.byteOffset + 33, 4).getUint32(0);
          if ((counter || cred.counter) && counter <= cred.counter) return reply("replay", 401);
          const cdHash = await sha(cdRaw), signed = new Uint8Array(ad.length + 32);
          signed.set(ad, 0); signed.set(cdHash, ad.length);
          const key = await importPk(cred.publicKey, cred.alg);
          const ok = cred.alg === -7 ? await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(sig), signed) : await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, signed);
          if (!ok) return reply("bad signature", 401);
          cred.counter = counter;
          await putJson(env, ckey, cred);
          const list = (await getJson(env, "pk/user/" + cred.uid)) || { creds: [] };
          const me = list.creds.find((x) => x.id === cred.id);
          if (me) { me.last = now; await putJson(env, "pk/user/" + cred.uid, list); }
          return Response.json({ token: await customToken(env, cred.uid) }, { headers: cors });
        } catch (e) { return reply("bad request", 400); }
      }

      const user = await needUser();
      if (!user) return reply("unauthorized", 401);
      const lkey = "pk/user/" + user.sub;
      const list = (await getJson(env, lkey)) || { creds: [] };
      if (path === "/api/pk/list") {
        return Response.json({ passkeys: list.creds.map(({ hash, name, created, last }) => ({ hash, name, created, last })) }, { headers: cors });
      }
      if (path === "/api/pk/reg-options") {
        if (list.creds.length >= 10) return reply("too many", 400);
        return Response.json({
          challenge: await newChallenge("reg", user.sub),
          rp: { id: rpId, name: "コマンド早見表" },
          user: { id: b64url(await sha(enc.encode(user.sub))), name: user.email || user.name || user.sub.slice(0, 8), displayName: user.name || user.email || "ユーザー" },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
          authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "preferred" },
          attestation: "none", timeout: 120000,
          excludeCredentials: list.creds.map((c) => ({ type: "public-key", id: c.id })),
        }, { headers: cors });
      }
      if (path === "/api/pk/reg-verify") {
        const c = await takeChallenge(parseCD(b.clientDataJSON), "reg");
        if (!c || c.uid !== user.sub) return reply("bad challenge", 400);
        if (!validId(b.id) || typeof b.publicKey !== "string" || ![-7, -257].includes(b.alg)) return reply("bad request", 400);
        if (list.creds.length >= 10) return reply("too many", 400);
        try { await importPk(b.publicKey, b.alg); } catch (e) { return reply("bad key", 400); }
        const hash = hex(await sha(enc.encode(b.id)));
        if (await getJson(env, "pk/cred/" + hash)) return reply("exists", 409);
        await putJson(env, "pk/cred/" + hash, { uid: user.sub, id: b.id, publicKey: b.publicKey, alg: b.alg, counter: 0, rpId, created: now });
        list.creds.push({ id: b.id, hash, name: String(b.name || "パスキー").slice(0, 30), created: now, last: 0 });
        await putJson(env, lkey, list);
        return Response.json({ ok: true }, { headers: cors });
      }
      if (path === "/api/pk/delete") {
        const me = list.creds.find((x) => x.hash === b.hash);
        if (!me) return reply("not found", 404);
        list.creds = list.creds.filter((x) => x !== me);
        await putJson(env, lkey, list);
        await env.BUCKET.delete("pk/cred/" + me.hash);
        return Response.json({ ok: true }, { headers: cors });
      }
      return reply("not found", 404);
    }

    // ---- 運営DM（ログインした人だけ。自分の会話だけ読み書きできる）----
    if (path === "/api/dm" && (req.method === "GET" || req.method === "POST")) {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      const c = await loadDM(env, user.sub);
      if (req.method === "GET") {
        if (c.unreadUser || lastFrom(c, "admin") > userSeen(c)) { c.unreadUser = 0; c.userReadT = Date.now(); await saveDM(env, c); }
        return Response.json({ msgs: c.msgs.slice(-100), readT: adminSeen(c) }, { headers: cors });
      }
      const { text } = await req.json().catch(() => ({}));
      const t = typeof text === "string" ? text.trim().slice(0, 1000) : "";
      if (!t) return reply("empty", 400);
      const now = Date.now(), last = c.msgs[c.msgs.length - 1];
      if (last && last.from === "user" && now - last.t < 1500) return reply("slow down", 429);
      const ac = (await getJson(env, "acct/uid/" + user.sub)) || {};
      c.name = ac.name || user.name || c.name || "ユーザー";
      c.msgs.push({ from: "user", text: t, t: now });
      if (c.msgs.length > MAXMSG) c.msgs = c.msgs.slice(-MAXMSG);
      c.lastT = now; c.unreadAdmin = (c.unreadAdmin || 0) + 1;
      await saveDM(env, c);
      if (ctx) ctx.waitUntil(notifyAdmin(env, "新着DM：" + c.name, t.slice(0, 100)));
      return Response.json({ ok: true }, { headers: cors });
    }
    if (path === "/api/vapid" && req.method === "GET") return Response.json({ key: (await vapidKeys(env)).pub }, { headers: cors });

    // ---- 管理者：パスワード（環境変数 ADMIN_PASSWORD）が合えばトークンを渡す。5回間違えると15分ロック ----
    if (path === "/api/admin/login" && req.method === "POST") {
      if (!env.ADMIN_PASSWORD) return reply("not configured", 503);
      const lock = (await getJson(env, "fail/admin")) || { n: 0, until: 0 };
      if (lock.until > Date.now() / 1000) return reply("locked", 429);
      const { password } = await req.json().catch(() => ({}));
      if (typeof password !== "string" || !(await same(password, env.ADMIN_PASSWORD))) {
        lock.n += 1;
        if (lock.n >= 5) { lock.until = Math.floor(Date.now() / 1000) + 900; lock.n = 0; }
        await putJson(env, "fail/admin", lock);
        return reply("invalid", 401);
      }
      if (lock.n) await env.BUCKET.delete("fail/admin");
      return Response.json({ token: await adminToken(env) }, { headers: cors });
    }
    if (path.startsWith("/api/admin/")) {
      if (!(await adminOk(req, env))) return reply("unauthorized", 401);
      const sub = path.slice("/api/admin/".length);
      if (sub === "dms" && req.method === "GET") {
        const l = await env.BUCKET.list({ prefix: "dm/" }), out = [];
        for (const o of l.objects) {
          const c = await getJson(env, o.key);
          if (!c || !c.uid) continue;
          const m = c.msgs[c.msgs.length - 1];
          out.push({ uid: c.uid, name: c.name || "ユーザー", last: m ? m.text.slice(0, 60) : "", lastFrom: m ? m.from : "", lastT: c.lastT || 0, unread: c.unreadAdmin || 0, ...(await planFields(env, c.uid)) });
        }
        out.sort((a, b) => b.lastT - a.lastT);
        return Response.json({ dms: out }, { headers: cors });
      }
      if (sub === "dm" && req.method === "GET") {
        const uid = url.searchParams.get("uid");
        if (!validUid(uid)) return reply("bad uid", 400);
        const c = await loadDM(env, uid);
        if (c.unreadAdmin || lastFrom(c, "user") > adminSeen(c)) { c.unreadAdmin = 0; c.adminReadT = Date.now(); await saveDM(env, c); }
        return Response.json({ uid, name: c.name || "ユーザー", ...(await planFields(env, uid)), msgs: c.msgs.slice(-200), readT: userSeen(c) }, { headers: cors });
      }
      if (sub === "dm" && req.method === "POST") {
        const { uid, text } = await req.json().catch(() => ({}));
        const t = typeof text === "string" ? text.trim().slice(0, 2000) : "";
        if (!validUid(uid) || !t) return reply("bad request", 400);
        const c = await loadDM(env, uid);
        c.msgs.push({ from: "admin", text: t, t: Date.now() });
        if (c.msgs.length > MAXMSG) c.msgs = c.msgs.slice(-MAXMSG);
        c.lastT = Date.now(); c.unreadUser = (c.unreadUser || 0) + 1;
        await saveDM(env, c);
        if (ctx) ctx.waitUntil(notifyUser(env, uid, "運営DMに返信が来ました", t.slice(0, 100)));
        return Response.json({ ok: true }, { headers: cors });
      }
      if (sub === "plan" && req.method === "POST") {
        const { uid, plan, days } = await req.json().catch(() => ({}));
        const d = days === undefined || days === null ? 0 : Number(days);
        if (!validUid(uid) || RANK[plan] === undefined || !Number.isFinite(d) || d < 0 || d > 3650) return reply("bad request", 400);
        if (plan === "COPPER") { await env.BUCKET.delete("plans/" + uid + ".json"); await logPlan(env, uid, { action: "revoke", plan: "COPPER" }); return Response.json({ ok: true, plan, until: 0 }, { headers: cors }); }   // 剥奪
        const until = d > 0 ? Date.now() + Math.round(d * 86400000) : 0;   // 0 は無期限
        await putJson(env, "plans/" + uid + ".json", { plan, at: Date.now(), until });
        await logPlan(env, uid, { action: "grant", plan, until, days: d });
        return Response.json({ ok: true, plan, until }, { headers: cors });
      }
      if (sub === "push" && req.method === "POST") {
        const { subscription: s } = await req.json().catch(() => ({}));
        if (!s || typeof s.endpoint !== "string" || !s.endpoint.startsWith("https://") || !s.keys || !s.keys.p256dh || !s.keys.auth) return reply("bad subscription", 400);
        const list = ((await getJson(env, "push/admin.json")) || []).filter((x) => x.endpoint !== s.endpoint);
        list.push({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
        await putJson(env, "push/admin.json", list.slice(-5));
        return Response.json({ ok: true }, { headers: cors });
      }
      if (sub === "push/test" && req.method === "POST") {
        if (ctx) ctx.waitUntil(notifyAdmin(env, "テスト通知", "通知は正常に届いています"));
        return Response.json({ ok: true }, { headers: cors });
      }
      return reply("not found", 404);
    }
    // ---- Discordでログイン：Firebase標準にないので、Workerが OAuth を仲介して、Firebaseのカスタムトークンを渡す ----
    if (path === "/api/discord/start" && req.method === "GET") {
      if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT) return reply("discord is not configured", 503);
      const state = b64url(crypto.getRandomValues(new Uint8Array(24)));
      await putJson(env, "dcs/" + state, { exp: Date.now() + 600000 });
      const to = new URL("https://discord.com/oauth2/authorize");
      to.search = new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, response_type: "code", scope: "identify", redirect_uri: url.origin + "/api/discord/callback", state, prompt: "consent" }).toString();
      return Response.redirect(to.toString(), 302);
    }
    if (path === "/api/discord/callback" && req.method === "GET") {
      const site = ((env.ALLOW_ORIGIN || "").split(",")[0] || "").trim().replace(/\/$/, "");
      const fail = (m) => Response.redirect(site + "/#dcerr=" + m, 302);
      const code = url.searchParams.get("code"), state = url.searchParams.get("state");
      if (url.searchParams.get("error")) return fail("cancel");
      if (!code || !state || !/^[A-Za-z0-9_-]{20,40}$/.test(state)) return fail("bad");
      const st = await getJson(env, "dcs/" + state);
      if (!st) return fail("bad");
      await env.BUCKET.delete("dcs/" + state);   // 1回きり
      if (st.exp < Date.now()) return fail("expired");
      try {
        const tr = await fetch("https://discord.com/api/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: "authorization_code", code, redirect_uri: url.origin + "/api/discord/callback" }) });
        if (!tr.ok) return fail("token");
        const { access_token } = await tr.json();
        const ur = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: "Bearer " + access_token } });
        if (!ur.ok) return fail("user");
        const u = await ur.json();
        if (!u || !/^\d{5,25}$/.test(String(u.id))) return fail("user");
        const name = String(u.global_name || u.username || "Discord").slice(0, 20);
        const avatar = u.avatar && /^[A-Za-z0-9_]+$/.test(String(u.avatar)) ? "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png?size=128" : "";
        const lk = b64url(crypto.getRandomValues(new Uint8Array(24)));
        await putJson(env, "dcl/" + lk, { exp: Date.now() + 120000, uid: "discord_" + u.id, name, avatar });
        return Response.redirect(site + "/#dc=" + lk, 302);   // トークンそのものは、URLに載せない（短い引き換えコードだけ）
      } catch (e) { return fail("error"); }
    }
    if (path === "/api/discord/redeem" && req.method === "POST") {
      const { code } = await req.json().catch(() => ({}));
      if (typeof code !== "string" || !/^[A-Za-z0-9_-]{20,40}$/.test(code)) return reply("invalid", 400);
      const k = "dcl/" + code, r = await getJson(env, k);
      if (!r) return reply("expired", 410);
      await env.BUCKET.delete(k);   // 1回きり
      if (r.exp < Date.now()) return reply("expired", 410);
      return Response.json({ token: await customToken(env, r.uid), name: r.name, avatar: r.avatar }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }
    if (path === "/api/prefs" && (req.method === "GET" || req.method === "PUT")) {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      const key = "prefs/" + user.sub + ".json";
      if (req.method === "GET") return Response.json((await getJson(env, key)) || { org: { folders: [], map: {}, order: [], at: 0 }, use: {}, at: 0 }, { headers: { ...cors, "Cache-Control": "no-store" } });
      const raw = await req.text();
      if (raw.length > 60000) return reply("too large", 413);
      let body; try { body = JSON.parse(raw); } catch (e) { return reply("bad json", 400); }
      const clean = cleanPrefs(body); await putJson(env, key, clean);
      return Response.json(clean, { headers: { ...cors, "Cache-Control": "no-store" } });
    }
    if (path === "/api/mypage" && req.method === "GET") {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      const raw = await getJson(env, "plans/" + user.sub + ".json"), cur = await getPlanInfo(env, user.sub);
      const hist = ((await getJson(env, "planlog/" + user.sub + ".json")) || []).slice().reverse().map(({ t, action, plan, until, days }) => ({ t, action, plan, until: until || 0, days: days || 0 }));
      const expired = raw && raw.until && raw.until < Date.now() ? { plan: raw.plan, until: raw.until } : null;
      return Response.json({ plan: cur.plan, until: cur.until, expired, history: hist }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }
    if (path === "/api/recommend" && req.method === "POST") {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      if ((RANK[await getPlan(env, user.sub)] ?? 0) < RANK.DIAMOND) return reply("plan required", 403);   // DIAMOND から
      const { saved } = await req.json().catch(() => ({}));
      return Response.json({ recs: recommend(saved) }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }
    if (path === "/api/push/user" && (req.method === "POST" || req.method === "DELETE")) {
      let user;
      try { user = await getUser(req); } catch (e) { return reply("unauthorized", 401); }
      const key = "push/u/" + user.sub + ".json";
      if (req.method === "DELETE") { await env.BUCKET.delete(key); return Response.json({ ok: true }, { headers: cors }); }
      const { subscription: s } = await req.json().catch(() => ({}));
      if (!s || typeof s.endpoint !== "string" || !s.endpoint.startsWith("https://") || !s.keys || !s.keys.p256dh || !s.keys.auth) return reply("bad subscription", 400);
      const list = ((await getJson(env, key)) || []).filter((x) => x.endpoint !== s.endpoint);
      list.push({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
      await putJson(env, key, list.slice(-3));
      return Response.json({ ok: true }, { headers: cors });
    }
    if (path === "/api/commands" && req.method === "GET") {
      return new Response(JSON.stringify({ ...COMMANDS, alias: ALIAS, ed: edMap() }), { headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" } });
    }
    return reply("ok");
  },
};
