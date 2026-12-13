import { createWriteStream } from 'node:fs';
import { access, mkdir, readFile, rename, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { MecariClientBase, type MecariBaseOptions } from './base.js';
import type { LoadMecariWasmFn } from './types.js';

export interface NodeMecariClientOptions extends MecariBaseOptions {
  /**
   * Cache directory for downloaded WASM and model files.
   * Defaults to GAKUKAN_CACHE_DIR or the OS standard cache directory.
   */
  cacheDir?: string;
}

/**
 * Returns the default OS cache directory.
 * Honors the GAKUKAN_CACHE_DIR environment variable when set.
 */
export function getDefaultCacheDir(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  homedir: string = os.homedir(),
): string {
  if (env['GAKUKAN_CACHE_DIR']) {
    return env['GAKUKAN_CACHE_DIR'];
  }
  if (platform === 'win32') {
    const base = env['LOCALAPPDATA'] ?? path.join(homedir, 'AppData', 'Local');
    return path.join(base, 'gakukan', 'cache');
  }
  if (platform === 'darwin') {
    return path.join(homedir, 'Library', 'Caches', 'gakukan');
  }
  const xdg = env['XDG_CACHE_HOME'] ?? path.join(homedir, '.cache');
  return path.join(xdg, 'gakukan');
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Node.js client for the google/mecari WASM runtime.
 * Downloads and caches the WASM binary and models locally on first run,
 * then reuses them offline on subsequent runs.
 */
export class NodeMecariClient extends MecariClientBase {
  readonly cacheDir: string;

  constructor(opts: NodeMecariClientOptions = {}) {
    super(opts);
    this.cacheDir = opts.cacheDir ?? getDefaultCacheDir();
  }

  protected override async initialize(): Promise<void> {
    const base = this.assetsBaseUrl.endsWith('/')
      ? this.assetsBaseUrl
      : `${this.assetsBaseUrl}/`;

    // Save as .cjs so require() works regardless of any parent "type": "module"
    const wrapperPath = await this.#ensureCachedAsset(
      new URL('mecari_wasm_wrapper.js', base).href,
      path.join(this.cacheDir, 'mecari_wasm_wrapper.cjs'),
      'WASM wrapper',
    );
    await this.#ensureCachedAsset(
      new URL('mecari_wasm_wrapper.wasm', base).href,
      path.join(this.cacheDir, 'mecari_wasm_wrapper.wasm'),
      'WASM binary (~3.9MB)',
    );
    const alignerPath = await this.#ensureCachedAsset(
      new URL('models/mecari_pron_aligner.bin', base).href,
      path.join(this.cacheDir, 'models', 'mecari_pron_aligner.bin'),
      'aligner',
    );
    const modelPath = await this.#ensureCachedAsset(
      new URL('models/mecari_readings.bin.xz', base).href,
      path.join(this.cacheDir, 'models', 'mecari_readings.bin.xz'),
      'reading model (~15MB)',
    );

    this.onProgress('Loading WASM', null);
    const require = createRequire(import.meta.url);
    const loadWasm = require(path.resolve(wrapperPath)) as LoadMecariWasmFn;
    const wasm = await loadWasm({
      locateFile: (filePath) => path.resolve(this.cacheDir, filePath),
    });
    this.setWasmModule(wasm);

    this.onProgress('Loading aligner', null);
    const alignerBytes = new Uint8Array(await readFile(alignerPath));
    this.loadAlignerBytes(alignerBytes);

    this.onProgress('Decompressing reading model', null);
    const modelBytes = new Uint8Array(await readFile(modelPath));
    const CHUNK_SIZE = 256 * 1024;
    await this.loadReadingModelChunks(async (onChunk) => {
      for (let offset = 0; offset < modelBytes.byteLength; offset += CHUNK_SIZE) {
        onChunk(modelBytes.subarray(offset, offset + CHUNK_SIZE));
      }
    });

    this.onProgress('Ready', 1);
  }

  async #ensureCachedAsset(
    url: string,
    destPath: string,
    label: string,
  ): Promise<string> {
    if (await fileExists(destPath)) {
      return destPath;
    }

    await mkdir(path.dirname(destPath), { recursive: true });
    const tmpPath = `${destPath}.${process.pid}.${Date.now()}.tmp`;

    try {
      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error(`${label}: HTTP ${resp.status}`);
      }
      if (!resp.body) {
        throw new Error(`${label}: response body is empty`);
      }

      const total = Number(resp.headers.get('Content-Length')) || null;
      const reader = resp.body.getReader();
      let received = 0;
      const onProgress = this.onProgress;

      const readable = Readable.from(
        (async function* () {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            received += value.byteLength;
            onProgress(
              `Downloading ${label}`,
              total ? Math.min(1, received / total) : null,
            );
            yield value;
          }
        })(),
      );

      await pipeline(readable, createWriteStream(tmpPath));
      await rename(tmpPath, destPath);
      return destPath;
    } catch (err) {
      await rm(tmpPath, { force: true }).catch(() => {});
      throw err;
    }
  }
}
