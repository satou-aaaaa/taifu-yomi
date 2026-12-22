// 台風よみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、気象庁の台風のページ（下の SRC）に書いてあることだけ（2026-11-17 に読んだ。要点は共有フォルダ games/taifu-research.md）。
// 扱うのは「台風の強さ・大きさの呼び方」と「台風の用語・番号・平年値」だけ。雨・風の強さの言葉（予報ことばよみ yohou-kotoba）・
// 避難の判断（防災の判断 bousai-handan）とは重ねない。
// 1問は、最大風速と強風域の半径を見て強さの呼び方を選ぶ（正解したら2段目「大きさの呼び方は？」）か、台風のしくみの問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];
  const J = "https://www.jma.go.jp/jma/kishou/know/";

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    size: ["気象庁「台風の大きさと強さ」", J + "typhoon/1-3.html"],
    toha: ["気象庁「台風とは」", J + "typhoon/1-1.html"],
    name: ["気象庁「台風の番号の付け方と命名の方法」", J + "typhoon/1-5.html"],
    yogo: ["気象庁「予報用語 台風」", J + "yougo_hp/haichi2.html"],
    kaze: ["気象庁「台風に伴う風の特性」", J + "typhoon/2-1.html"],
    heinen: ["気象庁「台風の平年値」", "https://www.data.jma.go.jp/yoho/typhoon/statistics/average/average.html"],
  };

  // 強さの呼び方（最大風速。33m/s未満は強さを言わない）
  const LEVELS = ["強さの言葉なし", "強い", "非常に強い", "猛烈な"];
  const stageOf = (w) => (w < 33 ? 0 : w < 44 ? 1 : w < 54 ? 2 : 3);
  const RANGE = ["33m/s未満", "33〜44m/s未満", "44〜54m/s未満", "54m/s以上"];

  // 2段目「大きさの呼び方は？」の3つ（小さい順。強風域の半径で決まる。500km未満は大きさを言わない）
  const GROUPS = {
    nashi: { name: "大きさの言葉なし", sub: "強風域がそれほど広くない" },
    ogata: { name: "大型（大きい）", sub: "強風域が広い" },
    chou: { name: "超大型（非常に大きい）", sub: "強風域がとても広い" },
  };
  const sizeOf = (r) => (r < 500 ? "nashi" : r < 800 ? "ogata" : "chou");
  const GRP_WHY = {
    nashi: "強風域（風速15m/s以上）の半径が500km未満のときは、大きさを言いません。",
    ogata: "強風域（風速15m/s以上）の半径が500km以上800km未満なら「大型（大きい）」です。",
    chou: "強風域（風速15m/s以上）の半径が800km以上なら「超大型（非常に大きい）」です。",
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  // 数の選び肢のまちがいを n 個選ぶ。正解より小さいまちがいの個数を、取れる範囲で等しい確率で決める（そうしないと、正解がいつも大きさの真ん中になり「真ん中を選べば当たる」）。数でない・上下が足りないときは今までどおり a の先頭から
  // 2027-01-02 より前の日の問題は、作ったときのまま（rankOn。QA の PINS が見張る）
  let rankOn = true;
  const numOf = (x) => { const m = String(x).replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?/g); return m && m.length === 1 ? parseFloat(m[0]) : NaN; };
  function pickByRank(R, ans, a, n) {
    const x = numOf(ans), v = a.map(numOf);
    if (rankOn && !isNaN(x) && a.length >= n && v.every((y) => !isNaN(y) && y !== x)) {
      const lo = a.filter((_, i) => v[i] < x), hi = a.filter((_, i) => v[i] > x);
      const min = Math.max(0, n - hi.length), max = Math.min(n, lo.length);
      if (min <= max) { const r = ri(R, min, max); return [...lo.slice(0, r), ...hi.slice(0, n - r)]; }
    }
    return a.slice(0, n);
  }
  const MEDIA = { yoho: "台風情報", yogo: "台風のことば", kazu: "台風の数", shikumi: "台風のしくみ" };

  // 強さの選び肢：やさしいは3つ、ふつうは4つ、むずかしいは4つ（4つしか無いので全部）。やさしいは答えのとなりを1つまでにする
  function distract(R, a, lv) {
    const all = LEVELS.map((_, i) => i).filter((i) => i !== a);
    if (lv === 0) { const far = all.filter((i) => Math.abs(i - a) >= 2), nb = all.filter((i) => Math.abs(i - a) === 1); return far.length >= 2 ? pickN(R, far, 2) : [...far, ...pickN(R, nb, 2 - far.length)]; }
    return pickN(R, all, 3);
  }
  const SIT = [
    (w, r) => `最大風速${w}m/s、強風域の半径${r}kmの台風。`,
    (w, r) => `台風情報：中心付近の最大風速${w}m/s、強風域の半径${r}km。`,
    (w, r) => `強風域の半径は${r}km、最大風速は${w}m/sの台風。`,
    (w, r) => `南の海にある台風。最大風速${w}m/s、強風域の半径${r}km。`,
    (w, r) => `いま発表された台風。最大風速${w}m/s、強風域${r}km。`,
    (w, r) => `北へ進む台風。強風域の半径${r}km、最大風速${w}m/s。`,
    (w, r) => `明日近づく台風。最大風速${w}m/s、強風域の半径${r}km。`,
    (w, r) => `発達中の台風。最大風速${w}m/s、強風域の半径${r}km。`,
    (w, r) => `天気図の台風。強風域${r}km、最大風速${w}m/s。`,
    (w, r) => `ゆっくり進む台風。最大風速${w}m/s、強風域の半径${r}km。`,
    (w, r) => `沖縄の南の台風。強風域の半径${r}km、最大風速${w}m/s。`,
    (w, r) => `東の海の台風。最大風速${w}m/s、強風域の半径${r}km。`,
  ];
  function lvl(w, r) {
    const a = stageOf(w);
    return (R, lv) => {
      const si = ri(R, 0, SIT.length - 1), ds = distract(R, a, lv);
      const q = SIT[si](w, r) + "　強さの呼び方は？";
      return { type: "act", media: MEDIA.yoho, q, opts: shuffle(R, [a, ...ds]).map((i) => LEVELS[i]), ans: LEVELS[a], rev: false, v: `${si}:${ds.join(".")}` };
    };
  }
  const T = (lv, w, r, look) => {
    const a = stageOf(w), g = sizeOf(r);
    return { id: `w${w}r${r}`, lv, a, ans: LEVELS[a], grp: g, col: "yoho", name: `最大風速${w}m/s：${LEVELS[a]}`, look, key: `強さは最大風速で決まり、${RANGE[a]}は「${LEVELS[a]}」です。`,
      why: a ? `最大風速${w}m/sは${RANGE[a]}なので「${LEVELS[a]}」台風です。` : `最大風速${w}m/sは33m/s未満なので、強さは言いません。`, src: ["size"], make: lvl(w, r) };
  };
  // しくみの問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方
  function fact(col, sit, ans, ws0, more = []) {
    return (R, lv) => {
      const ws = rankOn ? [...ws0, ...more] : ws0, si = ri(R, 0, sit.length - 1), ds = pickByRank(R, ans, shuffle(R, ws), lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA[col], q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => ws.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, col, src, name, look, key, why, sit, ans, ws, more) => ({ id, lv, a: -1, ans, grp: null, col, name, look, key, why, src: [src], make: fact(col, sit, ans, ws, more) });

  const KINDS = [
    // ---- やさしい ----
    T(0, 25, 300, "強さを言う風速まで届いていません。"),
    T(0, 60, 900, "いちばん上の強さです。"),
    T(0, 38, 350, "強さを言う、いちばん下の段階です。"),
    F("def17", 0, "shikumi", "toha", "台風は最大風速およそ17m/s以上", "風力8くらいの風です。", "最大風速がおよそ17m/s以上の熱帯低気圧を台風と呼びます。",
      "北西太平洋か南シナ海の熱帯低気圧のうち、最大風速がおよそ17m/s（34ノット）以上のものを台風と呼びます。",
      ["熱帯低気圧を「台風」と呼ぶのは、最大風速がどのくらいから？", "台風と呼ばれるのは、最大風速がいくつ以上のとき？", "熱帯の海の低気圧。何m/s以上で台風になる？"], "およそ17m/s以上", ["およそ5m/s以上", "およそ54m/s以上", "およそ100m/s以上", "およそ2m/s以上"], ["およそ10m/s以上", "およそ33m/s以上"]),
    F("bofu", 0, "yogo", "yogo", "暴風域は平均風速25m/s以上", "強風域より強い風の範囲です。", "暴風域は、平均風速25m/s以上の風が吹いているか、吹く可能性のある範囲です。",
      "暴風域は、台風のまわりで平均風速25m/s以上の風が吹いているか、吹く可能性のある範囲です。ふつう円で示します。",
      ["台風情報の「暴風域」。平均風速いくつ以上の範囲？", "暴風域とは、平均風速が何m/s以上の範囲？", "天気図の暴風域の円。中の風は平均で何m/s以上？"], "25m/s以上", ["5m/s以上", "100m/s以上", "1m/s以上", "70m/s以上"], ["10m/s以上", "54m/s以上"]),
    F("right", 0, "shikumi", "kaze", "進む向きの右側で風が強い", "台風の風と周りの風の向きを考えます。", "進行方向に向かって右の半円は、台風の風と周りの風が同じ向きで強くなります。",
      "台風は反時計回りに風が吹きこみます。進行方向に向かって右の半円は、台風を動かす周りの風と同じ向きになり、風が強くなります。",
      ["台風の進む向きに向かって、風が強くなりやすいのはどちら側？", "北へ進む台風。風がより強くなりやすいのは？", "台風の進行方向に向かって、風が強まりやすい半円は？"], "右の半円", ["左の半円", "中心の眼の中", "右も左も同じ", "台風の真うしろだけ"]),
    // ---- ふつう ----
    T(1, 48, 550, "54m/sには届いていません。"),
    T(1, 35, 650, "44m/sには届いていません。"),
    T(1, 20, 820, "広いですが、風は33m/sに届いていません。"),
    T(1, 58, 400, "54m/sをこえています。"),
    F("kyofu", 1, "yogo", "yogo", "強風域は平均風速15m/s以上", "暴風域のまわりの、少し弱い風の範囲です。", "強風域は、平均風速15m/s以上の風が吹いているか、吹く可能性のある範囲です。",
      "強風域は、平均風速15m/s以上の風が吹いているか、吹く可能性のある範囲です。台風の大きさはこの半径で決まります。",
      ["台風情報の「強風域」。平均風速いくつ以上の範囲？", "強風域とは、平均風速が何m/s以上の範囲？", "台風の大きさを決める強風域。中の風は平均で何m/s以上？"], "15m/s以上", ["25m/s以上", "33m/s以上", "5m/s以上", "54m/s以上", "1m/s以上"], ["3m/s以上"]),
    F("yohoen", 1, "yogo", "yogo", "予報円に中心が入るのはおよそ70%", "円の外へ出ることもあります。", "予報円は、台風の中心が入る確率がおよそ70%の範囲です。",
      "予報円は、予報の時刻に台風の中心が来ると考えられる範囲で、中心がその円に入る確率はおよそ70%です。",
      ["台風の進路予報の「予報円」。中心が円に入る確率は？", "予報円の中に台風の中心が入る確率はおよそ何%？", "進路図の点線の円（予報円）。中心がこの中に来る確率は？"], "およそ70%", ["100%", "およそ30%", "およそ10%", "およそ50%", "およそ99%"], ["およそ90%"]),
    F("num1", 1, "shikumi", "name", "第1号は1月1日以後に最初にできた台風", "日本に来たかどうかは関係ありません。", "毎年1月1日以後、最も早く発生した台風を第1号とします。",
      "毎年1月1日以後、最も早く発生した台風を第1号とし、あとは発生した順に番号を付けます。",
      ["その年の「台風第1号」はどの台風？", "台風の番号。第1号になるのは？", "台風第1号の決め方は？"], "1月1日以後に最初に発生した台風", ["日本に最初に上陸した台風", "その年でいちばん強い台風", "4月1日以後に最初に発生した台風", "日本に最初に近づいた台風", "梅雨明けのあと最初の台風"]),
    F("nettai", 1, "shikumi", "yogo", "17m/s未満は熱帯低気圧", "台風に届かない、熱帯の低気圧です。", "気象情報では、最大風速がおよそ17m/s未満のものを「熱帯低気圧」と呼びます。",
      "台風になる前や、台風が弱まったあとで、最大風速がおよそ17m/s未満のものを気象情報では「熱帯低気圧」と呼びます。",
      ["南の海の低気圧。最大風速およそ17m/s未満なら何と呼ぶ？", "台風が弱まって最大風速17m/s未満になると、何と呼ばれる？", "台風に届かない熱帯の海の低気圧の呼び名は？"], "熱帯低気圧", ["台風", "高気圧", "梅雨前線", "超大型の台風", "猛烈な台風"]),
    F("bango", 1, "shikumi", "name", "また台風になっても同じ番号", "一度弱まっても、番号は変わりません。", "熱帯低気圧に弱まったあと再び台風になったときは、同じ番号を使います。",
      "台風が一度熱帯低気圧に弱まり、再び台風になったときは、前と同じ番号を使います。",
      ["台風が熱帯低気圧に弱まり、また台風になった。番号は？", "一度弱まってから再び台風になったときの番号は？", "熱帯低気圧になったあと、もう一度台風に。番号はどうなる？"], "前と同じ番号", ["新しい番号", "番号は付かない", "次の年の番号", "前の番号に1を足す", "番号の後ろに「改」が付く"]),
    F("basho", 1, "shikumi", "toha", "台風は北西太平洋か南シナ海", "日本から見て南の海です。", "北西太平洋（赤道より北・東経180度より西）か南シナ海の熱帯低気圧が台風です。",
      "台風は、北西太平洋（赤道より北で東経180度より西）か南シナ海にある熱帯低気圧で、最大風速がおよそ17m/s以上のものです。",
      ["「台風」と呼ぶのは、どこの海にある熱帯低気圧？", "台風になる熱帯低気圧がある海は？", "気象庁が「台風」と呼ぶ熱帯低気圧の場所は？"], "北西太平洋か南シナ海", ["大西洋", "インド洋", "地中海", "北極海", "南太平洋（赤道より南）"]),
    // ---- むずかしい ----
    T(2, 33, 500, "33m/sちょうどは、33m/s「以上」に入ります。"),
    T(2, 44, 480, "44m/sちょうどは、44m/s「以上」に入ります。"),
    T(2, 54, 800, "54m/sちょうどは、54m/s「以上」に入ります。"),
    T(2, 43, 790, "44m/sに1つ足りません。"),
    T(2, 32, 520, "33m/sに1つ足りません。"),
    T(2, 53, 810, "54m/sに1つ足りません。"),
    F("joriku", 2, "yogo", "yogo", "上陸は中心が北海道・本州・四国・九州の海岸に", "「中心」がどこに来たかで決まります。", "上陸は、台風の中心が北海道・本州・四国・九州の海岸に達することです。",
      "上陸は、台風の中心が北海道・本州・四国・九州の海岸に達することです。小さい島や半島を横切るだけなら「通過」です。",
      ["台風の「上陸」とは？", "ニュースの「台風が上陸」。どうなったこと？", "気象庁の言う「上陸」の意味は？"], "中心が北海道・本州・四国・九州の海岸に達する", ["中心が300km以内に入る", "暴風域が少しでも陸地にかかる", "強風域が少しでも陸地にかかる", "中心が小さい島や半島を横切り海に出る", "台風の雨雲が陸地にかかりはじめる"]),
    F("sekkin", 2, "yogo", "yogo", "接近は中心が300km以内", "「中心」と町の距離で決まります。", "ある地点への接近は、台風の中心がその地点から300km以内に入ることです。",
      "ある地点への台風の「接近」は、台風の中心がその地点から300km以内に入ることです。",
      ["台風がある町に「接近」したと言うのは？", "気象庁の言う台風の「接近」の意味は？", "台風が「接近した」と数えるのは、中心が何km以内？"], "中心が300km以内に入る", ["中心が30km以内に入る", "中心が1000km以内に入る", "強風域が町にかかる", "中心が海岸に達する", "暴風域が町にかかる"]),
    F("tsuka", 2, "yogo", "yogo", "通過は小さい島や半島を横切る", "上陸とは別に数えます。", "通過は、台風の中心が小さい島や半島を横切って、短い時間で海上に出ることです。",
      "「通過」は、台風の中心が小さい島や小さい半島を横切って、短い時間でふたたび海上に出ることです。「上陸」とは別です。",
      ["台風の「通過」とは？", "気象庁の言う台風の「通過」の意味は？", "上陸とはちがう「通過」。どんなとき？"], "中心が小さい島や半島を横切り、短い時間で海に出る", ["中心が北海道・本州・四国・九州の海岸に達する", "中心が300km以内に入る", "暴風域が小さい島や半島にかかる", "台風が弱まって熱帯低気圧に変わる", "島の上で強風域がすっかり消える"]),
    F("names", 2, "kazu", "name", "アジア名は140個", "使い切ると最初に戻ります。", "台風のアジア名は140個あり、発生順に使って、使い切ると最初に戻ります。",
      "台風には、アジアの国・地域が出した140個の名前を順に付けます（2000年から）。使い切ると最初の名前に戻ります。",
      ["台風に付けるアジア名は、全部でいくつ？", "台風の名前のリストは何個ある？", "順に付ける台風のアジア名。いくつで一巡する？"], "140個", ["10個", "24個", "50個", "365個", "1000個"], ["500個"]),
    F("joriku3", 2, "kazu", "heinen", "上陸は1年に約3個", "1991〜2020年の30年の平均です。", "台風の上陸数の平年値は、1年に3.0個です。",
      "台風の上陸数の平年値（1991〜2020年の平均）は、1年に3.0個です。接近は11.7個、発生は25.1個です。",
      ["日本に上陸する台風は、1年に平均でいくつ？", "台風の上陸数の平年値は1年にいくつ？", "平年だと、1年に上陸する台風はいくつくらい？"], "約3個", ["約0.5個", "約12個", "約25個", "約8個", "約20個"], ["約1個", "約2個"]),
    F("hassei", 2, "kazu", "heinen", "発生は1年に約25個", "日本に来ない台風も数えます。", "台風の発生数の平年値は、1年に25.1個です。",
      "台風の発生数の平年値（1991〜2020年の平均）は、1年に25.1個です。上陸は3.0個です。",
      ["台風は1年に平均でいくつ発生する？", "台風の発生数の平年値は1年にいくつ？", "平年だと、1年に生まれる台風はいくつくらい？"], "約25個", ["約3個", "約12個", "約50個", "約100個", "約5個"], ["約60個"]),
    F("month", 2, "kazu", "heinen", "上陸がいちばん多いのは9月", "8月より少しだけ多い月です。", "月ごとの上陸数の平年値は9月が1.0個でいちばん多く、8月が0.9個です。",
      "月ごとの上陸数の平年値（1991〜2020年）は、9月が1.0個でいちばん多く、8月0.9個、7月0.6個です。",
      ["台風の上陸数の平年値が、いちばん多い月は？", "月ごとに見て、台風がいちばん上陸する月は？", "上陸数の平年値で、1年でいちばん多い月は？"], "9月", ["5月", "6月", "11月", "12月", "4月"], ["10月"]),
    F("nippon", 2, "shikumi", "name", "日本が出した名前は星座など", "コイヌ・コグマ・トケイなどです。", "日本が出した10個の名前は、星座の名前などからとっています。",
      "日本が出した名前は、コイヌ・トモ・コグマ・トケイなど10個で、星座の名前などからとっています。",
      ["台風のアジア名のうち、日本が出した名前のもとは？", "日本が出した台風の名前（コイヌ・トケイなど）は何から？", "コグマ・トカゲなど、日本が出した台風の名前の由来は？"], "星座の名前など", ["花の名前", "山の名前", "人の名前", "川の名前", "食べ物の名前"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "w25r300|2026-11-18:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = BY[kind];
    if (!k) return null;
    const dt = String(tag).match(/\d{4}-\d{2}-\d{2}/);
    rankOn = !dt || dt[0] >= "2027-01-02";
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2026-12-24 から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2026-12-24";
  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const TFY = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, LEVELS, RANGE, ORGS: LEVELS, MEDIA, stageOf, sizeOf, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = TFY; else root.TFY = TFY;
})(typeof self !== "undefined" ? self : this);
