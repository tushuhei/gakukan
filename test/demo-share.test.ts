import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GRADE,
  MAX_SHARE_TEXT_LENGTH,
  buildGradeOnlyUrl,
  buildShareMessage,
  buildShareUrl,
  buildXShareIntentUrl,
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
    const built = buildShareUrl(BASE_URL, 3, sample);
    expect(built.includedText).toBe(true);
    expect(built.truncated).toBe(false);

    const parsed = parseShareParams(new URL(built.url).search);
    expect(parsed).toEqual({ grade: 3, text: sample });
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

describe('buildShareUrl', () => {
  it('returns grade-only URL when text is omitted or empty', () => {
    const omitted = buildShareUrl(BASE_URL, 4);
    expect(omitted).toEqual({
      url: `${BASE_URL}?grade=4`,
      includedText: false,
      truncated: false,
    });

    const empty = buildShareUrl(BASE_URL, 4, '');
    expect(empty).toEqual({
      url: `${BASE_URL}?grade=4`,
      includedText: false,
      truncated: false,
    });
  });

  it('includes text up to MAX_SHARE_TEXT_LENGTH code points', () => {
    const exactLimit = 'あ'.repeat(MAX_SHARE_TEXT_LENGTH);
    const res = buildShareUrl(BASE_URL, 1, exactLimit);
    expect(res.includedText).toBe(true);
    expect(res.truncated).toBe(false);
    expect(new URL(res.url).searchParams.get('text')).toBe(exactLimit);
  });

  it('falls back to grade-only URL and sets truncated when text exceeds cap', () => {
    const overLimit = '漢'.repeat(MAX_SHARE_TEXT_LENGTH + 1);
    const res = buildShareUrl(BASE_URL, 6, overLimit);
    expect(res.includedText).toBe(false);
    expect(res.truncated).toBe(true);
    expect(res.url).toBe(`${BASE_URL}?grade=6`);
  });

  it('counts surrogate pairs as single characters when checking the length cap', () => {
    const emojis = '😀'.repeat(MAX_SHARE_TEXT_LENGTH);
    expect(emojis.length).toBe(MAX_SHARE_TEXT_LENGTH * 2);
    const res = buildShareUrl(BASE_URL, 2, emojis);
    expect(res.includedText).toBe(true);
    expect(res.truncated).toBe(false);
  });
});

describe('buildXShareIntentUrl', () => {
  it('builds a valid X intent URL with Japanese copy, share URL, and single hashtag', () => {
    const shareUrl = `${BASE_URL}?grade=2`;
    const intent = new URL(buildXShareIntentUrl(shareUrl, 2));
    expect(intent.origin + intent.pathname).toBe('https://x.com/intent/tweet');
    expect(intent.searchParams.get('text')).toBe(buildShareMessage(2));
    expect(intent.searchParams.get('text')).toContain('2年生向け');
    expect(intent.searchParams.get('url')).toBe(shareUrl);
    expect(intent.searchParams.get('hashtags')).toBe('学漢');
  });

  it('formats junior high and high school labels naturally', () => {
    expect(buildShareMessage(7)).toContain('中学生向け');
    expect(buildShareMessage(8)).toContain('高校生向け');
  });
});
