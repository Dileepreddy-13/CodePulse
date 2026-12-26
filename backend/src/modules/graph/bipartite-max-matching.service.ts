/**
 * Kuhn Augmenting-Path Bipartite Matcher [GRAPH-ENG-13]
 * Computes maximum cardinality matching between mentors and mentees.
 */
export class BipartiteMaxMatchingService {
  public maxMatching(preferences: Record<string, string[]>): Record<string, string> {
    const matchRight = new Map<string, string>();

    const tryKuhn = (u: string, seen: Set<string>): boolean => {
      for (const v of preferences[u] ?? []) {
        if (seen.has(v)) continue;
        seen.add(v);
        const currentOwner = matchRight.get(v);
        if (currentOwner === undefined || tryKuhn(currentOwner, seen)) {
          matchRight.set(v, u);
          return true;
        }
      }
      return false;
    };

    for (const left of Object.keys(preferences)) {
      tryKuhn(left, new Set());
    }

    const pairing: Record<string, string> = {};
    for (const [right, left] of matchRight.entries()) {
      pairing[left] = right;
    }
    return pairing;
  }
}
