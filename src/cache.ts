export interface CacheOptions {
  maxEntries?: number;
  maxBytes?: number;
  defaultTtlMs?: number;
  now?: () => number;
  sizeOf?: (value: unknown) => number;
}

interface Entry<V> {
  value: V;
  expiresAt: number | null;
  size: number;
  freq: number;
}

export class TypedCache<V> {
  private store = new Map<string, Entry<V>>();
  private bytes = 0;
  private order: string[] = [];

  constructor(private options: CacheOptions = {}) {}

  private now(): number {
    return this.options.now ? this.options.now() : Date.now();
  }

  private sizeOf(value: V): number {
    if (this.options.sizeOf) return this.options.sizeOf(value);
    try { return JSON.stringify(value).length; } catch { return 1; }
  }

  private touch(key: string): void {
    this.order = this.order.filter((k) => k !== key);
    this.order.push(key);
  }

  private purgeExpired(): void {
    const now = this.now();
    for (const [key, entry] of this.store) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) {
        this.store.delete(key);
        this.bytes -= entry.size;
        this.order = this.order.filter((k) => k !== key);
      }
    }
  }

  private evict(): void {
    const maxEntries = this.options.maxEntries ?? 1000;
    const maxBytes = this.options.maxBytes;
    this.purgeExpired();
    while (this.store.size > maxEntries || (maxBytes !== undefined && this.bytes > maxBytes)) {
      const victim = this.order[0];
      if (victim === undefined) break;
      const entry = this.store.get(victim);
      if (entry) this.bytes -= entry.size;
      this.store.delete(victim);
      this.order.shift();
    }
  }

  set(key: string, value: V, ttlMs?: number): void {
    const existing = this.store.get(key);
    if (existing) this.bytes -= existing.size;
    const size = this.sizeOf(value);
    const ttl = ttlMs ?? this.options.defaultTtlMs;
    this.store.set(key, {
      value,
      expiresAt: ttl !== undefined ? this.now() + ttl : null,
      size,
      freq: existing ? existing.freq + 1 : 1,
    });
    this.bytes += size;
    this.touch(key);
    this.evict();
  }

  get(key: string): V | undefined {
    this.purgeExpired();
    const entry = this.store.get(key);
    if (!entry) return undefined;
    entry.freq += 1;
    this.touch(key);
    return entry.value;
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  delete(key: string): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    this.bytes -= entry.size;
    this.store.delete(key);
    this.order = this.order.filter((k) => k !== key);
    return true;
  }

  clear(): void {
    this.store.clear();
    this.order = [];
    this.bytes = 0;
  }

  get size(): number {
    this.purgeExpired();
    return this.store.size;
  }

  get byteSize(): number {
    this.purgeExpired();
    return this.bytes;
  }

  keys(): string[] {
    this.purgeExpired();
    return [...this.order];
  }

  async getOrFetch(key: string, fetcher: () => Promise<V>, ttlMs?: number): Promise<V> {
    const hit = this.get(key);
    if (hit !== undefined) return hit;
    const value = await fetcher();
    this.set(key, value, ttlMs);
    return value;
  }

  frequency(key: string): number {
    return this.store.get(key)?.freq ?? 0;
  }
}
