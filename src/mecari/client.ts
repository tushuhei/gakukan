import {
  DEFAULT_ASSETS_BASE_URL,
  MecariClientBase,
  type MecariBaseOptions,
} from './base.js';

export { DEFAULT_ASSETS_BASE_URL };

export type MecariClientOptions = MecariBaseOptions;

/**
 * Browser client for the google/mecari WASM runtime.
 */
export class MecariClient extends MecariClientBase {
  protected override async initialize(): Promise<void> {
    const base = this.assetsBaseUrl;
    await this.#ensureWrapperScript(base);

    const loadWasm = globalThis.loadMecariWasm;
    if (!loadWasm) {
      throw new Error('loadMecariWasm is not available after loading wrapper script');
    }

    this.onProgress('Loading WASM', null);
    const wasm = await loadWasm({
      locateFile: (path) => new URL(path, base).href,
    });
    this.setWasmModule(wasm);

    const aligner = await this.fetchWithProgress(
      new URL('models/mecari_pron_aligner.bin', base).href,
      'aligner',
    );
    this.loadAlignerBytes(aligner);

    await this.loadReadingModelChunks((onChunk) =>
      this.fetchStreaming(
        new URL('models/mecari_readings.bin.xz', base).href,
        'reading model (~15MB)',
        onChunk,
      ),
    );

    this.onProgress('Ready', 1);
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
}
