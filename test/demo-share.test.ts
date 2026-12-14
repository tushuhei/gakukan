import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GRADE,
  buildGradeOnlyUrl,
  parseGradeParam,
  parseShareParams,
} from '../demo/share.js';

const BASE_URL = 'https://tushuhei.github.io/gakukan/';

describe('parseGradeParam', () => {
  it('accepts all valid levels 1 through 8', () => {
    for (let grade = 1; grade <= 8; grade += 1) {
      expect(parseGradeParam(String(grade))).toBe(grade);
    }
  });

  it('rejects null, empty, out-of-range, and malformed values', () => {
    expect(parseGradeParam(null)).toBeNull();
    expect(parseGradeParam('')).toBeNull();
    expect(parseGradeParam('0')).toBeNull();
    expect(parseGradeParam('9')).toBeNull();
    expect(parseGradeParam('-1')).toBeNull();
    expect(parseGradeParam('2.5')).toBeNull();
    expect(parseGradeParam('2a')).toBeNull();
    expect(parseGradeParam(' 2 ')).toBeNull();
    expect(parseGradeParam('junior')).toBeNull();
  });
});

describe('parseShareParams', () => {
  it('falls back to DEFAULT_GRADE when grade is missing or invalid', () => {
    expect(parseShareParams('')).toEqual({ grade: DEFAULT_GRADE, text: null });
    expect(parseShareParams('?grade=99')).toEqual({ grade: DEFAULT_GRADE, text: null });
    expect(parseShareParams('?grade=abc')).toEqual({ grade: DEFAULT_GRADE, text: null });
  });

  it('restores valid grade and text including newlines and special characters', () => {
    const sample = '1行目：図書館＆観察？\n2行目：100% + a=b#c';
    const url = new URL(BASE_URL);
    url.searchParams.set('grade', '3');
    url.searchParams.set('text', sample);

    expect(parseShareParams(url.search)).toEqual({ grade: 3, text: sample });
  });
});

describe('buildGradeOnlyUrl', () => {
  it('sets grade and strips any existing text parameter', () => {
    const withText = `${BASE_URL}?grade=2&text=hello&other=1#top`;
    const next = buildGradeOnlyUrl(withText, 5);
    const parsed = new URL(next);
    expect(parsed.searchParams.get('grade')).toBe('5');
    expect(parsed.searchParams.has('text')).toBe(false);
    expect(parsed.searchParams.get('other')).toBe('1');
    expect(parsed.hash).toBe('#top');
  });
});
