# gakukan（学漢）

指定した学年・学校段階までに習った漢字だけの文章へ正規化する TypeScript ライブラリ & デモサイト。
変換はブラウザ内 (クライアントサイド) のみで実行される。

## 構成

```text
├── src/
│   ├── index.ts              # パブリック API エントリポイント
│   ├── types.ts              # 型定義 (KanjiLevel, NormalizeResult, ReadingEngine 等)
│   ├── normalizer.ts         # KanjiNormalizer / normalize()
│   ├── kanji.ts              # 漢字判定・配当学年/レベル参照
│   ├── data/
│   │   ├── kanji-tables.ts   # 学年別配当漢字・常用漢字・人名用漢字・レベル定義
│   │   └── jukujikun.ts      # 熟字訓例外リスト
│   └── mecari/
│       ├── client.ts         # google/mecari WASM ローダー & 解析クライアント
│       └── types.ts          # Mecari WASM バインディング型定義
├── demo/                     # デモサイト (Vite + TypeScript, GitHub Pages 公開対象)
│   ├── index.html
│   ├── main.ts
│   └── style.css
├── test/                     # Vitest ユニットテスト
└── .github/workflows/
    └── pages.yml             # demo/ をビルドして GitHub Pages へデプロイ
```

## レベル

| grade | 対象 | 残る漢字 | 累計 |
|---|---|---|---|
| 1–6 | 小学校1–6年 | 学年別漢字配当表 (その学年まで) | 80 / 240 / 440 / 642 / 835 / 1,026字 |
| 7 | 中学生 | 常用漢字 全部 | 2,136字 |
| 8 | 高校生 | 常用漢字 + 人名用漢字 | 2,943字 |

中学校・高等学校には学年別の漢字配当が無いため、中学生レベルは
「常用漢字が全部読める」、高校生レベルは「常用漢字に加えて人名用漢字まで
残す」と定義している。それ以外の漢字 (表外漢字) はどのレベルでも
ひらがなになる。

## 開発・ビルド

```sh
npm install

# デモサイトの開発サーバーを起動 (demo/)
npm run dev

# 型チェック / テスト
npm run typecheck
npm test

# ライブラリ (dist/) とデモ (demo/dist/) をビルド
npm run build
# 個別ビルド: npm run build:lib / npm run build:demo
# ビルド済みデモのプレビュー: npm run preview
```

### GitHub Pages

`.github/workflows/pages.yml` が `main` への push ごとに `demo/` をビルドし、`demo/dist/` を GitHub Pages へデプロイする。
リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に切り替えることで、デモサイトが公開される。

初回変換時に Mecari WASM (約3.9MB) + 読みモデル (約15MB) + アライナー (約0.6MB) を
公式デモ (https://google.github.io/mecari/, CORS: *) からダウンロードする。
自前ホスティングする場合は `new KanjiNormalizer({ assetsBaseUrl })` で差し替え可能
(wrapper js/wasm と `models/` 配下2ファイルを置く)。

## ライブラリ API

```ts
import {
  normalize,
  KanjiNormalizer,
  kanjiGrade,
  kanjiLevel,
  type KanjiLevel,
} from 'gakukan';

const result = await normalize('今日は学校の図書館で本を読みました。', 2);
// result.text     -> '今日は学校の図書かんで本を読みました。'
// result.segments -> [{text, converted, original?}] (ハイライト用)
// result.stats    -> {totalKanji, convertedKanji}

// grade: 1-6=小学校の学年, 7=中学生 (常用漢字全部), 8=高校生 (常用+人名用)
await normalize('彼は凄い勢いで駆け抜けた。', 6);
// -> 'かれはすごい勢いでかけぬけた。' (彼・凄・駆・抜は小学校配当外)
await normalize('彼は凄い勢いで駆け抜けた。', 7);
// -> そのまま (全部常用漢字)

kanjiGrade('学'); // 1 (配当学年。配当外は null)
kanjiLevel('彼'); // 7 (常用漢字), kanjiLevel('凛') -> 8 (人名用), 表外は null
```

## 仕組み

1. google/mecari の `mecari_readings` モデルで読みを推定 (ふりがな表記)
2. `mecari_pron_aligner` で漢字1文字ごとの読みにアライン
3. 漢字表 (下記) と照合し、レベル外の漢字だけをひらがなに置換
4. 熟字訓 (今日・明日・大人など) は例外リストで語全体をかな化

## 既知の制限

- 表外漢字 (眩など常用漢字にも人名用漢字にも無いもの) は高校生レベルでもかなになる
- 固有名詞も同じ規則で変換される
- 熟字訓リストにない語は漢字単位の読み分割になる場合がある
- 読み推定はモデル依存 (同音異義・文脈依存の読みは Mecari の精度に準拠)
- 人名用漢字のうち、字体の違いがUnicodeで同一コードポイントに統合されるもの
  (渚・猪・琢・祐・禎など) は1字として数えている

## ライセンス・出典

- 本体: Apache-2.0 (LICENSE参照)
- Mecari / モデル: Apache-2.0 (google/mecari)
- 学年別漢字配当表: 文部科学省「小学校学習指導要領」別表 (平成29年告示, 1,026字)
- 常用漢字: 常用漢字表 (平成22年内閣告示第2号, 2,136字)。
  一覧は Wikipedia「常用漢字一覧」(文化庁の表に準拠) から転記し、
  配当学年が配当表1,026字と完全一致することを確認
- 人名用漢字: 戸籍法施行規則別表第三 (864字体)。
  一覧は Wikipedia「人名用漢字一覧」(同規則に準拠) から転記し、
  常用漢字と重ならない807字を高校生レベル用に追加
