import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { KanjiNormalizer } from '../normalizer.js';
import { NodeMecariClient } from '../mecari/node-client.js';
import type { ProgressCallback, ReadingEngine } from '../types.js';
import { CliUsageError, parseCliArgs } from './args.js';
import { HELP_TEXT, formatOutput, formatStats } from './format.js';

export interface CliIo {
  readonly stdout: { write(chunk: string): unknown };
  readonly stderr: { write(chunk: string): unknown; isTTY?: boolean };
  readStdin(): Promise<string>;
  readonly stdinIsTTY: boolean;
  readFile(filePath: string): Promise<string>;
}

export interface RunCliOptions {
  io?: Partial<CliIo>;
  createEngine?: (opts: {
    cacheDir?: string;
    assetsBaseUrl?: string;
    onProgress?: ProgressCallback;
  }) => ReadingEngine;
  version?: string;
}

function getPackageVersion(): string {
  try {
    const require = createRequire(import.meta.url);
    const pkg = require('../../package.json') as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

async function readAllStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function createProgressReporter(
  stderr: { write(chunk: string): unknown; isTTY?: boolean },
): { onProgress: ProgressCallback; finish: () => void } {
  let wroteProgress = false;
  let lastLine = '';
  let lastLabel = '';

  const onProgress: ProgressCallback = (label, fraction) => {
    if (stderr.isTTY) {
      const line =
        fraction != null ? `${label} ${Math.round(fraction * 100)}%` : label;
      if (line === lastLine) return;
      lastLine = line;
      wroteProgress = true;
      stderr.write(`\r\x1b[2K${line}`);
    } else {
      if (label === lastLabel) return;
      lastLabel = label;
      wroteProgress = true;
      stderr.write(`${label}\n`);
    }
  };

  const finish = (): void => {
    if (wroteProgress && stderr.isTTY) {
      stderr.write('\r\x1b[2K');
    }
  };

  return { onProgress, finish };
}

export async function runCli(
  argv: readonly string[],
  opts: RunCliOptions = {},
): Promise<number> {
  const io: CliIo = {
    stdout: opts.io?.stdout ?? process.stdout,
    stderr: opts.io?.stderr ?? process.stderr,
    readStdin: opts.io?.readStdin ?? readAllStdin,
    stdinIsTTY: opts.io?.stdinIsTTY ?? Boolean(process.stdin.isTTY),
    readFile: opts.io?.readFile ?? ((p) => readFile(p, 'utf8')),
  };

  let command;
  try {
    command = parseCliArgs(argv);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    io.stderr.write(`Error: ${message}\nRun "gakukan --help" for usage.\n`);
    return 1;
  }

  if (command.kind === 'help') {
    io.stdout.write(HELP_TEXT);
    return 0;
  }

  if (command.kind === 'version') {
    const version = opts.version ?? getPackageVersion();
    io.stdout.write(`${version}\n`);
    return 0;
  }

  let inputText: string;
  try {
    if (command.file !== undefined) {
      inputText = await io.readFile(command.file);
    } else if (command.text !== undefined) {
      inputText = command.text;
    } else if (!io.stdinIsTTY) {
      inputText = await io.readStdin();
    } else {
      throw new CliUsageError(
        'No input text provided. Pass text as arguments, use --file <path>, or pipe via stdin.',
      );
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    io.stderr.write(`Error: ${message}\n`);
    if (err instanceof CliUsageError) {
      io.stderr.write('Run "gakukan --help" for usage.\n');
    }
    return 1;
  }

  const progress = command.quiet ? null : createProgressReporter(io.stderr);
  const engineFactory =
    opts.createEngine ??
    ((engineOpts) => new NodeMecariClient(engineOpts));

  try {
    const engine = engineFactory({
      cacheDir: command.cacheDir,
      assetsBaseUrl: command.assetsUrl,
      onProgress: progress?.onProgress,
    });
    const normalizer = new KanjiNormalizer({ engine });
    const result = await normalizer.normalize(inputText, command.grade);
    progress?.finish();

    const formatted = formatOutput(result, {
      json: command.json,
      highlight: command.highlight,
    });
    const trailing =
      command.json || !formatted.endsWith('\n') ? '\n' : '';
    io.stdout.write(`${formatted}${trailing}`);

    if (command.stats) {
      io.stderr.write(`${formatStats(result, command.grade)}\n`);
    }
    return 0;
  } catch (err: unknown) {
    progress?.finish();
    const message = err instanceof Error ? err.message : String(err);
    io.stderr.write(`Error: ${message}\n`);
    return 1;
  }
}
