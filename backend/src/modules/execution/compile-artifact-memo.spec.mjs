import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CompileArtifactMemoService } from './compile-artifact-memo.service.ts';

describe('CompileArtifactMemoService (EXEC-SANDBOX-06)', () => {
  it('caches compiled artifacts deterministically by source and flags hash', () => {
    const memo = new CompileArtifactMemoService();
    const k1 = memo.computeKey('rust', '-O3', 'fn main() {}');
    const k2 = memo.computeKey('rust', '-O2', 'fn main() {}');
    assert.notStrictEqual(k1, k2);
    memo.put(k1, Buffer.from([0x7f, 0x45, 0x4c, 0x46]));
    assert.strictEqual(memo.get(k1)?.length, 4);
    assert.strictEqual(memo.get(k2), null);
  });
});
