import { LEVELS } from '../data/kanji-tables.js';
import type { KanjiLevel, NormalizeResult } from '../types.js';

const ANSI_HIGHLIGHT_START = '\x1b[1;4;33m';
const ANSI_RESET = '\x1b[0m';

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
  const levelInfo = LEVELS.find((l) => l.grade === grade);
  const label = levelInfo ? levelInfo.label : String(grade);
  return `${label}までに習う漢字で表記 / 変換した漢字 ${result.stats.convertedKanji}字 / 全漢字 ${result.stats.totalKanji}字`;
}

export const HELP_TEXT = `gakukan（学漢）— 学年・学校段階別 漢字ノーマライザー

Usage:
  gakukan -g <1-8> [options] [text...]
  gakukan -g <1-8> [options] -f <path>
  echo "文章" | gakukan -g <1-8> [options]

Levels (-g, --grade):
  1–6  小学校1–6年 (学年別漢字配当表: 80 / 240 / 440 / 642 / 835 / 1,026字)
  7    中学生 (常用漢字 2,136字)
  8    高校生 (常用漢字 + 人名用漢字 2,943字)

Options:
  -g, --grade <1-8>     対象の学年・学校段階 (必須)
  -f, --file <path>     入力テキストファイルから読み込む
      --json            NormalizeResult 全体を JSON で stdout へ出力
      --highlight       変換した箇所を ANSI カラーで強調表示
      --stats           変換統計を stderr に表示
  -q, --quiet           ダウンロード・初期化の進捗表示 (stderr) を抑止
      --cache-dir <dir> WASM/モデルのキャッシュディレクトリ (環境変数: GAKUKAN_CACHE_DIR)
      --assets-url <url> Mecari アセットの配信元 URL を上書き
  -h, --help            このヘルプを表示
  -v, --version         バージョンを表示

Examples:
  gakukan -g 2 "今日は学校の図書館で本を読みました。"
  echo "彼は凄い勢いで駆け抜けた。" | gakukan -g 6 --highlight --stats
  gakukan -g 7 -f article.txt --json
`;
