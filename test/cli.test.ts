import { describe, expect, it } from 'vitest';
import { CliUsageError, parseCliArgs } from '../src/cli/args.js';
import { formatOutput, formatStats } from '../src/cli/format.js';
import { runCli } from '../src/cli/run.js';
import type { ReadingEngine } from '../src/types.js';

function createMockEngine(): ReadingEngine {
  return {
    async init() {},
    analyze(text, visitor) {
      if (text.includes('図書館')) {
        visitor.onToken({
          surface: '図書館',
          leadingWhitespace: '',
          pronunciation: 'としょかん',
          align: () => [
            { text: '図', pronunciation: 'と', isTrivial: false },
            { text: '書', pronunciation: 'しょ', isTrivial: false },
            { text: '館', pronunciation: 'かん', isTrivial: false },
          ],
        });
        if (text.endsWith('\n')) {
          visitor.onTrailingWhitespace?.('\n');
        }
        return;
      }
      visitor.onToken({
        surface: text,
        leadingWhitespace: '',
        pronunciation: text,
        align: () => null,
      });
    },
  };
}

function createMemoryIo(overrides: {
  stdin?: string;
  stdinIsTTY?: boolean;
  files?: Record<string, string>;
} = {}) {
  let stdout = '';
  let stderr = '';
  return {
    io: {
      stdout: {
        write(chunk: string) {
          stdout += chunk;
        },
      },
      stderr: {
        isTTY: false,
        write(chunk: string) {
          stderr += chunk;
        },
      },
      stdinIsTTY: overrides.stdinIsTTY ?? true,
      async readStdin() {
        return overrides.stdin ?? '';
      },
      async readFile(filePath: string) {
        const content = overrides.files?.[filePath];
        if (content === undefined) {
          throw new Error(`ENOENT: ${filePath}`);
        }
        return content;
      },
    },
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
  };
}

describe('parseCliArgs', () => {
  it('parses positional text and options', () => {
    expect(
      parseCliArgs(['-g', '2', '--highlight', '--stats', '図書館']),
    ).toEqual({
      kind: 'normalize',
      grade: 2,
      text: '図書館',
      file: undefined,
      json: false,
      highlight: true,
      stats: true,
      quiet: false,
      cacheDir: undefined,
      assetsUrl: undefined,
    });
  });

  it('supports --help and --version without --grade', () => {
    expect(parseCliArgs(['--help'])).toEqual({ kind: 'help' });
    expect(parseCliArgs(['-h'])).toEqual({ kind: 'help' });
    expect(parseCliArgs(['--version'])).toEqual({ kind: 'version' });
    expect(parseCliArgs(['-v'])).toEqual({ kind: 'version' });
  });

  it('rejects missing or invalid grade', () => {
    expect(() => parseCliArgs(['図書館'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['-g', '0', '図書館'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['-g', '9', '図書館'])).toThrow(CliUsageError);
    expect(() => parseCliArgs(['-g', 'abc', '図書館'])).toThrow(CliUsageError);
  });

  it('rejects conflicting flags', () => {
    expect(() =>
      parseCliArgs(['-g', '2', '--json', '--highlight', '図書館']),
    ).toThrow(CliUsageError);
    expect(() =>
      parseCliArgs(['-g', '2', '-f', 'a.txt', '図書館']),
    ).toThrow(CliUsageError);
  });
});

describe('formatOutput & formatStats', () => {
  const sample = {
    text: '図書かん',
    segments: [
      { text: '図書', converted: false },
      { text: 'かん', converted: true, original: '館' },
    ],
    stats: { totalKanji: 3, convertedKanji: 1 },
  };

  it('formats plain, highlighted, and JSON output', () => {
    expect(formatOutput(sample, { json: false, highlight: false })).toBe('図書かん');
    expect(formatOutput(sample, { json: false, highlight: true })).toBe(
      '図書\x1b[1;4;33mかん\x1b[0m',
    );
    expect(JSON.parse(formatOutput(sample, { json: true, highlight: false }))).toEqual(
      sample,
    );
  });

  it('formats stats with grade label', () => {
    expect(formatStats(sample, 2)).toBe('Grade 2 / converted 1 / 3 kanji');
    expect(formatStats(sample, 7)).toBe(
      'Junior high (Joyo) / converted 1 / 3 kanji',
    );
  });
});

describe('runCli', () => {
  it('prints help and version with exit code 0', async () => {
    const helpMem = createMemoryIo();
    expect(await runCli(['--help'], { io: helpMem.io })).toBe(0);
    expect(helpMem.stdout).toContain('Usage:');

    const verMem = createMemoryIo();
    expect(await runCli(['--version'], { io: verMem.io, version: '1.2.3' })).toBe(0);
    expect(verMem.stdout).toBe('1.2.3\n');
  });

  it('normalizes positional text, stdin pipe, and file input', async () => {
    const pos = createMemoryIo();
    expect(
      await runCli(['-g', '2', '図書館'], {
        io: pos.io,
        createEngine: createMockEngine,
      }),
    ).toBe(0);
    expect(pos.stdout).toBe('図書かん\n');

    const piped = createMemoryIo({ stdin: '図書館\n', stdinIsTTY: false });
    expect(
      await runCli(['-g', '2'], {
        io: piped.io,
        createEngine: createMockEngine,
      }),
    ).toBe(0);
    expect(piped.stdout).toBe('図書かん\n');

    const fromFile = createMemoryIo({ files: { 'in.txt': '図書館' } });
    expect(
      await runCli(['-g', '2', '-f', 'in.txt', '--json', '--stats'], {
        io: fromFile.io,
        createEngine: createMockEngine,
      }),
    ).toBe(0);
    expect(JSON.parse(fromFile.stdout).text).toBe('図書かん');
    expect(fromFile.stderr).toContain('Grade 2 / converted 1 / 3 kanji');
  });

  it('highlights converted segments when --highlight is passed', async () => {
    const mem = createMemoryIo();
    expect(
      await runCli(['-g', '2', '--highlight', '図書館'], {
        io: mem.io,
        createEngine: createMockEngine,
      }),
    ).toBe(0);
    expect(mem.stdout).toBe('図書\x1b[1;4;33mかん\x1b[0m\n');
  });

  it('returns exit code 1 on missing input or invalid flags', async () => {
    const noInput = createMemoryIo({ stdinIsTTY: true });
    expect(
      await runCli(['-g', '2'], {
        io: noInput.io,
        createEngine: createMockEngine,
      }),
    ).toBe(1);
    expect(noInput.stderr).toContain('No input text provided');

    const badGrade = createMemoryIo();
    expect(await runCli(['-g', '99', '図書館'], { io: badGrade.io })).toBe(1);
    expect(badGrade.stderr).toContain('Invalid grade');
  });

  it('passes cacheDir, assetsBaseUrl, and respects --quiet', async () => {
    let capturedOpts: {
      cacheDir?: string;
      assetsBaseUrl?: string;
      hasProgress: boolean;
    } | null = null;

    const mem = createMemoryIo();
    const code = await runCli(
      [
        '-g',
        '2',
        '--quiet',
        '--cache-dir',
        '/tmp/my-cache',
        '--assets-url',
        'https://example.com/mecari/',
        '図書館',
      ],
      {
        io: mem.io,
        createEngine(opts) {
          capturedOpts = {
            cacheDir: opts.cacheDir,
            assetsBaseUrl: opts.assetsBaseUrl,
            hasProgress: Boolean(opts.onProgress),
          };
          return createMockEngine();
        },
      },
    );

    expect(code).toBe(0);
    expect(capturedOpts).toEqual({
      cacheDir: '/tmp/my-cache',
      assetsBaseUrl: 'https://example.com/mecari/',
      hasProgress: false,
    });
  });
});
