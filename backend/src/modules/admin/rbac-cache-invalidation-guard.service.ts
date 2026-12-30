import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class RbacCacheInvalidationGuardService {
  private readonly logger = new Logger(RbacCacheInvalidationGuardService.name);
  private cache = new Map<string, unknown>();
  private readonly maxCacheEntries = 10000;
  private childToParents = new Map<string, Set<string>>();
  private readonly maxCacheSize = 10000;

  public registerRelation(childRole: string, parentRole: string): void {
    if (!this.childToParents.has(childRole)) {
      this.childToParents.set(childRole, new Set());
    }
    this.childToParents.get(childRole)!.add(parentRole);
  }

  public setCache(key: string, val: unknown): void {
<<<<<<< HEAD
    if (!this.cache.has(key) && this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
=======
    if (!this.cache.has(key) && this.cache.size >= this.maxCacheSize) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
>>>>>>> origin/main
    }
    this.cache.set(key, val);
  }

  public invalidateRoleHierarchy(role: string): number {
    if (typeof role !== 'string' || role.trim().length === 0) {
      return 0;
    }

    let evicted = 0;
    const visited = new Set<string>();
    const queue: string[] = [role];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);

      if (this.cache.has(current)) {
        this.cache.delete(current);
        evicted++;
      }

      const parents = this.childToParents.get(current);
      if (parents) {
        for (const p of parents) {
          if (!visited.has(p)) {
            queue.push(p);
          }
        }
      }
    }

    this.logger.log(`Invalidated ${evicted} cache entries across role ${role} hierarchy.`);
    return evicted;
  }
}
