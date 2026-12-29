import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ValidatedMcpRegistry } from './mcp-tool-validator';

describe('ValidatedMcpRegistry (#8542)', () => {
  it('validates arguments with Zod and executes valid tool calls', async () => {
    const registry = new ValidatedMcpRegistry();
    registry.register({
      name: 'lookup_repo',
      schema: z.object({ owner: z.string().min(1), repo: z.string().min(1) }),
      handler: ({ owner, repo }) => `${owner}/${repo}`,
    });

    const ok = await registry.invoke<string>('lookup_repo', {
      owner: 'code-with-abhi-i5',
      repo: 'CodePulse',
    });
    expect(ok).toEqual({ ok: true, data: 'code-with-abhi-i5/CodePulse' });
  });

  it('returns structured INVALID_PARAMS error payload on schema failure', async () => {
    const registry = new ValidatedMcpRegistry();
    registry.register({
      name: 'lookup_repo',
      schema: z.object({ owner: z.string().min(1), repo: z.string().min(1) }),
      handler: ({ owner, repo }) => `${owner}/${repo}`,
    });

    const bad = await registry.invoke('lookup_repo', { owner: '' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.code).toBe('INVALID_PARAMS');
      expect(bad.error.issues?.map((i) => i.path)).toEqual(['owner', 'repo']);
    }
  });

  it('returns TOOL_NOT_FOUND for unregistered tools', async () => {
    const registry = new ValidatedMcpRegistry();
    const res = await registry.invoke('missing', {});
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('TOOL_NOT_FOUND');
    }
  });
});
