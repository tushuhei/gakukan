/** 小学校の配当学年 (1–6年) */
export type ElementaryGrade = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * 漢字レベル
 * - 1–6: 小学校「学年別漢字配当表」
 * - 7: 中学生 (常用漢字 2,136字)
 * - 8: 高校生 (常用漢字 + 人名用漢字 2,943字)
 */
export type KanjiLevel = ElementaryGrade | 7 | 8;

/** 各レベルの表示用メタデータ */
export interface LevelInfo {
  readonly grade: KanjiLevel;
  readonly label: string;
  readonly count: number;
}

/** 初期化・ダウンロードの進捗通知コールバック */
export type ProgressCallback = (label: string, fraction: number | null) => void;

/** アライナーが返す表層と読みの対応スパン */
export interface AlignedSpan {
  readonly text: string;
  readonly pronunciation: string;
  readonly isTrivial: boolean;
}

/** 読み推定エンジンから渡される1トークン分の解析結果 */
export interface AnalyzedToken {
  readonly surface: string;
  readonly leadingWhitespace: string;
  readonly pronunciation: string;
  /** 漢字1文字ごとの読みにアラインする。アライン不可なら null */
  align(): AlignedSpan[] | null;
}

/** 解析結果をトークン単位で受け取るビジター */
export interface AnalysisVisitor {
  onToken(token: AnalyzedToken): void;
  onTrailingWhitespace?(whitespace: string): void;
}

/** 読み推定・アライメントを行うエンジンの抽象インターフェース */
export interface ReadingEngine {
  init(): Promise<void>;
  analyze(text: string, visitor: AnalysisVisitor): void;
}

/** KanjiNormalizer の初期化オプション */
export interface NormalizerOptions {
  /**
   * mecari_wasm_wrapper.js / .wasm / models/ を置いたベースURL。
   * 既定は公式デモ (https://google.github.io/mecari/, CORS: *)。
   */
  assetsBaseUrl?: string;
  /** モデル読み込み等の進捗コールバック */
  onProgress?: ProgressCallback;
  /** テストやカスタム実装向けに読み推定エンジンを差し替えるオプション */
  engine?: ReadingEngine;
}

/** 変換結果の1セグメント (ハイライト表示用) */
export interface NormalizeSegment {
  text: string;
  converted: boolean;
  original?: string;
}

/** 変換統計 */
export interface NormalizeStats {
  totalKanji: number;
  convertedKanji: number;
}

/** normalize() の返り値 */
export interface NormalizeResult {
  text: string;
  segments: NormalizeSegment[];
  stats: NormalizeStats;
}
