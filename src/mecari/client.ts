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

const MODEL_NAME = 'mecari_readings';

export interface MecariClientOptions {
  assetsBaseUrl?: string;
  onProgress?: ProgressCallback;
}

/**
 * google/mecari WASM ランタイムおよびモデルの読み込み・解析を担うクライアント。
 * Embind オブジェクトのメモリ解放 (delete) を内部で完結させる。
 */
export class MecariClient implements ReadingEngine {
  readonly #assetsBaseUrl: string;
  readonly #onProgress: ProgressCallback;
  #wasm: MecariWasmModule | null = null;
  #engine: MecariWebDemoEngine | null = null;
  #ready: Promise<void> | null = null;

  constructor(opts: MecariClientOptions = {}) {
    this.#assetsBaseUrl = opts.assetsBaseUrl ?? DEFAULT_ASSETS_BASE_URL;
    this.#onProgress = opts.onProgress ?? (() => {});
  }

  async init(): Promise<void> {
    if (!this.#ready) {
      this.#ready = this.#init().catch((err: unknown) => {
        this.#ready = null;
        throw err;
      });
    }
    return this.#ready;
  }

  analyze(text: string, visitor: AnalysisVisitor): void {
    if (!this.#engine || !this.#wasm) {
      throw new Error('MecariClient is not initialized. Call init() first.');
    }

    const so = this.#engine.analyze(MODEL_NAME, text);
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

  async #init(): Promise<void> {
    const base = this.#assetsBaseUrl;
    await this.#ensureWrapperScript(base);

    const loadWasm = globalThis.loadMecariWasm;
    if (!loadWasm) {
      throw new Error('loadMecariWasm is not available after loading wrapper script');
    }

    this.#onProgress('WASMを読み込み中', null);
    this.#wasm = await loadWasm({
      locateFile: (path) => new URL(path, base).href,
    });
    this.#engine = new this.#wasm.MecariWebDemoEngine();

    const aligner = await this.#fetchWithProgress(
      new URL('models/mecari_pron_aligner.bin', base).href,
      'アライナー',
    );
    this.#withBytes(aligner, (ptr, len) =>
      this.#check(this.#requireEngine().loadPronAlignerBytesPtr(ptr, len), 'aligner'),
    );

    const dec = new this.#wasm.StreamingXzDecompressor();
    try {
      await this.#fetchStreaming(
        new URL('models/mecari_readings.bin.xz', base).href,
        '読みモデル (約15MB)',
        (chunk) =>
          this.#withBytes(chunk, (ptr, len) =>
            this.#check(dec.feedChunkPtr(ptr, len), 'decompress'),
          ),
      );
      this.#onProgress('モデルを初期化中', 1);
      this.#check(
        this.#requireEngine().loadModelFromDecompressor(MODEL_NAME, dec),
        'model',
      );
    } finally {
      dec.delete();
    }

    this.#onProgress('準備完了', 1);
  }

  async #ensureWrapperScript(base: string): Promise<void> {
    if (typeof globalThis.loadMecariWasm === 'function') {
      return;
    }
    if (typeof document === 'undefined') {
      throw new Error('MecariClient requires a browser DOM to load mecari_wasm_wrapper.js');
    }
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('mecari_wasm_wrapper.js', base).href;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('wrapper load failed'));
      document.head.appendChild(script);
    });
  }

  #requireWasm(): MecariWasmModule {
    if (!this.#wasm) {
      throw new Error('Mecari WASM module is not loaded');
    }
    return this.#wasm;
  }

  #requireEngine(): MecariWebDemoEngine {
    if (!this.#engine) {
      throw new Error('Mecari engine is not initialized');
    }
    return this.#engine;
  }

  #check(status: MecariStatus, label: string): void {
    const ok = status.ok;
    const msg = ok ? '' : status.message;
    status.delete();
    if (!ok) {
      throw new Error(`${label}: ${msg}`);
    }
  }

  #withBytes<T>(bytes: Uint8Array, fn: (ptr: number, len: number) => T): T {
    const wasm = this.#requireWasm();
    const ptr = wasm.AllocBuffer(bytes.byteLength);
    wasm.HEAPU8.set(bytes, ptr);
    try {
      return fn(ptr, bytes.byteLength);
    } finally {
      wasm.FreeBuffer(ptr);
    }
  }

  async #fetchStreaming(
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
      this.#onProgress(`${label}をダウンロード中`, total ? received / total : null);
    }
  }

  async #fetchWithProgress(url: string, label: string): Promise<Uint8Array> {
    const chunks: Uint8Array[] = [];
    let total = 0;
    await this.#fetchStreaming(url, label, (chunk) => {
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
    const wasm = this.#requireWasm();
    const engine = this.#requireEngine();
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
        fineGrained: true,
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
      // スパンの連結が表層と一致しない場合は使わない
      return spans.map((s) => s.text).join('') === tok.surface ? spans : null;
    } finally {
      soa.delete();
    }
  }
}
