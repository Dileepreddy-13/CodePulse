import { randomInt } from 'node:crypto';

export class MonteCarloSimulationService {
  public simulateCompletionDays(remainingStoryPoints: number, historicalVelocities: number[], iterations: number = 1000): {
    p50Days: number;
    p90Days: number;
  } {
    const results: number[] = [];

    for (let i = 0; i < iterations; i++) {
      let pointsLeft = remainingStoryPoints;
      let days = 0;
      while (pointsLeft > 0) {
        days++;
        const randIdx = historicalVelocities.length > 0 ? randomInt(0, historicalVelocities.length) : 0;
        const randVel = historicalVelocities[randIdx] || 1;
        pointsLeft -= randVel;
      }
      results.push(days);
    }

    const sorted = [...results].sort((a, b) => a - b);
    return {
      p50Days: sorted[Math.floor(iterations * 0.50)],
      p90Days: sorted[Math.floor(iterations * 0.90)]
    };
  }
}
