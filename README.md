# gakukan（学漢）

小学生向けに、指定学年までに習った漢字だけの文章へ正規化するデモ。
将来のライブラリ化を見据え、コアロジックを `normalize.js` に分離。

## 実行

```sh
cd ~/workspace/kanji-normalize-demo
python3 -m http.server 8000
# http://localhost:8000 を開く
```

初回変換時に Mecari WASM (約3.9MB) + 読みモデル (約15MB) + アライナー (約0.6MB) を
公式デモ (https://google.github.io/mecari/, CORS: *) からダウンロードする。
自前ホスティングする場合は `new KanjiNormalizer({ assetsBaseUrl })` で差し替え可能
(wrapper js/wasm と `models/` 配下2ファイルを置く)。

## ライブラリAPI (normalize.js)

```js
import { normalize, KanjiNormalizer, kanjiGrade } from './normalize.js';

const result = await normalize('今日は学校の図書館で本を読みました。', 2);
// result.text     -> '今日は学校の図書かんで本を読みました。'
// result.segments -> [{text, converted, original?}] (ハイライト用)
// result.stats    -> {totalKanji, convertedKanji}
```

## 仕組み

1. google/mecari の `mecari_readings` モデルで読みを推定 (ふりがな表記)
2. `mecari_pron_aligner` で漢字1文字ごとの読みにアライン
3. 文部科学省「学年別漢字配当表」(1,026字) と照合し、学年外の漢字だけをひらがなに置換
4. 熟字訓 (今日・明日・大人など) は例外リストで語全体をかな化

## 既知の制限

- 配当外の漢字 (彼・咲など常用漢字でも小学校で習わないもの) は6年でもかなになる
- 固有名詞も同じ規則で変換される
- 熟字訓リストにない語は漢字単位の読み分割になる場合がある
- 読み推定はモデル依存 (同音異義・文脈依存の読みは Mecari の精度に準拠)

## ライセンス・出典

- Mecari / モデル: Apache-2.0 (google/mecari)
- 配当表データ: 文部科学省「小学校学習指導要領」別表 (KanjiVariants 経由で転記確認)
