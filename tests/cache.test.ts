import { describe, expect, it } from 'vitest';
import { TypedCache } from '../src/index';

describe('TypedCache LRU', () => {
  it('evicts least-recently-used beyond capacity', () => {
    const cache = new TypedCache<string>({ maxEntries: 2 });
    cache.set('a', '1');
    cache.set('b', '2');
    cache.get('a');
    cache.set('c', '3');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe('1');
    expect(cache.keys()).toEqual(['c', 'a']);
  });

  it('expires entries by TTL with injected clock', () => {
    let now = 1000;
    const cache = new TypedCache<string>({ now: () => now });
    cache.set('k', 'v', 100);
    expect(cache.get('k')).toBe('v');
    now = 1200;
    expect(cache.get('k')).toBeUndefined();
  });

  it('enforces byte caps and getOrFetch caches misses', async () => {
    const cache = new TypedCache<string>({ maxBytes: 4, sizeOf: () => 2 });
    cache.set('a', 'aa');
    cache.set('b', 'bb');
    cache.set('c', 'cc');
    expect(cache.byteSize).toBeLessThanOrEqual(4);
    let calls = 0;
    const value = await cache.getOrFetch('x', async () => { calls += 1; return 'fresh'; });
    expect(value).toBe('fresh');
    await cache.getOrFetch('x', async () => { calls += 1; return 'stale'; });
    expect(calls).toBe(1);
  });
});
