import type {
  AlignedSpan,
  AnalysisVisitor,
  ProgressCallback,
  ReadingEngine,
} from '../types.js';
import type {
  MecariAnalysisResult,
  MecariStatus,
  MecariToken,
  MecariWasmModule,
  MecariWebDemoEngine,
} from './types.js';

export const DEFAULT_ASSETS_BASE_URL = 'https://google.github.io/mecari/';

export const MECARI_MODEL_NAME = 'mecari_readings';

export interface MecariBaseOptions {
  assetsBaseUrl?: string;
  onProgress?: ProgressCallback;
}

/**
 * Shared base class for browser and Node.js Mecari clients, handling
 * WASM lifecycle, analysis, alignment, and Embind memory cleanup.
 */
export abstract class MecariClientBase implements ReadingEngine {
  protected readonly assetsBaseUrl: string;
  protected readonly onProgress: ProgressCallback;
  #wasm: MecariWasmModule | null = null;
  #engine: MecariWebDemoEngine | null = null;
  #ready: Promise<void> | null = null;

  constructor(opts: MecariBaseOptions = {}) {
    this.assetsBaseUrl = opts.assetsBaseUrl ?? DEFAULT_ASSETS_BASE_URL;
    this.onProgress = opts.onProgress ?? (() => {});
  }

  async init(): Promise<void> {
    if (!this.#ready) {
      this.#ready = this.initialize().catch((err: unknown) => {
        this.#ready = null;
        throw err;
      });
    }
    return this.#ready;
  }

  protected abstract initialize(): Promise<void>;

  protected setWasmModule(wasm: MecariWasmModule): void {
    this.#wasm = wasm;
    this.#engine = new wasm.MecariWebDemoEngine();
  }

  protected loadAlignerBytes(bytes: Uint8Array): void {
    this.withBytes(bytes, (ptr, len) =>
      this.check(this.requireEngine().loadPronAlignerBytesPtr(ptr, len), 'aligner'),
    );
  }

  protected async loadReadingModelChunks(
    feedChunks: (onChunk: (chunk: Uint8Array) => void) => Promise<void>,
  ): Promise<void> {
    const wasm = this.requireWasm();
    const dec = new wasm.StreamingXzDecompressor();
    try {
      await feedChunks((chunk) =>
        this.withBytes(chunk, (ptr, len) =>
          this.check(dec.feedChunkPtr(ptr, len), 'decompress'),
        ),
      );
      this.onProgress('Initializing model', 1);
      this.check(
        this.requireEngine().loadModelFromDecompressor(MECARI_MODEL_NAME, dec),
        'model',
      );
    } finally {
      dec.delete();
    }
  }

  analyze(text: string, visitor: AnalysisVisitor): void {
    if (!this.#engine || !this.#wasm) {
      throw new Error('Mecari client is not initialized. Call init() first.');
    }

    const so = this.#engine.analyze(MECARI_MODEL_NAME, text);
    if (!so.ok) {
      const msg = so.status.message;
      so.delete();
      throw new Error(msg);
    }

    const res = so.value;
    try {
      const toks = res.tokens;
      try {
        for (let i = 0; i < toks.size(); i++) {
          const tok = toks.get(i);
          try {
            const pronParts = tok.pronParts;
            let pronunciation = '';
            try {
              for (let j = 0; j < pronParts.size(); j++) {
                pronunciation += pronParts.get(j).pronunciation;
              }
            } finally {
              pronParts.delete();
            }

            const surface = tok.surface;
            const leadingWhitespace = tok.leadingWhitespace;
            visitor.onToken({
              surface,
              leadingWhitespace,
              pronunciation,
              align: () => this.#align(text, res, tok, pronunciation),
            });
          } finally {
            tok.delete();
          }
        }
      } finally {
        toks.delete();
      }

      if (res.trailingWhitespace) {
        visitor.onTrailingWhitespace?.(res.trailingWhitespace);
      }
    } finally {
      res.delete();
      so.delete();
    }
  }

  protected requireWasm(): MecariWasmModule {
    if (!this.#wasm) {
      throw new Error('Mecari WASM module is not loaded');
    }
    return this.#wasm;
  }

  protected requireEngine(): MecariWebDemoEngine {
    if (!this.#engine) {
      throw new Error('Mecari engine is not initialized');
    }
    return this.#engine;
  }

  protected check(status: MecariStatus, label: string): void {
    const ok = status.ok;
    const msg = ok ? '' : status.message;
    status.delete();
    if (!ok) {
      throw new Error(`${label}: ${msg}`);
    }
  }

  protected withBytes<T>(bytes: Uint8Array, fn: (ptr: number, len: number) => T): T {
    const wasm = this.requireWasm();
    const ptr = wasm.AllocBuffer(bytes.byteLength);
    wasm.HEAPU8.set(bytes, ptr);
    try {
      return fn(ptr, bytes.byteLength);
    } finally {
      wasm.FreeBuffer(ptr);
    }
  }

  protected async fetchStreaming(
    url: string,
    label: string,
    onChunk: (chunk: Uint8Array) => void,
  ): Promise<void> {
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
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      onChunk(value);
      this.onProgress(
        `Downloading ${label}`,
        total ? Math.min(1, received / total) : null,
      );
    }
  }

  protected async fetchWithProgress(url: string, label: string): Promise<Uint8Array> {
    const chunks: Uint8Array[] = [];
    let total = 0;
    await this.fetchStreaming(url, label, (chunk) => {
      chunks.push(chunk);
      total += chunk.byteLength;
    });
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  }

  #align(
    rawInput: string,
    res: MecariAnalysisResult,
    tok: MecariToken,
    pronunciation: string,
  ): AlignedSpan[] | null {
    const wasm = this.requireWasm();
    const engine = this.requireEngine();
    const soa = engine.alignTokenPronunciation(
      rawInput,
      res.normalizationEdits,
      tok.origByteBegin,
      tok.origByteEnd,
      tok.normalizedSurface,
      tok.normByteBegin,
      pronunciation,
      {
        mode: wasm.PronCompareMode.STRICT,
        vowelEqChoonpu: false,
        haEqWa: false,
        heEqE: false,
        woEqO: false,
        fineGrained: false,
        mergeTrivialSpans: false,
        isSemiotic: Boolean(tok.isSemiotic),
      },
    );

    try {
      if (!soa.ok) {
        return null;
      }
      const vec = soa.value;
      const spans: AlignedSpan[] = [];
      try {
        for (let i = 0; i < vec.size(); i++) {
          const s = vec.get(i);
          spans.push({
            text: s.text,
            pronunciation: s.pronunciation,
            isTrivial: Boolean(s.isTrivial),
          });
        }
      } finally {
        vec.delete();
      }
      // Discard spans if their concatenation does not match the token surface
      return spans.map((s) => s.text).join('') === tok.surface ? spans : null;
    } finally {
      soa.delete();
    }
  }
}
