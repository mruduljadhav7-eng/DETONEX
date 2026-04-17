/**
 * Tiny in-memory LRU cache with TTL.
 * Used to memoise deterministic chem-engine calls so a second
 * retrosynthesis on the same target returns instantly.
 *
 * Cache keys should be content-hashed strings that include a
 * `params_version` so cache entries are invalidated automatically
 * whenever templates / scoring / search hyperparameters change.
 */

import { createHash } from "node:crypto";

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  capacity: number;
}

export class LRUCache<T> {
  private readonly map = new Map<string, CacheEntry<T>>();
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly capacity: number = 256,
    private readonly ttlMs: number = 60 * 60 * 1000, // 1 hour default
  ) {}

  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      this.misses++;
      return undefined;
    }
    // Refresh recency: delete + reinsert
    this.map.delete(key);
    this.map.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key: string, value: T): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    this.map.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  clear(): void {
    this.map.clear();
    this.hits = 0;
    this.misses = 0;
  }

  stats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.map.size,
      capacity: this.capacity,
    };
  }
}

/**
 * Build a deterministic cache key from arbitrary JSON-serialisable inputs.
 * Always include a `params_version` field so bumping the version invalidates
 * the entire cache namespace.
 */
export function cacheKey(namespace: string, fields: Record<string, unknown>): string {
  const sorted = Object.keys(fields)
    .sort()
    .reduce<Record<string, unknown>>((acc, k) => {
      acc[k] = fields[k];
      return acc;
    }, {});
  const hash = createHash("sha256").update(JSON.stringify(sorted)).digest("hex").slice(0, 16);
  return `${namespace}:${hash}`;
}
