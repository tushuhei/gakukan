import { parseArgs } from 'node:util';
import { isValidKanjiLevel } from '../kanji.js';
import type { KanjiLevel } from '../types.js';

export type CliCommand =
  | { readonly kind: 'help' }
  | { readonly kind: 'version' }
  | {
      readonly kind: 'normalize';
      readonly grade: KanjiLevel;
      readonly text?: string;
      readonly file?: string;
      readonly json: boolean;
      readonly highlight: boolean;
      readonly stats: boolean;
      readonly quiet: boolean;
      readonly cacheDir?: string;
      readonly assetsUrl?: string;
    };

export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliUsageError';
  }
}

export function parseCliArgs(argv: readonly string[]): CliCommand {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        grade: { type: 'string', short: 'g' },
        file: { type: 'string', short: 'f' },
        json: { type: 'boolean', default: false },
        highlight: { type: 'boolean', default: false },
        stats: { type: 'boolean', default: false },
        quiet: { type: 'boolean', short: 'q', default: false },
        'cache-dir': { type: 'string' },
        'assets-url': { type: 'string' },
        help: { type: 'boolean', short: 'h', default: false },
        version: { type: 'boolean', short: 'v', default: false },
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new CliUsageError(message);
  }

  const { values, positionals } = parsed;

  if (values.help) {
    return { kind: 'help' };
  }
  if (values.version) {
    return { kind: 'version' };
  }

  const gradeRaw = values.grade;
  if (typeof gradeRaw !== 'string' || gradeRaw.trim() === '') {
    throw new CliUsageError('Missing required option: -g, --grade <1-8>');
  }

  const gradeNum = Number(gradeRaw);
  if (!isValidKanjiLevel(gradeNum)) {
    throw new CliUsageError(
      `Invalid grade "${gradeRaw}". Specify an integer from 1 to 8 (1-6: Elementary, 7: Junior high / Joyo, 8: High school / Joyo + Jinmei).`,
    );
  }

  const json = Boolean(values.json);
  const highlight = Boolean(values.highlight);
  if (json && highlight) {
    throw new CliUsageError('Cannot combine --json and --highlight.');
  }

  const file = typeof values.file === 'string' ? values.file : undefined;
  if (file !== undefined && positionals.length > 0) {
    throw new CliUsageError('Cannot specify both --file and positional text arguments.');
  }

  const text = positionals.length > 0 ? positionals.join(' ') : undefined;
  const cacheDir =
    typeof values['cache-dir'] === 'string' ? values['cache-dir'] : undefined;
  const assetsUrl =
    typeof values['assets-url'] === 'string' ? values['assets-url'] : undefined;

  return {
    kind: 'normalize',
    grade: gradeNum,
    text,
    file,
    json,
    highlight,
    stats: Boolean(values.stats),
    quiet: Boolean(values.quiet),
    cacheDir,
    assetsUrl,
  };
}
