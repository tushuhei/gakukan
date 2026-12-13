# gakukan（学漢）

[English](./README.md) | 日本語

指定した学年・学校段階までに習った漢字だけの文章へ正規化し、それ以外の漢字をひらがなに変換する TypeScript ライブラリ / CLI / Web デモサイトです。
ランタイム依存ゼロで、ブラウザおよび Node.js のクライアントサイドのみで動作します。

**デモサイト:** https://tushuhei.github.io/gakukan/

**npm:** https://www.npmjs.com/package/gakukan

## インストール

```sh
npm install gakukan
```

インストールせずに CLI を実行することもできます。

```sh
npx gakukan -g 2 "今日は学校の図書館で本を読みました。"
# -> 今日は学校の図書かんで本を読みました。
```

## 構成

```text
├── src/
│   ├── index.ts              # ブラウザ・共通 パブリック API エントリポイント
│   ├── node.ts               # Node.js 向けエントリポイント (gakukan/node)
│   ├── cli.ts                # CLI エントリポイント (bin: gakukan)
│   ├── types.ts              # TypeScript 型定義 (KanjiLevel, NormalizeResult, ReadingEngine 等)
│   ├── normalizer.ts         # KanjiNormalizer / normalize()
│   ├── kanji.ts              # 漢字判定・配当学年/レベル参照ヘルパー
│   ├── cli/                  # CLI 引数パーサー・フォーマッター・実行ランナー
│   ├── data/
│   │   ├── kanji-tables.ts   # 教育漢字・常用漢字・人名用漢字テーブルとレベル定義
│   │   └── jukujikun.ts      # 熟字訓例外リスト
│   └── mecari/
│       ├── base.ts           # Mecari WASM 共通基底クラス
│       ├── client.ts         # ブラウザ向け Mecari WASM クライアント
│       ├── node-client.ts    # ローカルキャッシュ付き Node.js 向け Mecari WASM クライアント
│       └── types.ts          # Mecari WASM バインディング型定義
├── demo/                     # Web デモサイト (Vite + TypeScript, GitHub Pages 公開対象)
│   ├── index.html
│   ├── main.ts
│   └── style.css
├── test/                     # Vitest ユニットテスト
└── .github/workflows/
    └── pages.yml             # demo/ をビルドして GitHub Pages へデプロイ
```

## レベル

| `grade` | 対象 | 残る漢字 | 累計 |
|---|---|---|---|
| `1`–`6` | 小学校1–6年 | 学年別漢字配当表（その学年まで） | 80 / 240 / 440 / 642 / 835 / 1,026字 |
| `7` | 中学生 | 常用漢字 全部 | 2,136字 |
| `8` | 高校生 | 常用漢字 + 人名用漢字 | 2,943字 |

中学校・高等学校には学年別の漢字配当が無いため、レベル `7` は常用漢字をすべて残し、レベル `8` はさらに人名用漢字を追加で残す定義としています。それ以外の漢字（表外漢字）はどのレベルでもひらがなに変換されます。

## CLI

```sh
# 位置引数でテキストを指定
npx gakukan -g 2 "今日は学校の図書館で本を読みました。"
# -> 今日は学校の図書かんで本を読みました。

# 標準入力（パイプ）＋ ANSI ハイライト ＋ 統計表示
echo "彼は凄い勢いで駆け抜けた。" | npx gakukan -g 6 --highlight --stats

# ファイル入力 ＋ JSON 出力
npx gakukan -g 7 -f article.txt --json
```

パッケージをインストールした場合（`npm install gakukan`）やソースからビルドした場合（`npm run build:lib`）は、`npx gakukan` の代わりに `gakukan` / `./dist/cli.js` でも同じコマンドが使えます。

オプション:
- `-g, --grade <1-8>`（必須）: 対象レベル（`1`–`6`: 小学校, `7`: 中学生, `8`: 高校生）
- `-f, --file <path>`: UTF-8 ファイルから入力テキストを読み込む
- `--json`: `NormalizeResult` 全体を JSON 形式で stdout へ出力
- `--highlight`: 変換された箇所を ANSI カラーで強調表示
- `--stats`: 変換統計を stderr へ表示
- `-q, --quiet`: ダウンロード・初期化の進捗表示（stderr）を抑止
- `--cache-dir <dir>`: WASM / モデルのキャッシュディレクトリを上書き（環境変数 `GAKUKAN_CACHE_DIR` でも指定可能）
- `--assets-url <url>`: Mecari アセットの配信元 URL を上書き
- `-h, --help`: ヘルプを表示
- `-v, --version`: バージョンを表示

初回実行時に Mecari WASM ランタイムとモデル（合計約 19 MB）を OS のキャッシュディレクトリ（`~/.cache/gakukan`、`~/Library/Caches/gakukan`、または `%LOCALAPPDATA%\gakukan\cache`）に自動保存し、2回目以降はオフラインで再利用します。

## 開発・ビルド

```sh
npm install

# デモサイトの開発サーバーを起動 (demo/)
npm run dev

# 型チェックとユニットテスト
npm run typecheck
npm test

# ライブラリ・CLI (dist/) とデモサイト (demo/dist/) をビルド
npm run build
# 個別ビルド: npm run build:lib / npm run build:demo
# ビルド済みデモのプレビュー: npm run preview
```

### GitHub Pages

`.github/workflows/pages.yml` が `main` への push ごとに `demo/` をビルドし、`demo/dist/` を GitHub Pages へデプロイします。
リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定するとデモサイトが公開されます。

ブラウザでの初回変換時に、Mecari WASM（約 3.9 MB）・読みモデル（約 15 MB）・アライナー（約 0.6 MB）を公式デモ（`https://google.github.io/mecari/`, `CORS: *`）から取得します。自前ホスティングする場合は `new KanjiNormalizer({ assetsBaseUrl })` を指定してください（wrapper JS/WASM と `models/` 配下の2ファイルを配置）。

## ライブラリ API

### ブラウザ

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
// result.segments -> [{ text, converted, original? }] (ハイライト用)
// result.stats    -> { totalKanji, convertedKanji }

// grade: 1-6=小学校の学年, 7=中学生 (常用漢字全部), 8=高校生 (常用+人名用)
await normalize('彼は凄い勢いで駆け抜けた。', 6);
// -> 'かれはすごい勢いでかけぬけた。' (彼・凄・駆・抜は小学校配当外)
await normalize('彼は凄い勢いで駆け抜けた。', 7);
// -> そのまま (全部常用漢字)

kanjiGrade('学'); // 1 (配当学年。配当外は null)
kanjiLevel('彼'); // 7 (常用漢字), kanjiLevel('凛') -> 8 (人名用), 表外は null
```

### Node.js (`gakukan/node`)

```ts
import { createNodeNormalizer, normalize } from 'gakukan/node';

const result = await normalize('今日は学校の図書館で本を読みました。', 2);

// キャッシュ先や進捗コールバックを指定する場合:
const normalizer = createNodeNormalizer({
  cacheDir: './.mecari-cache',
});
```

## 仕組み

1. `google/mecari` の `mecari_readings` モデルでふりがな読みを推定する。
2. `mecari_pron_aligner` で漢字1文字ごとの読みにアラインする。
3. 各漢字をレベル表と照合し、対象レベル外の漢字だけをひらがなに置換する。
4. 熟字訓例外リストに含まれる語（今日・明日・大人など）は、対象外の漢字が含まれる場合に語全体をかな化する。

## 既知の制限

- 表外漢字（眩など、常用漢字・人名用漢字のどちらにも無い文字）はすべてのレベルでひらがなになる。
- 固有名詞も同じ規則で変換される。
- 熟字訓リストにない語は漢字単位の読み分割になる場合がある。
- 読み推定の精度は Mecari モデルに依存する（同音異義語や文脈依存の読みなど）。
- 人名用漢字のうち、字体の違いが Unicode で同一コードポイントに統合されるもの（渚・猪・琢・祐・禎など）は1字として数えている。

## ライセンス・出典

- 本体: Apache-2.0（[LICENSE](./LICENSE) 参照）
- Mecari / モデル: Apache-2.0（[google/mecari](https://github.com/google/mecari)）
- 学年別漢字配当表: 文部科学省「小学校学習指導要領」別表（平成29年告示, 1,026字）
- 常用漢字表: 平成22年内閣告示第2号（2,136字）。配当学年が配当表 1,026字と一致することを確認済み
- 人名用漢字: 戸籍法施行規則別表第三（864字体。常用漢字と重ならない 807字をレベル 8 用に追加）
