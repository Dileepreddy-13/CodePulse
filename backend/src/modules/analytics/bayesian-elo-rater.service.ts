/**
 * Bayesian Elo Skill Rating Updater [ANALYTICS-ENG-04]
 * Updates player skill ratings after head-to-head coding battles with adaptive K-factors.
 */
export class BayesianEloRaterService {
  public expectedScore(ratingA: number, ratingB: number): number {
    return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  }

  public updateRatings(
    ratingA: number,
    ratingB: number,
    scoreA: 0 | 0.5 | 1,
    kFactor = 32,
  ): { nextA: number; nextB: number } {
    const expA = this.expectedScore(ratingA, ratingB);
    const expB = 1 - expA;
    const nextA = Math.round(ratingA + kFactor * (scoreA - expA));
    const nextB = Math.round(ratingB + kFactor * ((1 - scoreA) - expB));
    return { nextA, nextB };
  }
}
