import { describe, expect, it, vi } from 'vitest';
import {
  KanjiNormalizer,
  type AlignedSpan,
  type KanjiLevel,
  type ReadingEngine,
} from '../src/index.js';

interface MockTokenSpec {
  surface: string;
  pronunciation: string;
  leadingWhitespace?: string;
  spans?: AlignedSpan[] | null;
}

function createMockEngine(
  tokens: MockTokenSpec[],
  trailingWhitespace = '',
): { engine: ReadingEngine; alignCalls: string[] } {
  const alignCalls: string[] = [];
  const engine: ReadingEngine = {
    async init() {},
    analyze(_text, visitor) {
      for (const spec of tokens) {
        visitor.onToken({
          surface: spec.surface,
          leadingWhitespace: spec.leadingWhitespace ?? '',
          pronunciation: spec.pronunciation,
          align() {
            alignCalls.push(spec.surface);
            return spec.spans ?? null;
          },
        });
      }
      if (trailingWhitespace) {
        visitor.onTrailingWhitespace?.(trailingWhitespace);
      }
    },
  };
  return { engine, alignCalls };
}

describe('KanjiNormalizer', () => {
  it('converts only out-of-grade tokens/spans while preserving in-grade compounds and okurigana', async () => {
    const { engine } = createMockEngine([
      {
        surface: '図書',
        pronunciation: 'としょ',
        spans: [{ text: '図書', pronunciation: 'としょ', isTrivial: false }],
      },
      {
        surface: '館',
        pronunciation: 'かん',
        spans: [{ text: '館', pronunciation: 'かん', isTrivial: false }],
      },
      { surface: 'で', pronunciation: 'で' },
      {
        surface: '駆け',
        pronunciation: 'かけ',
        spans: [
          { text: '駆', pronunciation: 'か', isTrivial: false },
          { text: 'け', pronunciation: 'け', isTrivial: true },
        ],
      },
      { surface: '本', pronunciation: 'ほん' },
    ]);

    const normalizer = new KanjiNormalizer({ engine });
    const result = await normalizer.normalize('図書館で駆け本', 2);

    expect(result.text).toBe('図書かんでかけ本');
    expect(result.segments).toEqual([
      { text: '図書', converted: false },
      { text: 'かん', converted: true, original: '館' },
      { text: 'で', converted: false },
      { text: 'か', converted: true, original: '駆' },
      { text: 'け本', converted: false },
    ]);
    expect(result.stats).toEqual({ totalKanji: 5, convertedKanji: 2 });
  });

  it('converts an entire grouped kanji span (including jukujikun) when any kanji exceeds level', async () => {
    const { engine, alignCalls } = createMockEngine([
      {
        surface: '今日',
        pronunciation: 'きょう',
        spans: [{ text: '今日', pronunciation: 'きょう', isTrivial: false }],
      },
      { surface: 'は', pronunciation: 'は' },
    ]);

    const normalizer = new KanjiNormalizer({ engine });

    // 今 = grade 2, 日 = grade 1 -> convert whole grouped span to kana at grade 1
    const g1 = await normalizer.normalize('今日は', 1);
    expect(g1.text).toBe('きょうは');
    expect(g1.segments).toEqual([
      { text: 'きょう', converted: true, original: '今日' },
      { text: 'は', converted: false },
    ]);
    expect(g1.stats).toEqual({ totalKanji: 2, convertedKanji: 1 });
    expect(alignCalls).toEqual(['今日']);

    // At grade 2 both kanji are learned, so leave unchanged without calling aligner
    const g2 = await normalizer.normalize('今日は', 2);
    expect(g2.text).toBe('今日は');
    expect(g2.stats).toEqual({ totalKanji: 2, convertedKanji: 0 });
    expect(alignCalls).toEqual(['今日']);
  });

  it('falls back to converting whole token when align() returns null', async () => {
    const { engine } = createMockEngine([
      { surface: '観察', pronunciation: 'かんさつ', spans: null },
    ]);

    const normalizer = new KanjiNormalizer({ engine });
    // 観 = grade 4, 察 = grade 4
    const result = await normalizer.normalize('観察', 2);
    expect(result.text).toBe('かんさつ');
    expect(result.segments).toEqual([
      { text: 'かんさつ', converted: true, original: '観察' },
    ]);
    expect(result.stats).toEqual({ totalKanji: 2, convertedKanji: 2 });
  });

  it('converts mixed-level span to kana when span mixes in-level and out-of-level kanji', async () => {
    const { engine } = createMockEngine([
      {
        surface: '学校館',
        pronunciation: 'がっこうかん',
        spans: [
          { text: '学', pronunciation: 'がっ', isTrivial: false },
          { text: '校館', pronunciation: 'こうかん', isTrivial: false },
        ],
      },
    ]);

    const normalizer = new KanjiNormalizer({ engine });
    // 学 = grade 1, 校 = grade 1, 館 = grade 3
    const result = await normalizer.normalize('学校館', 2);
    expect(result.text).toBe('学こうかん');
    expect(result.segments).toEqual([
      { text: '学', converted: false },
      { text: 'こうかん', converted: true, original: '校館' },
    ]);
    expect(result.stats).toEqual({ totalKanji: 3, convertedKanji: 1 });
  });

  it('handles junior-high (7), high-school (8), hyogai, and Extension B kanji', async () => {
    const { engine } = createMockEngine([
      { surface: '彼', pronunciation: 'かれ', spans: [{ text: '彼', pronunciation: 'かれ', isTrivial: false }] },
      { surface: '𠮟', pronunciation: 'しか', spans: [{ text: '𠮟', pronunciation: 'しか', isTrivial: false }] },
      { surface: '凛', pronunciation: 'りん', spans: [{ text: '凛', pronunciation: 'りん', isTrivial: false }] },
      { surface: '眩', pronunciation: 'まぶ', spans: [{ text: '眩', pronunciation: 'まぶ', isTrivial: false }] },
    ]);

    const normalizer = new KanjiNormalizer({ engine });

    // Grade 6: all converted
    expect((await normalizer.normalize('彼𠮟凛眩', 6)).text).toBe('かれしかりんまぶ');
    // Junior high (Joyo): retain 彼 and 𠮟, convert 凛 and 眩
    expect((await normalizer.normalize('彼𠮟凛眩', 7)).text).toBe('彼𠮟りんまぶ');
    // High school (Joyo + Jinmeiyo): retain 彼, 𠮟, and 凛; convert Hyogai 眩
    expect((await normalizer.normalize('彼𠮟凛眩', 8)).text).toBe('彼𠮟凛まぶ');
  });

  it('preserves leading and trailing whitespace and skips silence tokens', async () => {
    const { engine } = createMockEngine(
      [
        { surface: '本', pronunciation: 'ほん', leadingWhitespace: '  ' },
        { surface: '眩', pronunciation: 'sil', leadingWhitespace: ' ' },
      ],
      '\n',
    );

    const normalizer = new KanjiNormalizer({ engine });
    const result = await normalizer.normalize('  本 眩\n', 1);

    expect(result.text).toBe('  本 眩\n');
    expect(result.segments).toEqual([{ text: '  本 眩\n', converted: false }]);
    expect(result.stats).toEqual({ totalKanji: 2, convertedKanji: 0 });
  });

  it('rejects out-of-range grades with RangeError without initializing engine', async () => {
    const init = vi.fn(async () => {});
    const engine: ReadingEngine = {
      init,
      analyze() {},
    };
    const normalizer = new KanjiNormalizer({ engine });

    await expect(normalizer.normalize('漢字', 0 as KanjiLevel)).rejects.toThrow(RangeError);
    await expect(normalizer.normalize('漢字', 9 as KanjiLevel)).rejects.toThrow(RangeError);
    await expect(normalizer.normalize('漢字', 1.5 as KanjiLevel)).rejects.toThrow(RangeError);
    expect(init).not.toHaveBeenCalled();
  });
});
