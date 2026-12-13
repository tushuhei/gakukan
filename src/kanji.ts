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

// CJK Unified Ideographs (BMP + Compatibility + Extensions A-I + Compatibility Supplement).
// Symbols such as 々 (U+3005) and 〇 (U+3007) are not treated as kanji.
const KANJI_REGEX =
  /[\u{3400}-\u{4DBF}\u{4E00}-\u{9FFF}\u{F900}-\u{FAFF}\u{20000}-\u{2EBEF}\u{2F800}-\u{2FA1F}\u{30000}-\u{323AF}]/u;

/** Elementary school grade (1-6) for a kanji, or null if outside grades 1-6 / non-kanji */
export function kanjiGrade(ch: string): ElementaryGrade | null {
  const level = levelOfMap.get(ch);
  return level !== undefined && level <= 6 ? (level as ElementaryGrade) : null;
}

/**
 * Minimum level at which a kanji is retained (1-6: elementary grade,
 * 7: junior high / Joyo, 8: high school / Jinmeiyo). Returns null for Hyogai or non-kanji.
 */
export function kanjiLevel(ch: string): KanjiLevel | null {
  return levelOfMap.get(ch) ?? null;
}

/** Returns true if the character is a CJK kanji */
export function isKanji(ch: string): boolean {
  return KANJI_REGEX.test(ch);
}

/** Returns true if the kanji exceeds the target level (including Hyogai kanji) */
export function isKanjiAboveLevel(ch: string, level: KanjiLevel): boolean {
  return (kanjiLevel(ch) ?? 9) > level;
}

/** Returns true if the value is a valid kanji level integer (1-8) */
export function isValidKanjiLevel(value: number): value is KanjiLevel {
  return Number.isInteger(value) && value >= 1 && value <= 8;
}
