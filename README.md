# sdk-cache-lru

Typed in-memory cache with LRU eviction, per-entry TTL, byte-size caps, frequency tracking, and `getOrFetch` read-through. A TypeScript package for TypeScript SDK primitives, auth, telemetry, and developer tooling that runs locally, with a test suite designed to pass completely offline.

## Problem

In-memory caches need bounded size and honest expiry, not unbounded Maps. This cache evicts least-recently-used entries under entry and byte caps while tracking access frequency.

## Quickstart

1. Install:

```bash
npm install
```

2. Use it:

```ts
import { TypedCache } from './src/index';
const cache = new TypedCache<string>({ maxEntries: 100 });
cache.set('k', 'v', 60_000);
```

3. Run checks:

```bash
npm run lint && npm test && npm run build
```

## Architecture

Recency order is maintained on every get/set; expiry purges lazily against an injectable clock. Size estimates default to JSON length or a custom `sizeOf`; eviction runs until caps hold.

## Usage

```ts
const value = await cache.getOrFetch('user:1', () => fetchUser(1));
```

## License

Apache-2.0. See [LICENSE](LICENSE).
