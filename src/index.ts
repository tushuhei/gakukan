// gakukan — Grade/level-based Japanese kanji normalization
// Reading prediction: google/mecari (Apache-2.0) WASM + mecari_readings model + pron aligner

export {
  GRADE_KANJI,
  JINMEI_KANJI,
  JOYO_EXTRA_KANJI,
  LEVEL_KANJI_COUNTS,
  LEVELS,
} from './data/kanji-tables.js';
export { JUKUJIKUN } from './data/jukujikun.js';
export {
  isKanji,
  isKanjiAboveLevel,
  isValidKanjiLevel,
  kanjiGrade,
  kanjiLevel,
} from './kanji.js';
export {
  DEFAULT_ASSETS_BASE_URL,
  MecariClient,
  type MecariClientOptions,
} from './mecari/client.js';
export { KanjiNormalizer, normalize } from './normalizer.js';
export type {
  AlignedSpan,
  AnalysisVisitor,
  AnalyzedToken,
  ElementaryGrade,
  KanjiLevel,
  LevelInfo,
  NormalizeResult,
  NormalizeSegment,
  NormalizeStats,
  NormalizerOptions,
  ProgressCallback,
  ReadingEngine,
} from './types.js';
