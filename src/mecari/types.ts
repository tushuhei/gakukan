export interface EmbindObject {
  delete(): void;
}

export interface MecariStatus extends EmbindObject {
  readonly ok: boolean;
  readonly message: string;
}

export interface MecariStatusOr<T> extends EmbindObject {
  readonly ok: boolean;
  readonly status: { readonly message: string };
  readonly value: T;
}

export interface MecariVector<T> extends EmbindObject {
  size(): number;
  get(index: number): T;
}

export interface MecariPronPart {
  readonly pronunciation: string;
}

export interface MecariToken extends EmbindObject {
  readonly surface: string;
  readonly leadingWhitespace: string;
  readonly pronParts: MecariVector<MecariPronPart>;
  readonly origByteBegin: number;
  readonly origByteEnd: number;
  readonly normalizedSurface: string;
  readonly normByteBegin: number;
  readonly isSemiotic: boolean;
}

export interface MecariAnalysisResult extends EmbindObject {
  readonly tokens: MecariVector<MecariToken>;
  readonly trailingWhitespace: string;
  readonly normalizationEdits: unknown;
}

export interface MecariAlignedSpan {
  readonly text: string;
  readonly pronunciation: string;
  readonly isTrivial: boolean;
}

export interface MecariAlignOptions {
  mode: unknown;
  vowelEqChoonpu: boolean;
  haEqWa: boolean;
  heEqE: boolean;
  woEqO: boolean;
  fineGrained: boolean;
  mergeTrivialSpans: boolean;
  isSemiotic: boolean;
}

export interface MecariStreamingXzDecompressor extends EmbindObject {
  feedChunkPtr(ptr: number, len: number): MecariStatus;
}

export interface MecariWebDemoEngine extends EmbindObject {
  loadPronAlignerBytesPtr(ptr: number, len: number): MecariStatus;
  loadModelFromDecompressor(
    modelName: string,
    decompressor: MecariStreamingXzDecompressor,
  ): MecariStatus;
  analyze(modelName: string, text: string): MecariStatusOr<MecariAnalysisResult>;
  alignTokenPronunciation(
    rawInput: string,
    normalizationEdits: unknown,
    origByteBegin: number,
    origByteEnd: number,
    normalizedSurface: string,
    normByteBegin: number,
    pronunciation: string,
    options: MecariAlignOptions,
  ): MecariStatusOr<MecariVector<MecariAlignedSpan>>;
}

export interface MecariWasmModule {
  readonly HEAPU8: Uint8Array;
  readonly PronCompareMode: {
    readonly STRICT: unknown;
  };
  readonly MecariWebDemoEngine: new () => MecariWebDemoEngine;
  readonly StreamingXzDecompressor: new () => MecariStreamingXzDecompressor;
  AllocBuffer(size: number): number;
  FreeBuffer(ptr: number): void;
}

export type LoadMecariWasmFn = (options: {
  locateFile: (path: string) => string;
}) => Promise<MecariWasmModule>;

declare global {
  var loadMecariWasm: LoadMecariWasmFn | undefined;
}
