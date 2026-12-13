import { JUKUJIKUN } from './data/jukujikun.js';
import { isKanji, isKanjiAboveLevel, isValidKanjiLevel } from './kanji.js';
import { MecariClient } from './mecari/client.js';
import type {
  KanjiLevel,
  NormalizerOptions,
  NormalizeResult,
  NormalizeSegment,
  ReadingEngine,
} from './types.js';

export class KanjiNormalizer {
  readonly #engine: ReadingEngine;

  constructor(opts: NormalizerOptions = {}) {
    this.#engine =
      opts.engine ??
      new MecariClient({
        assetsBaseUrl: opts.assetsBaseUrl,
        onProgress: opts.onProgress,
      });
  }

  async init(): Promise<void> {
    return this.#engine.init();
  }

  /**
   * テキストを指定レベルまでに習った漢字だけに正規化する。
   * @param text 変換対象の日本語テキスト
   * @param grade 1-6=小学校の学年, 7=中学生 (常用漢字全部),
   *              8=高校生 (常用漢字+人名用漢字)
   */
  async normalize(text: string, grade: KanjiLevel): Promise<NormalizeResult> {
    if (!isValidKanjiLevel(grade)) {
      throw new RangeError(`grade must be an integer 1-8, got ${String(grade)}`);
    }

    await this.init();

    const segments: NormalizeSegment[] = [];
    let totalKanji = 0;
    let convertedKanji = 0;

    const push = (segmentText: string, converted: boolean, original?: string): void => {
      if (!segmentText) return;
      const last = segments[segments.length - 1];
      if (last && !last.converted && !converted) {
        last.text += segmentText;
      } else {
        segments.push(
          original !== undefined
            ? { text: segmentText, converted, original }
            : { text: segmentText, converted },
        );
      }
    };

    this.#engine.analyze(text, {
      onToken(token) {
        if (token.leadingWhitespace) {
          push(token.leadingWhitespace, false);
        }

        const { surface, pronunciation } = token;
        const kanjis = [...surface].filter(isKanji);
        totalKanji += kanjis.length;
        const above = kanjis.filter((ch) => isKanjiAboveLevel(ch, grade));

        if (!kanjis.length || !above.length || !pronunciation || pronunciation.startsWith('sil')) {
          push(surface, false);
          return;
        }

        if (JUKUJIKUN.has(surface)) {
          convertedKanji += above.length;
          push(pronunciation, true, surface);
          return;
        }

        // 漢字1文字ごとの読みアライメント
        const spans = token.align();
        if (!spans) {
          // フォールバック: 語全体をかなに
          convertedKanji += above.length;
          push(pronunciation, true, surface);
          return;
        }

        for (const span of spans) {
          const spanKanjis = [...span.text].filter(isKanji);
          const spanAbove = spanKanjis.filter((ch) => isKanjiAboveLevel(ch, grade));
          if (spanAbove.length > 0 && span.pronunciation) {
            // すべてレベル外、またはレベル内とレベル外が混ざるスパン (稀) は全体をかなに
            convertedKanji += spanAbove.length;
            push(span.pronunciation, true, span.text);
          } else {
            push(span.text, false);
          }
        }
      },
      onTrailingWhitespace(whitespace) {
        push(whitespace, false);
      },
    });

    return {
      text: segments.map((s) => s.text).join(''),
      segments,
      stats: { totalKanji, convertedKanji },
    };
  }
}

/** 手軽な一括API: const out = await normalize(text, 3) */
let sharedNormalizer: KanjiNormalizer | null = null;

export async function normalize(
  text: string,
  grade: KanjiLevel,
  opts?: NormalizerOptions,
): Promise<NormalizeResult> {
  if (!sharedNormalizer) {
    sharedNormalizer = new KanjiNormalizer(opts);
  }
  return sharedNormalizer.normalize(text, grade);
}
