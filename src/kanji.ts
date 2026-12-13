import { GRADE_KANJI, JINMEI_KANJI, JOYO_EXTRA_KANJI } from './data/kanji-tables.js';
import type { ElementaryGrade, KanjiLevel } from './types.js';

const ELEMENTARY_GRADES: readonly ElementaryGrade[] = [1, 2, 3, 4, 5, 6];

const levelOfMap = new Map<string, KanjiLevel>();
for (const grade of ELEMENTARY_GRADES) {
  for (const ch of GRADE_KANJI[grade]) {
    levelOfMap.set(ch, grade);
  }
}
for (const ch of JOYO_EXTRA_KANJI) {
  levelOfMap.set(ch, 7);
}
for (const ch of JINMEI_KANJI) {
  levelOfMap.set(ch, 8);
}

// CJK統合漢字 (基本面 + 互換漢字 + 拡張A〜I + 互換漢字補助)。
// 々 (U+3005) や 〇 (U+3007) などの記号は漢字として扱わない。
const KANJI_REGEX =
  /[\u{3400}-\u{4DBF}\u{4E00}-\u{9FFF}\u{F900}-\u{FAFF}\u{20000}-\u{2EBEF}\u{2F800}-\u{2FA1F}\u{30000}-\u{323AF}]/u;

/** 漢字の配当学年 (1-6)。配当外・非漢字は null */
export function kanjiGrade(ch: string): ElementaryGrade | null {
  const level = levelOfMap.get(ch);
  return level !== undefined && level <= 6 ? (level as ElementaryGrade) : null;
}

/**
 * 漢字が残る最小レベル (1-6=小学校配当学年, 7=中学生/常用漢字,
 * 8=高校生/人名用漢字)。表外漢字・非漢字は null
 */
export function kanjiLevel(ch: string): KanjiLevel | null {
  return levelOfMap.get(ch) ?? null;
}

/** 文字が漢字 (CJK統合漢字/互換漢字) かどうかを判定する */
export function isKanji(ch: string): boolean {
  return KANJI_REGEX.test(ch);
}

/** 指定レベルを超えている漢字 (表外漢字を含む) かどうかを判定する */
export function isKanjiAboveLevel(ch: string, level: KanjiLevel): boolean {
  return (kanjiLevel(ch) ?? 9) > level;
}

/** 値が有効な漢字レベル (1-8の整数) かどうかを判定する */
export function isValidKanjiLevel(value: number): value is KanjiLevel {
  return Number.isInteger(value) && value >= 1 && value <= 8;
}
