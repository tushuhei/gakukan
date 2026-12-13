// gakukan/node — Node.js 環境向けエントリポイント (ローカルキャッシュ付き Mecari WASM)

import {
  NodeMecariClient,
  getDefaultCacheDir,
  type NodeMecariClientOptions,
} from './mecari/node-client.js';
import { KanjiNormalizer } from './normalizer.js';
import type { KanjiLevel, NormalizeResult } from './types.js';

export { NodeMecariClient, getDefaultCacheDir, type NodeMecariClientOptions };

/** Node.js 向けの KanjiNormalizer インスタンスを生成する */
export function createNodeNormalizer(
  opts: NodeMecariClientOptions = {},
): KanjiNormalizer {
  return new KanjiNormalizer({
    engine: new NodeMecariClient(opts),
  });
}

let sharedNodeNormalizer: KanjiNormalizer | null = null;

/** Node.js 向けの手軽な一括 API */
export async function normalize(
  text: string,
  grade: KanjiLevel,
  opts?: NodeMecariClientOptions,
): Promise<NormalizeResult> {
  if (!sharedNodeNormalizer || opts) {
    const normalizer = createNodeNormalizer(opts);
    if (!opts) {
      sharedNodeNormalizer = normalizer;
    }
    return normalizer.normalize(text, grade);
  }
  return sharedNodeNormalizer.normalize(text, grade);
}
