# gakukan (学漢)

English | [日本語](./README.ja.md)

A TypeScript library, CLI, and web demo that normalizes Japanese text so it only uses kanji taught up to a specified school grade or level, converting all other kanji into hiragana.
Everything runs client-side (browser or Node.js) with zero runtime dependencies.

**Live Demo:** https://tushuhei.github.io/gakukan/

**npm:** https://www.npmjs.com/package/gakukan

## Installation

```sh
npm install gakukan
```

Or run the CLI without installing:

```sh
npx gakukan -g 2 "今日は学校の図書館で本を読みました。"
# -> 今日は学校の図書かんで本を読みました。
```

## Project Structure

```text
├── src/
│   ├── index.ts              # Public browser/shared API entrypoint
│   ├── node.ts               # Node.js entrypoint (gakukan/node)
│   ├── cli.ts                # CLI entrypoint (bin: gakukan)
│   ├── types.ts              # TypeScript types (KanjiLevel, NormalizeResult, ReadingEngine, etc.)
│   ├── normalizer.ts         # KanjiNormalizer / normalize()
│   ├── kanji.ts              # Kanji detection and grade/level lookup helpers
│   ├── cli/                  # CLI argument parser, output formatter, and runner
│   ├── data/
│   │   └── kanji-tables.ts   # Kyōiku, Jōyō, and Jinmeiyō kanji tables & level metadata
│   └── mecari/
│       ├── base.ts           # Shared Mecari WASM base class
│       ├── client.ts         # Browser Mecari WASM client
│       ├── node-client.ts    # Node.js Mecari WASM client with local asset caching
│       └── types.ts          # Mecari WASM binding type declarations
├── demo/                     # Web demo site (Vite + TypeScript, deployed to GitHub Pages)
│   ├── index.html
│   ├── main.ts
│   └── style.css
├── test/                     # Vitest unit tests
└── .github/workflows/
    └── pages.yml             # Builds demo/ and deploys to GitHub Pages
```

## Levels

| `grade` | Target level | Retained kanji | Cumulative count |
|---|---|---|---|
| `1`–`6` | Elementary school grades 1–6 | Kyōiku kanji (学年別漢字配当表) up to that grade | 80 / 240 / 440 / 642 / 835 / 1,026 |
| `7` | Junior high school | All Jōyō kanji (常用漢字) | 2,136 |
| `8` | High school | Jōyō + Jinmeiyō kanji (人名用漢字) | 2,943 |

Because Japan's national curriculum does not define per-grade kanji lists for junior high or high school, level `7` retains all Jōyō kanji and level `8` adds Jinmeiyō kanji. Any other kanji (Hyōgai kanji, 表外漢字) are converted to hiragana at every level.

## CLI

```sh
# Pass text as positional arguments
npx gakukan -g 2 "今日は学校の図書館で本を読みました。"
# -> 今日は学校の図書かんで本を読みました。

# Pipe via stdin with ANSI highlighting and stats
echo "彼は凄い勢いで駆け抜けた。" | npx gakukan -g 6 --highlight --stats

# Read from a file and output full JSON result
npx gakukan -g 7 -f article.txt --json
```

If you installed the package (`npm install gakukan`) or built from source (`npm run build:lib`), the same commands work with `gakukan` / `./dist/cli.js` in place of `npx gakukan`.

Options:
- `-g, --grade <1-8>` (required): target grade/level (`1`–`6`: Elementary, `7`: Junior high, `8`: High school)
- `-f, --file <path>`: read input text from a UTF-8 file
- `--json`: write the full `NormalizeResult` JSON to stdout
- `--highlight`: highlight converted segments with ANSI styling
- `--stats`: print conversion statistics to stderr
- `-q, --quiet`: suppress download/initialization progress messages on stderr
- `--cache-dir <dir>`: override the local WASM/model cache directory (also configurable via `GAKUKAN_CACHE_DIR`)
- `--assets-url <url>`: override the Mecari asset base URL
- `-h, --help`: show usage help
- `-v, --version`: print version

On first run, the CLI downloads the Mecari WASM runtime and models (~19 MB total) into the OS cache directory (`~/.cache/gakukan`, `~/Library/Caches/gakukan`, or `%LOCALAPPDATA%\gakukan\cache`) and reuses them offline on subsequent runs.

## Development & Build

```sh
npm install

# Start the demo dev server (demo/)
npm run dev

# Typecheck and run unit tests
npm run typecheck
npm test

# Build both the library/CLI (dist/) and demo site (demo/dist/)
npm run build
# Individual builds: npm run build:lib / npm run build:demo
# Preview built demo: npm run preview
```

### GitHub Pages

`.github/workflows/pages.yml` builds `demo/` and deploys `demo/dist/` to GitHub Pages on every push to `main`.
Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** to publish the demo site.

On first conversion in the browser, the Mecari WASM (~3.9 MB), reading model (~15 MB), and alignment model (~0.6 MB) are fetched from the official demo host (`https://google.github.io/mecari/`, `CORS: *`). To self-host these assets, pass `assetsBaseUrl` to `new KanjiNormalizer({ assetsBaseUrl })` (hosting the wrapper JS/WASM and the two files under `models/`).

## Library API

### Browser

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
// result.segments -> [{ text, converted, original? }] (for highlighting)
// result.stats    -> { totalKanji, convertedKanji }

// grade: 1-6 = Elementary school, 7 = Junior high (Jōyō), 8 = High school (Jōyō + Jinmeiyō)
await normalize('彼は凄い勢いで駆け抜けた。', 6);
// -> 'かれはすごい勢いでかけぬけた。' (彼, 凄, 駆, 抜 are outside Kyōiku kanji)
await normalize('彼は凄い勢いで駆け抜けた。', 7);
// -> unchanged (all Jōyō kanji)

kanjiGrade('学'); // 1 (elementary grade, or null if outside grades 1-6)
kanjiLevel('彼'); // 7 (Jōyō), kanjiLevel('凛') -> 8 (Jinmeiyō), null for Hyōgai
```

### Node.js (`gakukan/node`)

```ts
import { createNodeNormalizer, normalize } from 'gakukan/node';

const result = await normalize('今日は学校の図書館で本を読みました。', 2);

// Or configure a custom cache directory / progress callback:
const normalizer = createNodeNormalizer({
  cacheDir: './.mecari-cache',
});
```

## How It Works

1. Tokenizes text into short-unit words (SUWs) and predicts furigana readings using `google/mecari`'s `mecari_readings` model.
2. Aligns readings to surface spans (grouping contiguous kanji within a token while separating okurigana) using `mecari_pron_aligner` (`fineGrained: false`).
3. Checks each kanji against the level tables; if any kanji in a span exceeds the target level, replaces that entire span with hiragana. This naturally handles jukujikun and compound boundaries without a hand-maintained exception list.

## Known Limitations

- Hyōgai kanji (e.g., 眩, outside both Jōyō and Jinmeiyō tables) are converted to hiragana at all levels.
- Proper nouns follow the same grade/level rules.
- Reading and tokenization accuracy depends on the Mecari model (homographs, context-dependent readings, and compound boundaries).
- Jinmeiyō variants unified to the same Unicode code point (e.g., 渚, 猪, 琢, 祐, 禎) are counted once.

## License & Data Sources

- Project: Apache-2.0 (see [LICENSE](./LICENSE))
- Mecari / models: Apache-2.0 ([google/mecari](https://github.com/google/mecari))
- Kyōiku kanji (学年別漢字配当表): MEXT Elementary School Curriculum Guidelines (2017 notification, 1,026 kanji)
- Jōyō kanji (常用漢字表): 2010 Cabinet Notification No. 2 (2,136 kanji), verified to match the 1,026 Kyōiku kanji grades
- Jinmeiyō kanji (人名用漢字): Family Register Act Enforcement Regulations Appendix Table 3 (864 glyphs; 807 non-Jōyō characters added for level 8)
