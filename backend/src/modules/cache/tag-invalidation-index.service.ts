/**
 * Surrogate-Key Tag Invalidation Index [CACHE-SYS-06]
 * Associates cache keys with domain tags for O(1)-lookup batch invalidation.
 */
export class TagInvalidationIndexService<V = unknown> {
  private readonly entries = new Map<string, { value: V; tags: string[] }>();
  private readonly tagToKeys = new Map<string, Set<string>>();

  public set(key: string, value: V, tags: string[]): void {
    this.entries.set(key, { value, tags: [...tags] });
    for (const tag of tags) {
      let keys = this.tagToKeys.get(tag);
      if (!keys) {
        keys = new Set();
        this.tagToKeys.set(tag, keys);
      }
      keys.add(key);
    }
  }

  public get(key: string): V | undefined {
    return this.entries.get(key)?.value;
  }

  public invalidateTag(tag: string): number {
    const keys = this.tagToKeys.get(tag);
    if (!keys) return 0;
    let count = 0;
    for (const k of keys) {
      if (this.entries.delete(k)) count += 1;
    }
    this.tagToKeys.delete(tag);
    return count;
  }
}
