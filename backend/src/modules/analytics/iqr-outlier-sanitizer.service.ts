/**
 * Interquartile Range (IQR) Outlier Filter [ANALYTICS-ENG-12]
 * Removes extreme Tukey fence outliers (< Q1 - 1.5*IQR or > Q3 + 1.5*IQR).
 */
export class IqrOutlierSanitizerService {
  public filterOutliers(values: ReadonlyArray<number>): number[] {
    if (!Array.isArray(values)) return [];
    const finite = values.filter((v) => Number.isFinite(v));
    if (finite.length < 4) return [...finite];
    const sorted = [...finite].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const low = q1 - 1.5 * iqr;
    const high = q3 + 1.5 * iqr;
    return sorted.filter((v) => v >= low && v <= high);
  }
}
