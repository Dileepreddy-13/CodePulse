import { describe, expect, it, vi } from 'vitest';
import {
  AdminDlqManager,
  DlqForbiddenError,
  DlqReplayLimitError,
} from './admin-dlq-manager';

describe('AdminDlqManager (#8532)', () => {
  it('enforces admin RBAC for inspection and replay', async () => {
    const dlq = new AdminDlqManager();
    dlq.addFailedJob({
      id: 'j1',
      queue: 'emails',
      payload: { to: 'u1' },
      error: 'timeout',
      maxReplays: 2,
      failedAt: '2026-12-26T00:00:00Z',
    });

    expect(() => dlq.inspect('user')).toThrow(DlqForbiddenError);
    expect(dlq.inspect('admin', 'emails')).toHaveLength(1);

    const requeue = vi.fn();
    await expect(dlq.replay('moderator', 'j1', requeue)).rejects.toThrow(DlqForbiddenError);
    const replayed = await dlq.replay('admin', 'j1', requeue);
    expect(replayed.replayCount).toBe(1);
    expect(requeue).toHaveBeenCalledTimes(1);
  });

  it('prevents infinite replay loops once maxReplays is reached', async () => {
    const dlq = new AdminDlqManager();
    dlq.addFailedJob({
      id: 'j-loop',
      queue: 'sync',
      payload: {},
      error: 'boom',
      replayCount: 3,
      maxReplays: 3,
      failedAt: '2026-12-26T00:00:00Z',
    });

    await expect(dlq.replay('admin', 'j-loop', vi.fn())).rejects.toThrow(DlqReplayLimitError);
  });
});
