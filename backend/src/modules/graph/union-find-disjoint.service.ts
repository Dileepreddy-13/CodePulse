/**
 * Union-Find Disjoint-Set Forest [GRAPH-ENG-03]
 * Tracks connected components with path compression and union-by-rank.
 */
export class UnionFindDisjointService {
  private readonly parent = new Map<string, string>();
  private readonly rank = new Map<string, number>();

  public find(x: string): string {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      this.rank.set(x, 0);
      return x;
    }
    const p = this.parent.get(x)!;
    if (p !== x) {
      const root = this.find(p);
      this.parent.set(x, root);
      return root;
    }
    return x;
  }

  public union(a: string, b: string): boolean {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return false;
    const rankA = this.rank.get(ra) ?? 0;
    const rankB = this.rank.get(rb) ?? 0;
    if (rankA < rankB) this.parent.set(ra, rb);
    else if (rankA > rankB) this.parent.set(rb, ra);
    else {
      this.parent.set(rb, ra);
      this.rank.set(ra, rankA + 1);
    }
    return true;
  }

  public connected(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }
}
