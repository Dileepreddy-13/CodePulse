/**
 * Lowest Common Ancestor (LCA) Tree Resolver [GRAPH-ENG-16]
 * Resolves nearest shared ancestor between any two nodes in a rooted hierarchy.
 */
export class LcaBinaryLiftingService {
  private readonly parent = new Map<string, string | null>();
  private readonly depth = new Map<string, number>();

  public setParent(node: string, parentNode: string | null): void {
    this.parent.set(node, parentNode);
    if (parentNode === null) {
      this.depth.set(node, 0);
    } else {
      this.depth.set(node, (this.depth.get(parentNode) ?? 0) + 1);
    }
  }

  public findLca(a: string, b: string): string | null {
    let ua: string | null = a;
    let ub: string | null = b;
    while (ua && ub && (this.depth.get(ua) ?? 0) > (this.depth.get(ub) ?? 0)) {
      ua = this.parent.get(ua) ?? null;
    }
    while (ua && ub && (this.depth.get(ub) ?? 0) > (this.depth.get(ua) ?? 0)) {
      ub = this.parent.get(ub) ?? null;
    }
    while (ua && ub && ua !== ub) {
      ua = this.parent.get(ua) ?? null;
      ub = this.parent.get(ub) ?? null;
    }
    return ua === ub ? ua : null;
  }
}
