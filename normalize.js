// kanji-normalize — 小学生向け漢字ノーマライゼーション (demo core)
// 読み推定: google/mecari (Apache-2.0) WASM + mecari_readings モデル + pron aligner
// 配当表: 文部科学省「学年別漢字配当表」(平成29年告示, 1,026字)

export const GRADE_KANJI = {
  1: '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六',
  2: '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話',
  3: '悪安暗医委意育員院飲運泳駅央横屋温化荷界開階寒感漢館岸起期客究急級宮球去橋業曲局銀区苦具君係軽血決研県庫湖向幸港号根祭皿仕死使始指歯詩次事持式実写者主守取酒受州拾終習集住重宿所暑助昭消商章勝乗植申身神真深進世整昔全相送想息速族他打対待代第題炭短談着注柱丁帳調追定庭笛鉄転都度投豆島湯登等動童農波配倍箱畑発反坂板皮悲美鼻筆氷表秒病品負部服福物平返勉放味命面問役薬由油有遊予羊洋葉陽様落流旅両緑礼列練路和',
  4: '愛案以衣位茨印英栄媛塩岡億加果貨課芽賀改械害街各覚潟完官管関観願岐希季旗器機議求泣給挙漁共協鏡競極熊訓軍郡群径景芸欠結建健験固功好香候康佐差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑唱焼照城縄臣信井成省清静席積折節説浅戦選然争倉巣束側続卒孫帯隊達単置仲沖兆低底的典伝徒努灯働特徳栃奈梨熱念敗梅博阪飯飛必票標不夫付府阜富副兵別辺変便包法望牧末満未民無約勇要養浴利陸良料量輪類令冷例連老労録',
  5: '圧囲移因永営衛易益液演応往桜可仮価河過快解格確額刊幹慣眼紀基寄規喜技義逆久旧救居許境均禁句型経潔件険検限現減故個護効厚耕航鉱構興講告混査再災妻採際在財罪殺雑酸賛士支史志枝師資飼示似識質舎謝授修述術準序招証象賞条状常情織職制性政勢精製税責績接設絶祖素総造像増則測属率損貸態団断築貯張停提程適統堂銅導得毒独任燃能破犯判版比肥非費備評貧布婦武復複仏粉編弁保墓報豊防貿暴脈務夢迷綿輸余容略留領歴',
  6: '胃異遺域宇映延沿恩我灰拡革閣割株干巻看簡危机揮貴疑吸供胸郷勤筋系敬警劇激穴券絹権憲源厳己呼誤后孝皇紅降鋼刻穀骨困砂座済裁策冊蚕至私姿視詞誌磁射捨尺若樹収宗就衆従縦縮熟純処署諸除承将傷障蒸針仁垂推寸盛聖誠舌宣専泉洗染銭善奏窓創装層操蔵臓存尊退宅担探誕段暖値宙忠著庁頂腸潮賃痛敵展討党糖届難乳認納脳派拝背肺俳班晩否批秘俵腹奮並陛閉片補暮宝訪亡忘棒枚幕密盟模訳郵優預幼欲翌乱卵覧裏律臨朗論'
};

const gradeOfMap = new Map();
for (const [g, chars] of Object.entries(GRADE_KANJI)) {
  for (const ch of chars) gradeOfMap.set(ch, Number(g));
}
/** 漢字の配当学年 (1-6)。配当外・非漢字は null */
export function kanjiGrade(ch) { return gradeOfMap.get(ch) ?? null; }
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
   * テキストを指定学年までに習った漢字だけに正規化する。
   * @param {string} text
   * @param {number} grade 1-6
   * @returns {{text: string, segments: {text:string, converted:boolean, original?:string}[],
   *            stats: {totalKanji:number, convertedKanji:number}}}
   */
  async normalize(text, grade) {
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
            const above = kanjis.filter((ch) => (kanjiGrade(ch) ?? 7) > grade);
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
              const spanAbove = spanKanjis.filter((ch) => (kanjiGrade(ch) ?? 7) > grade);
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
