import { isValidKanjiLevel, type KanjiLevel } from '../src/index.js';

export const DEFAULT_GRADE: KanjiLevel = 2;
export const GRADE_STORAGE_KEY = 'gakukan:grade';

export interface ParsedShareParams {
  readonly grade: KanjiLevel;
  readonly text: string | null;
}

/**
 * Parse a grade value against the strict allowlist of valid levels (1-8).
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
 * Precedence for grade: valid `?grade=` URL param -> valid stored preference -> fallbackGrade (2).
 */
export function parseShareParams(
  search: string,
  fallbackGrade: KanjiLevel = DEFAULT_GRADE,
  storedGrade: string | null = null,
): ParsedShareParams {
  const params = new URLSearchParams(search);
  const grade =
    parseGradeParam(params.get('grade')) ??
    parseGradeParam(storedGrade) ??
    fallbackGrade;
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
