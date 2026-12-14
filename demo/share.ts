import { LEVELS, isValidKanjiLevel, type KanjiLevel } from '../src/index.js';

export const DEFAULT_GRADE: KanjiLevel = 2;
export const MAX_SHARE_TEXT_LENGTH = 500;

export interface ParsedShareParams {
  readonly grade: KanjiLevel;
  readonly text: string | null;
}

export interface ShareUrlResult {
  readonly url: string;
  readonly includedText: boolean;
  readonly truncated: boolean;
}

/**
 * Parse a `?grade=` query value against the strict allowlist of valid levels (1-8).
 * Returns null for missing, non-numeric, or out-of-range values.
 */
export function parseGradeParam(raw: string | null): KanjiLevel | null {
  if (raw === null || !/^[1-8]$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return isValidKanjiLevel(parsed) ? parsed : null;
}

/**
 * Parse URL query parameters for the demo page.
 * Invalid or missing `grade` falls back to `fallbackGrade`.
 */
export function parseShareParams(
  search: string,
  fallbackGrade: KanjiLevel = DEFAULT_GRADE,
): ParsedShareParams {
  const params = new URLSearchParams(search);
  const grade = parseGradeParam(params.get('grade')) ?? fallbackGrade;
  const text = params.has('text') ? params.get('text') : null;
  return { grade, text };
}

/**
 * Build a grade-only URL for updating the browser address bar via history.replaceState.
 * Always strips `text` so user input is never persisted in browser history.
 */
export function buildGradeOnlyUrl(currentHref: string, grade: KanjiLevel): string {
  const url = new URL(currentHref);
  url.searchParams.set('grade', String(grade));
  url.searchParams.delete('text');
  return url.toString();
}

/**
 * Build an explicit share URL containing `grade` and optionally `text`
 * (when `text` is non-empty and within MAX_SHARE_TEXT_LENGTH Unicode code points).
 * If `text` exceeds the cap, returns a grade-only URL with `truncated: true`.
 */
export function buildShareUrl(
  baseHref: string,
  grade: KanjiLevel,
  text?: string,
): ShareUrlResult {
  const url = new URL(baseHref);
  url.searchParams.set('grade', String(grade));
  url.searchParams.delete('text');

  if (text && text.length > 0) {
    const charCount = Array.from(text).length;
    if (charCount <= MAX_SHARE_TEXT_LENGTH) {
      url.searchParams.set('text', text);
      return { url: url.toString(), includedText: true, truncated: false };
    }
    return { url: url.toString(), includedText: false, truncated: true };
  }

  return { url: url.toString(), includedText: false, truncated: false };
}

/** Format a natural Japanese target-level phrase for share copy. */
export function formatShareGradeLabel(grade: KanjiLevel): string {
  if (grade <= 6) {
    return `${grade}年生`;
  }
  const info = LEVELS.find((level) => level.grade === grade);
  return info ? info.label : String(grade);
}

/** Build the default Japanese share message for a given grade level. */
export function buildShareMessage(grade: KanjiLevel): string {
  const label = formatShareGradeLabel(grade);
  return `習った漢字だけの文章に変換できる『学漢（gakukan）』で${label}向けに変換してみた`;
}

/** Build an X (Twitter) Web Intent URL with prefilled Japanese copy and a single hashtag. */
export function buildXShareIntentUrl(shareUrl: string, grade: KanjiLevel): string {
  const intent = new URL('https://x.com/intent/tweet');
  intent.searchParams.set('text', buildShareMessage(grade));
  intent.searchParams.set('url', shareUrl);
  intent.searchParams.set('hashtags', '学漢');
  return intent.toString();
}
