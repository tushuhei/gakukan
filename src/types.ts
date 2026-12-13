/** Elementary school grade (1-6) */
export type ElementaryGrade = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Kanji level:
 * - 1-6: Elementary school Kyoiku kanji (grades 1-6)
 * - 7: Junior high school (all 2,136 Joyo kanji)
 * - 8: High school (2,943 Joyo + Jinmeiyo kanji)
 */
export type KanjiLevel = ElementaryGrade | 7 | 8;

/** Display metadata for each kanji level */
export interface LevelInfo {
  readonly grade: KanjiLevel;
  readonly label: string;
  readonly count: number;
}

/** Progress callback for initialization and asset downloads */
export type ProgressCallback = (label: string, fraction: number | null) => void;

/** Surface-to-reading span returned by the pronunciation aligner */
export interface AlignedSpan {
  readonly text: string;
  readonly pronunciation: string;
  readonly isTrivial: boolean;
}

/** Single analyzed token emitted by a reading engine */
export interface AnalyzedToken {
  readonly surface: string;
  readonly leadingWhitespace: string;
  readonly pronunciation: string;
  /** Align readings to surface spans (separating kanji runs from okurigana), or return null if alignment fails */
  align(): AlignedSpan[] | null;
}

/** Visitor receiving analyzed tokens and trailing whitespace */
export interface AnalysisVisitor {
  onToken(token: AnalyzedToken): void;
  onTrailingWhitespace?(whitespace: string): void;
}

/** Abstract interface for a reading prediction and alignment engine */
export interface ReadingEngine {
  init(): Promise<void>;
  analyze(text: string, visitor: AnalysisVisitor): void;
}

/** Options for initializing KanjiNormalizer */
export interface NormalizerOptions {
  /**
   * Base URL hosting mecari_wasm_wrapper.js, .wasm, and models/.
   * Defaults to the official demo host (https://google.github.io/mecari/, CORS: *).
   */
  assetsBaseUrl?: string;
  /** Progress callback for downloading/loading models */
  onProgress?: ProgressCallback;
  /** Custom ReadingEngine implementation (useful for Node.js or testing) */
  engine?: ReadingEngine;
}

/** Single output segment (useful for highlighting converted text) */
export interface NormalizeSegment {
  text: string;
  converted: boolean;
  original?: string;
}

/** Conversion statistics */
export interface NormalizeStats {
  totalKanji: number;
  convertedKanji: number;
}

/** Return value of normalize() */
export interface NormalizeResult {
  text: string;
  segments: NormalizeSegment[];
  stats: NormalizeStats;
}
