import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDefaultCacheDir } from '../src/node.js';

describe('getDefaultCacheDir', () => {
  it('prefers GAKUKAN_CACHE_DIR when set', () => {
    expect(
      getDefaultCacheDir({ GAKUKAN_CACHE_DIR: '/custom/cache' }, 'linux', '/home/u'),
    ).toBe('/custom/cache');
  });

  it('uses XDG_CACHE_HOME or ~/.cache on linux', () => {
    expect(
      getDefaultCacheDir({ XDG_CACHE_HOME: '/xdg' }, 'linux', '/home/u'),
    ).toBe(path.join('/xdg', 'gakukan'));
    expect(getDefaultCacheDir({}, 'linux', '/home/u')).toBe(
      path.join('/home/u', '.cache', 'gakukan'),
    );
  });

  it('uses ~/Library/Caches on macOS', () => {
    expect(getDefaultCacheDir({}, 'darwin', '/Users/u')).toBe(
      path.join('/Users/u', 'Library', 'Caches', 'gakukan'),
    );
  });

  it('uses LOCALAPPDATA on Windows', () => {
    expect(
      getDefaultCacheDir({ LOCALAPPDATA: 'C:\\Local' }, 'win32', 'C:\\Users\\u'),
    ).toBe(path.join('C:\\Local', 'gakukan', 'cache'));
  });
});
