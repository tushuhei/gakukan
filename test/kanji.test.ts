import { describe, expect, it } from 'vitest';
import {
  GRADE_KANJI,
  JINMEI_KANJI,
  JOYO_EXTRA_KANJI,
  LEVELS,
  LEVEL_KANJI_COUNTS,
  isKanji,
  isKanjiAboveLevel,
  isValidKanjiLevel,
  kanjiGrade,
  kanjiLevel,
  type ElementaryGrade,
} from '../src/index.js';

describe('kanji tables', () => {
  it('has exact expected character counts and no duplicates across all levels', () => {
    const expectedPerGrade: Record<ElementaryGrade, number> = {
      1: 80,
      2: 160,
      3: 200,
      4: 202,
      5: 193,
      6: 191,
    };

    const seen = new Set<string>();
    let cumulative = 0;

    for (const grade of [1, 2, 3, 4, 5, 6] as const) {
      const chars = [...GRADE_KANJI[grade]];
      expect(chars).toHaveLength(expectedPerGrade[grade]);
      for (const ch of chars) {
        expect(isKanji(ch)).toBe(true);
        expect(seen.has(ch)).toBe(false);
        seen.add(ch);
      }
      cumulative += chars.length;
      expect(LEVEL_KANJI_COUNTS[grade - 1]).toBe(cumulative);
      expect(LEVELS[grade - 1]?.count).toBe(cumulative);
    }

    const joyoExtra = [...JOYO_EXTRA_KANJI];
    expect(joyoExtra).toHaveLength(1110);
    for (const ch of joyoExtra) {
      expect(isKanji(ch)).toBe(true);
      expect(seen.has(ch)).toBe(false);
      seen.add(ch);
    }
    cumulative += joyoExtra.length;
    expect(cumulative).toBe(2136);
    expect(LEVEL_KANJI_COUNTS[6]).toBe(2136);
    expect(LEVELS[6]?.count).toBe(2136);

    const jinmei = [...JINMEI_KANJI];
    expect(jinmei).toHaveLength(807);
    for (const ch of jinmei) {
      expect(isKanji(ch)).toBe(true);
      expect(seen.has(ch)).toBe(false);
      seen.add(ch);
    }
    cumulative += jinmei.length;
    expect(cumulative).toBe(2943);
    expect(LEVEL_KANJI_COUNTS[7]).toBe(2943);
    expect(LEVELS[7]?.count).toBe(2943);
  });
});

describe('kanji lookup helpers', () => {
  it('classifies elementary grades with kanjiGrade', () => {
    expect(kanjiGrade('学')).toBe(1);
    expect(kanjiGrade('図')).toBe(2);
    expect(kanjiGrade('館')).toBe(3);
    expect(kanjiGrade('彼')).toBeNull();
    expect(kanjiGrade('凛')).toBeNull();
    expect(kanjiGrade('眩')).toBeNull();
    expect(kanjiGrade('あ')).toBeNull();
  });

  it('classifies levels 1-8 and hyogai kanji with kanjiLevel', () => {
    expect(kanjiLevel('学')).toBe(1);
    expect(kanjiLevel('館')).toBe(3);
    expect(kanjiLevel('彼')).toBe(7);
    expect(kanjiLevel('𠮟')).toBe(7);
    expect(kanjiLevel('凛')).toBe(8);
    expect(kanjiLevel('眩')).toBeNull();
    expect(kanjiLevel('a')).toBeNull();
  });

  it('detects kanji including Extension B while excluding non-kanji marks', () => {
    expect(isKanji('漢')).toBe(true);
    expect(isKanji('𠮟')).toBe(true);
    expect(isKanji('あ')).toBe(false);
    expect(isKanji('カ')).toBe(false);
    expect(isKanji('A')).toBe(false);
    expect(isKanji('々')).toBe(false);
    expect(isKanji('〇')).toBe(false);
    expect(isKanji('。')).toBe(false);
  });

  it('checks whether kanji exceeds a target level', () => {
    expect(isKanjiAboveLevel('図', 2)).toBe(false);
    expect(isKanjiAboveLevel('館', 2)).toBe(true);
    expect(isKanjiAboveLevel('彼', 6)).toBe(true);
    expect(isKanjiAboveLevel('彼', 7)).toBe(false);
    expect(isKanjiAboveLevel('凛', 7)).toBe(true);
    expect(isKanjiAboveLevel('凛', 8)).toBe(false);
    expect(isKanjiAboveLevel('眩', 8)).toBe(true);
  });

  it('validates grade numbers', () => {
    expect(isValidKanjiLevel(1)).toBe(true);
    expect(isValidKanjiLevel(8)).toBe(true);
    expect(isValidKanjiLevel(0)).toBe(false);
    expect(isValidKanjiLevel(9)).toBe(false);
    expect(isValidKanjiLevel(2.5)).toBe(false);
    expect(isValidKanjiLevel(Number.NaN)).toBe(false);
  });
});
