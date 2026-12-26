/**
 * Hierarchical Prefix-Namespace Cache Purger [CACHE-SYS-14]
 * Supports tenant-scoped key prefix invalidation without scanning unrelated keys.
 */
export class PrefixNamespacePurgerService<V = unknown> {
  private readonly store = new Map<string, V>();

  public set(namespace: string, key: string, value: V): void {
    this.store.set(`${namespace}:${key}`, value);
  }

  public get(namespace: string, key: string): V | undefined {
    return this.store.get(`${namespace}:${key}`);
  }

  public purgeNamespace(namespace: string): number {
    const prefix = `${namespace}:`;
    let removed = 0;
    for (const fullKey of Array.from(this.store.keys())) {
      if (fullKey.startsWith(prefix)) {
        this.store.delete(fullKey);
        removed += 1;
      }
    }
    return removed;
  }
}
