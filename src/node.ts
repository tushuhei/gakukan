// gakukan/node — Node.js entrypoint (Mecari WASM with local asset caching)

import {
  NodeMecariClient,
  getDefaultCacheDir,
  type NodeMecariClientOptions,
} from './mecari/node-client.js';
import { KanjiNormalizer } from './normalizer.js';
import type { KanjiLevel, NormalizeResult } from './types.js';

export { NodeMecariClient, getDefaultCacheDir, type NodeMecariClientOptions };

/** Creates a KanjiNormalizer configured for Node.js */
export function createNodeNormalizer(
  opts: NodeMecariClientOptions = {},
): KanjiNormalizer {
  return new KanjiNormalizer({
    engine: new NodeMecariClient(opts),
  });
}

let sharedNodeNormalizer: KanjiNormalizer | null = null;

/** Convenience one-shot API for Node.js */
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
