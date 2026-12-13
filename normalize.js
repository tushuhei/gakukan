// gakukan（学漢）— 学年・学校段階別 漢字ノーマライゼーション (demo core)
// 読み推定: google/mecari (Apache-2.0) WASM + mecari_readings モデル + pron aligner
// レベル: 1-6=小学校「学年別漢字配当表」(平成29年告示, 累計1,026字)
//         7=中学生 (常用漢字2,136字全部) / 8=高校生 (常用漢字+人名用漢字)

export const GRADE_KANJI = {
  1: '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六',
  2: '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話',
  3: '悪安暗医委意育員院飲運泳駅央横屋温化荷界開階寒感漢館岸起期客究急級宮球去橋業曲局銀区苦具君係軽血決研県庫湖向幸港号根祭皿仕死使始指歯詩次事持式実写者主守取酒受州拾終習集住重宿所暑助昭消商章勝乗植申身神真深進世整昔全相送想息速族他打対待代第題炭短談着注柱丁帳調追定庭笛鉄転都度投豆島湯登等動童農波配倍箱畑発反坂板皮悲美鼻筆氷表秒病品負部服福物平返勉放味命面問役薬由油有遊予羊洋葉陽様落流旅両緑礼列練路和',
  4: '愛案以衣位茨印英栄媛塩岡億加果貨課芽賀改械害街各覚潟完官管関観願岐希季旗器機議求泣給挙漁共協鏡競極熊訓軍郡群径景芸欠結建健験固功好香候康佐差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑唱焼照城縄臣信井成省清静席積折節説浅戦選然争倉巣束側続卒孫帯隊達単置仲沖兆低底的典伝徒努灯働特徳栃奈梨熱念敗梅博阪飯飛必票標不夫付府阜富副兵別辺変便包法望牧末満未民無約勇要養浴利陸良料量輪類令冷例連老労録',
  5: '圧囲移因永営衛易益液演応往桜可仮価河過快解格確額刊幹慣眼紀基寄規喜技義逆久旧救居許境均禁句型経潔件険検限現減故個護効厚耕航鉱構興講告混査再災妻採際在財罪殺雑酸賛士支史志枝師資飼示似識質舎謝授修述術準序招証象賞条状常情織職制性政勢精製税責績接設絶祖素総造像増則測属率損貸態団断築貯張停提程適統堂銅導得毒独任燃能破犯判版比肥非費備評貧布婦武復複仏粉編弁保墓報豊防貿暴脈務夢迷綿輸余容略留領歴',
  6: '胃異遺域宇映延沿恩我灰拡革閣割株干巻看簡危机揮貴疑吸供胸郷勤筋系敬警劇激穴券絹権憲源厳己呼誤后孝皇紅降鋼刻穀骨困砂座済裁策冊蚕至私姿視詞誌磁射捨尺若樹収宗就衆従縦縮熟純処署諸除承将傷障蒸針仁垂推寸盛聖誠舌宣専泉洗染銭善奏窓創装層操蔵臓存尊退宅担探誕段暖値宙忠著庁頂腸潮賃痛敵展討党糖届難乳認納脳派拝背肺俳班晩否批秘俵腹奮並陛閉片補暮宝訪亡忘棒枚幕密盟模訳郵優預幼欲翌乱卵覧裏律臨朗論'
};

// 中学校以降で習う常用漢字 (常用漢字表 平成22年内閣告示第2号 2,136字のうち
// 学年別漢字配当表に無い1,110字)。レベル7 (中学生) で残る漢字。
export const JOYO_EXTRA_KANJI =
  '亜哀挨曖握扱宛嵐依威為畏尉萎偉椅彙違維慰緯壱逸芋咽姻淫陰隠韻唄鬱畝浦詠影鋭疫悦越謁閲炎怨宴援煙猿鉛縁艶汚凹押旺欧殴翁奥憶臆虞乙俺卸穏佳苛架華菓渦嫁暇禍靴寡箇稼蚊牙瓦雅餓介戒怪拐悔皆塊楷潰壊懐諧劾崖涯慨蓋該概骸垣柿核殻郭較隔獲嚇穫岳顎掛括喝渇葛滑褐轄且釜鎌刈甘汗缶肝冠陥乾勘患貫喚堪換敢棺款閑勧寛歓監緩憾還環韓艦鑑含玩頑企伎忌奇祈軌既飢鬼亀幾棋棄毀畿輝騎宜偽欺儀戯擬犠菊吉喫詰却脚虐及丘朽臼糾嗅窮巨拒拠虚距御凶叫狂享況峡挟狭恐恭脅矯響驚仰暁凝巾斤菌琴僅緊錦謹襟吟駆惧愚偶遇隅串屈掘窟繰勲薫刑茎契恵啓掲渓蛍傾携継詣慶憬稽憩鶏迎鯨隙撃桁傑肩倹兼剣拳軒圏堅嫌献遣賢謙鍵繭顕懸幻玄弦舷股虎孤弧枯雇誇鼓錮顧互呉娯悟碁勾孔巧甲江坑抗攻更拘肯侯恒洪荒郊貢控梗喉慌硬絞項溝綱酵稿衡購乞拷剛傲豪克酷獄駒込頃昆恨婚痕紺魂墾懇沙唆詐鎖挫采砕宰栽彩斎債催塞歳載剤削柵索酢搾錯咲刹拶撮擦桟惨傘斬暫旨伺刺祉肢施恣脂紫嗣雌摯賜諮侍慈餌璽軸𠮟疾執湿嫉漆芝赦斜煮遮邪蛇酌釈爵寂朱狩殊珠腫趣寿呪需儒囚舟秀臭袖羞愁酬醜蹴襲汁充柔渋銃獣叔淑粛塾俊瞬旬巡盾准殉循潤遵庶緒如叙徐升召匠床抄肖尚昇沼宵症祥称渉紹訟掌晶焦硝粧詔奨詳彰憧衝償礁鐘丈冗浄剰畳壌嬢錠譲醸拭殖飾触嘱辱尻伸芯辛侵津唇娠振浸紳診寝慎審震薪刃尽迅甚陣尋腎須吹炊帥粋衰酔遂睡穂随髄枢崇据杉裾瀬是姓征斉牲凄逝婿誓請醒斥析脊隻惜戚跡籍拙窃摂仙占扇栓旋煎羨腺詮践箋潜遷薦繊鮮禅漸膳繕狙阻租措粗疎訴塑遡礎双壮荘捜挿桑掃曹曽爽喪痩葬僧遭槽踪燥霜騒藻憎贈即促捉俗賊遜汰妥唾堕惰駄耐怠胎泰堆袋逮替滞戴滝択沢卓拓託濯諾濁但脱奪棚誰丹旦胆淡嘆端綻鍛弾壇恥致遅痴稚緻畜逐蓄秩窒嫡抽衷酎鋳駐弔挑彫眺釣貼超跳徴嘲澄聴懲勅捗沈珍朕陳鎮椎墜塚漬坪爪鶴呈廷抵邸亭貞帝訂逓偵堤艇締諦泥摘滴溺迭哲徹撤添塡殿斗吐妬途渡塗賭奴怒到逃倒凍唐桃透悼盗陶塔搭棟痘筒稲踏謄藤闘騰洞胴瞳峠匿督篤凸突屯豚頓貪鈍曇丼那謎鍋軟尼弐匂虹尿妊忍寧捻粘悩濃把覇婆罵杯排廃輩培陪媒賠伯拍泊迫剝舶薄漠縛爆箸肌鉢髪伐抜罰閥氾帆汎伴畔般販斑搬煩頒範繁藩蛮盤妃彼披卑疲被扉碑罷避尾眉微膝肘匹泌姫漂苗描猫浜賓頻敏瓶扶怖附訃赴浮符普腐敷膚賦譜侮舞封伏幅覆払沸紛雰噴墳憤丙併柄塀幣弊蔽餅壁璧癖蔑偏遍哺捕舗募慕簿芳邦奉抱泡胞俸倣峰砲崩蜂飽褒縫乏忙坊妨房肪某冒剖紡傍帽貌膨謀頰朴睦僕墨撲没勃堀奔翻凡盆麻摩磨魔昧埋膜枕又抹慢漫魅岬蜜妙眠矛霧娘冥銘滅免麺茂妄盲耗猛網黙紋冶弥厄躍闇喩愉諭癒唯幽悠湧猶裕雄誘憂融与誉妖庸揚揺溶腰瘍踊窯擁謡抑沃翼拉裸羅雷頼絡酪辣濫藍欄吏痢履璃離慄柳竜粒隆硫侶虜慮了涼猟陵僚寮療瞭糧厘倫隣瑠涙累塁励戻鈴零霊隷齢麗暦劣烈裂恋廉錬呂炉賂露弄郎浪廊楼漏籠麓賄脇惑枠湾腕';

// 人名用漢字 (戸籍法施行規則別表第三, 864字体) のうち常用漢字に無い807字
// (一の表の表外漢字 + 二の表の異体字、重複・常用漢字との重なりを除く)。
// レベル8 (高校生) で追加で残る漢字。
export const JINMEI_KANJI =
  '丑丞乃之乎也云亘些亦亥亨亮仔伊伍伽佃佑伶侃侑俄俠俣俐倭俱倦倖偲傭儲允兎兜其冴凌凜凧凪凰凱函劉劫勁勒勺勿匁匡廿卜卯卿厨厩叉叡叢叶只吾吞吻哉哨啄哩喬喧喰喋嘩嘉嘗噌噂圃圭坐尭坦埴堰堺堵塙壕壬夷奄奎套娃姪姥娩嬉孟宏宋宕宥寅寓寵尖尤屑峨峻崚嵯嵩嶺巌巫已巳巴巷巽帖幌幡庄庇庚庵廟廻弘弛彗彦彪彬徠忽怜恢恰恕悌惟惚悉惇惹惺惣慧憐戊或戟托按挺挽掬捲捷捺捧掠揃摑摺撒撰撞播撫擢孜敦斐斡斧斯於旭昂昊昏昌昴晏晃晒晋晟晦晨智暉暢曙曝曳朋朔杏杖杜李杭杵杷枇柑柴柘柊柏柾柚桧栞桔桂栖桐栗梧梓梢梛梯桶梶椛梁棲椋椀楯楚楕椿楠楓椰楢楊榎樺榊榛槙槍槌樫槻樟樋橘樽橙檎檀櫂櫛櫓欣欽歎此殆毅毘毬汀汝汐汲沌沓沫洸洲洵洛浩浬淵淳渚淀淋渥渾湘湊湛溢滉溜漱漕漣澪濡瀕灘灸灼烏焰焚煌煤煉熙燕燎燦燭燿爾牒牟牡牽犀狼猪獅玖珂珈珊珀玲琢琉瑛琥琶琵琳瑚瑞瑶瑳瓜瓢甥甫畠畢疋疏皐皓眸瞥矩砦砥砧硯碓碗碩碧磐磯祇祢祐祷禄禎禽禾秦秤稀稔稟稜穣穹穿窄窪窺竣竪竺竿笈笹笙笠筈筑箕箔篇篠簞簾籾粥粟糊紘紗紐絃紬絆絢綺綜綴緋綾綸縞徽繫繡纂纏羚翔翠耀而耶耽聡肇肋肴胤胡脩腔脹膏臥舜舵芥芹芭芙芦苑茄苔苺茅茉茸茜莞荻莫莉菅菫菖萄菩萌萊菱葦葵萱葺萩董葡蓑蒔蒐蒼蒲蒙蓉蓮蔭蔣蔦蓬蔓蕎蕨蕉蕃蕪薙蕾蕗藁薩蘇蘭蝦蝶螺蟬蟹蠟衿袈袴裡裟裳襖訊訣註詢詫誼諏諄諒謂諺讃豹貰賑赳跨蹄蹟輔輯輿轟辰辻迂迄辿迪迦這逞逗逢遥遁遼邑祁郁鄭酉醇醐醍醬釉釘釧銑鋒鋸錘錐錆錫鍬鎧閃閏閤阿陀隈隼雀雁雛雫霞靖鞄鞍鞘鞠鞭頁頌頗顚颯饗馨馴馳駕駿驍魁魯鮎鯉鯛鰯鱒鱗鳩鳶鳳鴨鴻鵜鵬鷗鷲鷺鷹麒麟麿黎黛鼎亙凛堯巖晄檜槇禰禱祿穰萠遙亞惡爲榮衞圓緣薗應櫻奧橫溫價壞懷樂渴卷陷寬氣僞戲虛峽狹曉駈勳薰惠揭鷄藝擊縣儉劍險圈檢顯驗嚴廣恆黃國黑碎雜兒濕實壽收從澁獸縱緖敍將涉燒奬條狀乘淨剩疊孃讓釀眞寢愼盡粹醉穗瀨齊靜攝專戰纖禪壯爭莊搜巢曾裝瘦騷增藏臟卽帶滯瀧單團彈晝鑄廳徵聽鎭轉傳嶋燈盜稻德拜盃賣髮拔晚祕冨拂佛步峯飜每萬默埜彌藥與搖樣謠來賴覽龍凉綠淚壘禮曆歷鍊郞錄';

/** レベルごとの累計漢字数 (1-6年 / 7=中学生 / 8=高校生) */
export const LEVEL_KANJI_COUNTS = [80, 240, 440, 642, 835, 1026, 2136, 2943];

const levelOfMap = new Map();
for (const [g, chars] of Object.entries(GRADE_KANJI)) {
  for (const ch of chars) levelOfMap.set(ch, Number(g));
}
for (const ch of JOYO_EXTRA_KANJI) levelOfMap.set(ch, 7);
for (const ch of JINMEI_KANJI) levelOfMap.set(ch, 8);

/** 漢字の配当学年 (1-6)。配当外・非漢字は null */
export function kanjiGrade(ch) {
  const level = levelOfMap.get(ch);
  return level != null && level <= 6 ? level : null;
}
/**
 * 漢字が残る最小レベル (1-6=小学校配当学年, 7=中学生/常用漢字,
 * 8=高校生/人名用漢字)。表外漢字・非漢字は null
 */
export function kanjiLevel(ch) { return levelOfMap.get(ch) ?? null; }
export function isKanji(ch) { return /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(ch); }

// 熟字訓など、漢字1文字ごとに読みを割ると不自然になる語。
// トークン内に学年外の漢字があれば語全体をかなにする。
const JUKUJIKUN = new Set([
  '今日','明日','昨日','一昨日','明後日','大人','一人','二人','二十日','二十歳',
  '今朝','今年','去年','来年','毎朝','梅雨','時雨','七夕','土産','田舎','果物',
  '眼鏡','部屋','海老','相撲','寿司','歌舞伎','芝居','玄関','台所','風邪','息子',
  '娘','伯父','叔父','伯母','叔母','兄弟','姉妹','友達','若者','老人','素人','玄人',
]);

const DEFAULT_ASSETS = 'https://google.github.io/mecari/';

export class KanjiNormalizer {
  /**
   * @param {{assetsBaseUrl?: string, onProgress?: (label:string, fraction:number|null)=>void}} [opts]
   * assetsBaseUrl: mecari_wasm_wrapper.js / .wasm / models/ を置いた場所。
   * 既定は公式デモ (google.github.io/mecari, CORS: *) をホットリンク。
   */
  constructor(opts = {}) {
    this.assetsBaseUrl = opts.assetsBaseUrl ?? DEFAULT_ASSETS;
    this.onProgress = opts.onProgress ?? (() => {});
    this.wasm = null; this.engine = null; this.ready = null;
  }

  async init() {
    if (!this.ready) this.ready = this.#init();
    return this.ready;
  }

  async #init() {
    const base = this.assetsBaseUrl;
    if (typeof loadMecariWasm === 'undefined') {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = new URL('mecari_wasm_wrapper.js', base).href;
        s.onload = resolve; s.onerror = () => reject(new Error('wrapper load failed'));
        document.head.appendChild(s);
      });
    }
    this.onProgress('WASMを読み込み中', null);
    this.wasm = await loadMecariWasm({
      locateFile: (p) => new URL(p, base).href,
    });
    this.engine = new this.wasm.MecariWebDemoEngine();

    const aligner = await this.#fetchWithProgress(
      new URL('models/mecari_pron_aligner.bin', base).href, 'アライナー');
    this.#withBytes(aligner, (ptr, len) =>
      this.#check(this.engine.loadPronAlignerBytesPtr(ptr, len), 'aligner'));

    const dec = new this.wasm.StreamingXzDecompressor();
    try {
      await this.#fetchStreaming(
        new URL('models/mecari_readings.bin.xz', base).href, '読みモデル (約15MB)',
        (chunk) => this.#withBytes(chunk, (ptr, len) =>
          this.#check(dec.feedChunkPtr(ptr, len), 'decompress')));
      this.onProgress('モデルを初期化中', 1);
      this.#check(this.engine.loadModelFromDecompressor('mecari_readings', dec), 'model');
    } finally { dec.delete(); }
    this.onProgress('準備完了', 1);
  }

  #check(status, label) {
    const ok = status.ok, msg = ok ? '' : status.message;
    status.delete?.();
    if (!ok) throw new Error(`${label}: ${msg}`);
  }
  #withBytes(bytes, fn) {
    const ptr = this.wasm.AllocBuffer(bytes.byteLength);
    this.wasm.HEAPU8.set(bytes, ptr);
    try { return fn(ptr, bytes.byteLength); } finally { this.wasm.FreeBuffer(ptr); }
  }
  async #fetchStreaming(url, label, onChunk) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`${label}: HTTP ${resp.status}`);
    const total = Number(resp.headers.get('Content-Length')) || null;
    const reader = resp.body.getReader();
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      onChunk(value);
      this.onProgress(`${label}をダウンロード中`, total ? received / total : null);
    }
  }
  async #fetchWithProgress(url, label) {
    const chunks = []; let total = 0;
    await this.#fetchStreaming(url, label, (c) => { chunks.push(c); total += c.byteLength; });
    const out = new Uint8Array(total); let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.byteLength; }
    return out;
  }

  /**
   * テキストを指定レベルまでに習った漢字だけに正規化する。
   * @param {string} text
   * @param {number} grade 1-6=小学校の学年, 7=中学生 (常用漢字全部),
   *                       8=高校生 (常用漢字+人名用漢字)
   * @returns {{text: string, segments: {text:string, converted:boolean, original?:string}[],
   *            stats: {totalKanji:number, convertedKanji:number}}}
   */
  async normalize(text, grade) {
    if (!Number.isInteger(grade) || grade < 1 || grade > 8) {
      throw new RangeError(`grade must be an integer 1-8, got ${grade}`);
    }
    await this.init();
    const so = this.engine.analyze('mecari_readings', text);
    if (!so.ok) { const m = so.status.message; so.delete(); throw new Error(m); }
    const res = so.value;
    const segments = [];
    let totalKanji = 0, convertedKanji = 0;
    const push = (t, converted, original) => {
      if (!t) return;
      const last = segments[segments.length - 1];
      if (last && last.converted === converted && !converted) last.text += t;
      else segments.push({ text: t, converted, ...(original ? { original } : {}) });
    };
    try {
      const toks = res.tokens;
      try {
        for (let i = 0; i < toks.size(); i++) {
          const tok = toks.get(i);
          try {
            if (tok.leadingWhitespace) push(tok.leadingWhitespace, false);
            const pronParts = tok.pronParts;
            let pron = '';
            for (let j = 0; j < pronParts.size(); j++) pron += pronParts.get(j).pronunciation;
            pronParts.delete();
            const surface = tok.surface;
            const kanjis = [...surface].filter(isKanji);
            totalKanji += kanjis.length;
            const above = kanjis.filter((ch) => (kanjiLevel(ch) ?? 9) > grade);
            if (!kanjis.length || !above.length || !pron || pron.startsWith('sil')) {
              push(surface, false); continue;
            }
            if (JUKUJIKUN.has(surface)) {
              convertedKanji += above.length;
              push(pron, true, surface); continue;
            }
            // 漢字1文字ごとの読みアライメント
            const spans = this.#align(text, res, tok, pron);
            if (!spans) { // フォールバック: 語全体をかなに
              convertedKanji += above.length;
              push(pron, true, surface); continue;
            }
            for (const span of spans) {
              const spanKanjis = [...span.text].filter(isKanji);
              const spanAbove = spanKanjis.filter((ch) => (kanjiLevel(ch) ?? 9) > grade);
              if (spanKanjis.length && spanAbove.length === spanKanjis.length && span.pronunciation) {
                convertedKanji += spanAbove.length;
                push(span.pronunciation, true, span.text);
              } else if (spanKanjis.length && spanAbove.length) {
                // 学年内と学年外が混ざるスパン (稀) は全体をかなに
                convertedKanji += spanAbove.length;
                push(span.pronunciation, true, span.text);
              } else {
                push(span.text, false);
              }
            }
          } finally { tok.delete(); }
        }
      } finally { toks.delete(); }
      if (res.trailingWhitespace) push(res.trailingWhitespace, false);
    } finally { res.delete(); so.delete(); }
    return {
      text: segments.map((s) => s.text).join(''),
      segments,
      stats: { totalKanji, convertedKanji },
    };
  }

  #align(rawInput, res, tok, pron) {
    const soa = this.engine.alignTokenPronunciation(
      rawInput, res.normalizationEdits, tok.origByteBegin, tok.origByteEnd,
      tok.normalizedSurface, tok.normByteBegin, pron,
      { mode: this.wasm.PronCompareMode.STRICT, vowelEqChoonpu: false,
        haEqWa: false, heEqE: false, woEqO: false, fineGrained: true,
        mergeTrivialSpans: false, isSemiotic: !!tok.isSemiotic });
    try {
      if (!soa.ok) return null;
      const vec = soa.value; const spans = [];
      try {
        for (let i = 0; i < vec.size(); i++) {
          const s = vec.get(i);
          spans.push({ text: s.text, pronunciation: s.pronunciation, isTrivial: !!s.isTrivial });
        }
      } finally { vec.delete(); }
      // スパンの連結が表層と一致しない場合は使わない
      return spans.map((s) => s.text).join('') === tok.surface ? spans : null;
    } finally { soa.delete(); }
  }
}

/** 手軽な一括API: const out = await normalize(text, 3) */
let shared = null;
export async function normalize(text, grade, opts) {
  if (!shared) shared = new KanjiNormalizer(opts);
  return shared.normalize(text, grade);
}
