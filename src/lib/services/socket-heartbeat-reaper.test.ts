import { describe, expect, it, vi } from 'vitest';
import { SocketHeartbeatReaper } from './socket-heartbeat-reaper';

describe('SocketHeartbeatReaper (#8501)', () => {
  it('disconnects stale clients exceeding timeout while keeping active clients', () => {
    const reaper = new SocketHeartbeatReaper(5_000);
    const discStale = vi.fn();
    const discFresh = vi.fn();

    reaper.recordHeartbeat('s-stale', discStale, 1_000);
    reaper.recordHeartbeat('s-fresh', discFresh, 8_000);

    const reaped = reaper.reapStaleClients(10_000);
    expect(reaped).toEqual(['s-stale']);
    expect(discStale).toHaveBeenCalledWith('heartbeat_timeout');
    expect(discFresh).not.toHaveBeenCalled();
    expect(reaper.getActiveCount()).toBe(1);
  });
});
