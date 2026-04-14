interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class DataCache {
  private cache = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number = 5 * 60 * 1000): void {
    this.cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  deletePattern(pattern: string | RegExp): void {
    for (const key of this.cache.keys()) {
      const matches = typeof pattern === 'string' ? key.includes(pattern) : pattern.test(key);
      if (matches) this.cache.delete(key);
    }
  }

  clear(): void {
    this.cache.clear();
  }
}

export const dataCache = new DataCache();

export function createCacheKey(...parts: (string | number | undefined | null)[]): string {
  return parts.map((p) => (p ?? '')).join(':');
}
