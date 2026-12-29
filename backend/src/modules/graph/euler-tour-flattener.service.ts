/**
 * DFS Euler-Tour Tree Flattener [GRAPH-ENG-08]
 * Assigns tin/tout timestamps so subtree membership is verified in O(1).
 */
export interface EulerInterval {
  tin: number;
  tout: number;
}

export class EulerTourFlattenerService {
  public flatten(tree: Record<string, string[]>, root: string): Map<string, EulerInterval> {
    const intervals = new Map<string, EulerInterval>();
    let timer = 0;

    const dfs = (u: string): void => {
      timer += 1;
      const tin = timer;
      for (const v of tree[u] ?? []) {
        dfs(v);
      }
      timer += 1;
      intervals.set(u, { tin, tout: timer });
    };

    dfs(root);
    return intervals;
  }

  public isAncestor(intervals: Map<string, EulerInterval>, ancestor: string, node: string): boolean {
    const a = intervals.get(ancestor);
    const b = intervals.get(node);
    if (!a || !b) return false;
    return a.tin <= b.tin && b.tout <= a.tout;
  }
}
