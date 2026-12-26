/**
 * Whitespace-Normalized Testcase Output Comparator [EXEC-SANDBOX-04]
 * Compares program stdout against expected output ignoring trailing line/space noise.
 */
export class TestcaseDiffComparatorService {
  public normalize(text: string): string {
    return text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trimEnd())
      .join('\n')
      .trimEnd();
  }

  public matches(actual: string, expected: string): boolean {
    return this.normalize(actual) === this.normalize(expected);
  }
}
