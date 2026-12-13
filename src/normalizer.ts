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
   * Normalizes text so it only retains kanji taught up to the specified level.
   * @param text Input Japanese text
   * @param grade 1-6: Elementary school grade, 7: Junior high (all Joyo kanji),
   *              8: High school (Joyo + Jinmeiyo kanji)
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

        // Per-kanji reading alignment
        const spans = token.align();
        if (!spans) {
          // Fallback: convert the entire token to kana
          convertedKanji += above.length;
          push(pronunciation, true, surface);
          return;
        }

        for (const span of spans) {
          const spanKanjis = [...span.text].filter(isKanji);
          const spanAbove = spanKanjis.filter((ch) => isKanjiAboveLevel(ch, grade));
          if (spanAbove.length > 0 && span.pronunciation) {
            // Convert the span to kana if all or any kanji in it exceed the target level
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

/** Convenience one-shot API: const out = await normalize(text, 3) */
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
