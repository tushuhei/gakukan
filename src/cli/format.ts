import type { KanjiLevel, NormalizeResult } from '../types.js';

const ANSI_HIGHLIGHT_START = '\x1b[1;4;33m';
const ANSI_RESET = '\x1b[0m';

const LEVEL_LABELS_EN: Readonly<Record<KanjiLevel, string>> = {
  1: 'Grade 1',
  2: 'Grade 2',
  3: 'Grade 3',
  4: 'Grade 4',
  5: 'Grade 5',
  6: 'Grade 6',
  7: 'Junior high (Joyo)',
  8: 'High school (Joyo + Jinmei)',
};

export interface FormatOutputOptions {
  json: boolean;
  highlight: boolean;
}

export function formatOutput(
  result: NormalizeResult,
  opts: FormatOutputOptions,
): string {
  if (opts.json) {
    return JSON.stringify(result, null, 2);
  }
  if (opts.highlight) {
    return result.segments
      .map((seg) =>
        seg.converted
          ? `${ANSI_HIGHLIGHT_START}${seg.text}${ANSI_RESET}`
          : seg.text,
      )
      .join('');
  }
  return result.text;
}

export function formatStats(result: NormalizeResult, grade: KanjiLevel): string {
  const label = LEVEL_LABELS_EN[grade];
  return `${label} / converted ${result.stats.convertedKanji} / ${result.stats.totalKanji} kanji`;
}

export const HELP_TEXT = `gakukan — Kanji grade/level normalizer for Japanese text

Usage:
  gakukan -g <1-8> [options] [text...]
  gakukan -g <1-8> [options] -f <path>
  echo "文章" | gakukan -g <1-8> [options]

Levels (-g, --grade):
  1–6  Elementary school grades 1–6 (Kyoiku kanji: 80 / 240 / 440 / 642 / 835 / 1,026)
  7    Junior high school (all 2,136 Joyo kanji)
  8    High school (2,943 Joyo + Jinmeiyo kanji)

Options:
  -g, --grade <1-8>      Target school grade/level (required)
  -f, --file <path>      Read input text from a UTF-8 file
      --json             Write full NormalizeResult JSON to stdout
      --highlight        Highlight converted segments with ANSI colors
      --stats            Print conversion statistics to stderr
  -q, --quiet            Suppress download/init progress messages on stderr
      --cache-dir <dir>  WASM/model cache directory (env: GAKUKAN_CACHE_DIR)
      --assets-url <url> Override the Mecari assets base URL
  -h, --help             Show this help message
  -v, --version          Show version number

Examples:
  gakukan -g 2 "今日は学校の図書館で本を読みました。"
  echo "彼は凄い勢いで駆け抜けた。" | gakukan -g 6 --highlight --stats
  gakukan -g 7 -f article.txt --json
`;
