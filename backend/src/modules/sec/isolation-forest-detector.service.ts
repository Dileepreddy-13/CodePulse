import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'node:crypto';

export interface BiometricFeatureVector {
  userId: string;
  battleId: string;
  sessionId: string;
  dwellMean: number;
  dwellStdDev: number;
  flightMean: number;
  flightStdDev: number;
  flightEntropy: number;
  backspaceEntropy: number;
  burstVelocity: number;
  pasteRatio: number;
  timestamp: number;
}

export interface IsolationForestVerdict {
  userId: string;
  battleId: string;
  anomalyScore: number; // 0.0 to 1.0 (s >= 0.70 flags anomaly)
  isAnomaly: boolean;
  confidence: number;
  averagePathLength: number;
  dominantFeatureAnomalies: string[];
  evaluatedFeatures: number[];
  processingTimeMs: number;
}

interface IsolationTreeNode {
  isLeaf: boolean;
  size: number;
  splitFeature?: number;
  splitValue?: number;
  left?: IsolationTreeNode;
  right?: IsolationTreeNode;
}

@Injectable()
export class IsolationForestDetectorService {
  private readonly logger = new Logger(IsolationForestDetectorService.name);

  // Number of trees in the forest ensemble
  private readonly numTrees: number = 100;
  // Subsample size per tree
  private readonly subSampleSize: number = 256;
  // Maximum height of each tree: ceil(log2(subSampleSize))
  private readonly maxTreeHeight: number = Math.ceil(Math.log2(256));
  // Anomaly score threshold
  public static readonly ANOMALY_THRESHOLD = 0.70;
  public static readonly CRITICAL_THRESHOLD = 0.85;

  private trees: IsolationTreeNode[] = [];
  private isTrained: boolean = false;

  constructor() {
    this.bootstrapBaselineForest();
  }

  /**
   * Average path length of unsuccessful search in BST: c(n)
   */
  private computeEulerMascheroniC(n: number): number {
    if (n <= 1) return 0;
    if (n === 2) return 1;
    const eulerMascheroni = 0.5772156649;
    return 2.0 * (Math.log(n - 1) + eulerMascheroni) - (2.0 * (n - 1)) / n;
  }

  /**
   * Convert BiometricFeatureVector into a standardized float array
   */
  private extractFeatures(sample: BiometricFeatureVector): number[] {
    return [
      sample.dwellMean,
      sample.dwellStdDev,
      sample.flightMean,
      sample.flightStdDev,
      sample.flightEntropy,
      sample.backspaceEntropy,
      sample.burstVelocity,
      sample.pasteRatio,
    ];
  }

  /**
   * Seeds the forest with calibrated normal human typing distributions
   */
  private bootstrapBaselineForest(): void {
    const syntheticHumanBaseline: number[][] = [];
    const sampleCount = 500;

    for (let i = 0; i < sampleCount; i++) {
      // Normal human biometric distributions
      const dwellMean = 70 + this.nextRandom() * 50; // 70-120ms
      const dwellStdDev = 15 + this.nextRandom() * 30; // 15-45ms
      const flightMean = 120 + this.nextRandom() * 100; // 120-220ms
      const flightStdDev = 30 + this.nextRandom() * 60; // 30-90ms
      const flightEntropy = 2.8 + this.nextRandom() * 1.5; // Natural high entropy (2.8 - 4.3)
      const backspaceEntropy = 0.4 + this.nextRandom() * 0.5; // Natural corrections (0.4 - 0.9)
      const burstVelocity = 5 + this.nextRandom() * 8; // 5-13 chars/sec (~60-150 WPM)
      const pasteRatio = this.nextRandom() < 0.15 ? this.nextRandom() * 0.1 : 0.0;

      syntheticHumanBaseline.push([
        dwellMean,
        dwellStdDev,
        flightMean,
        flightStdDev,
        flightEntropy,
        backspaceEntropy,
        burstVelocity,
        pasteRatio,
      ]);
    }

    this.train(syntheticHumanBaseline);
    this.logger.log(`Isolation Forest initialized with ${this.numTrees} trees on ${sampleCount} baseline human samples.`);
  }

  /**
   * Builds an Isolation Tree recursively
   */
  private buildIsolationTree(data: number[][], currentDepth: number): IsolationTreeNode {
    const numSamples = data.length;

    if (currentDepth >= this.maxTreeHeight || numSamples <= 1) {
      return { isLeaf: true, size: numSamples };
    }

    const numFeatures = data[0].length;
    const splitFeature = randomInt(0, numFeatures);

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i < numSamples; i++) {
      const v = data[i][splitFeature];
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }

    if (minVal === maxVal) {
      return { isLeaf: true, size: numSamples };
    }

    const splitValue = minVal + this.nextRandom() * (maxVal - minVal);

    const leftData: number[][] = [];
    const rightData: number[][] = [];

    for (let i = 0; i < numSamples; i++) {
      if (data[i][splitFeature] < splitValue) {
        leftData.push(data[i]);
      } else {
        rightData.push(data[i]);
      }
    }

    return {
      isLeaf: false,
      size: numSamples,
      splitFeature,
      splitValue,
      left: this.buildIsolationTree(leftData, currentDepth + 1),
      right: this.buildIsolationTree(rightData, currentDepth + 1),
    };
  }

  /**
   * Evaluates path length for sample x through a single tree
   */
  private computePathLength(x: number[], node: IsolationTreeNode, currentDepth: number): number {
    if (node.isLeaf || !node.splitFeature || node.splitValue === undefined) {
      return currentDepth + this.computeEulerMascheroniC(node.size);
    }

    const featureVal = x[node.splitFeature];
    if (featureVal < node.splitValue) {
      return node.left ? this.computePathLength(x, node.left, currentDepth + 1) : currentDepth;
    } else {
      return node.right ? this.computePathLength(x, node.right, currentDepth + 1) : currentDepth;
    }
  }

  /**
   * Trains the forest ensemble using subsampling
   */
  public train(dataset: number[][]): void {
    this.trees = [];
    const n = dataset.length;

    for (let i = 0; i < this.numTrees; i++) {
      // Subsample randomly without replacement
      const subSample: number[][] = [];
      const actualSubSize = Math.min(this.subSampleSize, n);
      const indices = new Set<number>();

      while (indices.size < actualSubSize) {
        indices.add(randomInt(0, n));
      }

      for (const idx of indices) {
        subSample.push(dataset[idx]);
      }

      this.trees.push(this.buildIsolationTree(subSample, 0));
    }

    this.isTrained = true;
  }

  private nextRandom(): number {
    return randomInt(0, 1_000_000) / 1_000_000;
  }

  /**
   * Asynchronously scores a biometric sample against the Isolation Forest ensemble
   */
  public async scoreBiometrics(sample: BiometricFeatureVector): Promise<IsolationForestVerdict> {
    const startTime = performance.now();
    const features = this.extractFeatures(sample);

    if (!this.isTrained || this.trees.length === 0) {
      this.bootstrapBaselineForest();
    }

    // Average path length across all trees
    let totalPathLength = 0;
    for (let i = 0; i < this.trees.length; i++) {
      totalPathLength += this.computePathLength(features, this.trees[i], 0);
    }
    const avgPathLength = totalPathLength / this.trees.length;

    // c(subSampleSize)
    const cN = this.computeEulerMascheroniC(this.subSampleSize);
    // Anomaly score: s(x, n) = 2^(-E(h(x)) / c(n))
    const rawScore = Math.pow(2, -avgPathLength / cN);
    const anomalyScore = Number(rawScore.toFixed(4));

    // Determine feature contributions to anomaly
    const dominantAnomalies: string[] = [];
    if (sample.dwellStdDev < 4.0 && sample.dwellMean > 0) {
      dominantAnomalies.push(`Near-zero dwell variance (${sample.dwellStdDev}ms) indicating mechanical macro injection`);
    }
    if (sample.flightEntropy < 1.5) {
      dominantAnomalies.push(`Abnormally low flight Shannon entropy (${sample.flightEntropy}) reflecting scripted timing`);
    }
    if (sample.burstVelocity > 25.0) {
      dominantAnomalies.push(`Inhuman burst velocity (${sample.burstVelocity.toFixed(1)} chars/sec) exceeding human typing limits`);
    }
    if (sample.backspaceEntropy === 0 && sample.burstVelocity > 15) {
      dominantAnomalies.push(`Zero backspace correction entropy with high typing throughput`);
    }
    if (sample.pasteRatio > 0.6) {
      dominantAnomalies.push(`Excessive clipboard paste ratio (${(sample.pasteRatio * 100).toFixed(0)}%) in active solution area`);
    }

    const isAnomaly = anomalyScore >= IsolationForestDetectorService.ANOMALY_THRESHOLD;
    const processingTime = Number((performance.now() - startTime).toFixed(2));

    if (isAnomaly) {
      this.logger.warn(
        `[ISOLATION FOREST ANOMALY] User ${sample.userId} in Battle ${sample.battleId} scored ${anomalyScore} | ${dominantAnomalies.join('; ')}`
      );
    }

    return {
      userId: sample.userId,
      battleId: sample.battleId,
      anomalyScore,
      isAnomaly,
      confidence: Number(Math.min(0.99, 0.5 + Math.abs(anomalyScore - 0.5) * 1.5).toFixed(2)),
      averagePathLength: Number(avgPathLength.toFixed(2)),
      dominantFeatureAnomalies: dominantAnomalies,
      evaluatedFeatures: features,
      processingTimeMs: processingTime,
    };
  }
}
